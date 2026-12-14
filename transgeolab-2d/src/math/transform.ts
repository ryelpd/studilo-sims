/* ============================================================================
 * 2D affine transformation engine for translasi, refleksi, rotasi, dilatasi,
 * plus the five image properties of Modul 2. Points are plain numbers; the
 * results are cleaned (snapped to 1e-9) so grid inputs give exact integers,
 * halves, thirds… which `fmtCoord` / `coordTex` print as simple fractions.
 * ========================================================================== */

export interface Pt {
  x: number;
  y: number;
}

export type TransformKind = 'translasi' | 'refleksi' | 'rotasi' | 'dilatasi';

export type MirrorKind = 'sumbu-x' | 'sumbu-y' | 'O' | 'y=x' | 'y=-x' | 'x=h' | 'y=k';

export interface Translasi {
  kind: 'translasi';
  a: number;
  b: number;
}
export interface Refleksi {
  kind: 'refleksi';
  mirror: MirrorKind;
  h: number;
  k: number;
}
export interface Rotasi {
  kind: 'rotasi';
  /** pusat: 'O' = origin, 'P' = movable point (cx, cy) */
  center: 'O' | 'P';
  cx: number;
  cy: number;
  /** degrees, positive = berlawanan arah jarum jam */
  deg: number;
}
export interface Dilatasi {
  kind: 'dilatasi';
  center: 'O' | 'P';
  cx: number;
  cy: number;
  k: number;
}
export type Transform = Translasi | Refleksi | Rotasi | Dilatasi;

export const TRANSFORM_LABEL: Record<TransformKind, string> = {
  translasi: 'Translasi',
  refleksi: 'Refleksi',
  rotasi: 'Rotasi',
  dilatasi: 'Dilatasi',
};

export const MIRROR_LABEL: Record<MirrorKind, string> = {
  'sumbu-x': 'Sumbu-x',
  'sumbu-y': 'Sumbu-y',
  O: 'Titik asal O',
  'y=x': 'Garis y = x',
  'y=-x': 'Garis y = −x',
  'x=h': 'Garis x = h',
  'y=k': 'Garis y = k',
};

export function defaultTransform(kind: TransformKind): Transform {
  switch (kind) {
    case 'translasi':
      return { kind, a: 4, b: 2 };
    case 'refleksi':
      return { kind, mirror: 'sumbu-y', h: -1, k: -1 };
    case 'rotasi':
      return { kind, center: 'O', cx: -1, cy: -1, deg: 90 };
    case 'dilatasi':
      return { kind, center: 'O', cx: -2, cy: -1, k: 2 };
  }
}

/* ------------------------------------------------------------------ shapes */

export type ShapeKind = 'segitiga' | 'persegi-panjang' | 'trapesium' | 'bebas';

export const SHAPE_LABEL: Record<ShapeKind, string> = {
  segitiga: 'Segitiga',
  'persegi-panjang': 'Persegi Panjang',
  trapesium: 'Trapesium',
  bebas: 'Poligon Bebas',
};

export const SHAPE_PRESETS: Record<ShapeKind, Pt[]> = {
  segitiga: [
    { x: 2, y: 1 },
    { x: 5, y: 1 },
    { x: 2, y: 4 },
  ],
  'persegi-panjang': [
    { x: 1, y: 1 },
    { x: 5, y: 1 },
    { x: 5, y: 3 },
    { x: 1, y: 3 },
  ],
  trapesium: [
    { x: 1, y: 1 },
    { x: 6, y: 1 },
    { x: 5, y: 3 },
    { x: 2, y: 3 },
  ],
  bebas: [
    { x: 1, y: 1 },
    { x: 4, y: 0 },
    { x: 6, y: 2 },
    { x: 4, y: 4 },
    { x: 2, y: 3 },
  ],
};

export const vertexLabel = (i: number, primes = 0) => `${String.fromCharCode(65 + i)}${"'".repeat(primes)}`;

/* ---------------------------------------------------------------- applying */

const clean = (v: number) => {
  const r = Math.round(v * 1e9) / 1e9;
  return Object.is(r, -0) ? 0 : r;
};
const P = (x: number, y: number): Pt => ({ x: clean(x), y: clean(y) });

export function center(t: Rotasi | Dilatasi): Pt {
  return t.center === 'O' ? { x: 0, y: 0 } : { x: t.cx, y: t.cy };
}

