// Layar admin door prize: kumpulkan nama (QR), lalu undi dengan balap unta (1–3 pemenang sekali balap).
// Pemenang dipilih server; di sini hanya animasi menuju nama yang sudah ditentukan.
const $ = (id) => document.getElementById(id);
const joinUrl = location.origin + "/undian";
const COLORS = [["#136A3E", "#FFF8EA"], ["#F2C414", "#14301F"], ["#B5533C", "#FFF8EA"], ["#2E6FB0", "#FFF8EA"], ["#C49A2C", "#14301F"], ["#0E5230", "#FFF8EA"]];
let conn = null, S = null, phaseKey = "", footKey = "", idleKey = "";
let count = Math.min(3, Math.max(1, +localStorage.getItem("dpCount") || 1)); // pemenang per balap
const MEDAL = ["🥇", "🥈", "🥉"];
let busy = false, animSeq = 0, shownSeq = 0;
let sound = localStorage.getItem("dpSound") !== "0";

async function login(pin) {
  const r = await fetch("/api/check-pin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pin }) });
  if (!r.ok) { $("pinErr").textContent = "PIN salah."; sessionStorage.removeItem("pin"); return; }
  sessionStorage.setItem("pin", pin);
  $("pinView").classList.add("hidden");
  $("app").classList.remove("hidden");
  conn = connect({ role: "host", pin }, onState, null, "/ws/undian");
}
$("pinBtn").onclick = () => login($("pin").value.trim());
$("pin").onkeydown = (e) => { if (e.key === "Enter") $("pinBtn").click(); };
if (sessionStorage.getItem("pin")) login(sessionStorage.getItem("pin"));

function send(t, extra = {}) { conn && conn.send({ t, ...extra }); }

// ---------- suara ----------
let AC = null;
function tone(f, d = 0.04, type = "square", v = 0.04, when = 0) {
  if (!sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime + when;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g).connect(AC.destination);
    o.start(t0); o.stop(t0 + d);
  } catch {}
}
let lastTick = 0;
function tick() { const n = performance.now(); if (n - lastTick < 45) return; lastTick = n; tone(880, 0.03); }
function fanfare() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.4, "triangle", 0.12, i * 0.13)); }

