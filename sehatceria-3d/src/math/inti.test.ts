import { describe, expect, it } from 'vitest';
import * as S from './sehat';

describe('bersih diri', () => {
  it('langkah cuci tangan berurutan dan kuman habis setelah digosok', () => {
    const s: S.LangkahId[] = [];
    const n: number[] = [];
    for (let l = S.langkahBerikut(s); l; l = S.langkahBerikut(s)) { s.push(l); n.push(S.kumanSisa(s)); }
    expect(s).toEqual(['air', 'sabun', 'telapak', 'punggung', 'sela', 'bilas', 'handuk']);
    expect(n).toEqual([12, 12, 8, 4, 0, 0, 0]);
  });
  it('setiap gigi punya satu sisi dan keempat sisi terpakai', () => {
    const semua = (['atas', 'bawah'] as const).flatMap((r) => [1, 2, 3, 4, 5].map((n) => S.sisiGigi(r, n)));
    expect(new Set(semua).size).toBe(4);
    expect(S.gigiBersih({ depan: 1, atas: 1, bawah: 1, belakang: 0.9 })).toBe(false);
  });
});
describe('isi piringku', () => {
  it('empat bagian piring menutup satu lingkaran', () => {
    const g = S.SEMUA_GOLONGAN.map((k) => S.GOLONGAN[k]).sort((a, b) => a.dari - b.dari);
    expect(g[0].dari).toBe(0);
    g.forEach((x, i) => expect(x.sampai).toBe(g[i + 1]?.dari ?? 360));
    for (let a = 1; a < 360; a += 7) {
      const r = (a * Math.PI) / 180;
      const z = S.GOLONGAN[S.zonaDi(Math.sin(r), -Math.cos(r))];
      expect(a >= z.dari && a < z.sampai).toBe(true);
    }
  });
  it('seimbang butuh keempat golongan dan air putih; jajan tidak dihitung', () => {
    expect(S.seimbang(['nasi', 'ikan', 'bayam', 'apel'], 1)).toBe(true);
    expect(S.seimbang(['nasi', 'ikan', 'bayam', 'apel'], 0)).toBe(false);
    expect(S.seimbang(['nasi', 'ikan', 'bayam', 'donat'], 1)).toBe(false);
    for (const g of S.SEMUA_GOLONGAN) expect(S.isiZona(S.SEMUA_MAKANAN, g).length).toBeGreaterThanOrEqual(3);
  });
});
describe('gerak, tidur, lingkungan', () => {
  it('bar kebugaran penuh hanya kalau ketiga gerakan dicoba', () => {
    expect(S.bugar({ senam: 5, sepeda: 0, tali: 0 })).toBeCloseTo(1 / 3);
    expect(S.bugar({ senam: 1, sepeda: 1, tali: 1 })).toBe(1);
  });
  it('lama tidur dan keadaan pagi', () => {
    expect(S.JAM_TIDUR.map(S.lamaTidur)).toEqual([10, 9, 8, 7, 6]);
    expect(S.JAM_TIDUR.map(S.keadaan)).toEqual(['segar', 'segar', 'agak', 'mengantuk', 'mengantuk']);
    expect([S.jamDua(20), S.jamDua(5)]).toEqual(['jam 8 malam', 'jam 5 pagi']);
  });
  it('setiap tong mendapat sampah', () => {
    for (const t of S.SEMUA_TONG) expect(S.SEMUA_SAMPAH.filter((s) => S.SAMPAH[s].tong === t).length).toBeGreaterThanOrEqual(2);
  });
});
describe('disiplinku', () => {
  it('jadwal dibaca dari pagi sampai malam', () => {
    const j: S.Jadwal = { tidur: 'malam', mandi: 'sore', sarapan: 'pagi', gigimalam: 'malam', minum: 'siang' };
    expect(S.urutan(j).map((x) => x.k)).toEqual(['sarapan', 'minum', 'mandi', 'gigimalam', 'tidur']);
  });
  it('waktu biasa selalu cocok, setiap waktu punya kebiasaan, kalimat cukup pendek', () => {
    for (const k of S.SEMUA_KEBIASAAN) expect(S.cocok(k, S.KEBIASAAN[k].waktu[0])).toBe(true);
    for (const w of S.SEMUA_WAKTU) expect(S.SEMUA_KEBIASAAN.some((k) => S.cocok(k, w))).toBe(true);
    const kal = [...Object.values(S.LANGKAH), ...Object.values(S.SISI), ...Object.values(S.MAKANAN), ...Object.values(S.GERAK), ...Object.values(S.KEADAAN)].map((x) => x.kalimat);
    for (const t of kal) expect(t.length).toBeLessThanOrEqual(64);
  });
});
