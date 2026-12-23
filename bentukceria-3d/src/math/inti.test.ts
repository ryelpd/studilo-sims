import { describe, expect, it } from 'vitest';
import * as B from './bentuk';

describe('benda sekitar', () => {
  it('ada empat benda untuk tiap bentuk dan garisnya punya sisi yang benar', () => {
    for (const j of B.SEMUA_JENIS) expect(B.SEMUA_BENDA.filter((b) => B.BENDA[b].j === j)).toHaveLength(4);
    for (const b of B.SEMUA_BENDA) { const { j, garis } = B.BENDA[b]; if (j === 'lingkaran') expect(typeof garis).toBe('number'); else expect(garis).toHaveLength(B.JENIS[j].sisi); }
  });
  it('narator menghitung sisi dan membandingkan', () => {
    expect(B.ucapLensa('buku').join(' ')).toBe('Buku tulis berbentuk segi empat. Mari hitung sisinya: satu, dua, tiga, empat!');
    expect(B.ucapLensa('jam').join(' ')).toContain('melengkung halus');
    const k = B.kata(B.ucapLensa('buku')[1]);
    expect([k.indexOf('satu,'), k.length - 1].map((i) => B.sisiDihitung('segiempat', 1, i))).toEqual([1, 4]);
    expect(B.banding('jam', 'roda')).toContain('sama');
    expect(B.banding('jam', 'pizza')).toContain('berbeda');
  });
});
describe('pilah', () => {
  it('dua belas keping berbeda; setiap keranjang mendapat empat keping, apa pun aturannya', () => {
    expect(new Set(B.PILAHAN.map((p) => p.bentuk + p.warna + p.ukuran)).size).toBe(12);
    for (const a of B.SEMUA_ATURAN) for (const k of B.ATURAN[a].keranjang) expect(B.PILAHAN.filter((p) => p[a] === k), `${a} ${k}`).toHaveLength(4);
    expect([...B.ACAK_MEJA].sort((a, b) => a - b)).toEqual(B.PILAHAN.map((_, i) => i));
  });
  it('ukurannya jelas berbeda untuk semua bentuk', () => {
    const l = (u: B.UkuranId) => B.PILAHAN.filter((p) => p.ukuran === u).map((p) => { const { w, h } = B.ukuranKeping(p); return Math.max(w, h); });
    expect(Math.max(...l('kecil'))).toBeLessThan(Math.min(...l('sedang')) * 0.85);
    expect(Math.max(...l('sedang'))).toBeLessThan(Math.min(...l('besar')) * 0.85);
  });
});
describe('susun', () => {
  it('rumah = 1 segitiga + 2 segi empat', () => expect(B.sebutHitung(B.jenisPola('rumah'))).toBe('satu segitiga dan dua segi empat'));
  it('keping yang tidak bertumpuk saling menempel tanpa menutupi', () => {
    const lv = (p: B.PolaId) => B.tingkat(B.POLA[p].isi.map(B.titik));
    expect(lv('rumah')).toEqual([0, 0, 1]);
    expect(lv('perahu')).toEqual([0, 0, 0, 0]);
    expect(lv('cemara')).toEqual([0, 0, 0, 0]);
    expect(lv('ikan')).toEqual([0, 0, 1, 1]);
    expect(lv('roket')).toEqual([0, 0, 0, 0, 0, 1]);
  });
  it('semua pola muat di papan; sayap roket kiri dan kanan boleh ditukar', () => {
    for (const p of B.SEMUA_POLA) for (const [x, y] of B.POLA[p].isi.flatMap(B.titik)) { expect(Math.abs(x)).toBeLessThan(3.6); expect(Math.abs(y)).toBeLessThan(3.45); }
    expect(B.cap(B.POLA.roket.isi[2])).toBe(B.cap(B.POLA.roket.isi[3]));
  });
});
describe('kreasi bebas', () => {
  const a: B.Keping = { b: 'persegi', w: 2, h: 2, x: 0, y: 0, r: 0, warna: 'biru' };
  it('magnet menempelkan pojok ke pojok, dan tidak menarik yang jauh', () => {
    const t = B.tempel({ ...a, x: 2.15, y: 0.1 }, [a]);
    expect(t.x).toBeCloseTo(2);
    expect(t.y).toBeCloseTo(0);
    expect(B.tempel({ ...a, x: 3.5 }, [a]).x).toBe(3.5);
  });
  it('keping tidak keluar dari papan, juga saat diputar', () => {
    for (const r of [0, 45, 90]) for (const [x, y] of B.titik(B.muatkan({ ...a, r, x: 9, y: -9 }))) { expect(x).toBeLessThanOrEqual(B.PAPAN_BEBAS.x + 1e-9); expect(y).toBeGreaterThanOrEqual(-B.PAPAN_BEBAS.y - 1e-9); }
  });
});
describe('urai', () => {
  it('potongan bersama-sama sama luas dengan bangun utuhnya', () => {
    for (const b of B.SEMUA_BAHAN.filter(B.tunggal)) B.BAHAN[b].cara.forEach((_, i) => { const h = B.potongan(b, [i]); expect(h.reduce((s, q) => s + B.luas(q.p), 0)).toBeCloseTo(B.luas(B.BAHAN[b].utuh[0].p)); expect(B.menutupi(h[0].p, h[1].p)).toBe(false); });
  });
  it('kalimat hasil', () => {
    expect(B.kalimatUrai('persegi', [0])).toBe('Satu segi empat berhasil diurai menjadi dua segitiga!');
    expect(B.kalimatUrai('truk', [0, 1, 2])).toBe('Gambar Truk berhasil diurai menjadi dua segi empat dan dua lingkaran!');
  });
  it('setelah semua dilepas, bagian gambar tidak lagi bertumpuk', () => {
    for (const b of ['rumah', 'truk'] as const) { const h = B.potongan(b, B.BAHAN[b].cara.map((_, i) => i)).map((q) => q.p.map(([x, y]): B.Pt => [x + q.geser[0], y + q.geser[1]])); expect(B.tingkat(h), b).toEqual(h.map(() => 0)); }
  });
  it('gunting berjalan dari ujung ke ujung', () => {
    expect(B.diJalur([[0, 0], [2, 0], [2, 2]], 0.75)).toEqual({ p: [2, 1], a: Math.PI / 2 });
  });
});
