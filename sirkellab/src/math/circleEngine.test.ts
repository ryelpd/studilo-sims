import { describe, expect, it } from 'vitest';
import {
  computeAnatomyMetrics,
  computeBicycleScenario,
  computeGardenPathScenario,
  computePizzaCompareScenario,
  computeProportionMetrics,
  computeRollMetrics,
  computeSectorRearrangement,
  computeWiperClockScenario,
  formatIDR,
  formatPiMeasure,
  snapAngleIfClose,
} from './circleEngine';

describe('circleEngine — Modul 1: Anatomi & Unsur Lingkaran', () => {
  it('computes exact chord, apothem, sector, and segment areas for 90 deg quarter-circle', () => {
    const res = computeAnatomyMetrics({
      centerX: 0,
      centerY: 0,
      radiusCm: 10,
      angleADeg: 0,
      angleBDeg: 90,
      radiusArmDeg: 45,
      piMode: '3.14',
    });

    expect(res.diameterCm).toBe(20);
    expect(res.minorSweepDeg).toBeCloseTo(90, 5);
    expect(res.majorSweepDeg).toBeCloseTo(270, 5);
    expect(res.chordCm).toBeCloseTo(10 * Math.SQRT2, 5);
    expect(res.apothemCm).toBeCloseTo(10 * Math.SQRT1_2, 5);
    expect(res.sectorAreaCm2).toBeCloseTo(78.5, 4);
    expect(res.segmentAreaCm2).toBeCloseTo(78.5 - 50, 4);
    expect(res.isChordDiameter).toBe(false);
  });

  it('auto-detects chord becoming diameter when endpoints are 180 deg apart', () => {
    const res = computeAnatomyMetrics({
      centerX: 2,
      centerY: -1,
      radiusCm: 14,
      angleADeg: 20,
      angleBDeg: 200,
      radiusArmDeg: 90,
      piMode: '22/7',
    });

    expect(res.isChordDiameter).toBe(true);
    expect(res.chordCm).toBeCloseTo(28, 4);
    expect(res.apothemCm).toBeCloseTo(0, 4);
  });

  it('ensures apothem unit vector is strictly orthogonal to chord unit vector', () => {
    const res = computeAnatomyMetrics({
      centerX: 0,
      centerY: 0,
      radiusCm: 12,
      angleADeg: 35,
      angleBDeg: 145,
      radiusArmDeg: 0,
      piMode: 'pi',
    });

    const dot =
      res.apothemUnitVec.x * res.chordUnitVec.x + res.apothemUnitVec.y * res.chordUnitVec.y;
    expect(Math.abs(dot)).toBeLessThan(1e-6);
  });
});

describe('circleEngine — Modul 2: Keliling (pi) & Pembuktian Luas', () => {
  it('computes exact circumference = 44 cm for d = 14 cm with pi = 22/7', () => {
    const res = computeRollMetrics(14, 1, '22/7');
    expect(res.circumferenceSelectedCm).toBeCloseTo(44, 6);
    expect(res.unrolledLengthSelectedCm).toBeCloseTo(44, 6);
    expect(res.wheelAngleRad).toBeCloseTo(Math.PI * 2, 6);
    expect(res.ratioKd).toBeCloseTo(Math.PI, 8);
    expect(res.isMultipleOf7).toBe(true);
  });

  it('arranges n = 16 sectors into balanced interlocking top & bottom halves with pi*r x r dimensions', () => {
    const res = computeSectorRearrangement(10, 16, 1, '3.14');
    expect(res.pieces).toHaveLength(16);
    expect(res.arrangedLengthCm).toBeCloseTo(31.4, 5);
    expect(res.arrangedWidthCm).toBe(10);
    expect(res.areaCm2).toBeCloseTo(314, 5);

    const topPieces = res.pieces.filter((p) => p.group === 'top');
    const botPieces = res.pieces.filter((p) => p.group === 'bottom');
    expect(topPieces).toHaveLength(8);
    expect(botPieces).toHaveLength(8);

    // Every top piece apex sits at +r/2, bottom piece apex sits at -r/2
    for (const p of topPieces) expect(p.apexY).toBeCloseTo(5, 5);
    for (const p of botPieces) expect(p.apexY).toBeCloseTo(-5, 5);
  });

  it('reduces perimeter curviness error as n increases from 4 to 64', () => {
    const low = computeSectorRearrangement(10, 4, 1, 'pi');
    const high = computeSectorRearrangement(10, 64, 1, 'pi');
    expect(high.curvinessErrorPct).toBeLessThan(low.curvinessErrorPct);
    expect(high.curvinessErrorPct).toBeLessThan(0.2);
  });
});

