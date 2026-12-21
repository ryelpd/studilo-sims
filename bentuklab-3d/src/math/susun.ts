/* ============================================================================
 * Modul 3 (Susun & Urai): pure geometry.
 *  3A Studio Susun: tangram pieces in grid units, magnetic snap, guided
 *     silhouette patterns (slots that fill when a piece sits exactly on them).
 *  3B Gunting Ajaib: convex shapes, validated cut chords, exact convex
 *     splitting, naming the resulting polygons, the narrator sentence.
 * Coordinates are y-down like SVG.
 * ========================================================================== */
import { countWord } from './speech';
import type { Pt } from './shapes';

const S3 = Math.sqrt(3);
const EPS = 1e-6;

/* -------------------------------------------------------------------------- */
/* small vector helpers                                                        */
/* -------------------------------------------------------------------------- */
export const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
export const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
export const cross = (a: Pt, b: Pt) => a[0] * b[1] - a[1] * b[0];
export const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
export const len = (a: Pt) => Math.hypot(a[0], a[1]);
export const mean = (pts: Pt[]): Pt => {
  const n = pts.length || 1;
  return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
};
export function polyArea(pts: Pt[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) s += cross(pts[i], pts[(i + 1) % pts.length]);
  return Math.abs(s) / 2;
}
/** Area centroid of a simple polygon. */
export function polyCentroid(pts: Pt[]): Pt {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const c = cross(p, q);
    a += c;
    cx += (p[0] + q[0]) * c;
    cy += (p[1] + q[1]) * c;
  }
  if (Math.abs(a) < EPS) return mean(pts);
  return [cx / (3 * a), cy / (3 * a)];
}
export function pointInPoly(p: Pt, pts: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** Distance from p to segment a–b, and the parameter t of the closest point. */
export function segDist(p: Pt, a: Pt, b: Pt): { d: number; t: number } {
  const ab = sub(b, a);
  const l2 = dot(ab, ab) || 1;
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
  return { d: len(sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t])), t };
}

/* ========================================================================== */
/* 3A: tangram pieces                                                          */
/* ========================================================================== */
export const G = 80; // world units per grid unit

export type PieceKind = 'segitiga' | 'segitiga_siku' | 'persegi' | 'persegi_panjang' | 'trapesium' | 'jajar_genjang' | 'setengah_lingkaran';

export const PIECE_KINDS: PieceKind[] = ['segitiga', 'segitiga_siku', 'persegi', 'persegi_panjang', 'trapesium', 'jajar_genjang', 'setengah_lingkaran'];

interface PieceDef {
  name: string;
  color: string;
  /** corners in grid units (any origin; re-centred on the bounding box) */
  corners: Pt[];
  /** semicircle: corners are the diameter ends, the arc bulges up */
  arc?: boolean;
}

const RAW: Record<PieceKind, PieceDef> = {
  segitiga: { name: 'Segitiga', color: '#f97316', corners: [[1, 0], [2, S3], [0, S3]] },
  segitiga_siku: { name: 'Segitiga Siku-siku', color: '#eab308', corners: [[0, 0], [2, 2], [0, 2]] },
  persegi: { name: 'Persegi', color: '#3b82f6', corners: [[0, 0], [2, 0], [2, 2], [0, 2]] },
  persegi_panjang: { name: 'Persegi Panjang', color: '#22c55e', corners: [[0, 0], [4, 0], [4, 2], [0, 2]] },
  trapesium: { name: 'Trapesium', color: '#14b8a6', corners: [[1, 0], [3, 0], [4, S3], [0, S3]] },
  jajar_genjang: { name: 'Jajar Genjang', color: '#a855f7', corners: [[2, 0], [4, 0], [2, 2], [0, 2]] },
  setengah_lingkaran: { name: 'Setengah Lingkaran', color: '#ec4899', corners: [[2, 1], [0, 1]], arc: true },
};

function bboxCentre(pts: Pt[]): Pt {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/** Outline (grid units, before centring) – the arc is sampled. */
function rawOutline(k: PieceKind): Pt[] {
  const d = RAW[k];
  if (!d.arc) return d.corners;
  const out: Pt[] = [];
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI; // 0 → π, from right end over the top to the left end
    out.push([1 + Math.cos(a), 1 - Math.sin(a)]);
  }
  return out;
}

