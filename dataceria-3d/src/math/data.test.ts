import { describe, expect, it } from 'vitest';
import { KATS, MAKS, SURVEI, SURVEIS, TEMA, TEMAS, acakBanyak, baca, jumlah, kalimat, numberWord, sorotan, spokenOf, turus } from './data';
import stiker from '../data/layers/stiker.json';
import balon from '../data/layers/balon.json';

const buah = TEMA.buah;
describe('data', () => {
  it('reads the PRD example', () => {
    const b = baca([6, 3, 5, 3]);
    expect(b).toEqual({ most: [0], least: [1, 3], equal: [[1, 3]], total: 17 });
    expect(turus(6)).toEqual({ ikat: 1, sisa: 1 });
    expect(turus(5)).toEqual({ ikat: 1, sisa: 0 });
  });
  it('makes reading sentences', () => {
    const c = [6, 3, 5, 3];
    expect(kalimat('most', buah, c)).toBe('Buah yang paling banyak adalah apel, berjumlah 6.');
    expect(kalimat('least', buah, c)).toBe('Buah yang paling sedikit adalah pisang dan stroberi, masing-masing 3.');
    expect(kalimat('equal', buah, c)).toBe('Pisang dan stroberi sama banyak, masing-masing 3.');
    expect(kalimat('total', buah, c)).toBe('Jumlah semuanya ada 17.');
    expect(kalimat('equal', buah, [1, 2, 3, 4])).toBe('Tidak ada yang sama banyak.');
    expect(kalimat('most', buah, [2, 2, 2, 2])).toBe('Semuanya sama banyak, masing-masing 2.');
    expect(kalimat('most', buah, [0, 0, 0, 0])).toBe('Belum ada datanya.');
  });
  it('points the lens at the right kinds', () => {
    expect(sorotan('least', [6, 3, 5, 3])).toEqual([1, 3]);
    expect(sorotan('total', [1, 2])).toEqual([0, 1]);
    expect(sorotan('most', [0, 0])).toEqual([]);
  });
  it('keeps collections small enough for Fase A', () => {
    for (let i = 0; i < 300; i++) {
      const c = acakBanyak();
      expect(jumlah(c)).toBeGreaterThanOrEqual(8);
      expect(jumlah(c)).toBeLessThanOrEqual(20);
      expect(Math.max(...c)).toBeLessThanOrEqual(MAKS);
    }
    for (const t of TEMAS) {
      expect(TEMA[t].cats).toHaveLength(4);
      expect(jumlah(TEMA[t].awal)).toBeLessThanOrEqual(20);
    }
    for (const s of SURVEIS) expect(SURVEI[s].cats.length).toBeLessThanOrEqual(4);
  });
  it('says numbers up to 40', () => {
    expect([10, 11, 17, 20, 21, 40].map(numberWord)).toEqual(['sepuluh', 'sebelas', 'tujuh belas', 'dua puluh', 'dua puluh satu', 'empat puluh']);
    expect(spokenOf('ada 17.')).toBe('ada tujuh belas.');
  });
  it('has a picture for every kind', () => {
    for (const k of KATS) expect(k in stiker.items || k in balon.items).toBe(true);
  });
});
