import { describe, expect, it } from 'vitest';
import {
  CLARIFICATION_CARDS,
  CONSERVATION_HOTSPOTS,
  CYCLE_STAGES,
  WATER_PORTION_STEPS,
  computeConservationSummary,
  computeCycleRates,
  computeDroughtTimeline,
  computeHumanImpact,
  dropletPosition,
  stageFromPhase,
} from './hydrology';

describe('TirtaLab 3D Hydrology & Conservation Engine', () => {
  it('maps normalized phase 0..1 across all 5 water cycle stages in sequence', () => {
    expect(CYCLE_STAGES).toHaveLength(5);
    expect(stageFromPhase(0.05)).toBe('evaporasi');
    expect(stageFromPhase(0.28)).toBe('transpirasi');
    expect(stageFromPhase(0.45)).toBe('kondensasi');
    expect(stageFromPhase(0.65)).toBe('presipitasi');
    expect(stageFromPhase(0.85)).toBe('infiltrasi');
  });

  it('increases evaporation and rain rates when sun intensity and wind speed increase', () => {
    const coolCalm = computeCycleRates(20, 15);
    const hotWindy = computeCycleRates(95, 85);
    expect(hotWindy.evapRate).toBeGreaterThan(coolCalm.evapRate);
    expect(hotWindy.rainRate).toBeGreaterThan(coolCalm.rainRate);
    expect(hotWindy.aquiferTargetPct).toBeGreaterThan(coolCalm.aquiferTargetPct);
  });

  it('produces a continuous closed 3D trajectory for the tracked droplet', () => {
    const start = dropletPosition(0);
    const end = dropletPosition(0.9999);
    expect(Math.hypot(start[0] - end[0], start[1] - end[1], start[2] - end[2])).toBeLessThan(0.05);
  });

  it('computes realistic infiltration drop, runoff surge, and flood risk under human degradation', () => {
    const healthy = computeHumanImpact({
      forestCover: 'lebat',
      surfaceType: 'berpori',
      riverCleanliness: 'bersih',
      groundwaterExtraction: 'wajar',
      stormActive: true,
    });
    const degraded = computeHumanImpact({
      forestCover: 'gundul',
      surfaceType: 'beton_penuh',
      riverCleanliness: 'penuh_sampah',
      groundwaterExtraction: 'berlebih',
      stormActive: true,
    });

    expect(healthy.infiltrationRatePct + healthy.surfaceRunoffPct).toBe(100);
    expect(degraded.infiltrationRatePct + degraded.surfaceRunoffPct).toBe(100);
    expect(degraded.infiltrationRatePct).toBeLessThan(20);
    expect(degraded.floodDepth).toBeGreaterThan(0.75);
    expect(degraded.aquiferLevelPct).toBeLessThan(healthy.aquiferLevelPct);
    expect(degraded.balanceTone).toBe('bad');
    expect(healthy.balanceTone).toBe('good');
  });

  it('provides 10 balanced clarification cards (5 membantu, 5 merusak)', () => {
    expect(CLARIFICATION_CARDS).toHaveLength(10);
    expect(CLARIFICATION_CARDS.filter((c) => c.kind === 'membantu')).toHaveLength(5);
    expect(CLARIFICATION_CARDS.filter((c) => c.kind === 'merusak')).toHaveLength(5);
  });

  it('splits Earth water accurately to <1% usable freshwater (0.8 mL of 1000 mL)', () => {
    const finalStep = WATER_PORTION_STEPS[WATER_PORTION_STEPS.length - 1];
    const total = finalStep.saltMl + finalStep.iceMl + finalStep.deepGroundMl + finalStep.usableMl;
    expect(total).toBeCloseTo(1000, 1);
    expect(finalStep.usableMl).toBeLessThan(10); // <1%
    expect(finalStep.usableMl).toBeCloseTo(0.8, 1);
  });

  it('shows well depletion under boros mode vs sustained reserves under hemat mode during 12-month drought', () => {
    const hemat = computeDroughtTimeline('hemat');
    const boros = computeDroughtTimeline('boros');
    expect(hemat).toHaveLength(12);
    expect(boros).toHaveLength(12);
    // Peak dry season (October = index 9)
    expect(boros[9].wellWaterPct).toBeLessThan(20);
    expect(hemat[9].wellWaterPct).toBeGreaterThan(50);
    expect(hemat[9].cropHealth).toBeGreaterThan(boros[9].cropHealth);
  });

  it('aggregates daily liter savings and gallon equivalents across home and school hotspots', () => {
    expect(CONSERVATION_HOTSPOTS.filter((h) => h.site === 'rumah').length).toBeGreaterThanOrEqual(5);
    expect(CONSERVATION_HOTSPOTS.filter((h) => h.site === 'sekolah').length).toBeGreaterThanOrEqual(5);

    const summary = computeConservationSummary(['home_teeth_tap', 'school_wudu_tap'], {
      home_teeth_tap: 'Setiap Hari',
      school_wudu_tap: 'Setiap Hari Sekolah',
    });
    expect(summary.dailyLiters).toBe(22);
    expect(summary.homeFixedCount).toBe(1);
    expect(summary.schoolFixedCount).toBe(1);
    expect(summary.weeklyGallons).toBeCloseTo((22 * 7) / 19, 1);
  });
});
