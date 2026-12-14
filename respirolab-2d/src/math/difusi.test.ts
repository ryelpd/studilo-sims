import { describe, expect, it } from 'vitest';
import {
  NORMAL,
  PRESETS,
  PV_O2,
  boundDots,
  capillaryPO2,
  computeDifusi,
  explain,
  fmt,
  matchPreset,
  saturation,
  spo2Status,
  visualOxy,
} from './difusi';

const preset = (id: string) => computeDifusi(PRESETS.find((p) => p.id === id)!.params);

describe('kurva saturasi', () => {
  it('mengikuti bentuk S kurva disosiasi', () => {
    expect(saturation(0)).toBe(0);
    expect(saturation(27)).toBeGreaterThan(0.45);
    expect(saturation(27)).toBeLessThan(0.55);
    expect(saturation(40)).toBeGreaterThan(0.72);
    expect(saturation(40)).toBeLessThan(0.78);
    expect(saturation(100)).toBeGreaterThan(0.97);
    expect(saturation(60)).toBeGreaterThan(saturation(50));
  });
});

describe('kondisi normal', () => {
  const r = computeDifusi(NORMAL);
  it('laju difusi = 100 %', () => {
    expect(r.laju).toBeCloseTo(100, 6);
    expect(r.delivery).toBeCloseTo(100, 6);
  });
  it('SpO₂ 97–99 % dan status normal', () => {
    expect(r.spo2).toBeGreaterThanOrEqual(97);
    expect(r.spo2).toBeLessThanOrEqual(99);
    expect(r.status).toBe('normal');
  });
  it('darah hampir mencapai kesetimbangan dengan udara alveolus', () => {
    expect(r.equil).toBeGreaterThan(0.95);
    expect(r.pc).toBeGreaterThan(96);
    expect(r.cao2).toBeGreaterThan(17);
    expect(r.cao2).toBeLessThan(20);
  });
});

describe('arah pengaruh tiap faktor', () => {
  const base = computeDifusi(NORMAL);
  it('luas permukaan turun → laju & SpO₂ turun', () => {
    const r = computeDifusi({ ...NORMAL, luas: 50 });
    expect(r.laju).toBeCloseTo(50, 6);
    expect(r.spo2).toBeLessThan(base.spo2);
  });
  it('membran menebal → laju & SpO₂ turun (laju ∝ 1/T)', () => {
    const r = computeDifusi({ ...NORMAL, tebal: 1 });
    expect(r.laju).toBeCloseTo(50, 6);
    expect(r.spo2).toBeLessThan(base.spo2);
    expect(computeDifusi({ ...NORMAL, tebal: 3 }).spo2).toBeLessThan(r.spo2);
  });
  it('tekanan parsial O₂ turun → ΔP, laju & SpO₂ turun', () => {
    const r = computeDifusi({ ...NORMAL, po2: 70 });
    expect(r.dP).toBe(30);
    expect(r.laju).toBeCloseTo(50, 6);
    expect(r.spo2).toBeLessThan(base.spo2);
  });
  it('Hb turun → laju & SpO₂ tetap, O₂ terkirim turun', () => {
    const r = computeDifusi({ ...NORMAL, hb: 7 });
    expect(r.laju).toBeCloseTo(100, 6);
    expect(r.spo2).toBeCloseTo(base.spo2, 6);
    expect(r.delivery).toBeLessThan(55);
    expect(r.delivery).toBeGreaterThan(45);
    expect(r.svo2).toBeLessThan(base.svo2);
  });
  it('aliran cepat → kontak singkat (SpO₂ sedikit turun) tetapi O₂ terkirim naik', () => {
    const r = computeDifusi({ ...NORMAL, aliran: 150 });
    expect(r.spo2).toBeLessThan(base.spo2);
    expect(r.delivery).toBeGreaterThan(140);
    const slow = computeDifusi({ ...NORMAL, aliran: 50 });
    expect(slow.delivery).toBeLessThan(55);
  });
  it('nilai di luar rentang dijepit', () => {
    const r = computeDifusi({ luas: 500, tebal: 0, po2: 999, hb: Number.NaN, aliran: 100 });
    expect(r.params).toEqual(NORMAL);
  });
});

describe('preset', () => {
  const n = preset('normal');
  const emf = preset('emfisema');
  const ed = preset('edema');
  const dt = preset('dataran');
  const an = preset('anemia');

  it('setiap gangguan membran/udara menurunkan laju dan SpO₂', () => {
    for (const r of [emf, ed, dt]) {
      expect(r.laju).toBeLessThan(n.laju);
      expect(r.spo2).toBeLessThan(n.spo2);
      expect(r.spo2).toBeGreaterThan(85);
    }
  });
  it('SpO₂ penyakit membran/dataran tinggi berada di sekitar 88–93 %', () => {
    for (const r of [emf, ed, dt]) {
      expect(r.spo2).toBeGreaterThan(86);
      expect(r.spo2).toBeLessThan(94);
    }
    expect(dt.status).toBe('waspada');
  });
  it('anemia: SpO₂ normal tetapi pengiriman O₂ paling rendah', () => {
    expect(an.status).toBe('normal');
    expect(an.laju).toBeCloseTo(100, 6);
    for (const r of [n, emf, ed, dt]) expect(an.delivery).toBeLessThan(r.delivery);
  });
  it('urutan laju: normal = anemia > dataran tinggi > emfisema > edema', () => {
    expect(an.laju).toBeCloseTo(n.laju, 6);
    expect(dt.laju).toBeGreaterThan(emf.laju);
    expect(emf.laju).toBeGreaterThan(ed.laju);
  });
  it('matchPreset mengenali preset', () => {
    for (const p of PRESETS) expect(matchPreset(p.params)).toBe(p.id);
    expect(matchPreset({ ...NORMAL, luas: 77 })).toBeNull();
  });
  it('kombinasi parah → SpO₂ rendah (< 90 %)', () => {
    const r = computeDifusi({ ...NORMAL, luas: 40, tebal: 2, po2: 70 });
    expect(r.status).toBe('rendah');
  });
});

describe('profil kapiler & visual', () => {
  const r = computeDifusi(NORMAL);
  it('PO₂ naik monoton sepanjang kapiler', () => {
    expect(capillaryPO2(r, -0.1)).toBe(PV_O2);
    let prev = PV_O2;
    for (let f = 0.1; f <= 1; f += 0.1) {
      const p = capillaryPO2(r, f);
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    expect(capillaryPO2(r, 2)).toBeCloseTo(r.pc, 6);
  });
  it('titik O₂ pada Hb: vena 1, arteri normal 4', () => {
    expect(boundDots(visualOxy(saturation(PV_O2)))).toBe(1);
    expect(boundDots(visualOxy(r.spo2 / 100))).toBe(4);
    expect(boundDots(visualOxy(preset('dataran').spo2 / 100))).toBeLessThan(4);
  });
});

describe('teks', () => {
  it('format angka id-ID', () => {
    expect(fmt(97.25, 1)).toBe('97,3');
    expect(fmt(1234)).toBe('1.234');
  });
  it('status SpO₂', () => {
    expect(spo2Status(98)).toBe('normal');
    expect(spo2Status(92)).toBe('waspada');
    expect(spo2Status(85)).toBe('rendah');
  });
  it('penjelasan menyebut nuansa anemia', () => {
    const t = explain(preset('anemia')).join(' ');
    expect(t).toMatch(/SpO₂ tetap normal/);
    expect(explain(preset('normal')).length).toBeGreaterThan(1);
  });
});
