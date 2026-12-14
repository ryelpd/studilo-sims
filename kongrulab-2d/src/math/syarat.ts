/* ============================================================================
 * Modul 2 — Lab Uji Dalil Kekongruenan Segitiga: pure geometry of the
 * "locked elements + one free point" experiment.
 *
 *   Reference ABC: A = (0, 0), one side on the +x axis.
 *   Experiment DEF (D ↔ A, E ↔ B, F ↔ C): D is the origin of its own frame,
 *   the locked elements fix everything except ONE free vertex that moves on
 *   a 1-D track (circle or ray). The triangle "closes" (all locked elements
 *   satisfied) only at the solutions of the track — 1 (unik), 2 (ambigu),
 *   0 (tidak ada) or ∞ (Sd-Sd-Sd).
 *
 * Notation: a = BC, b = CA, c = AB, α = ∠A, β = ∠B, γ = ∠C.
 * Angles in degrees, lengths in cm.
 * ========================================================================== */

import { P, Pt, RigidFit, add, angleAt, apexASA, circleRay, cross, dir, dist, dot, heading, rad, rotate, scale, sub, triangleExists } from './geom';

export type PresetId = 'sss' | 'sas' | 'asa' | 'aas' | 'hl' | 'aaa' | 'ssa';
export type ElemKey = 'a' | 'b' | 'c' | 'alpha' | 'beta' | 'gamma';
export type Tri = [Pt, Pt, Pt];
export type Vals = Record<ElemKey, number>;

export const SIDE_KEYS: ElemKey[] = ['c', 'a', 'b'];
export const ANGLE_KEYS: ElemKey[] = ['alpha', 'beta', 'gamma'];
export const isSide = (k: ElemKey) => k === 'a' || k === 'b' || k === 'c';

/** Vertex indices of each side / the vertex of each angle. */
export const SIDE_VERTS: Record<'a' | 'b' | 'c', [number, number]> = { c: [0, 1], a: [1, 2], b: [2, 0] };
export const ANGLE_VERT: Record<'alpha' | 'beta' | 'gamma', number> = { alpha: 0, beta: 1, gamma: 2 };

const REF_NAMES = ['A', 'B', 'C'];
const EXP_NAMES = ['D', 'E', 'F'];

/** "AB" / "∠A" for the reference, "DE" / "∠D" for the experiment. */
export function elemName(k: ElemKey, exp = false): string {
  const n = exp ? EXP_NAMES : REF_NAMES;
  if (isSide(k)) {
    const [i, j] = SIDE_VERTS[k as 'a' | 'b' | 'c'];
    const [p, q] = i < j ? [i, j] : [j, i];
    return n[p] + n[q];
  }
  return '∠' + n[ANGLE_VERT[k as 'alpha' | 'beta' | 'gamma']];
}

/** Same in TeX (\angle A). */
export function elemTex(k: ElemKey, exp = false): string {
  const s = elemName(k, exp);
  return s.startsWith('∠') ? `\\angle ${s.slice(1)}` : s;
}

export type TrackKind = 'circle' | 'ray';

export interface PresetDef {
  id: PresetId;
  /** "S-Sd-S" */
  code: string;
  name: string;
  /** a congruence criterion (true) or a counterexample (false) */
  valid: boolean;
  /** locked elements, in notation order */
  locked: ElemKey[];
  /** the locked element that is only satisfied when the triangle closes */
  target: ElemKey | null;
  /** index of the free vertex in DEF */
  free: 1 | 2;
  track: TrackKind;
  /** the closing test is drawn as a compass arc (circle) or a ray */
  targetShape: 'circle' | 'ray' | 'none';
  /** reference vertex lying on the +x axis / the free apex of ABC */
  baseVertex: 1 | 2;
  apexVertex: 1 | 2;
  summary: string;
  explanation: string;
  hint: string;
}

