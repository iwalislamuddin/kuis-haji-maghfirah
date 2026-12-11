import { DurableObject } from "cloudflare:workers";
import { QUESTIONS } from "./questions.js";
import { QUESTIONS2 } from "./questions2.js";
export { Doorprize } from "./doorprize.js";

// Semua sesi dimainkan berurutan dalam sekali main. Di antara dua sesi ada layar peralihan.
const SESSIONS = [
  { name: "Pengetahuan Umum", sub: "Tebak istilah haji dari gambar", questions: QUESTIONS },
  { name: "Pengetahuan Khusus", sub: "Seberapa berkesan perjalanan haji Bapak/Ibu?", questions: QUESTIONS2 },
];
const ALL = SESSIONS.flatMap((x) => x.questions);
const WINNERS = 12; // jumlah juara yang ditampilkan di akhir

// Posisi soal ke-i di dalam sesinya.
function locate(i) {
  let start = 0;
  for (let k = 0; k < SESSIONS.length; k++) {
    const n = SESSIONS[k].questions.length;
    if (i < start + n) return { session: k, num: i - start + 1, total: n };
    start += n;
  }
  return { session: SESSIONS.length - 1, num: 0, total: 0 };
}

const ROOM = "reuni-haji-2023";
const DEFAULT_TIME = 20; // detik per soal

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/check-pin" && request.method === "POST") {
      const { pin } = await request.json().catch(() => ({}));
      const ok = !!env.ADMIN_PIN && String(pin) === String(env.ADMIN_PIN);
      return Response.json({ ok }, { status: ok ? 200 : 403 });
    }
    if (url.pathname === "/ws" || url.pathname === "/ws/undian") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected WebSocket", { status: 426 });
      }
      const role = url.searchParams.get("role") === "host" ? "host" : "player";
      if (role === "host") {
        if (!env.ADMIN_PIN || url.searchParams.get("pin") !== String(env.ADMIN_PIN)) {
          return new Response("PIN admin salah", { status: 403 });
        }
      }
      const ns = url.pathname === "/ws" ? env.ROOM : env.DOORPRIZE;
      return ns.getByName(ROOM).fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};

