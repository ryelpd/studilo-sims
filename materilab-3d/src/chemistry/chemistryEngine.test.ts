import { describe, expect, it } from 'vitest';
import {
  countElementsInCompound,
  DAILY_COMPOUNDS,
  evaluateImpactMetrics,
  evaluateMixture,
  evaluateQuickTest,
  evaluateSeparation,
} from './chemistryEngine';

describe('MateriLab 3D Chemistry & Separation Engine (TP 1-6)', () => {
  it('verifies locked vs separable behavior under magnet and heat tests (TP 1)', () => {
    const magMix = evaluateQuickTest('campuran', 'besi_belerang', 'magnet');
    expect(magMix.separated).toBe(true);
    expect(magMix.magneticPull).toBe(true);

    const magComp = evaluateQuickTest('senyawa', 'NaCl', 'magnet');
    expect(magComp.separated).toBe(false);
    expect(magComp.magneticPull).toBe(false);

    const heatSaltWater = evaluateQuickTest('campuran', 'air_garam', 'heat');
    expect(heatSaltWater.separated).toBe(true);
    expect(heatSaltWater.evaporatesSolvent).toBe(true);

    const heatPureWater = evaluateQuickTest('senyawa', 'H2O', 'heat');
    expect(heatPureWater.separated).toBe(false);
  });

  it('matches exact atomic stoichiometry on all 6 daily compounds (TP 2)', () => {
    const h2o = countElementsInCompound(DAILY_COMPOUNDS.H2O);
    expect(h2o.H.count).toBe(2);
    expect(h2o.O.count).toBe(1);

    const nacl = countElementsInCompound(DAILY_COMPOUNDS.NaCl);
    expect(nacl.Na.count).toBe(nacl.Cl.count);

    const co2 = countElementsInCompound(DAILY_COMPOUNDS.CO2);
    expect(co2.C.count).toBe(1);
    expect(co2.O.count).toBe(2);

    const sugar = countElementsInCompound(DAILY_COMPOUNDS.C12H22O11);
    expect(sugar.C.count).toBe(12);
    expect(sugar.H.count).toBe(22);
    expect(sugar.O.count).toBe(11);

    const soda = countElementsInCompound(DAILY_COMPOUNDS.NaHCO3);
    expect(soda.Na.count).toBe(1);
    expect(soda.H.count).toBe(1);
    expect(soda.C.count).toBe(1);
    expect(soda.O.count).toBe(3);

    const vinegar = countElementsInCompound(DAILY_COMPOUNDS.CH3COOH);
    expect(vinegar.C.count).toBe(2);
    expect(vinegar.H.count).toBe(4);
    expect(vinegar.O.count).toBe(2);
  });

  it('classifies solutions, saturation limit, colloids (Tyndall), and suspensions accurately (TP 3-4)', () => {
    const saltUnsat = evaluateMixture('air', 'garam', 3, true, 0);
    expect(saltUnsat.classification).toBe('homogen');
    expect(saltUnsat.isSaturated).toBe(false);
    expect(saltUnsat.tyndallEffect).toBe('negatif');

    const saltSat = evaluateMixture('air', 'garam', 9, true, 120);
    expect(saltSat.isSaturated).toBe(true);
    expect(saltSat.sedimentLevel).toBeGreaterThan(0);

    const milk = evaluateMixture('air', 'susu', 4, true, 300);
    expect(milk.classification).toBe('koloid');
    expect(milk.tyndallEffect).toBe('positif_kuat');
    expect(milk.sedimentLevel).toBe(0);

    const sand = evaluateMixture('air', 'pasir', 4, false, 240);
    expect(sand.classification).toBe('heterogen');
    expect(sand.sedimentLevel).toBeGreaterThan(0.5);

    const oilWater = evaluateMixture('air', 'minyak_goreng', 3, false, 180);
    expect(oilWater.classification).toBe('heterogen');
    expect(oilWater.phaseSeparation).toBeGreaterThan(0.7);
  });

  it('evaluates all 5 separation methods including incompatible saltwater filtration (TP 5)', () => {
    expect(evaluateSeparation('air_berpasir', 'filtrasi').effective).toBe(true);

    const saltFilt = evaluateSeparation('air_laut', 'filtrasi');
    expect(saltFilt.effective).toBe(false);
    expect(saltFilt.microExplanation.toLowerCase()).toContain('pori');

    expect(evaluateSeparation('air_laut', 'evaporasi').effective).toBe(true);
    const alcDist = evaluateSeparation('air_alkohol', 'destilasi');
    expect(alcDist.effective).toBe(true);
    expect(alcDist.targetTempC).toBe(78);

    expect(evaluateSeparation('tinta_spidol', 'kromatografi').effective).toBe(true);
    expect(evaluateSeparation('besi_pasir', 'magnetik').effective).toBe(true);
  });

  it('computes environmental impact & mitigation quality scores cleanly (TP 6)', () => {
    const polluted = evaluateImpactMetrics('limbah_sungai', 0.9, 0.05);
    const mitigated = evaluateImpactMetrics('limbah_sungai', 0.9, 0.95);
    expect(mitigated.qualityScorePct).toBeGreaterThan(polluted.qualityScorePct);
    expect(polluted.statusColor).toBe('rose');
    expect(mitigated.statusColor).toBe('emerald');
  });
});
