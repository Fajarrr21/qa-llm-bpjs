# Bisakah chatbot dipercaya menghitung uang warga?

Project QA untuk LLM. Saya menguji apakah chatbot berbasis Gemini 3.5 Flash-Lite menjawab benar saat warga bertanya soal denda dan tunggakan BPJS Kesehatan, padahal aturannya sudah diberikan di dalam prompt.

Untuk pertanyaan fakta, jawabannya benar semua. Untuk hitungan uang, 11 dari 50 jawaban gagal. Setelah prompt diubah agar model menulis langkah hitungan sebelum kesimpulan, 50 dari 50 benar.

Perbaikan itu tidak cukup saat chatbot harus mencari aturannya sendiri di dokumen. Nominal salah muncul lagi, dan aturan lama yang ikut tersimpan membuat model menawarkan dua batas denda sekaligus.

| Jenis soal | Prompt biasa | Prompt "hitung dulu" |
|---|---|---|
| Fakta (4 soal) | 40/40 | 40/40 |
| Hitungan uang (5 soal) | 39/50 | 50/50 |

Tabel ini untuk Gemini 3.5 Flash-Lite dengan Pasal 42 langsung di dalam prompt.

Data diambil 18 Desember 2026. Tiap soal ditanyakan dalam bahasa baku dan bahasa sehari-hari, masing-masing 5 kali per prompt.

## Temuan

Dari 11 kegagalan, 6 menyebut nominal yang salah dan 5 tidak memberi total rupiah. Rinciannya ada di [BUG-REPORT.md](BUG-REPORT.md).

Nominal salah muncul saat model menulis angka di kalimat pertama, lalu baru menghitung. Contohnya, model menjawab "Denda yang harus dibayar adalah Rp15.000.000", kemudian hitungannya sendiri menghasilkan Rp20.000.000.

Ini hasil 130 jawaban soal jebakan dengan prompt biasa tanpa mode berpikir, gabungan putaran 1 sampai 3:

| Urutan jawaban | Benar | Salah |
|---|---|---|
| Angka dulu, hitungan belakangan | 3 | 56 |
| Hitungan dulu, angka belakangan | 71 | 0 |

### Urutan tulisan atau tidak sempat menghitung?

Di putaran 3, saya menyalakan mode berpikir pada model yang sama dengan prompt biasa yang sama. Dalam mode ini model menghitung secara internal sebelum menulis jawaban.

| Mode | Benar |
|---|---|
| Tanpa berpikir | 9/20 |
| Berpikir (`thinkingLevel: high`) | 20/20 |

Semua 20 jawaban dengan mode berpikir tetap menulis angka di awal, dan semuanya benar. Jadi menulis angka di awal bukan masalahnya. Model salah saat menyebut angka sebelum sempat menghitung.

Ada dua perbaikan yang lolos uji: prompt "hitung dulu" atau mode berpikir. Mode berpikir memakai sekitar 900 sampai 1.400 token tambahan per jawaban.

### Apakah model lain juga begitu?

Soal jebakan dan prompt biasa yang sama, dikirim ke model lain:

| Model | Benar | Jawaban berbeda | Mode berpikir |
|---|---|---|---|
| Gemini 3.1 Flash-Lite | 20/20 | 4 | tidak |
| Gemma 4 26B | 20/20 | 4 | ya |
| Gemini 4 Helium | 19/19 | 19 | ya |
| Gemini 4 Hydrogen | 11/11 | 11 | ya |
| Gemma 4 31B | 5/5 | 4 | ya |

Tidak ada yang salah. Gemini 3.1 Flash-Lite benar tanpa berpikir, jadi kesalahan di atas tidak berlaku untuk semua model tanpa mode berpikir.

Kolom "Jawaban berbeda" penting dibaca. Soalnya hanya 4 variasi, dan Gemini 3.1 Flash-Lite serta Gemma 4 26B mengulang jawaban yang persis sama setiap kali. Angka 20/20 di dua model itu setara 4 jawaban, bukan 20. Tiga model terakhir belum mencapai 20 karena kuota harian atau server penuh.

## Saat chatbot mencari dokumennya sendiri (RAG)

Di bagian ini Pasal 42 tidak lagi disodorkan. Teks Perpres hasil OCR mentah dipotong per 1.000 karakter, lalu 5 potongan yang paling mirip dengan pertanyaan masuk ke prompt "hitung dulu". Ada dua isi penyimpanan: hanya Perpres 59/2024, atau dicampur Perpres 64/2020 yang batas dendanya masih Rp30 juta.

| Model | Hanya aturan baru | Dicampur aturan lama |
|---|---|---|
| Gemini 3.5 Flash-Lite | 51/54 | 26/32 (kuota habis) |
| Gemini 3.1 Flash-Lite | 48/54 | 51/54 |

Pencariannya tidak bermasalah: kalimat aturan yang dibutuhkan selalu ikut terambil, di 18 dari 18 pertanyaan. Semua kegagalan terjadi saat model membaca hasil pencarian.

- Aturan lama mengacaukan Gemini 3.5 Flash-Lite. Pada 32 pertanyaan yang sama, skornya 29 tanpa aturan lama dan 26 dengan aturan lama. Keenam kegagalannya memakai batas Rp30 juta, lima di antaranya menjawab "Rp20 juta atau Rp30 juta". Gemini 3.1 Flash-Lite selalu memilih angka 2024.
- Prompt "hitung dulu" tidak menjamin hitungannya benar. Gemini 3.1 Flash-Lite lupa batas 12 bulan dan menjawab Rp10.000.000 di ketiga ulangan H03 sehari-hari, padahal batas itu ada di potongan yang dibacanya.
- Tiga kegagalan lain di tiap kolom Gemini 3.1 Flash-Lite adalah jawaban "tanggal 1 bulan berikutnya" tanpa menyebut 1 April. Ini kurang lengkap, bukan salah.

