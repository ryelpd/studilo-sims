/* ============================================================================
 * Modul 2 — Elektromagnet & Gaya Lorentz: pure physics for SMP grade IX.
 *
 * Conventions (shared with the 3D scenes):
 *  - Conventional current I flows from + to − (electrons the other way).
 *  - World axes: +X = Timur (T), −Z = Utara (U), +Y = atas. (The kit compass
 *    prints U at −Z.) east × north = up, so this is a right-handed frame.
 *  - Magnetic field of a current: right-hand grip rule, B ∝ I dl × r̂.
 *  - Lorentz force on a straight conductor: F = B·I·L, direction I × B
 *    (open right hand: thumb = I, fingers = B, palm pushes = F).
 * ========================================================================== */

export type V3 = [number, number, number];

export const MU0 = 4 * Math.PI * 1e-7;
/** horizontal component of the Earth's field around Indonesia (T) */
export const B_EARTH_H = 3.8e-5;
/** wire-to-compass-needle distance used in the Oersted experiment (m) */
export const OERSTED_R = 0.02;

export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];

/** |B| of a long straight wire at distance r (T): μ0 I / (2π r). */
export function wireB(I: number, r: number): number {
  return (MU0 * Math.abs(I)) / (2 * Math.PI * Math.max(1e-6, r));
}

/** |B| at the centre of a circular loop of radius R (T): μ0 I / (2R). */
export function loopCenterB(I: number, R: number, turns = 1): number {
  return (MU0 * turns * Math.abs(I)) / (2 * Math.max(1e-6, R));
}

/** |B| inside a long solenoid (T): μ0 N I / L. */
export function solenoidB(N: number, I: number, L: number): number {
  return (MU0 * N * Math.abs(I)) / Math.max(1e-6, L);
}

/** Unit direction of B at a point offset `r` (perpendicular) from a wire carrying current along `d`. */
export function wireFieldDir(d: V3, r: V3): V3 {
  const c = cross(d, r);
  const m = Math.hypot(c[0], c[1], c[2]) || 1;
  return scale(c, 1 / m);
}

export type CompassSide = 'atas' | 'bawah';

export interface OerstedResult {
  /** signed deflection of the needle's north end from geographic north, degrees; + = toward Timur (east) */
  deg: number;
  /** 'Timur' | 'Barat' | '' (no deflection) */
  toward: 'Timur' | 'Barat' | '';
  /** B of the wire at the needle (T) */
  bWire: number;
}

/**
 * Oersted's experiment: a straight wire stretched along the north–south line
 * (current toward north when `polarity` = +1), the compass directly above or
 * below it. The needle settles along B_earth + B_wire:
 *   tan θ = B_wire / B_earth.
 * Below the wire the needle swings west (S→N current), above it east — the
 * deflection reverses when the compass changes side or the current reverses.
 */
export function oersted(I: number, side: CompassSide, polarity: 1 | -1): OerstedResult {
  const bWire = wireB(I, OERSTED_R);
  const d: V3 = [0, 0, -polarity]; // north = −Z
  const r: V3 = [0, side === 'atas' ? 1 : -1, 0];
  const dir = wireFieldDir(d, r); // ±X (east / west)
  const east = dir[0] * bWire;
  const deg = (Math.atan2(east, B_EARTH_H) * 180) / Math.PI;
  return { deg, toward: Math.abs(deg) < 0.05 ? '' : deg > 0 ? 'Timur' : 'Barat', bWire };
}

/** Compass needle heading for the kit compass (rad, 0 = +X, CCW from above, U = −Z = π/2). */
export function headingFromDeflection(deg: number): number {
  return Math.PI / 2 - (deg * Math.PI) / 180;
}

/* ------------------------------------------------------------------ 2B --- */

export type Core = 'udara' | 'besi';
export const CLIP_MAX = 20;

/**
 * Paperclips an electromagnet lifts (qualitative SMP model). Strength grows
 * with the number of turns N and the current I (ampere-turns N·I); a soft
 * iron core multiplies it strongly, an air core barely lifts anything.
 */
export function clipsLifted(N: number, I: number, core: Core): number {
  const at = Math.max(0, N) * Math.max(0, I);
  const n = core === 'besi' ? at / 10 : at * 0.006;
  return Math.max(0, Math.min(CLIP_MAX, Math.floor(n + 1e-9)));
}

/** Relative magnet strength (0..1+) for glow / field-line opacity. */
export function emStrength(N: number, I: number, core: Core): number {
  return (Math.max(0, N) * Math.max(0, I) * (core === 'besi' ? 1 : 0.06)) / 200;
}

/* ------------------------------------------------------------------ 2C --- */

/** F = B · I · L (N), B in tesla, I in ampere, L in metre. */
export function lorentzForce(B: number, I: number, L: number): number {
  return Math.abs(B) * Math.abs(I) * Math.abs(L);
}

/**
 * Rail experiment geometry: rod along Z carries I toward +Z when iDir = +1,
 * the horseshoe magnet's U pole is on top when bDir = +1 (B points down, −Y).
 * Returns the unit direction of F = I × B (always ±X: the rod rolls along the rails).
 */
export function railForceDir(iDir: 1 | -1, bDir: 1 | -1): V3 {
  const I: V3 = [0, 0, iDir];
  const B: V3 = [0, -bDir, 0];
  return cross(I, B);
}

/** DC motor with a split-ring commutator: torque never changes sign (N B I A |cos θ|). */
export function dcMotorTorque(theta: number, NBIA: number, commutator = true): number {
  const c = Math.cos(theta);
  return NBIA * (commutator ? Math.abs(c) : c);
}

