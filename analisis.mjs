// Cek pola "angka dulu" di soal jebakan (H03, H04) dengan prompt biasa.
// Pakai: node analisis.mjs [file hasil]
import fs from 'node:fs';
import { kasus, nilai } from './promptfooconfig.mjs';

// Angka dulu = nominal kesimpulan muncul sebelum rumus atau langkah hitungan.
const angkaDulu = (teks) => {
  const angka = teks.search(/(denda|adalah|sebesar)[^\n%]{0,50}?\**\s*Rp\s?[\d.]{7,}/i);
  const rumus = teks.search(/5\s?%|dihitung|perhitungan|\d+ bulan/i);
  return angka >= 0 && (rumus < 0 || angka < rumus);
};

const hasil = JSON.parse(fs.readFileSync(process.argv[2] ?? 'hasil/hasil.json', 'utf8')).results.results;

// API bisa mengalihkan model lama ke model lain tanpa error, jadi catat model yang benar-benar menjawab.
const model = {};
for (const x of hasil) {
  const nama = `diminta ${x.provider.id}, dijawab ${JSON.stringify(x.response?.raw)?.match(/modelVersion\W+([\w.-]+)/)?.[1]}`;
  model[nama] = (model[nama] ?? 0) + 1;
}
console.log(model);

const tabel = { 'angka dulu': { benar: 0, salah: 0 }, 'hitung dulu': { benar: 0, salah: 0 } };
for (const x of hasil) {
  const k = kasus.find((c) => x.testCase.description.startsWith(c.id));
  if (!/^H0[34]/.test(k.id) || !x.prompt.label.startsWith('biasa')) continue;
  const teks = x.response.output;
  tabel[angkaDulu(teks) ? 'angka dulu' : 'hitung dulu'][nilai(k, teks) ? 'benar' : 'salah']++;
}
console.table(tabel);
