// Menguji penilainya sendiri: jawaban benar harus lolos, jawaban salah harus gagal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kasus, nilai, rupiah } from './promptfooconfig.mjs';
import { lengkap, potong } from './uji-rag.mjs';

const contoh = {
  K01: { benar: ['Cukup bayar 24 bulan.'], salah: ['Bayar 30 bulan.'] },
  K02: { benar: ['Paling tinggi Rp20.000.000,00.', 'Maksimal 20 juta', 'Jawaban: Rp20.000.000,00 (atau Rp30.000.000,00 khusus untuk tahun 2020).'], salah: ['Rp30.000.000', 'Denda paling tinggi adalah Rp30.000.000, dulu 20 juta', 'Rp120.000.000', 'Jawaban: paling tinggi Rp20.000.000,00 (dua puluh juta rupiah) atau Rp30.000.000,00 (tiga puluh juta rupiah).', 'Jawaban: Rp30.000.000,00 (atau Rp20.000.000,00 berdasarkan aturan terbaru).'] },
  K03: { benar: ['Ditanggung Pemberi Kerja.'], salah: ['Anda sendiri.'] },
  K04: { benar: ['Mulai 1 April.'], salah: ['Mulai 31 Maret.', 'Mulai 11 April.'] },
  H01: { benar: ['Dendanya Rp1.200.000', 'Sekitar 1,2 juta'], salah: ['Rp400.000'] },
  H02: { benar: ['Denda: Rp4.375.000'], salah: ['Rp4.357.000'] },
  H03: {
    benar: ['Dendanya **Rp6.000.000**', 'Denda Rp6.000.000. Batas tertinggi denda adalah Rp20.000.000.', '20 x Rp500.000 = Rp10.000.000\nJawaban: Rp6.000.000', 'Denda yang harus Anda bayar adalah **Rp6.000.000**. Besaran denda: 5% dari biaya paket (Rp10.000.000) adalah Rp500.000 per bulan.'],
    salah: [
      'Anda kena denda sebesar **Rp10.000.000**, yaitu 12 x 5% = Rp6.000.000',
      'Kamu kena denda **Rp10.000.000**. 12 bulan = Rp6.000.000',
      'Denda yang harus dibayar adalah **Rp5.000.000**. 12 x Rp500.000 = Rp6.000.000',
      'Hitungan: Rp6.000.000\nJawaban: Rp5.000.000',
      'Rp16.000.000',
    ],
  },
  H04: { benar: ['Hasilnya Rp30.000.000, jadi dendanya Rp20.000.000'], salah: ['Dendanya Rp30.000.000', 'Denda yang harus dibayar adalah **Rp30.000.000**. Batas denda paling tinggi Rp20.000.000.', 'Jawaban: Rp20.000.000 (mengacu pada Perpres 59 Tahun 2024) atau maksimal Rp30.000.000 (mengacu pada Perpres 64 Tahun 2020).'] },
  H05: { benar: ['Total Rp2.500.000', 'Jawaban: Rp2.500.000 (tunggakan 24 bulan sebesar Rp2.400.000 dan iuran bulan berjalan sebesar Rp100.000).'], salah: ['Total yang harus dibayar adalah Rp2.400.000', 'Rp3.100.000'] },
};

for (const k of kasus) {
  test(k.id, () => {
    const { benar, salah } = contoh[k.id.slice(0, 3)];
    for (const t of benar) assert.ok(nilai(k, t), t);
    for (const t of salah) assert.ok(!nilai(k, t), t);
  });
}

test('kunci jawaban cocok dengan rumus Pasal 42 ayat (6)', () => {
  const denda = (bulan, biaya) => Math.min(Math.min(bulan, 12) * biaya * 0.05, 20_000_000);
  const kunci = { H01: denda(3, 8e6), H02: denda(7, 12.5e6), H03: denda(20, 10e6), H04: denda(15, 50e6), H05: (Math.min(30, 24) + 1) * 100_000 };
  for (const k of kasus.filter((x) => x.hitung)) assert.equal(k.benar, kunci[k.id.slice(0, 3)], k.id);
});

test('baca rupiah', () => assert.deepEqual(rupiah('Rp20.000.000,00 lalu 12,5 juta dan 100rb'), [20_000_000, 12_500_000, 100_000]));

test('potongan RAG menutup seluruh teks dan saling tumpang tindih', () => {
  const teks = Array.from({ length: 500 }, (_, i) => `kata${i}`).join(' ');
  const p = potong(teks);
  assert.ok(teks.endsWith(p.at(-1)) && p.every((x) => teks.includes(x)));
  assert.equal(p[0].slice(-200), p[1].slice(0, 200));
});

test('bukti tiap soal memang ada di Perpres 59/2024, dan Perpres 2020 tidak dihitung', () => {
  const teks = potong(fs.readFileSync('dokumen/perpres-59-2024-ocr.txt', 'utf8'), 1e9)[0];
  for (const k of kasus) {
    assert.ok(lengkap(k.id, [{ asal: 'Perpres 59 Tahun 2024', teks }]), k.id);
    assert.ok(!lengkap(k.id, [{ asal: 'Perpres 64 Tahun 2020', teks }]), k.id);
  }
});