export interface PieceInfo {
  kind: PieceKind;
  name: string;
  color: string;
  arc: boolean;
  /** corners centred on the pivot (grid units) */
  corners: Pt[];
  /** drawing outline centred on the pivot (grid units) */
  outline: Pt[];
}

export const PIECE: Record<PieceKind, PieceInfo> = Object.fromEntries(
  PIECE_KINDS.map((k) => {
    const c = bboxCentre(rawOutline(k));
    const shift = (p: Pt): Pt => [p[0] - c[0], p[1] - c[1]];
    return [k, { kind: k, name: RAW[k].name, color: RAW[k].color, arc: !!RAW[k].arc, corners: RAW[k].corners.map(shift), outline: rawOutline(k).map(shift) }];
  }),
) as Record<PieceKind, PieceInfo>;

export interface Piece {
  id: number;
  kind: PieceKind;
  /** pivot in world units */
  x: number;
  y: number;
  rot: number;
  flip: boolean;
}

function place(pts: Pt[], p: Pick<Piece, 'x' | 'y' | 'rot' | 'flip'>, g = G): Pt[] {
  const a = (p.rot * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map(([x0, y]) => {
    const x = p.flip ? -x0 : x0;
    return [p.x + (x * c - y * s) * g, p.y + (x * s + y * c) * g] as Pt;
  });
}
export const pieceCorners = (p: Piece, g = G) => place(PIECE[p.kind].corners, p, g);
export const pieceOutline = (p: Piece, g = G) => place(PIECE[p.kind].outline, p, g);

export const normRot = (r: number) => ((Math.round(r) % 360) + 360) % 360;

/**
 * Magnetic snap: the translation that brings one of the moving corners onto
 * the nearest target corner (other pieces, pattern slots) within `tol`, or
 * else the nearest grid point. Returns [dx, dy].
 */
export function snapDelta(moving: Pt[], targets: Pt[], grid: { x: number; y: number; g: number } | null, tol = G * 0.5): Pt {
  let best: Pt | null = null;
  let bestD = tol;
  for (const m of moving) {
    for (const t of targets) {
      const d = Math.hypot(t[0] - m[0], t[1] - m[1]);
      if (d < bestD) {
        bestD = d;
        best = [t[0] - m[0], t[1] - m[1]];
      }
    }
  }
  if (best) return best;
  if (!grid) return [0, 0];
  bestD = Infinity;
  best = [0, 0];
  for (const m of moving) {
    const gx = grid.x + Math.round((m[0] - grid.x) / grid.g) * grid.g;
    const gy = grid.y + Math.round((m[1] - grid.y) / grid.g) * grid.g;
    const d = Math.hypot(gx - m[0], gy - m[1]);
    if (d < bestD) {
      bestD = d;
      best = [gx - m[0], gy - m[1]];
    }
  }
  return best;
}

/** Same corner set (any order) within tol. */
export function sameCorners(a: Pt[], b: Pt[], tol = G * 0.12): boolean {
  if (a.length !== b.length) return false;
  return a.every((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < tol)) && b.every((p) => a.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < tol));
}

/* ----------------------------- guided patterns ---------------------------- */
export type PatternId = 'persegi2' | 'rumah' | 'perahu' | 'roket' | 'segienam' | 'jaringlimas';

export interface Slot {
  kind: PieceKind;
  /** corners in grid units relative to the pattern origin */
  pts: Pt[];
}
export interface Pattern {
  id: PatternId;
  name: string;
  /** what it is made of, e.g. "2 segitiga siku-siku" */
  recipe: string[];
  outline: Pt[];
  /** alternative ways to fill it; the first one is drawn as helper lines */
  options: Slot[][];
  sentence: string;
}

const hex: Pt[] = [[2, 0], [1, S3], [-1, S3], [-2, 0], [-1, -S3], [1, -S3]];

