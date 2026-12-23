import { describe, expect, it } from 'vitest';
import * as I from './iklim';

describe('iklim', () => {
  it('zones cover every latitude without gaps', () => {
    I.ZONA_ID.slice(1).forEach((z, i) => expect(I.ZONA[z].lintang[0]).toBe(I.ZONA[I.ZONA_ID[i]].lintang[1]));
    expect(['tropis', 'subtropis', 'sedang', 'kutub']).toEqual([-6, 30, -52, 80].map(I.zonaDi));
    expect(I.ZONA.tropis.musim).toHaveLength(2);
    expect(I.ZONA.sedang.musim).toHaveLength(4);
  });
  it('warming only makes things worse, step by step', () => {
    for (let t = 0; t < 3; t += 0.1) {
      expect(I.es(t + 0.1)).toBeLessThan(I.es(t));
      expect(I.pucat(t + 0.1)).toBeGreaterThanOrEqual(I.pucat(t));
    }
    expect([I.es(0), I.laut(0), I.pucat(0), I.parah(0)]).toEqual([1, 0, 0, 0]);
    expect(I.es(3)).toBeCloseTo(0.2);
    expect(I.kataDampak(0, 'hujan').desa).toBe(I.kataDampak(0, 'kemarau').desa);
    expect(I.kataDampak(3, 'hujan').desa).not.toBe(I.kataDampak(3, 'kemarau').desa);
  });
  it('jars end at the temperatures of the PRD and start equal', () => {
    expect(I.suhuAkhir(I.TOPLES_A)).toBe(29);
    expect(I.suhuAkhir(I.MODE_B.gas.t)).toBe(37.5);
    expect(I.suhuPada(0, 37.5)).toBe(25);
    expect(I.suhuPada(I.LAMA, 37.5)).toBeCloseTo(37.5, 6);
    for (let m = 1; m <= 20; m++) expect(I.suhuPada(m, 37.5)).toBeGreaterThan(I.suhuPada(m, 29));
  });
  it('every test card belongs to the tray its result shows, three each', () => {
    for (const id of I.UJI_ID) {
      const { dari, ke, laci } = I.UJI[id];
      expect(I.suhuAkhir(ke) > I.suhuAkhir(dari) ? 'naik' : 'tahan').toBe(laci);
    }
    expect(I.UJI_ID.filter((i) => I.UJI[i].laci === 'naik')).toHaveLength(3);
  });
  it('air gets into balance with enough trees', () => {
    expect(I.keadaan({ pohon: 2, mobil: 0, api: false })).toBe('Seimbang');
    expect(I.keadaan({ pohon: 0, mobil: 3, api: true })).toBe('Kelebihan CO₂');
    expect(I.lebih({ pohon: 8, mobil: 3, api: true })).toBeLessThan(I.lebih({ pohon: 3, mobil: 3, api: true }));
  });
  it('town index stays on its scale and falls with every clean choice', () => {
    const semua = (p: I.Pilih) => Object.fromEntries(I.SUMBER_ID.map((i) => [i, p])) as I.Kota;
    expect(I.indeks(semua('cemar'))).toBeLessThanOrEqual(100);
    expect(I.indeks(semua('bersih'))).toBeGreaterThan(0);
    for (const id of I.SUMBER_ID) expect(I.indeks({ ...semua('cemar'), [id]: 'bersih' })).toBeLessThan(I.indeks(semua('cemar')));
    expect(I.kataIndeks(I.indeks(semua('cemar')))).toBe('Sangat tinggi');
  });
});
