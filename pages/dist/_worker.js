// Pintu masuk lewat *.pages.dev, karena operator seluler memblokir semua *.workers.dev.
// Semua permintaan (halaman, /api, /ws) diteruskan ke Worker utama lewat service binding.
export default {
  fetch(request, env) {
    return env.KUIS.fetch(request);
  },
};
