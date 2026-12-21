/* ============================================================================
 * Modul 2 "Meja Banding 2D vs 3D & Papan Uji Gelinding": pure logic.
 *
 * 2A — pairs of shapes on two stages (flat paper card vs solid, or solid vs
 *      solid) and the comparison table rows.
 * 2B — the tilted board: what each solid does (menggelinding / meluncur /
 *      diam), a scripted but believable motion plan along the board and the
 *      table, and the stacking test (Uji Tumpuk).
 * ========================================================================== */

import { FLAT } from './shapes';
import { SOLID, SOLIDS, isLimas, limasN, type SolidId } from './solids';

/* ------------------------------------------------------------------ 2A items */

export type FlatPick = 'persegi' | 'persegi_panjang' | 'lingkaran' | 'segitiga';
export type ItemId = FlatPick | SolidId;

export const FLAT_PICKS: FlatPick[] = ['persegi', 'persegi_panjang', 'segitiga', 'lingkaran'];
export const SOLID_PICKS: SolidId[] = SOLIDS;
export const ITEMS: ItemId[] = [...FLAT_PICKS, ...SOLID_PICKS];

export const isSolid = (id: ItemId): id is SolidId => (SOLID_PICKS as string[]).includes(id);

export function itemName(id: ItemId): string {
  return isSolid(id) ? SOLID[id].name : FLAT[id].name;
}

export function itemColor(id: ItemId): string {
  return isSolid(id) ? SOLID[id].color : FLAT[id].color;
}

export type PairKind = '2d3d' | '3d3d' | 'bebas';

export interface PairPreset {
  left: ItemId;
  right: ItemId;
  kind: Exclude<PairKind, 'bebas'>;
  /** what this pair shows */
  focus: string;
}

export const PAIRS: PairPreset[] = [
  { left: 'persegi', right: 'kubus', kind: '2d3d', focus: 'Dari atas, kubus terlihat seperti persegi. Tapi kubus punya tebal.' },
  { left: 'persegi_panjang', right: 'balok', kind: '2d3d', focus: 'Balok seperti tumpukan banyak persegi panjang.' },
  { left: 'lingkaran', right: 'bola', kind: '2d3d', focus: 'Dari atas, bola terlihat seperti lingkaran. Tapi bola bulat ke segala arah.' },
  { left: 'segitiga', right: 'kerucut', kind: '2d3d', focus: 'Dari depan, kerucut terlihat seperti segitiga. Tapi kerucut berisi.' },
  { left: 'persegi', right: 'limas_segiempat', kind: '2d3d', focus: 'Alas limas segiempat berbentuk persegi. Dari atas terlihat seperti persegi bertanda silang.' },
  { left: 'segitiga', right: 'limas_segitiga', kind: '2d3d', focus: 'Semua sisi limas segitiga berbentuk segitiga. Tapi limas berisi dan punya titik puncak.' },
  { left: 'kubus', right: 'balok', kind: '3d3d', focus: 'Rusuk kubus sama panjang. Balok punya rusuk panjang dan rusuk pendek.' },
  { left: 'tabung', right: 'kerucut', kind: '3d3d', focus: 'Tabung punya 2 sisi datar. Kerucut punya 1 sisi datar dan 1 titik puncak.' },
  { left: 'limas_segiempat', right: 'kerucut', kind: '3d3d', focus: 'Keduanya punya titik puncak. Sisi limas semuanya datar, kerucut punya sisi lengkung.' },
];

export function pairIndexOf(left: ItemId, right: ItemId): number {
  return PAIRS.findIndex((p) => p.left === left && p.right === right);
}

export function pairKind(left: ItemId, right: ItemId): PairKind {
  const i = pairIndexOf(left, right);
  if (i >= 0) return PAIRS[i].kind;
  return 'bebas';
}

/** Short line spoken / shown for a pair. */
export function pairSentence(left: ItemId, right: ItemId): string {
  const i = pairIndexOf(left, right);
  if (i >= 0) return `${itemName(left)} dan ${itemName(right)}. ${PAIRS[i].focus}`;
  const a = isSolid(left) ? 'bangun ruang' : 'bangun datar';
  const b = isSolid(right) ? 'bangun ruang' : 'bangun datar';
  if (left === right) return `Dua ${itemName(left)} yang sama. Keduanya ${a}.`;
  if (a === b) return `${itemName(left)} dan ${itemName(right)}. Keduanya ${a}.`;
  return `${itemName(left)} adalah ${a}. ${itemName(right)} adalah ${b}.`;
}