describe('circleEngine — Modul 3: Proporsi Sudut Pusat, Busur & Juring', () => {
  it('matches PRD JSON example: r = 14 cm, theta = 90 deg, pi = 22/7 => K=88, L=616, arc=22, sector=154', () => {
    const res = computeProportionMetrics({
      radiusCm: 14,
      theta1Deg: 90,
      theta2Deg: 45,
      compareTwoSectors: true,
      piMode: '22/7',
    });

    expect(res.circumferenceCm).toBeCloseTo(88, 6);
    expect(res.totalAreaCm2).toBeCloseTo(616, 6);
    expect(res.arc1Cm).toBeCloseTo(22, 6);
    expect(res.sectorArea1Cm2).toBeCloseTo(154, 6);
    expect(res.ratio1).toBeCloseTo(0.25, 6);

    // Proves theta1/theta2 === arc1/arc2 === area1/area2
    expect(res.angleRatio12).toBeCloseTo(res.arcRatio12, 6);
    expect(res.arcRatio12).toBeCloseTo(res.areaRatio12, 6);
    expect(res.angleRatio12).toBeCloseTo(2, 6);
  });

  it('snaps near special angles and preserves exact pi symbolic formatting', () => {
    expect(snapAngleIfClose(89)).toBe(90);
    expect(snapAngleIfClose(122)).toBe(120);
    expect(formatPiMeasure(14, 'pi', 'cm')).toBe('14π cm');
  });
});

describe('circleEngine — Modul 4: Sandbox Masalah Nyata', () => {
  it('computes bicycle turns <-> distance consistently', () => {
    const res1 = computeBicycleScenario({
      radiusCm: 35,
      turns: 100,
      targetDistanceM: 220,
      solveMode: 'from_turns',
      piMode: '22/7',
    });
    expect(res1.circumferenceCm).toBeCloseTo(220, 5);
    expect(res1.effectiveDistanceM).toBeCloseTo(220, 5);

    const res2 = computeBicycleScenario({
      radiusCm: 35,
      turns: 10,
      targetDistanceM: 440,
      solveMode: 'from_distance',
      piMode: '22/7',
    });
    expect(res2.effectiveTurns).toBeCloseTo(200, 5);
  });

  it('matches PRD Garden Path preset: r1=7m, w=3.5m, cost=120000, pi=22/7 => area=192.5 m2, cost=Rp23.100.000', () => {
    const res = computeGardenPathScenario({
      innerRadiusM: 7,
      pathWidthM: 3.5,
      costPerM2: 120000,
      piMode: '22/7',
    });

    expect(res.outerRadiusM).toBeCloseTo(10.5, 6);
    expect(res.pathAreaM2).toBeCloseTo(192.5, 5);
    expect(res.totalCostIDR).toBe(23100000);
    expect(formatIDR(res.totalCostIDR)).toBe('Rp23.100.000');
  });

  it('proves 2x pizza diameter yields 4x pizza area', () => {
    const res = computePizzaCompareScenario({
      diamACm: 20,
      diamBCm: 40,
      slicesA: 8,
      slicesB: 8,
      priceA: 60000,
      priceB: 120000,
      piMode: '3.14',
    });

    expect(res.diameterRatioBtoA).toBeCloseTo(2, 6);
    expect(res.areaRatioBtoA).toBeCloseTo(4, 6);
    expect(res.betterValue).toBe('B');
  });

  it('computes wiper annulus-sector and clock full-sector cleanly', () => {
    const wiper = computeWiperClockScenario({
      subMode: 'wiper',
      outerLengthCm: 42,
      unwipedArmCm: 14,
      sweepAngleDeg: 120,
      piMode: '22/7',
    });
    expect(wiper.bladeActiveCm).toBe(28);
    expect(wiper.tipArcCm).toBeCloseTo(88, 5);
    expect(wiper.sweptAreaCm2).toBeCloseTo(1642.6667, 2);

    const clock = computeWiperClockScenario({
      subMode: 'clock',
      outerLengthCm: 21,
      unwipedArmCm: 10,
      sweepAngleDeg: 90,
      piMode: '22/7',
    });
    expect(clock.innerRadiusCm).toBe(0);
    expect(clock.tipArcCm).toBeCloseTo(33, 5);
  });
});