export const PRESETS: Record<PresetId, PresetDef> = {
  sss: {
    id: 'sss',
    code: 'S-S-S',
    name: 'Sisi–Sisi–Sisi',
    valid: true,
    locked: ['c', 'b', 'a'],
    target: 'a',
    free: 2,
    track: 'circle',
    targetShape: 'circle',
    baseVertex: 1,
    apexVertex: 2,
    summary: 'Ketiga sisi terkunci — bangun menjadi kaku sempurna.',
    explanation:
      'DE dan DF terkunci, jadi F hanya bisa berputar pada lingkaran berjari-jari DF di sekitar D. Sisi EF juga terkunci: busur jangka dari E memotong lingkaran itu tepat di 2 titik yang saling bercermin terhadap DE. Kedua posisi menghasilkan segitiga yang sama (hanya dibalik), jadi segitiganya unik.',
    hint: 'Seret titik F mengelilingi D. Perhatikan: segitiga hanya “menutup” (EF tepat) di atas atau tepat di cerminannya di bawah DE.',
  },
  sas: {
    id: 'sas',
    code: 'S-Sd-S',
    name: 'Sisi–Sudut–Sisi',
    valid: true,
    locked: ['c', 'alpha', 'b'],
    target: 'alpha',
    free: 2,
    track: 'circle',
    targetShape: 'ray',
    baseVertex: 1,
    apexVertex: 2,
    summary: 'Dua sisi dan sudut apitnya terkunci — sisi ketiga otomatis tunggal.',
    explanation:
      'Panjang DF terkunci, jadi F bergerak pada lingkaran di sekitar D. Sudut apit ∠D juga terkunci: kaki sudutnya hanya memotong lingkaran di satu titik (dan cerminannya). Karena itu sisi ketiga EF tidak bisa memilih panjang lain — otomatis sama dengan BC.',
    hint: 'Putar F di sekitar D. Lihat panjang EF berubah-ubah, tetapi saat ∠D tepat, EF selalu sama dengan BC.',
  },
  asa: {
    id: 'asa',
    code: 'Sd-S-Sd',
    name: 'Sudut–Sisi–Sudut',
    valid: true,
    locked: ['alpha', 'c', 'beta'],
    target: 'beta',
    free: 2,
    track: 'ray',
    targetShape: 'ray',
    baseVertex: 1,
    apexVertex: 2,
    summary: 'Satu sisi dan dua sudut di ujungnya terkunci — titik potong kedua kaki sudut tunggal.',
    explanation:
      'Sisi DE dan ∠D terkunci, jadi F hanya bisa bergeser sepanjang kaki sudut D. Kaki sudut E (∠E terkunci) memotong kaki sudut D di tepat satu titik — dua garis tidak sejajar hanya berpotongan sekali.',
    hint: 'Geser F sepanjang kaki sudut D. Hanya ada satu tempat ∠E tepat sama dengan ∠B.',
  },
  aas: {
    id: 'aas',
    code: 'Sd-Sd-S',
    name: 'Sudut–Sudut–Sisi',
    valid: true,
    locked: ['alpha', 'beta', 'a'],
    target: 'alpha',
    free: 1,
    track: 'ray',
    targetShape: 'ray',
    baseVertex: 1,
    apexVertex: 2,
    summary: 'Dua sudut dan satu sisi yang bukan apitnya terkunci — sudut ketiga otomatis 180° − α − β.',
    explanation:
      'Sisi EF terkunci bersama ∠E, jadi EF seperti tongkat kaku yang ikut bergeser bersama E di sepanjang alas. Ujung F harus menyentuh kaki sudut D (∠D terkunci) — dan itu hanya terjadi di satu posisi. Sudut ketiga pasti ∠F = 180° − ∠D − ∠E, sehingga sebenarnya ini sama dengan Sd-S-Sd pada sisi EF.',
    hint: 'Seret titik E sepanjang alas. Tongkat EF ikut bergeser; cari satu-satunya posisi saat F tepat di kaki sudut D.',
  },
  hl: {
    id: 'hl',
    code: 'Sd-Sd-S',
    name: 'Sisi Miring–Sisi Siku (HL)',
    valid: true,
    locked: ['alpha', 'a', 'c'],
    target: 'a',
    free: 2,
    track: 'ray',
    targetShape: 'circle',
    baseVertex: 1,
    apexVertex: 2,
    summary: 'Segitiga siku-siku: sisi miring dan satu sisi siku terkunci — segitiga unik.',
    explanation:
      'Sudut D siku-siku, jadi F bergerak pada garis tegak lurus DE. Sisi miring EF terkunci: busur jangka dari E memotong garis tegak itu tepat sekali di atas alas. Sisi siku DF otomatis = √(EF² − DE²) menurut Pythagoras.',
    hint: 'Geser F naik-turun pada garis siku. Hanya satu tinggi yang membuat sisi miring EF tepat sama dengan BC.',
  },
  aaa: {
    id: 'aaa',
    code: 'Sd-Sd-Sd',
    name: 'Sudut–Sudut–Sudut',
    valid: false,
    locked: ['alpha', 'beta', 'gamma'],
    target: null,
    free: 1,
    track: 'ray',
    targetShape: 'none',
    baseVertex: 1,
    apexVertex: 2,
    summary: 'Ketiga sudut terkunci, tetapi tidak ada sisi — ukuran bebas membesar atau mengecil.',
    explanation:
      'Tidak ada satu pun sisi yang terkunci, jadi E bisa digeser ke mana saja sepanjang alas dan F ikut menyesuaikan. Semua segitiga yang terbentuk punya sudut yang identik (sebangun), tetapi ukurannya berbeda. Sebangun belum tentu kongruen!',
    hint: 'Tarik slider Perbesaran atau seret E. Sudut tetap, sisi berubah — Uji Impit hanya berhasil saat k = 1.',
  },
  ssa: {
    id: 'ssa',
    code: 'S-S-Sd',
    name: 'Sisi–Sisi–Sudut (bukan apit)',
    valid: false,
    locked: ['c', 'alpha', 'a'],
    target: 'a',
    free: 2,
    track: 'ray',
    targetShape: 'circle',
    baseVertex: 2,
    apexVertex: 1,
    summary: 'Dua sisi dan sudut yang BUKAN apitnya terkunci — kasus ambigu.',
    explanation:
      'DE dan ∠D terkunci, jadi E diam dan F bergeser sepanjang alas. Busur jangka berjari-jari EF dari E dapat memotong alas di 2 titik berbeda: satu menghasilkan segitiga tumpul, satu lagi segitiga lancip. Dua segitiga berbeda memenuhi syarat yang sama, jadi S-S-Sd tidak menjamin kongruen.',
    hint: 'Tekan “Ayun Jangka”, lalu bandingkan F₁ dan F₂ dengan Uji Impit. Ubah panjang EF untuk melihat kasus 0, 1, atau 2 segitiga.',
  },
};