export interface CompareCell {
  text: string;
  /** a number to show big (null: just text) */
  n?: number | null;
}

export interface CompareRow {
  label: string;
  left: CompareCell;
  right: CompareCell;
  /** the two sides differ on this row */
  differ: boolean;
}

function cells(id: ItemId) {
  if (isSolid(id)) {
    const s = SOLID[id];
    return {
      jenis: { text: 'Bangun ruang (3D)' },
      tebal: { text: 'Berisi, punya tebal' },
      sisi: { text: s.sisiLengkung ? (s.sisiDatar ? `${s.sisiDatar} datar + ${s.sisiLengkung} lengkung` : `${s.sisiLengkung} lengkung`) : `${s.sisiDatar} sisi datar`, n: s.sisiDatar + s.sisiLengkung },
      garis: { text: s.rusuk ? `${s.rusuk} rusuk` : 'tidak ada rusuk', n: s.rusuk },
      titik: isLimas(id)
        ? { text: `${s.titikSudut} titik sudut (1 puncak)`, n: s.titikSudut }
        : { text: s.titikPuncak ? '1 titik puncak' : s.titikSudut ? `${s.titikSudut} titik sudut` : 'tidak ada', n: s.titikSudut + s.titikPuncak },
    };
  }
  const f = FLAT[id];
  return {
    jenis: { text: 'Bangun datar (2D)' },
    tebal: { text: 'Datar, tipis seperti kertas' },
    sisi: { text: f.curved ? (f.straight ? `${f.straight} lurus + ${f.curved} lengkung` : '1 sisi lengkung') : `${f.straight} sisi lurus`, n: f.straight + f.curved },
    garis: { text: f.corners ? `${f.corners} sudut` : 'tidak ada sudut', n: f.corners },
    titik: { text: f.corners ? `${f.corners} titik sudut` : 'tidak ada', n: f.corners },
  };
}

/** Rows of the 2D vs 3D comparison table (inspector). */
export function compareRows(left: ItemId, right: ItemId): CompareRow[] {
  const a = cells(left);
  const b = cells(right);
  const anySolid = isSolid(left) || isSolid(right);
  const rows: CompareRow[] = [
    { label: 'Jenis', left: a.jenis, right: b.jenis, differ: a.jenis.text !== b.jenis.text },
    { label: 'Bentuk', left: a.tebal, right: b.tebal, differ: a.tebal.text !== b.tebal.text },
    { label: 'Sisi', left: a.sisi, right: b.sisi, differ: a.sisi.text !== b.sisi.text },
    { label: anySolid ? 'Sudut / Rusuk' : 'Sudut', left: a.garis, right: b.garis, differ: a.garis.text !== b.garis.text },
    { label: 'Titik', left: a.titik, right: b.titik, differ: a.titik.text !== b.titik.text },
  ];
  return rows;
}

/** Which special view a pair gets on the stages. */
export function pairMode(left: ItemId, right: ItemId): 'plain' | 'edges' | 'faces' | 'apex' {
  const both = [left, right];
  if (!isSolid(left) || !isSolid(right)) return 'plain';
  if (both.every((x) => x === 'kubus' || x === 'balok')) return 'edges';
  if (both.every((x) => x === 'tabung' || x === 'kerucut')) return 'faces';
  if (both.every((x) => x === 'kerucut' || isLimas(x as SolidId))) return 'apex';
  return 'plain';
}

/** What a solid looks like from straight above. */
export function topLook(id: SolidId): string {
  if (isLimas(id)) {
    const n = limasN(id);
    return n === 4 ? 'persegi bertanda silang' : `segi ${['', '', '', 'tiga', 'empat', 'lima', 'enam'][n]} bergaris ke tengah`;
  }
  const top: Record<string, string> = { kubus: 'persegi', balok: 'persegi panjang', tabung: 'lingkaran', kerucut: 'lingkaran', bola: 'lingkaran' };
  return top[id];
}

