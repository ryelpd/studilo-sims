import type { StickerId } from '../../kit/sticker';
import { actorCount, placeOf, type SceneId, type Sign, type Story } from '../../../math/cerita';

/* ============================================================================
 * Modul 4 layout. World 1600 × 1000 on the oak table:
 *   left  · the 3 step tabs, the story picture (a print held by washi tape)
 *           and the big sentence strip below it;
 *   right · the story slip and the step panel (step-specific big buttons).
 * Actor poses are in PICTURE px (the 1280 × 720 background), so the same
 * numbers draw the stage and the PNG story card.
 * ========================================================================== */

export const WORLD = { w: 1600, h: 1000 };
export const PIC_W = 1280;
export const PIC_H = 720;

export const TABS = { x: 24, y: 14, w: 1040, h: 124 };
export const PIC = { x: 24, y: 158, w: 1040, h: 585 };
export const PIC_K = PIC.w / PIC_W;
export const SENT = { x: 24, y: 770, w: 1040, h: 214 };
export const STORY = { x: 1094, y: 14, w: 482, h: 410 };
export const PANEL = { x: 1094, y: 448, w: 482, h: 536 };

/** world → picture px */
export const toPic = (x: number, y: number): [number, number] => [(x - PIC.x) / PIC_K, (y - PIC.y) / PIC_K];

export interface Pose {
  id: number;
  sticker: StickerId;
  cx: number;
  cy: number;
  size: number;
  flip: boolean;
  opacity: number;
  zone: 'in' | 'out';
  /** group B (arrivals) or A (start) */
  group: 'A' | 'B';
  /** this actor can be moved now */
  movable: boolean;
  /** moved away (gone / eaten) */
  gone: boolean;
  /** ring colour under the actor (two-colour rule), null = none */
  ring: string | null;
}

