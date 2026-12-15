import type { BeakerId } from '../../../store/lajuStore';
import { BENCH } from '../../kit/LabBench';

/* ============================================================================
 * World layout of the dual-beaker fair test on the shared lab bench (world
 * 1600 × 1000, `LabBackdrop`). Wadah A stands at the left end of the worktop,
 * Wadah B at the right end (mirrored: its gas syringe points left), so both
 * syringes, held by clamps on retort stands, face the stopwatch in the middle.
 * The wall between the two flasks carries the data-logger monitor (dual
 * chart) and the whiteboard (results / particle diagrams).
 * All art offsets are measured on the generated sprites:
 *  - erlenmeyer (900×1200): neck centre x 449,5, inner neck 372–527, glass
 *    bottom y 1013, cavity 206–996
 *  - m4-bahan/sumbat (252×463): tube centre x 125,5, stopper top y 175, bottom 455
 *  - m4-spuit (1400×600): nozzle tip (55, 300), bore 185–887, piston head
 *    233–333, scale ticks 327 (0 mL) … 775 (80 mL) → 5,6 px/mL
 *  - m4-bahan/hotplate (508×408): display 74–262 × 243–311, knob 342–418 × 237–318
 *  - m4-alat/stopwatch (391×512): dial centre (195,5, 316), radius 146
 *  - m4-meja/statif_klem (381×640): clamp jaws centre (85, 218), rod x 306,
 *    jaws box 40–140 × 160–270, base bottom 628
 *  - m4-dinding/monitor (1100×656): screen 35–1064 × 35–612
 *  - m4-dinding/papan_tulis (1100×593): writing area 35–1071 × 36–542
 * ========================================================================== */

export const WORLD = { w: 1600, h: 1000 };

export const FLASK_W = 170;
export const FS = FLASK_W / 900; // world per erlenmeyer canvas px

/** neck centre x of each flask */
export const RIG_X: Record<BeakerId, number> = { a: 150, b: 1450 };
/** syringe direction: A points right, B (mirrored) points left */
export const RIG_DIR: Record<BeakerId, 1 | -1> = { a: 1, b: -1 };
/** bottom of the hot plates on the worktop */
export const RIG_BOTTOM = 838;

/** liquid level of 50 mL in the 250 mL flask */
export const LIQUID_LEVEL = 0.22;

export interface RigGeom {
  id: BeakerId;
  dir: 1 | -1;
  /** flask art top-left */
  x: number;
  y: number;
  neckX: number;
  /** stopper sprite rect */
  stopper: { x: number; y: number; w: number; h: number };
  /** top of the glass delivery tube */
  tubeTop: { x: number; y: number };
  stopperBottom: number;
  /** liquid surface y */
  surface: number;
  /** bottom of the cavity (where solids rest) */
  bottom: number;
  /** cavity half-width at the bottom */
  bottomHalfW: number;
  vial: { x: number; y: number; w: number; h: number };
  hot: { x: number; y: number; w: number; h: number; s: number };
  /** syringe art (always laid out pointing right from the nozzle; B is mirrored about nozzle.x) */
  syr: { x: number; y: number; w: number; s: number };
  nozzle: { x: number; y: number };
  /** retort stand sprite rect (unmirrored) + the clamp jaws box */
  stand: { x: number; y: number; w: number; h: number; k: number; jawX: number; bottom: number };
  /** flask hit box for drops */
  hit: { x: number; y: number; w: number; h: number };
  /** wall sign centre */
  sign: { cx: number };
  /** bench-front read-out plate */
  pill: { x: number; y: number; w: number };
  lens: { cx: number; cy: number; r: number; k: number };
}

const ST = 0.91 * FS; // stopper sprite px → world
const VIAL_W = 22;
const VIAL_S = VIAL_W / 175;
const HOT_W = 200;
export const SYR_W = 290;
const SYR_Y = 632; // syringe axis
const STAND_K = 0.53;

