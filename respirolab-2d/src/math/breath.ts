/* ============================================================================
 * Breathing mechanics for Modul 1B (pure, unit-tested).
 *
 * `cycle` ∈ [0, 1): 0 → start of inspiration (lungs at rest volume),
 * 0.5 → end of inspiration (full), 1 → end of expiration.
 * Volume follows b = (1 − cos 2πc)/2; alveolar pressure follows Boyle's law
 * qualitatively: it is below atmospheric while the chest is expanding
 * (air flows in) and above it while the chest is shrinking (air flows out),
 * P_rel = −k · dV/dt.
 * ========================================================================== */

export type BreathMode = 'dada' | 'perut' | 'gabungan';
export type Phase = 'inspirasi' | 'ekspirasi';

export const MODE_LABEL: Record<BreathMode, string> = {
  dada: 'Pernapasan Dada',
  perut: 'Pernapasan Perut',
  gabungan: 'Tampilan Gabungan',
};

/** How much the ribs (intercostal muscles) and the diaphragm work in each mode. */
export const MODE_WEIGHTS: Record<BreathMode, { rib: number; dia: number }> = {
  dada: { rib: 1, dia: 0.25 },
  perut: { rib: 0.2, dia: 1 },
  gabungan: { rib: 1, dia: 1 },
};

/** Resting lung volume at the end of a quiet expiration (L). */
export const REST_VOLUME_L = 2.5;
/** Extra volume the ribs / diaphragm add at full inspiration (L). */
export const RIB_DV_L = 0.25;
export const DIA_DV_L = 0.3;
/** Peak alveolar pressure difference vs atmosphere (cmH₂O). */
export const PEAK_DP_CMH2O = 1;
export const ATM_MMHG = 760;
export const CMH2O_TO_MMHG = 0.7356;

export interface BreathState {
  cycle: number;
  /** 0 (rest) … 1 (full inspiration) */
  b: number;
  phase: Phase;
  /** −1 … 1: positive = air flowing in */
  flow: number;
  /** rib elevation 0…1 and diaphragm flattening 0…1 */
  rib: number;
  dia: number;
  /** thoracic / lung volume (L) */
  volumeL: number;
  /** alveolar pressure relative to atmosphere (cmH₂O); negative while inhaling */
  pressureRel: number;
  /** absolute alveolar pressure (mmHg) */
  pressureMmHg: number;
  /** tidal change for this mode (L) */
  tidalL: number;
}

export const wrap01 = (c: number) => ((c % 1) + 1) % 1;

export function breathState(cycle: number, mode: BreathMode): BreathState {
  const c = wrap01(cycle);
  const w = MODE_WEIGHTS[mode];
  const b = (1 - Math.cos(2 * Math.PI * c)) / 2;
  const flow = Math.sin(2 * Math.PI * c);
  const tidalL = RIB_DV_L * w.rib + DIA_DV_L * w.dia;
  const pressureRel = -PEAK_DP_CMH2O * flow * (tidalL / (RIB_DV_L + DIA_DV_L));
  return {
    cycle: c,
    b,
    phase: c < 0.5 ? 'inspirasi' : 'ekspirasi',
    flow,
    rib: b * w.rib,
    dia: b * w.dia,
    volumeL: REST_VOLUME_L + tidalL * b,
    pressureRel: Math.abs(pressureRel) < 1e-9 ? 0 : pressureRel,
    pressureMmHg: ATM_MMHG + pressureRel * CMH2O_TO_MMHG,
    tidalL,
  };
}

/** id-ID number formatting with fixed decimals. */
export const fmt = (n: number, digits = 1) =>
  n.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Signed id-ID number (uses a real minus sign). */
export const fmtSigned = (n: number, digits = 1) => {
  const r = Number(n.toFixed(digits));
  if (r === 0) return fmt(0, digits);
  return (r > 0 ? '+' : '−') + fmt(Math.abs(r), digits);
};
