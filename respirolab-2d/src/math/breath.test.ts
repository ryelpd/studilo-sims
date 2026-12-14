import { describe, expect, it } from 'vitest';
import { ATM_MMHG, REST_VOLUME_L, breathState, fmt, fmtSigned, wrap01 } from './breath';

describe('breathState', () => {
  it('starts and ends the cycle at rest volume and atmospheric pressure', () => {
    for (const c of [0, 1]) {
      const s = breathState(c, 'gabungan');
      expect(s.b).toBeCloseTo(0);
      expect(s.volumeL).toBeCloseTo(REST_VOLUME_L);
      expect(s.pressureRel).toBeCloseTo(0);
    }
  });

  it('is full at mid-cycle with no flow', () => {
    const s = breathState(0.5, 'gabungan');
    expect(s.b).toBeCloseTo(1);
    expect(s.flow).toBeCloseTo(0);
    expect(s.pressureMmHg).toBeCloseTo(ATM_MMHG);
    expect(s.volumeL).toBeCloseTo(REST_VOLUME_L + 0.55);
  });

  it('inspiration: volume rising, pressure below atmosphere, air in', () => {
    const a = breathState(0.2, 'dada');
    const b = breathState(0.3, 'dada');
    expect(a.phase).toBe('inspirasi');
    expect(b.volumeL).toBeGreaterThan(a.volumeL);
    expect(a.pressureRel).toBeLessThan(0);
    expect(a.flow).toBeGreaterThan(0);
  });

  it('expiration: volume falling, pressure above atmosphere, air out', () => {
    const a = breathState(0.7, 'perut');
    const b = breathState(0.8, 'perut');
    expect(a.phase).toBe('ekspirasi');
    expect(b.volumeL).toBeLessThan(a.volumeL);
    expect(a.pressureRel).toBeGreaterThan(0);
    expect(a.pressureMmHg).toBeGreaterThan(ATM_MMHG);
  });

  it('mode weights: chest breathing moves the ribs, belly breathing the diaphragm', () => {
    const d = breathState(0.5, 'dada');
    const p = breathState(0.5, 'perut');
    expect(d.rib).toBeGreaterThan(d.dia);
    expect(p.dia).toBeGreaterThan(p.rib);
    expect(breathState(0.5, 'gabungan').tidalL).toBeGreaterThan(Math.max(d.tidalL, p.tidalL));
  });

  it('wraps cycle values', () => {
    expect(wrap01(1.25)).toBeCloseTo(0.25);
    expect(wrap01(-0.25)).toBeCloseTo(0.75);
  });
});

describe('formatting', () => {
  it('uses id-ID decimals and a true minus sign', () => {
    expect(fmt(2.75, 2)).toBe('2,75');
    expect(fmtSigned(-0.84)).toBe('−0,8');
    expect(fmtSigned(0.04)).toBe('0,0');
    expect(fmtSigned(1)).toBe('+1,0');
  });
});
