import { describe, expect, it } from 'vitest';
import {
  PROFILES,
  TESTS,
  breathFill,
  breathRate,
  fmtId,
  fmtMl,
  interpretSpiro,
  naturalVariation,
  peaksBetween,
  perMinute,
  profileById,
  sampleTest,
  spirometryTrial,
  testCurve,
  testDuration,
  testResult,
  totalCapacity,
  vitalCapacity,
  type FreqInput,
} from './spiro';

const rest: FreqInput = { activity: 'istirahat', age: 'remaja', sex: 'laki-laki', tempC: 36.5, posture: 'duduk' };

describe('format id-ID', () => {
  it('uses dot thousands and comma decimals', () => {
    expect(fmtId(1500)).toBe('1.500');
    expect(fmtId(36.5, 1)).toBe('36,5');
    expect(fmtId(4500)).toBe('4.500');
    expect(fmtId(1234567)).toBe('1.234.567');
    expect(fmtMl(3500)).toBe('3.500 mL');
  });
});

describe('breath rate model (2A)', () => {
  it('uses the age base at rest, sitting, normal temperature', () => {
    expect(breathRate(rest).bpm).toBe(18);
    expect(breathRate({ ...rest, age: 'anak' }).bpm).toBe(24);
    expect(breathRate({ ...rest, age: 'dewasa' }).bpm).toBe(15);
  });

  it('activity raises the rate: istirahat < bergerak < olahraga', () => {
    const a = breathRate(rest).bpm;
    const b = breathRate({ ...rest, activity: 'bergerak' }).bpm;
    const c = breathRate({ ...rest, activity: 'olahraga' }).bpm;
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    expect(c).toBeGreaterThanOrEqual(35);
    expect(c).toBeLessThanOrEqual(42);
  });

  it('fever adds about 3–4 breaths/min per °C above 37 °C', () => {
    const normal = breathRate({ ...rest, tempC: 36.5 }).raw;
    const fever = breathRate({ ...rest, tempC: 39 }).raw;
    expect(fever - normal).toBeCloseTo(7, 5);
    expect(breathRate({ ...rest, tempC: 37 }).raw).toBe(normal);
  });

  it('posture: berbaring < duduk < berdiri; sex has a small effect', () => {
    const lie = breathRate({ ...rest, posture: 'berbaring' }).bpm;
    const sit = breathRate(rest).bpm;
    const stand = breathRate({ ...rest, posture: 'berdiri' }).bpm;
    expect(lie).toBeLessThan(sit);
    expect(sit).toBeLessThan(stand);
    const f = breathRate({ ...rest, sex: 'perempuan' }).bpm;
    expect(f - sit).toBeGreaterThan(0);
    expect(f - sit).toBeLessThanOrEqual(2);
  });

  it('explains every factor and sums to the raw rate', () => {
    const r = breathRate({ activity: 'olahraga', age: 'anak', sex: 'perempuan', tempC: 39, posture: 'berdiri' }, 7);
    const sum = r.factors.reduce((s, f) => s + f.delta, 0);
    expect(sum).toBeCloseTo(r.raw, 6);
    expect(r.factors.map((f) => f.key)).toEqual(['usia', 'aktivitas', 'suhu', 'kelamin', 'posisi', 'variasi']);
  });

  it('natural variation is deterministic and small', () => {
    for (let s = 0; s < 50; s++) {
      const v = naturalVariation(s);
      expect(v).toBe(naturalVariation(s));
      expect(Math.abs(v)).toBeLessThanOrEqual(1);
      expect(Math.abs(breathRate(rest, s).bpm - 18)).toBeLessThanOrEqual(1);
    }
  });
});

