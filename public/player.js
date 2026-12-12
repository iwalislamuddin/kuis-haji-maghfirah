const $ = (id) => document.getElementById(id);
let id = localStorage.getItem("pid");
if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem("pid", id); }
let name = localStorage.getItem("pname") || "";
let S = null, renderedKey = "", joinedOnce = false, waitTimer = 0;


const conn = connect({ role: "player" }, onState, (up) => $("conn").classList.toggle("hidden", up));
conn.onopen = () => { if (name) conn.send({ t: "join", id, name }); else showJoin(); };

function showJoin() {
  renderedKey = "join";
  $("me").innerHTML = "";
  $("main").innerHTML = `<div class="center">
    <h1>Kuis Alumni Haji</h1>
    <p>Reuni Alumni Haji Maghfirah Travel 2023</p>
    <input id="nm" maxlength="24" placeholder="Nama Bapak/Ibu" value="${esc(name)}" autocomplete="name">
    <button class="btn" id="jn">Gabung</button>
  </div>`;
  $("jn").onclick = () => {
    const v = $("nm").value.trim();
    if (!v) { $("nm").focus(); return; }
    name = v; localStorage.setItem("pname", v); joinedOnce = true;
    conn.send({ t: "join", id, name });
  };
  $("nm").onkeydown = (e) => { if (e.key === "Enter") $("jn").click(); };
}

function onState(m) {
  if (m.t === "kicked") { localStorage.removeItem("pname"); name = ""; showJoin(); return; }
  if (m.t !== "state") return;
  if (!m.joined) { if (renderedKey !== "join") showJoin(); return; }
  S = m;
  $("me").innerHTML = `${esc(m.name)}<br><span class="s">${m.score} poin</span>`;
  const key = m.phase + ":" + m.qIndex + ":" + (m.answered ?? "");
  if (key !== renderedKey) { renderedKey = key; render(); }
}

function render() {
  const main = $("main");
  clearTimeout(waitTimer);
  const watch = (h, p) => `<div class="center"><div class="big ok">▶</div><h1>${h}</h1>${S.text ? `<p class="ptext">${esc(S.text)}</p>` : ""}<p>${p}</p></div>`;
  if (S.phase === "standby") {
    main.innerHTML = watch("Lihat video di layar", "Pilihan jawaban muncul di sini setelah video berhenti.");
  } else if (S.phase === "replay") {
    main.innerHTML = watch("Video diputar ulang", "Jawaban segera dibuka. Lihat layar…");
  } else if (S.phase === "question" && S.answered === null && S.qStart - conn.now() > 1500) {
    // soal video: tombol jawaban baru muncul saat video berhenti
    main.innerHTML = watch("Lihat video di layar", "Pilihan jawaban muncul di sini setelah video berhenti.");
    waitTimer = setTimeout(render, S.qStart - conn.now());
  } else if (S.phase === "lobby") {
    main.innerHTML = `<div class="center"><div class="big ok">✓</div><h1>Sudah bergabung!</h1>
      <p>Lihat nama Bapak/Ibu di layar.<br>Tunggu admin memulai kuis.</p>
      <button class="btn ghost" id="chg" style="width:auto;font-size:16px;margin-top:20px">Ganti nama</button></div>`;
    $("chg").onclick = showJoin;
  } else if (S.phase === "question") {
    if (S.answered !== null) {
      main.innerHTML = `<div class="center"><div class="pbtn o${S.answered}" style="width:100%">${SHAPES[S.answered]}<span>${esc(S.options[S.answered])}</span></div>
        <h1 style="margin-top:20px">Jawaban terkirim</h1><p>Tunggu jawaban dibuka di layar…</p></div>`;
      return;
    }
    main.innerHTML = `<div class="ptimer">Kuis ${S.session + 1} · Soal ${S.num}/${S.total} · lihat layar! · <span id="pt"></span></div>
      ${S.text ? `<p class="ptext">${esc(S.text)}</p>` : ""}
      <div class="pgrid">${S.options.map((o, i) => `<button class="pbtn o${i}" data-i="${i}">${SHAPES[i]}<span>${esc(o)}</span></button>`).join("")}</div>`;
    main.querySelectorAll(".pbtn").forEach((b) => b.onclick = () => {
      main.querySelectorAll(".pbtn").forEach((x) => { x.disabled = true; });
      b.classList.add("mine");
      conn.send({ t: "answer", q: S.qIndex, choice: +b.dataset.i });
    });
    tick();
  } else if (S.phase === "reveal") {
    const l = S.last || {};
    if (l.q !== S.qIndex) {
      // baru bergabung saat jawaban sedang dibuka: belum ikut soal ini
      main.innerHTML = `<div class="center"><div class="big ok">✓</div><h1>Sudah bergabung!</h1>
        <p>Bapak/Ibu ikut mulai soal berikutnya.<br>Lihat layar untuk jawaban soal ini.</p></div>`;
      return;
    }
    const head = !l.answered ? `<div class="big no">⏱</div><h1>Waktu habis</h1>`
      : l.correct ? `<div class="big ok">✓</div><h1>Benar! +${l.points}</h1>` : `<div class="big no">✗</div><h1>Belum tepat</h1>`;
    main.innerHTML = `<div class="center">${head}<p>Jawabannya:</p><span class="badge">${esc(S.answer)}</span>
      <p style="margin-top:16px">Peringkat Bapak/Ibu: <b>${S.rank}</b> dari ${S.count}</p></div>`;
  } else if (S.phase === "leaderboard") {
    main.innerHTML = `<div class="center"><p>Peringkat sementara</p><div class="big ok">#${S.rank}</div><p>${S.score} poin<br>Bersiap untuk soal berikutnya…</p></div>`;
  } else if (S.phase === "intermission") {
    main.innerHTML = `<div class="center"><p>Kuis ${S.session} selesai${S.prevRank ? ` · peringkat #${S.prevRank}` : ""}</p>
      <p style="letter-spacing:.15em;color:#8A6A12;font-weight:800;margin-top:14px">BERIKUTNYA · KUIS ${S.session + 1}</p>
      <h1>“${esc(S.sessionName)}”</h1><p>${S.total} soal. Semua mulai lagi dari 0 poin.<br>Tetap di halaman ini, bersiap…</p></div>`;
  } else if (S.phase === "podium" || S.phase === "end") {
    const fin = S.phase === "end";
    main.innerHTML = `<div class="center"><p>Kuis ${S.session + 1} selesai! Peringkat Bapak/Ibu:</p><div class="big ok">#${S.rank}</div>
      ${S.rank <= S.winners ? `<span class="badge">Juara ${S.rank}! Silakan maju</span>` : ""}
      <p>${S.score} poin dari ${S.played} soal</p>
      ${fin ? `<h1 style="font-size:24px;margin-top:16px">Jazakumullahu khairan</h1>` : `<p style="margin-top:16px"><b>Tetap di halaman ini.</b><br>Kuis ${S.session + 2} segera dimulai.</p>`}</div>`;
  }
}

function tick() {
  const el = $("pt");
  if (!el || !S || S.phase !== "question") return;
  el.textContent = Math.max(0, Math.min(Math.ceil((S.qEnd - conn.now()) / 1000), Math.round((S.qEnd - S.qStart) / 1000))) + " detik";
}
setInterval(tick, 250);
