import { describe, expect, it } from 'vitest';
import { BANDING, BENDA, SATUANS, TARGET, acak, hasil, kalimat, periksa, sambut, tempel, ukur, urut } from './ukur';
import benda from '../data/layers/benda.json';
import satuan from '../data/layers/satuan.json';

describe('banding & urut', () => {
  it('compares by length, in both directions', () => {
    expect(kalimat('sendok', 'krayon', 'mendatar')).toBe('Sendok lebih panjang daripada Krayon.');
    expect(kalimat('krayon', 'sendok', 'tegak')).toBe('Krayon lebih rendah daripada Sendok.');
    expect(kalimat('pita_merah', 'pita_biru', 'mendatar')).toBe('Pita Merah sama panjang dengan Pita Biru.');
  });
  it('deals objects of different lengths that are not in order yet', () => {
    for (const k of [3, 4, 5])
      for (let i = 0; i < 200; i++) {
        const xs = acak(k);
        expect(new Set(xs.map((x) => BENDA[x].len)).size).toBe(k);
        expect(urut(xs, 'naik') || urut(xs, 'turun')).toBe(false);
      }
  });
});

describe('ukur', () => {
  it('matches the PRD examples', () => {
    expect(hasil('buku_tulis', 'klip')).toBe('Panjang Buku Tulis sama dengan 6 Klip Kertas.');
    expect(ukur('penggaris', 'klip').full).toBe(8);
    expect(ukur('penggaris', 'stik').full).toBe(4);
  });
  it('says "between" when units do not fit exactly', () => {
    expect(ukur('penggaris', 'jengkal')).toEqual({ full: 2, exact: false, need: 3 });
    expect(hasil('sendok', 'stik')).toBe('Panjang Sendok lebih dari 2, kurang dari 3 Stik Es Krim.');
  });
  it('smaller units never need fewer', () => {
    for (const b of TARGET) {
      const n = SATUANS.map((s) => ukur(b, s).need);
      expect([...n].sort((p, q) => q - p)).toEqual(n);
    }
  });
  it('finds gaps and overlaps', () => {
    expect(periksa([0, 1, 2], 1)).toEqual([]);
    expect(periksa([0, 1.5], 1)).toEqual([{ kind: 'celah', from: 1, to: 1.5 }]);
    expect(periksa([0.4, 1], 1).map((p) => p.kind)).toEqual(['celah', 'tumpang']);
    expect(tempel(1.1, [0], 1)).toBe(1);
    expect(tempel(1.4, [0], 1)).toBe(1.4);
  });
  it('greets every guess kindly', () => {
    expect(sambut(5, 'buku_tulis', 'klip')).toBe('Wah, sangat dekat!');
    expect(sambut(6, 'buku_tulis', 'klip')).toBe('Wah, pas sekali!');
  });
});

it('every object and unit has a picture; the two ribbons are the same picture size', () => {
  for (const b of [...BANDING, ...TARGET]) expect(benda.items).toHaveProperty(b);
  for (const s of SATUANS) expect(satuan.items).toHaveProperty(s);
  expect(benda.items.pita_biru.w).toBe(benda.items.pita_merah.w);
});
