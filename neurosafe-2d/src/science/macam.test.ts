import { describe, expect, it } from 'vitest';
import { SUBSTANCES } from './substances';
import {
  EXAMPLES,
  EXAMPLE_BY_ID,
  addRow,
  exampleHasEffect,
  examplesOf,
  gaugeAngle,
  gaugeTarget,
  gaugeValue,
  peaks,
  sortFeedback,
  sortProgress,
  tableCsvRow,
  TABLE_HEADER,
  waveform,
  wrapText,
} from './macam';

describe('examples catalog', () => {
  it('every substance has at least one real-world example and every example a valid substance', () => {
    for (const s of SUBSTANCES) expect(examplesOf(s.id).length, s.id).toBeGreaterThan(0);
    for (const e of EXAMPLES) expect(SUBSTANCES.some((s) => s.id === e.substance), e.id).toBe(true);
  });
  it('kafein shows coffee, tea, chocolate and an energy drink; inhalansia glue, thinner, petrol, spray paint', () => {
    expect(examplesOf('kafein').map((e) => e.id)).toEqual(['kopi', 'teh', 'cokelat', 'energi']);
    expect(examplesOf('inhalansia').map((e) => e.id)).toEqual(['lem', 'tiner', 'bensin', 'catsemprot']);
  });
  it('ids are unique', () => {
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(EXAMPLES.length);
  });
});

describe('sortFeedback', () => {
  it('accepts the textbook group with an explanation', () => {
    const f = sortFeedback('kopi', 'lainnya');
    expect(f.accepted).toBe(true);
    expect(f.tone).toBe('tepat');
    expect(f.why).toMatch(/Zat Psiko-Aktif Lainnya/);
  });
  it('explains everyday products are not narkotika', () => {
    const f = sortFeedback('lem', 'narkotika');
    expect(f.accepted).toBe(false);
    expect(f.target).toBe('lainnya');
    expect(f.note).toMatch(/tidak diatur/);
  });
  it('gives a legal nuance for psikotropika Gol. I/II put into narkotika', () => {
    const f = sortFeedback('ekstasi', 'narkotika');
    expect(f.accepted).toBe(false);
    expect(f.tone).toBe('catatan');
    expect(f.note).toMatch(/UU No\. 35 Tahun 2009/);
    // Golongan IV stays psikotropika: no nuance
    expect(sortFeedback('diazepam', 'narkotika').tone).toBe('belum');
  });
  it('explains illegal items are not everyday products', () => {
    const f = sortFeedback('kokain', 'lainnya');
    expect(f.target).toBe('narkotika');
    expect(f.note).toMatch(/bukan produk sehari-hari/);
  });
  it('adds the medical note for medical objects', () => {
    expect(sortFeedback('morfin', 'narkotika').note).toMatch(/pengawasan ketat dokter/);
    expect(sortFeedback('heroin', 'narkotika').note).toBeUndefined();
  });
  it('every example has a non-empty explanation for every bin', () => {
    for (const e of EXAMPLES)
      for (const b of ['narkotika', 'psikotropika', 'lainnya'] as const) {
        const f = sortFeedback(e.id, b);
        expect(f.why.length).toBeGreaterThan(20);
        if (!f.accepted) expect(f.note!.length).toBeGreaterThan(20);
      }
  });
  it('counts progress (not a score)', () => {
    const p = sortProgress({ kopi: 'lainnya', ganja: 'narkotika', lsd: 'narkotika' });
    expect(p.done).toBe(2);
    expect(p.total).toBe(EXAMPLES.length);
    expect(p.perBin.narkotika).toEqual(['ganja', 'lsd']);
  });
});

describe('effect filter', () => {
  it('matches main and additional effects', () => {
    expect(exampleHasEffect('lem', 'halusinogen')).toBe(true);
    expect(exampleHasEffect('kopi', 'depresan')).toBe(false);
    expect(exampleHasEffect('kopi', null)).toBe(true);
    expect(EXAMPLE_BY_ID.sabu.substance).toBe('metamfetamin');
  });
});

