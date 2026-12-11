import { describe, expect, it } from 'vitest';
import {
  archimedes,
  atmosphereAt,
  bloodPressure,
  boylePressureKPa,
  bubbleAtDepth,
  capillaryRiseM,
  hotAirBalloon,
  hydrostatic,
  jetFromHole,
  korotkoff,
  pascal,
  solidPressure,
  submarine,
  TANK,
  uTubeTwoLiquids,
} from './fluidEngine';

describe('tekanan zat padat', () => {
  it('P = F / A and smaller area gives larger pressure', () => {
    const lying = solidPressure(10, 200);
    const standing = solidPressure(10, 50);
    expect(lying.forceN).toBeCloseTo(98);
    expect(lying.pressurePa).toBeCloseTo(4900);
    expect(standing.pressurePa).toBeCloseTo(lying.pressurePa * 4);
    expect(standing.sinkage).toBeGreaterThan(lying.sinkage);
  });
});

describe('hidrostatis', () => {
  it('Ph = ρ g h', () => {
    expect(hydrostatic(1000, 10)).toBeCloseTo(98_000);
    expect(hydrostatic(800, 0.3)).toBeCloseTo(2352);
  });

  it('deeper holes squirt faster; on a stand the deepest jet lands farthest', () => {
    const ranges = TANK.holeHeights.map((y) => jetFromHole(TANK.waterHeight - y, y + TANK.standHeight).range);
    expect(ranges[2]).toBeGreaterThan(ranges[1]);
    expect(ranges[1]).toBeGreaterThan(ranges[0]);
    expect(jetFromHole(0.2, 0.4).speed).toBeCloseTo(Math.sqrt(2 * 9.8 * 0.2));
  });

  it('oil column balances a shorter water column in a U-tube', () => {
    const u = uTubeTwoLiquids(10);
    expect(u.waterAboveInterfaceCm).toBeCloseTo(8);
    expect(u.levelDifferenceCm).toBeCloseTo(2);
  });
});

describe('Pascal', () => {
  it('F1/A1 = F2/A2', () => {
    const r = pascal(100, 5, 500);
    expect(r.f2N).toBeCloseTo(10_000);
    expect(r.f2N / 500).toBeCloseTo(100 / 5);
    expect(r.canLift).toBe(true);
    expect(r.requiredF1N).toBeCloseTo(98);
  });
});

describe('Archimedes', () => {
  it('Fa = wu − wf for a sinking block', () => {
    const r = archimedes('besi', 'air', 1);
    expect(r.buoyancyN).toBeCloseTo(1000 * 9.8 * 125e-6);
    expect(r.weightAirN - r.weightFluidN).toBeCloseTo(r.buoyancyN);
    expect(r.state).toBe('tenggelam');
  });

  it('wood floats with 60 % submerged and the balance goes slack', () => {
    const r = archimedes('kayu', 'air', 1);
    expect(r.state).toBe('terapung');
    expect(r.submerged).toBeCloseTo(0.6);
    expect(r.weightFluidN).toBeCloseTo(0);
    expect(r.slack).toBe(true);
  });

  it('submarine matches the PRD example (65 % ballast in sea water sinks)', () => {
    const s = submarine(65);
    expect(s.massKg).toBeCloseTo(5150);
    expect(s.density).toBeCloseTo(1030);
    expect(s.weightN).toBeCloseTo(50_470);
    expect(s.buoyancyMaxN).toBeCloseTo(50_225);
    expect(s.state).toBe('tenggelam');
    expect(submarine(s.neutralPct).state).toBe('melayang');
    expect(submarine(10).state).toBe('terapung');
  });
});

describe('udara', () => {
  it('Boyle: halving volume doubles pressure', () => {
    expect(boylePressureKPa(30) / boylePressureKPa(60)).toBeCloseTo(2);
    expect(boylePressureKPa(60)).toBeCloseTo(101.325);
  });

  it('standard atmosphere: 76 cmHg at sea level, ≈ 40 cmHg at 5 000 m, water boils lower', () => {
    expect(atmosphereAt(0).pressureCmHg).toBeCloseTo(76, 1);
    expect(atmosphereAt(5000).pressureCmHg).toBeGreaterThan(39);
    expect(atmosphereAt(5000).pressureCmHg).toBeLessThan(42);
    expect(atmosphereAt(0).boilingPointC).toBeCloseTo(100, 0);
    expect(atmosphereAt(5000).boilingPointC).toBeLessThan(85);
  });

  it('hot air rises once it is hot enough', () => {
    expect(hotAirBalloon(20).rises).toBe(false);
    expect(hotAirBalloon(110).rises).toBe(true);
  });

  it('a bubble at 10 m holds half its surface volume', () => {
    expect(bubbleAtDepth(10).volumeRatio).toBeCloseTo(0.5, 1);
  });
});

describe('bio-fluida', () => {
  it('healthy artery reads 120/80; plaque raises pressure and local speed', () => {
    const ok = bloodPressure(0);
    expect(ok.systolic).toBeCloseTo(120);
    expect(ok.diastolic).toBeCloseTo(80);
    expect(ok.category).toBe('Normal');
    const narrow = bloodPressure(70);
    expect(narrow.systolic).toBeGreaterThan(140);
    expect(narrow.speedRatio).toBeGreaterThan(2);
  });

  it('Korotkoff phases follow cuff pressure', () => {
    expect(korotkoff(150, 120, 80)).toBe('tertutup');
    expect(korotkoff(100, 120, 80)).toBe('turbulen');
    expect(korotkoff(60, 120, 80)).toBe('lancar');
  });

  it('capillary rise in a 20 µm xylem vessel is ≈ 0.74 m', () => {
    expect(capillaryRiseM(20)).toBeCloseTo(0.743, 2);
  });
});
