import { describe, expect, it } from 'vitest';
import {
  BaseSides,
  SolidDims,
  computeBallsInTube,
  computeConeTreat,
  computePackaging,
  computeScaleComparison,
  computeSolidMetrics,
  computeTank,
  computeTentRoof,
  formatPiMeasure,
  hemisphereFillHeight,
  pourFraction,
} from './solidEngine';

const DEFAULT_DIMS: SolidDims = { s: 4, p: 6, l: 4, t: 5, a: 4, r: 3 };

describe('solidEngine — Modul 1 & 2: Euler, Luas Permukaan & Volume', () => {
  it('verifies Euler S + T - R = 2 for every polyhedron and base variation (n = 3..6)', () => {
    const kubus = computeSolidMetrics('kubus', DEFAULT_DIMS, 4, '3.14');
    const balok = computeSolidMetrics('balok', DEFAULT_DIMS, 4, '3.14');
    expect(kubus.counts).toMatchObject({ sisi: 6, rusukTotal: 12, titikSudut: 8, eulerApplies: true, eulerValue: 2 });
    expect(balok.counts).toMatchObject({ sisi: 6, rusukTotal: 12, titikSudut: 8, eulerApplies: true, eulerValue: 2 });

    for (const n of [3, 4, 5, 6] as BaseSides[]) {
      const p = computeSolidMetrics('prisma', DEFAULT_DIMS, n, '3.14');
      const l = computeSolidMetrics('limas', DEFAULT_DIMS, n, '3.14');
      expect(p.counts.eulerApplies).toBe(true);
      expect(p.counts.eulerValue).toBe(2);
      expect(l.counts.eulerApplies).toBe(true);
      expect(l.counts.eulerValue).toBe(2);
    }

    for (const curved of ['tabung', 'kerucut', 'bola'] as const) {
      expect(computeSolidMetrics(curved, DEFAULT_DIMS, 4, '3.14').counts.eulerApplies).toBe(false);
    }
  });

  it('computes Kubus s=4 -> L=96, V=64, faceDiag=4*sqrt(2), spaceDiag=4*sqrt(3)', () => {
    const m = computeSolidMetrics('kubus', { ...DEFAULT_DIMS, s: 4 }, 4, '3.14');
    expect(m.surfaceArea).toBeCloseTo(96, 6);
    expect(m.volume).toBeCloseTo(64, 6);
    expect(m.special.faceDiag).toBeCloseTo(4 * Math.SQRT2, 6);
    expect(m.special.spaceDiag).toBeCloseTo(4 * Math.sqrt(3), 6);
  });

  it('computes Balok 6x4x5 -> L=148, V=120', () => {
    const m = computeSolidMetrics('balok', DEFAULT_DIMS, 4, '3.14');
    expect(m.surfaceArea).toBeCloseTo(148, 6);
    expect(m.volume).toBeCloseTo(120, 6);
  });

  it('computes Prisma segitiga a=6, t=10 -> V = 9*sqrt(3)*10', () => {
    const m = computeSolidMetrics('prisma', { ...DEFAULT_DIMS, a: 6, t: 10 }, 3, '3.14');
    const expectedBase = (3 * 36) / (4 * Math.tan(Math.PI / 3));
    expect(expectedBase).toBeCloseTo(9 * Math.sqrt(3), 6);
    expect(m.volume).toBeCloseTo(9 * Math.sqrt(3) * 10, 5);
    expect(m.surfaceArea).toBeCloseTo(2 * expectedBase + 18 * 10, 5);
  });

  it('computes Limas segiempat a=6, t=4 -> ts=5, L=96, V=48', () => {
    const m = computeSolidMetrics('limas', { ...DEFAULT_DIMS, a: 6, t: 4 }, 4, '3.14');
    expect(m.special.slantFaceHeight).toBeCloseTo(5, 6);
    expect(m.surfaceArea).toBeCloseTo(96, 6);
    expect(m.volume).toBeCloseTo(48, 6);
  });

  it('computes Tabung r=7, t=10 with pi=22/7 -> L=748, V=1540', () => {
    const m = computeSolidMetrics('tabung', { ...DEFAULT_DIMS, r: 7, t: 10 }, 4, '22/7');
    expect(m.surfaceArea).toBeCloseTo(748, 5);
    expect(m.volume).toBeCloseTo(1540, 5);
  });

  it('computes Bola r=7 with pi=22/7 -> L=616, V=1437.33 and symbolic pi formatting', () => {
    const m = computeSolidMetrics('bola', { ...DEFAULT_DIMS, r: 7 }, 4, '22/7');
    expect(m.surfaceArea).toBeCloseTo(616, 5);
    expect(m.volume).toBeCloseTo((4 / 3) * (22 / 7) * 343, 4);
    expect(formatPiMeasure(196, 'pi', 'cm^2')).toBe('196π cm^2');
  });

  it('ensures faceBreakdown sum equals total surfaceArea for every solid', () => {
    for (const s of ['kubus', 'balok', 'prisma', 'limas', 'tabung', 'kerucut', 'bola'] as const) {
      const m = computeSolidMetrics(s, DEFAULT_DIMS, 5, '3.14');
      const sum = m.faceBreakdown.reduce((acc, f) => acc + f.totalArea, 0);
      expect(sum).toBeCloseTo(m.surfaceArea, 5);
    }
  });
});