/** Edge length groups of a box (for Kubus vs Balok). */
export function boxEdgeGroups(w: number, h: number, d: number): Array<{ len: number; count: number }> {
  const lens = [...Array(4).fill(w), ...Array(4).fill(h), ...Array(4).fill(d)] as number[];
  const out: Array<{ len: number; count: number }> = [];
  for (const l of lens) {
    const g = out.find((o) => Math.abs(o.len - l) < 1e-6);
    if (g) g.count++;
    else out.push({ len: l, count: 1 });
  }
  return out.sort((x, y) => y.len - x.len);
}

/* ------------------------------------------------------------- camera helper */

/** Camera distance so a box of half-size (halfW × halfH) fits a perspective view. */
export function fitDistance(halfW: number, halfH: number, fovDeg: number, aspect: number): number {
  const t = Math.tan(((fovDeg / 2) * Math.PI) / 180);
  return Math.max(halfH / t, halfW / (t * Math.max(0.2, aspect)));
}

/* -------------------------------------------------------------- 2B the board */

export type RampAngle = 'landai' | 'curam';
export const RAMP_DEG: Record<RampAngle, number> = { landai: 9, curam: 22 };

export type Outcome = 'menggelinding' | 'melingkar' | 'meluncur' | 'diam';

/** Friction of a flat face on the wooden board (tan of the angle where it starts to slide). */
export const SLIDE_MU: Partial<Record<SolidId, number>> = { kubus: 0.3, balok: 0.33 };

export function rampOutcome(id: SolidId, angle: RampAngle): Outcome {
  if (id === 'bola' || id === 'tabung') return 'menggelinding';
  if (id === 'kerucut') return 'melingkar';
  const mu = SLIDE_MU[id] ?? 0.3;
  return Math.tan((RAMP_DEG[angle] * Math.PI) / 180) > mu ? 'meluncur' : 'diam';
}

export const OUTCOME_LABEL: Record<Outcome, string> = {
  menggelinding: 'Menggelinding',
  melingkar: 'Menggelinding melingkar',
  meluncur: 'Meluncur',
  diam: 'Diam',
};

export function outcomeReason(id: SolidId, o: Outcome): string {
  switch (o) {
    case 'menggelinding':
      return id === 'bola' ? 'Bola hanya punya sisi lengkung, jadi mudah berguling.' : 'Tabung berbaring di sisi lengkungnya, jadi berguling lurus.';
    case 'melingkar':
      return 'Kerucut punya sisi lengkung dan titik puncak. Ia berguling memutari puncaknya.';
    case 'meluncur':
      return `${SOLID[id].name} hanya punya sisi datar. Papan curam, jadi ia meluncur tanpa berguling.`;
    default:
      return `${SOLID[id].name} hanya punya sisi datar. Papan landai, jadi ia diam di tempat.`;
  }
}

/** Board geometry (world units, 1 ≈ 10 cm). The board runs down toward +x. */
export const BOARD = {
  /** x of the high end */
  xTop: -3.3,
  /** horizontal length */
  lenX: 4.0,
  /** width across (z) */
  width: 4.0,
  /** lanes (z) for up to three solids */
  lanes: [-1.35, 0, 1.35] as const,
  /** distance from the top end where a solid starts (along the slope) */
  start: 0.62,
  /** how far a roller may travel on the table after the board (centre) */
  runOut: 2.2,
  /** size of the solids on the board */
  size: 0.7,
};

export const boardBottomX = () => BOARD.xTop + BOARD.lenX;
export const boardSlopeLen = (deg: number) => BOARD.lenX / Math.cos((deg * Math.PI) / 180);
export const boardHeight = (deg: number) => BOARD.lenX * Math.tan((deg * Math.PI) / 180);

/** Radius used for rolling (centre height above the surface). */
export function rollRadius(id: SolidId, size = BOARD.size): number {
  if (id === 'bola') return 0.55 * size;
  if (id === 'tabung') return 0.5 * size;
  if (id === 'kerucut') return 0.55 * size;
  return 0;
}

/** Rolling angle (rad) after travelling `dist` with radius `r` (no slipping). */
export const rollAngle = (dist: number, r: number) => (r > 0 ? dist / r : 0);

