import { describe, expect, it } from 'vitest';
import * as T from './pola';

const arah = ['besar', 'kecil'] as const;
describe('aturan pola', () => {
  it('lompatan, selisih janggal, dan suku kosong', () => {
    expect(T.lompatan([2, 5, 8, null, 14])).toEqual([3, 3, null, null]);
    expect(T.janggal([2, 5, 8, 13, null], 3)).toBe(2);
    expect(T.janggal([2, 5, 8, 11, 14], 3)).toBe(-1);
    expect(T.lengkap([2, 5, 8, 11, null], 3)).toBe(false);
    expect(T.lengkap(T.suku(90, -8, 6), -8)).toBe(true);
    expect(T.kalimatBeda(3, 5)).toBe('Lompatan lain +3, yang ini +5. Yuk amati bedanya!');
  });
  it('contoh PRD: 2, 5, 8 dan 12, 9, 6', () => {
    expect(T.suku(T.GAMBAR.besar[0].mulai, T.GAMBAR.besar[0].langkah, 5)).toEqual([2, 5, 8, 11, 14]);
    expect(T.suku(T.GAMBAR.kecil[0].mulai, T.GAMBAR.kecil[0].langkah, 5)).toEqual([12, 9, 6, 3, 0]);
  });
  it('semua pola siap pakai tetap di 0–100', () => {
    for (const a of arah) {
      for (const p of T.GAMBAR[a]) expect(T.suku(p.mulai, p.langkah, 5).every((v) => v >= 0 && v <= T.MAKS_RAK)).toBe(true);
      for (const p of T.BILANGAN[a]) { expect(T.panjangMaks(p)).toBe(8); expect(T.suku(p.mulai, p.langkah, 8).every((v) => v >= 0 && v <= 100)).toBe(true); expect(Math.sign(p.langkah)).toBe(a === 'besar' ? 1 : -1); }
    }
  });
});
describe('rak', () => {
  it('satu langkah pola = satu papan penuh', () => {
    for (const a of arah) for (const p of T.GAMBAR[a]) {
      const s = T.suku(p.mulai, p.langkah, 5);
      const t = T.tata(p.mulai, p.langkah, Math.max(...s));
      expect(t.baris).toBeLessThanOrEqual(6);
      expect(t.kol).toBe(Math.abs(p.langkah));
      // every number of things ends at the end of a board
      for (const v of s) if (v) expect(T.tempatKe(t, v - 1)[1]).toBe(v <= t.r ? v - 1 : t.kol - 1);
    }
  });
  it('setiap benda punya tempat sendiri, juga untuk 100 benda dan jumlah yang tidak sesuai aturan', () => {
    for (const [m, l, k] of [[2, 3, 30], [1, 1, 5], [20, -1, 20], [90, 2, 98], [7, 7, 28], [4, 6, 28]]) {
      const t = T.tata(m, l, k);
      const p = Array.from({ length: k }, (_, i) => T.tempatKe(t, i));
      expect(new Set(p.map(String)).size).toBe(k);
      expect(p.every(([b, c]) => b < t.baris && c < t.kol)).toBe(true);
      expect(t.kol).toBeLessThanOrEqual(10);
      if (k > 90) expect(t.baris).toBeLessThanOrEqual(14);
    }
  });
});
describe('ubin bilangan', () => {
  it('ubin lepas memuat semua jawaban dan pilihan lain yang berbeda', () => {
    for (const a of arah) for (const p of T.BILANGAN[a]) for (let n = 6; n <= 8; n++) {
      const u = T.ubinLepas(p, n);
      const s = T.suku(p.mulai, p.langkah, n);
      for (const i of [...T.kosongAwal(p), 6, 7]) if (i < n) expect(u).toContain(s[i]);
      expect(new Set(u).size).toBe(u.length);
      expect(u.length).toBe(6);
      expect(u.every((v) => v >= 0 && v <= 100)).toBe(true);
    }
  });
  it('papan 1–100', () => {
    expect(T.petak(1)).toEqual([0, 0]);
    expect(T.petak(100)).toEqual([9, 9]);
    expect(T.petak(47)).toEqual([6, 4]);
    expect(T.tulisPola(T.BILANGAN.besar[2])).toBe('12, …, 20, 24, …');
  });
});
describe('kotak misteri', () => {
  it('contoh PRD', () => {
    expect(T.tulisMisteri(T.SOAL[0], null)).toBe('10 + □ = 19');
    expect(T.tulisMisteri(T.SOAL[1], null)).toBe('19 − □ = 10');
    expect(T.tulisMisteri(T.SOAL[2], null)).toBe('□ + 25 = 60');
    expect(T.tulisMisteri(T.SOAL[2], 35)).toBe('35 + 25 = 60');
  });
  it('kebalikan: 10 + □ = 19 menjadi 19 − 10 = □, lalu kembali', () => {
    const k = T.kebalikan(T.SOAL[0]);
    expect(T.tulisMisteri(k, null)).toBe('19 − 10 = □');
    expect(T.kebalikan(k)).toEqual(T.SOAL[0]);
    expect(T.tulisMisteri(T.kebalikan(T.SOAL[2]), null)).toBe('60 − 25 = □');
  });
  it('soal baru selalu benar dan sampai batasnya', () => {
    let n = 7;
    const acak = () => ((n = (n * 16807) % 2147483647) / 2147483647);
    for (const maks of [20, 100] as const) for (let i = 0; i < 400; i++) {
      const m = T.soalBaru(maks, acak);
      const v = T.isiSlot(m);
      expect(v.a > 0 && v.b > 0 && v.c <= maks).toBe(true);
      for (const b of [0, 1, 2] as const) { const [p, o, q, h] = T.urutan(b); expect(o === '+' ? v[p] + v[q] : v[p] - v[q]).toBe(v[h]); }
    }
  });
});
describe('kreasi', () => {
  it('lima suku selalu di 0–100', () => {
    for (const a of arah) for (let v = 1; v <= 90; v++) {
      const m = T.jepitMulai(v, a);
      const l = T.langkahMaks(m, a) * (a === 'besar' ? 1 : -1);
      expect(T.suku(m, l, T.N_KREASI).every((q) => q >= 0 && q <= 100)).toBe(true);
    }
  });
  it('narator membaca tanda hitung', () => {
    expect(T.lafal('10 + □ = 19')).toBe('10 ditambah berapa sama dengan 19');
    expect(T.lafal('Lompatan lain −3, yang ini +5.')).toBe('Lompatan lain kurang 3, yang ini tambah 5.');
  });
});
