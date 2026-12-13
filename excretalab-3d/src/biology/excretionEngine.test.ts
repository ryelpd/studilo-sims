import { describe, expect, it } from 'vitest';
import {
  computeAlveolarGasExchange,
  computeLifestyleImpact,
  computeSweatThermoregulation,
  computeUrineProduction,
  EXCRETORY_ORGANS,
  NEPHRON_STAGES,
  PATHOLOGY_PRESETS,
} from './excretionEngine';

describe('ExcretaLab 3D Physiology & Pathology Engine (TP 1-7)', () => {
  it('defines all 7 required excretory structures (TP 1-2)', () => {
    expect(Object.keys(EXCRETORY_ORGANS)).toEqual([
      'ginjal',
      'ureter',
      'kandung_kemih',
      'uretra',
      'kulit',
      'paru_paru',
      'hati',
    ]);
  });

  it('increases sweat rate & vasodilation as ambient temperature and activity rise (TP 3)', () => {
    const coolRest = computeSweatThermoregulation(18, 0);
    const hotRun = computeSweatThermoregulation(38, 2);
    expect(hotRun.sweatRateMlHr).toBeGreaterThan(coolRest.sweatRateMlHr * 4);
    expect(hotRun.vasodilation01).toBeGreaterThan(coolRest.vasodilation01);

    const restGas = computeAlveolarGasExchange(0);
    const runGas = computeAlveolarGasExchange(2);
    expect(runGas.co2ExhaleRate).toBeGreaterThan(restGas.co2ExhaleRate * 3);
  });

  it('models all 3 nephron stages and urine factor responses accurately (TP 4)', () => {
    expect(NEPHRON_STAGES.map((s) => s.stage)).toEqual(['filtrasi', 'reabsorpsi', 'augmentasi']);

    const hydratedLowAdh = computeUrineProduction({
      waterIntakeL: 3.2,
      adhLevel01: 0.1,
      ambientTempC: 20,
      saltCaffeine01: 0.1,
      stressAdrenaline01: 0.1,
    });
    const dehydratedHighAdh = computeUrineProduction({
      waterIntakeL: 0.6,
      adhLevel01: 0.9,
      ambientTempC: 37,
      saltCaffeine01: 0.2,
      stressAdrenaline01: 0.1,
    });

    expect(hydratedLowAdh.volumeMlPerDay).toBeGreaterThan(dehydratedHighAdh.volumeMlPerDay * 2);
    expect(dehydratedHighAdh.concentration01).toBeGreaterThan(hydratedLowAdh.concentration01);
    expect(hydratedLowAdh.waterPct + hydratedLowAdh.ureaPct + hydratedLowAdh.saltPct).toBeCloseTo(100, 1);
  });

  it('captures clinical markers for Albuminuria, Diabetes Melitus, and Organ Pathologies (TP 5-6)', () => {
    expect(PATHOLOGY_PRESETS.albuminuria.biuretResult).toContain('Ungu (+)');
    expect(PATHOLOGY_PRESETS.diabetes_melitus.benedictResult).toContain('Merah Bata (+)');
    expect(PATHOLOGY_PRESETS.gagal_ginjal.homeostasis.bloodToxinPct).toBeGreaterThan(80);
    expect(PATHOLOGY_PRESETS.sehat.homeostasis.overallHealthPct).toBeGreaterThan(95);
  });

  it('computes 6-month lifestyle damage vs healthy restoration (TP 7)', () => {
    const unhealthy = computeLifestyleImpact(
      {
        waterL: 0.7,
        holdUrine01: 0.9,
        saltySweetDiet01: 0.85,
        skinHygiene01: 0.2,
        exerciseRest01: 0.2,
        smokePollution01: 0.9,
      },
      6,
    );
    const healthy = computeLifestyleImpact(
      {
        waterL: 2.4,
        holdUrine01: 0,
        saltySweetDiet01: 0.15,
        skinHygiene01: 0.95,
        exerciseRest01: 0.95,
        smokePollution01: 0,
      },
      6,
    );

    expect(healthy.homeostasisScorePct).toBeGreaterThan(85);
    expect(unhealthy.homeostasisScorePct).toBeLessThan(40);
    expect(unhealthy.kidneyDamage01).toBeGreaterThan(healthy.kidneyDamage01);
    expect(unhealthy.lungDamage01).toBeGreaterThan(healthy.lungDamage01);
    expect(unhealthy.recommendations.length).toBeGreaterThanOrEqual(4);
  });
});
