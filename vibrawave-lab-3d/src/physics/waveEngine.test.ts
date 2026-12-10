import { describe, expect, it } from 'vitest';
import {
  classifySoundSpectrum,
  computeAirColumnResonance,
  computeEcho,
  computeOscillationMetrics,
  computePendulum,
  computeRuler,
  computeSonar,
  computeSoundSpeedAir,
  computeSpring,
  computeTuningForkResonance,
  computeWaveKinematics,
  EARTH_GRAVITY,
  MEDIUM_DESCRIPTORS,
  ROOM_MATERIALS,
} from './waveEngine';

describe('VibraWave Lab Physics Engine (TP 1-10)', () => {
  it('computes simple pendulum period T = 2*pi*sqrt(l/g) independent of mass', () => {
    const res = computePendulum(1.0, EARTH_GRAVITY);
    expect(res.period).toBeCloseTo(2 * Math.PI * Math.sqrt(1 / EARTH_GRAVITY), 6);
    expect(res.period * res.frequency).toBeCloseTo(1, 6);

    const longer = computePendulum(4.0, EARTH_GRAVITY);
    expect(longer.period).toBeCloseTo(res.period * 2, 5);
  });

  it('computes spring-mass period T = 2*pi*sqrt(m/k)', () => {
    const res = computeSpring(1.0, 25);
    expect(res.period).toBeCloseTo((2 * Math.PI) / 5, 6);
    expect(res.frequency).toBeCloseTo(5 / (2 * Math.PI), 6);

    const stiffer = computeSpring(1.0, 100);
    expect(stiffer.frequency).toBeCloseTo(res.frequency * 2, 5);
  });

  it('computes ruler cantilever frequency inversely with length squared', () => {
    const shortRuler = computeRuler(10);
    const longRuler = computeRuler(20);
    expect(shortRuler.frequency).toBeCloseTo(longRuler.frequency * 4, 5);
  });

  it('computes cycle metrics T = t/n and f = n/t', () => {
    const zero = computeOscillationMetrics(0, 10);
    expect(zero).toEqual({ period: 0, frequency: 0 });

    const m = computeOscillationMetrics(10, 20);
    expect(m.period).toBeCloseTo(2, 6);
    expect(m.frequency).toBeCloseTo(0.5, 6);
  });

  it('computes wave kinematics v = lambda * f', () => {
    const k = computeWaveKinematics(2.5, 10);
    expect(k.period).toBeCloseTo(0.4, 6);
    expect(k.wavelength).toBeCloseTo(4.0, 6);
    expect(k.wavelength * (1 / k.period)).toBeCloseTo(10, 6);
  });

  it('orders medium speeds: besi > air > udara', () => {
    expect(MEDIUM_DESCRIPTORS.besi.speedMs).toBeGreaterThan(MEDIUM_DESCRIPTORS.air.speedMs);
    expect(MEDIUM_DESCRIPTORS.air.speedMs).toBeGreaterThan(MEDIUM_DESCRIPTORS.udara.speedMs);
  });

  it('classifies infrasonik, audiosonik, and ultrasonik boundary frequencies cleanly', () => {
    expect(classifySoundSpectrum(19.9).zone).toBe('infrasonik');
    expect(classifySoundSpectrum(20).zone).toBe('audiosonik');
    expect(classifySoundSpectrum(20000).zone).toBe('audiosonik');
    expect(classifySoundSpectrum(20001).zone).toBe('ultrasonik');
  });

  it('computes tuning fork resonance peaking at exact frequency match', () => {
    const exact = computeTuningForkResonance(440, 440);
    expect(exact.isResonant).toBe(true);
    expect(exact.couplingRatio).toBe(1);
    expect(exact.sympatheticAmplitude).toBe(1);

    const mismatched = computeTuningForkResonance(440, 512);
    expect(mismatched.isResonant).toBe(false);
    expect(mismatched.sympatheticAmplitude).toBeLessThan(0.25);
  });

  it('computes closed-end air column harmonics L = (2n-1)*lambda/4', () => {
    // At 340 Hz and v = 340 m/s, lambda = 100 cm => L1 = 25 cm, L2 = 75 cm, L3 = 125 cm
    const peak1 = computeAirColumnResonance(340, 25, 340);
    expect(peak1.wavelengthCm).toBeCloseTo(100, 4);
    expect(peak1.harmonicsCm[0]).toBeCloseTo(25, 4);
    expect(peak1.harmonicsCm[1]).toBeCloseTo(75, 4);
    expect(peak1.activeHarmonic).toBe(1);
    expect(peak1.resonanceIntensity).toBeCloseTo(1, 4);

    const offNode = computeAirColumnResonance(340, 50, 340);
    expect(offNode.activeHarmonic).toBeNull();
    expect(offNode.resonanceIntensity).toBeLessThan(0.2);
  });

  it('computes temperature-dependent speed of sound in air and echo timing', () => {
    expect(computeSoundSpeedAir(0)).toBeCloseTo(331, 6);
    expect(computeSoundSpeedAir(20)).toBeCloseTo(343, 6);

    const echo = computeEcho(171.5, 20); // 2 * 171.5 / 343 = 1.0 s
    expect(echo.roundTripSec).toBeCloseTo(1.0, 5);
    expect(echo.isDistinctEcho).toBe(true);

    const tooClose = computeEcho(5, 20); // ~0.029 s < 0.1 s
    expect(tooClose.isDistinctEcho).toBe(false);
  });

  it('computes SONAR depth round-trip accurately', () => {
    const sonar = computeSonar(750, 1500);
    expect(sonar.roundTripSec).toBeCloseTo(1.0, 6);
    expect(sonar.computedDepthM).toBeCloseTo(750, 6);
  });

  it('defines acoustic room materials from high reflection (beton) to high absorption (busa)', () => {
    expect(ROOM_MATERIALS.beton.reflectionCoeff).toBeGreaterThan(ROOM_MATERIALS.kayu.reflectionCoeff);
    expect(ROOM_MATERIALS.kayu.reflectionCoeff).toBeGreaterThan(ROOM_MATERIALS.busa.reflectionCoeff);
  });
});
