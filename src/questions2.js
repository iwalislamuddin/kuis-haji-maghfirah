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
//     kind      : "wajah" | "lokasi" | "video" (menentukan gambar placeholder)
//     src       : file di public/media/, mis. "/media/s2-01.jpg". null = placeholder.
//     srcReveal : (opsional) file yang tampil saat jawaban dibuka, mis. foto asli tanpa samaran.
//     stopAt    : (video) detik ke berapa video berhenti. Saat jawaban dibuka, video lanjut.
//     start     : (video, opsional) detik mulai.
//     label     : teks pada placeholder.
//
// PENTING (privasi): wajah harus sudah disamarkan DI DALAM FILE fotonya (edit dulu),
// bukan disamarkan oleh aplikasi, karena file di public/media/ bisa dibuka siapa saja.

export const QUESTIONS2 = [
  {
    id: "s2-siapa-1",
    text: "Siapakah jamaah yang wajahnya disamarkan?",
    media: { kind: "wajah", src: null, srcReveal: null, label: "Foto 1 · satu wajah disamarkan" },
    options: ["Nama1", "Nama2", "Nama3", "Nama4"],
    correct: 0,
    note: "",
    todo: true,
  },
  {
    id: "s2-video-1",
    text: "Kata apa yang diucapkan setelah ini?",
    media: { kind: "video", src: null, start: 0, stopAt: 5, label: "Video 1 · berhenti di detik tertentu" },
    options: ["Kata 1", "Kata 2", "Kata 3", "Kata 4"],
    correct: 0,
    note: "",
    time: 30,
    todo: true,
  },
  {
    id: "s2-muthowwif",
    text: "Yang TIDAK termasuk tim muthowwif Haji Maghfirah 2023 adalah…",
    options: ["Wildan Abdul Malik", "Syaifuddin Kholoq Zaini", "Husayn Abdul Rahman", "Zuhri Abdul Bari"],
    correct: 2,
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
    media: { kind: "lokasi", src: null, label: "Foto lokasi 1" },
    options: ["Muzdalifah", "Mina", "Arafah", "Madinah"],
    correct: 0,
    note: "",
    todo: true,
  },
  {
    id: "s2-lokasi-2",
    text: "Di manakah foto ini diambil?",
    media: { kind: "lokasi", src: null, label: "Foto lokasi 2" },
    options: ["Bukit Uhud", "Dzulhulaifah", "Masjid Nabawi", "Jamarat"],
    correct: 0,
    note: "",
    todo: true,
  },
  {
    id: "s2-siapa-2",
    text: "Siapakah jamaah di foto ini?",
    media: { kind: "wajah", src: null, srcReveal: null, label: "Foto 2 · wajah disamarkan / hanya sebagian tubuh" },
    options: ["Nama1", "Nama2", "Nama3", "Nama4"],
    correct: 0,
    note: "",
    todo: true,
  },
  {
    id: "s2-jumlah-regu",
    text: "Ada berapa regu pada rombongan haji Maghfirah Travel 2023?",
    options: ["16", "17", "18", "19"],
    correct: 3,
    note: "",
  },
  {
    id: "s2-koordinator",
    text: "Siapa koordinator pembimbing haji Maghfirah 2023?",
    options: ["Ust. Firman M. Nur, M.Sc.", "Ust. Dr. H. Ahmad Kusyairi Suhail, M.A.", "Ust. Dr. H. Ahmad Hatta, M.A.", "Arie Kuncoro Untung"],
    correct: 2,
    note: "",
  },
  {
    id: "s2-tagline",
    text: "Yang TIDAK termasuk dalam tagline Maghfirah Travel adalah…",
    options: ["Amanah", "Sunnah", "Nyaman", "Terbimbing"],
    correct: 0,
    note: "",
  },
].map((q) => ({ note: "", ...q, answer: q.options[q.correct] }));
