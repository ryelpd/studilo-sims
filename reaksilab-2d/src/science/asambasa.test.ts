import { describe, expect, it } from 'vitest';
import { SAMPLES, SAMPLE_BY_ID, SOIL_BY_ID, dilutedPh, dilutionSeries, ecologyStatus, impacts, indicators, ionCounts, kategori, litmusVerdict, meterReading, nutrients, record, sci, stockC, universalReading, weakIon, worms } from './asambasa';

describe('samples', () => {
  it('has the 10 PRD samples with their pH', () => {
    expect(SAMPLES.map((s) => s.ph)).toEqual([1, 2.3, 3, 4.5, 7, 8, 8.5, 10, 11, 13.5]);
  });
  it('stock concentrations reproduce the stated pH', () => {
    for (const s of SAMPLES) expect(dilutedPh(s, 1)).toBeCloseTo(s.ph, 6);
    expect(stockC(SAMPLE_BY_ID.aki)).toBeCloseTo(0.1, 6);
  });
  it('categories', () => {
    expect(kategori(1)).toBe('Asam');
    expect(kategori(7)).toBe('Netral');
    expect(kategori(13.5)).toBe('Basa');
  });
});

describe('dilution', () => {
  it('strong acid / base: 10× water moves pH exactly 1 unit toward 7', () => {
    expect(dilutedPh(SAMPLE_BY_ID.aki, 10)).toBeCloseTo(2, 6);
    expect(dilutedPh(SAMPLE_BY_ID.aki, 100)).toBeCloseTo(3, 6);
    expect(dilutedPh(SAMPLE_BY_ID.naoh, 10)).toBeCloseTo(12.5, 6);
    expect(dilutedPh(SAMPLE_BY_ID.hujan, 10)).toBeCloseTo(5.5, 3);
  });
  it('never crosses 7, however much water', () => {
    for (const s of SAMPLES) {
      for (const f of [1e3, 1e6, 1e9, 1e12]) {
        const p = dilutedPh(s, f);
        if (s.ph < 7) expect(p).toBeLessThanOrEqual(7 + 1e-9);
        if (s.ph > 7) expect(p).toBeGreaterThanOrEqual(7 - 1e-9);
      }
    }
    expect(dilutedPh(SAMPLE_BY_ID.aki, 1e9)).toBeCloseTo(7, 2);
  });
  it('weak acid / base moves less than 1 unit (≈ 0,5)', () => {
    const d = dilutedPh(SAMPLE_BY_ID.cuka, 10) - 3;
    expect(d).toBeGreaterThan(0.4);
    expect(d).toBeLessThan(0.7);
    const b = SAMPLE_BY_ID.sabun.ph - dilutedPh(SAMPLE_BY_ID.sabun, 10);
    expect(b).toBeGreaterThan(0.4);
    expect(b).toBeLessThan(1);
  });
  it('pure water stays 7', () => {
    expect(dilutedPh(SAMPLE_BY_ID.aquades, 100)).toBe(7);
  });
  it('series: factor 10ⁿ and [H+]·[OH-] = Kw', () => {
    const s = dilutionSeries(SAMPLE_BY_ID.aki, 3);
    expect(s.map((r) => r.factor)).toEqual([1, 10, 100, 1000]);
    for (const r of s) expect(r.h * r.oh).toBeCloseTo(1e-14, 20);
  });
  it('weakIon solves the charge balance', () => {
    const h = weakIon(0.1, 1.8e-5);
    expect(-Math.log10(h)).toBeCloseTo(2.875, 2);
  });
});

describe('ion lens', () => {
  it('equal H+ and OH- at pH 7', () => {
    const c = ionCounts(7, 160);
    expect(c.h).toBe(80);
    expect(c.oh).toBe(80);
  });
  it('ratio follows 10^(14 − 2pH)', () => {
    const c = ionCounts(6.5, 165);
    expect(c.h / c.oh).toBeCloseTo(10, 0);
    expect(ionCounts(3).oh).toBe(0);
    expect(ionCounts(3).traceOh).toBe(true);
    expect(ionCounts(12).h).toBe(0);
  });
  it('sci formatting', () => {
    expect(sci(1e-3)).toBe('10⁻³');
    expect(sci(3.16e-5)).toBe('3,2 × 10⁻⁵');
  });
});

describe('indicators', () => {
  it('litmus verdicts', () => {
    expect(litmusVerdict(2)).toMatch(/^Asam/);
    expect(litmusVerdict(7)).toMatch(/^Netral/);
    expect(litmusVerdict(12)).toMatch(/^Basa/);
  });
  it('universal + meter readings', () => {
    expect(universalReading(2.3)).toBe(2);
    expect(universalReading(8.5)).toBe(9);
    expect(meterReading(13.54)).toBe(13.5);
  });
  it('turmeric only changes in base', () => {
    expect(indicators(3).kunyit.name).toBe('kuning');
    expect(indicators(11).kunyit.name).not.toBe('kuning');
  });
});

describe('soil & river', () => {
  it('nutrients peak near neutral', () => {
    expect(nutrients(6.8).total).toBeGreaterThan(nutrients(4.5).total);
    expect(nutrients(6.8).total).toBeGreaterThan(nutrients(10.5).total);
  });
  it('worms suffer in acid soil', () => {
    expect(worms(6.8)).toBeGreaterThan(0.8);
    expect(worms(4.5)).toBeLessThan(0.3);
  });
  it('river life collapses at pH 10,5', () => {
    const v = impacts(SOIL_BY_ID.sungai_basa).find((i) => i.id === 'ikan')!.value;
    expect(v).toBeLessThan(0.1);
  });
  it('PRD record for tanah gambut masam', () => {
    const r = record('tanah_gambut_masam', 4.5, ecologyStatus(SOIL_BY_ID.tanah_masam));
    expect(r.h_ion_molarity).toBeCloseTo(3.16e-5, 7);
    expect(r.ghs_pictogram).toBe('none');
    expect(r.indicators.blue_litmus).toBe('ungu kemerahan');
    expect(r.soil_ecology_status).toBe('Ketersediaan hara rendah; aktivitas cacing & mikroba terhambat');
  });
});
