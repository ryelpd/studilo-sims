/* ============================================================================
 * Flat shapes (bangun datar) for BentukLab: names, features and geometry in
 * unit coordinates (centred on 0,0, about 2 units across, y down like SVG).
 * Pure functions, used by every 2D module (inspector, tangram, scissors).
 * ========================================================================== */

export type Pt = [number, number];

export type FlatId =
  | 'segitiga'
  | 'segitiga_siku'
  | 'persegi'
  | 'persegi_panjang'
  | 'segi_lima'
  | 'segi_enam'
  | 'trapesium'
  | 'jajar_genjang'
  | 'lingkaran'
  | 'setengah_lingkaran';

export interface FlatShape {
  id: FlatId;
  name: string;
  /** straight sides */
  straight: number;
  /** curved sides */
  curved: number;
  /** corners (sudut) = corner points (titik sudut) for these shapes */
  corners: number;
  /** outline points (polygons); for curved shapes the straight part only */
  points: Pt[];
  /** friendly paper colour */
  color: string;
}

export function regularPolygon(n: number, r = 1, rotDeg = -90): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((rotDeg + (360 / n) * i) * Math.PI) / 180;
    out.push([+(r * Math.cos(a)).toFixed(4), +(r * Math.sin(a)).toFixed(4)]);
  }
  return out;
}

export const FLAT: Record<FlatId, FlatShape> = {
  segitiga: { id: 'segitiga', name: 'Segitiga', straight: 3, curved: 0, corners: 3, points: [[0, -0.95], [1, 0.8], [-1, 0.8]], color: '#f97316' },
  segitiga_siku: { id: 'segitiga_siku', name: 'Segitiga Siku-siku', straight: 3, curved: 0, corners: 3, points: [[-0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]], color: '#fb923c' },
  persegi: { id: 'persegi', name: 'Persegi', straight: 4, curved: 0, corners: 4, points: [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]], color: '#3b82f6' },
  persegi_panjang: { id: 'persegi_panjang', name: 'Persegi Panjang', straight: 4, curved: 0, corners: 4, points: [[-1.2, -0.65], [1.2, -0.65], [1.2, 0.65], [-1.2, 0.65]], color: '#22c55e' },
  segi_lima: { id: 'segi_lima', name: 'Segi Lima', straight: 5, curved: 0, corners: 5, points: regularPolygon(5, 1), color: '#a855f7' },
  segi_enam: { id: 'segi_enam', name: 'Segi Enam', straight: 6, curved: 0, corners: 6, points: regularPolygon(6, 1, 0), color: '#eab308' },
  trapesium: { id: 'trapesium', name: 'Trapesium', straight: 4, curved: 0, corners: 4, points: [[-0.55, -0.6], [0.55, -0.6], [1.15, 0.6], [-1.15, 0.6]], color: '#14b8a6' },
  jajar_genjang: { id: 'jajar_genjang', name: 'Jajar Genjang', straight: 4, curved: 0, corners: 4, points: [[-0.6, -0.6], [1.2, -0.6], [0.6, 0.6], [-1.2, 0.6]], color: '#06b6d4' },
  lingkaran: { id: 'lingkaran', name: 'Lingkaran', straight: 0, curved: 1, corners: 0, points: [], color: '#ec4899' },
  setengah_lingkaran: { id: 'setengah_lingkaran', name: 'Setengah Lingkaran', straight: 1, curved: 1, corners: 2, points: [[1, 0.45], [-1, 0.45]], color: '#f43f5e' },
};

/** The shapes of Sub-Lab 1A, in the PRD's order. */
export const INSPECT_FLATS: FlatId[] = ['segitiga', 'persegi', 'persegi_panjang', 'segi_lima', 'segi_enam', 'lingkaran'];

export function rotatePts(pts: Pt[], deg: number, c: Pt = [0, 0]): Pt[] {
  const a = (deg * Math.PI) / 180;
  const cs = Math.cos(a);
  const sn = Math.sin(a);
  return pts.map(([x, y]) => {
    const dx = x - c[0];
    const dy = y - c[1];
    return [+(c[0] + dx * cs - dy * sn).toFixed(4), +(c[1] + dx * sn + dy * cs).toFixed(4)];
  });
}

export const scalePts = (pts: Pt[], s: number, at: Pt = [0, 0]): Pt[] => pts.map(([x, y]) => [at[0] + x * s, at[1] + y * s]);

/** Sides as point pairs [a, b] (closing side included). */
export function edgesOf(pts: Pt[]): Array<[Pt, Pt]> {
  return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
}

export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Signed polygon area (shoelace); positive for clockwise in SVG (y down). */
export function area(pts: Pt[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

export function centroid(pts: Pt[]): Pt {
  const n = pts.length || 1;
  return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
}

export const toPath = (pts: Pt[]) => (pts.length ? `M ${pts.map((p) => `${p[0]} ${p[1]}`).join(' L ')} Z` : '');

/** Interior angle (degrees) at corner i. */
export function cornerAngle(pts: Pt[], i: number): number {
  const p = pts[i];
  const a = pts[(i - 1 + pts.length) % pts.length];
  const b = pts[(i + 1) % pts.length];
  const v1 = [a[0] - p[0], a[1] - p[1]];
  const v2 = [b[0] - p[0], b[1] - p[1]];
  const c = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1]));
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
}

/** SVG path of the small arc that marks corner i (radius r), drawn inside the shape. */
export function cornerArc(pts: Pt[], i: number, r: number): string {
  const p = pts[i];
  const a = pts[(i - 1 + pts.length) % pts.length];
  const b = pts[(i + 1) % pts.length];
  const u = (q: Pt): Pt => {
    const d = dist(p, q);
    return [p[0] + ((q[0] - p[0]) / d) * r, p[1] + ((q[1] - p[1]) / d) * r];
  };
  const s = u(a);
  const e = u(b);
  // sweep so the arc bends inside the shape
  const cross = (a[0] - p[0]) * (b[1] - p[1]) - (a[1] - p[1]) * (b[0] - p[0]);
  const sweep = cross > 0 ? 1 : 0;
  if (Math.abs(cornerAngle(pts, i) - 90) < 0.5) {
    // right angle: the little square
    const m: Pt = [s[0] + (e[0] - p[0]), s[1] + (e[1] - p[1])];
    return `M ${s[0]} ${s[1]} L ${m[0]} ${m[1]} L ${e[0]} ${e[1]}`;
  }
  return `M ${s[0]} ${s[1]} A ${r} ${r} 0 0 ${sweep} ${e[0]} ${e[1]}`;
}

/** "Segitiga punya 3 sisi lurus dan 3 sudut." */
export function flatSentence(id: FlatId): string {
  const s = FLAT[id];
  if (id === 'lingkaran') return 'Lingkaran punya 1 sisi lengkung dan tidak punya sudut.';
  if (s.curved) return `${s.name} punya ${s.straight} sisi lurus, ${s.curved} sisi lengkung, dan ${s.corners} sudut.`;
  return `${s.name} punya ${s.straight} sisi lurus dan ${s.corners} sudut.`;
}

/** Point on segment a→b at t. */
export const lerpPt = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
