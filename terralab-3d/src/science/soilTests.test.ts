import { describe, expect, it } from 'vitest';
import {
  PERC_MAX_SEC,
  SAMPLES,
  SAMPLE_IDS,
  TEXTURE_CLASSES,
  availability,
  fmt,
  litmus,
  longTerm,
  nutrients,
  percolation,
  phCategory,
  plantResponse,
  plantSupport,
  sampleRecord,
  sediment,
  settled,
  stopwatch,
  textureClass,
  triangleXY,
  universalColor,
} from './soilTests';

function inPoly(x: number, y: number, poly: Array<[number, number]>) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

describe('texture triangle', () => {
  it('classifies the four samples', () => {
    expect(textureClass(88, 7, 5)).toBe('pasir');
    expect(textureClass(42, 38, 20)).toBe('lempung');
    expect(textureClass(15, 25, 60)).toBe('liat');
    expect(textureClass(40, 40, 20)).toBe('lempung');
  });
  it('agrees with the class polygons everywhere inside the triangle', () => {
    let checked = 0;
    for (let sand = 0.5; sand < 100; sand += 1.7) {
      for (let clay = 0.5; sand + clay < 100; clay += 1.3) {
        const silt = 100 - sand - clay;
        const owner = TEXTURE_CLASSES.filter((c) => inPoly(sand, clay, c.poly));
        if (owner.length !== 1) continue; // on a boundary
        expect(textureClass(sand, silt, clay)).toBe(owner[0].id);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(1500);
  });
  it('covers the whole triangle with 12 polygons', () => {
    expect(TEXTURE_CLASSES).toHaveLength(12);
  });
  it('maps corners of the triangle', () => {
    expect(triangleXY(100, 0)).toEqual([0, Math.sqrt(3) / 2]);
    const [x, y] = triangleXY(0, 100);
    expect(x).toBeCloseTo(0.5);
    expect(y).toBeCloseTo(0);
  });
});

describe('sedimentation', () => {
  it('sand settles first, then silt, then clay', () => {
    const s = settled(0.05);
    expect(s.sand).toBeGreaterThan(0.99);
    expect(s.silt).toBeLessThan(0.2);
    const later = settled(3);
    expect(later.silt).toBeGreaterThan(0.99);
    expect(later.clay).toBeLessThan(0.2);
  });
  it('turbidity falls and readout converges to the composition', () => {
    const smp = SAMPLES.lempung;
    expect(sediment(smp, 0).turbidity).toBeGreaterThan(sediment(smp, 0.5).turbidity);
    const end = sediment(smp, 1);
    expect(end.complete).toBe(true);
    expect(end.readPct.sand).toBeCloseTo(42, 0);
    expect(end.readPct.sand + end.readPct.silt + end.readPct.clay).toBeCloseTo(100, 5);
  });
});

describe('percolation', () => {
  it('conserves 100 mL and ends at the retained volume', () => {
    for (const id of SAMPLE_IDS) {
      const smp = SAMPLES[id];
      for (const s of [0, 3, 10, 40, 90, 200]) {
        const st = percolation(smp, s);
        expect(st.head + st.passed + st.retained).toBeCloseTo(100, 5);
      }
      const end = percolation(smp, smp.physical.percolationSec);
      expect(end.done).toBe(true);
      expect(end.retained).toBeCloseTo(smp.physical.waterRetainedMl, 5);
    }
  });
  it('sand drains fastest, clay slowest', () => {
    expect(percolation(SAMPLES.pasir, 10).passed).toBeGreaterThan(percolation(SAMPLES.liat, 10).passed);
    expect(PERC_MAX_SEC).toBe(SAMPLES.liat.physical.percolationSec);
  });
  it('formats the stopwatch', () => {
    expect(stopwatch(83.4)).toBe('01:23,4');
    expect(stopwatch(5)).toBe('00:05,0');
  });
});

describe('pH', () => {
  it('categorises 4,0 … 9,0', () => {
    expect(phCategory(4.0)).toBe('Sangat masam');
    expect(phCategory(5.2)).toBe('Masam');
    expect(phCategory(6.3)).toBe('Agak masam');
    expect(phCategory(6.6)).toBe('Netral');
    expect(phCategory(7.9)).toBe('Agak basa');
    expect(phCategory(9.0)).toBe('Basa');
  });
  it('universal indicator goes red → green → blue', () => {
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const [r4, , b4] = rgb(universalColor(4));
    const [r7, g7] = rgb(universalColor(7));
    const [, , b9] = rgb(universalColor(9));
    expect(r4).toBeGreaterThan(b4);
    expect(g7).toBeGreaterThan(r7);
    expect(b9).toBeGreaterThan(150);
  });
  it('litmus: acid turns blue paper red, base turns red paper blue', () => {
    expect(litmus(5.2).conclusion).toBe('Asam');
    expect(litmus(5.2).blueChanged).toBe(true);
    expect(litmus(7.0).conclusion).toBe('Netral');
    expect(litmus(8.6).redChanged).toBe(true);
    expect(litmus(8.6).conclusion).toBe('Basa');
  });
});

describe('N-P-K availability', () => {
  it('is maximal in 6,0–7,2 and narrows at the extremes', () => {
    for (const n of ['N', 'P', 'K'] as const) {
      expect(availability(n, 6.5)).toBeCloseTo(1, 5);
      expect(availability(n, 4.2)).toBeLessThan(0.6);
      expect(availability(n, 6.5)).toBeGreaterThan(availability(n, 9));
    }
    expect(availability('P', 8.5)).toBeLessThan(availability('K', 8.5));
  });
  it('matches the PRD example (Lempung Berhumus → N, P, K tinggi)', () => {
    const n = nutrients(SAMPLES.humus);
    expect([n.N.level, n.P.level, n.K.level]).toEqual(['Tinggi', 'Tinggi', 'Tinggi']);
    expect(nutrients(SAMPLES.pasir).N.level).toBe('Rendah');
    expect(nutrients(SAMPLES.liat).P.level).toBe('Rendah');
  });
});

describe('plant support', () => {
  it('sand wilts, clay waterlogs, humus is optimal', () => {
    expect(plantResponse(SAMPLES.pasir, 20).status).toBe('Layu kekeringan');
    expect(plantResponse(SAMPLES.liat, 20).status).toBe('Akar membusuk (tergenang)');
    expect(plantResponse(SAMPLES.liat, 20).waterlogged).toBe(true);
    expect(plantResponse(SAMPLES.humus, 20).status).toBe('Tumbuh optimal');
    expect(plantSupport(SAMPLES.humus)).toBe('Optimal');
    expect(plantSupport(SAMPLES.lempung)).toBe('Baik');
    expect(plantSupport(SAMPLES.pasir)).toBe('Kurang');
  });
  it('plants grow over time and roots are shallow in waterlogged clay', () => {
    const h0 = plantResponse(SAMPLES.humus, 0).heightCm;
    const h30 = plantResponse(SAMPLES.humus, 30).heightCm;
    expect(h30).toBeGreaterThan(h0 * 4);
    expect(plantResponse(SAMPLES.liat, 30).rootDepthCm).toBeLessThan(plantResponse(SAMPLES.lempung, 30).rootDepthCm);
  });
  it('builds the PRD JSON record', () => {
    const r = sampleRecord(SAMPLES.humus).soil_sample_lab;
    expect(r.physical_properties).toMatchObject({ sand_pct: 40, silt_pct: 40, clay_pct: 20, organic_matter_pct: 5.5, water_percolation_sec: 42, water_retained_ml: 64 });
    expect(r.chemical_properties.ph_category).toBe('Netral');
    expect(r.biological_indicators.plant_support_status).toBe('Optimal');
  });
});

describe('long-term fertilisation', () => {
  it('single chemical fertiliser acidifies, depletes humus and compacts', () => {
    const k0 = longTerm('kimia', 0);
    const k10 = longTerm('kimia', 10);
    expect(k10.ph).toBeLessThan(5.5);
    expect(k10.organicPct).toBeLessThan(k0.organicPct * 0.6);
    expect(k10.structure).toBe('Padat / mengeras');
    expect(k10.worms).toBeLessThan(5);
  });
  it('balanced organic practice keeps pH stable and ends with higher yield', () => {
    const o10 = longTerm('organik', 10);
    expect(o10.ph).toBeGreaterThan(6.4);
    expect(o10.ph).toBeLessThan(7);
    expect(o10.organicPct).toBeGreaterThan(4.5);
    expect(longTerm('organik', 0).yieldTon).toBeLessThan(longTerm('kimia', 0).yieldTon);
    expect(o10.yieldTon).toBeGreaterThan(longTerm('kimia', 10).yieldTon);
  });
  it('formats numbers the Indonesian way', () => {
    expect(fmt(6.6)).toBe('6,6');
  });
});