/** Exact sin/cos for multiples of 90°. */
export function cosSin(deg: number): [number, number] {
  const n = ((deg % 360) + 360) % 360;
  if (n === 0) return [1, 0];
  if (n === 90) return [0, 1];
  if (n === 180) return [-1, 0];
  if (n === 270) return [0, -1];
  const r = (deg * Math.PI) / 180;
  return [Math.cos(r), Math.sin(r)];
}

export function reflectPoint(m: Refleksi, p: Pt): Pt {
  switch (m.mirror) {
    case 'sumbu-x':
      return P(p.x, -p.y);
    case 'sumbu-y':
      return P(-p.x, p.y);
    case 'O':
      return P(-p.x, -p.y);
    case 'y=x':
      return P(p.y, p.x);
    case 'y=-x':
      return P(-p.y, -p.x);
    case 'x=h':
      return P(2 * m.h - p.x, p.y);
    case 'y=k':
      return P(p.x, 2 * m.k - p.y);
  }
}

export function apply(t: Transform, p: Pt): Pt {
  switch (t.kind) {
    case 'translasi':
      return P(p.x + t.a, p.y + t.b);
    case 'refleksi':
      return reflectPoint(t, p);
    case 'rotasi': {
      const c = center(t);
      const [co, si] = cosSin(t.deg);
      const dx = p.x - c.x, dy = p.y - c.y;
      return P(c.x + dx * co - dy * si, c.y + dx * si + dy * co);
    }
    case 'dilatasi': {
      const c = center(t);
      return P(c.x + t.k * (p.x - c.x), c.y + t.k * (p.y - c.y));
    }
  }
}

export const applyAll = (t: Transform, pts: Pt[]) => pts.map((p) => apply(t, p));

/**
 * Point at animation progress u ∈ [0, 1]: translations slide, rotations travel
 * along their arc, dilations grow along the projection ray, reflections fold
 * straight across the mirror (the shape flattens onto it halfway).
 */
export function applyPartial(t: Transform, p: Pt, u: number): Pt {
  if (u >= 1) return apply(t, p);
  if (u <= 0) return p;
  switch (t.kind) {
    case 'translasi':
      return { x: p.x + t.a * u, y: p.y + t.b * u };
    case 'rotasi': {
      const c = center(t);
      const r = (t.deg * u * Math.PI) / 180;
      const dx = p.x - c.x, dy = p.y - c.y;
      return { x: c.x + dx * Math.cos(r) - dy * Math.sin(r), y: c.y + dx * Math.sin(r) + dy * Math.cos(r) };
    }
    case 'dilatasi': {
      const c = center(t);
      const f = 1 + (t.k - 1) * u;
      return { x: c.x + f * (p.x - c.x), y: c.y + f * (p.y - c.y) };
    }
    case 'refleksi': {
      const q = reflectPoint(t, p);
      return { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u };
    }
  }
}

/* --------------------------------------------------------------- formatting */

/** Recognises simple fractions (denominator ≤ 12). */
export function asFraction(v: number): { n: number; d: number } | null {
  for (let d = 1; d <= 12; d++) {
    const n = Math.round(v * d);
    if (Math.abs(n / d - v) < 1e-9) return { n, d };
  }
  return null;
}

/** "3", "−2", "2,5", "1/3", "≈1,41". */
export function fmtCoord(v: number): string {
  const f = asFraction(v);
  const minus = (s: string) => s.replace(/^-/, '−');
  if (f) {
    if (f.d === 1) return minus(`${f.n}`);
    if (f.d === 2 || f.d === 4 || f.d === 5 || f.d === 10) return minus(`${Number((f.n / f.d).toFixed(2))}`.replace('.', ','));
    return minus(`${f.n}/${f.d}`);
  }
  return `≈${minus(v.toFixed(2).replace('.', ','))}`;
}

export function coordTex(v: number): string {
  const f = asFraction(v);
  if (f && f.d !== 1 && !(f.d === 2 || f.d === 4 || f.d === 5 || f.d === 10)) {
    return `${f.n < 0 ? '-' : ''}\\tfrac{${Math.abs(f.n)}}{${f.d}}`;
  }
  return fmtCoord(v).replace('−', '-').replace('≈', '\\approx ').replace(',', '{,}');
}

