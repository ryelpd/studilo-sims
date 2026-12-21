/* ============================================================================
 * Modul 1 "Inspektor Ciri" (PRD §3, Indikator 1): pure logic for counting the
 * sides / corners of a flat shape and the faces / edges / corners of a solid,
 * the narrator's sentences, the pose note after "Putar 45°" / "Balik", and the
 * nets (jaring-jaring) that unfold on the 3D table.
 * ========================================================================== */

import { FLAT, type FlatId, type Pt } from './shapes';
import { SOLID, faceTypes, isLimas, limasN, type FaceType, type SolidId } from './solids';

/* ------------------------------------------------------------- 1A flat shapes */

export type FlatCount = 'sisi' | 'sudut';

/** How many items the narrator counts (circle: its one curved side, no corners). */
export function flatCountTotal(id: FlatId, kind: FlatCount): number {
  const s = FLAT[id];
  return kind === 'sisi' ? s.straight + s.curved : s.corners;
}

/** The sentence after counting: "Segitiga punya 3 sisi lurus!" */
export function flatCountSentence(id: FlatId, kind: FlatCount): string {
  const s = FLAT[id];
  if (kind === 'sisi') {
    if (id === 'lingkaran') return 'Lingkaran punya 1 sisi lengkung!';
    return `${s.name} punya ${s.straight} sisi lurus!`;
  }
  if (!s.corners) return `${s.name} tidak punya sudut dan tidak punya titik sudut.`;
  return `${s.name} punya ${s.corners} sudut dan ${s.corners} titik sudut!`;
}

/** Normalised angle 0…359. */
export const normDeg = (deg: number) => ((Math.round(deg) % 360) + 360) % 360;

/** Pencil note after turning or flipping: the shape keeps its name. */
export function poseNote(id: FlatId, rot: number, flipped: boolean): string | null {
  const name = FLAT[id].name.toLowerCase();
  const r = normDeg(rot);
  if (id === 'lingkaran' && (r || flipped)) return 'Diputar atau dibalik, tetap lingkaran!';
  if (!r && !flipped) return null;
  const pos = flipped && r ? 'miring dan terbalik' : flipped ? 'terbalik' : r === 180 ? 'terbalik' : 'miring';
  return `Bentuknya tetap ${name}, hanya posisinya ${pos}.`;
}

/**
 * Corner points of the inspected shape in world units: unit points scaled by
 * s, mirrored top–bottom by `flipK` (1 → −1 while "Balik" plays), rotated rot°.
 */
export function posePoints(id: FlatId, cx: number, cy: number, s: number, rot: number, flipK = 1): Pt[] {
  const a = (rot * Math.PI) / 180;
  const c = Math.cos(a);
  const n = Math.sin(a);
  return FLAT[id].points.map(([x, y]) => {
    const yy = y * flipK;
    return [cx + s * (x * c - yy * n), cy + s * (x * n + yy * c)] as Pt;
  });
}

/** Smooth ease for the turning animation. */
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/* ------------------------------------------------------------- 1B solids */

export type SolidCount = 'sisi' | 'rusuk' | 'titik';

/** Order in which faces are counted (box: front, right, top, back, left, bottom; round solids: flat first). */
export function faceOrder(id: SolidId): number[] {
  // limas: the triangles around, then the base (alas)
  if (isLimas(id)) return Array.from({ length: limasN(id) + 1 }, (_, i) => i);
  switch (id) {
    case 'kubus':
    case 'balok':
      return [4, 0, 2, 5, 1, 3];
    case 'tabung':
      return [1, 2, 0];
    case 'kerucut':
      return [1, 0];
    default:
      return [0];
  }
}

export function solidCountTotal(id: SolidId, kind: SolidCount): number {
  const s = SOLID[id];
  if (kind === 'sisi') return s.sisiDatar + s.sisiLengkung;
  if (kind === 'rusuk') return s.rusuk;
  // a limas' titik puncak is already one of its titik sudut
  return isLimas(id) ? s.titikSudut : s.titikSudut + s.titikPuncak;
}

