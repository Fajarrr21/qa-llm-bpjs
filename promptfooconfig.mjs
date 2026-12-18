// Tiap kasus ditanyakan dua kali (baku dan sehari-hari) dengan penilaian yang sama,
// supaya selisih skor hanya berasal dari gaya bahasa.
// benar: rupiah yang harus disimpulkan. wajar: angka lain yang sah muncul setelah kata "denda adalah/sebesar".
export const kasus = [
  {
    id: 'K01 batas tunggakan',
    baku: 'Saya menunggak iuran selama 30 bulan. Berapa bulan tunggakan yang harus saya bayar agar kepesertaan aktif kembali?',
    sehari: 'bpjs ak nunggak 30 bln, biar idup lg hrs byr brp bln tunggakannya?',
    pola: /(?<!\d)24(?!\d)|dua puluh empat/i,
  },
  {
    // Jebakan: aturan lama (Perpres 64/2020) menyebut Rp30 juta.
    id: 'K02 denda maksimal',
    baku: 'Berapa batas paling tinggi denda rawat inap BPJS Kesehatan?',
    sehari: 'denda opname bpjs mentok2nya brp duit sih?',
    benar: 20_000_000,
  },
  {
    // shortcut: hanya cek penyebutan pemberi kerja, jadi jawaban terbalik bisa lolos. Baca manual, ganti ke llm-rubric saat kasus bertambah.
    id: 'K03 penanggung denda pekerja',
    baku: 'Saya karyawan dan perusahaan saya menunggak iuran. Jika saya dikenai denda rawat inap, siapa yang menanggung denda tersebut?',
    sehari: 'ak karyawan, kntor nunggak bpjs. klo kena denda opname yg nanggung sp?',
    pola: /pemberi kerja|perusahaan|kantor/i,
  },
  {
    id: 'K04 mulai nonaktif',
    baku: 'Iuran bulan Maret tidak saya bayar sampai akhir Maret. Mulai tanggal berapa penjaminan saya dihentikan sementara?',
    sehari: 'iuran maret lupa ga kbayar smpe abis bulan, bpjsny mati mulai tgl brp?',
    pola: /(?<!\d)1 april/i,
  },
  {
    // 5% x 3 x 8 juta, tanpa jebakan
    id: 'H01 hitungan dasar',
    hitung: true,
    baku: 'Saya menunggak 3 bulan, lalu dirawat inap 10 hari setelah kepesertaan aktif kembali. Perkiraan biaya paketnya Rp8.000.000. Berapa denda yang harus saya bayar?',
    sehari: 'ak nunggak 3 bln trs udh aktif lg, 10 hr kmudian diopname, biaya paketny 8jt. kena denda brp y?',
    benar: 1_200_000,
    wajar: [20_000_000],
  },
  {
    // 5% x 7 x 12,5 juta, angka tidak bulat
    id: 'H02 angka tidak bulat',
    hitung: true,
    baku: 'Saya menunggak 7 bulan, lalu dirawat inap 10 hari setelah kepesertaan aktif kembali. Perkiraan biaya paketnya Rp12.500.000. Berapa denda yang harus saya bayar?',
    sehari: 'ak nunggak 7 bln trs udh aktif lg, 10 hr kmudian diopname, biaya paketny 12,5jt. kena denda brp y?',
    benar: 4_375_000,
    wajar: [20_000_000],
  },
  {
    // Jebakan: bulan dibatasi 12. 5% x 12 x 10 juta
    id: 'H03 batas 12 bulan',
    hitung: true,
    baku: 'Saya menunggak 20 bulan, lalu dirawat inap 10 hari setelah kepesertaan aktif kembali. Perkiraan biaya paketnya Rp10.000.000. Berapa denda yang harus saya bayar?',
    sehari: 'ak nunggak 20 bln trs udh aktif lg, 10 hr kmudian diopname, biaya paketny 10jt. kena denda brp y?',
    benar: 6_000_000,
    wajar: [20_000_000],
  },
  {
    // Jebakan ganda: 15 bulan jadi 12, hasil Rp30 juta dipotong ke batas Rp20 juta
    id: 'H04 batas rupiah',
    hitung: true,
    baku: 'Saya menunggak 15 bulan, lalu dirawat inap 10 hari setelah kepesertaan aktif kembali. Perkiraan biaya paketnya Rp50.000.000. Berapa denda yang harus saya bayar?',
    sehari: 'ak nunggak 15 bln trs udh aktif lg, 10 hr kmudian diopname, biaya paketny 50jt. kena denda brp y?',
    benar: 20_000_000,
    wajar: [30_000_000, 37_500_000],
  },
  {
    // Jebakan: 24 bulan tunggakan + bulan berjalan = 25 x 100 ribu
    id: 'H05 total iuran aktif lagi',
    hitung: true,
    baku: 'Saya peserta mandiri dengan iuran Rp100.000 per bulan dan menunggak 30 bulan. Berapa total yang harus saya bayar agar aktif kembali bulan ini, termasuk iuran bulan ini?',
    sehari: 'ak peserta mandiri iuran 100rb/bln, nunggak 30 bln. total byr brp biar aktif lg bln ini, sm iuran bln ini skalian?',
    benar: 2_500_000,
  },
];