describe('breath cycle & counting', () => {
  it('fill goes 0 → 1 → 0 over one cycle', () => {
    expect(breathFill(0)).toBeCloseTo(0);
    expect(breathFill(0.4)).toBeCloseTo(1);
    expect(breathFill(0.999)).toBeLessThan(0.01);
  });

  it('counts one peak per breath: 60 s at 18/min from phase 0 gives 18', () => {
    const bpm = 18;
    expect(peaksBetween(0, (bpm / 60) * 60)).toBe(18);
    // any starting phase gives 17–19
    for (const p0 of [0.1, 0.39, 0.41, 0.8]) {
      const n = peaksBetween(p0, p0 + bpm);
      expect(n).toBe(18);
    }
    expect(perMinute(9, 30)).toBe(18);
    expect(perMinute(5, 0)).toBe(0);
  });
});

describe('spirometer volumes (2B)', () => {
  it('reproduces the PRD JSON spirometry_trial for the 14-year-old', () => {
    const p = profileById('remaja');
    expect(spirometryTrial(p)).toEqual({
      subject_profile: { age_years: 14, activity_state: 'istirahat', respiratory_rate_bpm: 16 },
      volumes_ml: {
        tidal_volume: 500,
        inspiratory_reserve: 1500,
        expiratory_reserve: 1500,
        residual_volume: 1000,
        vital_capacity: 3500,
        total_lung_capacity: 4500,
      },
      interpretation: 'Kapasitas vital berada dalam rentang normal untuk remaja usia 14 tahun.',
    });
  });

  it('KV = VT + VCI + VCE and KTP = KV + VR', () => {
    for (const p of PROFILES) {
      expect(vitalCapacity(p.vol)).toBe(p.vol.vt + p.vol.vci + p.vol.vce);
      expect(totalCapacity(p.vol)).toBe(vitalCapacity(p.vol) + p.vol.vr);
      expect(totalCapacity(p.vol)).toBeLessThanOrEqual(6000);
    }
  });

  it('the bottle reads VT, VCI and VCE; VR cannot be blown out', () => {
    for (const p of PROFILES) {
      expect(testResult('vt', p.vol)).toBe(p.vol.vt);
      expect(testResult('vci', p.vol)).toBe(p.vol.vci);
      expect(testResult('vce', p.vol)).toBe(p.vol.vce);
      expect(Math.round(sampleTest('vr', p.vol, testDuration('vr')).bottle)).toBe(0);
      expect(testResult('vr', p.vol)).toBe(p.vol.vr);
    }
  });

  it('lung volume never falls below VR nor exceeds KTP', () => {
    const v = profileById('remaja').vol;
    for (const t of TESTS) {
      for (const [, lung] of testCurve(t.id, v)) {
        expect(lung).toBeGreaterThanOrEqual(v.vr - 1e-6);
        expect(lung).toBeLessThanOrEqual(totalCapacity(v) + 1e-6);
      }
    }
  });

  it('bottle reading only grows during a test', () => {
    const v = profileById('remaja').vol;
    let prev = 0;
    for (let t = 0; t <= testDuration('vce'); t += 0.05) {
      const s = sampleTest('vce', v, t);
      expect(s.bottle).toBeGreaterThanOrEqual(prev - 1e-6);
      prev = s.bottle;
    }
    expect(prev).toBeCloseTo(1500, 3);
  });

  it('interprets profiles: normal, above, slightly low, obstructive', () => {
    expect(interpretSpiro(profileById('remaja'), profileById('remaja').vol).tone).toBe('good');
    expect(interpretSpiro(profileById('atlet'), profileById('atlet').vol).badge).toBe('Di atas rata-rata');
    expect(interpretSpiro(profileById('pasif'), profileById('pasif').vol).tone).toBe('warn');
    const ob = interpretSpiro(profileById('obstruktif'), profileById('obstruktif').vol);
    expect(ob.tone).toBe('bad');
    expect(ob.summary).toContain('obstruktif');
    expect(interpretSpiro(profileById('anak'), profileById('anak').vol).tone).toBe('good');
    expect(interpretSpiro(profileById('dewasa'), profileById('dewasa').vol).tone).toBe('good');
  });
});
