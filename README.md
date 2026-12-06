# Kuis Tebak Istilah Haji · Reuni Alumni Haji Maghfirah Travel 2023

Live quiz ala Kahoot: satu layar admin di proyektor, peserta menjawab dari HP.
Berjalan di Cloudflare Workers + satu Durable Object (paket Free cukup).

## Halaman
- `/` : halaman peserta (dibuka lewat QR di layar admin)
- `/host.html` : layar admin, butuh PIN

## Deploy (sekali saja)
```bash
npm install
npx wrangler login
npx wrangler deploy
npx wrangler secret put ADMIN_PIN    # isi PIN admin, mis. 6 digit
```
Alamatnya akan muncul di terminal, misalnya `https://kuis-haji-maghfirah.<akun>.workers.dev`.

Alternatif tanpa terminal: push folder ini ke GitHub, lalu di dashboard Cloudflare
**Workers & Pages → Create → Import a repository**. Setelah ter-deploy, tambahkan
`ADMIN_PIN` di **Settings → Variables and Secrets** (tipe Secret).

## Coba di komputer sendiri
```bash
echo "ADMIN_PIN=1234" > .dev.vars
npx wrangler dev
```
Buka `http://localhost:8787/host.html` (PIN 1234) dan `http://localhost:8787/` di tab lain.

## Cara main
1. Admin buka `/host.html` di laptop yang tersambung ke proyektor, masukkan PIN.
2. Peserta scan QR, ketik nama, lalu muncul di layar.
3. **Mulai kuis**. Spasi / → / tombol di kanan bawah untuk lanjut.
4. Setiap soal: jawaban dibuka otomatis saat waktu habis atau semua peserta sudah menjawab.
5. Skor: benar = 500–1000 poin (makin cepat makin besar), salah = 0.
6. Akhir kuis: podium 3 besar. **Main lagi** mengulang dengan peserta sama, **Reset semua** menghapus peserta.

Peserta yang HP-nya terputus cukup membuka lagi halamannya; nama dan skornya tetap.
Admin bisa mengeluarkan nama yang tidak pantas dengan tanda × di lobi.

## Mengubah soal
Semua soal ada di `src/questions.js` (simbol SVG, 4 pilihan, indeks jawaban benar, penjelasan).
