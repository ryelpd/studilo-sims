import { describe, expect, it } from 'vitest';
import * as D from './data';

const o = D.DATASET.olahraga;
const lb = (u: D.Urut, d = o) => D.urutan(d.kat, d.awal, u).map((i) => d.kat[i].label);
describe('data', () => {
  it('sorts by value and by name; shoe sizes as numbers', () => {
    expect(lb('naik')).toEqual(['Bersepeda', 'Basket', 'Renang', 'Bulu Tangkis', 'Sepak Bola']);
    expect(lb('turun')[0]).toBe('Sepak Bola');
    expect(lb('abjad')).toEqual(['Basket', 'Bersepeda', 'Bulu Tangkis', 'Renang', 'Sepak Bola']);
    expect(lb('abjad', D.DATASET.sepatu)).toEqual(['34', '35', '36', '37', '38']);
  });
  it('gives raw data that counts back to the table', () => {
    for (const d of Object.values(D.DATASET)) {
      const m = D.mentah(d.awal);
      expect(d.awal).toEqual(d.kat.map((_, i) => m.filter((x) => x === i).length));
      expect(m).not.toEqual([...m].sort());
      expect(d.kat).toHaveLength(d.awal.length);
      expect(new Set(d.kat.map((_, i) => D.warnaKat(d, i))).size).toBe(d.kat.length);
      expect(Math.max(...d.awal)).toBeLessThanOrEqual(D.MAKS);
    }
  });
  it('draws one stroke per datum and crosses every fifth', () => {
    for (const n of [0, 1, 4, 5, 7, 10, 15]) {
      const g = D.turus(n).garis;
      expect(g).toHaveLength(n);
      expect(g.filter(([a, b]) => a[0] !== b[0])).toHaveLength(Math.floor(n / 5));
    }
    const [, , , , silang, enam] = D.turus(6).garis;
    expect(silang[1][0]).toBeLessThan(enam[0][0]);
  });
  it('keeps one free unit above the largest value', () => {
    expect([[9], [10], [11], [12], [15]].map(D.skala)).toEqual([10, 12, 12, 15, 15]);
    expect([D.jepit(-2), D.jepit(16), D.jepit(4.6)]).toEqual([0, 15, 5]);
  });
  it('reads the data in sentences', () => {
    const k = D.kalimat(o, o.awal);
    expect(k.selisih(2, 1)).toBe('Sepak Bola lebih banyak 4 siswa daripada Renang.');
    expect(k.ekstrem('min')).toBe('Bersepeda paling sedikit, yaitu 4 siswa.');
    expect(k.total()).toBe('Jumlah semuanya 33 siswa.');
    expect(D.kalimat(o, [3, 9, 9, 1, 2]).ekstrem('maks')).toBe('Sepak Bola dan Renang paling banyak, yaitu 9 siswa.');
    expect(D.kalimat(o, [3, 9, 9, 1, 2]).selisih(1, 2)).toBe('Sepak Bola dan Renang sama, yaitu 9 siswa.');
    expect(D.kalimat(D.DATASET.panen, D.DATASET.panen.awal).selisih(4, 1)).toBe('Wortel lebih berat 8 kg daripada Cabai.');
  });
});
