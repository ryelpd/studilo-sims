import { describe, expect, it } from 'vitest';
import * as L from './langit';

describe('langit', () => {
  it('membagi hari menjadi empat waktu', () => {
    expect([6, 12, 17, 20, 2, 24].map(L.waktuDari)).toEqual(['pagi', 'siang', 'sore', 'malam', 'malam', 'malam']);
    for (const w of L.SEMUA_WAKTU) expect(L.waktuDari(L.WAKTU[w].jam)).toBe(w);
  });
  it('rel waktu bolak-balik dan tidak pernah melompat', () => {
    for (let u = 0; u < 1; u += 0.01) expect(L.keRel(L.dariRel(u))).toBeCloseTo(u, 6);
    for (let j = 5; j < 28.9; j += 0.1) expect(L.keRel(j + 0.1) - L.keRel(j)).toBeGreaterThan(0);
  });
  it('matahari siang, bulan dan bintang malam', () => {
    expect(L.tampak(12)).toEqual(['matahari', 'awan']);
    expect(L.tampak(21)).toEqual(['bulan', 'bintang']);
    expect(L.tampak(2)).toEqual(['bulan', 'bintang']);
    // something is always there to look at
    for (let j = 0; j < 24; j += 0.1) expect(L.tampak(j).length).toBeGreaterThan(0);
  });
  it('matahari paling tinggi di siang hari, dan jari kembali ke jam yang sama', () => {
    expect(Math.abs(L.sudutMatahari(12) - Math.PI / 2)).toBeLessThan(0.05);
    expect(L.jamMatahari(L.sudutMatahari(9))).toBeCloseTo(9);
    expect(L.jamBulan(L.sudutBulan(2))).toBeCloseTo(2);
    expect(L.jamBulan(L.sudutBulan(20))).toBeCloseTo(20);
  });
  it('gelap dan senja berjalan halus', () => {
    expect(L.gelap(12)).toBe(0);
    expect(L.gelap(0)).toBe(1);
    for (let j = 0; j < 24; j += 0.05) {
      expect(Math.abs(L.gelap(j + 0.05) - L.gelap(j))).toBeLessThan(0.08);
      expect(Math.abs(L.senja(j + 0.05) - L.senja(j))).toBeLessThan(0.1);
    }
  });
});
describe('banding', () => {
  it('setiap pengamatan berada di sisi yang benar dan tepat di satu lensa', () => {
    const semua = L.SEMUA_LENSA.flatMap((l) => [...L.LENSA[l].siang, ...L.LENSA[l].malam]);
    expect([...semua].sort()).toEqual(Object.keys(L.AMAT).sort());
    for (const l of L.SEMUA_LENSA) {
      expect(L.LENSA[l].siang.every((a) => L.AMAT[a].sisi === 'siang')).toBe(true);
      expect(L.LENSA[l].malam.every((a) => L.AMAT[a].sisi === 'malam')).toBe(true);
    }
    expect(L.lensaSelesai('udara', ['hangat'])).toBe(false);
    expect(L.lensaSelesai('udara', ['hangat', 'sejuk'])).toBe(true);
  });
});
describe('kegiatan', () => {
  it('dua belas kegiatan, setiap waktu punya cukup pilihan', () => {
    expect(L.SEMUA_KEGIATAN).toHaveLength(12);
    for (const w of L.SEMUA_WAKTU) expect(L.pilihanWaktu(w).length).toBeGreaterThanOrEqual(3);
    // at most four fit in one window
    const biasa = L.SEMUA_KEGIATAN.map((k) => L.waktuKegiatan(k)[0]);
    for (const w of L.SEMUA_WAKTU) expect(biasa.filter((x) => x === w).length).toBeLessThanOrEqual(4);
  });
  it('kalimat menyebut waktunya, saran menyebut waktu yang cocok', () => {
    for (const k of L.SEMUA_KEGIATAN) for (const w of L.waktuKegiatan(k)) expect(L.KEGIATAN[k].kalimat[w]).toContain(`Pada ${w} hari`);
    expect(L.saran('tidur', 'siang')).toContain('malam hari');
    expect(L.saran('mandi', 'malam')).toContain('pagi atau sore hari');
  });
});