export interface MotionPlan {
  id: SolidId;
  outcome: Outcome;
  deg: number;
  /** acceleration along the slope (units/s²), 0 when it stays */
  a: number;
  /** time on the slope */
  tSlope: number;
  /** speed at the bottom */
  vBottom: number;
  /** deceleration on the table */
  dTable: number;
  /** total time until it rests */
  duration: number;
  /** total distance of the path (from the start point) */
  dist: number;
}

const G = 9.8 * 0.36; // slowed down so children can follow it

/** Plan for one solid on the board (scripted, believable). */
export function motionPlan(id: SolidId, angle: RampAngle): MotionPlan {
  const deg = RAMP_DEG[angle];
  const th = (deg * Math.PI) / 180;
  const outcome = rampOutcome(id, angle);
  const slope = boardSlopeLen(deg) - BOARD.start;
  if (outcome === 'diam') return { id, outcome, deg, a: 0, tSlope: 0, vBottom: 0, dTable: 0, duration: 1.2, dist: 0 };
  if (outcome === 'melingkar') {
    // apex creeps down while the cone sweeps around it
    const duration = angle === 'curam' ? 3.4 : 4.2;
    return { id, outcome, deg, a: 0, tSlope: duration, vBottom: 0, dTable: 0, duration, dist: angle === 'curam' ? 1.5 : 0.7 };
  }
  let a: number;
  let dTable: number;
  if (outcome === 'meluncur') {
    const mu = SLIDE_MU[id] ?? 0.3;
    a = G * (Math.sin(th) - mu * Math.cos(th));
    dTable = G * mu * 0.9;
  } else {
    const k = id === 'bola' ? 5 / 7 : 2 / 3;
    a = G * k * Math.sin(th);
    dTable = 0;
  }
  const tSlope = Math.sqrt((2 * slope) / a);
  const vBottom = a * tSlope;
  if (outcome === 'menggelinding') dTable = Math.max((vBottom * vBottom) / (2 * BOARD.runOut), 0.5);
  const tTable = vBottom / dTable;
  const tableDist = (vBottom * vBottom) / (2 * dTable);
  return { id, outcome, deg, a, tSlope, vBottom, dTable, duration: tSlope + tTable, dist: slope + tableDist };
}

/** Distance travelled (along the path) after t seconds. */
export function distAt(p: MotionPlan, t: number): number {
  if (p.outcome === 'diam' || p.outcome === 'melingkar') return 0;
  const tt = Math.max(0, Math.min(t, p.duration));
  if (tt <= p.tSlope) return 0.5 * p.a * tt * tt;
  const u = tt - p.tSlope;
  const slope = 0.5 * p.a * p.tSlope * p.tSlope;
  return slope + p.vBottom * u - 0.5 * p.dTable * u * u;
}

export interface Pose2 {
  /** centre of the solid in the x–y plane of its lane */
  x: number;
  y: number;
  /** tilt of the solid (rad, about z; negative tips toward +x down the slope) */
  tilt: number;
  /** rolling angle about z (rad) */
  roll: number;
}

/**
 * Centre pose at path distance `s` (from the start point) for a solid that
 * keeps `lift` between its centre and the surface. Rollers go round the
 * bottom edge on an arc; sliders tip from the slope tilt to flat.
 */
export function poseAt(id: SolidId, deg: number, s: number, lift: number, halfLen = 0): Pose2 {
  const th = (deg * Math.PI) / 180;
  const L = boardSlopeLen(deg);
  const H = boardHeight(deg);
  const xB = boardBottomX();
  const c = BOARD.start + s; // distance from the top end along the surface
  const dir = { x: Math.cos(th), y: -Math.sin(th) };
  const nrm = { x: Math.sin(th), y: Math.cos(th) };
  const top = { x: BOARD.xTop, y: H };
  const r = rollRadius(id);
  if (r > 0) {
    const arc = r * th;
    if (c <= L) return { x: top.x + dir.x * c + nrm.x * lift, y: top.y + dir.y * c + nrm.y * lift, tilt: -th, roll: -rollAngle(s, r) };
    if (c <= L + arc) {
      const k = (c - L) / arc; // 0..1 round the edge
      const a = th * (1 - k);
      return { x: xB + Math.sin(a) * lift, y: Math.cos(a) * lift, tilt: -a, roll: -rollAngle(s, r) };
    }
    return { x: xB + (c - L - arc), y: lift, tilt: 0, roll: -rollAngle(s, r) };
  }
  // sliders: contact point follows the surface, tilt eases over the edge
  const w = Math.max(0.2, halfLen);
  const contact = c <= L ? { x: top.x + dir.x * c, y: top.y + dir.y * c } : { x: xB + (c - L), y: 0 };
  const k = Math.max(0, Math.min(1, (c - (L - w)) / (2 * w)));
  const tilt = -th * (1 - k * k * (3 - 2 * k));
  return { x: contact.x + Math.sin(-tilt) * lift, y: contact.y + Math.cos(tilt) * lift, tilt, roll: 0 };
}