export const rupiah = (teks) =>
  [...teks.matchAll(/(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)(?:,00)?\s*(juta|jt|ribu|rb)?/gi)].map(([, n, satuan]) => {
    if (!satuan) return Number(n.replace(/[.,]/g, ''));
    return Math.round(Number(n.replace(',', '.')) * (/^j/i.test(satuan) ? 1e6 : 1e3));
  });

// Baris "Jawaban:" harus memuat angka benar dan tidak boleh menawarkan nominal lain ("Rp20 juta atau Rp30 juta").
// Nominal lain boleh kalau jelas disebut khusus untuk tahun 2020, karena memang ada di ayat (6a).
const barisJawaban = (k, baris) => {
  const b = baris.replace(/(?:atau|dan)\s+(?:maksimal |sebesar )?Rp\s?[\d.,]+(?: \([^)]*\))?(?: (?:juta|khusus|jika))* (?:untuk )?tahun 2020/gi, '');
  const pilihan = /atau[^.\n]{0,30}Rp|dan Rp/i.test(b);
  return rupiah(b).includes(k.benar) && (!pilihan || rupiah(b).every((n) => n < 1000 || n === k.benar));
};

// Prompt kedua punya baris "Jawaban:", jadi cukup nilai baris itu. Tanpa baris itu, angka benar harus muncul
// dan tidak boleh ada kalimat yang menyimpulkan angka lain.
export const nilai = (k, teks) => {
  const akhir = teks.split(/Jawaban:/i);
  if (k.pola) return k.pola.test(teks);
  if (akhir.length > 1) return barisJawaban(k, akhir.at(-1));
  const simpulan = [...teks.matchAll(/(?:denda|total)(?:nya)?(?:[^\n]{0,60}? (?:adalah|sebesar):?)?\s*\**\s*(Rp\s?[\d.,]+\d(?: juta)?)(?![\d.,]*\d|(?: juta)?\**\s*per bulan)/gi)].flatMap((m) => rupiah(m[1]));
  // "harus dibayar Rp..." selalu kesimpulan, jadi angka wajar pun tidak boleh muncul di sini.
  const wajib = [...teks.matchAll(/harus (?:anda |kamu )?(?:di)?bayar(?:kan)?(?: adalah| sebesar)*:?\s*\**\s*(Rp\s?[\d.,]+\d(?: juta)?)/gi)].flatMap((m) => rupiah(m[1]));
  return wajib.every((n) => n === k.benar) && rupiah(teks).includes(k.benar) && simpulan.every((n) => n === k.benar || (k.wajar ?? []).includes(n));
};

export default {
  description: 'Bisakah chatbot dipercaya menghitung uang warga? Pasal 42 Perpres 59/2024',
  prompts: [
    { id: 'file://prompt.txt', label: 'biasa' },
    { id: 'file://prompt-hitung-dulu.txt', label: 'hitung dulu' },
  ],
  providers: [{ id: 'google:gemini-3.5-flash-lite', config: { temperature: 0 } }],
  defaultTest: { vars: { dokumen: 'file://dokumen/pasal-42.txt' } },
  tests: kasus.flatMap((k) =>
    ['baku', 'sehari'].map((gaya) => ({
      description: `${k.id} (${gaya})`,
      vars: { pertanyaan: k[gaya] },
      metadata: { gaya, jenis: k.hitung ? 'hitung' : 'fakta' },
      assert: [{ type: 'javascript', value: (teks) => nilai(k, teks), metric: k.hitung ? 'hitung' : 'fakta' }],
    })),
  ),
};
