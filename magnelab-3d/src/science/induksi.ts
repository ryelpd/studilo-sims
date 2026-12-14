/* ============================================================================
 * Modul 3 — Induksi Elektromagnetik, Dinamo & Generator (pure physics, SI).
 *
 * 3A Faraday: flux of a bar magnet through a coil on the same axis.
 *   The magnet is modelled with two magnetic poles ±q_m at ±h from its centre
 *   (Gilbert model, like field.ts). The H-flux of one pole through a disc of
 *   radius a at axial distance d is (μ0 q_m / 4π)·Ω(d), with the solid angle
 *   Ω(d) = 2π (1 − |d| / √(d² + a²))·sign(d). Inside the magnet the B field
 *   also carries the magnetisation (μ0 q_m along S → U), which keeps the flux
 *   continuous while the magnet passes through the loop — this is the real B
 *   flux, not just H. A coil of finite length = the average over its loops.
 *   ε = −N ΔΦ/Δt  (Faraday), sign convention: Φ and ε positive along +X
 *   (right-hand grip around +X). A soft-iron core multiplies Φ by μ_eff.
 *
 * 3B Generators: ε(θ) = N B A ω sin θ (AC, slip rings), |…| for the DC
 *   generator (split-ring commutator), the bicycle dynamo spins a magnet in
 *   a fixed coil (AC, ε̂ ∝ ω of the roller).
 * ========================================================================== */

export const MU0 = 4 * Math.PI * 1e-7;

/* --------------------------------------------------------------- 3A --- */

export interface FaradayParams {
  /** mean coil radius (m) */
  a: number;
  /** coil length along the axis (m) */
  len: number;
  /** distance of each pole from the magnet centre (m) */
  h: number;
  /** magnetic pole strength q_m (A·m); magnetic moment m = q_m · 2h */
  qm: number;
  /** effective flux gain of a soft-iron core */
  coreGain: number;
  /** galvanometer circuit resistance (coil + meter), Ω */
  rCircuit: number;
  /** metres per world unit of the 3D scene (the bench is drawn enlarged) */
  worldScale: number;
}

/** 12 cm Alnico bar (m ≈ 2 A·m²), coil Ø 4,5 cm × 6,75 cm, scene drawn 13× enlarged. */
export const FARADAY: FaradayParams = {
  a: 0.0225,
  len: 0.0675,
  h: 0.05,
  qm: 20,
  coreGain: 6,
  rCircuit: 50,
  worldScale: 0.075,
};

export const TURNS = [50, 100, 200] as const;
export type Turns = (typeof TURNS)[number];

/** Signed solid angle of a disc (radius a) seen from a point pole at axial offset d = x_loop − x_pole. */
export function discSolidAngle(d: number, a: number): number {
  if (d === 0) return 0;
  return 2 * Math.PI * (1 - Math.abs(d) / Math.sqrt(d * d + a * a)) * Math.sign(d);
}

/**
 * B-flux (Wb, positive along +X) of a bar magnet through ONE circular loop at
 * x = xLoop. `northPlus`: the U pole is on the +X side of the magnet.
 */
export function loopFlux(xLoop: number, xMagnet: number, northPlus: boolean, p: FaradayParams = FARADAY): number {
  const s = northPlus ? 1 : -1;
  const xN = xMagnet + s * p.h;
  const xS = xMagnet - s * p.h;
  const k = (MU0 * p.qm) / (4 * Math.PI);
  let phi = k * (discSolidAngle(xLoop - xN, p.a) - discSolidAngle(xLoop - xS, p.a));
  // magnetisation inside the magnet (between the poles): +μ0 q_m along S → U
  const lo = Math.min(xN, xS);
  const hi = Math.max(xN, xS);
  if (xLoop > lo && xLoop < hi) phi += s * MU0 * p.qm;
  else if (xLoop === lo || xLoop === hi) phi += 0.5 * s * MU0 * p.qm;
  return phi;
}

/** Average flux per turn of a coil centred at xCoil (Wb). */
export function coilFlux(xMagnet: number, xCoil: number, northPlus: boolean, core = false, p: FaradayParams = FARADAY, loops = 12): number {
  let sum = 0;
  for (let i = 0; i < loops; i++) {
    const x = xCoil - p.len / 2 + ((i + 0.5) / loops) * p.len;
    sum += loopFlux(x, xMagnet, northPlus, p);
  }
  return (sum / loops) * (core ? p.coreGain : 1);
}

/** dΦ/dx (Wb/m) by central difference — ε = −N (dΦ/dx)·v. */
export function coilFluxSlope(xMagnet: number, xCoil: number, northPlus: boolean, core = false, p: FaradayParams = FARADAY): number {
  const e = 1e-4;
  return (coilFlux(xMagnet + e, xCoil, northPlus, core, p) - coilFlux(xMagnet - e, xCoil, northPlus, core, p)) / (2 * e);
}

/** Faraday's law ε = −N ΔΦ/Δt (V). */
export function faradayEmf(N: number, dPhi: number, dt: number): number {
  if (dt <= 0) return 0;
  return (-N * dPhi) / dt;
}

/** Instantaneous ε (V) of a magnet moving with velocity v (m/s) at x (m). */
export function emfAt(N: number, xMagnet: number, v: number, xCoil: number, northPlus: boolean, core = false, p: FaradayParams = FARADAY): number {
  return -N * coilFluxSlope(xMagnet, xCoil, northPlus, core, p) * v;
}