export const PATTERNS: Pattern[] = [
  {
    id: 'persegi2',
    name: '2 Segitiga → Persegi',
    recipe: ['2 Segitiga Siku-siku'],
    outline: [[-1, -1], [1, -1], [1, 1], [-1, 1]],
    options: [
      [
        { kind: 'segitiga_siku', pts: [[-1, -1], [1, 1], [-1, 1]] },
        { kind: 'segitiga_siku', pts: [[-1, -1], [1, -1], [1, 1]] },
      ],
      [
        { kind: 'segitiga_siku', pts: [[1, -1], [-1, 1], [-1, -1]] },
        { kind: 'segitiga_siku', pts: [[1, -1], [1, 1], [-1, 1]] },
      ],
    ],
    sentence: '2 segitiga siku-siku disusun menjadi 1 persegi.',
  },
  {
    id: 'rumah',
    name: 'Rumah',
    recipe: ['1 Persegi', '1 Segitiga'],
    outline: [[0, -S3], [1, 0], [1, 2], [-1, 2], [-1, 0]],
    options: [
      [
        { kind: 'persegi', pts: [[-1, 0], [1, 0], [1, 2], [-1, 2]] },
        { kind: 'segitiga', pts: [[-1, 0], [1, 0], [0, -S3]] },
      ],
    ],
    sentence: 'Rumah tersusun dari 1 persegi dan 1 segitiga.',
  },
  {
    id: 'perahu',
    name: 'Perahu',
    recipe: ['1 Trapesium', '2 Segitiga Siku-siku'],
    outline: [[0, -2], [2, 0], [1, S3], [-1, S3], [-2, 0]],
    options: [
      [
        { kind: 'trapesium', pts: [[-2, 0], [2, 0], [1, S3], [-1, S3]] },
        { kind: 'segitiga_siku', pts: [[0, 0], [0, -2], [2, 0]] },
        { kind: 'segitiga_siku', pts: [[0, 0], [0, -2], [-2, 0]] },
      ],
    ],
    sentence: 'Perahu tersusun dari 1 trapesium dan 2 segitiga siku-siku.',
  },
  {
    id: 'roket',
    name: 'Roket',
    recipe: ['1 Persegi Panjang', '1 Segitiga', '2 Segitiga Siku-siku'],
    outline: [[0, -2 - S3], [1, -2], [1, 0], [3, 2], [-3, 2], [-1, 0], [-1, -2]],
    options: [
      [
        { kind: 'persegi_panjang', pts: [[-1, -2], [1, -2], [1, 2], [-1, 2]] },
        { kind: 'segitiga', pts: [[-1, -2], [1, -2], [0, -2 - S3]] },
        { kind: 'segitiga_siku', pts: [[-1, 0], [-1, 2], [-3, 2]] },
        { kind: 'segitiga_siku', pts: [[1, 0], [1, 2], [3, 2]] },
      ],
    ],
    sentence: 'Roket tersusun dari 1 persegi panjang, 1 segitiga, dan 2 segitiga siku-siku.',
  },
  {
    id: 'segienam',
    name: 'Segi Enam',
    recipe: ['6 Segitiga', 'atau 2 Trapesium'],
    outline: hex,
    options: [
      hex.map((p, i) => ({ kind: 'segitiga' as PieceKind, pts: [[0, 0], p, hex[(i + 1) % 6]] as Pt[] })),
      [
        { kind: 'trapesium', pts: [[-2, 0], [2, 0], [1, -S3], [-1, -S3]] },
        { kind: 'trapesium', pts: [[-2, 0], [2, 0], [1, S3], [-1, S3]] },
      ],
    ],
    sentence: 'Segi enam bisa disusun dari 6 segitiga, atau dari 2 trapesium.',
  },
  {
    id: 'jaringlimas',
    name: 'Jaring Limas',
    recipe: ['1 Persegi', '4 Segitiga'],
    outline: [[0, -1 - S3], [1, -1], [1 + S3, 0], [1, 1], [0, 1 + S3], [-1, 1], [-1 - S3, 0], [-1, -1]],
    options: [
      [
        { kind: 'persegi', pts: [[-1, -1], [1, -1], [1, 1], [-1, 1]] },
        { kind: 'segitiga', pts: [[-1, -1], [1, -1], [0, -1 - S3]] },
        { kind: 'segitiga', pts: [[1, -1], [1, 1], [1 + S3, 0]] },
        { kind: 'segitiga', pts: [[1, 1], [-1, 1], [0, 1 + S3]] },
        { kind: 'segitiga', pts: [[-1, 1], [-1, -1], [-1 - S3, 0]] },
      ],
    ],
    sentence: 'Ini jaring limas segiempat: 1 persegi sebagai alas dan 4 segitiga. Kalau segitiganya dilipat ke atas, jadilah limas!',
  },
];
export const PATTERN = Object.fromEntries(PATTERNS.map((p) => [p.id, p])) as Record<PatternId, Pattern>;

