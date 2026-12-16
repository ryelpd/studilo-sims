import { describe, expect, it } from 'vitest';
import { cloudCover, fmtTimes, inMirrorView, lifeFromSun, lupSentence, lupView, PERI, SUN, sunAtTable, torchSpot, tracePeriscope } from './manfaat';
import { periscopeTrace } from './optics';

describe('periskop', () => {
  it('45° / 45° sends the boat light to the eye', () => {
    const t = tracePeriscope(45, 45);
    expect(t.status).toBe('mata');
    expect(t.aligned).toBe(true);
    const end = t.points[t.points.length - 1];
    expect(end[0]).toBeCloseTo(PERI.eyeX, 5);
    expect(end[1]).toBeCloseTo(PERI.yBot, 5);
    // top mirror → straight down to the bottom mirror
    expect(t.points[2][0]).toBeCloseTo(0, 5);
    expect(t.points[2][1]).toBeCloseTo(PERI.yBot, 5);
  });

  it('agrees with the shared periscopeTrace directions', () => {
    const { down, out } = periscopeTrace(45, 45);
    expect(down[1]).toBeCloseTo(-1, 5);
    expect(out[0]).toBeCloseTo(-1, 5);
  });

  it('start angles (20° / 70°) miss the eye', () => {
    expect(tracePeriscope(20, 70).status).not.toBe('mata');
  });

  it('a wrong top mirror sends the light into the cardboard', () => {
    expect(tracePeriscope(30, 45).status).toBe('dinding');
    expect(tracePeriscope(0, 45).status).toBe('dinding');
  });

  it('a vertical top mirror throws the light back out', () => {
    expect(tracePeriscope(90, 45).status).toBe('balik');
  });

  it('a wrong bottom mirror does not reach the eye', () => {
    expect(tracePeriscope(45, 20).status).not.toBe('mata');
    expect(tracePeriscope(45, 70).status).not.toBe('mata');
  });
});

describe('spion & senter', () => {
  it('convex mirror sees much wider than a flat one', () => {
    const axis: [number, number, number] = [0, 0, -1];
    const side: [number, number, number] = [Math.sin(0.6), 0, -Math.cos(0.6)]; // ~34° off axis
    expect(inMirrorView('cembung', axis, side)).toBe(true);
    expect(inMirrorView('datar', axis, side)).toBe(false);
  });

  it('a concave reflector makes a small bright spot, a bare bulb a big faint one', () => {
    const a = torchSpot('cekung', 0.56);
    const b = torchSpot('tanpa', 0.56);
    expect(a.radius).toBeLessThan(b.radius);
    expect(a.strength).toBeGreaterThan(b.strength * 3);
    expect(b.raw).toBeGreaterThan(b.radius);
  });
});

describe('lup', () => {
  it('5 cm above the paper → 2× bigger, upright, sharp', () => {
    const v = lupView(5);
    expect(v.size).toBeCloseTo(2, 5);
    expect(v.upright && v.sharp).toBe(true);
    expect(lupSentence(v)).toBe('Benda tampak 2× lebih besar');
  });
  it('closer → smaller magnification', () => {
    expect(lupView(2).size).toBeLessThan(lupView(6).size);
  });
  it('beyond the focal length → blurry and upside down', () => {
    const v = lupView(14);
    expect(v.sharp).toBe(false);
    expect(v.upright).toBe(false);
    expect(lupSentence(v)).toContain('terbalik');
  });
  it('formats Indonesian decimals', () => {
    expect(fmtTimes(1.25)).toBe('1,3');
    expect(fmtTimes(4.2)).toBe('4');
  });
});

describe('matahari', () => {
  it('a cloud in front of the sun blocks most light', () => {
    expect(cloudCover(SUN.blockX)).toBe(1);
    expect(cloudCover(SUN.blockX + 1)).toBe(0);
    expect(sunAtTable(1, SUN.blockX)).toBeCloseTo(0.2, 5);
    expect(sunAtTable(1, 0.5)).toBe(1);
  });
  it('no sun → no electricity, no bubbles; full sun → both', () => {
    expect(lifeFromSun(0)).toEqual({ power: 0, rate: 0, perMinute: 0 });
    const full = lifeFromSun(1);
    expect(full.power).toBe(1);
    expect(full.perMinute).toBeGreaterThan(300);
  });
});