/** Top edge of the long branch in latar-dahan (picture px). */
const BRANCH: Array<[number, number]> = [
  [300, 231], [350, 222], [400, 220], [450, 222], [500, 228], [550, 237], [600, 238], [650, 232], [700, 222], [750, 216], [800, 215], [830, 214],
];
function branchY(x: number): number {
  for (let i = 1; i < BRANCH.length; i++) {
    const [x0, y0] = BRANCH[i - 1];
    const [x1, y1] = BRANCH[i];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return BRANCH[BRANCH.length - 1][1];
}

/** Evenly spread n slots over [x0, x1], at most `gap` apart, centred. */
function spread(n: number, x0: number, x1: number, gap: number): number[] {
  if (n <= 1) return [(x0 + x1) / 2];
  const g = Math.min(gap, (x1 - x0) / (n - 1));
  const start = (x0 + x1) / 2 - (g * (n - 1)) / 2;
  return Array.from({ length: n }, (_, i) => start + g * i);
}

const SKY: Array<[number, number]> = [
  [960, 150], [1085, 125], [1200, 165], [1010, 255], [1135, 245], [905, 60], [1030, 50], [1155, 60], [1235, 260], [1240, 70],
];

const KIDS: StickerId[] = ['anak_1', 'anak_2', 'anak_3', 'anak_4', 'anak_5', 'anak_6', 'maskot'];

/** Food stickers: start group A and arrivals B (two colours, PRD §2). */
export function foodStickers(story: Story): [StickerId, StickerId] {
  switch (story.food) {
    case 'donat':
      return ['donat_stroberi', 'donat_cokelat'];
    case 'apel':
      return ['apel_merah', 'apel_hijau'];
    case 'stroberi':
      return ['stroberi_merah', 'stroberi_kuning'];
    default:
      return ['kue', 'kue'];
  }
}

/** Table slots on latar-bekal: two rows of five (picture px). */
function tableSlot(i: number, n: number): [number, number] {
  const perRow = n > 5 ? Math.ceil(n / 2) : n;
  const row = n > 5 && i >= perRow ? 1 : 0;
  const k = row ? i - perRow : i;
  const count = row ? n - perRow : perRow;
  const xs = spread(count, row ? 260 : 300, row ? 900 : 880, 175);
  return [xs[k], row ? 640 : n > 5 ? 525 : 590];
}

/** Lunch-box slots (waiting food), on the open box at the right. */
const BOX: Array<[number, number]> = [
  [1032, 540], [1110, 540], [1188, 540], [1032, 612], [1110, 612], [1188, 612],
];
export const BOX_POS = { cx: 1110, cy: 566, size: 300 };

/** Playground slots (feet line) for friends playing on the sand. */
function sandSlot(i: number, n: number): [number, number] {
  const perRow = n > 5 ? Math.ceil(n / 2) : n;
  const row = n > 5 && i >= perRow ? 1 : 0;
  const k = row ? i - perRow : i;
  const count = row ? n - perRow : perRow;
  const xs = spread(count, row ? 250 : 300, row ? 850 : 860, 135);
  return [xs[k], row ? 690 : n > 5 ? 560 : 640];
}
/** Right grass: friends waiting to join / walking home. */
const SIDE: Array<[number, number]> = [
  [1010, 590], [1100, 590], [1190, 590], [1260, 610], [1050, 690], [1140, 690], [1230, 700], [975, 690], [1190, 520], [1100, 520],
];

/** All actor poses for the current story / sign / moves (picture px). */
export function posesOf(story: Story, sign: Sign | null, moved: readonly number[]): Pose[] {
  const n = actorCount(story, sign);
  const inN = n; // slots in the scene
  const out: Pose[] = [];
  for (let id = 0; id < n; id++) {
    const p = placeOf(story, sign, moved, id);
    const group: 'A' | 'B' = id < story.a ? 'A' : 'B';
    const gone = sign === '-' && p.zone === 'out';
    const movable = !!sign && (sign === '+' ? id >= story.a : id < story.a);
    let pose: Omit<Pose, 'id' | 'zone' | 'group' | 'movable' | 'gone'>;
    if (story.scene === 'dahan') {
      if (p.zone === 'in') {
        const xs = spread(inN, 310, 830, 104);
        const x = xs[p.slot] ?? xs[xs.length - 1];
        pose = { sticker: 'burung_pipit', cx: x, cy: branchY(x) - 52, size: 126, flip: x > 700, opacity: 1, ring: group === 'B' ? story.colorB : story.colorA };
      } else {
        const [x, y] = SKY[p.slot % SKY.length];
        pose = { sticker: 'burung_terbang', cx: x, cy: y, size: 132, flip: !gone, opacity: gone ? 0.6 : 1, ring: gone ? null : story.colorB };
      }
    } else if (story.scene === 'bekal') {
      const [fa, fb] = foodStickers(story);
      const st = group === 'A' ? fa : fb;
      const sameLook = fa === fb;
      if (p.zone === 'in' || gone) {
        const slot = gone ? id : p.slot;
        const [x, y] = tableSlot(slot, inN);
        pose = { sticker: st, cx: x, cy: y, size: 160, flip: false, opacity: gone ? 0.2 : 1, ring: sameLook && group === 'B' ? story.colorB : null };
      } else {
        const [x, y] = BOX[p.slot % BOX.length];
        pose = { sticker: st, cx: x, cy: y - 14, size: 100, flip: false, opacity: 1, ring: sameLook ? story.colorB : null };
      }
    } else {
      const kid = KIDS[id % KIDS.length];
      if (p.zone === 'in') {
        const [x, feet] = sandSlot(p.slot, inN);
        const size = 200;
        pose = { sticker: kid, cx: x, cy: feet - size / 2, size, flip: false, opacity: 1, ring: group === 'B' ? story.colorB : story.colorA };
      } else {
        const [x, feet] = SIDE[p.slot % SIDE.length];
        const size = 150;
        pose = { sticker: kid, cx: x, cy: feet - size / 2, size, flip: gone, opacity: gone ? 0.55 : 1, ring: gone ? null : story.colorB };
      }
    }
    out.push({ id, zone: p.zone, group, movable, gone, ...pose });
  }
  return out;
}

/** Is a picture point inside the "in" area of the scene (where actors play)? */
export function inArea(scene: SceneId, x: number, y: number): boolean {
  if (scene === 'dahan') return x > 230 && x < 870 && y > 90 && y < 360;
  if (scene === 'bekal') return x > 60 && x < 930 && y > 430 && y < 720;
  return x > 180 && x < 930 && y > 330 && y < 720;
}

/** Labels at the "out" place: what the waiting / leaving actors are doing. */
export function outLabel(scene: SceneId, sign: Sign | null): { text: string; x: number; y: number } | null {
  if (!sign) return null;
  if (scene === 'dahan') return { text: sign === '+' ? 'mau datang' : 'terbang pergi', x: 1080, y: 335 };
  if (scene === 'bekal') return sign === '+' ? { text: 'dari teman', x: 1060, y: 395 } : null;
  return { text: sign === '+' ? 'mau ikut main' : 'pulang ke rumah', x: 1120, y: 392 };
}
