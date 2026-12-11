// Layar admin door prize: kumpulkan nama (QR), lalu undi dengan beberapa cara.
// Pemenang dipilih server; di sini hanya animasi menuju nama yang sudah ditentukan.
const $ = (id) => document.getElementById(id);
const joinUrl = location.origin + "/undian";
// Cara undi dipakai bergiliran (rotasi). "eliminasi" khusus hadiah utama, di luar rotasi.
const MODES = [
  { id: "roda", name: "Roda putar", em: "🎡" },
  { id: "koper", name: "Koper bagasi", em: "🧳" },
  { id: "unta", name: "Balap unta", em: "🐪" },
  { id: "kartu", name: "Kartu terbang", em: "🃏" },
  { id: "mancing", name: "Mancing ikan", em: "🎣" },
  { id: "kurma", name: "Pohon kurma", em: "🌴" },
];
const COLORS = [["#136A3E", "#FFF8EA"], ["#F2C414", "#14301F"], ["#B5533C", "#FFF8EA"], ["#2E6FB0", "#FFF8EA"], ["#C49A2C", "#14301F"], ["#0E5230", "#FFF8EA"]];
let conn = null, S = null, phaseKey = "", footKey = "", idleKey = "";
let mode = localStorage.getItem("dpMode");
if (!MODES.some((m) => m.id === mode)) mode = "roda";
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
    if (!busy && shownSeq !== d.seq) showWinner(d, false);
  } else if (!busy) {
    idle();
  }
  foot(busy || (d && !d.shown) ? "busy" : d ? "won" : "ready");
}

function foot(state) {
  const k = S.phase + ":" + state + ":" + (state === "ready" ? mode : "");
  if (k === footKey) { if (state === "ready") $("go").disabled = $("grand").disabled = !pool().length; return; }
  footKey = k;
  const f = $("foot");
  if (state === "daftar") {
    f.innerHTML = `<span class="left"><input type="text" id="add" maxlength="24" placeholder="Tambah nama (tanpa HP)"><button class="btn ghost sm" id="addb">＋ Tambah</button>
      <button class="btn danger sm" id="reset">Kosongkan</button></span>
      <button class="btn" id="go">Tutup pendaftaran &amp; mulai undian ▸</button>`;
    const add = () => { const v = $("add").value.trim(); if (v) { send("add", { name: v }); $("add").value = ""; } $("add").focus(); };
    $("addb").onclick = add;
    $("add").onkeydown = (e) => { if (e.key === "Enter") add(); };
    $("reset").onclick = () => confirm("Hapus SEMUA nama dan pemenang?") && send("reset", { keepNames: false });
    $("go").onclick = () => send("phase", { p: "undi" });
  } else if (state === "ready") {
    f.innerHTML = `<span class="left"><button class="btn ghost sm" id="back">◂ Pendaftaran</button>
      <span class="modes" title="Cara undi bergiliran otomatis. Klik untuk memilih sendiri.">${MODES.map((m) => `<button data-m="${m.id}" title="${m.name}" class="${m.id === mode ? "on" : ""}">${m.em}${m.id === mode ? " " + m.name : ""}</button>`).join("")}</span></span>
      <input type="text" id="prize" maxlength="40" placeholder="Hadiah (boleh kosong)">
      <button class="btn ghost sm" id="grand" title="Eliminasi: separuh nama gugur tiap babak sampai tersisa satu">👑 Hadiah utama</button>
      <button class="btn" id="go">UNDI ▸</button>`;
    $("grand").disabled = !pool().length;
    $("grand").onclick = () => confirm("Undi HADIAH UTAMA dengan cara eliminasi?") && send("draw", { mode: "eliminasi", prize: $("prize").value });
    $("back").onclick = () => send("phase", { p: "daftar" });
    f.querySelectorAll(".modes button").forEach((b) => b.onclick = () => { mode = b.dataset.m; localStorage.setItem("dpMode", mode); idleKey = ""; update(); });
    $("go").disabled = !pool().length;
    $("go").onclick = () => { tone(1, 0.01, "sine", 0.0001); send("draw", { mode, prize: $("prize").value }); };
    $("prize").onkeydown = (e) => { if (e.key === "Enter") $("go").click(); };
  } else if (state === "busy") {
    f.innerHTML = `<span class="hint">Sedang mengundi…</span>`;
  } else {
    f.innerHTML = `<span class="left"><button class="btn danger sm" id="void">Tidak hadir · hangus, undi ulang</button></span>
      <button class="btn" id="go">Undian berikutnya ▸</button>`;
    $("void").onclick = () => confirm("Pemenang ini tidak hadir? Namanya dicoret dan tidak diundi lagi.") && send("void");
    $("go").onclick = () => send("clear");
  }
}