export const slotWorld = (s: Slot, origin: Pt, g = G): Pt[] => s.pts.map((p) => [origin[0] + p[0] * g, origin[1] + p[1] * g]);

/** Piece kinds a pattern can use (for the tray), in tray order. */
export const patternKinds = (id: PatternId): PieceKind[] => PIECE_KINDS.filter((k) => PATTERN[id].options.some((o) => o.some((s) => s.kind === k)));

export interface PatternFill {
  /** filled slots per option */
  filled: boolean[][];
  /** index of a complete option, or -1 */
  complete: number;
  /** option with the most filled slots (drives the progress) */
  best: number;
}

/** Which slots are covered exactly by a piece (each piece fills at most one slot per option). */
export function patternFill(id: PatternId, pieces: Piece[], origin: Pt, g = G): PatternFill {
  const pat = PATTERN[id];
  const filled = pat.options.map((opt) => {
    const used = new Set<number>();
    return opt.map((slot) => {
      const sw = slotWorld(slot, origin, g);
      const hit = pieces.find((p) => !used.has(p.id) && p.kind === slot.kind && sameCorners(pieceCorners(p, g), sw, g * 0.12));
      if (hit) used.add(hit.id);
      return !!hit;
    });
  });
  const complete = filled.findIndex((f) => f.every(Boolean));
  let best = 0;
  filled.forEach((f, i) => {
    if (f.filter(Boolean).length > filled[best].filter(Boolean).length) best = i;
  });
  return { filled, complete, best: complete >= 0 ? complete : best };
}

/**
 * Slot magnet: if a dropped piece is the right kind, already turned the right
 * way and close to an empty slot, return the exact pivot that seats it.
 */
export function seatInSlot(p: Piece, id: PatternId, origin: Pt, taken: Set<string>, g = G): { x: number; y: number; key: string } | null {
  const corners = pieceCorners(p, g);
  const c = mean(corners);
  let best: { x: number; y: number; key: string } | null = null;
  let bestD = g * 1.1;
  PATTERN[id].options.forEach((opt, oi) =>
    opt.forEach((slot, si) => {
      const key = `${oi}:${si}`;
      if (slot.kind !== p.kind || taken.has(key)) return;
      const sw = slotWorld(slot, origin, g);
      const sc = mean(sw);
      const d = Math.hypot(sc[0] - c[0], sc[1] - c[1]);
      if (d >= bestD) return;
      const moved = corners.map((q) => [q[0] + sc[0] - c[0], q[1] + sc[1] - c[1]] as Pt);
      if (!sameCorners(moved, sw, g * 0.15)) return;
      bestD = d;
      best = { x: p.x + sc[0] - c[0], y: p.y + sc[1] - c[1], key };
    }),
  );
  return best;
}

/* ========================================================================== */
/* 3B: Gunting Ajaib                                                           */
/* ========================================================================== */
export type CutShapeId = 'persegi' | 'persegi_panjang' | 'trapesium' | 'segi_enam' | 'rumah';

export interface CutLine {
  id: string;
  a: Pt;
  b: Pt;
}
export interface CutRecipe {
  id: string;
  label: string;
  lines: string[];
}
export interface CutShape {
  id: CutShapeId;
  name: string;
  color: string;
  /** convex outline in units, clockwise (y down) */
  pts: Pt[];
  lines: CutLine[];
  recipes: CutRecipe[];
}