/** Galvanometer current (A) for an emf (V). */
export function galvoCurrent(emf: number, p: FaradayParams = FARADAY): number {
  return emf / p.rCircuit;
}

/**
 * Lenz's law, qualitatively: which pole the coil end facing the magnet
 * becomes. The induced field opposes the change of flux, so an approaching
 * pole is met by the same pole (tolak), a receding pole by the opposite one
 * (tarik).
 */
export function lenzFacingPole(leadingPole: 'U' | 'S', approaching: boolean): 'U' | 'S' {
  if (approaching) return leadingPole;
  return leadingPole === 'U' ? 'S' : 'U';
}

/**
 * Coil end poles from the sign of ε: ε > 0 → induced current circulates
 * counter-clockwise seen from +X → induced B along +X → the +X end is U.
 */
export function inducedPoles(emf: number): { plusX: 'U' | 'S'; minusX: 'U' | 'S' } | null {
  if (emf === 0) return null;
  return emf > 0 ? { plusX: 'U', minusX: 'S' } : { plusX: 'S', minusX: 'U' };
}

/** Motion label for the PRD JSON record (m3_faraday_induction.magnet_motion). */
export function magnetMotionLabel(v: number, northPlus: boolean, xMagnet: number, xCoil: number): string {
  if (Math.abs(v) < 1e-3) return 'diam';
  const towardCoil = Math.sign(xCoil - xMagnet) === Math.sign(v) || xMagnet === xCoil;
  // the pole on the side of the motion leads
  const leading = (v > 0) === northPlus ? 'north' : 'south';
  return `${towardCoil ? 'moving_in' : 'moving_out'}_${leading}_first`;
}

/* --------------------------------------------------------------- 3B --- */

export type Machine = 'dinamo' | 'ac' | 'dc';

export interface MachineSpec {
  id: Machine;
  name: string;
  rotor: string;
  stator: string;
  ring: string;
  wave: string;
  output: string;
  use: string;
}

export const MACHINES: Record<Machine, MachineSpec> = {
  dinamo: {
    id: 'dinamo',
    name: 'Dinamo Sepeda',
    rotor: 'Magnet silinder',
    stator: 'Kumparan',
    ring: 'Tanpa cincin (kumparan diam)',
    wave: 'Sinus bolak-balik',
    output: 'AC',
    use: 'Lampu sepeda',
  },
  ac: {
    id: 'ac',
    name: 'Generator AC',
    rotor: 'Kumparan',
    stator: 'Magnet tetap',
    ring: '2 cincin luncur (slip ring)',
    wave: 'Sinus bolak-balik',
    output: 'AC',
    use: 'Pembangkit listrik (PLTA, PLTU)',
  },
  dc: {
    id: 'dc',
    name: 'Generator DC',
    rotor: 'Kumparan',
    stator: 'Magnet tetap',
    ring: '1 cincin belah (komutator)',
    wave: 'Searah berdenyut |sin|',
    output: 'DC',
    use: 'Pengisi aki, dinamo mobil lama',
  },
};

/** Generator armature: N turns, B (T), A (m²) → NBA (Wb). */
export const GEN = { N: 100, B: 0.1, A: 0.01 };
/** Bicycle dynamo: peak volts per rad/s of the roller; roller/wheel radii (m). */
export const DYNAMO = { kV: 0.016, rRoller: 0.0125, rWheel: 0.33, ratedV: 6 };

export const rpmToOmega = (rpm: number) => (rpm * 2 * Math.PI) / 60;

/** Peak emf (V) of the AC/DC generator at angular speed ω (rad/s). */
export function generatorPeak(omega: number, g = GEN): number {
  return g.N * g.B * g.A * Math.abs(omega);
}

/**
 * Generator emf at rotor angle θ (rad). θ = 0: the coil plane is ⟂ B
 * (maximum flux, ε = 0); θ = 90°: the coil sides cut the field lines fastest.
 */
export function generatorEmf(machine: 'ac' | 'dc', theta: number, omega: number, g = GEN): number {
  const e = g.N * g.B * g.A * omega * Math.sin(theta);
  return machine === 'dc' ? Math.abs(e) : e;
}

/** Flux through the generator coil (Wb). */
export function generatorFlux(theta: number, g = GEN): number {
  return g.B * g.A * Math.cos(theta);
}

/** Roller angular speed (rad/s) of a bottle dynamo driven by the tyre. */
export function dynamoRollerOmega(wheelOmega: number, d = DYNAMO): number {
  return (wheelOmega * d.rWheel) / d.rRoller;
}

/** Dynamo emf at magnet angle θ, roller speed ω. */
export function dynamoEmf(theta: number, omegaRoller: number, d = DYNAMO): number {
  return d.kV * omegaRoller * Math.sin(theta);
}

/** Bicycle speed (km/h) from the wheel's angular speed. */
export function bikeSpeedKmh(wheelOmega: number, d = DYNAMO): number {
  return Math.abs(wheelOmega) * d.rWheel * 3.6;
}

/** Output frequency (Hz) for a rotor turning at ω with p pole pairs. */
export function frequency(omega: number, polePairs = 1): number {
  return (Math.abs(omega) * polePairs) / (2 * Math.PI);
}

/** Root-mean-square value of a sine (and of |sine|) with peak ε̂. */
export const rms = (peak: number) => peak / Math.SQRT2;

/** Number formatting, Indonesian decimal comma. */
export function fmt(v: number, digits = 2): string {
  if (!Number.isFinite(v)) return '–';
  if (Math.abs(v) < 0.5 * 10 ** -digits) v = 0;
  return v.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