// ---------- layar siap ----------
function idle() {
  const p = pool();
  const k = mode + ":" + p.map((e) => e.id).join(",");
  if (k === idleKey) return;
  idleKey = k; shownSeq = 0;
  const st = $("stage");
  if (!p.length) {
    st.innerHTML = `<div class="idle"><div class="em">🎁</div><h2>${S.entries.length ? "Semua nama sudah terundi" : "Belum ada nama"}</h2>
      <p>${S.entries.length ? "Alhamdulillah, door prize selesai." : "Kembali ke pendaftaran untuk mengumpulkan nama."}</p></div>`;
    return;
  }
  if (mode === "roda") { makeWheel(st, wheelNames(p.map((e) => e.name), null)); return; }
  const m = MODES.find((x) => x.id === mode);
  st.innerHTML = `<div class="idle"><div class="em">${m.em}</div><h2>${p.length} nama siap diundi</h2><p>Berikutnya: ${esc(m.name)}</p></div>`;
}

// ---------- 1. roda putar ----------
const WHEEL_MAX = 80;
function wheelNames(names, winner) {
  if (names.length <= WHEEL_MAX) return names;
  // terlalu banyak untuk dibaca: tampilkan sebagian (pemenang selalu ikut)
  let a = shuffle(names).slice(0, WHEEL_MAX);
  if (winner !== null && !a.includes(winner)) a[Math.floor(Math.random() * a.length)] = winner;
  return a;
}
function makeWheel(st, names) {
  st.innerHTML = `<div class="wheelwrap"><div class="ptr"></div><canvas width="1200" height="1200"></canvas><div class="hub"></div></div>`;
  const cv = st.querySelector("canvas"), c = cv.getContext("2d"), n = names.length, R = 600, seg = 2 * Math.PI / n;
  const font = Math.max(13, Math.min(52, 2 * Math.PI * R * 0.72 / n * 0.62));
  for (let i = 0; i < n; i++) {
    let ci = i % COLORS.length;
    if (i === n - 1 && ci === 0 && n > 1) ci = 3; // jangan sama dengan juring pertama
    c.beginPath(); c.moveTo(R, R); c.arc(R, R, R, i * seg, (i + 1) * seg); c.closePath();
    c.fillStyle = COLORS[ci][0]; c.fill();
    c.save();
    c.translate(R, R); c.rotate((i + 0.5) * seg);
    c.fillStyle = COLORS[ci][1]; c.textAlign = "right"; c.textBaseline = "middle";
    c.font = `700 ${font}px Fredoka, Nunito, Arial`;
    let t = names[i];
    while (t.length > 3 && c.measureText(t).width > R * 0.72) t = t.slice(0, -2) + "…";
    c.fillText(t, R - 28, 0);
    c.restore();
  }
  return { cv, seg, n };
}
async function animRoda(st, names, winner) {
  const list = shuffle(wheelNames(names, winner));
  const { cv, seg, n } = makeWheel(st, list);
  const i = list.indexOf(winner);
  // jarum di atas (-90°). Putar sampai juring pemenang berhenti di bawah jarum.
  const off = (Math.random() - 0.5) * 0.7;
  const target = -Math.PI / 2 - (i + 0.5 + off) * seg + 2 * Math.PI * 7;
  let last = 0;
  await anim(8500, (t) => {
    const r = target * easeOut(t);
    cv.style.transform = `rotate(${r}rad)`;
    const k = Math.floor(r / seg);
    if (k !== last) { last = k; tick(); }
  });
  await sleep(700);
}