/** Presets shown in the picker (HL lives under Sd-Sd-S). */
export const PRESET_ORDER: PresetId[] = ['sss', 'sas', 'asa', 'aas', 'aaa', 'ssa'];

/* -------------------------------------------------------------- measuring */

export function measure(t: Tri): Vals {
  const [A, B, C] = t;
  return {
    a: dist(B, C),
    b: dist(C, A),
    c: dist(A, B),
    alpha: angleAt(B, A, C),
    beta: angleAt(A, B, C),
    gamma: angleAt(A, C, B),
  };
}

export const LEN_TOL = 0.05;
export const DEG_TOL = 0.5;

export function elemEqual(k: ElemKey, x: number, y: number) {
  return Math.abs(x - y) <= (isSide(k) ? LEN_TOL : DEG_TOL);
}

/* --------------------------------------------------- reference triangles */

const O = P(0, 0);

export function defaultRef(id: PresetId): Tri {
  switch (id) {
    case 'sss': {
      const B = P(7, 0);
      // b = AC = 5, a = BC = 6
      const x = (49 + 25 - 36) / 14;
      return [O, B, P(x, Math.sqrt(25 - x * x))];
    }
    case 'sas':
      return [O, P(7, 0), scale(dir(50), 5)];
    case 'asa': {
      const B = P(7, 0);
      return [O, B, apexASA(O, B, 55, 45)!];
    }
    case 'aas': {
      const c = (5.5 * Math.sin(rad(70))) / Math.sin(rad(50));
      const B = P(c, 0);
      return [O, B, apexASA(O, B, 50, 60)!];
    }
    case 'hl':
      return [O, P(6, 0), P(0, Math.sqrt(64 - 36))];
    case 'aaa': {
      const B = P(6, 0);
      return [O, B, apexASA(O, B, 50, 65)!];
    }
    case 'ssa': {
      const B = scale(dir(40), 6);
      const sols = circleRay(B, 4.5, O, P(1, 0));
      return [O, B, P(Math.max(...sols.map((p) => p.x)), 0)];
    }
  }
}

