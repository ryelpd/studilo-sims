/* ============================================================================
 * Lab KM 4C — pulley demonstration stand: pure geometry & rope kinematics.
 *
 * Rig frame: y = 0 is the table top, x to the right, every sheave and rope
 * strand lies in the plane z = 0, so each strand is strictly vertical and
 * leaves its sheave tangentially at the sheave's centre height.
 * Rope length is conserved: when the load rises by d the effort end (and the
 * spring balance hanging on it) travels KM * d downward, and a bench winch
 * takes up the slack in its tie-off cord.
 * No three.js / React imports here so it can be unit-tested in node.
 * ========================================================================== */

export type KmPulleyMode = 'tetap' | 'bebas' | 'majemuk_3' | 'majemuk_4';

/* ---------------------------------------------------------- dimensions -- */

/** T-slot aluminium profile size. */
export const PROFILE = 0.16;
/** Upright centre x (±). */
export const UPRIGHT_X = 1.75;
/** Levelling foot height; the foot rails rest on them. */
export const FOOT_H = 0.05;
export const RAIL_Y = FOOT_H + PROFILE / 2;
export const RAIL_HALF = 0.6;
/** Crossbeam underside. */
export const BEAM_BOTTOM = 5.3;
export const BEAM_Y = BEAM_BOTTOM + PROFILE / 2;

export const ROPE_R = 0.02;
export const ROPE_PITCH = 0.11;
export const CORD_R = 0.013;
export const CORD_PITCH = 0.072;
/** Tube radius of rings that ropes and hooks engage. */
export const BAR = 0.012;

/* Spliced rope eye around a thimble (origin = inner contact point of the thimble). */
export const TH_R = 0.034;
export const TH_T = 0.008;
export const TH_C = TH_R - TH_T;
export const loopR = (rho: number) => TH_R + TH_T + rho * 0.85;
export const eyeLen = (rho: number) => TH_C + loopR(rho) + 0.055;
/** Strands run this far into the ferrule so no gap can ever show. */
export const INSET = 0.01;

/* Forged hook: neck top at origin, bowl bottom centreline at -HOOK_DROP. */
export const HOOK_TUBE = 0.014;
export const HOOK_S = 0.05;
export const HOOK_RB = 0.042;
export const HOOK_DROP = HOOK_S + HOOK_RB;

/* Pulley blocks. */
export const CZ = 0.078; // cheek plate centre |z|
export const CHEEK_T = 0.014;
export const STRAP_EXT = 0.1; // bridge / yoke centre beyond sheave radius
export const BRIDGE_H = 0.045;
export const SWIVEL_H = 0.04;
/** Sheave flange radius beyond the rope pitch radius. */
export const FLANGE = 0.045;

/** Lower block: y of the hook neck top below the sheave centre. */
export const hookTop = (R: number) => R + STRAP_EXT + BRIDGE_H / 2 + SWIVEL_H;
/** Lower block: hanger origin (its top-ring bar centreline) relative to the sheave centre. */
export const hangerOffset = (R: number) => -(hookTop(R) + HOOK_DROP) + HOOK_TUBE + BAR;
/** Becket ring: top-bar centreline above the sheave centre. */
export const BECKET_STEM = 0.02;
export const BECKET_RING = 0.03;
export const becketTop = (R: number) => R + STRAP_EXT + BRIDGE_H / 2 + BECKET_STEM + 2 * BECKET_RING;

/* Slotted-mass hanger: origin = top ring bar centreline, base underside at -HANGER_L. */
export const HANGER_L = 0.66;
export const HANGER_RING = 0.036;
export const DISC_R_BIG = 0.165;
export const DISC_R_SMALL = 0.15;
export const DISC_T_BIG = 0.09;
export const DISC_T_SMALL = 0.022;
export const HANGER_N = 10;

/** Hanger body 10 N + 50 N and 10 N slotted masses (bottom to top). */
export function massStack(loadN: number): { n50: number; n10: number } {
  const rest = Math.max(0, Math.round((loadN - HANGER_N) / 10) * 10);
  const n50 = Math.floor(rest / 50);
  const n10 = Math.round((rest - n50 * 50) / 10);
  return { n50, n10 };
}

/* Beam anchor (eye nut under the crossbeam): ring bottom-bar centreline. */
export const ANCHOR_PLATE = 0.014;
export const ANCHOR_RING = 0.03;
export const ANCHOR_BAR_Y = BEAM_BOTTOM - 0.002 - ANCHOR_PLATE - 0.02 - 2 * ANCHOR_RING;