// ---------- alat bantu ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const easeOut = (t) => 1 - Math.pow(1 - t, 4);
function anim(dur, fn) {
  return new Promise((res) => {
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      fn(t);
      if (t < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// Nama yang masih bisa menang.
function pool() {
  const out = new Set(S.gone);
  S.winners.forEach((w) => out.add(w.id));
  return S.entries.filter((e) => !out.has(e.id));
}

// ---------- state ----------
function onState(m) {
  if (m.t !== "state") return;
  S = m;
  if (S.phase !== phaseKey) { phaseKey = S.phase; footKey = ""; idleKey = ""; build(); }
  update();
}

function build() {
  const main = $("main");
  if (S.phase === "daftar") {
    main.innerHTML = `<div class="lobby">
      <div>
        <p class="kicker f">REUNI ALUMNI HAJI 2023</p>
        <h1>Undian Door Prize</h1>
        <p class="join">Mau ikut? Buka di HP, lalu tulis nama:</p>
        <div class="url">${esc(joinUrl.replace(/^https?:\/\//, ""))}</div>
        <div class="names dpnames" id="names"></div>
      </div>
      <div class="qr" id="qr"></div>
    </div>`;
    const qr = qrcode(0, "M"); qr.addData(joinUrl); qr.make();
    $("qr").innerHTML = qr.createImgTag(10, 0);
  } else {
    main.innerHTML = `<div class="dp"><div id="stage"></div>
      <aside class="wins"><h3>🎁 Pemenang</h3><ol id="wins"></ol><button id="rewin">Ulang dari awal (nama tetap)</button></aside></div>`;
    $("rewin").onclick = () => !busy && confirm("Hapus daftar pemenang dan undi dari awal? Nama peserta tetap.") && send("reset", { keepNames: true });
  }
}

function update() {
  const p = pool();
  $("stat").innerHTML = `<span>${S.entries.length} nama</span>${S.phase === "undi" ? `<span>${p.length} belum menang</span>` : ""}
    <button id="snd" title="Suara" style="background:none;font-size:3vh">${sound ? "🔊" : "🔇"}</button>`;
  $("snd").onclick = () => { sound = !sound; localStorage.setItem("dpSound", sound ? "1" : "0"); update(); };

  if (S.phase === "daftar") {
    const n = $("names");
    n.classList.toggle("many", S.entries.length > 30);
    n.innerHTML = S.entries.map((e) => `<span class="chip ${e.online || e.manual ? "" : "off"}">${esc(e.name)}<button title="Hapus" data-id="${esc(e.id)}">×</button></span>`).join("");
    n.querySelectorAll("button").forEach((b) => b.onclick = () => confirm("Hapus nama ini dari undian?") && send("remove", { id: b.dataset.id }));
    n.scrollTop = n.scrollHeight;
    foot("daftar");
    return;
  }

  $("wins").innerHTML = S.winners.map((w, i) => `<li><span class="n">${i + 1}</span><span>${esc(w.name)}${w.prize ? `<small>${esc(w.prize)}</small>` : ""}</span></li>`).join("")
    || `<li class="empty">Belum ada pemenang.</li>`;
  const d = S.draw;
  if (d && !d.shown) {
    if (animSeq !== d.seq) { animSeq = d.seq; run(d); }
  } else if (d && d.shown) {
    if (!busy && shownSeq !== d.seq + ":" + d.picks.map((p) => p.id).join(",")) showWinner(d, false);
  } else if (!busy) {
    idle();
  }
  foot(busy || (d && !d.shown) ? "busy" : d ? "won" : "ready");
}

function foot(state) {
  const k = S.phase + ":" + state + ":" + (state === "ready" ? count : state === "won" ? S.draw.picks.map((p) => p.id).join(",") : "");
  if (k === footKey) { if (state === "ready") $("go").disabled = !pool().length; return; }
  footKey = k;
  const f = $("foot");
  if (state === "daftar") {
    f.innerHTML = `<span class="left"><input type="text" id="add" maxlength="24" placeholder="Tambah nama (tanpa HP)"><button class="btn ghost sm" id="addb">＋ Tambah</button>
      <button class="btn ghost sm" id="bulk">📋 Tempel daftar nama</button>
      <button class="btn danger sm" id="reset">Kosongkan</button></span>
      <button class="btn" id="go">Tutup pendaftaran &amp; mulai undian ▸</button>`;
    const add = () => { const v = $("add").value.trim(); if (v) { send("add", { name: v }); $("add").value = ""; } $("add").focus(); };
    $("addb").onclick = add;
    $("add").onkeydown = (e) => { if (e.key === "Enter") add(); };
    $("bulk").onclick = openBulk;
    $("reset").onclick = () => confirm("Hapus SEMUA nama dan pemenang?") && send("reset", { keepNames: false });
    $("go").onclick = () => send("phase", { p: "undi" });
  } else if (state === "ready") {
    f.innerHTML = `<span class="left"><button class="btn ghost sm" id="back">◂ Pendaftaran</button>
      <span class="hint">Pemenang sekali balap:</span>
      <span class="modes">${[1, 2, 3].map((n) => `<button data-n="${n}" class="${n === count ? "on" : ""}">${n}</button>`).join("")}</span></span>
      <input type="text" id="prize" maxlength="40" placeholder="Hadiah (boleh kosong)">
      <button class="btn" id="go">🐪 MULAI BALAP ▸</button>`;
    $("back").onclick = () => send("phase", { p: "daftar" });
    f.querySelectorAll(".modes button").forEach((b) => b.onclick = () => {
      const keep = $("prize").value;
      count = +b.dataset.n; localStorage.setItem("dpCount", count); idleKey = ""; update(); $("prize").value = keep;
    });
    $("go").disabled = !pool().length;
    $("go").onclick = () => { tone(1, 0.01, "sine", 0.0001); send("draw", { count, prize: $("prize").value }); };
    $("prize").onkeydown = (e) => { if (e.key === "Enter") $("go").click(); };
  } else if (state === "busy") {
    f.innerHTML = `<span class="hint">Sedang mengundi…</span>`;
  } else {
    const ps = S.draw.picks;
    f.innerHTML = `<span class="left"><span class="hint">Tidak hadir (hangus):</span>
      ${ps.map((p) => `<button class="btn danger sm" data-id="${esc(p.id)}" data-nm="${esc(p.name)}">✕ ${esc(p.name)}</button>`).join("")}</span>
      <button class="btn" id="go">Undian berikutnya ▸</button>`;
    f.querySelectorAll("[data-id]").forEach((b) => b.onclick = () =>
      confirm(`${b.dataset.nm} tidak hadir? Hadiahnya hangus, namanya dicoret dan tidak diundi lagi.`) && send("void", { id: b.dataset.id }));
    $("go").onclick = () => send("clear");
  }
}

// ---------- tempel daftar nama (peserta tidak perlu mendaftar sendiri) ----------
const NAME_MAX = 24; // sama dengan batas di server
// Satu nama per baris; nomor urut di depan ("1. ", "2) ") dibuang. Nama kembar dan yang sudah terdaftar dilewati.
function parseNames(text) {
  const have = new Set(S.entries.map((e) => e.name.toLowerCase()));
  const names = [], skipped = [], cut = [];
  for (const line of text.split(/\r?\n/)) {
    const full = line.replace(/^\s*\d+\s*[.)\-:]?\s+/, "").trim().replace(/\s+/g, " ");
    if (!full) continue;
    const name = full.slice(0, NAME_MAX).trim();
    if (have.has(name.toLowerCase())) { skipped.push(full); continue; }
    have.add(name.toLowerCase());
    names.push(name);
    if (full.length > NAME_MAX) cut.push(name);
  }
  return { names, skipped, cut };
}

function openBulk() {
  let d = $("bulkDlg");
  if (!d) {
    d = document.createElement("dialog");
    d.id = "bulkDlg"; d.className = "bulk";
    d.innerHTML = `<h3 class="f">Tempel daftar nama</h3>
      <p>Satu nama per baris. Boleh langsung disalin dari Excel atau WhatsApp; nomor urut di depan dibuang otomatis.</p>
      <textarea id="bulkTxt" spellcheck="false" placeholder="H. Ahmad Fauzi&#10;Hj. Siti Aminah&#10;…"></textarea>
      <p id="bulkInfo" class="info"></p>
      <div class="row"><button class="btn ghost sm" id="bulkNo">Batal</button><button class="btn" id="bulkOk">Masukkan</button></div>`;
    document.body.appendChild(d);
    const info = () => {
      const r = parseNames($("bulkTxt").value);
      $("bulkOk").disabled = !r.names.length;
      $("bulkOk").textContent = r.names.length ? `Masukkan ${r.names.length} nama` : "Masukkan";
      $("bulkInfo").innerHTML = [
        r.skipped.length ? `Dilewati karena kembar/sudah ada (${r.skipped.length}): ${esc(r.skipped.join(", "))}` : "",
        r.cut.length ? `Dipotong menjadi ${NAME_MAX} huruf (${r.cut.length}): ${esc(r.cut.join(", "))}` : "",
      ].filter(Boolean).join("<br>");
      return r;
    };
    $("bulkTxt").oninput = info;
    $("bulkNo").onclick = () => d.close();
    $("bulkOk").onclick = () => { const r = info(); if (r.names.length) send("addMany", { names: r.names }); d.close(); };
    d.info = info;
  }
  $("bulkTxt").value = "";
  d.info();
  d.showModal();
  $("bulkTxt").focus();
}

// ---------- layar siap ----------
function idle() {
  const p = pool();
  const k = count + ":" + p.map((e) => e.id).join(",");
  if (k === idleKey) return;
  idleKey = k; shownSeq = "";
  const st = $("stage");
  if (!p.length) {
    st.innerHTML = `<div class="idle"><div class="em">🎁</div><h2>${S.entries.length ? "Semua nama sudah terundi" : "Belum ada nama"}</h2>
      <p>${S.entries.length ? "Alhamdulillah, door prize selesai." : "Kembali ke pendaftaran untuk mengumpulkan nama."}</p></div>`;
    return;
  }
  const n = Math.min(count, p.length);
  st.innerHTML = `<div class="idle"><div class="em">🐪</div><h2>${p.length} unta siap berlomba</h2><p>${n} pemenang sekali balap</p></div>`;
}

// Pemeran balapan: semua nama (maksimal `max`); pemenang diberi `place` 1..3, yang lain 0.
function cast(entries, picks, max) {
  const ids = new Set(picks.map((p) => p.id));
  const others = shuffle(entries.filter((e) => !ids.has(e.id))).slice(0, Math.max(0, max - picks.length));
  return shuffle([...picks.map((p, i) => ({ name: p.name, place: i + 1 })), ...others.map((e) => ({ name: e.name, place: 0 }))]);
}
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- balap unta: semua nama ikut berlari, 1–3 unta terdepan menang ----------
async function animUnta(st, entries, picks) {
  const racers = cast(entries, picks, 150);
  const W = st.clientWidth, H = st.clientHeight, vh = innerHeight / 100;
  const s = Math.max(5 * vh, Math.min(10 * vh, H / Math.sqrt(racers.length) / 1.6)); // ukuran unta
  st.innerHTML = `<div class="field"><div class="title f">BALAP UNTA · ${racers.length} PESERTA · ${picks.length} PEMENANG</div><div class="fin"></div>
    ${racers.map((r) => `<div class="cm" style="font-size:${s}px"><b>${esc(r.name)}</b><span style="animation-delay:-${Math.random().toFixed(2)}s">🐪</span></div>`).join("")}</div>`;
  const els = [...st.querySelectorAll(".cm")];
  const top0 = 7 * vh, span = Math.max(0, H - top0 - s * 1.45);
  // para pemenang dipisah jalurnya supaya label juara tidak bertumpuk
  const bands = shuffle(picks.map((_, i) => i));
  racers.forEach((r, i) => {
    r.y = top0 + (racers.length === 1 ? span / 2 : Math.random() * span);
    if (r.place && picks.length > 1) r.y = top0 + span * (bands[r.place - 1] + rnd(0.25, 0.75)) / picks.length;
    // juara 1 tepat di garis finis, juara 2 dan 3 sedikit di belakangnya, sisanya tertinggal
    r.f = r.place ? 1 - (r.place - 1) * 0.045 : rnd(0.45, 0.86);
    r.a = rnd(-1.6, 1.6); r.b = rnd(1.5, 4); r.ph = rnd(0, 6);
    els[i].style.top = r.y + "px";
    els[i].style.zIndex = Math.round(r.y);
  });
  const dist = W - s * 1.2 - 5 * vh;
  let step = 0;
  await sleep(1000);
  await anim(11000, (t) => {
    racers.forEach((r, i) => {
      const wob = r.a * Math.sin(r.b * Math.PI * t + r.ph) * t * (1 - t);
      els[i].style.transform = `translateX(${Math.max(0, r.f * (t + wob)) * dist}px)`;
    });
    const k = Math.floor(t * 70);
    if (k !== step) { step = k; tone(170 + (k % 2) * 60, 0.03, "triangle", 0.05); }
  });
  els.forEach((el, i) => {
    const r = racers[i];
    el.classList.add(r.place ? "win" : "lose");
    if (r.place) el.querySelector("b").textContent = (picks.length > 1 ? MEDAL[r.place - 1] + " " : "") + r.name;
  });
  await sleep(2200);
}

async function run(d) {
  busy = true;
  foot("busy");
  try { await animUnta($("stage"), pool(), d.picks); } catch (e) { console.error(e); }
  showWinner(d, true);
  busy = false;
  send("shown", { seq: d.seq });
}

function showWinner(d, party) {
  const key = d.seq + ":" + d.picks.map((p) => p.id).join(",");
  shownSeq = key; idleKey = "";
  const st = $("stage");
  const old = st.querySelector(".winner"); if (old) old.remove();
  if (!party) st.innerHTML = "";
  const el = document.createElement("div");
  const many = d.picks.length > 1;
  el.className = "winner" + (many ? " multi" : "");
  el.innerHTML = `<canvas></canvas><p class="k">🎉 Selamat kepada</p>
    ${d.picks.map((p, i) => `<div class="nm${p.name.length > 14 ? " long" : ""}">${many ? `<span class="md">${MEDAL[i]}</span>` : ""}${esc(p.name)}</div>`).join("")}
    ${d.prize ? `<span class="pz">${esc(d.prize)}</span>` : ""}`;
  st.appendChild(el);
  if (party) { fanfare(); confetti(el.querySelector("canvas")); }
}

function confetti(cv) {
  const w = cv.width = cv.clientWidth, h = cv.height = cv.clientHeight, c = cv.getContext("2d");
  const ps = Array.from({ length: 170 }, () => ({
    x: Math.random() * w, y: -Math.random() * h * 0.6, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4,
    s: 6 + Math.random() * 9, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, col: pick(COLORS)[0],
  }));
  anim(5000, (t) => {
    if (!cv.isConnected) return;
    c.clearRect(0, 0, w, h);
    c.globalAlpha = t > 0.8 ? (1 - t) / 0.2 : 1;
    for (const p of ps) {
      p.x += p.vx; p.y += p.vy; p.r += p.vr;
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col;
      c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore();
    }
  });
}
