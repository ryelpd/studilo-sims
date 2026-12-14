import { describe, expect, it } from 'vitest';
import {
  adaptor,
  adaptorSteps,
  classify,
  compass,
  fmt,
  fmtUnit,
  kompasSteps,
  lcd,
  lorentz,
  lorentzSteps,
  m4Snapshot,
  transformer,
  transmisiSteps,
  transmission,
  WIRE_OHM_PER_TURN,
} from './trafo';

describe('load-driven transformer (Modul 4A)', () => {
  const base = { Vp: 220, Np: 1000, Ns: 100, R: 10, eta: 0.9, source: 'AC' as const };

  it('matches the PRD JSON example (step-down, η = 90%)', () => {
    const r = transformer(base);
    expect(r.Vs).toBeCloseTo(22, 9);
    expect(r.Is).toBeCloseTo(2.2, 9);
    expect(r.Ps).toBeCloseTo(48.4, 9);
    expect(r.Pp).toBeCloseTo(53.78, 2);
    expect(r.Ip).toBeCloseTo(0.2444, 4);
    expect(r.type).toBe('Step-Down');
    expect(r.Ploss).toBeCloseTo(r.Pp - r.Ps, 9);
  });

  it('ideal transformer: Vp/Vs = Np/Ns = Is/Ip', () => {
    for (const [Np, Ns] of [
      [200, 800],
      [1000, 50],
      [300, 300],
    ]) {
      const r = transformer({ ...base, Np, Ns, eta: 1 });
      expect(base.Vp / r.Vs).toBeCloseTo(Np / Ns, 9);
      expect(r.Is / r.Ip).toBeCloseTo(Np / Ns, 9);
      expect(r.Pp).toBeCloseTo(r.Ps, 9);
    }
  });

  it('conservation of power with losses: Pp·η = Ps, Ip grows as η falls', () => {
    const a = transformer({ ...base, eta: 1 });
    const b = transformer({ ...base, eta: 0.5 });
    expect(b.Pp * 0.5).toBeCloseTo(b.Ps, 9);
    expect(b.Ip).toBeCloseTo(a.Ip * 2, 9);
    expect(b.Vs).toBe(a.Vs);
  });

  it('the load sets the current: halving R doubles Is and Ip, Vs unchanged', () => {
    const a = transformer(base);
    const b = transformer({ ...base, R: 5 });
    expect(b.Vs).toBe(a.Vs);
    expect(b.Is).toBeCloseTo(2 * a.Is, 9);
    expect(b.Ip).toBeCloseTo(2 * a.Ip, 9);
  });

  it('classifies step-up / step-down / 1:1', () => {
    expect(classify(100, 500)).toBe('Step-Up');
    expect(classify(500, 100)).toBe('Step-Down');
    expect(classify(300, 300)).toBe('Isolasi 1:1');
    expect(transformer({ ...base, Np: 100, Ns: 1000 }).Vs).toBeCloseTo(2200, 9);
  });

  it('DC source: no changing flux → Vs = Is = Ps = 0; Ip limited by wire resistance', () => {
    const r = transformer({ ...base, source: 'DC', Vp: 12 });
    expect(r.Vs).toBe(0);
    expect(r.Is).toBe(0);
    expect(r.Ps).toBe(0);
    expect(r.Ip).toBeCloseTo(12 / (WIRE_OHM_PER_TURN * 1000), 9);
  });

  it('m4Snapshot follows the PRD schema', () => {
    const s = m4Snapshot(base);
    expect(s).toEqual({
      source_type: 'AC',
      primary: { turns_Np: 1000, voltage_Vp: 220, current_Ip: 0.244, power_Pp: 53.78 },
      secondary: { turns_Ns: 100, load_ohm: 10, voltage_Vs: 22, current_Is: 2.2, power_Ps: 48.4 },
      transformer_type: 'Step-Down',
      efficiency_pct: 90,
    });
  });
});