/* Beam mount of the upper blocks. */
export const MOUNT_PLATE = 0.014;
export const MOUNT_LEN = 0.18;
export const upperY = (R: number) => BEAM_BOTTOM - MOUNT_PLATE - MOUNT_LEN - (R + STRAP_EXT + BRIDGE_H / 2) - 0.002;

/* Spring balance (Dynamometer3D): top ring centre at local +0.68, ring R 0.072, tube 0.016. */
export const DYNO_RING_Y = 0.68;
export const DYNO_RING_TOPBAR = DYNO_RING_Y + 0.072;
export const DYNO_RING_TUBE = 0.016;
/** J-hook bowl: centre (dynamometerHookY) -> bowl bottom centreline, and its tube radius. */
export const DYNO_HOOK_BOWL = 0.05;
export const DYNO_HOOK_TUBE = 0.013;
export const DYNO_MAX_N = 250;

/* Bench winch (scaled 1.3 from the module-3 rig). */
export const WINCH_SCALE = 1.3;
export const DRUM_CY = 0.2 * WINCH_SCALE;
export const DRUM_R = 0.042 * WINCH_SCALE;
export const WINCH_TOP = DRUM_CY + 0.08 * WINCH_SCALE;
export const MIN_CORD = 0.08;

/* Lift mapping: h (m) -> visual rise of the load. */
export const LIFT_MAX_M = 2.5;
export const UNITS_PER_M = 0.23;
export const HANGER_BASE0 = 0.6;

/** Effort-end ring must stay this far below the upper sheave centre (eye + ferrule clear the flange). */
export const RING_CLEAR = 0.46;

/* -------------------------------------------------------------- layout -- */

export interface SheaveSpec {
  block: 'upper' | 'lower';
  /** x relative to the rig, y: upper -> upperY, lower -> lower block centre. */
  x: number;
  R: number;
}

export type StrandEnd = 'upper' | 'lower' | 'anchor' | 'becket' | 'load' | 'effort';

export type RopeEl =
  | { kind: 'strand'; x: number; from: StrandEnd; to: StrandEnd }
  | { kind: 'arc'; sheave: number; dir: 'LR' | 'RL' };

export interface PulleyLayout {
  mode: KmPulleyMode;
  km: number;
  sheaves: SheaveSpec[];
  /** y of the upper sheave centres. */
  yU: number;
  /** Lower block centre x (if any) and its sheave radius. */
  lower: { x: number; R: number; twin: boolean; becket: boolean } | null;
  upper: { x: number; R: number; half: number };
  /** x of the hanging load. */
  loadX: number;
  effortX: number;
  anchorX: number | null;
  chain: RopeEl[];
  /** Spring-balance ring centre at d = 0. */
  ring0: number;
}

/** Hook-bowl bottom of the spring balance below its ring centre (positive). */
export function dynoReach(hookLocalY: number) {
  return DYNO_RING_Y - (hookLocalY - DYNO_HOOK_BOWL);
}

/** Stand-in for Dynamometer3D's dynamometerHookY (used only for the static layout budget & tests). */
export function approxHookY(forceN: number, maxN = DYNO_MAX_N) {
  const f = Math.max(0, Math.min(1, forceN / Math.max(1, maxN)));
  return -0.02 - 0.44 * f - 0.62;
}

const D_MAX = LIFT_MAX_M * UNITS_PER_M;

function ringStart(km: number, yU: number) {
  const hi = yU - RING_CLEAR;
  const worstHook = approxHookY(240 / km);
  const lo = DRUM_CY + MIN_CORD + eyeLen(CORD_R) + DYNO_HOOK_TUBE + dynoReach(worstHook) + 0.04;
  const travel = km * D_MAX;
  return Math.min(hi, (hi + lo + travel) / 2);
}

