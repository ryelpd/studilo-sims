import { describe, expect, it } from 'vitest';
import {
  SPECTRUM,
  apparentDepth,
  bubbleRate,
  colorName,
  describeImage,
  firstBlockingCard,
  glassIndex,
  incidence,
  magnifier,
  mirrorImage,
  newtonBlend,
  penumbra,
  periscopeAligned,
  periscopeTrace,
  prismPolygon,
  reflect,
  reflectedLight,
  refract,
  OBJECT_REFLECT,
  LIGHT_FILTERS,
  shadowDarkness,
  shadowScale,
  solarOutput,
  sunShadow,
  torchBeam,
  traceThroughPolygon,
  type V2,
} from './optics';

const close = (a: V2, b: V2, eps = 1e-6) => {
  expect(a[0]).toBeCloseTo(b[0], 5);
  expect(a[1]).toBeCloseTo(b[1], 5);
  void eps;
};

describe('reflection & refraction', () => {
  it('angle in equals angle out on a plane mirror', () => {
    const d: V2 = [Math.SQRT1_2, -Math.SQRT1_2];
    const r = reflect(d, [0, 1]);
    close(r, [Math.SQRT1_2, Math.SQRT1_2]);
    expect(incidence(d, [0, 1])).toBeCloseTo(incidence(r, [0, 1]), 6);
  });
  it('bends toward the normal going from air into water (Snell)', () => {
    const d: V2 = [Math.sin(Math.PI / 4), -Math.cos(Math.PI / 4)];
    const t = refract(d, [0, 1], 1, 1.33)!;
    expect(Math.sin(Math.PI / 4)).toBeCloseTo(1.33 * Math.abs(t[0]), 6);
    expect(Math.abs(t[0])).toBeLessThan(Math.abs(d[0]));
  });
  it('total internal reflection returns null', () => {
    const d: V2 = [Math.sin(1.2), Math.cos(1.2)];
    expect(refract(d, [0, -1], 1.5, 1)).toBeNull();
  });
  it('things under water look shallower', () => {
    expect(apparentDepth(4)).toBeCloseTo(3.008, 2);
  });
});

describe('prism dispersion', () => {
  it('violet bends more than red and both leave the prism', () => {
    const poly = prismPolygon([0, 0], 1, 0);
    const o: V2 = [-2, -0.1];
    const red = traceThroughPolygon(o, [1, 0.12], poly, glassIndex(SPECTRUM[0].nm));
    const violet = traceThroughPolygon(o, [1, 0.12], poly, glassIndex(SPECTRUM[6].nm));
    expect(red.hit && violet.hit).toBe(true);
    const devR = Math.atan2(red.dir[1], red.dir[0]);
    const devV = Math.atan2(violet.dir[1], violet.dir[0]);
    expect(Math.abs(devV - devR)).toBeGreaterThan(0.02);
  });
  it('index falls with wavelength (mejikuhibiniu order)', () => {
    for (let i = 1; i < SPECTRUM.length; i++) expect(glassIndex(SPECTRUM[i].nm)).toBeGreaterThan(glassIndex(SPECTRUM[i - 1].nm));
  });
  it('a ray that misses passes straight', () => {
    const r = traceThroughPolygon([-2, 5], [1, 0], prismPolygon([0, 0], 1, 0), 1.6);
    expect(r.hit).toBe(false);
  });
});

describe('sifat cahaya', () => {
  it('light reaches the screen only when all holes line up', () => {
    expect(firstBlockingCard([0, 0.02, -0.01], 0.06, 0.02)).toBe(-1);
    expect(firstBlockingCard([0, 0.09, 0], 0.06, 0.02)).toBe(1);
  });
});