const H = (3 * S3) / 2; // half height of the segi enam (side 3)

export const CUT_SHAPES: CutShape[] = [
  {
    id: 'persegi',
    name: 'Persegi',
    color: '#3b82f6',
    pts: [[0, 0], [4, 0], [4, 4], [0, 4]],
    lines: [
      { id: 'd1', a: [0, 0], b: [4, 4] },
      { id: 'd2', a: [4, 0], b: [0, 4] },
      { id: 'v', a: [2, 0], b: [2, 4] },
      { id: 'h', a: [0, 2], b: [4, 2] },
    ],
    recipes: [
      { id: 'diag', label: '1 garis miring', lines: ['d1'] },
      { id: 'tengah', label: '1 garis tengah', lines: ['v'] },
      { id: 'xx', label: '2 garis miring', lines: ['d1', 'd2'] },
      { id: 'plus', label: '2 garis tengah', lines: ['v', 'h'] },
    ],
  },
  {
    id: 'persegi_panjang',
    name: 'Persegi Panjang',
    color: '#22c55e',
    pts: [[0, 0], [6, 0], [6, 3], [0, 3]],
    lines: [
      { id: 'd1', a: [0, 0], b: [6, 3] },
      { id: 'd2', a: [6, 0], b: [0, 3] },
      { id: 'v', a: [3, 0], b: [3, 3] },
      { id: 'h', a: [0, 1.5], b: [6, 1.5] },
    ],
    recipes: [
      { id: 'diag', label: '1 garis miring', lines: ['d1'] },
      { id: 'tengah', label: '1 garis tegak', lines: ['v'] },
      { id: 'xx', label: '2 garis miring', lines: ['d1', 'd2'] },
      { id: 'datar', label: '1 garis mendatar', lines: ['h'] },
    ],
  },
  {
    id: 'trapesium',
    name: 'Trapesium',
    color: '#14b8a6',
    pts: [[2, 0], [6, 0], [8, 3], [0, 3]],
    lines: [
      { id: 'v1', a: [2, 0], b: [2, 3] },
      { id: 'v2', a: [6, 0], b: [6, 3] },
      { id: 'h', a: [1, 1.5], b: [7, 1.5] },
      { id: 'd', a: [6, 0], b: [0, 3] },
    ],
    recipes: [
      { id: 'tegak', label: '2 garis tegak', lines: ['v1', 'v2'] },
      { id: 'datar', label: '1 garis mendatar', lines: ['h'] },
      { id: 'miring', label: '1 garis miring', lines: ['d'] },
    ],
  },
  {
    id: 'segi_enam',
    name: 'Segi Enam',
    color: '#eab308',
    pts: [[1.5, 0], [4.5, 0], [6, H], [4.5, 2 * H], [1.5, 2 * H], [0, H]],
    lines: [
      { id: 'a', a: [0, H], b: [6, H] },
      { id: 'b', a: [1.5, 0], b: [4.5, 2 * H] },
      { id: 'c', a: [4.5, 0], b: [1.5, 2 * H] },
      { id: 'k1', a: [1.5, 0], b: [1.5, 2 * H] },
      { id: 'k2', a: [4.5, 0], b: [4.5, 2 * H] },
    ],
    recipes: [
      { id: 'enam', label: '3 garis lewat tengah', lines: ['a', 'b', 'c'] },
      { id: 'dua', label: '1 garis mendatar', lines: ['a'] },
      { id: 'pinggir', label: '2 garis tegak', lines: ['k1', 'k2'] },
    ],
  },
  {
    id: 'rumah',
    name: 'Rumah',
    color: '#f97316',
    pts: [[2, 0], [4, 3], [4, 7], [0, 7], [0, 3]],
    lines: [
      { id: 'atap', a: [0, 3], b: [4, 3] },
      { id: 'v', a: [2, 0], b: [2, 7] },
      { id: 'd1', a: [0, 3], b: [4, 7] },
    ],
    recipes: [
      { id: 'atap', label: 'Pisahkan atap', lines: ['atap'] },
      { id: 'belah', label: '1 garis tegak', lines: ['v'] },
      { id: 'atapmiring', label: 'Atap + garis miring', lines: ['atap', 'd1'] },
    ],
  },
];
export const CUT_SHAPE = Object.fromEntries(CUT_SHAPES.map((s) => [s.id, s])) as Record<CutShapeId, CutShape>;

