import { describe, expect, it } from 'vitest';
import {
  CLIP_MAX,
  clipsLifted,
  dcMotorTorque,
  galvanometerAngle,
  headingFromDeflection,
  lorentzForce,
  loopCenterB,
  m2Record,
  motorContact,
  oersted,
  railForceDir,
  simulateMotor,
  solenoidB,
  wireB,
  wireFieldDir,
} from './elektro';

describe('medan magnet di sekitar arus', () => {
  it('B kawat lurus = μ0 I / 2πr', () => {
    expect(wireB(5, 0.02)).toBeCloseTo(5e-5, 8);
    expect(wireB(0, 0.02)).toBe(0);
  });

  it('kaidah genggaman: arus ke atas → B berputar berlawanan jarum jam dilihat dari atas', () => {
    // current +Y, point at +X → B toward −Z (CCW seen from +Y)
    const b = wireFieldDir([0, 1, 0], [1, 0, 0]);
    expect(b[2]).toBeCloseTo(-1);
  });

  it('Oersted: jarum di bawah kawat menyimpang berlawanan dengan di atas kawat', () => {
    const below = oersted(3, 'bawah', 1);
    const above = oersted(3, 'atas', 1);
    expect(below.deg).toBeLessThan(0);
    expect(below.toward).toBe('Barat'); // S→N current, wire over the compass → west (SNOW)
    expect(above.deg).toBeCloseTo(-below.deg);
    expect(above.toward).toBe('Timur');
  });

  it('Oersted: membalik arus membalik simpangan, I = 0 tidak menyimpang, simpangan naik dengan I', () => {
    expect(oersted(3, 'atas', -1).deg).toBeCloseTo(-oersted(3, 'atas', 1).deg);
    expect(oersted(0, 'atas', 1).deg).toBeCloseTo(0);
    expect(oersted(0, 'atas', 1).toward).toBe('');
    expect(Math.abs(oersted(5, 'atas', 1).deg)).toBeGreaterThan(Math.abs(oersted(1, 'atas', 1).deg));
    expect(Math.abs(oersted(5, 'atas', 1).deg)).toBeLessThan(90);
  });

  it('kompas tanpa arus menunjuk utara (−Z)', () => {
    expect(headingFromDeflection(0)).toBeCloseTo(Math.PI / 2);
  });

  it('kawat melingkar dan solenoida', () => {
    expect(loopCenterB(2, 0.05)).toBeCloseTo((4 * Math.PI * 1e-7 * 2) / 0.1, 10);
    expect(solenoidB(200, 2, 0.1)).toBeGreaterThan(loopCenterB(2, 0.05));
  });
});

describe('elektromagnet', () => {
  it('jumlah klip naik dengan lilitan dan arus', () => {
    expect(clipsLifted(100, 1, 'besi')).toBeGreaterThan(clipsLifted(50, 1, 'besi'));
    expect(clipsLifted(50, 2, 'besi')).toBeGreaterThan(clipsLifted(50, 1, 'besi'));
    expect(clipsLifted(50, 0, 'besi')).toBe(0);
  });
  it('inti besi lunak jauh lebih kuat daripada inti udara', () => {
    expect(clipsLifted(100, 2, 'besi')).toBe(CLIP_MAX);
    expect(clipsLifted(100, 2, 'udara')).toBeLessThanOrEqual(1);
  });
});

describe('gaya Lorentz', () => {
  it('F = B·I·L', () => {
    expect(lorentzForce(0.1, 3, 0.1)).toBeCloseTo(0.03, 10);
    expect(lorentzForce(0.1, 0, 0.1)).toBe(0);
  });
  it('membalik I atau B membalik arah F; membalik keduanya tidak', () => {
    const f = railForceDir(1, 1)[0];
    expect(Math.abs(f)).toBeCloseTo(1);
    expect(railForceDir(-1, 1)[0]).toBeCloseTo(-f);
    expect(railForceDir(1, -1)[0]).toBeCloseTo(-f);
    expect(railForceDir(-1, -1)[0]).toBeCloseTo(f);
    // I = +Z, B = −Y (U on top) → F = +X
    expect(f).toBeGreaterThan(0);
  });
  it('komutator membuat torsi motor DC selalu searah', () => {
    for (let t = 0; t < 7; t += 0.3) expect(dcMotorTorque(t, 1)).toBeGreaterThanOrEqual(0);
    expect(dcMotorTorque(Math.PI, 1, false)).toBeLessThan(0);
  });
  it('galvanometer: simpangan sebanding arus, dibatasi skala', () => {
    expect(galvanometerAngle(0.5, 1)).toBeCloseTo(22.5);
    expect(galvanometerAngle(-3, 1)).toBeCloseTo(-45);
  });
});

describe('motor listrik sederhana (2D)', () => {
  it('tidak diamplas: I = 0, kumparan diam', () => {
    expect(motorContact(0, 'not_stripped')).toBe(false);
    const r = simulateMotor({ mode: 'not_stripped', magnets: 1, sense: 1 });
    expect(r.rpm).toBe(0);
    expect(r.end.phi).toBeCloseTo(0.35);
  });
  it('diamplas penuh: hanya bergetar lalu terkunci di titik mati (bidang kumparan mendatar)', () => {
    const r = simulateMotor({ mode: 'fully_stripped', magnets: 1, sense: 1 }, 8);
    expect(r.rpm).toBeLessThan(5);
    expect(Math.cos(r.end.phi)).toBeCloseTo(0, 1);
    expect(Math.abs(r.end.phi)).toBeLessThan(Math.PI); // never completed a turn
  });
  it('diamplas setengah sisi: berputar terus-menerus (ratusan rpm)', () => {
    const r = simulateMotor({ mode: 'half_stripped', magnets: 1, sense: 1 }, 6);
    expect(r.rpm).toBeGreaterThan(250);
    expect(r.rpm).toBeLessThan(800);
    expect(r.end.phi).toBeGreaterThan(20 * Math.PI);
    const back = simulateMotor({ mode: 'half_stripped', magnets: 1, sense: -1 }, 6);
    expect(back.end.phi).toBeLessThan(-20 * Math.PI); // reversed battery or magnet → reversed spin
    const two = simulateMotor({ mode: 'half_stripped', magnets: 2, sense: 1 }, 6);
    expect(two.rpm).toBeGreaterThan(r.rpm);
  });
  it('rekaman JSON m2 sesuai skema PRD', () => {
    const rec = m2Record('half_stripped', 2, 420.4, true);
    expect(rec).toEqual({ coil_enamel_strip_mode: 'half_stripped', magnet_count: 2, battery_voltage_v: 1.5, motor_state: 'rotating_continuous', rpm: 420 });
  });
});