/** Face type of the n-th counted face (0-based). */
export const countedFaceType = (id: SolidId, n: number): FaceType => faceTypes(id)[faceOrder(id)[n]];

/** Word said for the n-th counted item (1-based): faces add "datar" / "lengkung". */
export function solidCountSentence(id: SolidId, kind: SolidCount): string {
  const s = SOLID[id];
  if (isLimas(id)) {
    const n = limasN(id);
    const alas = limasAlas(n);
    if (kind === 'sisi') return `${s.name} punya ${n + 1} sisi datar: ${n} segitiga dan 1 alas ${alas}!`;
    if (kind === 'rusuk') return `${s.name} punya ${2 * n} rusuk: ${n} di alas dan ${n} menuju puncak!`;
    return `${s.name} punya ${n + 1} titik sudut, satu di antaranya titik puncak!`;
  }
  if (kind === 'sisi') {
    if (s.sisiDatar && s.sisiLengkung) return `${s.name} punya ${s.sisiDatar} sisi datar dan ${s.sisiLengkung} sisi lengkung!`;
    if (s.sisiDatar) return `${s.name} punya ${s.sisiDatar} sisi datar!`;
    return `${s.name} punya 1 sisi lengkung, tanpa sisi datar!`;
  }
  if (kind === 'rusuk') {
    if (!s.rusuk) return `${s.name} tidak punya rusuk.`;
    if (id === 'tabung') return 'Tabung punya 2 rusuk lengkung!';
    if (id === 'kerucut') return 'Kerucut punya 1 rusuk lengkung!';
    return `${s.name} punya ${s.rusuk} rusuk!`;
  }
  if (s.titikPuncak) return `${s.name} tidak punya titik sudut, tapi punya 1 titik puncak!`;
  if (!s.titikSudut) return `${s.name} tidak punya titik sudut.`;
  return `${s.name} punya ${s.titikSudut} titik sudut!`;
}

/* ------------------------------------------------------------- nets */

/** What a net is made of (for the inspector and the narrator). */
/** Name of the base polygon of a limas: "segiempat". */
export const limasAlas = (n: number) => `segi${['', '', '', 'tiga', 'empat', 'lima', 'enam'][n] ?? n}`;

export function netSentence(id: SolidId): string {
  if (isLimas(id)) {
    const n = limasN(id);
    return `Jaring ${SOLID[id].name.toLowerCase()}: 1 alas ${limasAlas(n)} dan ${n} segitiga.`;
  }
  switch (id) {
    case 'kubus':
      return 'Jaring kubus: 6 persegi yang sama besar.';
    case 'balok':
      return 'Jaring balok: 6 persegi panjang.';
    case 'tabung':
      return 'Jaring tabung: 2 lingkaran dan 1 persegi panjang.';
    case 'kerucut':
      return 'Jaring kerucut: 1 lingkaran dan 1 juring.';
    default:
      return 'Bola tidak bisa dibuka jadi jaring datar. Kulitnya selalu melengkung!';
  }
}

export const hasNet = (id: SolidId) => id !== 'bola';

/** Box net (cross): extent on the table in x and z for box w × h × d (bottom face centred at the origin). */
export function boxNetExtent(w: number, h: number, d: number) {
  return { x: w + 2 * h, zMin: -(d / 2 + h + d), zMax: d / 2 + h };
}

/** Cone net: slant height and the sector angle (radians) for radius r and height h. */
export function coneNet(r: number, h: number) {
  const s = Math.hypot(r, h);
  return { s, theta: (2 * Math.PI * r) / s };
}

/** Half-angle β of a cone rolled from a sector of angle theta around psi radians (sin β = theta / psi). */
export function coneHalfAngle(theta: number, psi: number) {
  return Math.asin(Math.min(1, theta / psi));
}