export const ptText = (p: Pt) => `(${fmtCoord(p.x)}, ${fmtCoord(p.y)})`;
export const ptTex = (p: Pt) => `(${coordTex(p.x)},\\,${coordTex(p.y)})`;

/** "(x + 4, y − 2)" style image rule, in KaTeX. */
function plus(expr: string, v: number) {
  if (v === 0) return expr;
  return v > 0 ? `${expr} + ${coordTex(v)}` : `${expr} - ${coordTex(-v)}`;
}

export function ruleTex(t: Transform): string {
  switch (t.kind) {
    case 'translasi':
      return `A(x, y) \\xrightarrow{T\\binom{${coordTex(t.a)}}{${coordTex(t.b)}}} A'(${plus('x', t.a)},\\; ${plus('y', t.b)})`;
    case 'refleksi': {
      const img: Record<MirrorKind, string> = {
        'sumbu-x': '(x,\\; -y)',
        'sumbu-y': '(-x,\\; y)',
        O: '(-x,\\; -y)',
        'y=x': '(y,\\; x)',
        'y=-x': '(-y,\\; -x)',
        'x=h': `(2\\cdot${t.h < 0 ? `(${coordTex(t.h)})` : coordTex(t.h)} - x,\\; y)`,
        'y=k': `(x,\\; 2\\cdot${t.k < 0 ? `(${coordTex(t.k)})` : coordTex(t.k)} - y)`,
      };
      const name: Record<MirrorKind, string> = {
        'sumbu-x': '\\text{sumbu-}x',
        'sumbu-y': '\\text{sumbu-}y',
        O: 'O(0,0)',
        'y=x': 'y=x',
        'y=-x': 'y=-x',
        'x=h': `x=${coordTex(t.h)}`,
        'y=k': `y=${coordTex(t.k)}`,
      };
      return `A(x, y) \\xrightarrow{M_{${name[t.mirror]}}} A'${img[t.mirror]}`;
    }
    case 'rotasi': {
      const c = center(t);
      const label = `R[${t.center === 'O' ? 'O' : `P${ptTex(c)}`},\\,${t.deg}^\\circ]`;
      const n = ((t.deg % 360) + 360) % 360;
      if (t.center === 'O') {
        const img: Record<number, string> = { 0: '(x,\\; y)', 90: '(-y,\\; x)', 180: '(-x,\\; -y)', 270: '(y,\\; -x)' };
        if (img[n]) return `A(x, y) \\xrightarrow{${label}} A'${img[n]}`;
      } else {
        const X = c.x === 0 ? 'x' : `(${plus('x', -c.x)})`;
        const Y = c.y === 0 ? 'y' : `(${plus('y', -c.y)})`;
        const img: Record<number, string> = {
          0: '(x,\\; y)',
          90: `(${plus(`-${Y}`, c.x)},\\; ${plus(X, c.y)})`,
          180: `(${plus(`-${X}`, c.x)},\\; ${plus(`-${Y}`, c.y)})`,
          270: `(${plus(Y, c.x)},\\; ${plus(`-${X}`, c.y)})`,
        };
        if (img[n]) return `A(x, y) \\xrightarrow{${label}} A'${img[n]}`;
      }
      return `A(x, y) \\xrightarrow{${label}} A'(x\\cos\\theta - y\\sin\\theta,\\; x\\sin\\theta + y\\cos\\theta)`;
    }
    case 'dilatasi': {
      const c = center(t);
      const k = coordTex(t.k);
      if (t.center === 'O') return `A(x, y) \\xrightarrow{[O,\\,${k}]} A'(${k}x,\\; ${k}y)`;
      const kk = t.k < 0 ? `(${k})` : k;
      return `A(x, y) \\xrightarrow{[P${ptTex(c)},\\,${k}]} A'(${plus(`${kk}(${plus('x', -c.x)})`, c.x)},\\; ${plus(`${kk}(${plus('y', -c.y)})`, c.y)})`;
    }
  }
}

/** Short human description: "Translasi T(4, 2)". */
export function describe(t: Transform): string {
  switch (t.kind) {
    case 'translasi':
      return `Translasi T(${fmtCoord(t.a)}, ${fmtCoord(t.b)})`;
    case 'refleksi':
      return `Refleksi terhadap ${t.mirror === 'x=h' ? `garis x = ${fmtCoord(t.h)}` : t.mirror === 'y=k' ? `garis y = ${fmtCoord(t.k)}` : MIRROR_LABEL[t.mirror].toLowerCase()}`;
    case 'rotasi':
      return `Rotasi ${t.deg}° ${t.deg >= 0 ? '(berlawanan jarum jam)' : '(searah jarum jam)'} pusat ${t.center === 'O' ? 'O' : `P${ptText(center(t))}`}`;
    case 'dilatasi':
      return `Dilatasi k = ${fmtCoord(t.k)} pusat ${t.center === 'O' ? 'O' : `P${ptText(center(t))}`}`;
  }
}