describe('transmission losses (Modul 4B · PLN)', () => {
  const t = { P: 1e6, R: 5, Vgen: 11e3 };
  it('I = P/V and P_hilang = I²R', () => {
    const r = transmission({ ...t, V: 20e3 });
    expect(r.I).toBeCloseTo(50, 9);
    expect(r.Ploss).toBeCloseTo(12500, 6);
    expect(r.lossFrac).toBeCloseTo(0.0125, 9);
    expect(r.Pdelivered).toBeCloseTo(987500, 6);
  });
  it('raising V by k lowers the loss by k²', () => {
    const a = transmission({ ...t, V: 20e3 });
    const b = transmission({ ...t, V: 500e3 });
    expect(a.Ploss / b.Ploss).toBeCloseTo(25 ** 2, 6);
    expect(b.stepUp).toBeCloseTo(500 / 11, 9);
    expect(b.stepDown).toBeCloseTo(500e3 / 220, 6);
  });
  it('caps the loss fraction at 100% when the voltage is far too low', () => {
    const r = transmission({ ...t, V: 1000 });
    expect(r.lossFrac).toBe(1);
    expect(r.Pdelivered).toBe(0);
  });
  it('steps recompute from the givens', () => {
    const s = transmisiSteps({ ...t, V: 20e3 }, 'persen');
    expect(s.steps).toHaveLength(3);
    expect(s.steps[0].result).toBe('I = 50 A');
    expect(s.steps[1].result).toBe('P hilang = 12,5 kW');
    expect(s.answer).toBe('% hilang = 1,25%');
    const s2 = transmisiSteps({ ...t, V: 150e3 }, 'Ploss');
    expect(s2.steps).toHaveLength(2);
    expect(s2.steps[0].result).toBe('I = 6,667 A');
  });
});

describe('adaptor 220 V → 12 V / 5 V', () => {
  it('Ns = Np·Vs/Vp and Ip from efficiency', () => {
    const r = adaptor({ Vp: 220, Vs: 12, Np: 1100, Is: 1, eta: 0.8 });
    expect(r.Ns).toBeCloseTo(60, 9);
    expect(r.Ps).toBeCloseTo(12, 9);
    expect(r.Pp).toBeCloseTo(15, 9);
    expect(r.Ip).toBeCloseTo(15 / 220, 9);
    const s = adaptorSteps({ Vp: 220, Vs: 5, Np: 1100, Is: 2, eta: 0.8 }, 'Ip');
    expect(s.steps.map((x) => x.result)).toEqual(['Ps = 10 W', 'Pp = 12,5 W', 'Ip = 0,05682 A']);
    expect(adaptorSteps({ Vp: 220, Vs: 5, Np: 1100, Is: 2, eta: 0.8 }, 'Ns').answer).toBe('Ns = 25 lilitan');
  });
});

describe('Lorentz F = B·I·L', () => {
  const v = { B: 0.5, I: 4, L: 0.2, F: 0 };
  it('solves for any variable', () => {
    expect(lorentz(v, 'F').F).toBeCloseTo(0.4, 9);
    const g = { B: 0.5, I: 4, L: 0.2, F: 0.4 };
    expect(lorentz({ ...g, B: 0 }, 'B').B).toBeCloseTo(0.5, 9);
    expect(lorentz({ ...g, I: 0 }, 'I').I).toBeCloseTo(4, 9);
    expect(lorentz({ ...g, L: 0 }, 'L').L).toBeCloseTo(0.2, 9);
  });
  it('steps list the three givens and the answer', () => {
    const s = lorentzSteps(v, 'F');
    expect(s.given.map((g) => g.sym)).toEqual(['B', 'I', 'L']);
    expect(s.answer).toBe('F = 0,4 N');
    expect(s.steps[2].result).toContain('keluar');
    expect(lorentzSteps(v, 'F', { flipB: true }).steps[2].result).toContain('masuk');
    expect(lorentzSteps(v, 'F', { flipB: true, flipI: true }).steps[2].result).toContain('keluar');
  });
});

describe('compass declination & inclination', () => {
  it('true bearing = magnetic bearing + declination (east +)', () => {
    expect(compass({ bearingMag: 60, decl: 5, incl: -30, B: 45 }).bearingTrue).toBe(65);
    expect(compass({ bearingMag: 2, decl: -5, incl: -30, B: 45 }).bearingTrue).toBe(357);
  });
  it('Bh = B cos I, Bv = B sin I (negative inclination → field points up)', () => {
    const r = compass({ bearingMag: 0, decl: 0, incl: -30, B: 40 });
    expect(r.Bh).toBeCloseTo(40 * Math.cos(Math.PI / 6), 9);
    expect(r.Bv).toBeCloseTo(-20, 9);
    expect(kompasSteps({ bearingMag: 60, decl: 0.8, incl: -31.5, B: 45 }, 'azimut').answer).toBe('θ sebenarnya = 60,8°');
  });
});

describe('formatting', () => {
  it('uses Indonesian decimal comma and metric prefixes', () => {
    expect(fmt(0.24444)).toBe('0,244');
    expect(fmt(48.4)).toBe('48,4');
    expect(fmtUnit(12500, 'W')).toBe('12,5 kW');
    expect(fmtUnit(0.05, 'A')).toBe('50 mA');
    expect(lcd(220)).toBe('220.0');
    expect(lcd(0.2444)).toBe('0.244');
    expect(lcd(2.2)).toBe('2.200');
  });
});