/** Remove duplicate and collinear points. */
export function cleanPoly(pts: Pt[], eps = 1e-4): Pt[] {
  let out = pts.filter((p, i) => len(sub(p, pts[(i + 1) % pts.length])) > eps);
  let changed = true;
  while (changed && out.length > 3) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[(i - 1 + out.length) % out.length];
      const b = out[i];
      const c = out[(i + 1) % out.length];
      if (Math.abs(cross(sub(b, a), sub(c, b))) < eps * Math.max(1, len(sub(c, a)))) {
        out = out.filter((_, j) => j !== i);
        changed = true;
        break;
      }
    }
  }
  return out;
}

/** Split a convex polygon by the infinite line a–b. Returns 1 or 2 polygons. */
export function splitConvex(pts: Pt[], a: Pt, b: Pt): Pt[][] {
  const d = sub(b, a);
  const side = (p: Pt) => {
    const s = cross(d, sub(p, a)) / (len(d) || 1);
    return Math.abs(s) < 1e-7 ? 0 : s;
  };
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const sp = side(p);
    const sq = side(q);
    if (sp >= 0) left.push(p);
    if (sp <= 0) right.push(p);
    if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
      const t = sp / (sp - sq);
      const x: Pt = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      left.push(x);
      right.push(x);
    }
  }
  const L = cleanPoly(left);
  const R = cleanPoly(right);
  const min = polyArea(pts) * 1e-4;
  if (L.length < 3 || R.length < 3 || polyArea(L) < min || polyArea(R) < min) return [pts];
  return [L, R];
}

/** All pieces after applying the cuts (in order). */
export function cutPieces(shape: CutShapeId, cuts: string[]): Pt[][] {
  const s = CUT_SHAPE[shape];
  let pieces: Pt[][] = [s.pts];
  for (const id of cuts) {
    const l = s.lines.find((x) => x.id === id);
    if (!l) continue;
    pieces = pieces.flatMap((p) => splitConvex(p, l.a, l.b));
  }
  return pieces;
}

export type PolyKind = 'segitiga' | 'segitiga_siku' | 'persegi' | 'persegi_panjang' | 'jajar_genjang' | 'trapesium' | 'segi_empat' | 'segi_lima' | 'segi_enam' | 'segi_banyak';

const NAMES: Record<PolyKind, string> = {
  segitiga: 'Segitiga',
  segitiga_siku: 'Segitiga Siku-siku',
  persegi: 'Persegi',
  persegi_panjang: 'Persegi Panjang',
  jajar_genjang: 'Jajar Genjang',
  trapesium: 'Trapesium',
  segi_empat: 'Segi Empat',
  segi_lima: 'Segi Lima',
  segi_enam: 'Segi Enam',
  segi_banyak: 'Segi Banyak',
};
export const polyName = (k: PolyKind) => NAMES[k];

const parallel = (u: Pt, v: Pt) => Math.abs(cross(u, v)) < 1e-3 * len(u) * len(v);
const perpendicular = (u: Pt, v: Pt) => Math.abs(dot(u, v)) < 1e-3 * len(u) * len(v);

/** Name a polygon (segitiga, persegi, trapesium, …). */
export function classify(raw: Pt[]): PolyKind {
  const pts = cleanPoly(raw);
  const n = pts.length;
  const e = pts.map((p, i) => sub(pts[(i + 1) % n], p));
  if (n === 3) return e.some((u, i) => perpendicular(u, e[(i + 1) % 3])) ? 'segitiga_siku' : 'segitiga';
  if (n === 4) {
    const p02 = parallel(e[0], e[2]);
    const p13 = parallel(e[1], e[3]);
    if (p02 && p13) {
      if (perpendicular(e[0], e[1])) return Math.abs(len(e[0]) - len(e[1])) < 1e-3 * len(e[0]) ? 'persegi' : 'persegi_panjang';
      return 'jajar_genjang';
    }
    if (p02 || p13) return 'trapesium';
    return 'segi_empat';
  }
  if (n === 5) return 'segi_lima';
  if (n === 6) return 'segi_enam';
  return 'segi_banyak';
}