/** mirror an x about the syringe nozzle of a rig */
export const mirrorX = (g: { dir: 1 | -1; nozzle: { x: number } }, x: number) => (g.dir === 1 ? x : 2 * g.nozzle.x - x);

export function rigGeom(id: BeakerId): RigGeom {
  const neckX = RIG_X[id];
  const dir = RIG_DIR[id];
  const hs = HOT_W / 508;
  const hotH = 408 * hs;
  // flask stands on the hot plate's top plate (40 canvas px below the plate edge)
  const y = RIG_BOTTOM - hotH + 40 * hs - 1013 * FS;
  const x = neckX - 449.5 * FS;
  const stTop = y + 150 * FS - 175 * ST;
  const stopper = { x: neckX - 125.5 * ST, y: stTop, w: 252 * ST, h: 463 * ST };
  const stopperBottom = stTop + 455 * ST;
  const vialH = 392 * VIAL_S;
  const vial = { x: neckX - VIAL_W / 2, y: stopperBottom + 10, w: VIAL_W, h: vialH };
  const hot = { x: neckX - HOT_W / 2, y: RIG_BOTTOM - hotH, w: HOT_W, h: hotH, s: hs };
  const ss = SYR_W / 1400;
  const nozzle = { x: neckX + dir * 62, y: SYR_Y };
  const syr = { x: nozzle.x - 55 * ss, y: nozzle.y - 300 * ss, w: SYR_W, s: ss };
  // the clamp holds the barrel just before its end flange (syringe canvas x ≈ 800)
  const jawX = nozzle.x + 745 * ss; // unmirrored
  const k = STAND_K;
  const stand = { x: jawX - 85 * k, y: SYR_Y - 218 * k, w: 381 * k, h: 640 * k, k, jawX, bottom: SYR_Y - 218 * k + 628 * k };
  const lensK = 0.8;
  return {
    id,
    dir,
    x,
    y,
    neckX,
    stopper,
    tubeTop: { x: neckX, y: stTop + 14 * ST },
    stopperBottom,
    surface: y + (996 - LIQUID_LEVEL * 790) * FS,
    bottom: y + 990 * FS,
    bottomHalfW: (682 - 217) * 0.5 * FS,
    vial,
    hot,
    syr,
    nozzle,
    stand,
    hit: { x: x + 10, y: y - 30, w: FLASK_W - 20, h: hot.y - y + 60 },
    sign: { cx: neckX },
    pill: id === 'a' ? { x: 34, y: 868, w: 548 } : { x: 1018, y: 868, w: 548 },
    lens: { cx: neckX, cy: BENCH.sign + 112, r: 130, k: lensK },
  };
}

/** gas syringe: canvas px of the reading edge per mL */
export const SYR_PX_PER_ML = 5.6;
export const SYR_ZERO_PX = 327;

/** stopwatch standing on the bench between the rigs (width of the sprite) */
export const WATCH = { cx: 800, bottom: 786, size: 130 };

/** wall monitor (data logger screen) and whiteboard */
export const MONITOR = { x: 272, y: BENCH.sign - 2, w: 584, h: 290 };
export const BOARD = { x: 870, y: BENCH.sign - 2, w: 462, h: 290 };

/** screen area of the monitor / writing area of the board in world units */
export const SCREEN = {
  x: MONITOR.x + (35 / 1100) * MONITOR.w,
  y: MONITOR.y + (35 / 656) * MONITOR.h,
  w: ((1064 - 35) / 1100) * MONITOR.w,
  h: ((612 - 35) / 656) * MONITOR.h,
};
export const WRITE = {
  x: BOARD.x + (35 / 1100) * BOARD.w,
  y: BOARD.y + (36 / 593) * BOARD.h,
  w: ((1071 - 35) / 1100) * BOARD.w,
  h: ((542 - 36) / 593) * BOARD.h,
};

/** shelf slots (bottles stand at BENCH.shelf) */
export const SHELF_SLOT = { x0: 330, dx: 186 };
