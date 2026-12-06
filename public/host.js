const $ = (id) => document.getElementById(id);
let conn = null, S = null, renderedKey = "";
const joinUrl = location.origin + "/";

async function login(pin) {
  const r = await fetch("/api/check-pin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pin }) });
  if (!r.ok) { $("pinErr").textContent = "PIN salah."; sessionStorage.removeItem("pin"); return; }
  sessionStorage.setItem("pin", pin);
  $("pinView").classList.add("hidden");
  $("app").classList.remove("hidden");
  conn = connect({ role: "host", pin }, onState, (up) => { if (!up) $("stat").textContent = "Menyambung ulang…"; });
}
$("pinBtn").onclick = () => login($("pin").value.trim());
$("pin").onkeydown = (e) => { if (e.key === "Enter") $("pinBtn").click(); };
if (sessionStorage.getItem("pin")) login(sessionStorage.getItem("pin"));

function send(t, extra = {}) { conn && conn.send({ t, ...extra }); }

document.addEventListener("keydown", (e) => {
  if (!S || e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
  if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); primary(); }
});
function primary() {
  if (!S) return;
  if (S.phase === "end") return;
  send("next");
}

function onState(m) {
  if (m.t !== "state") return;
  S = m;
  const key = m.phase + ":" + m.qIndex;
  if (key !== renderedKey) { renderedKey = key; render(); }
  update();
}

function optsHtml(q, reveal, counts) {
  return '<div class="opts">' + q.options.map((o, i) => {
    let cls = `opt o${i}`;
    if (reveal) cls += i === q.correct ? " right" : " dim";
    const cnt = reveal ? `<span class="cnt">${counts[i]}</span>` : "";
    return `<div class="${cls}">${SHAPES[i]}<span>${esc(o)}</span>${cnt}</div>`;
  }).join("") + "</div>";
}

function render() {
  const main = $("main"), foot = $("foot");
  if (S.phase === "lobby") {
    main.innerHTML = `<div class="lobby">
      <div>
        <p class="kicker f">REUNI ALUMNI HAJI 2023</p>
        <h1>Tebak Istilah Haji</h1>
        <p class="join">Buka di HP, lalu masukkan nama:</p>
        <div class="url">${esc(joinUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</div>
        <div class="names" id="names"></div>
      </div>
      <div class="qr" id="qr"></div>
    </div>`;
    const qr = qrcode(0, "M"); qr.addData(joinUrl); qr.make();
    $("qr").innerHTML = qr.createImgTag(10, 0);
    foot.innerHTML = `<span class="hint" id="hint"></span>
      <label class="hint" style="margin-right:1vw">Waktu per soal
        <select id="tl" style="font-size:2vh;padding:.3em;border-radius:8px">${[10, 15, 20, 30, 45].map((s) => `<option value="${s}">${s} detik</option>`).join("")}</select></label>
      <button class="btn" id="go">Mulai kuis ▸</button>`;
    $("tl").onchange = (e) => send("time", { s: +e.target.value });
    $("go").onclick = primary;
  } else if (S.phase === "question" || S.phase === "reveal") {
    const q = S.question, rev = S.phase === "reveal";
    main.innerHTML = `<div class="q ${rev ? "small" : ""}">
      <div class="rebus ${q.pil ? "tight" : ""}">${q.rebus}</div>
      ${rev ? `<p class="answerline"><span class="badge" style="font-size:4vh;padding:.5vh 3vh">${esc(q.answer)}</span><br><span style="display:inline-block;margin-top:1.2vh">${esc(q.note)}</span></p>` : ""}
      ${optsHtml(q, rev, S.counts || [])}
    </div>`;
    main.querySelectorAll(".tt").forEach((el) => { if (el.textContent.length > 4) el.classList.add("long"); });
    const last = S.qIndex + 1 >= S.total;
    foot.innerHTML = rev
      ? `<span class="hint">Spasi / → untuk lanjut</span><button class="btn" id="go">${last ? "Lihat juara ▸" : "Lihat peringkat ▸"}</button>`
      : `<span class="hint">Jawaban terbuka otomatis saat waktu habis atau semua sudah menjawab</span><button class="btn ghost" id="go">Buka jawaban sekarang</button>`;
    $("go").onclick = primary;
  } else if (S.phase === "leaderboard") {
    const top = S.ranking.slice(0, 5);
    main.innerHTML = `<div class="board"><h2>Peringkat sementara</h2>${top.map((r, i) =>
      `<div class="row"><span class="rk">${i + 1}</span><span class="nm">${esc(r.name)}</span><span class="sc">${r.score}</span></div>`).join("") || "<p>Belum ada peserta.</p>"}</div>`;
    foot.innerHTML = `<span class="hint">Spasi / → untuk lanjut</span><button class="btn" id="go">Soal berikutnya ▸</button>`;
    $("go").onclick = primary;
  } else if (S.phase === "end") {
    const r = S.ranking, order = [1, 0, 2];
    main.innerHTML = `<div class="board"><h2>Selamat kepada para juara!</h2>
      <div class="podium">${order.map((i) => r[i] ? `<div class="pod p${i + 1}"><div class="nm">${esc(r[i].name)}</div>
        <div class="blk"><span class="n">${i + 1}</span><span class="s">${r[i].score} poin</span></div></div>` : "").join("")}</div></div>`;
    foot.innerHTML = `<span class="hint">Jazakumullahu khairan. Semoga menjadi haji mabrur.</span>
      <button class="btn ghost" id="again">Main lagi (nama tetap, skor 0)</button>
      <button class="btn danger" id="reset">Reset semua</button>`;
    $("again").onclick = () => confirm("Mulai ulang dengan peserta yang sama? Skor kembali 0.") && send("reset", { keepPlayers: true });
    $("reset").onclick = () => confirm("Hapus semua peserta dan skor?") && send("reset", { keepPlayers: false });
  }
}

function update() {
  if (S.phase === "lobby") {
    const n = $("names");
    if (n) n.innerHTML = S.players.map((p) => `<span class="chip ${p.online ? "" : "off"}">${esc(p.name)}<button title="Keluarkan" data-id="${esc(p.id)}">×</button></span>`).join("");
    n && n.querySelectorAll("button").forEach((b) => b.onclick = () => confirm("Keluarkan peserta ini?") && send("kick", { id: b.dataset.id }));
    if ($("hint")) $("hint").textContent = `${S.online} peserta terhubung`;
    if ($("tl")) $("tl").value = S.timeLimit;
    $("stat").innerHTML = "";
  } else if (S.phase === "question") {
    $("stat").innerHTML = `<span>Soal ${S.qIndex + 1}/${S.total}</span><span>${S.answered}/${S.online} menjawab</span><span class="timer f" id="timer"></span>`;
    tick();
  } else if (S.phase === "reveal") {
    $("stat").innerHTML = `<span>Soal ${S.qIndex + 1}/${S.total}</span><span>${S.answered} menjawab</span>`;
  } else {
    $("stat").innerHTML = S.phase === "leaderboard" ? `<span>Selesai ${S.qIndex + 1}/${S.total} soal</span>` : "";
  }
}

function tick() {
  const t = $("timer");
  if (!t || !S || S.phase !== "question") return;
  const left = Math.max(0, Math.ceil((S.qEnd - conn.now()) / 1000));
  const total = Math.min(S.timeLimit, Math.ceil((S.qEnd - conn.now()) / 1000));
  t.textContent = Math.max(0, total);
  t.classList.toggle("low", left <= 5);
}
setInterval(tick, 200);
