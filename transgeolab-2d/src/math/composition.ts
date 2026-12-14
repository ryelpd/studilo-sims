/* ============================================================================
 * Composition of transformations (Modul 3). Every transformation of the
 * engine is an affine map  x' = a·x + b·y + e,  y' = c·x + d·y + f.
 * Chains are composed as affine maps, then classified so the inspector can
 * name the single equivalent transformation (when one exists) and explain the
 * pattern behind it (summed vectors, doubled angles, multiplied k, …).
 * ========================================================================== */

import {
  Pt,
  Refleksi,
  Transform,
  apply,
  applyAll,
  coordTex,
  describe,
  fmtCoord,
  ptTex,
  ptText,
  ruleTex,
} from './transform';

export interface Affine {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export const IDENTITY: Affine = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

const clean = (v: number) => {
  const r = Math.round(v * 1e9) / 1e9;
  return Object.is(r, -0) ? 0 : r;
};
const near = (u: number, v: number, tol = 1e-7) => Math.abs(u - v) <= tol;

/** Affine matrix of one transformation (read off the images of O, (1,0), (0,1)). */
export function toAffine(t: Transform): Affine {
  const o = apply(t, { x: 0, y: 0 });
  const ex = apply(t, { x: 1, y: 0 });
  const ey = apply(t, { x: 0, y: 1 });
  return { a: clean(ex.x - o.x), c: clean(ex.y - o.y), b: clean(ey.x - o.x), d: clean(ey.y - o.y), e: o.x, f: o.y };
}

export function applyAffine(m: Affine, p: Pt): Pt {
  return { x: clean(m.a * p.x + m.b * p.y + m.e), y: clean(m.c * p.x + m.d * p.y + m.f) };
}

/** second ∘ first (first is applied first). */
export function compose(second: Affine, first: Affine): Affine {
  return {
    a: clean(second.a * first.a + second.b * first.c),
    b: clean(second.a * first.b + second.b * first.d),
    c: clean(second.c * first.a + second.d * first.c),
    d: clean(second.c * first.b + second.d * first.d),
    e: clean(second.a * first.e + second.b * first.f + second.e),
    f: clean(second.c * first.e + second.d * first.f + second.f),
  };
}

/** Affine map of a chain; ts[0] is applied first. */
export function composeChain(ts: Transform[]): Affine {
  return ts.reduce((m, t) => compose(toAffine(t), m), IDENTITY);
}

export function affineEqual(m: Affine, n: Affine, tol = 1e-7): boolean {
  return near(m.a, n.a, tol) && near(m.b, n.b, tol) && near(m.c, n.c, tol) && near(m.d, n.d, tol) && near(m.e, n.e, tol) && near(m.f, n.f, tol);
}

/** [A, A', A'', …]: the pre-image followed by the image after every step. */
export function chainImages(pre: Pt[], ts: Transform[]): Pt[][] {
  const out: Pt[][] = [pre];
  for (const t of ts) out.push(applyAll(t, out[out.length - 1]));
  return out;
}

/* -------------------------------------------------------------------- lines */

/** A line through p with unit direction dir (canonical: dir.x > 0, or dir = (0, 1)). */
export interface LineRep {
  p: Pt;
  dir: Pt;
}

function canonicalDir(x: number, y: number): Pt {
  const L = Math.hypot(x, y) || 1;
  let ux = x / L, uy = y / L;
  if (ux < -1e-12 || (Math.abs(ux) <= 1e-12 && uy < 0)) {
    ux = -ux;
    uy = -uy;
  }
  const z = (v: number) => (Math.abs(v) < 1e-12 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-12 ? Math.sign(v) : v);
  return { x: z(ux), y: z(uy) };
}

/** Mirror line of a reflection (null for the point reflection in O). */
export function mirrorLine(t: Refleksi): LineRep | null {
  switch (t.mirror) {
    case 'sumbu-x':
      return { p: { x: 0, y: 0 }, dir: { x: 1, y: 0 } };
    case 'sumbu-y':
      return { p: { x: 0, y: 0 }, dir: { x: 0, y: 1 } };
    case 'y=x':
      return { p: { x: 0, y: 0 }, dir: canonicalDir(1, 1) };
    case 'y=-x':
      return { p: { x: 0, y: 0 }, dir: canonicalDir(1, -1) };
    case 'x=h':
      return { p: { x: t.h, y: 0 }, dir: { x: 0, y: 1 } };
    case 'y=k':
      return { p: { x: 0, y: t.k }, dir: { x: 1, y: 0 } };
    case 'O':
      return null;
  }
}

const cross = (u: Pt, v: Pt) => u.x * v.y - u.y * v.x;

/** "x = 2", "y = −1", "y = x", "y = −x + 3", "y = 2x − 1". */
export function lineText(l: LineRep): string {
  if (Math.abs(l.dir.x) < 1e-9) return `x = ${fmtCoord(l.p.x)}`;
  const m = l.dir.y / l.dir.x;
  const c = clean(l.p.y - m * l.p.x);
  if (Math.abs(m) < 1e-9) return `y = ${fmtCoord(c)}`;
  const mx = near(m, 1) ? 'x' : near(m, -1) ? '−x' : `${fmtCoord(m)}x`;
  if (Math.abs(c) < 1e-9) return `y = ${mx}`;
  return `y = ${mx} ${c > 0 ? '+' : '−'} ${fmtCoord(Math.abs(c))}`;
}

export const lineTex = (l: LineRep) => lineText(l).replace(/−/g, '-').replace(/(\d),(\d)/g, '$1{,}$2');

/** Intersection of two non-parallel lines. */
export function intersect(l1: LineRep, l2: LineRep): Pt | null {
  const den = cross(l1.dir, l2.dir);
  if (Math.abs(den) < 1e-12) return null;
  const w = { x: l2.p.x - l1.p.x, y: l2.p.y - l1.p.y };
  const s = cross(w, l2.dir) / den;
  return { x: clean(l1.p.x + s * l1.dir.x), y: clean(l1.p.y + s * l1.dir.y) };
}

/* ----------------------------------------------------------- classification */

export type Classification =
  | { type: 'identitas' }
  | { type: 'translasi'; a: number; b: number }
  | { type: 'rotasi'; c: Pt; deg: number }
  | { type: 'dilatasi'; c: Pt; k: number }
  | { type: 'refleksi'; line: LineRep }
  | { type: 'refleksi-geser'; line: LineRep; glide: Pt }
  | { type: 'rotasi-dilatasi'; c: Pt; deg: number; k: number }
  | { type: 'refleksi-dilatasi'; k: number };

/** Degrees normalised to (−180, 180], rounded to whole degrees when close. */
export function normDeg(deg: number): number {
  let d = ((deg % 360) + 360) % 360;
  if (d > 180 + 1e-9) d -= 360;
  const r = Math.round(d);
  d = Math.abs(d - r) < 1e-6 ? r : Math.round(d * 1e6) / 1e6;
  return d === -180 ? 180 : d;
}

/** Fixed point of x ↦ Lx + t when I − L is invertible. */
function fixedPoint(m: Affine): Pt {
  const p = 1 - m.a, q = -m.b, r = -m.c, s = 1 - m.d;
  const det = p * s - q * r;
  return { x: clean((m.e * s - q * m.f) / det), y: clean((p * m.f - r * m.e) / det) };
}

export function classify(m: Affine): Classification {
  const det = m.a * m.d - m.b * m.c;
  if (det > 0) {
    // L = s·R(θ)
    const s = Math.hypot(m.a, m.c);
    const deg = normDeg((Math.atan2(m.c, m.a) * 180) / Math.PI);
    if (near(s, 1, 1e-9)) {
      if (deg === 0) {
        if (Math.abs(m.e) < 1e-9 && Math.abs(m.f) < 1e-9) return { type: 'identitas' };
        return { type: 'translasi', a: clean(m.e), b: clean(m.f) };
      }
      return { type: 'rotasi', c: fixedPoint(m), deg };
    }
    if (deg === 0) return { type: 'dilatasi', c: fixedPoint(m), k: clean(s) };
    if (deg === 180) return { type: 'dilatasi', c: fixedPoint(m), k: clean(-s) };
    return { type: 'rotasi-dilatasi', c: fixedPoint(m), deg, k: clean(s) };
  }
  if (det < 0) {
    const s = Math.hypot(m.a, m.c);
    if (!near(s, 1, 1e-9)) return { type: 'refleksi-dilatasi', k: clean(s) };
    // L = [[cos2φ, sin2φ], [sin2φ, −cos2φ]]: mirror direction φ
    const phi = Math.atan2(m.c, m.a) / 2;
    const dir = canonicalDir(Math.cos(phi), Math.sin(phi));
    const g = m.e * dir.x + m.f * dir.y;
    const perp = { x: m.e - g * dir.x, y: m.f - g * dir.y };
    const line = { p: { x: clean(perp.x / 2), y: clean(perp.y / 2) }, dir };
    if (Math.abs(g) < 1e-9) return { type: 'refleksi', line };
    return { type: 'refleksi-geser', line, glide: { x: clean(g * dir.x), y: clean(g * dir.y) } };
  }
  // det = 0 only for k = 0 dilations: everything collapses onto a point
  return { type: 'dilatasi', c: { x: clean(m.e), y: clean(m.f) }, k: 0 };
}

const isO = (p: Pt) => Math.abs(p.x) < 1e-9 && Math.abs(p.y) < 1e-9;

/** Engine transformation equal to the classification (null when none of the 4 kinds fits). */
export function classificationToTransform(c: Classification): Transform | null {
  switch (c.type) {
    case 'identitas':
      return { kind: 'translasi', a: 0, b: 0 };
    case 'translasi':
      return { kind: 'translasi', a: c.a, b: c.b };
    case 'rotasi':
      return { kind: 'rotasi', center: isO(c.c) ? 'O' : 'P', cx: c.c.x, cy: c.c.y, deg: c.deg };
    case 'dilatasi':
      return { kind: 'dilatasi', center: isO(c.c) ? 'O' : 'P', cx: c.c.x, cy: c.c.y, k: c.k };
    case 'refleksi': {
      const { p, dir } = c.line;
      if (Math.abs(dir.x) < 1e-9) return p.x === 0 ? { kind: 'refleksi', mirror: 'sumbu-y', h: 0, k: 0 } : { kind: 'refleksi', mirror: 'x=h', h: p.x, k: 0 };
      if (Math.abs(dir.y) < 1e-9) return p.y === 0 ? { kind: 'refleksi', mirror: 'sumbu-x', h: 0, k: 0 } : { kind: 'refleksi', mirror: 'y=k', h: 0, k: p.y };
      const throughO = Math.abs(cross(p, dir)) < 1e-9;
      if (throughO && near(dir.x, dir.y)) return { kind: 'refleksi', mirror: 'y=x', h: 0, k: 0 };
      if (throughO && near(dir.x, -dir.y)) return { kind: 'refleksi', mirror: 'y=-x', h: 0, k: 0 };
      return null;
    }
    default:
      return null;
  }
}

/* ------------------------------------------------------------- formatting */

function linearTerm(coef: number, v: string, first: boolean): string {
  if (Math.abs(coef) < 1e-9) return '';
  const sign = coef < 0 ? '-' : first ? '' : '+';
  const abs = Math.abs(coef);
  const num = near(abs, 1, 1e-9) ? '' : coordTex(abs);
  return `${first ? sign : ` ${sign} `}${num}${v}`;
}

function exprTex(cx: number, cy: number, k: number): string {
  let s = linearTerm(cx, 'x', true);
  s += linearTerm(cy, 'y', s === '');
  if (Math.abs(k) > 1e-9 || s === '') {
    if (s === '') s = coordTex(k);
    else s += k < 0 ? ` - ${coordTex(-k)}` : ` + ${coordTex(k)}`;
  }
  return s;
}

/** "(−y + 1,\; x − 2)" — the combined image rule. */
export function affineTex(m: Affine): string {
  return `(${exprTex(m.a, m.b, m.e)},\\; ${exprTex(m.c, m.d, m.f)})`;
}

/** Name of the point with n primes: A, A', A'', A'''. */
export const primed = (n: number, base = 'A') => `${base}${"'".repeat(n)}`;

/** ruleTex of a step, relabelled A^(i) → A^(i+1). */
export function stepRuleTex(t: Transform, i: number): string {
  return ruleTex(t)
    .replace(/^A\(x, y\)/, `${primed(i)}(x, y)`)
    .replace(/\} A'/, `} ${primed(i + 1)}`);
}

/* ---------------------------------------------------------- equivalence */

export interface Equivalent {
  cls: Classification;
  /** engine transformation (null when it is no single basic transformation, or a mirror the engine lacks) */
  transform: Transform | null;
  /** true when one of the 4 basic transformations (or the identity) is equivalent */
  single: boolean;
  title: string;
  /** combined rule A(x, y) → A^(n)(…) */
  ruleTex: string;
  /** why: the pattern behind the result */
  reason: string;
  reasonTex?: string;
}

const binom = (a: number, b: number) => `\\binom{${coordTex(a)}}{${coordTex(b)}}`;
const degTex = (d: number) => `${coordTex(d)}^\\circ`;
const paren = (v: number) => (v < 0 ? `(${coordTex(v)})` : coordTex(v));

function classTitle(c: Classification, t: Transform | null): string {
  switch (c.type) {
    case 'identitas':
      return 'Identitas (bangun kembali ke posisi semula)';
    case 'refleksi':
      return t ? describe(t) : `Refleksi terhadap garis ${lineText(c.line)}`;
    case 'refleksi-geser':
      return `Refleksi geser: cermin ${lineText(c.line)}, lalu geser T(${fmtCoord(c.glide.x)}, ${fmtCoord(c.glide.y)})`;
    case 'rotasi-dilatasi':
      return `Rotasi ${c.deg}° dan dilatasi k = ${fmtCoord(c.k)} dengan pusat sama ${ptText(c.c)}`;
    case 'refleksi-dilatasi':
      return `Gabungan refleksi dan dilatasi (k = ${fmtCoord(c.k)})`;
    default:
      return t ? describe(t) : '';
  }
}

function explain(ts: Transform[], c: Classification): { reason: string; reasonTex?: string } {
  const kinds = ts.map((t) => t.kind);
  // translations: vectors add
  if (kinds.every((k) => k === 'translasi')) {
    const tr = ts as Array<Extract<Transform, { kind: 'translasi' }>>;
    const a = tr.reduce((s, t) => s + t.a, 0), b = tr.reduce((s, t) => s + t.b, 0);
    return {
      reason: 'Translasi berturut-turut setara dengan satu translasi yang vektornya adalah jumlah vektor-vektornya. Urutannya tidak berpengaruh.',
      reasonTex: `${tr.map((t) => binom(t.a, t.b)).join(' + ')} = ${binom(clean(a), clean(b))}`,
    };
  }
  // two reflections
  if (ts.length === 2 && kinds.every((k) => k === 'refleksi')) {
    const l1 = mirrorLine(ts[0] as Refleksi), l2 = mirrorLine(ts[1] as Refleksi);
    if (l1 && l2) {
      if (Math.abs(cross(l1.dir, l2.dir)) < 1e-9) {
        // parallel: perpendicular vector from mirror 1 to mirror 2
        const w = { x: l2.p.x - l1.p.x, y: l2.p.y - l1.p.y };
        const along = w.x * l1.dir.x + w.y * l1.dir.y;
        const v = { x: clean(w.x - along * l1.dir.x), y: clean(w.y - along * l1.dir.y) };
        const d = Math.hypot(v.x, v.y);
        if (d < 1e-9) return { reason: 'Dicerminkan dua kali terhadap garis yang sama: bangun kembali ke posisi semula (identitas).' };
        return {
          reason: `Dua refleksi terhadap garis sejajar (jarak d = ${fmtCoord(clean(d))}) setara dengan translasi sejauh 2d = ${fmtCoord(clean(2 * d))}, tegak lurus cermin, dari cermin pertama menuju cermin kedua.`,
          reasonTex: `2\\vec{d} = 2${binom(v.x, v.y)} = ${binom(clean(2 * v.x), clean(2 * v.y))}`,
        };
      }
      const P = intersect(l1, l2)!;
      const ang = (Math.atan2(l2.dir.y, l2.dir.x) - Math.atan2(l1.dir.y, l1.dir.x)) * (180 / Math.PI);
      let alpha = ((ang % 180) + 180) % 180;
      if (alpha > 90 + 1e-9) alpha -= 180;
      alpha = normDeg(alpha);
      return {
        reason: `Dua refleksi terhadap garis yang berpotongan di ${isO(P) ? 'O(0, 0)' : `P${ptText(P)}`} setara dengan rotasi berpusat di titik potong itu sebesar 2 × sudut dari cermin pertama ke cermin kedua.`,
        reasonTex: `\\theta = 2\\alpha = 2 \\cdot ${paren(alpha)}^\\circ = ${degTex(normDeg(2 * alpha))}`,
      };
    }
  }
  // rotations about one centre: angles add
  if (kinds.every((k) => k === 'rotasi')) {
    const rs = ts.map((t) => ({ t: t as Extract<Transform, { kind: 'rotasi' }> }));
    const c0 = rs[0].t.center === 'O' ? { x: 0, y: 0 } : { x: rs[0].t.cx, y: rs[0].t.cy };
    const same = rs.every(({ t }) => {
      const c = t.center === 'O' ? { x: 0, y: 0 } : { x: t.cx, y: t.cy };
      return near(c.x, c0.x) && near(c.y, c0.y);
    });
    if (same) {
      const sum = rs.reduce((s, r) => s + r.t.deg, 0);
      return {
        reason: 'Rotasi berturut-turut dengan pusat yang sama setara dengan satu rotasi sebesar jumlah sudutnya (pusat tetap).',
        reasonTex: `\\theta = ${rs.map((r) => degTex(r.t.deg)).join(' + ').replace(/\+ -/g, '- ')} = ${degTex(sum)}${normDeg(sum) !== sum ? ` \\equiv ${degTex(normDeg(sum))}` : ''}`,
      };
    }
    if (c.type === 'translasi') return { reason: 'Rotasi dengan pusat berbeda yang sudut totalnya kelipatan 360° menghasilkan sebuah translasi.' };
    return { reason: 'Rotasi dengan pusat berbeda: sudut tetap dijumlahkan, tetapi pusat rotasi gabungannya berpindah.' };
  }
  // dilations about one centre: k multiplies
  if (kinds.every((k) => k === 'dilatasi')) {
    const ds = ts as Array<Extract<Transform, { kind: 'dilatasi' }>>;
    const cOf = (t: (typeof ds)[number]) => (t.center === 'O' ? { x: 0, y: 0 } : { x: t.cx, y: t.cy });
    const c0 = cOf(ds[0]);
    const same = ds.every((t) => near(cOf(t).x, c0.x) && near(cOf(t).y, c0.y));
    if (same) {
      const prod = ds.reduce((s, t) => s * t.k, 1);
      return {
        reason: 'Dilatasi berturut-turut dengan pusat yang sama setara dengan satu dilatasi yang faktor skalanya hasil kali faktor-faktornya.',
        reasonTex: `k = ${ds.map((t) => paren(t.k)).join(' \\times ')} = ${coordTex(clean(prod))}`,
      };
    }
    return { reason: 'Dilatasi dengan pusat berbeda: faktor skala tetap dikalikan, tetapi pusatnya berpindah.' };
  }
  switch (c.type) {
    case 'refleksi-geser':
      return { reason: 'Hasilnya membalik orientasi (seperti refleksi) sekaligus menggeser sejajar cermin. Tidak ada satu dari 4 transformasi dasar yang setara.' };
    case 'rotasi-dilatasi':
      return { reason: 'Hasilnya memutar sekaligus mengubah ukuran. Tidak ada satu dari 4 transformasi dasar yang setara.' };
    case 'refleksi-dilatasi':
      return { reason: 'Hasilnya membalik orientasi sekaligus mengubah ukuran. Tidak ada satu dari 4 transformasi dasar yang setara.' };
    default:
      return { reason: 'Diperoleh dengan menyubstitusikan rumus langkah pertama ke rumus langkah berikutnya, lalu mencocokkan hasilnya dengan salah satu rumus dasar.' };
  }
}

export function equivalentSingle(ts: Transform[]): Equivalent {
  const m = composeChain(ts);
  const cls = classify(m);
  const transform = classificationToTransform(cls);
  const single = cls.type !== 'refleksi-geser' && cls.type !== 'rotasi-dilatasi' && cls.type !== 'refleksi-dilatasi';
  const { reason, reasonTex } = explain(ts, cls);
  return {
    cls,
    transform,
    single,
    title: classTitle(cls, transform),
    ruleTex: `A(x, y) \\longrightarrow ${primed(ts.length)}${affineTex(m)}`,
    reason,
    reasonTex,
  };
}

/* --------------------------------------------------------------- ordering */

export interface OrderAnalysis {
  /** the chain in reversed order */
  swapped: Transform[];
  /** true when the reversed order gives a different result */
  matters: boolean;
  affine: Affine;
  swappedAffine: Affine;
}

export function orderAnalysis(ts: Transform[]): OrderAnalysis {
  const swapped = [...ts].reverse();
  const affine = composeChain(ts);
  const swappedAffine = composeChain(swapped);
  return { swapped, matters: !affineEqual(affine, swappedAffine), affine, swappedAffine };
}

/** "A(2, 1)" → KaTeX with primes. */
export const labelledPtTex = (p: Pt, primes: number, i = 0) => `${primed(primes, String.fromCharCode(65 + i))}${ptTex(p)}`;