// ---------- 2. koper di ban berjalan bagasi ----------
async function animKoper(st, names, winner) {
  const N = 40, W = 34, at = 34; // jumlah koper, lebar (vh), posisi koper pemenang
  const others = names.filter((x) => x !== winner);
  const items = [];
  for (let i = 0; i < N; i++) items.push(i === at ? winner : (others.length ? pick(others) : winner));
  st.innerHTML = `<div class="belt" style="--bw:${W}vh"><div class="mark"></div><div class="title f">KOPER SIAPA YANG KELUAR?</div>
    <div class="strip">${items.map((t, i) => `<div class="bag"><div class="em" style="filter:hue-rotate(${(i * 67) % 360}deg)">🧳</div><div class="tag">${esc(t)}</div></div>`).join("")}</div>
    <div class="floor"></div></div>`;
  const strip = st.querySelector(".strip"), floor = st.querySelector(".floor");
  const w = strip.children[0].getBoundingClientRect().width, mid = st.clientWidth / 2;
  const x0 = mid - w * 1.5, x1 = mid - w * (at + 0.5 + (Math.random() - 0.5) * 0.5);
  let last = 0;
  await anim(8500, (t) => {
    const x = x0 + (x1 - x0) * easeOut(t);
    strip.style.transform = `translateX(${x}px)`;
    floor.style.setProperty("--bx", x + "px");
    const k = Math.floor((mid - x) / w);
    if (k !== last) { last = k; tick(); }
  });
  strip.children[at].classList.add("win");
  await sleep(1300);
}

