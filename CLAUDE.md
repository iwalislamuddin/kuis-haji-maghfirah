# Konteks project: Kuis Reuni Alumni Haji Maghfirah Travel 2023

Catatan serah terima dari sesi Claude (chat) sebelumnya. Baca ini dulu sebelum mengubah apa pun.

## Tujuan
Acara kuis untuk peserta **Reuni Alumni Haji Maghfirah Travel 2023**. Sekali pakai.
Bahasa: Indonesia. Peserta banyak yang sudah sepuh → huruf besar, alur sederhana.

## Tema visual (dari logo `assets/logo-maghfirah.png`)
- Hijau `#136A3E` (gelap `#0E5230`), kuning `#F2C414`, emas `#C49A2C`, krem `#FBF7EA`, tinta `#14301F`
- Font: Fredoka (judul/angka), Nunito (teks)
- Warna pilihan jawaban: ▲ `#B5533C`, ◆ `#2E6FB0`, ● `#8F6B10`, ■ `#136A3E` (bentuk + warna, aman untuk buta warna)

## Yang sudah selesai
Ada 2 kuis terpisah yang dimainkan berurutan di room yang sama: **Kuis 1 “Pengetahuan Umum”** (tebak istilah haji, 15 soal) dan **Kuis 2 “Pengetahuan Khusus”** (11 soal, semua kunci sudah final). Di kode disebut “sesi”; di layar disebut “Kuis 1/Kuis 2”.

### 1. Deck slide Sesi 1 “Pengetahuan Umum” (Claude Slides artifact)
- Link: https://claude.ai/artifact/4M2DZA4CMDQTk12hAsZmYW
- Artifact 17 slide: cover → 15 soal → penutup. Sudah disamakan dengan `deck/project/` pada 12 Des 2026 (3 soal dicoret: Haji Mabrur, Tanah Suci, Miqat; gambar dan urutan baru). Kalau `deck/project/` berubah lagi, artifact harus diterbitkan ulang. Soal Bir Ali sudah dihapus.
- Slide soal hanya berisi logo + gambar rebus (tanpa nomor/instruksi). Gambar tampil langsung tanpa bingkai/kartu dan tanpa tanda “+”. Rukun Islam = satu gambar lima tiang menumpu balok (`colonnade()`); Zamzam = tetes air + kaki bayi mengetuk tanah (`babyfoot`). Jawaban muncul saat diklik (fragment). Penjelasan di speaker notes.
- Salinan file deck ada di `deck/project/` (format Slides artifact: `deck.json`, `deck.css`, `slides/*.html`).

### 2. Live quiz ala Kahoot (folder ini)
- Cloudflare Worker + 1 Durable Object (`Room`, SQLite) + static assets di `public/`.
- `/` = halaman peserta (HP), `/host.html` = layar admin di proyektor (PIN dari secret `ADMIN_PIN`).
- Alur fase: lobby → question → reveal → leaderboard → … → podium (3 juara Kuis 1, jeda penyerahan hadiah) → intermission (judul Kuis 2, skor semua kembali 0) → … → end (3 juara Kuis 2).
- Skor: benar 500–1000 (makin cepat makin besar), salah 0. Reveal otomatis saat waktu habis (alarm DO) atau semua peserta online sudah menjawab.
- Kunci jawaban hanya di server (`src/questions.js`), tidak dikirim ke HP sebelum reveal.
- Sudah diuji lokal (`wrangler dev`) dengan 1 admin + 3 peserta, satu putaran penuh sampai podium.
- Repo: https://github.com/iwalislamuddin/kuis-haji-maghfirah (branch `main`).
- **Domain `*.workers.dev` diblokir operator seluler di Indonesia.** Karena itu ada pintu masuk Cloudflare Pages di `pages/`: `pages/dist/_worker.js` meneruskan semua request (halaman, `/api`, `/ws`) ke Worker utama lewat service binding `KUIS`. Peserta memakai alamat `*.pages.dev`. Kalau Worker utama diganti nama, ubah juga `service` di `pages/wrangler.jsonc`.

