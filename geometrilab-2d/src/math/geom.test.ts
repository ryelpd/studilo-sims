import { describe, expect, it } from 'vitest';
import * as G from './geom';
import * as B from './bangun';
import * as S from './susun';

const p = (id: B.BangunId) => B.bangun(id).p;
describe('ciri bangun', () => {
  it('names every gallery shape, in any rotation', () => {
    for (const id of B.UJI)
      for (const r of [0, 15, 45, 100]) {
        const q = G.putar(p(id), r);
        const n = G.nama(q);
        if (id === 'lancip' || id === 'tumpul') expect(G.namaSegitiga(G.ciri(q)).sudut).toBe(id === 'lancip' ? 'Lancip' : 'Tumpul');
        else expect(n).toBe(B.bangun(id).nama);
      }
  });
  it('counts parallel pairs, right angles and symmetry axes', () => {
    const c = (id: B.BangunId) => {
      const x = G.ciri(G.putar(p(id), 37));
      return [x.pasang, x.jenis.filter((j) => j === 'siku').length, x.simetri.length];
    };
    expect(c('persegi')).toEqual([2, 4, 4]);
    expect(c('panjang')).toEqual([2, 4, 2]);
    expect(c('jajar')).toEqual([2, 0, 0]);
    expect(c('ketupat')).toEqual([2, 0, 2]);
    expect(c('trapesium')).toEqual([1, 0, 1]);
    expect(c('layang')).toEqual([0, 0, 1]);
    expect(c('samaSisi')).toEqual([0, 0, 3]);
    expect(c('samaKaki')).toEqual([0, 0, 1]);
    expect(c('siku')).toEqual([0, 1, 0]);
    expect(c('enam')).toEqual([3, 0, 6]);
    expect(c('lima')).toEqual([0, 0, 5]);
    expect(c('delapan')).toEqual([4, 0, 8]);
    for (const id of B.UJI) expect(G.ciri(p(id)).sudut.reduce((a, b) => a + b)).toBeCloseTo((p(id).length - 2) * 180, 6);
  });
  it('refuses crossed or flat outlines on the geoboard', () => {
    expect(G.sah([[0, 0], [2, 2], [2, 0], [0, 2]])).toBe(false);
    expect(G.sah([[0, 0], [2, 0], [4, 0]])).toBe(false);
    expect(G.sah([[0, 0], [4, 0], [2, 0], [2, 3]])).toBe(false);
    expect(G.sah([[0, 0], [2, 0], [2, 2], [0, 2]])).toBe(true);
  });
});
describe('komposisi', () => {
  it('offers at least three different ways for every target', () => {
    for (const [id, t] of Object.entries(S.TARGET)) {
      expect(t.sel.length * t.luasSel).toBeCloseTo(G.luas(t.p), 6);
      const n = S.solusi(t, [], 8);
      for (const c of n) expect(S.penuh(t, c)).toBe(true);
      expect(n.length, id).toBeGreaterThanOrEqual(id === 'tSemua' ? 1 : 3);
    }
  });
  it('finds the ways named in the PRD', () => {
    const k = S.solusi(S.TARGET.segienam).map(S.kunciCara);
    for (const w of ['trap,trap', 'ketupat,ketupat,ketupat', 'tiga,tiga,tiga,tiga,tiga,tiga', 'tiga,tiga,tiga,trap']) expect(k).toContain(w);
  });
  it('snaps only where the piece fits', () => {
    const t = S.TARGET.persegi;
    const l = S.tempel(t, { id: 'persegi', x: -0.4, y: 0.62, rot: 0 }, new Set(), 0.6)!;
    expect([l.x, l.y].map((v) => Math.round(v * 1000) / 1000)).toEqual([-0.5, 0.5]);
    expect(S.tempel(t, { id: 'persegi', x: -0.4, y: 0.62, rot: 0 }, S.isiDari(t, [l]), 0.6)).toBeNull();
    expect(S.tempel(t, { id: 'persegi', x: 0, y: 0, rot: 45 }, new Set(), 0.6)).toBeNull();
  });
});
describe('dekomposisi', () => {
  const urai = (id: B.UraiId, cuts: Array<[G.Pt, G.Pt]>) => {
    const q = B.URAI[id].p;
    const r = cuts.reduce((s, [a, b]) => G.belah(s, a, b), [q]);
    expect(r.reduce((s, x) => s + G.luas(x), 0)).toBeCloseTo(G.luas(q), 6);
    return G.uraian(r.map((x) => G.nama(x)).sort());
  };
  it('names the pieces of the PRD examples', () => {
    expect(urai('jajar', [[[3, 4], [3, 0]], [[6, 0], [6, 4]]])).toBe('1 Persegi Panjang + 2 Segitiga Siku-siku');
    expect(urai('panjang', [[[0, 0], [8, 4]]])).toBe('2 Segitiga Siku-siku');
    expect(urai('panjang', [[[4, 0], [4, 4]]])).toBe('2 Persegi');
    expect(urai('panjang', [[[0, 4], [4, 0]]])).toBe('1 Segitiga Siku-siku + 1 Trapesium');
    expect(urai('panjang', [[[0, 0], [8, 4]], [[0, 4], [8, 0]]])).toBe('4 Segitiga Sama Kaki');
    expect(urai('L', [[[3, 3], [3, 0]]])).toBe('1 Persegi + 1 Persegi Panjang');
    expect(urai('enam', [B.URAI.enam.bantu[0]])).toBe('2 Trapesium');
    expect(urai('enam', B.URAI.enam.bantu.slice(0, 3))).toBe('6 Segitiga Sama Sisi');
    expect(urai('rumah', [B.URAI.rumah.bantu[0]])).toBe('1 Persegi Panjang + 1 Segitiga Sama Kaki');
  });
  it('only suggests cuts between pins that stay inside', () => {
    for (const u of Object.values(B.URAI)) {
      const pin = B.pinPotong(u.p);
      for (const [a, b] of u.bantu) {
        expect(G.bisaPotong(u.p, a, b), u.nama).toBe(true);
        for (const q of [a, b]) expect(pin.some((o) => G.jarak(o, q) < 1e-6), `${u.nama} ${q}`).toBe(true);
      }
      expect(G.bisaPotong(u.p, u.p[0], u.p[1])).toBe(false);
    }
    expect(G.bisaPotong(B.URAI.L.p, [6, 3], [3, 6])).toBe(false);
  });
});
