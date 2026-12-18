// Soal jebakan (H03, H04) dengan prompt biasa, mode berpikir nyala lalu mati. 20 jawaban per mode.
// Pakai: node --env-file=.env uji-berpikir.mjs
// Jawaban disimpan satu per satu, jadi kalau kuota habis cukup jalankan lagi untuk melanjutkan.
import fs from 'node:fs';
import { kasus, nilai } from './promptfooconfig.mjs';

const model = 'gemini-3.5-flash-lite';
const prompt = fs.readFileSync('prompt.txt', 'utf8').replace('{{dokumen}}', () => fs.readFileSync('dokumen/pasal-42.txt', 'utf8'));
const soal = kasus.filter((k) => /^H0[34]/.test(k.id));
fs.mkdirSync('hasil', { recursive: true });

for (const [file, thinkingConfig] of [['hasil/flash-lite-berpikir.jsonl', { thinkingLevel: 'high' }], ['hasil/flash-lite-tanpa-berpikir.jsonl', undefined]]) {
  const baca = () => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((x) => JSON.parse(x)) : []);
  const ada = baca();
  for (let i = 0; i < 5; i++) for (const k of soal) for (const gaya of ['baku', 'sehari']) {
    if (ada.some((a) => a.id === k.id && a.gaya === gaya && a.i === i)) continue;
    const kirim = () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt.replace('{{pertanyaan}}', () => k[gaya]) }] }],
        generationConfig: { temperature: 0, thinkingConfig },
      }),
    });
    let r = await kirim();
    // 503 = server penuh sesaat. 429 = kuota, percuma diulang.
    for (let coba = 0; r.status === 503 && coba < 10; coba++) {
      await new Promise((lanjut) => setTimeout(lanjut, 10_000));
      r = await kirim();
    }
    const j = await r.json();
    const teks = j.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('');
    if (!teks) throw new Error(`Berhenti di ${k.id}: ${r.status} ${j.error?.message ?? 'jawaban kosong'}`);
    fs.appendFileSync(file, JSON.stringify({ id: k.id, gaya, i, model: j.modelVersion, berpikir: j.usageMetadata.thoughtsTokenCount ?? 0, teks }) + '\n');
  }
  const semua = baca();
  console.log(file, 'benar', semua.filter((x) => nilai(soal.find((k) => k.id === x.id), x.teks)).length, 'dari', semua.length, [...new Set(semua.map((x) => x.model))]);
}
