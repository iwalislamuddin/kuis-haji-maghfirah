import { DurableObject } from "cloudflare:workers";
import { QUESTIONS } from "./questions.js";
import { QUESTIONS2 } from "./questions2.js";
export { Doorprize } from "./doorprize.js";

// Tiap sesi = satu kuis tersendiri (Kuis 1, Kuis 2) dengan skor dan juaranya sendiri.
// Peserta tetap di room yang sama: setelah podium Kuis 1, skor kembali 0 dan Kuis 2 dimulai.
const SESSIONS = [
  { name: "Pengetahuan Umum", sub: "Tebak istilah haji dari gambar", questions: QUESTIONS },
  { name: "Pengetahuan Khusus", sub: "Seberapa berkesan perjalanan haji Bapak/Ibu?", questions: QUESTIONS2 },
];
const ALL = SESSIONS.flatMap((x) => x.questions);
const WINNERS = 3; // jumlah juara tiap kuis (podium)
const BOARD = 12;  // jumlah nama di peringkat sementara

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

// Soal video (ada file videonya): lewat fase standby dan replay. Lihat catatan di questions2.js.
const hasClip = (q) => !!(q && q.media && q.media.kind === "video" && q.media.src);
const clipMs = (q) => Math.max(0, (Number(q.media.stopAt) || 0) - (Number(q.media.start) || 0)) * 1000;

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
      // undian hanya untuk admin: tanpa PIN tidak bisa tersambung sama sekali
      const role = url.searchParams.get("role") === "host" || url.pathname === "/ws/undian" ? "host" : "player";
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
    phase: "lobby", // lobby | standby (video siaga) | question | replay (video diputar ulang) | reveal | leaderboard | podium (juara kuis) | intermission | end (juara kuis terakhir)
    qIndex: -1,
    qStart: 0,
    qEnd: 0,
    timeLimit: DEFAULT_TIME,
    players: {}, // id -> { name, score, last: {q, correct, points} }
    answers: {}, // id -> { choice, points } untuk soal saat ini
    results: [], // per kuis yang sudah selesai: [{ id, name, score }] urut peringkat
  };
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get("state")) || freshState();
      if (!this.state.results) this.state.results = [];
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
      num: loc.num, total: loc.total, isLast: loc.num >= loc.total, winners: WINNERS, board: BOARD };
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
        const firstQ = s.phase === "question" || s.phase === "standby" ? s.qIndex : s.qIndex + 1;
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
        if (now > s.qEnd + 500 || now < s.qStart - 500) return;
        const q = this.qs[s.qIndex];
        const correct = choice === q.correct;
        const frac = Math.min(1, Math.max(0, (now - s.qStart) / (s.qEnd - s.qStart)));
        const points = correct ? Math.round(1000 * (1 - frac / 2)) : 0;
        s.answers[att.id] = { choice, points };
        await this.save();
        if (this.connectedPlayerIds().every((id) => s.answers[id])) {
          await this.closeQuestion();
        } else {
          this.broadcast();
        }
      }
      return;
    }

    // host
    if (msg.t === "next") await this.next();
    else if (msg.t === "vreveal" && s.phase === "replay" && msg.q === s.qIndex) await this.reveal();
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
    if (s.phase === "podium") {
      // Kuis ini selesai: simpan hasilnya, lalu semua peserta mulai kuis berikutnya dari skor 0.
      s.results[locate(s.qIndex).session] = this.ranking();
      for (const p of Object.values(s.players)) { p.score = 0; p.last = null; }
      s.phase = "intermission";
      await this.save();
      this.broadcast();
    } else if (s.phase === "lobby" || s.phase === "leaderboard" || s.phase === "intermission") {
      if (s.qIndex + 1 >= this.qs.length) return;
      s.qIndex += 1;
      s.answers = {};
      if (hasClip(this.qs[s.qIndex])) {
        // soal video: siaga dulu, waktu belum berjalan sampai admin memutar video
        s.phase = "standby";
        s.qStart = s.qEnd = 0;
        await this.save();
        this.broadcast();
      } else {
        await this.startQuestion(0);
      }
    } else if (s.phase === "standby") {
      // video diputar sekarang; hitung mundur mulai saat video berhenti di detik pertanyaan
      await this.startQuestion(clipMs(this.qs[s.qIndex]));
    } else if (s.phase === "question") {
      await this.closeQuestion();
    } else if (s.phase === "replay") {
      await this.reveal();
    } else if (s.phase === "reveal") {
      // soal terakhir sebuah kuis langsung ke podium juaranya
      const loc = locate(s.qIndex);
      s.phase = s.qIndex + 1 >= this.qs.length ? "end" : loc.num >= loc.total ? "podium" : "leaderboard";
      await this.save();
      this.broadcast();
    }
  }

  async startQuestion(lead) {
    const s = this.state;
    s.phase = "question";
    s.qStart = Date.now() + 800 + lead; // beri jeda kecil agar semua layar siap
    s.qEnd = s.qStart + (this.qs[s.qIndex].time || s.timeLimit) * 1000;
    await this.save();
    await this.ctx.storage.setAlarm(s.qEnd + 300);
    this.broadcast();
  }

  // Jawaban ditutup. Soal video: putar ulang dulu, kunci dibuka saat video sampai di detik pertanyaan.
  async closeQuestion() {
    const s = this.state;
    if (s.phase !== "question") return;
    const q = this.qs[s.qIndex];
    if (!hasClip(q)) return this.reveal();
    s.phase = "replay";
    await this.save();
    // cadangan kalau layar admin tidak mengirim tanda (mis. tab tertutup)
    await this.ctx.storage.setAlarm(Date.now() + clipMs(q) + 20000);
    this.broadcast();
  }

  async reveal() {
    const s = this.state;
    if (s.phase !== "question" && s.phase !== "replay") return;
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
    if (this.state.phase === "question") await this.closeQuestion();
    else if (this.state.phase === "replay") await this.reveal();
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
      const reveal = !["standby", "question", "replay"].includes(s.phase);
      if (q.media) {
        const { srcReveal, ...m } = q.media;
        view.question.media = { ...m, src: (reveal && srcReveal) || m.src, reveal, clip: hasClip(q) };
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
    // soal pertama kuis yang sedang berjalan, untuk menghitung berapa soal yang diikuti peserta ini
    const cur = locate(Math.max(0, s.qIndex));
    const start = Math.max(0, s.qIndex) - (cur.num - 1);
    const prev = s.phase === "intermission" ? (s.results[ses.session - 1] || []).findIndex((r) => r.id === id) + 1 : 0;
    const view = {
      t: "state", role: "player", joined: true, now: Date.now(), prevRank: prev,
      ...ses, name: p.name, score: p.score, rank, count: ranking.length,
      phase: s.phase, qIndex: s.qIndex,
      played: cur.total - Math.min(Math.max(0, (p.firstQ || 0) - start), cur.total),
      qStart: s.qStart, qEnd: s.qEnd,
      answered: s.phase === "question" ? (s.answers[id] ? s.answers[id].choice : null) : null,
    };
    if (q && ["standby", "question", "replay", "reveal"].includes(s.phase)) { view.options = q.options; view.text = q.text; }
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