### 3. Sesi 2 “Pengetahuan Khusus” di aplikasi live quiz (11 soal, foto + video + kunci sudah final)
- Soal ditulis tangan di `src/questions2.js` (11 soal; petunjuk pengisian ada di komentar atas file). Tidak lewat `tools/gen_q.py` dan belum ada deck slide-nya.
- Kuis 1 dan Kuis 2 **terpisah skor dan juaranya**, tetapi peserta tidak keluar room dan tidak daftar ulang. Daftar `SESSIONS` di `src/index.js`. Setelah soal terakhir Kuis 1: fase `podium` (lanjut hanya lewat tombol, bukan spasi) → `intermission` (hasil Kuis 1 disimpan di `state.results`, skor di-nol-kan) → soal Kuis 2 → `end`.
- Tiap kuis **3 juara** (`WINNERS`), tampil sebagai podium. Peringkat sementara di antara soal 12 besar (`BOARD`, dua kolom). HP peserta yang juara mendapat tanda “Juara N”.
- Tipe soal baru: teks pertanyaan (`text`), foto/video (`media`, tampil di proyektor saja), waktu khusus per soal (`time`). `srcReveal` = foto yang tampil saat jawaban dibuka (nama file diberi akhiran acak agar tidak bisa ditebak).
- **Alur soal video** (hanya kalau `media.kind: "video"` dan `src` terisi; satu file video utuh): fase `standby` (video siaga, waktu belum jalan) → admin Enter/▶ → fase `question` (video main sampai `stopAt` lalu berhenti; `qStart` = saat video berhenti, tombol HP baru muncul saat itu) → semua menjawab/waktu habis → fase `replay` (video dari awal, kunci belum dikirim, skor belum dihitung) → layar admin mengirim `vreveal` saat video sampai `stopAt` (cadangan: alarm DO) → `reveal`, video terus jalan sampai `endAt`/habis. Elemen `<video>` tidak dibuat ulang antar fase.
- Media Kuis 2: sumber asli di `assets/photos/` (pic01–04 `-soal`/`-jawaban`, pic05 lokasi) dan `assets/1212.mp4`; hasil di `public/media/s2-*.jpg` dan `public/media/s2-v1-7c3e91b2.mp4`. Urutan: soal 1 tagline (dipindah ke depan karena backdrop pic04 memperlihatkan tagline), soal 2 siapa (pic01 = Ust. Hakimuddin), soal 3 video (berhenti di detik 11,2 setelah “… sholat Asar …”, kunci “di Raudhah”), soal 5 makanan (pic02 = Bakso), soal 7 lokasi (pic05 = Bukit Uhud), soal 8 siapa (pic03 = Ust. Aris Ahmad Jaya), soal 10 tulisan backdrop (pic04 = “Meraih Kemabruran Hakiki”).
- File foto/video ditaruh di `public/media/`. Selama `media.src` masih `null`, layar menampilkan gambar placeholder.
- Soal bertanda `todo: true` = pilihan/kunci masih sementara (lobi admin menampilkan peringatan). Saat ini tidak ada: semua pilihan dan kunci Kuis 2 diberikan user (12 Des 2026). Urutan pilihan soal 5 dan 10 diacak Claude agar posisi jawaban benar merata.
- Wajah harus disamarkan di dalam file fotonya, bukan oleh aplikasi (file di `public/media/` bisa dibuka siapa saja).