/* --------------------------------------------------------------- properties */

export const dist = (p: Pt, q: Pt) => Math.hypot(q.x - p.x, q.y - p.y);

export function sideLengths(pts: Pt[]): number[] {
  return pts.map((p, i) => dist(p, pts[(i + 1) % pts.length]));
}

/** Interior angles in degrees (for simple polygons), vertex i between edges to i-1 and i+1. */
export function interiorAngles(pts: Pt[]): number[] {
  const n = pts.length;
  const sgn = Math.sign(signedArea(pts)) || 1;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const v1 = { x: a.x - p.x, y: a.y - p.y };
    const v2 = { x: b.x - p.x, y: b.y - p.y };
    const cross = v1.x * v2.y - v1.y * v2.x;
    const dot = v1.x * v2.x + v1.y * v2.y;
    let ang = (Math.atan2(Math.abs(cross), dot) * 180) / Math.PI;
    // reflex vertex: the turn goes against the polygon's winding
    if (cross * sgn > 1e-12) ang = 360 - ang;
    return ang;
  });
}

/** Shoelace area with sign (+ = berlawanan arah jarum jam). */
export function signedArea(pts: Pt[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    s += p.x * q.y - q.x * p.y;
  }
  return s / 2;
}

export const area = (pts: Pt[]) => Math.abs(signedArea(pts));

export type Orientation = 'berlawanan' | 'searah' | 'datar';

export function orientation(pts: Pt[]): Orientation {
  const a = signedArea(pts);
  return Math.abs(a) < 1e-12 ? 'datar' : a > 0 ? 'berlawanan' : 'searah';
}

export const ORIENTATION_LABEL: Record<Orientation, string> = {
  berlawanan: 'berlawanan arah jarum jam',
  searah: 'searah jarum jam',
  datar: 'tidak terdefinisi (titik segaris)',
};

export function centroid(pts: Pt[]): Pt {
  const n = pts.length || 1;
  return { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n };
}

export interface PropertyReport {
  sides: { pre: number[]; img: number[]; ratio: number | null; preserved: boolean };
  angles: { pre: number[]; img: number[]; preserved: boolean };
  area: { pre: number; img: number; ratio: number | null; preserved: boolean };
  orientation: { pre: Orientation; img: Orientation; preserved: boolean };
  relation: 'kongruen' | 'sebangun' | 'tidak-terdefinisi';
}

const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

export function compareProperties(pre: Pt[], img: Pt[]): PropertyReport {
  const sp = sideLengths(pre), si = sideLengths(img);
  const ratio = sp[0] > 1e-12 ? si[0] / sp[0] : null;
  const sidesSame = sp.every((v, i) => near(v, si[i]));
  const ap = interiorAngles(pre), ai = interiorAngles(img);
  // reflections reverse the vertex order, but the angle at each labelled vertex stays the same
  const anglesSame = ap.every((v, i) => near(v, ai[i], 1e-6));
  const Ap = area(pre), Ai = area(img);
  const op = orientation(pre), oi = orientation(img);
  const similar = ratio !== null && sp.every((v, i) => near(si[i], v * ratio)) && anglesSame;
  return {
    sides: { pre: sp, img: si, ratio, preserved: sidesSame },
    angles: { pre: ap, img: ai, preserved: anglesSame },
    area: { pre: Ap, img: Ai, ratio: Ap > 1e-12 ? Ai / Ap : null, preserved: near(Ap, Ai) },
    orientation: { pre: op, img: oi, preserved: op === oi },
    relation: Ap < 1e-12 ? 'tidak-terdefinisi' : sidesSame && anglesSame ? 'kongruen' : similar ? 'sebangun' : 'tidak-terdefinisi',
  };
}

/** Rotation angles offered as snaps (PRD: ±90, ±180, ±270). */
export const ROTATION_SNAPS = [90, 180, 270, -90, -180, -270];
