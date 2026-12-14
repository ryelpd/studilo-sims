import { describe, expect, it } from 'vitest';
import {
  AIR,
  AIR_LEVELS,
  DAY_Y,
  SMOKING_LEVELS,
  computePaparan,
  formatTime,
  sliderToYears,
  yearsToSlider,
} from './paparan';

describe('computePaparan — kalibrasi contoh PRD', () => {
  const r = computePaparan({ smoking: 'berat', air: 'tinggi', years: 5 });
  it('Polusi Tinggi memakai AQI 165', () => expect(AIR.tinggi.aqi).toBe(165));
  it('silia ≈ 25 %', () => expect(Math.abs(r.cilia_activity_pct - 25)).toBeLessThanOrEqual(1));
  it('tar ≈ 68 %', () => expect(Math.abs(r.tar_deposition_pct - 68)).toBeLessThanOrEqual(1));
  it('COHb ≈ 12 %', () => expect(Math.abs(r.co_hemoglobin_binding_pct - 12)).toBeLessThanOrEqual(1));
  it('KV turun ≈ 22 %', () => expect(Math.abs(r.vital_capacity_drop_pct - 22)).toBeLessThanOrEqual(1));
});

describe('computePaparan — paru sehat', () => {
  for (const years of [DAY_Y, 1, 5, 10]) {
    it(`Bebas Asap + Udara Bersih tetap sehat (tahun ${years.toFixed(3)})`, () => {
      const r = computePaparan({ smoking: 'bebas', air: 'bersih', years });
      expect(r.cilia_activity_pct).toBeGreaterThan(99);
      expect(r.tar_deposition_pct).toBeLessThan(1);
      expect(r.co_hemoglobin_binding_pct).toBeLessThanOrEqual(1);
      expect(r.vital_capacity_drop_pct).toBeLessThan(0.5);
      expect(r.o2_delivery_pct).toBeGreaterThan(99);
      expect(r.mucus_pct).toBeLessThan(1);
    });
  }
});

describe('computePaparan — monoton', () => {
  const times = [DAY_Y, 0.1, 0.5, 1, 2, 5, 7.5, 10];
  it('makin lama terpapar → makin parah', () => {
    for (const smoking of SMOKING_LEVELS)
      for (const air of AIR_LEVELS) {
        let prev = computePaparan({ smoking, air, years: 0 });
        for (const years of times) {
          const r = computePaparan({ smoking, air, years });
          expect(r.cilia_activity_pct).toBeLessThanOrEqual(prev.cilia_activity_pct + 1e-9);
          expect(r.tar_deposition_pct).toBeGreaterThanOrEqual(prev.tar_deposition_pct - 1e-9);
          expect(r.co_hemoglobin_binding_pct).toBeGreaterThanOrEqual(prev.co_hemoglobin_binding_pct - 1e-9);
          expect(r.vital_capacity_drop_pct).toBeGreaterThanOrEqual(prev.vital_capacity_drop_pct - 1e-9);
          expect(r.risks.kanker).toBeGreaterThanOrEqual(prev.risks.kanker - 1e-9);
          prev = r;
        }
      }
  });
  it('paparan lebih berat → efek lebih besar', () => {
    for (const years of times) {
      for (const air of AIR_LEVELS) {
        let prev = computePaparan({ smoking: 'bebas', air, years });
        for (const smoking of SMOKING_LEVELS.slice(1)) {
          const r = computePaparan({ smoking, air, years });
          expect(r.cilia_activity_pct).toBeLessThanOrEqual(prev.cilia_activity_pct);
          expect(r.tar_deposition_pct).toBeGreaterThanOrEqual(prev.tar_deposition_pct);
          expect(r.co_hemoglobin_binding_pct).toBeGreaterThan(prev.co_hemoglobin_binding_pct);
          expect(r.vital_capacity_drop_pct).toBeGreaterThanOrEqual(prev.vital_capacity_drop_pct);
          prev = r;
        }
      }
      for (const smoking of SMOKING_LEVELS) {
        let prev = computePaparan({ smoking, air: 'bersih', years });
        for (const air of AIR_LEVELS.slice(1)) {
          const r = computePaparan({ smoking, air, years });
          expect(r.cilia_activity_pct).toBeLessThanOrEqual(prev.cilia_activity_pct);
          expect(r.tar_deposition_pct).toBeGreaterThanOrEqual(prev.tar_deposition_pct);
          expect(r.vital_capacity_drop_pct).toBeGreaterThanOrEqual(prev.vital_capacity_drop_pct);
          prev = r;
        }
      }
    }
  });
});

describe('computePaparan — simulasi pemulihan', () => {
  const base = { smoking: 'berat', air: 'tinggi' } as const;
  const atStop = computePaparan({ ...base, years: 5 });
  it('COHb kembali normal dalam ± 1 hari', () => {
    const r = computePaparan({ ...base, years: 5 + 1 / 365, stopYear: 5 });
    expect(r.co_hemoglobin_binding_pct).toBeLessThan(1);
    expect(r.exposed).toBe(false);
  });
  it('silia tumbuh kembali dalam beberapa bulan', () => {
    const r = computePaparan({ ...base, years: 5.75, stopYear: 5 });
    expect(r.cilia_activity_pct).toBeGreaterThan(90);
  });
  it('KV sebagian besar tidak pulih (emfisema permanen)', () => {
    const r = computePaparan({ ...base, years: 10, stopYear: 5 });
    expect(r.vital_capacity_drop_pct).toBeLessThan(atStop.vital_capacity_drop_pct);
    expect(r.vital_capacity_drop_pct).toBeGreaterThan(atStop.vital_capacity_drop_pct * 0.6);
    expect(r.risks.emfisema).toBeCloseTo(atStop.risks.emfisema, 6);
  });
  it('risiko kanker turun perlahan, tetap di bawah yang terus merokok', () => {
    const quit = computePaparan({ ...base, years: 10, stopYear: 5 });
    const cont = computePaparan({ ...base, years: 10 });
    expect(quit.risks.kanker).toBeLessThan(atStop.risks.kanker);
    expect(quit.risks.kanker).toBeGreaterThan(atStop.risks.kanker * 0.5);
    expect(quit.risks.kanker).toBeLessThan(cont.risks.kanker);
    expect(quit.risks.bronkitis).toBeLessThan(atStop.risks.bronkitis * 0.2);
  });
  it('berhenti lebih awal → kapasitas vital lebih baik', () => {
    const early = computePaparan({ ...base, years: 10, stopYear: 2 });
    const late = computePaparan({ ...base, years: 10, stopYear: 7 });
    expect(early.vital_capacity_ml).toBeGreaterThan(late.vital_capacity_ml);
  });
});

describe('timeline', () => {
  it('tick berjarak sama', () => {
    expect(sliderToYears(0)).toBeCloseTo(DAY_Y, 9);
    expect(sliderToYears(1 / 3)).toBeCloseTo(1, 9);
    expect(sliderToYears(2 / 3)).toBeCloseTo(5, 9);
    expect(sliderToYears(1)).toBeCloseTo(10, 9);
  });
  it('inversi slider ↔ tahun', () => {
    for (const u of [0, 0.1, 0.2, 0.33, 0.5, 0.7, 0.9, 1]) expect(yearsToSlider(sliderToYears(u))).toBeCloseTo(u, 9);
  });
  it('label waktu', () => {
    expect(formatTime(DAY_Y)).toBe('Hari 1');
    expect(formatTime(0.5)).toBe('Bulan 6');
    expect(formatTime(5)).toBe('Tahun 5');
    expect(formatTime(3.44)).toBe('Tahun 3,4');
  });
});