/** Constrain a dragged reference vertex (A stays at the origin). */
export function constrainRef(id: PresetId, ref: Tri, idx: number, p: Pt): Tri {
  const d = PRESETS[id];
  const out: Tri = [ref[0], ref[1], ref[2]];
  const r1 = (v: number) => Math.round(v * 10) / 10;
  if (idx === d.baseVertex) {
    out[idx] = P(r1(Math.min(12, Math.max(2, p.x))), 0);
  } else if (idx === d.apexVertex) {
    if (id === 'hl') out[idx] = P(0, r1(Math.min(10, Math.max(1.5, p.y))));
    else out[idx] = P(r1(Math.min(13, Math.max(-5, p.x))), r1(Math.min(10, Math.max(1, p.y))));
  }
  return out;
}

/* ------------------------------------------------------------ experiment */

/** Experiment DEF for track parameter t (angle in ° for circle tracks, cm for rays). */
export function expTriangle(id: PresetId, v: Vals, t: number, D: Pt = O): Tri {
  switch (id) {
    case 'sss':
    case 'sas':
      return [D, add(D, P(v.c, 0)), add(D, scale(dir(t), v.b))];
    case 'asa':
      return [D, add(D, P(v.c, 0)), add(D, scale(dir(v.alpha), t))];
    case 'aas': {
      const E = add(D, P(t, 0));
      return [D, E, add(E, scale(dir(180 - v.beta), v.a))];
    }
    case 'hl':
      return [D, add(D, P(v.c, 0)), add(D, P(0, t))];
    case 'aaa': {
      const E = add(D, P(t, 0));
      return [D, E, apexASA(D, E, v.alpha, v.beta) ?? add(D, scale(dir(v.alpha), t))];
    }
    case 'ssa':
      return [D, add(D, scale(dir(v.alpha), v.c)), add(D, P(t, 0))];
  }
}

/** Fixed (non-free) part of the experiment that the target construction uses. */
export function expE(id: PresetId, v: Vals, D: Pt = O): Pt {
  if (id === 'ssa') return add(D, scale(dir(v.alpha), v.c));
  return add(D, P(v.c, 0));
}

/**
 * Track parameters where the triangle closes (every locked element holds).
 * `null` = infinitely many (Sd-Sd-Sd). Ray solutions are sorted ascending.
 */
export function solutions(id: PresetId, v: Vals): number[] | null {
  switch (id) {
    case 'sss': {
      if (!triangleExists(v.a, v.b, v.c)) return [];
      const cos = (v.b * v.b + v.c * v.c - v.a * v.a) / (2 * v.b * v.c);
      const th = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
      return [th, -th];
    }
    case 'sas':
      return v.alpha > 0 && v.alpha < 180 ? [v.alpha, -v.alpha] : [];
    case 'asa':
      if (v.alpha + v.beta >= 180 - 1e-9) return [];
      return [(v.c * Math.sin(rad(v.beta))) / Math.sin(rad(v.alpha + v.beta))];
    case 'aas': {
      const g = 180 - v.alpha - v.beta;
      if (g <= 1e-9) return [];
      return [(v.a * Math.sin(rad(g))) / Math.sin(rad(v.alpha))];
    }
    case 'hl':
      return v.a > v.c + 1e-9 ? [Math.sqrt(v.a * v.a - v.c * v.c)] : [];
    case 'aaa':
      return v.alpha + v.beta < 180 - 1e-9 ? null : [];
    case 'ssa':
      return circleRay(expE('ssa', v), v.a, O, P(1, 0))
        .map((p) => p.x)
        .sort((x, y) => x - y);
  }
}

