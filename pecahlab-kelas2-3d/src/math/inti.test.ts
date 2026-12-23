import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import * as P from './pecahan';
import { iris, prisma } from './iris';

/** Volume enclosed by a mesh; only right when the surface is closed and faces outwards. */
const volume = (g: THREE.BufferGeometry) => {
  const p = g.attributes.position;
  let v = 0;
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]);
    v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return v;
};
const utuh = (b: P.BendaId) => P.potong(b, [])[0].luas;

describe('satu benda utuh', () => {
  it('semua arah potong menghasilkan 2 atau 4 bagian sama besar', () => {
    for (const b of P.SEMUA_BENDA)
      for (const a of P.SEMUA_ARAH) {
        const dua = P.potong(b, P.garisPotong(b, a, 2));
        expect(dua, `${b} ${a}`).toHaveLength(2);
        expect(P.samaBesar(dua)).toBe(true);
        expect(dua[0].luas).toBeCloseTo(utuh(b) / 2, 6);
        for (const c of P.caraEmpat(b, a)) {
          const empat = P.potong(b, P.garisPotong(b, a, 4, c));
          expect(empat, `${b} ${a} ${c}`).toHaveLength(4);
          expect(P.samaBesar(empat), `${b} ${a} ${c}`).toBe(true);
          // every quarter was cut from one of the halves
          for (const q of empat) expect(dua.some((d) => q.id.startsWith(d.id))).toBe(true);
        }
      }
  });
  it('kue bundar tidak dipotong sejajar, cokelat miring tidak dijadikan empat', () => {
    expect(P.caraEmpat('tart', 'tegak')).toEqual(['silang']);
    expect(P.caraEmpat('cokelat', 'miring')).toEqual([]);
  });
  it('pisau bebas: hanya tepat di tengah yang sama besar', () => {
    for (const b of P.SEMUA_BENDA)
      for (let x = -3; x <= 3; x += 0.01) {
        const c = P.jepit(b, x);
        const p = P.potong(b, [{ a: 0, d: c }]);
        expect(p).toHaveLength(2);
        expect(P.samaBesar(p)).toBe(c === 0);
        if (c) expect(Math.abs(p[0].luas - p[1].luas) / utuh(b), `${b} ${c}`).toBeGreaterThan(0.05);
      }
  });
});
describe('memotong bentuk 3D', () => {
  it('potongan tertutup rapat dan isinya tepat setengah atau seperempat', () => {
    for (const b of P.SEMUA_BENDA) {
      const g = prisma(P.BENDA[b].kaki, [[0.06, 0], [0, 0.08], [0, 0.7], [0.1, 0.8]], '#ffffff');
      const v = volume(g);
      expect(v).toBeGreaterThan(5);
      for (const a of P.SEMUA_ARAH) {
        for (const p of P.potong(b, P.garisPotong(b, a, 2))) expect(volume(iris([{ g, isi: '#fff' }], p.sisi)) / v, `${b} ${a}`).toBeCloseTo(1 / 2, 3);
        for (const c of P.caraEmpat(b, a)) for (const p of P.potong(b, P.garisPotong(b, a, 4, c))) expect(Math.abs(volume(iris([{ g, isi: '#fff' }], p.sisi)) / v - 1 / 4), `${b} ${a} ${c}`).toBeLessThan(0.002); // the soft top edge takes a hair more from outer slices
      }
      const p = P.potong(b, [{ a: 0, d: 0.65 }]);
      expect(p.reduce((s, q) => s + volume(iris([{ g, isi: '#fff' }], q.sisi)), 0) / v).toBeCloseTo(1, 3);
    }
  });
});
describe('kumpulan benda', () => {
  it('membagi bergiliran adil bila habis dibagi', () => {
    for (const n of P.JUMLAH)
      for (const p of [2, 4] as P.Bagi[]) {
        let isi: number[][] = Array.from({ length: p }, () => []);
        for (let i = 0; i < n; i++) isi = P.pindah(isi, i, P.giliran(isi));
        expect(P.adil(isi, n), `${n}/${p}`).toBe(n % p === 0);
        expect(Math.max(...isi.map((q) => q.length))).toBeLessThanOrEqual(P.muatPiring(p));
      }
    expect(P.adil([[], []], 4)).toBe(false);
    expect(P.kalimatBagi(8, 4, 'donat')).toBe('Seperempat dari 8 donat adalah 2 donat.');
  });
  it('benda di piring tidak bertumpuk', () => {
    for (let n = 1; n <= 12; n++) {
      const s = P.susun(n);
      expect(s).toHaveLength(n);
      s.forEach((a, i) => s.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `${n}`).toBeGreaterThan(1.05)));
    }
  });
});
