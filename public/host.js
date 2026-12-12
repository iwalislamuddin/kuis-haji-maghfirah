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

// Reset kapan saja (mis. setelah tes yang berhenti di tengah). Tombol kecil di pojok kanan atas.
$("resetAll").onclick = (e) => {
  e.currentTarget.blur();
  if (confirm("RESET KUIS?\n\nSemua peserta dan skor dihapus, kuis kembali ke lobi (Kuis 1). Tidak bisa dibatalkan.")) send("reset", { keepPlayers: false });
};

document.addEventListener("keydown", (e) => {
  if (!S || e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
  if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); primary(); }
  else if (e.key === "f" || e.key === "F") zoom();
  else if (e.key === "Escape") zoom(false);
});

// Foto/video layar penuh: klik medianya atau tekan F; Esc / klik lagi untuk kembali.
const Q_PHASES = ["standby", "question", "replay", "reveal"];
let zPhase = "";
function zoom(on) {
  const m = document.querySelector(".q.hasmedia .media");
  const z = !!m && (on === undefined ? !m.classList.contains("zoom") : on);
  if (m) m.classList.toggle("zoom", z);
  document.body.classList.toggle("zoomed", z);
}
$("main").addEventListener("click", (e) => {
  if (!S || !e.target.closest(".q.hasmedia .media")) return;
  if (S.phase === "standby" && e.target.id === "vid") return; // klik video siaga = putar
  zoom();
});
function primary() {
  if (!S) return;
  if (S.phase === "end" || S.phase === "podium") return;
  send("next");
}

function onState(m) {
  if (m.t !== "state") return;
  S = m;
  const key = m.phase + ":" + m.qIndex;
  if (key !== renderedKey) { renderedKey = key; render(); }
  update();
}

// Gambar pengganti selama foto/video asli belum dimasukkan ke public/media/.
const PH_ART = {
  wajah: '<svg viewBox="0 0 160 90" aria-hidden="true"><g fill="#9FB3A6"><circle cx="38" cy="34" r="13"/><path d="M14 90Q14 54 38 54T62 90Z"/><circle cx="122" cy="34" r="13"/><path d="M98 90Q98 54 122 54T146 90Z"/></g><path d="M52 90Q52 50 80 50T108 90Z" fill="#136A3E"/><circle cx="80" cy="28" r="17" fill="#F2C414"/><text x="80" y="37" text-anchor="middle" font-family="Fredoka,Arial" font-weight="600" font-size="26" fill="#14301F">?</text></svg>',
  lokasi: '<svg viewBox="0 0 160 90" aria-hidden="true"><circle cx="124" cy="24" r="11" fill="#F2C414"/><path d="M0 90L46 30 78 70 102 44 160 90Z" fill="#136A3E"/><path d="M0 90L30 62 60 90Z" fill="#0E5230"/></svg>',
  video: '<svg viewBox="0 0 160 90" aria-hidden="true"><circle cx="80" cy="40" r="30" fill="#136A3E"/><path d="M71 25V55L97 40Z" fill="#F2C414"/><rect x="20" y="80" width="120" height="5" rx="2.5" fill="#9FB3A6"/><rect x="20" y="80" width="70" height="5" rx="2.5" fill="#136A3E"/><rect x="87" y="74" width="5" height="17" rx="2" fill="#B5533C"/></svg>',
};

function mediaHtml(m) {
  if (!m) return "";
  if (!m.src) {
    return `<div class="media ph">${PH_ART[m.kind] || PH_ART.lokasi}<p>${esc(m.label || "Foto")}</p><small>placeholder</small></div>`;
  }
  if (m.kind === "video") return `<div class="media"><video id="vid" src="${esc(m.src)}" playsinline preload="auto"></video></div>`;
  return `<div class="media"><img src="${esc(m.src)}" alt=""></div>`;
}

// Soal video. standby: siaga di detik start. question: putar sampai stopAt lalu berhenti.
// replay: putar ulang dari start; di stopAt kirim tanda ke server agar kunci dibuka, video terus jalan.
let vidTimer = 0;
function runVideo(m) {
  const v = $("vid");
  clearInterval(vidTimer);
  if (!v) return;
  const stop = Number(m.stopAt) || 0, start = Number(m.start) || 0, end = Number(m.endAt) || 0;
  const phase = S.phase, qi = S.qIndex;
  const play = () => v.play().catch(() => { v.controls = true; });
  const until = (t, fn) => {
    vidTimer = setInterval(() => {
      if (!v.isConnected) return clearInterval(vidTimer);
      if (v.currentTime >= t || v.ended) { clearInterval(vidTimer); fn(); }
    }, 40);
  };
  const toEnd = () => { if (end > stop) until(end, () => v.pause()); };
  const go = () => {
    if (phase === "standby") { v.pause(); v.currentTime = start; }
    else if (phase === "question") {
      if (!stop || conn.now() >= S.qStart) { v.pause(); if (stop) v.currentTime = stop; return; } // mis. halaman dimuat ulang
      v.currentTime = start; play();
      until(stop, () => v.pause());
    } else if (phase === "replay") {
      v.currentTime = start; play();
      until(stop, () => send("vreveal", { q: qi }));
    } else {
      // jawaban dibuka: kalau sedang berjalan (dari replay) biarkan; kalau tidak, lanjut dari sedikit sebelum stopAt
      if (v.paused || v.ended) { v.currentTime = Math.max(start, stop - 2); play(); }
      toEnd();
    }
  };
  if (v.readyState >= 1) go(); else v.addEventListener("loadedmetadata", go, { once: true });
}