/** Track range [min, max] for ray tracks (cm). Circle tracks are (−180, 180]. */
export function trackRange(id: PresetId, v: Vals): [number, number] {
  const sols = solutions(id, v) ?? [];
  const sMax = sols.length ? Math.max(...sols) : 0;
  switch (id) {
    case 'asa':
      return [0.3, Math.max(sMax * 1.6, v.c * 1.1, 4)];
    case 'aas':
      return [0.5, Math.max(sMax * 1.6, v.a * 1.6, 4)];
    case 'hl':
      return [0.3, Math.max(sMax * 1.6, v.c * 0.9, 4)];
    case 'aaa':
      return [v.c * 0.4, v.c * 1.8];
    case 'ssa':
      return [0.3, Math.max(sMax + 2, v.c * Math.cos(rad(v.alpha)) + v.a + 1.5, 4)];
    default:
      return [-180, 180];
  }
}

const wrap180 = (a: number) => {
  let x = ((a + 180) % 360 + 360) % 360 - 180;
  if (x <= -180) x += 360;
  return x;
};

/** Track parameter of the point on the track nearest to p (p relative to D). */
export function projectTrack(id: PresetId, v: Vals, p: Pt, prev: number): number {
  const def = PRESETS[id];
  if (def.track === 'circle') return Math.hypot(p.x, p.y) < 1e-6 ? prev : wrap180(heading(O, p));
  const [lo, hi] = trackRange(id, v);
  let t: number;
  if (id === 'asa') t = dot(p, dir(v.alpha));
  else if (id === 'hl') t = p.y;
  else t = p.x;
  return Math.min(hi, Math.max(lo, t));
}

/** Angular / linear distance between two track parameters. */
export function trackGap(id: PresetId, t0: number, t1: number) {
  return PRESETS[id].track === 'circle' ? Math.abs(wrap180(t0 - t1)) : Math.abs(t0 - t1);
}

/** Index of the solution at parameter t, or −1 (∞-case: always closes → 0). */
export function closingIndex(id: PresetId, v: Vals, t: number): number {
  const sols = solutions(id, v);
  if (sols === null) return 0;
  const tol = PRESETS[id].track === 'circle' ? 0.05 : 1e-3;
  return sols.findIndex((s) => trackGap(id, s, t) <= tol);
}

/* ---------------------------------------------------------- uniqueness */

export type UniqKind = 'unik' | 'ganda' | 'tidak-ada' | 'tak-hingga';

export interface Uniqueness {
  kind: UniqKind;
  /** number of closing positions (∞ → Infinity) */
  count: number;
  /** the 2 positions are mirror images across the base (same triangle) */
  mirrorPair: boolean;
}

export function uniqueness(id: PresetId, v: Vals): Uniqueness {
  const sols = solutions(id, v);
  if (sols === null) return { kind: 'tak-hingga', count: Infinity, mirrorPair: false };
  if (sols.length === 0) return { kind: 'tidak-ada', count: 0, mirrorPair: false };
  if (id === 'sss' || id === 'sas') return { kind: 'unik', count: sols.length, mirrorPair: true };
  if (sols.length >= 2) return { kind: 'ganda', count: sols.length, mirrorPair: false };
  return { kind: 'unik', count: 1, mirrorPair: false };
}

/** S-S-Sd case analysis: h = c·sin α against a (and c). */
export function ssaCase(v: Vals): { h: number; kind: 'nol' | 'siku' | 'dua' | 'satu' } {
  const h = v.c * Math.sin(rad(v.alpha));
  const n = solutions('ssa', v)?.length ?? 0;
  if (n === 0) return { h, kind: 'nol' };
  if (n === 2) return { h, kind: 'dua' };
  return { h, kind: Math.abs(v.a - h) < 1e-6 || v.alpha >= 90 ? 'siku' : 'satu' };
}

/** "lancip" / "siku-siku" / "tumpul" by the largest angle. */
export function triangleType(t: Tri): 'lancip' | 'siku-siku' | 'tumpul' {
  const m = measure(t);
  const big = Math.max(m.alpha, m.beta, m.gamma);
  if (Math.abs(big - 90) <= DEG_TOL) return 'siku-siku';
  return big > 90 ? 'tumpul' : 'lancip';
}

/* --------------------------------------------------- compass sweep range */