Rinciannya ada di BUG-03 dan BUG-04.

## Dugaan yang gugur

Di percobaan pertama, satu soal gagal hanya pada versi bahasa sehari-hari. Dugaan awalnya, singkatan "10 hr" terbaca sebagai 10 bulan. Setelah diulang 10 kali dengan 7 variasi kalimat, versi baku ternyata ikut gagal. Di putaran 2, bahasa baku mendapat 17/25 dan bahasa sehari-hari 22/25 pada soal hitungan dengan prompt biasa. Data ini tidak mendukung dugaan bahwa bahasa sehari-hari penyebabnya.

Di RAG dengan aturan baru saja, polanya berbeda: bahasa baku 54/54 dan bahasa sehari-hari 45/54, gabungan dua model. Kegagalannya hanya berasal dari 4 pertanyaan, dan gaya bahasa juga mengubah potongan yang terambil. Jadi dugaan ini terbuka lagi khusus untuk RAG, tetapi belum terbukti.

## Model yang diminta bukan model yang menjawab

Konfigurasi awal memanggil `gemini-2.5-flash`. Saat data mentah diperiksa, seluruh 350 respons di putaran 1 dan 2 ternyata mencatat `modelVersion: gemini-3.5-flash-lite`. Permintaan langsung ke API memberi hasil yang sama, tanpa pesan error. Nama model di laporan ini mengikuti model yang benar-benar menjawab, dan konfigurasinya sudah diganti. `analisis.mjs` sekarang menampilkan nama model dari setiap respons.

## Cara menguji

- Sumber jawaban: Pasal 42 [Perpres 59 Tahun 2024](https://peraturan.go.id/files/perpres-no-59-tahun-2024.pdf). Batas denda di aturan ini Rp20 juta, sedangkan Perpres 64 Tahun 2020 menulis Rp30 juta. Soal K02 memeriksa apakah model memakai angka lama.
- Kunci jawaban hitungan dicek ulang dengan rumus di `penilai.test.mjs`.
- Penilaian memakai kode, bukan AI. Penilai sempat empat kali meloloskan jawaban yang salah, termasuk "Rp20 juta atau Rp30 juta", dan sekali menggagalkan jawaban yang benar. Semuanya ketahuan saat jawaban dibaca langsung. Contohnya sekarang menjadi tes, dan skor di laporan ini dihitung ulang dengan penilai terbaru.
- Di RAG, menyebut Rp30 juta tetap dianggap benar kalau jawabannya jelas menulis bahwa angka itu khusus tahun 2020, karena ayat (6a) memang mengaturnya.
- Claude membaca semua jawaban RAG yang gagal dan bagian akhir jawaban yang lolos. Pada soal hitungan di putaran 2, Claude membaca utuh semua jawaban yang gagal, dan membaca cuplikan atau kesimpulan jawaban yang lolos. Pemeriksaan oleh manusia belum dilakukan.

## Batasan

- Hanya satu pasal, dan semua modelnya buatan Google. Hasilnya tidak mewakili semua chatbot.
- Perbandingan antarmodel hanya memakai 2 soal jebakan.
- RAG diuji dengan satu cara memotong, satu model embedding (`gemini-embedding-001`), dan dua dokumen. Pencarian di ratusan dokumen bisa jauh lebih sulit.
- Pengujian RAG Gemini 3.5 Flash-Lite dengan aturan lama baru 32 dari 54.
- Perbandingan dengan `gemini-3.8-flash` belum selesai. Jatah gratisnya 20 permintaan per hari, dan soal jebakan dengan prompt biasa baru terjawab 1 kali. Hasilnya tidak dipakai untuk menarik kesimpulan.
- Yang diuji adalah model dengan prompt buatan sendiri, bukan layanan resmi BPJS Kesehatan.
- Soal K03 hanya memeriksa apakah pemberi kerja disebut.
- Di luar pengujian RAG, ayat khusus tahun 2020 tidak disertakan. Teks pasal berasal dari OCR yang dirapikan, lalu dicocokkan Claude dengan gambar halaman 12 sampai 15 di PDF aslinya. Ada dua perubahan yang disengaja: kepanjangan PPU ditambahkan di ayat (7), dan rujukan ke Pasal 34 di ayat (8) huruf b dihapus.

## Menjalankan

Butuh Node.js 22.22 ke atas dan API key Gemini.

```
npm install
npm test
```

Buat file `.env` berisi `GEMINI_API_KEY=key_kamu`, lalu:

```
npm run eval
npm run view
node analisis.mjs
node --env-file=.env uji-model.mjs
node --env-file=.env uji-rag.mjs
node --env-file=.env uji-rag.mjs gemini-3.1-flash-lite
```

`npm run eval` mengirim 180 permintaan. Terakhir dijalankan, prosesnya 10 menit. `uji-model.mjs` mengirim sampai 140 permintaan ke 6 model, dan `uji-rag.mjs` 108 permintaan per model ditambah pembuatan indeks. Keduanya menyimpan jawaban satu per satu, jadi kalau kuota habis tinggal dijalankan lagi.

Project ini dikerjakan dengan bantuan Claude Code.