// Pemeran animasi: semua nama (maksimal `max`), tepat satu bertanda pemenang.
function cast(names, winner, max) {
  const others = names.slice();
  const i = others.indexOf(winner);
  if (i >= 0) others.splice(i, 1);
  return shuffle([{ name: winner, win: true }, ...shuffle(others).slice(0, max - 1).map((name) => ({ name, win: false }))]);
}
const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const smooth = (x) => x * x * (3 - 2 * x);
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- 3. balap unta: semua nama ikut berlari ----------
async function animUnta(st, names, winner) {
  const racers = cast(names, winner, 150);
  const W = st.clientWidth, H = st.clientHeight, vh = innerHeight / 100;
  const s = Math.max(5 * vh, Math.min(10 * vh, H / Math.sqrt(racers.length) / 1.6)); // ukuran unta
  st.innerHTML = `<div class="field"><div class="title f">BALAP UNTA · ${racers.length} PESERTA</div><div class="fin"></div>
    ${racers.map((r) => `<div class="cm" style="font-size:${s}px"><b>${esc(r.name)}</b><span style="animation-delay:-${Math.random().toFixed(2)}s">🐪</span></div>`).join("")}</div>`;
  const els = [...st.querySelectorAll(".cm")];
  const top0 = 7 * vh, span = Math.max(0, H - top0 - s * 1.45);
  racers.forEach((r, i) => {
    r.y = top0 + (racers.length === 1 ? span / 2 : Math.random() * span);
    r.f = r.win ? 1 : rnd(0.5, 0.95);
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
  els.forEach((el, i) => el.classList.add(racers[i].win ? "win" : "lose"));
  await sleep(1600);
}

// ---------- 4. kartu diterbangkan, satu terpilih ----------
async function animKartu(st, names, winner) {
  const cards = cast(names, winner, 90);
  const W = st.clientWidth, H = st.clientHeight;
  st.innerHTML = `<div class="sky"><div class="title f">KARTU SIAPA YANG TERTANGKAP?</div>
    ${cards.map((c) => `<div class="card"><i>${esc(c.name)}</i></div>`).join("")}</div>`;
  const els = [...st.querySelectorAll(".card")];
  const put = (el, x, y, r, sc, tr) => { el.style.transition = tr; el.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) rotate(${r}deg) scale(${sc})`; };
  cards.forEach((c, i) => { c.x = 0; c.y = H * 0.28; c.r = rnd(-4, 4); put(els[i], rnd(-3, 3), c.y - i * 0.5, c.r, 1, "none"); });
  await sleep(900);
  // goyang tumpukan, lalu lempar
  for (let k = 0; k < 3; k++) { els.forEach((el, i) => put(el, rnd(-10, 10), cards[i].y - i * 0.5, rnd(-8, 8), 1, "transform .18s")); tick(); await sleep(190); }
  cards.forEach((c, i) => { c.x = rnd(-0.45, 0.45) * W; c.y = rnd(-0.38, 0.22) * H; c.r = rnd(-200, 200); put(els[i], c.x, c.y, c.r, 1, `transform ${rnd(0.7, 1.2).toFixed(2)}s cubic-bezier(.15,.8,.3,1)`); });
  for (let k = 0; k < 8; k++) { tone(500 + k * 90, 0.05, "triangle", 0.05, k * 0.05); }
  await sleep(1200);
  // melayang
  for (let k = 0; k < 2; k++) {
    cards.forEach((c, i) => { c.x += rnd(-0.07, 0.07) * W; c.y += rnd(-0.08, 0.06) * H; c.r += rnd(-120, 120); put(els[i], c.x, c.y, c.r, 1, "transform 2.2s ease-in-out"); });
    await sleep(2200);
  }
  // semua jatuh kecuali satu
  cards.forEach((c, i) => {
    if (c.win) return;
    els[i].style.transitionDelay = rnd(0, 1.5).toFixed(2) + "s";
    put(els[i], c.x + rnd(-0.05, 0.05) * W, H * 0.75, c.r + rnd(-260, 260), 1, `transform ${rnd(0.8, 1.3).toFixed(2)}s cubic-bezier(.5,0,.9,.5)`);
  });
  for (let k = 0; k < 10; k++) tone(700 - k * 45, 0.04, "triangle", 0.04, k * 0.16);
  await sleep(2700);
  const wi = cards.findIndex((c) => c.win);
  els[wi].classList.add("win");
  put(els[wi], 0, 0, 720, 2.6, "transform 1.1s cubic-bezier(.2,1.2,.4,1)");
  await sleep(1900);
}

// ---------- 5. mancing ikan ----------
async function animMancing(st, names, winner) {
  const fishes = cast(names, winner, 70);
  const W = st.clientWidth, H = st.clientHeight, vh = innerHeight / 100;
  const surf = H * 0.17, hx = W / 2, m = 16 * vh;
  const KIND = ["🐟", "🐠", "🐡", "🐟", "🐠"];
  st.innerHTML = `<div class="sea"><div class="water" style="top:${surf}px"></div><div class="boat" style="left:${hx}px;top:${surf}px">🚣</div>
    <div class="line" style="left:${hx}px;top:${surf}px"></div><div class="hook" style="left:${hx}px">🪝</div>
    ${fishes.map((f, i) => `<div class="fish"><span>${KIND[i % KIND.length]}</span><b>${esc(f.name)}</b></div>`).join("")}</div>`;
  const els = [...st.querySelectorAll(".fish")], line = st.querySelector(".line"), hook = st.querySelector(".hook");
  fishes.forEach((f) => {
    f.x0 = rnd(-m, W + m); f.y = rnd(surf + 12 * vh, H - 9 * vh); f.v = rnd(0.06, 0.16) * W * (Math.random() < 0.5 ? -1 : 1); f.wy = rnd(0, 6);
  });
  const win = fishes.find((f) => f.win), wEl = els[fishes.indexOf(win)];
  win.y = rnd(surf + 22 * vh, H - 14 * vh);
  wEl.style.zIndex = 3;
  const base = surf + 8 * vh, up = surf + 9 * vh, T = 10.5;
  const wrap = (x) => ((((x + m) % (W + 2 * m)) + W + 2 * m) % (W + 2 * m)) - m;
  let xs = null, bit = false;
  await anim(T * 1000, (t) => {
    const s = t * T;
    const hy = base + (H * 0.3) * Math.sin(Math.PI * seg(s, 1.2, 2.8)) + (H * 0.42) * Math.sin(Math.PI * seg(s, 3.4, 5.2))
      + (win.y - base) * smooth(seg(s, 5.8, 7.2)) - (win.y - up) * smooth(seg(s, 8.2, 9.8));
    line.style.height = (hy - surf) + "px";
    hook.style.top = hy + "px";
    fishes.forEach((f, i) => {
      let x = wrap(f.x0 + f.v * s), y = f.y + Math.sin(s * 2 + f.wy) * vh, flip = f.v > 0, rot = 0;
      if (f.win && s >= 5.8) {
        if (xs === null) xs = x;
        const k = smooth(seg(s, 5.8, 7.6));
        x = xs + (hx - xs) * k; flip = hx > xs;
        if (s >= 7.6) {
          if (!bit) { bit = true; tone(300, 0.15, "triangle", 0.12); tone(600, 0.2, "triangle", 0.12, 0.12); }
          x = hx; y = hy + 4 * vh; flip = false; rot = 90 * smooth(seg(s, 7.6, 8.2)) + Math.sin(s * 30) * 8;
        }
      }
      els[i].style.transform = `translate(${x}px,${y}px)`;
      els[i].firstElementChild.style.transform = `scaleX(${flip ? -1 : 1}) rotate(${rot}deg)`;
    });
    if (Math.random() < 0.03) tone(rnd(300, 500), 0.04, "sine", 0.03);
  });
  wEl.classList.add("win");
  await sleep(1500);
}

// ---------- 6. pohon kurma diguncang ----------
async function animKurma(st, names, winner) {
  const dates = cast(names, winner, 70);
  const W = st.clientWidth, H = st.clientHeight, vh = innerHeight / 100;
  st.innerHTML = `<div class="grove"><div class="title f">KURMA SIAPA YANG JATUH?</div><div class="ground"></div>
    <div class="palm"><div class="tree" style="font-size:${H * 0.86}px">🌴</div>
    ${dates.map(() => `<div class="date"></div>`).join("")}</div></div>`;
  const palm = st.querySelector(".palm"), els = [...st.querySelectorAll(".date")];
  dates.forEach((d, i) => {
    // menggantung di bawah tajuk, lebih rapat di tengah
    const u = (Math.random() + Math.random() - 1);
    const x = W / 2 + u * H * 0.3, y = H * rnd(0.36, 0.6) - Math.abs(u) * H * 0.06;
    els[i].style.left = x + "px"; els[i].style.top = y + "px";
    els[i].style.animationDelay = -Math.random().toFixed(2) + "s";
    els[i].textContent = d.name;
  });
  const wEl = els[dates.findIndex((d) => d.win)];
  wEl.style.zIndex = 2;
  const T = 9;
  let fall = null, lastRustle = 0;
  await sleep(700);
  await anim(T * 1000, (t) => {
    const s = t * T;
    const amp = 2 * Math.sin(Math.PI * seg(s, 0.8, 2.2)) + 4.5 * Math.sin(Math.PI * seg(s, 3.2, 4.8)) + 7 * Math.sin(Math.PI * seg(s, 5.8, 8.2));
    palm.style.transform = `rotate(${amp * Math.sin(s * 26)}deg)`;
    if (amp > 0.6 && s - lastRustle > 0.09) { lastRustle = s; tone(rnd(1200, 2400), 0.03, "sawtooth", 0.012 * amp); }
    if (s >= 7 && !fall) {
      // lepas dari pohon: pindahkan ke panggung lalu jatuh
      const a = wEl.getBoundingClientRect(), b = st.getBoundingClientRect();
      const x = a.left - b.left + a.width / 2, y0 = a.top - b.top + a.height / 2, y1 = H - 9 * vh;
      st.querySelector(".grove").appendChild(wEl);
      wEl.classList.add("loose");
      wEl.style.left = x + "px";
      fall = (async () => {
        await anim(650, (q) => { wEl.style.top = (y0 + (y1 - y0) * q * q) + "px"; });
        tone(140, 0.12, "sine", 0.2);
        await anim(420, (q) => { wEl.style.top = (y1 - Math.sin(Math.PI * q) * 7 * vh) + "px"; });
        tone(120, 0.08, "sine", 0.12);
      })();
    }
  });
  await fall;
  wEl.classList.add("win");
  await sleep(1700);
}

// ---------- hadiah utama: kartu seragam hilang satu per satu, yang terakhir bergeser ke tengah ----------
async function animEliminasi(st, names, winner) {
  const all = cast(names, winner, 600), n = all.length;
  st.innerHTML = `<div class="elim"><div class="title f" id="ecnt"></div><div class="egrid" id="egrid">
    ${all.map((p) => `<div class="ecard"><i>${esc(p.name)}</i></div>`).join("")}</div></div>`;
  const grid = $("egrid"), W = grid.clientWidth, H = grid.clientHeight;
  // jumlah kolom supaya kartu kira-kira 2:1 dan memenuhi panggung
  const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * W / H / 2))));
  const rows = Math.ceil(n / cols);
  grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  grid.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
  grid.style.fontSize = Math.min(H / rows * 0.24, W / cols / 8.5) + "px";
  let alive = all.map((p, i) => ({ ...p, el: grid.children[i] }));
  const count = () => { $("ecnt").textContent = alive.length > 1 ? `HADIAH UTAMA · TERSISA ${alive.length} NAMA` : "HADIAH UTAMA"; };
  count();
  await sleep(2500);
  while (alive.length > 1) {
    const left = alive.length - 1; // sisa setelah kartu ini hilang
    if (left === 1) { for (let k = 0; k < 5; k++) { tone(200, 0.08, "sine", 0.12); await sleep(520 - k * 60); } }
    const out = pick(alive.filter((p) => !p.win));
    out.el.classList.add("out");
    tone(left === 1 ? 90 : rnd(500, 800), left === 1 ? 0.5 : 0.06, left === 1 ? "sine" : "triangle", left === 1 ? 0.25 : 0.06);
    alive = alive.filter((p) => p !== out);
    count();
    await sleep(left > 10 ? 420 : left > 4 ? 850 : left > 1 ? 1500 : 1100);
  }
  // kartu terakhir bergeser ke tengah
  const el = alive[0].el, a = el.getBoundingClientRect(), g = grid.getBoundingClientRect();
  const sc = Math.min(g.width * 0.6 / a.width, g.height * 0.5 / a.height);
  el.classList.add("last");
  el.style.transform = `translate(${g.left + g.width / 2 - (a.left + a.width / 2)}px, ${g.top + g.height / 2 - (a.top + a.height / 2)}px) scale(${sc})`;
  await sleep(2300);
}

const ANIMS = { roda: animRoda, koper: animKoper, unta: animUnta, kartu: animKartu, mancing: animMancing, kurma: animKurma, eliminasi: animEliminasi };

async function run(d) {
  busy = true;
  foot("busy");
  let names = pool().map((e) => e.name);
  if (!names.includes(d.name)) names.push(d.name);
  try { await (ANIMS[d.mode] || animRoda)($("stage"), names, d.name); } catch (e) { console.error(e); }
  showWinner(d, true);
  // rotasi: undian berikutnya memakai cara selanjutnya
  const i = MODES.findIndex((m) => m.id === d.mode);
  if (i >= 0) { mode = MODES[(i + 1) % MODES.length].id; localStorage.setItem("dpMode", mode); }
  busy = false;
  send("shown", { seq: d.seq });
}

function showWinner(d, party) {
  shownSeq = d.seq; idleKey = "";
  const st = $("stage");
  const old = st.querySelector(".winner"); if (old) old.remove();
  if (!party) st.innerHTML = "";
  const el = document.createElement("div");
  el.className = "winner";
  el.innerHTML = `<canvas></canvas><p class="k">🎉 Selamat kepada</p><div class="nm${d.name.length > 14 ? " long" : ""}">${esc(d.name)}</div>${d.prize ? `<span class="pz">${esc(d.prize)}</span>` : ""}`;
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