/** Cone rolling round its apex: apex creep (along the slope) and sweep angle at time t. */
export function coneSweep(p: MotionPlan, t: number, laneSign: 1 | -1): { creep: number; psi: number } {
  const k = Math.max(0, Math.min(1, t / p.duration));
  const e = 1 - Math.pow(1 - k, 2.2); // eases out to rest
  const sweep = p.deg > 15 ? 2.0 : 1.35;
  return { creep: e * p.dist, psi: laneSign * (-0.3 + e * sweep) };
}

/* -------------------------------------------------------------- 2B stacking */

export type StackResult = 'tumpuk' | 'puncak' | 'menggelinding' | 'jatuh' | 'penuh';

export const TOWER_MAX = 5;

/** Solids with a pointed top (titik puncak): they can only be the top of a tower. */
export const hasPoint = (id: SolidId) => id === 'kerucut' || isLimas(id);

/** What happens when `id` is put on top of `tower` (bottom → top). */
export function stackOutcome(tower: SolidId[], id: SolidId): StackResult {
  if (tower.length >= TOWER_MAX) return 'penuh';
  const top = tower[tower.length - 1];
  if (top && hasPoint(top)) return 'jatuh';
  if (id === 'bola') return 'menggelinding';
  if (hasPoint(id)) return 'puncak';
  return 'tumpuk';
}

export const STACK_LABEL: Record<StackResult, string> = {
  tumpuk: 'Bisa ditumpuk',
  puncak: 'Jadi puncak menara',
  menggelinding: 'Menggelinding jatuh',
  jatuh: 'Tergelincir jatuh',
  penuh: 'Menara sudah tinggi',
};

export function stackReason(tower: SolidId[], id: SolidId, r: StackResult): string {
  const n = SOLID[id].name;
  switch (r) {
    case 'tumpuk':
      return id === 'tabung' ? 'Tabung berdiri di sisi datarnya, jadi bisa ditumpuk.' : `${n} punya sisi datar, jadi diam dan bisa ditumpuk.`;
    case 'puncak':
      return `${n} bisa berdiri di alasnya. Tapi puncaknya runcing, tidak ada tempat untuk menumpuk lagi.`;
    case 'menggelinding':
      return 'Bola hanya punya sisi lengkung. Ia tidak bisa diam di atas, lalu menggelinding.';
    case 'jatuh':
      return `Puncak ${SOLID[tower[tower.length - 1]]?.name.toLowerCase() ?? 'kerucut'} runcing. ${n} tidak bisa diam di atasnya.`;
    default:
      return `Sudah ${tower.length} bangun. Ambil lagi dengan tombol Ulangi.`;
  }
}

/** Height of a solid when it stands in the tower (size s). */
export function standHeight(id: SolidId, s: number): number {
  switch (id) {
    case 'kubus':
      return s;
    case 'balok':
      return 0.85 * s;
    case 'tabung':
      return 1.2 * s;
    case 'kerucut':
      return 1.25 * s;
    case 'bola':
      return 1.1 * s;
    default:
      return 1.15 * s; // limas
  }
}

/** Short reason for a board result (tag over the solid). */
export function shortReason(o: Outcome): string {
  switch (o) {
    case 'menggelinding':
      return 'punya sisi lengkung';
    case 'melingkar':
      return 'sisi lengkung + titik puncak';
    case 'meluncur':
      return 'hanya sisi datar, papan curam';
    default:
      return 'hanya sisi datar';
  }
}

/** Top of the tower (y) after the given pieces. */
export const towerTop = (tower: SolidId[], s: number) => tower.reduce((y, id) => y + standHeight(id, s), 0);
