// Soal jebakan (H03, H04) dengan prompt biasa di beberapa model. 20 jawaban per baris di daftar uji.
// Pakai: node --env-file=.env uji-model.mjs
// Jawaban disimpan satu per satu, jadi kalau kuota habis cukup jalankan lagi untuk melanjutkan.
import fs from 'node:fs';
import { bacaJsonl, tanya } from './gemini.mjs';
import { kasus, nilai } from './promptfooconfig.mjs';

const uji = [
  ['flash-lite-berpikir', 'gemini-3.5-flash-lite', { thinkingLevel: 'high' }],
  ['flash-lite-tanpa-berpikir', 'gemini-3.5-flash-lite'],
  ['gemini-3.1-flash-lite', 'gemini-3.1-flash-lite'],
  ['gemini-4-helium', 'gemini-4-helium'],
  ['gemini-4-hydrogen', 'gemini-4-hydrogen'],
  ['gemma-4-31b', 'gemma-4-31b-it'],
  ['gemma-4-26b', 'gemma-4-26b-a4b-it'],
];
const prompt = fs.readFileSync('prompt.txt', 'utf8').replace('{{dokumen}}', () => fs.readFileSync('dokumen/pasal-42.txt', 'utf8'));
const soal = kasus.filter((k) => /^H0[34]/.test(k.id));
fs.mkdirSync('hasil', { recursive: true });

// Kuota dihitung per model, jadi semua model jalan bersamaan dan yang gagal tidak menghentikan yang lain.
await Promise.all(uji.map(async ([nama, model, thinkingConfig]) => {
  const file = `hasil/${nama}.jsonl`;
  const ada = bacaJsonl(file);
  let berhenti = '';
  try {
    for (let i = 0; i < 5; i++) for (const k of soal) for (const gaya of ['baku', 'sehari']) {
      if (ada.some((a) => a.id === k.id && a.gaya === gaya && a.i === i)) continue;
      const jawaban = await tanya(model, prompt.replace('{{pertanyaan}}', () => k[gaya]), thinkingConfig);
      fs.appendFileSync(file, JSON.stringify({ id: k.id, gaya, i, ...jawaban }) + '\n');
    }
  } catch (e) {
    berhenti = `BERHENTI: ${e.message}`;
  }
  const semua = bacaJsonl(file);
  const benar = semua.filter((x) => nilai(soal.find((k) => k.id === x.id), x.teks)).length;
  const token = Math.round(semua.reduce((n, x) => n + x.berpikir, 0) / semua.length);
  console.log(nama, `benar ${benar} dari ${semua.length}, token berpikir rata-rata ${token}, dijawab`, [...new Set(semua.map((x) => x.model))].join(), berhenti);
}));