function freshState() {
  return {
    phase: "lobby", // lobby | intermission | question | reveal | leaderboard | end
    qIndex: -1,
    qStart: 0,
    qEnd: 0,
    timeLimit: DEFAULT_TIME,
    players: {}, // id -> { name, score, last: {q, correct, points} }
    answers: {}, // id -> { choice, points } untuk soal saat ini
  };
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get("state")) || freshState();
    });
  }

  get qs() {
    return ALL;
  }

  // Info sesi untuk tampilan: sesi dari soal saat ini (atau sesi berikutnya saat lobi/peralihan).
  sesInfo() {
    const s = this.state;
    const upcoming = s.phase === "lobby" || s.phase === "intermission";
    const loc = locate(Math.max(0, Math.min(ALL.length - 1, upcoming ? s.qIndex + 1 : s.qIndex)));
    return { session: loc.session, sessionName: SESSIONS[loc.session].name, sessionSub: SESSIONS[loc.session].sub,
      num: loc.num, total: loc.total, isLast: s.qIndex + 1 >= ALL.length, winners: WINNERS };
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

  async webSocketMessage(ws, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    const att = ws.deserializeAttachment() || {};
    const s = this.state;

    if (att.role === "player") {
      if (msg.t === "join") {
        const id = String(msg.id || "").slice(0, 64);
        const name = String(msg.name || "").trim().replace(/\s+/g, " ").slice(0, 24);
        if (!id || !name) return;
        // firstQ: soal pertama yang masih bisa diikuti (untuk peserta yang datang terlambat)
        const firstQ = s.phase === "question" ? s.qIndex : s.qIndex + 1;
        if (!s.players[id]) s.players[id] = { name, score: 0, last: null, firstQ };
        else s.players[id].name = name;
        ws.serializeAttachment({ role: "player", id });
        await this.save();
        this.broadcast();
      } else if (msg.t === "answer" && att.id && s.players[att.id]) {
        if (s.phase !== "question" || msg.q !== s.qIndex || s.answers[att.id]) return;
        const choice = Number(msg.choice);
        if (!Number.isInteger(choice) || choice < 0 || choice >= this.qs[s.qIndex].options.length) return;
        const now = Date.now();
        if (now > s.qEnd + 500) return;
        const q = this.qs[s.qIndex];
        const correct = choice === q.correct;
        const frac = Math.min(1, Math.max(0, (now - s.qStart) / (s.qEnd - s.qStart)));
        const points = correct ? Math.round(1000 * (1 - frac / 2)) : 0;
        s.answers[att.id] = { choice, points };
        await this.save();
        if (this.connectedPlayerIds().every((id) => s.answers[id])) {
          await this.reveal();
        } else {
          this.broadcast();
        }
      }
      return;
    }

    // host
    if (msg.t === "next") await this.next();
    else if (msg.t === "reveal" && s.phase === "question") await this.reveal();
    else if (msg.t === "time") {
      const t = Math.round(Number(msg.s));
      if (t >= 5 && t <= 120) { s.timeLimit = t; await this.save(); this.broadcast(); }
    } else if (msg.t === "kick" && s.players[msg.id]) {
      delete s.players[msg.id];
      delete s.answers[msg.id];
      await this.save();
      for (const w of this.ctx.getWebSockets()) {
        const a = w.deserializeAttachment() || {};
        if (a.role === "player" && a.id === msg.id) {
          w.serializeAttachment({ role: "player", id: null });
          this.safeSend(w, { t: "kicked" });
        }
      }
      this.broadcast();
    } else if (msg.t === "reset") {
      await this.ctx.storage.deleteAlarm();
      const keep = msg.keepPlayers;
      const players = s.players;
      this.state = freshState();
      this.state.timeLimit = s.timeLimit;
      if (keep) for (const [id, p] of Object.entries(players)) this.state.players[id] = { name: p.name, score: 0, last: null };
      await this.save();
      this.broadcast();
    } else if (msg.t === "sync") {
      this.sendTo(ws);
    }
  }

  async next() {
    const s = this.state;
    if (s.phase === "lobby" || s.phase === "leaderboard" || s.phase === "intermission") {
      if (s.qIndex + 1 >= this.qs.length) { s.phase = "end"; await this.save(); this.broadcast(); return; }
      // pindah sesi: tampilkan layar peralihan dulu
      if (s.phase === "leaderboard" && locate(s.qIndex + 1).session !== locate(s.qIndex).session) {
        s.phase = "intermission"; await this.save(); this.broadcast(); return;
      }
      s.qIndex += 1;
      s.phase = "question";
      s.answers = {};
      s.qStart = Date.now() + 800; // beri jeda kecil agar semua layar siap
      s.qEnd = s.qStart + (this.qs[s.qIndex].time || s.timeLimit) * 1000;
      await this.save();
      await this.ctx.storage.setAlarm(s.qEnd + 300);
      this.broadcast();
    } else if (s.phase === "question") {
      await this.reveal();
    } else if (s.phase === "reveal") {
      s.phase = s.qIndex + 1 >= this.qs.length ? "end" : "leaderboard";
      await this.save();
      this.broadcast();
    }
  }

  async reveal() {
    const s = this.state;
    if (s.phase !== "question") return;
    await this.ctx.storage.deleteAlarm();
    for (const [id, p] of Object.entries(s.players)) {
      const a = s.answers[id];
      p.score += a ? a.points : 0;
      p.last = { q: s.qIndex, answered: !!a, correct: !!a && a.points > 0, points: a ? a.points : 0 };
    }
    s.phase = "reveal";
    await this.save();
    this.broadcast();
  }

  async alarm() {
    if (this.state.phase === "question") await this.reveal();
  }

  async webSocketClose(ws) {
    this.broadcastHosts();
  }

  async webSocketError(ws) {
    this.broadcastHosts();
  }

  async save() {
    await this.ctx.storage.put("state", this.state);
  }

  connectedPlayerIds() {
    const ids = new Set();
    for (const w of this.ctx.getWebSockets()) {
      const a = w.deserializeAttachment() || {};
      if (a.role === "player" && a.id && this.state.players[a.id]) ids.add(a.id);
    }
    return [...ids];
  }

  ranking() {
    return Object.entries(this.state.players)
      .map(([id, p]) => ({ id, name: p.name, score: p.score }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }

  hostView() {
    const s = this.state;
    const q = s.qIndex >= 0 ? this.qs[s.qIndex] : null;
    const online = new Set(this.connectedPlayerIds());
    const view = {
      t: "state", role: "host", now: Date.now(),
      ...this.sesInfo(), sessions: SESSIONS.map((x) => ({ name: x.name, n: x.questions.length })),
      todo: this.qs.filter((x) => x.todo).length,
      phase: s.phase, qIndex: s.qIndex,
      timeLimit: s.timeLimit, qStart: s.qStart, qEnd: s.qEnd,
      players: Object.entries(s.players).map(([id, p]) => ({ id, name: p.name, online: online.has(id) })),
      online: online.size,
      answered: Object.keys(s.answers).length,
      ranking: this.ranking(),
    };
    if (q && s.phase !== "lobby") {
      view.question = { rebus: q.rebus, text: q.text, options: q.options, todo: !!q.todo };
      const reveal = s.phase !== "question";
      if (q.media) {
        const { srcReveal, ...m } = q.media;
        view.question.media = { ...m, src: (reveal && srcReveal) || m.src, reveal };
      }
      if (reveal) {
        view.question.correct = q.correct;
        view.question.answer = q.answer;
        view.question.note = q.note;
        const counts = [0, 0, 0, 0];
        for (const a of Object.values(s.answers)) counts[a.choice]++;
        view.counts = counts;
      }
    }
    return view;
  }

  playerView(id) {
    const s = this.state;
    const p = id && s.players[id];
    const ses = this.sesInfo();
    if (!p) return { t: "state", role: "player", joined: false, phase: s.phase };
    const ranking = this.ranking();
    const rank = ranking.findIndex((r) => r.id === id) + 1;
    const q = s.qIndex >= 0 ? this.qs[s.qIndex] : null;
    const view = {
      t: "state", role: "player", joined: true, now: Date.now(),
      ...ses, name: p.name, score: p.score, rank, count: ranking.length,
      phase: s.phase, qIndex: s.qIndex,
      played: this.qs.length - Math.min(p.firstQ || 0, this.qs.length),
      qStart: s.qStart, qEnd: s.qEnd,
      answered: s.phase === "question" ? (s.answers[id] ? s.answers[id].choice : null) : null,
    };
    if (q && (s.phase === "question" || s.phase === "reveal")) { view.options = q.options; view.text = q.text; }
    if (q && s.phase === "reveal") {
      view.correct = q.correct;
      view.answer = q.answer;
      view.myChoice = s.answers[id] ? s.answers[id].choice : null;
      view.last = p.last;
    }
    return view;
  }

  safeSend(ws, obj) {
    try { ws.send(JSON.stringify(obj)); } catch {}
  }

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
