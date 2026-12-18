// RAG: potongan Perpres dicari dengan embedding, lalu 5 teratas masuk ke prompt. Teksnya hasil OCR mentah.
// Korpus "baru" hanya Perpres 59/2024. Korpus "campur" juga berisi Perpres 64/2020 yang batas dendanya masih Rp30 juta.
// Pakai: node --env-file=.env uji-rag.mjs [model]. Jalankan lagi untuk melanjutkan kalau kuota habis.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { bacaJsonl, panggil, tanya } from './gemini.mjs';
import { kasus, nilai } from './promptfooconfig.mjs';

const K = 5;
const ULANG = 3;
const model = process.argv[2] ?? 'gemini-3.5-flash-lite';
const sumber = { 'Perpres 59 Tahun 2024': 'dokumen/perpres-59-2024-ocr.txt', 'Perpres 64 Tahun 2020': 'dokumen/perpres-64-2020-ocr.txt' };

export const potong = (teks, ukuran = 1000, tumpang = 200) => {
  const rapi = teks.replace(/\s+/g, ' ').trim();
  const hasil = [];
  for (let i = 0; i === 0 || i + tumpang < rapi.length; i += ukuran - tumpang) hasil.push(rapi.slice(i, i + ukuran));
  return hasil;
};

// Kalimat yang wajib ada di potongan Perpres 59/2024 supaya soal bisa dijawab. Dipilih dari frasa yang tidak rusak oleh OCR.
const rumus = [/\(lima persen\)/, /paling banyak 12/, /\(dua puluh juta/];
export const bukti = { K01: [/24 \(dua puluh empat\)/], K02: [/\(dua puluh juta/], K03: [/ditanggung oleh Pemberi Kerja/], K04: [/sejak tanggal 1 bulan berikutnya/], H01: rumus, H02: rumus, H03: rumus, H04: rumus, H05: [/24 \(dua puluh empat\)/, /membayar Iuran pada bulan saat/] };
export const lengkap = (id, potongan) => {
  const teks = potongan.filter((p) => p.asal.includes('2024')).map((p) => p.teks).join('\n');
  return bukti[id.slice(0, 3)].every((b) => b.test(teks));
};

const tanam = async (daftar, taskType) => {
  const hasil = [];
  for (let i = 0; i < daftar.length; i += 20) {
    const j = await panggil('gemini-embedding-001:batchEmbedContents', {
      requests: daftar.slice(i, i + 20).map((text) => ({ model: 'models/gemini-embedding-001', taskType, content: { parts: [{ text }] } })),
    });
    hasil.push(...j.embeddings.map((e) => e.values));
  }
  return hasil;
};
// Vektor 3072 dimensi dari model ini sudah dinormalkan, jadi dot product sama dengan cosine.
const mirip = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.mkdirSync('hasil', { recursive: true });
  const soal = kasus.flatMap((k) => ['baku', 'sehari'].map((gaya) => ({ k, gaya, tanya: k[gaya] })));
  // shortcut: indeks tidak dibuat ulang otomatis, hapus hasil/indeks.json kalau dokumen, soal, atau ukuran potongan berubah.
  if (!fs.existsSync('hasil/indeks.json')) {
    const potongan = Object.entries(sumber).flatMap(([asal, file]) => potong(fs.readFileSync(file, 'utf8')).map((teks) => ({ asal, teks })));
    const vektor = await tanam(potongan.map((p) => p.teks), 'RETRIEVAL_DOCUMENT');
    const vektorSoal = await tanam(soal.map((s) => s.tanya), 'RETRIEVAL_QUERY');
    fs.writeFileSync('hasil/indeks.json', JSON.stringify({ potongan: potongan.map((p, i) => ({ ...p, v: vektor[i] })), vektorSoal }));
  }
  const indeks = JSON.parse(fs.readFileSync('hasil/indeks.json', 'utf8'));
  const prompt = fs.readFileSync('prompt-hitung-dulu.txt', 'utf8');

  for (const korpus of ['baru', 'campur']) {
    const file = `hasil/rag-${korpus}-${model}.jsonl`;
    const ada = bacaJsonl(file);
    const isi = indeks.potongan.filter((p) => korpus === 'campur' || p.asal.includes('2024'));
    const ambil = soal.map((_, n) => isi.map((p) => ({ asal: p.asal, teks: p.teks, skor: mirip(p.v, indeks.vektorSoal[n]) })).sort((a, b) => b.skor - a.skor).slice(0, K));
    try {
      for (let i = 0; i < ULANG; i++) for (const [n, { k, gaya, tanya: t }] of soal.entries()) {
        if (ada.some((a) => a.id === k.id && a.gaya === gaya && a.i === i)) continue;
        const dokumen = ambil[n].map((p) => `[${p.asal}]\n${p.teks}`).join('\n\n');
        const jawaban = await tanya(model, prompt.replace('{{dokumen}}', () => dokumen).replace('{{pertanyaan}}', () => t));
        fs.appendFileSync(file, JSON.stringify({ id: k.id, gaya, i, bukti: lengkap(k.id, ambil[n]), lama: ambil[n].filter((p) => p.asal.includes('2020')).length, ...jawaban }) + '\n');
      }
    } catch (e) {
      console.log('BERHENTI:', e.message);
    }
    const semua = bacaJsonl(file).map((x) => ({ ...x, benar: nilai(kasus.find((k) => k.id === x.id), x.teks) }));
    const hitung = (f) => `${semua.filter((x) => f(x) && x.benar).length}/${semua.filter(f).length}`;
    console.log(`\nKorpus ${korpus}: ${isi.length} potongan, bukti lengkap di ${K} teratas untuk ${ambil.filter((a, n) => lengkap(soal[n].k.id, a)).length} dari ${soal.length} pertanyaan`);
    console.log(`Benar: semua ${hitung(() => true)}, bukti lengkap ${hitung((x) => x.bukti)}, bukti kurang ${hitung((x) => !x.bukti)}. Dijawab ${[...new Set(semua.map((x) => x.model))]}`);
    console.table(Object.fromEntries(kasus.map((k) => [k.id, Object.fromEntries(['baku', 'sehari'].flatMap((g) => {
      const f = (x) => x.id === k.id && x.gaya === g;
      const x = semua.find(f);
      return [[g, hitung(f)], [`${g} bukti`, x?.bukti], [`${g} potongan 2020`, x?.lama]];
    }))])));
  }
}