describe('gauge', () => {
  it('depresan left, normal middle, stimulan right', () => {
    expect(gaugeTarget('depresan')).toBeLessThan(gaugeTarget(null));
    expect(gaugeTarget('stimulan')).toBeGreaterThan(gaugeTarget(null));
    expect(gaugeAngle(gaugeTarget('depresan'))).toBeLessThan(-40);
    expect(gaugeAngle(gaugeTarget('stimulan'))).toBeGreaterThan(40);
    expect(gaugeAngle(0.5)).toBe(0);
    expect(gaugeAngle(2)).toBe(85);
  });
  it('halusinogen wobbles widely, others stay near their target', () => {
    const ts = Array.from({ length: 400 }, (_, i) => i * 0.05);
    const range = (e: Parameters<typeof gaugeValue>[0]) => {
      const v = ts.map((t) => gaugeValue(e, t));
      return Math.max(...v) - Math.min(...v);
    };
    expect(range('halusinogen')).toBeGreaterThan(0.4);
    expect(range('stimulan')).toBeLessThan(0.1);
    expect(range('depresan')).toBeLessThan(0.1);
    for (const t of ts) {
      const v = gaugeValue('halusinogen', t);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});

describe('waveform', () => {
  const amp = (ys: number[]) => Math.max(...ys) - Math.min(...ys);
  it('stimulan is fast and spiky, depresan slow and flat', () => {
    const st = waveform('stimulan', 10, 800, 4);
    const de = waveform('depresan', 10, 800, 4);
    const no = waveform(null, 10, 800, 4);
    expect(peaks(st, 0.5).length).toBeGreaterThanOrEqual(16);
    expect(peaks(no, 0.3).length).toBeGreaterThanOrEqual(3);
    expect(peaks(no, 0.3).length).toBeLessThan(peaks(st, 0.5).length);
    expect(amp(de)).toBeLessThan(0.5);
    expect(amp(st)).toBeGreaterThan(1);
    expect(peaks(de, 0.1).length).toBeLessThanOrEqual(2);
  });
  it('halusinogen is irregular (peak spacing varies) while stimulan is regular', () => {
    const cv = (ys: number[], thr: number) => {
      const p = peaks(ys, thr);
      const gaps = p.slice(1).map((v, i) => v - p[i]);
      const m = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      const sd = Math.sqrt(gaps.reduce((a, b) => a + (b - m) ** 2, 0) / gaps.length);
      return sd / m;
    };
    expect(cv(waveform('stimulan', 20, 1200, 6), 0.5)).toBeLessThan(0.1);
    expect(cv(waveform('halusinogen', 20, 1200, 6), 0.1)).toBeGreaterThan(0.25);
  });
  it('stays within [-1, 1]', () => {
    for (const e of ['stimulan', 'depresan', 'halusinogen', null] as const) for (const y of waveform(e, 33, 400, 8)) expect(Math.abs(y)).toBeLessThanOrEqual(1);
  });
});

describe('comparison table', () => {
  it('adds a substance once and exports full rows', () => {
    let rows = addRow([], 'kafein');
    rows = addRow(rows, 'kafein');
    rows = addRow(rows, 'diazepam');
    expect(rows.map((r) => r.id)).toEqual(['kafein', 'diazepam']);
    const csv = tableCsvRow({ id: 'diazepam', note: 'obat resep' });
    expect(csv).toHaveLength(TABLE_HEADER.length);
    expect(csv[1]).toBe('Psikotropika');
    expect(csv[7]).toMatch(/pengawasan ketat dokter/);
    expect(csv[8]).toBe('obat resep');
    expect(tableCsvRow({ id: 'kafein', note: '' })[4]).toMatch(/Kopi/);
  });
});

describe('wrapText', () => {
  it('wraps by characters and ellipsises', () => {
    expect(wrapText('satu dua tiga empat lima', 9)).toEqual(['satu dua', 'tiga', 'empat', 'lima']);
    const l = wrapText('satu dua tiga empat lima', 9, 2);
    expect(l).toHaveLength(2);
    expect(l[1].endsWith('…')).toBe(true);
  });
});