describe('solidEngine — Modul 3 & 4A: Archimedes Pouring & PRD JSON Scale Factor', () => {
  it('matches PRD JSON schema: Kerucut r=6, t=8, pi=3.14 -> s=10, L=301.44, V=301.44, k=2 => L=1205.76, V=2411.52', () => {
    const res = computeScaleComparison('kerucut', { ...DEFAULT_DIMS, r: 6, t: 8 }, 4, 2, '3.14');
    expect(res.original.special.slant).toBeCloseTo(10, 6);
    expect(res.original.surfaceArea).toBeCloseTo(301.44, 2);
    expect(res.original.volume).toBeCloseTo(301.44, 2);

    expect(res.scaled.special.radius).toBe(12);
    expect(res.scaled.special.height).toBe(16);
    expect(res.scaled.special.slant).toBeCloseTo(20, 6);
    expect(res.scaled.surfaceArea).toBeCloseTo(1205.76, 2);
    expect(res.scaled.volume).toBeCloseTo(2411.52, 2);

    expect(res.multipliers).toEqual({ linear: 2, areaK2: 4, volumeK3: 8 });
  });

  it('proves k^2 area & k^3 volume scaling for non-integer k=1.5 across all solids', () => {
    const k = 1.5;
    for (const s of ['kubus', 'balok', 'prisma', 'limas', 'tabung', 'kerucut', 'bola'] as const) {
      const comp = computeScaleComparison(s, DEFAULT_DIMS, 6, k, '3.14');
      expect(comp.scaled.surfaceArea / comp.original.surfaceArea).toBeCloseTo(k * k, 4);
      expect(comp.scaled.volume / comp.original.volume).toBeCloseTo(k * k * k, 4);
    }
  });

  it('solves hemisphere spherical cap fill height accurately', () => {
    const r = 3;
    const coneV = (1 / 3) * Math.PI * r * r * r;
    const h1 = hemisphereFillHeight(r, coneV);
    const h2 = hemisphereFillHeight(r, 2 * coneV);
    expect(h1).toBeGreaterThan(0);
    expect(h1).toBeLessThan(r);
    const checkV1 = (Math.PI * h1 * h1 * (3 * r - h1)) / 3;
    expect(checkV1).toBeCloseTo(coneV, 4);
    expect(h2).toBeCloseTo(r, 4);
    expect(pourFraction(2)).toBeCloseTo(2 / 3, 6);
  });
});

describe('solidEngine — Modul 4B: 5 Real-World Scenarios', () => {
  it('computes lidless vs closed packaging carton area and cost', () => {
    const closed = computePackaging({ shape: 'balok', p: 20, l: 10, t: 5, lidless: false, costPerCm2: 10 });
    const lidless = computePackaging({ shape: 'balok', p: 20, l: 10, t: 5, lidless: true, costPerCm2: 10 });
    expect(closed.cartonAreaCm2).toBe(700);
    expect(lidless.cartonAreaCm2).toBe(500);
    expect(closed.volumeMl).toBe(1000);
    expect(lidless.totalCostIDR).toBe(5000);
  });

  it('computes tent fabric (no floor) & pyramid roof tiles accurately', () => {
    const tent = computeTentRoof({ mode: 'tenda', b: 120, h: 80, p: 200, s: 600, t: 400 });
    expect(tent.slantCm).toBeCloseTo(100, 5);
    expect(tent.fabricAreaCm2).toBeCloseTo(2 * 100 * 200 + 2 * (0.5 * 120 * 80), 4);

    const roof = computeTentRoof({ mode: 'atap', b: 120, h: 80, p: 200, s: 600, t: 400 });
    expect(roof.slantCm).toBeCloseTo(500, 5);
    expect(roof.fabricAreaM2).toBeCloseTo(60, 4);
  });

  it('computes water tank liters & partial fill height', () => {
    const tank = computeTank({ mode: 'tandon', r: 70, t: 100, dome: false, fillPct: 50, piMode: '22/7' });
    expect(tank.totalLiters).toBeCloseTo(1540, 4);
    expect(tank.waterLiters).toBeCloseTo(770, 4);
    expect(tank.waterHeightCm).toBe(50);
  });

  it('computes party hat slant/selimut and ice cream cone+hemisphere volume', () => {
    const treat = computeConeTreat({ mode: 'eskrim', r: 3, t: 4, piMode: '3.14' });
    expect(treat.slantCm).toBeCloseTo(5, 6);
    expect(treat.selimutAreaCm2).toBeCloseTo(47.1, 4);
    expect(treat.totalVolumeCm3).toBeCloseTo(37.68 + 56.52, 2);
  });

  it('proves empty space fraction inside snug cylinder with 1 or 3 balls is always exactly 1/3', () => {
    const b1 = computeBallsInTube({ r: 3.3, count: 1, piMode: '3.14' });
    const b3 = computeBallsInTube({ r: 3.3, count: 3, piMode: '3.14' });
    expect(b1.emptyFraction).toBeCloseTo(1 / 3, 6);
    expect(b3.emptyFraction).toBeCloseTo(1 / 3, 6);
    expect(b3.tubeHeightCm).toBeCloseTo(19.8, 5);
  });
});
