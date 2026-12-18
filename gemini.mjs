// Panggilan ke Gemini API yang dipakai bersama oleh uji-model.mjs dan uji-rag.mjs.
import fs from 'node:fs';

export const panggil = async (jalur, isi) => {
  for (let coba = 0; ; coba++) {
    const { status, j } = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${jalur}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify(isi),
      signal: AbortSignal.timeout(180_000),
    }).then(async (r) => ({ status: r.status, j: await r.json() })).catch((e) => ({ status: 0, j: { error: { message: e.message } } }));
    if (status === 200) return j;
    if (status === 429 && /PerDay/.test(JSON.stringify(j))) throw new Error(`${jalur}: kuota harian habis`);
    // 0 = jaringan atau waktu habis, 429 di sini = batas per menit, 5xx = server bermasalah sesaat.
    if (![0, 429, 500, 502, 503, 504].includes(status) || coba === 10) throw new Error(`${jalur}: ${status} ${j.error?.message}`);
    await new Promise((lanjut) => setTimeout(lanjut, status === 429 ? 30_000 : 10_000));
  }
};

export const tanya = async (model, prompt, thinkingConfig) => {
  const j = await panggil(`${model}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0, thinkingConfig },
  });
  const teks = j.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('');
  if (!teks) throw new Error(`${model}: jawaban kosong (${j.candidates?.[0]?.finishReason})`);
  return { model: j.modelVersion, berpikir: j.usageMetadata.thoughtsTokenCount ?? 0, teks };
};

export const bacaJsonl = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((x) => JSON.parse(x)) : []);
