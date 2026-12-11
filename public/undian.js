// Halaman peserta door prize: isi nama, lalu tunggu undian di layar.
const $ = (id) => document.getElementById(id);
let id = localStorage.getItem("pid");
if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem("pid", id); }
let name = localStorage.getItem("pname") || "";
let S = null, key = "", editing = false, wasWin = false;

const conn = connect({ role: "player" }, onState, (up) => $("conn").classList.toggle("hidden", up), "/ws/undian");
conn.onopen = () => conn.send({ t: "hello", id });

function showForm() {
  key = "form";
  $("me").textContent = "";
  $("main").innerHTML = `<div class="center">
    <div class="big">🎁</div>
    <h1>Undian Door Prize</h1>
    <p>Tulis nama Bapak/Ibu, lalu tekan tombol di bawah.</p>
    <input id="nm" maxlength="24" placeholder="Nama Bapak/Ibu" value="${esc(name)}" autocomplete="name">
    <button class="btn" id="jn">Ikut undian</button>
  </div>`;
  $("jn").onclick = () => {
    const v = $("nm").value.trim();
    if (!v) { $("nm").focus(); return; }
    name = v; localStorage.setItem("pname", v); editing = false;
    conn.send({ t: "join", id, name });
  };
  $("nm").onkeydown = (e) => { if (e.key === "Enter") $("jn").click(); };
}

function onState(m) {
  if (m.t === "kicked") { editing = false; S = null; conn.send({ t: "hello", id }); return; }
  if (m.t !== "state") return;
  S = m;
  if (!m.joined) {
    if (m.phase === "daftar") { if (key !== "form") showForm(); return; }
    key = "closed";
    $("main").innerHTML = `<div class="center"><div class="big no">⏱</div><h1>Pendaftaran sudah ditutup</h1><p>Undian sedang berlangsung. Lihat layar, ya.</p></div>`;
    return;
  }
  if (editing && m.phase === "daftar") return;
  editing = false;
  $("me").textContent = m.name;
  const k = [m.phase, m.status, m.drawing, m.name, m.lastWinner, m.prize].join("|");
  if (k === key) return;
  key = k;
  render();
}

function render() {
  const main = $("main");
  if (S.status === "win") {
    if (!wasWin && navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);
    wasWin = true;
    main.innerHTML = `<div class="center"><div class="big">🎉</div><h1>Selamat, ${esc(S.name)}!</h1>
      <p>Bapak/Ibu mendapat door prize.</p>${S.prize ? `<span class="badge">${esc(S.prize)}</span>` : ""}
      <p>Silakan maju ke depan.</p></div>`;
    return;
  }
  wasWin = false;
  if (S.status === "gone") {
    main.innerHTML = `<div class="center"><div class="big no">⏱</div><h1>Nama sudah terpanggil</h1><p>Karena tadi tidak hadir saat dipanggil, hadiahnya diundi ulang.</p></div>`;
  } else if (S.drawing) {
    main.innerHTML = `<div class="center"><div class="big">🥁</div><h1>Sedang diundi…</h1><p>Lihat layar!</p></div>`;
  } else if (S.phase === "daftar") {
    main.innerHTML = `<div class="center"><div class="big ok">✓</div><h1>Nama sudah masuk undian</h1>
      <p>Lihat nama Bapak/Ibu di layar.<br>Tunggu undian dimulai.</p>
      <button class="btn ghost" id="chg" style="width:auto;font-size:16px;margin-top:20px">Ganti nama</button></div>`;
    $("chg").onclick = () => { editing = true; showForm(); };
  } else {
    main.innerHTML = `<div class="center"><div class="big">🎁</div><h1>Nama sudah masuk undian</h1>
      ${S.lastWinner ? `<p>Pemenang terakhir:<br><b>${esc(S.lastWinner)}</b></p><p>Masih ada kesempatan. Lihat layar!</p>` : `<p>Undian segera dimulai. Lihat layar!</p>`}</div>`;
  }
}