function optsHtml(q, reveal, counts) {
  const long = q.options.some((o) => o.length > 20);
  return `<div class="opts${long ? " long" : ""}">` + q.options.map((o, i) => {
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
        <h1>Kuis Alumni Haji</h1>
        <p class="join" style="color:var(--g);font-weight:800">${S.sessions.map((x, i) => `Kuis ${i + 1} “${esc(x.name)}”`).join(" · ")}</p>
        <p class="join">Buka di HP, lalu masukkan nama:</p>
        <div class="url">${esc(joinUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</div>
        <div class="names" id="names"></div>
      </div>
      <div class="qr" id="qr"></div>
    </div>`;
    const qr = qrcode(0, "M"); qr.addData(joinUrl); qr.make();
    $("qr").innerHTML = qr.createImgTag(10, 0);
    foot.innerHTML = `<span class="hint" id="hint"></span>
      ${S.todo ? `<span class="hint warn">⚠ ${S.todo} soal masih memakai isi/kunci sementara</span>` : ""}
      <label class="hint" style="margin-right:1vw">Waktu per soal
        <select id="tl" style="font-size:2vh;padding:.3em;border-radius:8px">${[10, 15, 20, 30, 45].map((s) => `<option value="${s}">${s} detik</option>`).join("")}</select></label>
      <button class="btn" id="go">Mulai kuis ▸</button>`;
    $("tl").onchange = (e) => send("time", { s: +e.target.value });
    $("go").onclick = primary;
  } else if (["standby", "question", "replay", "reveal"].includes(S.phase)) {
    const q = S.question, rev = S.phase === "reveal";
    const head = `${q.text ? `<h2 class="qtext${q.media ? "" : " solo"}">${esc(q.text)}</h2>` : ""}
      ${q.rebus ? `<div class="rebus">${q.rebus}</div>` : ""}`;
    const tail = `${rev ? `<p class="answerline"><span class="badge" style="font-size:4vh;padding:.5vh 3vh">${esc(q.answer)}</span>${q.todo ? ` <span class="warn">(kunci sementara)</span>` : ""}${q.note ? `<br><span style="display:inline-block;margin-top:1.2vh">${esc(q.note)}</span>` : ""}</p>` : ""}
      ${optsHtml(q, rev, S.counts || [])}`;
    const qEl = main.querySelector(".q"), vid = $("vid");
    if (vid && qEl && +qEl.dataset.q === S.qIndex) {
      // soal video yang sama: elemen video dibiarkan di tempatnya supaya tidak terputus
      const med = vid.parentNode;
      [...qEl.children].forEach((c) => { if (c !== med) c.remove(); });
      med.insertAdjacentHTML("beforebegin", head);
      med.insertAdjacentHTML("afterend", tail);
      qEl.classList.toggle("small", rev);
    } else {
      main.innerHTML = `<div class="q ${rev ? "small" : ""}${q.media ? " hasmedia" : ""}" data-q="${S.qIndex}">${head}${mediaHtml(q.media)}${tail}</div>`;
    }
    if (q.media) runVideo(q.media);
    if ($("vid")) $("vid").onclick = () => { if (S.phase === "standby") primary(); };
    main.querySelectorAll(".tt").forEach((el) => { if (el.textContent.length > 4) el.classList.add("long"); });
    const last = S.isLast;
    foot.innerHTML = S.phase === "standby"
      ? `<span class="hint">Enter / Spasi untuk memutar video. Waktu menjawab mulai saat video berhenti.</span><button class="btn" id="go">▶ Putar video</button>`
      : S.phase === "replay"
      ? `<span class="hint">Video diputar ulang · jawaban muncul di detik pertanyaan</span><button class="btn ghost" id="go">Buka jawaban sekarang</button>`
      : rev
      ? `<span class="hint">Spasi / → untuk lanjut</span><button class="btn" id="go">${last ? `Lihat juara Kuis ${S.session + 1} ▸` : "Lihat peringkat ▸"}</button>`
      : `<span class="hint">Jawaban terbuka otomatis saat waktu habis atau semua sudah menjawab</span><button class="btn ghost" id="go">Buka jawaban sekarang</button>`;
    $("go").onclick = primary;
  } else if (S.phase === "leaderboard") {
    const top = S.ranking.slice(0, S.board);
    main.innerHTML = `<div class="board interim"><h2>Peringkat sementara Kuis ${S.session + 1} · ${S.board} besar</h2><div class="cols">${top.map((r, i) =>
      `<div class="row"><span class="rk">${i + 1}</span><span class="nm">${esc(r.name)}</span><span class="sc">${r.score}</span></div>`).join("") || "<p>Belum ada peserta.</p>"}</div></div>`;
    foot.innerHTML = `<span class="hint">Spasi / → untuk lanjut</span><button class="btn" id="go">Soal berikutnya ▸</button>`;
    $("go").onclick = primary;
  } else if (S.phase === "intermission") {
    main.innerHTML = `<div class="inter">
      <p class="kicker f">KUIS ${S.session} SELESAI · BERIKUTNYA</p>
      <p class="sesn f">KUIS ${S.session + 1}</p>
      <h1>“${esc(S.sessionName)}”</h1>
      <p class="sub">${esc(S.sessionSub || "")}</p>
      <p class="cnt f">${S.total} soal · semua mulai lagi dari 0 poin</p>
    </div>`;
    foot.innerHTML = `<span class="hint">Spasi / → untuk lanjut</span><button class="btn" id="go">Mulai Kuis ${S.session + 1} ▸</button>`;
    $("go").onclick = primary;
  } else if (S.phase === "podium" || S.phase === "end") {
    // juara kuis yang baru selesai: 3 besar
    const r = S.ranking, order = [1, 0, 2], fin = S.phase === "end";
    main.innerHTML = `<div class="board"><p class="kicker f" style="color:#8A6A12;letter-spacing:.3em;font-size:2.6vh;margin:0">JUARA KUIS ${S.session + 1}</p>
      <h2>“${esc(S.sessionName)}”</h2>
      <div class="podium">${order.map((i) => r[i] ? `<div class="pod p${i + 1}"><div class="nm">${esc(r[i].name)}</div>
        <div class="blk"><span class="n">${i + 1}</span><span class="s">${r[i].score} poin</span></div></div>` : "").join("")}</div></div>`;
    if (!fin) {
      // tombol saja (tanpa spasi), supaya tidak terlewat saat penyerahan hadiah
      foot.innerHTML = `<span class="hint">Penyerahan hadiah Kuis ${S.session + 1}. Peserta tetap di halaman kuis.</span>
        <button class="btn" id="go">Lanjut ke Kuis ${S.session + 2} ▸</button>`;
      $("go").onclick = () => send("next");
      return;
    }
    foot.innerHTML = `<span class="hint">Jazakumullahu khairan. Semoga menjadi haji mabrur.</span>
      <button class="btn ghost" id="again">Main lagi (nama tetap, skor 0)</button>
      <button class="btn danger" id="reset">Reset semua</button>`;
    $("again").onclick = () => confirm("Mulai ulang dari Kuis 1 dengan peserta yang sama? Skor kembali 0.") && send("reset", { keepPlayers: true });
    $("reset").onclick = () => confirm("Hapus semua peserta dan skor?") && send("reset", { keepPlayers: false });
  }
}

function update() {
  // mode soal: header/footer tipis. Layar penuh ditutup saat jawaban dibuka atau soal berganti.
  document.body.classList.toggle("qm", Q_PHASES.includes(S.phase));
  if (zPhase !== S.phase + ":" + S.qIndex) {
    const keep = zPhase.split(":")[1] === String(S.qIndex) && (S.phase === "question" || S.phase === "replay");
    zPhase = S.phase + ":" + S.qIndex;
    if (!keep) zoom(false);
  }
  if (S.phase === "lobby") {
    const n = $("names");
    if (n) n.innerHTML = S.players.map((p) => `<span class="chip ${p.online ? "" : "off"}">${esc(p.name)}<button title="Keluarkan" data-id="${esc(p.id)}">×</button></span>`).join("");
    n && n.querySelectorAll("button").forEach((b) => b.onclick = () => confirm("Keluarkan peserta ini?") && send("kick", { id: b.dataset.id }));
    if ($("hint")) $("hint").textContent = `${S.online} peserta terhubung`;
    if ($("tl")) $("tl").value = S.timeLimit;
    $("stat").innerHTML = "";
  } else if (S.phase === "question") {
    $("stat").innerHTML = `<span>Kuis ${S.session + 1} · Soal ${S.num}/${S.total}</span><span>${S.answered}/${S.online} menjawab</span><span class="timer f" id="timer"></span>`;
    tick();
  } else if (S.phase === "reveal" || S.phase === "replay" || S.phase === "standby") {
    $("stat").innerHTML = `<span>Kuis ${S.session + 1} · Soal ${S.num}/${S.total}</span>${S.phase === "standby" ? "" : `<span>${S.answered} menjawab</span>`}`;
  } else {
    $("stat").innerHTML = S.phase === "leaderboard" ? `<span>Kuis ${S.session + 1} · selesai ${S.num}/${S.total} soal</span>` : "";
  }
}

function tick() {
  const t = $("timer");
  if (!t || !S || S.phase !== "question") return;
  const left = Math.max(0, Math.ceil((S.qEnd - conn.now()) / 1000));
  const total = Math.min(Math.round((S.qEnd - S.qStart) / 1000), left);
  t.textContent = Math.max(0, total);
  t.classList.toggle("low", left <= 5);
}
setInterval(tick, 200);
