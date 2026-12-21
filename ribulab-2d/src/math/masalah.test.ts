import { describe, expect, it } from 'vitest';
import {
  argMax,
  argMin,
  autoWindow,
  changedPlaces,
  comboText,
  digitsWithPlace,
  emptyTray,
  fillTemplate,
  markNumbers,
  filledCount,
  greedyTray,
  neighbourSigns,
  orderOf,
  parseStory,
  rolloverAt,
  storyPlain,
  storySpeech,
  ticketWindow,
  trayPieces,
  trayTotal,
} from './masalah';

describe('toy money', () => {
  it('adds coins and coupons', () => {
    const t = { ...emptyTray(), k500: 1, k200: 1, p10: 5 };
    expect(trayTotal(t)).toBe(750);
    expect(trayPieces(t)).toBe(7);
    expect(comboText(t)).toBe('koin 500 + koin 200 + 5 kupon 10');
    expect(comboText(emptyTray())).toBe('');
  });
  it('finds the fewest pieces', () => {
    expect(trayTotal(greedyTray(645))).toBe(645);
    expect(greedyTray(645)).toEqual({ k500: 1, k200: 0, k100: 1, p10: 4, p1: 5 });
    expect(greedyTray(400)).toEqual({ k500: 0, k200: 2, k100: 0, p10: 0, p1: 0 });
    expect(greedyTray(400, false)).toEqual({ k500: 0, k200: 0, k100: 4, p10: 0, p1: 0 });
    expect(trayTotal(greedyTray(5000))).toBe(1000);
  });
});

describe('story text', () => {
  const src = 'Rak [[Buku Cerita]] berisi {245} buku, Rp{1000}.';
  it('parses numbers and labels', () => {
    expect(parseStory(src)).toEqual([
      { t: 'text', s: 'Rak ' },
      { t: 'em', s: 'Buku Cerita' },
      { t: 'text', s: ' berisi ' },
      { t: 'num', n: 245 },
      { t: 'text', s: ' buku, Rp' },
      { t: 'num', n: 1000 },
      { t: 'text', s: '.' },
    ]);
  });
  it('renders plain text and speech', () => {
    expect(storyPlain(src)).toBe('Rak Buku Cerita berisi 245 buku, Rp1.000.');
    expect(storySpeech(src)).toBe('Rak Buku Cerita berisi dua ratus empat puluh lima buku, seribu rupiah.');
    expect(storySpeech('harga Rp{750}')).toBe('harga tujuh ratus lima puluh rupiah');
  });
  it('marks the numbers a child types', () => {
    expect(markNumbers('Kelas 3A punya 426 botol, 3B punya 1.000.')).toBe('Kelas 3A punya {426} botol, 3B punya {1000}.');
    expect(markNumbers('ada {12} dan 7')).toBe('ada {12} dan {7}');
  });
  it('tags digits with their place', () => {
    expect(digitsWithPlace(305).map((d) => d.place)).toEqual(['ratusan', 'puluhan', 'satuan']);
    expect(digitsWithPlace(45).map((d) => d.d + d.place)).toEqual(['4puluhan', '5satuan']);
    expect(digitsWithPlace(1000)[0].place).toBe('ribuan');
  });
});

describe('comparison helpers', () => {
  it('gives neighbour signs and order', () => {
    expect(neighbourSigns([245, 310, 290, 185])).toEqual(['<', '>', '>']);
    expect(orderOf([185, 245, 290, 310])).toBe('naik');
    expect(orderOf([310, 290, 245, 185])).toBe('turun');
    expect(orderOf([245, 310, 290])).toBeNull();
    expect(orderOf([5, 5])).toBeNull();
    expect(argMax([245, 310, 290])).toBe(1);
    expect(argMin([245, 310, 185])).toBe(2);
  });
});

describe('queue numbers', () => {
  it('detects roll-overs', () => {
    expect(rolloverAt(388)).toBeNull();
    expect(rolloverAt(390)).toBe('puluhan');
    expect(rolloverAt(400)).toBe('ratusan');
    expect(rolloverAt(1000)).toBe('ribuan');
    expect(changedPlaces(399, 400)).toEqual(['ratusan', 'puluhan', 'satuan']);
  });
  it('windows the ticket strip', () => {
    expect(ticketWindow(387, 402, 390)).toHaveLength(16);
    expect(ticketWindow(387, 402, 390)[0]).toBe(387);
    const w = ticketWindow(100, 200, 150, 10);
    expect(w[0]).toBe(145);
    expect(ticketWindow(100, 200, 199, 10).at(-1)).toBe(200);
  });
});

describe('number line window', () => {
  it('zooms to fit the values', () => {
    expect(autoWindow([245, 310, 290, 185])).toEqual({ step: 100, from: 100, to: 400 });
    expect(autoWindow([0, 1000])).toEqual({ step: 100, from: 0, to: 1000 });
    expect(autoWindow([950, 1000])).toEqual({ step: 100, from: 700, to: 1000 });
    expect(autoWindow([645, 690])).toEqual({ step: 10, from: 600, to: 700 });
    expect(autoWindow([730])).toEqual({ step: 10, from: 700, to: 800 });
    const w = autoWindow([396, 402]);
    expect(w.step).toBe(1);
    expect(w.from <= 396 && w.to >= 402).toBe(true);
  });
});

describe('sentence form', () => {
  const segs = ['Paling banyak ', { k: 'a' }, ' karena ratusannya ', { k: 'b' }, '.'];
  it('fills blanks', () => {
    expect(fillTemplate(segs, { a: 'Sains' })).toBe('Paling banyak Sains karena ratusannya ___.');
    expect(filledCount(segs, { a: 'Sains', b: ' ' })).toEqual({ filled: 1, total: 2 });
  });
});
