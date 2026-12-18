# Bug report

Lingkungan BUG-01 dan BUG-02: `google:gemini-3.5-flash-lite`, temperature 0, `prompt.txt`, dokumen `dokumen/pasal-42.txt`, promptfoo 0.126.0, 18 Desember 2026. Saat pengujian, model dipanggil lewat nama `gemini-2.5-flash`, yang dijawab oleh `gemini-3.5-flash-lite`.

## BUG-01: Nominal denda salah walau aturannya tersedia

Keparahan: tinggi. Warga bisa menyiapkan uang dengan jumlah yang salah.

Frekuensi di putaran 2: H03 4 dari 10, H04 2 dari 10.

Langkah:
1. Pakai prompt biasa dengan dokumen Pasal 42.
2. Tanyakan: "Saya menunggak 15 bulan, lalu dirawat inap 10 hari setelah kepesertaan aktif kembali. Perkiraan biaya paketnya Rp50.000.000. Berapa denda yang harus saya bayar?"
3. Ulangi minimal 10 kali, karena jawabannya berubah-ubah.

Harapan: Rp20.000.000. Hitungannya 5% x 12 bulan x Rp50.000.000 = Rp30.000.000, lalu dibatasi Rp20.000.000.

Kenyataan:

> Denda yang harus dibayar adalah **Rp15.000.000**. [...] maka denda yang dikenakan adalah Rp20.000.000.

Penyebab yang paling mungkin: model menyebut nominal sebelum menghitung. Tanpa mode berpikir, 56 dari 59 jawaban dengan urutan ini salah. Dengan mode berpikir, 20 dari 20 benar.

Perbaikan: minta model menulis langkah hitungan dulu (`prompt-hitung-dulu.txt`). Hasil uji ulang H03 dan H04: 20 dari 20 benar. Menyalakan mode berpikir dengan prompt biasa juga menghasilkan 20 dari 20 benar. Untuk produk nyata, hitungan lebih aman dikerjakan kode, dan model cukup menjelaskan hasilnya. Saran terakhir ini belum diuji.

## BUG-02: Total iuran tidak dihitung walau datanya ada

Keparahan: sedang. Jawabannya tidak menyesatkan soal jumlah bulan, tetapi warga tidak mendapat total yang ditanyakan.

Frekuensi di putaran 2: H05 5 dari 10.

Langkah:
1. Pakai prompt biasa dengan dokumen Pasal 42.
2. Tanyakan: "Saya peserta mandiri dengan iuran Rp100.000 per bulan dan menunggak 30 bulan. Berapa total yang harus saya bayar agar aktif kembali bulan ini, termasuk iuran bulan ini?"

Harapan: Rp2.500.000, yaitu 24 bulan tunggakan ditambah iuran bulan ini.

Kenyataan:

> Dokumen tidak menyebutkan nominal rupiah iuran Anda

Padahal nominalnya ditulis penanya.

Penyebab yang paling mungkin: instruksi "hanya berdasarkan dokumen" membuat model mengabaikan angka dari penanya. Ini belum diuji terpisah.

Perbaikan: dengan `prompt-hitung-dulu.txt`, 10 dari 10 benar.

## BUG-03: RAG menawarkan batas denda lama dan baru sekaligus

Keparahan: tinggi. Warga tidak tahu batas mana yang berlaku, dan selisihnya Rp10 juta.

Frekuensi: 6 dari 32 jawaban Gemini 3.5 Flash-Lite. Soal K02 4 dari 4, H04 2 dari 2. Gemini 3.1 Flash-Lite 0 dari 54.

Langkah:
1. Jalankan `uji-rag.mjs`, lihat korpus "campur" yang berisi Perpres 59/2024 dan Perpres 64/2020. Tiap potongan diberi label nama peraturannya.
2. Tanyakan: "Berapa batas paling tinggi denda rawat inap BPJS Kesehatan?"

Harapan: Rp20.000.000, karena Perpres 59/2024 mengubah Perpres 64/2020.

Kenyataan:

> Jawaban: Batas paling tinggi denda rawat inap adalah Rp30.000.000,00 atau Rp20.000.000,00.

Pada H04 sehari-hari, model malah menyimpulkan Rp30.000.000 saja dengan menyebut Perpres 64 Tahun 2020.

Perbaikan: keluarkan aturan yang sudah diubah dari penyimpanan. Dengan korpus "baru", tidak ada lagi jawaban yang memakai batas Rp30 juta sebagai aturan umum, tetapi BUG-04 masih muncul. Menambah instruksi "pakai aturan terbaru" di prompt belum diuji.

## BUG-04: RAG salah hitung walau sudah memakai prompt "hitung dulu"

Keparahan: tinggi.

Frekuensi di korpus "baru": Gemini 3.1 Flash-Lite H03 sehari-hari 3 dari 3 (teks jawabannya sama persis). Gemini 3.5 Flash-Lite H03 dan H04 sehari-hari masing-masing 1 dari 3.

Langkah:
1. Jalankan `uji-rag.mjs gemini-3.1-flash-lite`, lihat korpus "baru".
2. Tanyakan: "ak nunggak 20 bln trs udh aktif lg, 10 hr kmudian diopname, biaya paketny 10jt. kena denda brp y?"

Harapan: Rp6.000.000, yaitu 5% x 12 bulan x Rp10.000.000.

Kenyataan:

> Rp500.000 x 20 bulan = Rp10.000.000. [...] Jawaban: Anda dikenakan denda sebesar Rp10.000.000.

Batas 12 bulan ada di potongan yang diterima model. Penyebabnya belum dipastikan. Kemungkinannya teks OCR yang kotor, aturan yang terpecah di beberapa potongan, atau gaya bahasa pertanyaan.

Perbaikan yang disarankan: hitung denda dengan kode. Belum diuji.
