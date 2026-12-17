import { AVATARS } from '../data/ratioData';
import type { CafeMixEvaluation } from '../types/ratio';

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function simplifyRatio(a: number, b: number) {
  const safeA = Math.max(1, Math.round(a));
  const safeB = Math.max(1, Math.round(b));
  const factor = gcd(safeA, safeB);
  return {
    a: safeA,
    b: safeB,
    gcdFactor: factor,
    simpleA: safeA / factor,
    simpleB: safeB / factor,
    whole: safeA + safeB,
  };
}

/**
 * Evaluates Modul 2 Kafe Takar 3D: comparing student (syrup : water) against reference (2 : 3).
 */
export function evaluateCafeMix(
  syrup: number,
  water: number,
  refSyrup = 2,
  refWater = 3
): CafeMixEvaluation {
  const s = Math.max(1, Math.round(syrup));
  const w = Math.max(1, Math.round(water));
  const refRatio = refSyrup / refWater;
  const studentRatio = s / w;
  const refSweetnessPct = Math.round((refSyrup / (refSyrup + refWater)) * 100);
  const sweetnessPct = Math.round((s / (s + w)) * 100);

  const isEquivalent = s * refWater === w * refSyrup;
  const scaleMultiplier = isEquivalent ? Number((s / refSyrup).toFixed(2)) : null;

  if (isEquivalent) {
    return {
      syrup: s,
      water: w,
      refSyrup,
      refWater,
      status: 'equivalent',
      avatarPath: AVATARS.pasSenang,
      avatarMessage: 'Pas! Rasio senilai — rasa & warna 100% sama dengan patokan.',
      sweetnessPct,
      refSweetnessPct,
      scaleMultiplier,
    };
  }

  if (studentRatio > refRatio) {
    return {
      syrup: s,
      water: w,
      refSyrup,
      refWater,
      status: 'too_sweet',
      avatarPath: AVATARS.terlaluManis,
      avatarMessage: 'Wah, jadi terlalu manis & pekat! Penambahan tidak menjaga rasio.',
      sweetnessPct,
      refSweetnessPct,
      scaleMultiplier: null,
    };
  }

  return {
    syrup: s,
    water: w,
    refSyrup,
    refWater,
    status: 'too_watery',
    avatarPath: AVATARS.hambarEncer,
    avatarMessage: 'Terlalu encer / hambar! Air terlalu banyak dibanding sirup.',
    sweetnessPct,
    refSweetnessPct,
    scaleMultiplier: null,
  };
}

export function buildRatioTable(baseA: number, baseB: number) {
  const simp = simplifyRatio(baseA, baseB);
  return [1, 2, 3, 4, 5].map((k) => ({
    multiplier: k,
    a: simp.simpleA * k,
    b: simp.simpleB * k,
  }));
}