### 4. Undian door prize (terpisah dari kuis)
- **Hanya admin yang mengakses undian**: `/undian-host` = layar admin di proyektor (PIN sama, `ADMIN_PIN`). Peserta hanya menonton; halaman peserta `/undian` dan QR-nya sudah dihapus atas permintaan user, dan `/ws/undian` menolak sambungan tanpa PIN.
- Durable Object sendiri: `Doorprize` di `src/doorprize.js` (binding `DOORPRIZE`, migrasi `v2`), WebSocket di `/ws/undian`. File layar: `public/undian-host.{html,js}` dan `public/undian.css`.
- Alur: fase `daftar` (admin mengisi nama: tombol “Tempel daftar nama” = satu nama per baris, nomor urut dibuang, nama kembar dilewati; atau tambah satu per satu) → fase `undi`. Nama maksimal 24 huruf.
- Pemenang dipilih di server (acak kriptografis); layar hanya menganimasikan menuju nama itu. Satu-satunya cara undi: **balap unta** (semua nama yang belum menang ikut berlari). Admin memilih **1, 2, atau 3 pemenang** per balap (`draw{count}`; `draw.picks` urut juara). Cara lain (roda, koper, kartu, mancing, kurma, eliminasi) sudah dihapus atas permintaan user.
- Tidak ada cara khusus hadiah utama: diundi dengan balap unta juga (1 pemenang).
- Rencana acara: ±60 peserta, 20–22 door prize biasa, 1 hadiah utama.
- Yang sudah menang tidak diundi lagi. “Tidak hadir” (per nama pemenang) = hadiah hangus, nama dicoret.

## Sumber soal (satu sumber untuk slide dan aplikasi)
- `tools/make.py`: ikon SVG rebus (dict `ICON`), daftar soal `PUZ` (id, simbol, jawaban, catatan), dan generator file deck → `deck/project/`.
- `tools/gen_q.py`: memakai `make.py`, menambahkan 4 pilihan ganda (`OPTS`, jawaban benar selalu elemen pertama di sumber), lalu menulis `src/questions.js`. Posisi jawaban benar diseimbangkan dengan seed tetap.
- Ubah soal → edit `tools/make.py`/`tools/gen_q.py` → jalankan `python3 tools/gen_q.py` (sekaligus menulis ulang deck dan `questions.js`). Di Windows: `PYTHONUTF8=1 python tools/gen_q.py`.
- Urutan soal Kuis 1 ditulis tangan di `URUTAN` (`tools/make.py`), tidak diacak. Soal yang tidak ada di `URUTAN` = dicoret (Haji Mabrur, Tanah Suci, Miqat).
- Koreksi penting: huruf S-S-P-Z-H = **Rukun Islam** (bukan Rukun Iman seperti di draf awal user).

## Rencana berikutnya (belum dikerjakan)
Kuis kedua yang lebih **personal/nostalgia** tentang pengalaman jamaah. Bahan dari user: koleksi foto, video, dan buku database jamaah. Ide yang sudah diusulkan:
- Foto: zoom-in "ini di mana?", urutkan 4 foto sesuai perjalanan, "foto ini hari ke berapa?", "siapa yang hilang?" dari foto rombongan.
- Video/suara: "siapa yang bilang?" (kalimat khas pembimbing/muthawwif), "apa yang terjadi selanjutnya?", tebak suara (pedagang pasar, pengumuman bus).
- Database (hanya angka agregat): tebak angka (jumlah jamaah, pasangan suami-istri), kota asal terbanyak, "siapa dia?" dengan 3 petunjuk bertahap.
- Trivia perjalanan: nama hotel, maskapai/transit, nama bus/kloter, tebak harga oleh-oleh, dua fakta satu bohong.
- Format andalan: **"Survei membuktikan" ala Family 100**, dari Google Form yang diisi alumni sebelum acara.
- Tipe soal baru yang perlu ditambah ke aplikasi: soal bergambar/video, urutkan, tebak angka (terdekat menang), Family 100.

Privasi: tampilkan wajah (terutama ibu-ibu) hanya dengan izin; jangan pakai paspor, alamat, kesehatan, atau usia orang tertentu dari database; cerita memalukan ditanyakan dulu ke orangnya.

## Perintah
```bash
npm install
npx wrangler dev                 # lokal; buat .dev.vars berisi ADMIN_PIN=1234
npx wrangler deploy               # Worker utama (Durable Object)
npm run deploy:pages              # pintu masuk *.pages.dev
npx wrangler secret put ADMIN_PIN
python3 tools/gen_q.py           # regenerasi soal + file deck
```