function build(mode: KmPulleyMode): PulleyLayout {
  switch (mode) {
    case 'tetap': {
      const R = 0.3;
      const yU = upperY(R);
      return {
        mode,
        km: 1,
        sheaves: [{ block: 'upper', x: 0, R }],
        yU,
        lower: null,
        upper: { x: 0, R, half: 0 },
        loadX: -R,
        effortX: R,
        anchorX: null,
        chain: [
          { kind: 'strand', x: -R, from: 'load', to: 'upper' },
          { kind: 'arc', sheave: 0, dir: 'LR' },
          { kind: 'strand', x: R, from: 'upper', to: 'effort' },
        ],
        ring0: ringStart(1, yU),
      };
    }
    case 'bebas': {
      const RL = 0.24;
      const RU = 0.3;
      const l = -0.5;
      const xu = l + RL + RU;
      const yU = upperY(RU);
      return {
        mode,
        km: 2,
        sheaves: [
          { block: 'lower', x: l, R: RL },
          { block: 'upper', x: xu, R: RU },
        ],
        yU,
        lower: { x: l, R: RL, twin: false, becket: false },
        upper: { x: xu, R: RU, half: 0 },
        loadX: l,
        effortX: xu + RU,
        anchorX: l - RL,
        chain: [
          { kind: 'strand', x: l - RL, from: 'anchor', to: 'lower' },
          { kind: 'arc', sheave: 0, dir: 'LR' },
          { kind: 'strand', x: l + RL, from: 'lower', to: 'upper' },
          { kind: 'arc', sheave: 1, dir: 'LR' },
          { kind: 'strand', x: xu + RU, from: 'upper', to: 'effort' },
        ],
        ring0: ringStart(2, yU),
      };
    }
    case 'majemuk_3': {
      // Twin fixed block (r) over a single movable block (2r) with a becket dead end.
      const r = 0.16;
      const RL = 2 * r;
      const l = -0.32;
      const a = l - r;
      const b = l + 3 * r;
      const yU = upperY(r);
      return {
        mode,
        km: 3,
        sheaves: [
          { block: 'upper', x: a, R: r },
          { block: 'lower', x: l, R: RL },
          { block: 'upper', x: b, R: r },
        ],
        yU,
        lower: { x: l, R: RL, twin: false, becket: true },
        upper: { x: (a + b) / 2, R: r, half: (b - a) / 2 },
        loadX: l,
        effortX: b + r,
        anchorX: null,
        chain: [
          { kind: 'strand', x: l, from: 'becket', to: 'upper' },
          { kind: 'arc', sheave: 0, dir: 'RL' },
          { kind: 'strand', x: a - r, from: 'upper', to: 'lower' },
          { kind: 'arc', sheave: 1, dir: 'LR' },
          { kind: 'strand', x: l + RL, from: 'lower', to: 'upper' },
          { kind: 'arc', sheave: 2, dir: 'LR' },
          { kind: 'strand', x: b + r, from: 'upper', to: 'effort' },
        ],
        ring0: ringStart(3, yU),
      };
    }
    case 'majemuk_4':
    default: {
      // Two-sheave tandem blocks (all sheaves R, pitch 4R), dead end on the crossbeam.
      const R = 0.17;
      const a = -0.68;
      const yU = upperY(R);
      return {
        mode: 'majemuk_4',
        km: 4,
        sheaves: [
          { block: 'lower', x: a, R },
          { block: 'upper', x: a + 2 * R, R },
          { block: 'lower', x: a + 4 * R, R },
          { block: 'upper', x: a + 6 * R, R },
        ],
        yU,
        lower: { x: a + 2 * R, R, twin: true, becket: false },
        upper: { x: a + 4 * R, R, half: 2 * R },
        loadX: a + 2 * R,
        effortX: a + 7 * R,
        anchorX: a - R,
        chain: [
          { kind: 'strand', x: a - R, from: 'anchor', to: 'lower' },
          { kind: 'arc', sheave: 0, dir: 'LR' },
          { kind: 'strand', x: a + R, from: 'lower', to: 'upper' },
          { kind: 'arc', sheave: 1, dir: 'LR' },
          { kind: 'strand', x: a + 3 * R, from: 'upper', to: 'lower' },
          { kind: 'arc', sheave: 2, dir: 'LR' },
          { kind: 'strand', x: a + 5 * R, from: 'lower', to: 'upper' },
          { kind: 'arc', sheave: 3, dir: 'LR' },
          { kind: 'strand', x: a + 7 * R, from: 'upper', to: 'effort' },
        ],
        ring0: ringStart(4, yU),
      };
    }
  }
}

const CACHE = new Map<KmPulleyMode, PulleyLayout>();
export function pulleyLayout(mode: KmPulleyMode): PulleyLayout {
  let l = CACHE.get(mode);
  if (!l) {
    l = build(mode);
    CACHE.set(mode, l);
  }
  return l;
}

