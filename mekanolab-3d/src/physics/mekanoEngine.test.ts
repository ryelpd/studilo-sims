import { describe, expect, it } from 'vitest';
import {
  computeEnergyChain,
  computeInclinedPlaneMA,
  computeLeverBalance,
  computeMechanicalEnergy,
  computePhotosynthesis,
  computePowerComparison,
  computePulleyMA,
  computeWorkScenario,
  SIMPLE_MACHINE_CATALOG,
} from './mekanoEngine';

describe('mekanoEngine — Usaha & Daya (TP 1–4)', () => {
  it('computes horizontal push work W = (F - f) * s accurately', () => {
    const res = computeWorkScenario({
      scenario: 'dorong_kotak',
      pushForceN: 120,
      angleDeg: 0,
      frictionN: 20,
      massKg: 10,
      distanceM: 8,
    });
    expect(res.netForceN).toBe(100);
    expect(res.workJ).toBe(800);
    expect(res.isZeroWork).toBe(false);
  });

  it('computes angled suitcase pulling work W = (F*cos(theta) - f) * s', () => {
    const res = computeWorkScenario({
      scenario: 'tarik_koper',
      pushForceN: 100,
      angleDeg: 60,
      frictionN: 10,
      massKg: 12,
      distanceM: 5,
    });
    expect(res.effectiveForceN).toBeCloseTo(50, 1);
    expect(res.netForceN).toBeCloseTo(40, 1);
    expect(res.workJ).toBeCloseTo(200, 1);
  });

  it('returns zero work for pushing wall (s = 0) and carrying book horizontally (F perp s)', () => {
    const wall = computeWorkScenario({
      scenario: 'dorong_tembok',
      pushForceN: 180,
      angleDeg: 0,
      frictionN: 0,
      massKg: 20,
      distanceM: 12,
    });
    expect(wall.actualDistanceM).toBe(0);
    expect(wall.workJ).toBe(0);
    expect(wall.isZeroWork).toBe(true);

    const book = computeWorkScenario({
      scenario: 'bawa_buku',
      pushForceN: 50,
      angleDeg: 0,
      frictionN: 0,
      massKg: 2,
      distanceM: 10,
    });
    expect(book.appliedAngleDeg).toBe(90);
    expect(book.workJ).toBe(0);
    expect(book.isZeroWork).toBe(true);
  });

  it('returns zero work when push force does not exceed friction', () => {
    const res = computeWorkScenario({
      scenario: 'dorong_kotak',
      pushForceN: 25,
      angleDeg: 0,
      frictionN: 40,
      massKg: 10,
      distanceM: 5,
    });
    expect(res.netForceN).toBe(0);
    expect(res.workJ).toBe(0);
    expect(res.isZeroWork).toBe(true);
  });

  it('shows identical work W = mgh and double power P when time is halved', () => {
    const res = computePowerComparison({
      massKg: 10,
      heightM: 4,
      timeSlowS: 8,
      timeFastS: 4,
      gravity: 10,
    });
    expect(res.workJ).toBe(400);
    expect(res.powerSlowW).toBe(50);
    expect(res.powerFastW).toBe(100);
    expect(res.powerRatio).toBe(2);
  });
});

