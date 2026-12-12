// Sesi 2 “Pengetahuan Khusus”. Ditulis tangan (tidak dibuat oleh tools/gen_q.py).
//
// Cara mengisi:
// - text     : pertanyaan yang tampil di layar dan di HP.
// - options  : 4 pilihan, urutannya sama dengan yang tampil.
// - correct  : indeks jawaban benar (0 = pilihan pertama … 3 = pilihan keempat).
// - note     : keterangan singkat yang muncul saat jawaban dibuka (boleh kosong).
// - time     : (opsional) waktu khusus soal ini dalam detik, menggantikan pilihan admin.
// - todo     : true = kunci/pilihan masih sementara. Hapus baris ini kalau sudah final;
//              layar admin menampilkan peringatan selama masih ada soal bertanda todo.
// - media    : (opsional) foto/video yang tampil di layar proyektor saja.
//     kind      : "wajah" | "lokasi" | "video". "video" + src terisi = alur video (lihat di bawah).
//     src       : file di public/media/, mis. "/media/s2-01.jpg". null = placeholder.
//     srcReveal : (opsional) file yang tampil saat jawaban dibuka, mis. foto asli tanpa samaran.
//     stopAt    : (video) detik ke berapa video berhenti (= detik pertanyaan).
//     start     : (video, opsional) detik mulai.
//     endAt     : (video, opsional) detik berhenti setelah jawaban dibuka. Kosong = sampai habis.
//     label     : teks pada placeholder.
//
// Alur soal video (satu file video utuh, tidak perlu versi terpotong):
//   1. Soal tampil, video siaga di detik `start` (belum diputar, HP belum bisa menjawab).
//   2. Admin tekan Enter / ▶: video diputar sampai `stopAt`, lalu berhenti.
//      Hitung mundur `time` dan tombol jawaban di HP baru mulai saat video berhenti.
//   3. Semua sudah menjawab / waktu habis: video diputar ulang dari `start`, kunci belum tampil.
//   4. Video sampai di `stopAt`: kunci jawaban tampil, video terus berjalan.
//
// File `srcReveal` diberi akhiran acak supaya tidak bisa ditebak dari nama file soalnya.
//
// PENTING (privasi): wajah harus sudah disamarkan DI DALAM FILE fotonya (edit dulu),
// bukan disamarkan oleh aplikasi, karena file di public/media/ bisa dibuka siapa saja.

export const QUESTIONS2 = [
  {
    id: "s2-tagline",
    text: "Yang TIDAK termasuk dalam tagline Maghfirah Travel adalah…",
    options: ["Amanah", "Sunnah", "Nyaman", "Terbimbing"],
    correct: 0,
    note: "",
  },
  {
    id: "s2-siapa-1",
    text: "Siapakah yang wajahnya ditutup emoji?",
    media: { kind: "wajah", src: "/media/s2-g1.jpg", srcReveal: "/media/s2-g1-f9236a84.jpg", label: "Foto 1 · satu wajah ditutup" },
    options: ["Ust. Hakimuddin", "Ust. Deka Kurniawan", "Ust. Aris Ahmad Jaya", "Arie Kuncoro Untung"],
    correct: 0,
    note: "",
  },
  {
    id: "s2-video-1",
    text: "Apa lanjutan kalimatnya setelah “… sholat Asar …”?",
    media: { kind: "video", src: "/media/s2-v1-7c3e91b2.mp4", start: 0, stopAt: 11.2, label: "Video 1" },
    options: ["secara berjamaah", "dengan khusyuk", "bersama-sama", "di Raudhah"],
    correct: 3,
    note: "",
    time: 30,
  },
  {
    id: "s2-muthowwif",
    text: "Yang TIDAK termasuk tim muthowwif Haji Maghfirah 2023 adalah…",
    options: ["Wildan Abdul Malik", "Syaifuddin Kholoq Zaini", "Husayn Abdul Rahman", "Zuhri Abdul Bari"],
    correct: 2,
    note: "",
  },
  {
    id: "s2-makanan",
    text: "Makanan apa yang sedang dibagikan?",
    media: { kind: "lokasi", src: "/media/s2-g2.jpg", srcReveal: "/media/s2-g2-66685614.jpg", label: "Foto 2 · makanan ditutup" },
    options: ["Nasi goreng", "Empek-empek", "Pop Mie", "Bakso"],
    correct: 3,
    note: "",
  },
  {
    id: "s2-karu",
    text: "Yang BUKAN ketua regu rombongan haji 2023 adalah…",
    options: ["Fakhru Riza Ichwan", "Arie Kuncoro Untung", "Muhammad Rano Hadiyanto", "Rezi Firmansyah Zubir"],
    correct: 1,
    note: "",
  },
  {
    id: "s2-lokasi-1",
    text: "Di manakah foto ini diambil?",
    media: { kind: "lokasi", src: "/media/s2-lokasi1.jpg", label: "Foto lokasi 1" },
    options: ["Arafah", "Bukit Uhud", "Jamarat", "Kebun Kurma"],
    correct: 1,
    note: "",
  },
  {
    id: "s2-siapa-2",
    text: "Siapakah yang berdiri memegang mikrofon?",
    media: { kind: "wajah", src: "/media/s2-g3.jpg", srcReveal: "/media/s2-g3-2a3deb25.jpg", label: "Foto 3 · satu wajah ditutup" },
    options: ["Ust. Hakimuddin", "Ust. Deka Kurniawan", "Ust. Aris Ahmad Jaya", "Arie Kuncoro Untung"],
    correct: 2,
    note: "",
  },
  {
    id: "s2-jumlah-regu",
    text: "Ada berapa regu pada rombongan haji Maghfirah Travel 2023?",
    options: ["16", "17", "18", "19"],
    correct: 3,
    note: "",
  },
  {
    id: "s2-tema",
    text: "Apa tulisan yang ditutup pada backdrop ini?",
    media: { kind: "lokasi", src: "/media/s2-g4.jpg", srcReveal: "/media/s2-g4-1a464398.jpg", label: "Foto 4 · tulisan ditutup" },
    options: ["Semangat Pejuang Haji", "Meraih Kemabruran Hakiki", "Menjadi Haji Mabrur", "Sahabat Perjalanan Haji"],
    correct: 1,
    note: "",
  },
  {
    id: "s2-koordinator",
    text: "Siapa koordinator pembimbing haji Maghfirah 2023?",
    options: ["Ust. Firman M. Nur, M.Sc.", "Ust. Dr. H. Ahmad Kusyairi Suhail, M.A.", "Ust. Dr. H. Ahmad Hatta, M.A.", "Arie Kuncoro Untung"],
    correct: 2,
    note: "",
  },
].map((q) => ({ note: "", ...q, answer: q.options[q.correct] }));