/**
 * Angular range (CCW, degrees) of the compass arc centred at `c` that passes
 * over the given solution points with some margin; `fallback` when none.
 */
export function sweepRange(c: Pt, pts: Pt[], fallback: [number, number], margin = 30): [number, number] {
  if (pts.length === 0) return fallback;
  const hs = pts.map((p) => heading(c, p));
  if (hs.length === 1) return [hs[0] - margin, hs[0] + margin];
  const [h0, h1] = hs;
  const ccw = (((h1 - h0) % 360) + 360) % 360;
  return ccw <= 180 ? [h0 - margin, h0 + ccw + margin] : [h1 - margin, h1 + (360 - ccw) + margin];
}

/* ------------------------------------------------------------- Uji Impit */

/**
 * Rigid motion for the Uji Impit of DEF onto ABC the way it is done by hand:
 * D onto A, ray DE along AB, flipped when the orientation differs. For a
 * congruent pair this is the exact fit; otherwise the shared corner stays
 * aligned and the mismatch shows up at the far vertices.
 */
export function anchorFit(src: Tri, dst: Tri): RigidFit {
  const flip = Math.sign(cross(sub(src[1], src[0]), sub(src[2], src[0]))) !== Math.sign(cross(sub(dst[1], dst[0]), sub(dst[2], dst[0])));
  const loc = (p: Pt) => {
    const v = sub(p, src[0]);
    return flip ? P(v.x, -v.y) : v;
  };
  const angle = heading(P(0, 0), sub(dst[1], dst[0])) - heading(P(0, 0), loc(src[1]));
  const map = (p: Pt) => add(dst[0], rotate(loc(p), angle));
  const residual = Math.sqrt(src.reduce((t, p, i) => t + dist(map(p), dst[i]) ** 2, 0) / 3);
  return { flip, angle, from: src[0], to: dst[0], residual };
}

/* ---------------------------------------------------------------- layout */

/** Points (experiment frame, D = origin) that the experiment drawing occupies. */
export function expExtent(id: PresetId, v: Vals): Pt[] {
  const pts: Pt[] = [O, expE(id, v)];
  const sols = solutions(id, v) ?? [];
  if (PRESETS[id].track === 'circle') {
    pts.push(P(-v.b, -v.b), P(v.b, v.b));
  } else {
    const [, hi] = trackRange(id, v);
    if (id === 'aaa') {
      pts.push(...expTriangle(id, v, v.c * 1.5));
    } else {
      pts.push(...expTriangle(id, v, hi));
    }
  }
  if (PRESETS[id].targetShape === 'circle') {
    const E = expE(id, v);
    for (const s of sols) {
      const F = expTriangle(id, v, s)[2];
      pts.push(F);
      // compass arc around the hit point
      const h = heading(E, F);
      pts.push(add(E, scale(dir(h + 25), v.a)), add(E, scale(dir(h - 25), v.a)));
    }
  }
  for (const s of sols) pts.push(...expTriangle(id, v, s));
  return pts;
}

export const LAYOUT_GAP = 3;

/** x of the experiment's D so that it sits right of ABC with a gap. */
export function expOriginX(id: PresetId, ref: Tri, v: Vals): number {
  const need = (r: Tri, vv: Vals) => Math.max(...r.map((p) => p.x)) + LAYOUT_GAP - Math.min(...expExtent(id, vv).map((p) => p.x));
  const r0 = defaultRef(id);
  const base = Math.ceil(need(r0, measure(r0)));
  return Math.max(base, Math.ceil(need(ref, v)));
}

/** All points to frame (reference + experiment). */
export function framePoints(id: PresetId, ref: Tri, v: Vals): Pt[] {
  const ox = expOriginX(id, ref, v);
  const e = expExtent(id, v).map((p) => add(p, P(ox, 0)));
  const ys = [...ref, ...e].map((p) => p.y);
  const minY = Math.min(...ys) - 1.6; // captions under the shapes
  return [...ref, ...e, P(0, minY), P(ox, minY)];
}

/** Relative position of the free vertex from the pointer (helper for tests / UI). */
export function relTo(D: Pt, p: Pt): Pt {
  return sub(p, D);
}