/** Visual load rise for a lift height in metres. */
export const liftToRise = (liftM: number) => Math.max(0, Math.min(LIFT_MAX_M, liftM)) * UNITS_PER_M;

/* ---------------------------------------------------------------- pose -- */

export interface StrandPose {
  x: number;
  yBot: number;
  yTop: number;
  /** Rope coordinate at the bottom / top end. */
  uBot: number;
  uTop: number;
}
export interface ArcPose {
  sheave: number;
  /** Rope coordinate at the arc geometry's start / end (top arc: right -> left, bottom arc: left -> right). */
  u0: number;
  u1: number;
}
export interface RigPose {
  /** Underside of the hanger base. */
  hangerBase: number;
  /** Hanger origin (top ring bar centreline). */
  hangerY: number;
  /** Lower block (sheave centre) y. */
  lowerY: number;
  ringY: number;
  dynoY: number;
  /** Top of the tie-off cord (ferrule face) and its free length above the drum. */
  cordTop: number;
  cordLen: number;
  strands: StrandPose[];
  arcs: ArcPose[];
}

/**
 * Pose the rig for a load rise d (visual units) and the spring balance's local hook y.
 * Rope coordinate u runs from the dead end (or the load end for KM 1) to the effort end.
 */
export function poseRig(L: PulleyLayout, d: number, hookLocalY: number): RigPose {
  const hangerBase = HANGER_BASE0 + d;
  const hangerY = hangerBase + HANGER_L;
  const lowerY = L.lower ? hangerY - hangerOffset(L.lower.R) : 0;
  const ringY = L.ring0 - L.km * d;
  const dynoY = ringY - DYNO_RING_Y;

  const endY = (e: StrandEnd): number => {
    switch (e) {
      case 'upper':
        return L.yU;
      case 'lower':
        return lowerY;
      case 'anchor':
        return ANCHOR_BAR_Y - BAR - eyeLen(ROPE_R) + INSET;
      case 'becket':
        return lowerY + becketTop(L.lower ? L.lower.R : 0) + BAR + eyeLen(ROPE_R) - INSET;
      case 'load':
        return hangerY + BAR + eyeLen(ROPE_R) - INSET;
      case 'effort':
      default:
        return dynoY + DYNO_RING_TOPBAR + DYNO_RING_TUBE + eyeLen(ROPE_R) - INSET;
    }
  };

  const strands: StrandPose[] = [];
  const arcs: ArcPose[] = [];
  let u = 0;
  for (const el of L.chain) {
    if (el.kind === 'strand') {
      const y0 = endY(el.from);
      const y1 = endY(el.to);
      const len = Math.abs(y1 - y0);
      if (y1 >= y0) strands.push({ x: el.x, yBot: y0, yTop: y1, uBot: u, uTop: u + len });
      else strands.push({ x: el.x, yBot: y1, yTop: y0, uBot: u + len, uTop: u });
      u += len;
    } else {
      const R = L.sheaves[el.sheave].R;
      const half = L.sheaves[el.sheave].block === 'upper' ? 'top' : 'bottom';
      const len = Math.PI * R;
      // top arc geometry runs right -> left, bottom arc runs left -> right
      const forward = half === 'top' ? el.dir === 'RL' : el.dir === 'LR';
      arcs.push(forward ? { sheave: el.sheave, u0: u, u1: u + len } : { sheave: el.sheave, u0: u + len, u1: u });
      u += len;
    }
  }

  const hookBowl = dynoY + hookLocalY - DYNO_HOOK_BOWL;
  const cordTop = hookBowl - DYNO_HOOK_TUBE - eyeLen(CORD_R) + INSET;
  const cordLen = cordTop - DRUM_CY;
  return { hangerBase, hangerY, lowerY, ringY, dynoY, cordTop, cordLen, strands, arcs };
}

/** Sheave angle for no-slip rolling under an arc whose rope coordinate runs u0 (geometry start) -> u1. */
export const arcAngle = (u0: number, u1: number, R: number) => (-Math.sign(u1 - u0) * u0) / R;

/** Number of strands that pull on the movable block (or the load for KM 1). */
export function supportingStrands(L: PulleyLayout): number {
  return L.chain.filter(
    (e) => e.kind === 'strand' && (e.from === 'lower' || e.to === 'lower' || e.from === 'becket' || e.from === 'load'),
  ).length;
}