export interface NameCount {
  kind: PolyKind;
  name: string;
  count: number;
}
/** Group piece names with counts, most first. */
export function tally(pieces: Pt[][]): NameCount[] {
  const m = new Map<PolyKind, number>();
  for (const p of pieces) {
    const k = classify(p);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].map(([kind, count]) => ({ kind, name: NAMES[kind], count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const joinList = (xs: string[]) => (xs.length <= 1 ? xs.join('') : xs.length === 2 ? `${xs[0]} dan ${xs[1]}` : `${xs.slice(0, -1).join(', ')}, dan ${xs[xs.length - 1]}`);

/** "1 Persegi terurai menjadi 2 Segitiga Siku-siku." (text and spoken form) */
export function cutSentence(shape: CutShapeId, cuts: string[]): { text: string; speech: string } {
  const s = CUT_SHAPE[shape];
  const t = tally(cutPieces(shape, cuts));
  if (!cuts.length || t.reduce((a, b) => a + b.count, 0) < 2) {
    return { text: `1 ${s.name} masih utuh.`, speech: `Satu ${s.name.toLowerCase()} masih utuh.` };
  }
  return {
    text: `1 ${s.name} terurai menjadi ${joinList(t.map((x) => `${x.count} ${x.name}`))}.`,
    speech: `Satu ${s.name.toLowerCase()} terurai menjadi ${joinList(t.map((x) => `${countWord(x.count)} ${x.name.toLowerCase()}`))}.`,
  };
}

/** "2 Segitiga Siku-siku disatukan lagi menjadi 1 Persegi." */
export function joinSentence(shape: CutShapeId, cuts: string[]): { text: string; speech: string } {
  const s = CUT_SHAPE[shape];
  const t = tally(cutPieces(shape, cuts));
  return {
    text: `${joinList(t.map((x) => `${x.count} ${x.name}`))} disatukan lagi menjadi 1 ${s.name}.`,
    speech: `${joinList(t.map((x) => `${countWord(x.count)} ${x.name.toLowerCase()}`))} disatukan lagi menjadi satu ${s.name.toLowerCase()}.`,
  };
}

/** A cut line is valid when both ends lie on the outline and its middle is inside. */
export function validCut(shape: CutShape, l: CutLine): boolean {
  const onEdge = (p: Pt) => shape.pts.some((a, i) => segDist(p, a, shape.pts[(i + 1) % shape.pts.length]).d < 1e-6);
  const mid: Pt = [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2];
  return onEdge(l.a) && onEdge(l.b) && pointInPoly(mid, shape.pts) && splitConvex(shape.pts, l.a, l.b).length === 2;
}

/** The part of line a–b (extended) that lies inside a convex polygon, or null. */
export function chordIn(poly: Pt[], a: Pt, b: Pt): [Pt, Pt] | null {
  const d = sub(b, a);
  let t0 = -Infinity;
  let t1 = Infinity;
  // Cyrus–Beck against each edge (works for either winding)
  const c = mean(poly);
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const e = sub(q, p);
    let n: Pt = [-e[1], e[0]];
    if (dot(n, sub(c, p)) < 0) n = [-n[0], -n[1]]; // inward normal
    const num = dot(n, sub(a, p));
    const den = dot(n, d);
    if (Math.abs(den) < 1e-12) {
      if (num < 0) return null;
      continue;
    }
    const t = -num / den;
    if (den > 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
  }
  if (t1 - t0 < 1e-6) return null;
  const P = (t: number): Pt => [a[0] + d[0] * t, a[1] + d[1] * t];
  const A = P(t0);
  const B = P(t1);
  // ignore chords that only run along an edge of the piece
  const m: Pt = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const onEdge = poly.some((p, i) => segDist(m, p, poly[(i + 1) % poly.length]).d < 1e-6);
  return onEdge ? null : [A, B];
}
