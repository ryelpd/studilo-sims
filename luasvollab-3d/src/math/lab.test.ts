import { describe, expect, it } from 'vitest';
import * as A from './luas';
import * as V from './volume';

describe('luas', () => {
  it('covers a surface with whole units', () => {
    const n = (p: A.PermukaanId, u: A.UbinId) => A.banyakUbin(A.PERMUKAAN[p].k, A.PERMUKAAN[p].b, u);
    expect([n('buku', 'origami'), n('buku', 'kartu')]).toEqual([12, 6]);
    for (const p of Object.keys(A.PERMUKAAN) as A.PermukaanId[]) {
      // PRD: 2 triangles = 1 square
      expect(n(p, 'segitiga')).toBe(2 * n(p, 'origami'));
    }
    // slots tile the surface without gap or overlap, and the point test finds them
    for (const p of Object.values({ ...A.PERMUKAAN, ...A.BESAR }))
      for (const u of ['origami', 'segitiga', ...('nama' in p && p.b % 2 === 0 ? (['kartu'] as const) : [])] as A.UbinId[]) {
        const s = A.slot(p.k, p.b, u);
        expect(s.reduce((a, q) => a + (q.w * q.h) / (q.t === undefined ? 1 : 2), 0)).toBe(p.k * p.b);
        s.forEach((q, i) => {
          const d = q.t === undefined ? 0 : q.t ? 0.2 : -0.2;
          expect(A.slotDi(p.k, p.b, u, q.x + d, q.y + d)).toBe(i);
        });
      }
    expect(A.slotDi(3, 4, 'origami', 3.2, 1)).toBe(-1);
  });
  it('separates perimeter from area', () => {
    const { persegi, panjang, L } = A.CONTOH;
    expect([persegi.sel.length, A.keliling(persegi.sel), A.namaBangun(persegi.sel)]).toEqual([16, 16, 'Persegi']);
    expect([panjang.sel.length, A.keliling(panjang.sel), A.namaBangun(panjang.sel)]).toEqual([24, 22, 'Persegi Panjang']);
    expect([L.sel.length, A.keliling(L.sel), A.namaBangun(L.sel)]).toEqual([20, 24, 'Huruf L']);
    expect(A.namaBangun([...A.persegi(0, 0, 2, 2), ...A.persegi(5, 5, 2, 2)])).toBe('Bangun Gabungan');
    expect(A.namaBangun([...A.persegi(1, 0, 1, 3), ...A.persegi(0, 1, 3, 1)])).toBe('Bangun Gabungan');
  });
  it('estimates irregular shapes close to their real area, as whole numbers', () => {
    for (const a of Object.values(A.ALAM)) {
      const h = A.hitungPetak(a);
      expect(h.setengah % 2).toBe(0);
      expect(Math.abs(h.luas - a.luas)).toBeLessThan(0.6);
      expect(A.petakAlam(a)).toHaveLength(h.penuh + h.setengah);
      for (const [x, y] of a.cells) expect(x >= 0 && y >= 0 && x < A.KOLOM && y < A.BARIS).toBe(true);
    }
  });
  it('compares an estimate kindly', () => {
    expect(A.banding(14, 16, 'petak')).toBe('Perkiraanmu 14, hasil ukur 16 petak. Selisihnya 2.');
    expect(A.banding(16, 16, 'petak')).toBe('Perkiraanmu tepat: 16 petak.');
    expect(A.tulis(1000)).toBe('1.000');
    expect(A.tulis(4.5)).toBe('4½');
  });
});

describe('volume', () => {
  it('needs whole numbers of every measure', () => {
    const t = V.TARGETS.map((x) => V.TAKARS.map((k) => V.perluTakar(x, k)));
    expect(t).toEqual([[36, 12, 6], [48, 16, 8], [24, 8, 4]]);
    for (const w of [...Object.values(V.TARGET), ...Object.values(V.TAKAR), ...Object.values(V.SUMBER)]) {
      expect(V.volumeSampai(w.p, w.isiY)).toBeCloseTo(w.cap, 6);
      expect(V.tinggiAir(w, w.cap)).toBeCloseTo(w.isiY, 4);
      expect(w.isiY).toBeLessThan(w.H);
    }
  });
  it('keeps 500 mL the same in every glass while the height changes', () => {
    for (const b of Object.values(V.BENTUK)) {
      expect(b.cap / V.CM ** 3).toBeCloseTo(500, 6);
      expect(V.tinggiAir(b, b.cap) / V.CM).toBeCloseTo(b.cm, 3);
    }
  });
  it('fills 1 L with 4 × 250 mL or 2 × 500 mL', () => {
    expect(V.SUMBER.susu.cap * 4).toBeCloseTo(V.UKUR.cap, 6);
    expect(V.SUMBER.minum.cap * 2).toBeCloseTo(V.UKUR.cap, 6);
    expect(V.SUMBER.sirup.cap).toBeCloseTo(V.UKUR.cap, 6);
    expect(V.UKUR.isiY).toBeLessThan(V.UKUR.H);
  });
  it('stacks cubes layer by layer', () => {
    const k = V.KOTAK.kado;
    expect(V.isiKotak(k)).toBe(24);
    expect(V.lapis(k, 15)).toEqual({ penuh: 1, sisa: 3 });
    expect(V.tempatKubus(k, 12)).toEqual({ x: 0, z: 0, y: 1 });
    expect(new Set(Array.from({ length: 24 }, (_, i) => JSON.stringify(V.tempatKubus(k, i)))).size).toBe(24);
  });
  it('turns further as a vessel empties, with the surface at the lip', () => {
    for (const w of [V.TAKAR.gelas, V.TAKAR.sendok, V.SUMBER.minum, V.BENTUK.tinggi, V.BENTUK.lebar]) {
      expect(Math.abs(V.mukaAir(w, w.cap, 0) - w.isiY)).toBeLessThan(0.06);
      let last = 0;
      for (const f of [1, 0.75, 0.5, 0.25, 0.05]) {
        const a = V.sudutTuang(w, f);
        expect(a).toBeGreaterThan(last);
        last = a;
        expect(Math.abs(V.mukaAir(w, f * w.cap, a) - (w.H * Math.cos(a) - w.R * Math.sin(a)))).toBeLessThan(0.12);
      }
    }
  });
});