describe('bayangan', () => {
  it('moving the object closer to the torch makes the shadow bigger', () => {
    expect(shadowScale(0.15, 0.5)).toBeCloseTo(3.333, 3);
    expect(shadowScale(0.3, 0.5)).toBeLessThan(shadowScale(0.15, 0.5));
    expect(penumbra(0.05, 0.2, 0.3)).toBeCloseTo(0.075, 6);
  });
  it('opaque shadows are darkest, clear objects leave almost none', () => {
    expect(shadowDarkness('gelap')).toBe(1);
    expect(shadowDarkness('buram')).toBeGreaterThan(shadowDarkness('bening'));
    expect(shadowDarkness('bening')).toBeLessThan(0.1);
  });
  it('shadows are long in the morning/evening, short at noon, opposite the sun', () => {
    const pagi = sunShadow(1, 7);
    const siang = sunShadow(1, 12);
    const sore = sunShadow(1, 17);
    expect(siang.length).toBeLessThan(pagi.length);
    expect(siang.length).toBeLessThan(sore.length);
    expect(pagi.towardDeg).toBeGreaterThan(180); // sun in the east → shadow to the west
    expect(sore.towardDeg).toBeLessThan(360);
  });
});

describe('cermin', () => {
  it('plane mirror: upright, same size, same distance, left-right swapped', () => {
    const i = mirrorImage('datar', 0.4, 1);
    expect(i).toMatchObject({ distance: 0.4, size: 1, upright: true, virtual: true, flipped: true });
    expect(describeImage(i)).toBe('Tegak, sama besar');
  });
  it('convex mirror: always upright and smaller', () => {
    for (const d of [0.1, 0.5, 3]) {
      const i = mirrorImage('cembung', d, 0.5);
      expect(i.upright).toBe(true);
      expect(i.size).toBeLessThan(1);
    }
  });
  it('concave mirror: near → upright & bigger, far → upside down', () => {
    const near = mirrorImage('cekung', 0.2, 0.5);
    expect(near.upright && near.size > 1 && near.virtual).toBe(true);
    const far = mirrorImage('cekung', 1.6, 0.5);
    expect(far.upright).toBe(false);
    expect(far.size).toBeLessThan(1);
    expect(mirrorImage('cekung', 0.5, 0.5).none).toBe(true);
  });
});

describe('warna benda', () => {
  it('a red apple looks red in white light and dark in green light', () => {
    const apel = OBJECT_REFLECT.apel.rgb;
    expect(colorName(reflectedLight(apel, LIGHT_FILTERS.putih.rgb))).toBe('Merah');
    expect(colorName(reflectedLight(apel, LIGHT_FILTERS.hijau.rgb))).toBe('Gelap / Hitam');
    expect(colorName(reflectedLight(OBJECT_REFLECT.kertas.rgb, LIGHT_FILTERS.biru.rgb))).toBe('Biru');
    expect(colorName(reflectedLight(OBJECT_REFLECT.kertas.rgb, LIGHT_FILTERS.putih.rgb))).toBe('Putih');
  });
  it('the Newton disc turns white only when spun fast', () => {
    expect(newtonBlend(0.5)).toBe(0);
    expect(newtonBlend(12)).toBe(1);
  });
});

describe('pemanfaatan', () => {
  it('a periscope at 45°/45° sends the light out level to the eye', () => {
    const t = periscopeTrace(45, 45);
    close(t.down, [0, -1]);
    close(t.out, [-1, 0]);
    expect(periscopeAligned(45, 44)).toBe(true);
    expect(periscopeAligned(30, 45)).toBe(false);
  });
  it('a magnifier enlarges only within its focal length', () => {
    expect(magnifier(0.05, 0.1)).toMatchObject({ size: 2, upright: true, sharp: true });
    expect(magnifier(0.2, 0.1).sharp).toBe(false);
  });
  it('a concave reflector makes a narrow, far-reaching torch beam', () => {
    expect(torchBeam('cekung').halfAngle).toBeLessThan(torchBeam('tanpa').halfAngle);
  });
  it('more sunlight → brighter solar lamp and more oxygen bubbles', () => {
    expect(solarOutput(0)).toBe(0);
    expect(solarOutput(1)).toBe(1);
    expect(bubbleRate(0)).toBe(0);
    expect(bubbleRate(1)).toBeGreaterThan(bubbleRate(0.3));
  });
});
