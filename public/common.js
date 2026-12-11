// Fungsi bersama untuk layar admin dan peserta.
const SHAPES = [
  '<svg class="shape" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 .8L9.6 9H.4Z" fill="currentColor"/></svg>',
  '<svg class="shape" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 .3L9.7 5 5 9.7.3 5Z" fill="currentColor"/></svg>',
  '<svg class="shape" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="4.6" fill="currentColor"/></svg>',
  '<svg class="shape" viewBox="0 0 10 10" aria-hidden="true"><rect x=".6" y=".6" width="8.8" height="8.8" rx=".8" fill="currentColor"/></svg>',
];

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Koneksi WebSocket dengan sambung-ulang otomatis.
function connect(params, onMessage, onStatus, path = "/ws") {
  let ws, timer, delay = 500, closedByUs = false;
  const api = {
    offset: 0, // serverNow - clientNow
    send(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); },
    now() { return Date.now() + api.offset; },
    close() { closedByUs = true; ws && ws.close(); },
  };
  function open() {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    ws = new WebSocket(`${proto}//${location.host}${path}?${new URLSearchParams(params)}`);
    ws.onopen = () => { delay = 500; onStatus && onStatus(true); api.onopen && api.onopen(); };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.now) api.offset = m.now - Date.now();
      onMessage(m);
    };
    ws.onclose = (e) => {
      onStatus && onStatus(false, e.code);
      if (closedByUs) return;
      clearTimeout(timer);
      timer = setTimeout(open, delay);
      delay = Math.min(delay * 2, 5000);
    };
  }
  open();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && ws && ws.readyState > 1) { clearTimeout(timer); open(); }
  });
  return api;
}