describe('mekanoEngine — Energi & Fotosintesis (TP 5–7)', () => {
  it('validates compatible vs incompatible energy conversion chains', () => {
    const valid = computeEnergyChain('matahari', 'panel_surya', 'lampu');
    expect(valid.compatible).toBe(true);
    expect(valid.usefulPowerW).toBeGreaterThan(0);
    expect(valid.usefulPowerW + valid.heatLossW).toBe(valid.inputPowerW);

    const invalid = computeEnergyChain('angin', 'panel_surya', 'kipas');
    expect(invalid.compatible).toBe(false);
    expect(invalid.usefulPowerW).toBe(0);
  });

  it('conserves total mechanical energy Em = Ep + Ek + Thermal with and without friction', () => {
    const idealTop = computeMechanicalEnergy({
      arena: 'skate_ramp',
      massKg: 10,
      initialHeightM: 5,
      gravity: 10,
      phase01: 0,
      frictionOn: false,
    });
    expect(idealTop.epJ).toBe(500);
    expect(idealTop.ekJ).toBe(0);
    expect(idealTop.emJ).toBe(500);

    const idealBottom = computeMechanicalEnergy({
      arena: 'skate_ramp',
      massKg: 10,
      initialHeightM: 5,
      gravity: 10,
      phase01: 0.25,
      frictionOn: false,
    });
    expect(idealBottom.epJ).toBe(0);
    expect(idealBottom.ekJ).toBe(500);
    expect(idealBottom.speedMs).toBeCloseTo(10, 1);

    const damped = computeMechanicalEnergy({
      arena: 'bandul',
      massKg: 4,
      initialHeightM: 5,
      gravity: 10,
      phase01: 0.25,
      frictionOn: true,
      decayCycles: 2,
    });
    expect(damped.thermalJ).toBeGreaterThan(0);
    expect(damped.emJ).toBeCloseTo(200, 1);
  });

  it('follows Blackman limiting factor and zero glucose in darkness for photosynthesis', () => {
    const dark = computePhotosynthesis({ lightPct: 0, waterPct: 90, co2Pct: 90 });
    expect(dark.isDark).toBe(true);
    expect(dark.ratePct).toBe(0);
    expect(dark.glucoseRate).toBe(0);

    const limited = computePhotosynthesis({ lightPct: 80, waterPct: 35, co2Pct: 75 });
    expect(limited.isDark).toBe(false);
    expect(limited.ratePct).toBe(35);
    expect(limited.limitingFactor).toContain('Air');
  });
});

describe('mekanoEngine — Pesawat Sederhana & Lab KM (TP 8–9)', () => {
  it('covers all 4 simple machine stations in catalog', () => {
    const stations = new Set(SIMPLE_MACHINE_CATALOG.map((item) => item.station));
    expect(stations.size).toBe(4);
    expect(SIMPLE_MACHINE_CATALOG.length).toBeGreaterThanOrEqual(14);
  });

  it('computes lever equilibrium w*lb = F*lk and KM = lk/lb', () => {
    const balanced = computeLeverBalance({
      loadWeightN: 60,
      loadArmCm: 20,
      effortArmCm: 60,
      appliedEffortN: 20,
    });
    expect(balanced.loadTorqueNcm).toBe(1200);
    expect(balanced.effortTorqueNcm).toBe(1200);
    expect(balanced.requiredEffortN).toBe(20);
    expect(balanced.mechanicalAdvantage).toBe(3);
    expect(balanced.isBalanced).toBe(true);
    expect(balanced.tiltDeg).toBe(0);

    const unbalanced = computeLeverBalance({
      loadWeightN: 60,
      loadArmCm: 30,
      effortArmCm: 60,
      appliedEffortN: 15,
    });
    expect(unbalanced.isBalanced).toBe(false);
    expect(unbalanced.tiltDeg).toBeGreaterThan(0);
  });

  it('computes inclined plane ideal MA = s/h and higher effort with friction', () => {
    const ideal = computeInclinedPlaneMA({
      loadWeightN: 100,
      lengthM: 4,
      heightM: 1,
      frictionCoeff: 0,
    });
    expect(ideal.idealMA).toBe(4);
    expect(ideal.actualEffortN).toBe(25);

    const rough = computeInclinedPlaneMA({
      loadWeightN: 100,
      lengthM: 4,
      heightM: 1,
      frictionCoeff: 0.2,
    });
    expect(rough.actualEffortN).toBeGreaterThan(ideal.actualEffortN);
    expect(rough.actualMA).toBeLessThan(ideal.idealMA);
  });

  it('computes pulley mechanical advantage and rope work conservation for KM 1..4', () => {
    const p1 = computePulleyMA(120, 'tetap', 1.5);
    expect(p1.km).toBe(1);
    expect(p1.effortN).toBe(120);
    expect(p1.ropePulledM).toBe(1.5);

    const p2 = computePulleyMA(120, 'bebas', 1.5);
    expect(p2.km).toBe(2);
    expect(p2.effortN).toBe(60);
    expect(p2.ropePulledM).toBe(3.0);
    expect(p2.workEffortJ).toBe(p2.workLoadJ);

    const p4 = computePulleyMA(120, 'majemuk_4', 1.5);
    expect(p4.km).toBe(4);
    expect(p4.effortN).toBe(30);
    expect(p4.ropePulledM).toBe(6.0);
    expect(p4.workEffortJ).toBe(p4.workLoadJ);
  });
});
