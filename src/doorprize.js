import { DurableObject } from "cloudflare:workers";

// Undian door prize. Terpisah dari kuis: peserta mendaftarkan nama di /undian,
// admin mengundi di /undian-host. Pemenang dipilih di server; layar hanya menganimasikan.
const MAX_ENTRIES = 600;
const MAX_PICKS = 3; // pemenang per satu kali balap unta

function freshState() {
  return {
    phase: "daftar", // daftar (pendaftaran dibuka) | undi (pendaftaran ditutup, pengundian)
    entries: {},     // id -> { name, manual }
    winners: [],     // { id, name, prize }
    gone: [],        // id yang sudah terpanggil tetapi tidak hadir (tidak diundi lagi)
    draw: null,      // { seq, picks: [{ id, name }] urut juara, prize, shown }
    seq: 0,
  };
}

function randInt(n) {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / n) * n;
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
}

const cleanName = (v) => String(v || "").trim().replace(/\s+/g, " ").slice(0, 24);
const cleanPrize = (v) => String(v || "").trim().replace(/\s+/g, " ").slice(0, 40);

export class Doorprize extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get("state")) || freshState();
      if (this.state.draw && !this.state.draw.picks) this.state.draw = null; // bentuk lama
    });
  }

  async fetch(request) {
    const url = new URL(request.url);
    const role = url.searchParams.get("role") === "host" ? "host" : "player";
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ role, id: null });
    this.sendTo(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  eligibleIds() {
    const s = this.state;
    const out = new Set(s.gone);
    for (const w of s.winners) out.add(w.id);
    return Object.keys(s.entries).filter((id) => !out.has(id));
  }

  async webSocketMessage(ws, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    const att = ws.deserializeAttachment() || {};
    const s = this.state;

    if (att.role === "player") {
      const id = String(msg.id || "").slice(0, 64);
      if (!id || id.startsWith("m-")) return;
      if (msg.t === "hello") {
        ws.serializeAttachment({ role: "player", id });
        this.sendTo(ws);
        if (s.entries[id]) this.broadcastHosts();
      } else if (msg.t === "join") {
        const name = cleanName(msg.name);
        if (!name) return;
        ws.serializeAttachment({ role: "player", id });
        if (s.entries[id]) {
          if (s.phase === "daftar") s.entries[id].name = name;
        } else if (s.phase === "daftar" && Object.keys(s.entries).length < MAX_ENTRIES) {
          s.entries[id] = { name };
        } else { this.sendTo(ws); return; }
        await this.save();
        this.broadcast();
      }
      return;
    }

    // host
    if (msg.t === "phase" && (msg.p === "daftar" || msg.p === "undi")) {
      if (s.draw && !s.draw.shown) return;
      s.phase = msg.p;
    } else if (msg.t === "add") {
      const name = cleanName(msg.name);
      if (!name || Object.keys(s.entries).length >= MAX_ENTRIES) return;
      s.entries["m-" + crypto.randomUUID()] = { name, manual: true };
    } else if (msg.t === "addMany" && Array.isArray(msg.names)) {
      // daftar nama ditempel admin; nama yang sudah ada (huruf besar/kecil diabaikan) dilewati
      const have = new Set(Object.values(s.entries).map((e) => e.name.toLowerCase()));
      let room = MAX_ENTRIES - Object.keys(s.entries).length;
      for (const raw of msg.names.slice(0, MAX_ENTRIES)) {
        const name = cleanName(raw);
        if (!name || have.has(name.toLowerCase()) || room <= 0) continue;
        have.add(name.toLowerCase());
        s.entries["m-" + crypto.randomUUID()] = { name, manual: true };
        room--;
      }
    } else if (msg.t === "remove" && s.entries[msg.id]) {
      if (s.draw && s.draw.picks.some((p) => p.id === msg.id)) return;
      delete s.entries[msg.id];
      s.gone = s.gone.filter((x) => x !== msg.id);
      s.winners = s.winners.filter((w) => w.id !== msg.id);
      for (const w of this.ctx.getWebSockets()) {
        const a = w.deserializeAttachment() || {};
        if (a.role === "player" && a.id === msg.id) this.safeSend(w, { t: "kicked" });
      }
    } else if (msg.t === "draw") {
      if (s.phase !== "undi" || (s.draw && !s.draw.shown)) return;
      const pool = this.eligibleIds();
      if (!pool.length) return;
      // 1–3 pemenang sekaligus, urut juara (finis pertama, kedua, ketiga)
      const n = Math.min(pool.length, Math.max(1, Math.min(MAX_PICKS, Math.round(Number(msg.count)) || 1)));
      const picks = [];
      for (let k = 0; k < n; k++) {
        const id = pool.splice(randInt(pool.length), 1)[0];
        picks.push({ id, name: s.entries[id].name });
      }
      s.seq += 1;
      s.draw = { seq: s.seq, picks, prize: cleanPrize(msg.prize), shown: false };
    } else if (msg.t === "shown" && s.draw && !s.draw.shown && msg.seq === s.draw.seq) {
      s.draw.shown = true;
      for (const p of s.draw.picks) s.winners.push({ id: p.id, name: p.name, prize: s.draw.prize });
    } else if (msg.t === "void" && s.draw && s.draw.shown && s.draw.picks.some((p) => p.id === msg.id)) {
      // pemenang tidak hadir: hadiah hangus, nama tidak diundi lagi
      s.winners = s.winners.filter((w) => w.id !== msg.id);
      s.gone.push(msg.id);
      s.draw.picks = s.draw.picks.filter((p) => p.id !== msg.id);
      if (!s.draw.picks.length) s.draw = null;
    } else if (msg.t === "clear" && s.draw && s.draw.shown) {
      s.draw = null;
    } else if (msg.t === "reset") {
      const entries = s.entries;
      this.state = freshState();
      this.state.seq = s.seq; // nomor undian tidak diulang, agar layar tidak mengira undian lama
      if (msg.keepNames) { this.state.entries = entries; this.state.phase = s.phase; }
    } else if (msg.t !== "sync") {
      return;
    }
    await this.save();
    this.broadcast();
  }

  async webSocketClose() { this.broadcastHosts(); }
  async webSocketError() { this.broadcastHosts(); }

  async save() { await this.ctx.storage.put("state", this.state); }

  hostView() {
    const s = this.state;
    const online = new Set();
    for (const w of this.ctx.getWebSockets()) {
      const a = w.deserializeAttachment() || {};
      if (a.role === "player" && a.id) online.add(a.id);
    }
    return {
      t: "state", role: "host", phase: s.phase,
      entries: Object.entries(s.entries).map(([id, e]) => ({ id, name: e.name, manual: !!e.manual, online: online.has(id) })),
      winners: s.winners, gone: s.gone, draw: s.draw,
    };
  }

  playerView(id) {
    const s = this.state;
    const e = id && s.entries[id];
    const count = Object.keys(s.entries).length;
    if (!e) return { t: "state", role: "player", joined: false, phase: s.phase, count };
    const win = s.winners.find((w) => w.id === id);
    const last = s.winners[s.winners.length - 1];
    return {
      t: "state", role: "player", joined: true, phase: s.phase, count, name: e.name,
      status: win ? "win" : s.gone.includes(id) ? "gone" : "wait",
      prize: win ? win.prize : "",
      drawing: !!s.draw && !s.draw.shown,
      lastWinner: last ? last.name : "",
    };
  }

  safeSend(ws, obj) { try { ws.send(JSON.stringify(obj)); } catch {} }

  sendTo(ws) {
    const a = ws.deserializeAttachment() || {};
    this.safeSend(ws, a.role === "host" ? this.hostView() : this.playerView(a.id));
  }

  broadcast() {
    let host = null;
    for (const w of this.ctx.getWebSockets()) {
      const a = w.deserializeAttachment() || {};
      if (a.role === "host") this.safeSend(w, host || (host = this.hostView()));
      else this.safeSend(w, this.playerView(a.id));
    }
  }

  broadcastHosts() {
    const view = this.hostView();
    for (const w of this.ctx.getWebSockets()) {
      const a = w.deserializeAttachment() || {};
      if (a.role === "host") this.safeSend(w, view);
    }
  }
}