/** Moving-coil galvanometer: coil torque N B I A balances the hairspring k θ → θ ∝ I (clamped to the scale). */
export function galvanometerAngle(I: number, Ifull: number, maxDeg = 45): number {
  const f = Math.max(-1, Math.min(1, I / Ifull));
  return f * maxDeg;
}

/* ------------------------------------------------------------------ 2D --- */

export type StripMode = 'not_stripped' | 'fully_stripped' | 'half_stripped';
export type MotorState = 'idle' | 'vibrating_dead_point' | 'rotating_continuous';

export interface SimpleMotorParams {
  mode: StripMode;
  magnets: 1 | 2;
  /** battery polarity (+1 / −1) times magnet orientation (+1 / −1) */
  sense: 1 | -1;
  voltage?: number;
}

/** Coil resistance of ~8 turns of 0.5 mm enamel wire plus the cell's internal resistance (Ω). */
export const MOTOR_R = 1.0;

/** Does current flow at coil angle φ? (φ = 0: coil plane vertical, stripped half facing down onto the pin) */
export function motorContact(phi: number, mode: StripMode): boolean {
  if (mode === 'not_stripped') return false;
  if (mode === 'fully_stripped') return true;
  return Math.cos(phi) > 0;
}

export function motorCurrent(phi: number, p: SimpleMotorParams): number {
  return motorContact(phi, p.mode) ? (p.voltage ?? 1.5) / MOTOR_R : 0;
}

const DRIVE = 330; // angular-acceleration scale (rad/s² per A at full proximity)
const DAMP = 1.15; // viscous loss
const DRAG = 0.012; // air drag ~ ω²

/**
 * Torque (as angular acceleration) on the coil. The lowest wire segment sits
 * close to the coin magnet (B vertical); its current runs along the axle so
 * F = I L × B pushes it sideways: τ ∝ I · B · cos φ, strongest when the coil
 * is vertical (closest to the magnet).
 */
export function motorTorque(phi: number, p: SimpleMotorParams): number {
  const I = motorCurrent(phi, p);
  if (!I) return 0;
  const c = Math.cos(phi);
  const b = p.magnets === 2 ? 1.45 : 1;
  return (DRIVE / 1.5) * I * b * p.sense * c * (0.3 + 0.7 * c * c);
}

export interface MotorSim {
  phi: number;
  omega: number;
}

/** One semi-implicit Euler step (dt seconds). */
export function stepMotor(s: MotorSim, dt: number, p: SimpleMotorParams): MotorSim {
  const tau = motorTorque(s.phi, p);
  let omega = s.omega + (tau - DAMP * s.omega - DRAG * s.omega * Math.abs(s.omega)) * dt;
  // static friction in the pin eyes: a coil at rest without torque stays at rest
  if (Math.abs(omega) < 0.05 && Math.abs(tau) < 2) omega = 0;
  return { phi: s.phi + omega * dt, omega };
}

export const rpmOf = (omega: number) => (Math.abs(omega) * 60) / (2 * Math.PI);

/** Run the motor for `seconds` from φ0 and classify what it does (also used in tests). */
export function simulateMotor(p: SimpleMotorParams, seconds = 6, phi0 = 0.35, dt = 1 / 240) {
  let s: MotorSim = { phi: phi0, omega: 0 };
  let maxRpm = 0;
  const n = Math.round(seconds / dt);
  let avg = 0;
  const tail = Math.round(1 / dt);
  for (let i = 0; i < n; i++) {
    s = stepMotor(s, dt, p);
    if (i >= n - tail) avg += Math.abs(s.omega) / tail;
    maxRpm = Math.max(maxRpm, rpmOf(s.omega));
  }
  return { end: s, rpm: rpmOf(avg), maxRpm, state: classifyMotor(p.mode) };
}

/** The behaviour each strip mode leads to (PRD 2D, 3 kondisi uji). */
export function classifyMotor(mode: StripMode): MotorState {
  return mode === 'half_stripped' ? 'rotating_continuous' : mode === 'fully_stripped' ? 'vibrating_dead_point' : 'idle';
}

export const MOTOR_STATE_LABEL: Record<MotorState, string> = {
  idle: 'Diam (I = 0)',
  vibrating_dead_point: 'Bergetar lalu terkunci di titik mati',
  rotating_continuous: 'Berputar terus-menerus',
};

export const STRIP_LABEL: Record<StripMode, string> = {
  not_stripped: 'Tidak diamplas',
  fully_stripped: 'Diamplas penuh',
  half_stripped: 'Diamplas setengah sisi',
};

/** PRD §5 JSON block `m2_lorentz_motor_assembly`. */
export function m2Record(mode: StripMode, magnets: 1 | 2, rpm: number, assembled: boolean, voltage = 1.5) {
  return {
    coil_enamel_strip_mode: mode,
    magnet_count: magnets,
    battery_voltage_v: voltage,
    motor_state: assembled ? classifyMotor(mode) : ('idle' as MotorState),
    rpm: Math.round(rpm),
  };
}

/* ------------------------------------------------------------- format --- */

/** Indonesian decimal formatting. */
export function fmt(v: number, d = 2): string {
  return v.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
}

/** B in a readable unit (µT / mT / T). */
export function fmtB(b: number): string {
  const a = Math.abs(b);
  if (a < 1e-3) return `${fmt(a * 1e6, a < 1e-5 ? 1 : 0)} µT`;
  if (a < 1) return `${fmt(a * 1e3, 1)} mT`;
  return `${fmt(a, 2)} T`;
}
