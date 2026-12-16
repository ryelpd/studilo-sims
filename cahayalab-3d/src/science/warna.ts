import {
  add,
  clamp,
  colorName,
  dot,
  glassIndex,
  LIGHT_FILTERS,
  mul,
  newtonBlend,
  norm,
  OBJECT_REFLECT,
  prismPolygon,
  reflect,
  reflectedLight,
  refract,
  SPECTRUM,
  sub,
  traceThroughPolygon,
  type Band,
  type FilterId,
  type ObjectId,
  type RGB,
  type V2,
} from './optics';

/* ============================================================================
 * Modul 3 — Cahaya & Warna: module-specific maths on top of optics.ts.
 *  - prism bench layout (top view, 2D = world x,z) and the 7-colour trace
 *  - one magnified raindrop (side view) for "setiap tetes hujan = prisma kecil"
 *  - Newton disc speed words
 *  - what each object looks like under each filter (+ kid-friendly sentence)
 * ========================================================================== */

/* ------------------------------------------------------------ prism bench */

/** Prism centre, side and the orientation that the slider's 0° maps to. */
export const PRISM = {
  center: [0, 0] as V2,
  side: 0.16,
  /** slider 0 → a clean spectrum near minimum deviation */
  baseDeg: -26,
  /** torch lens (the beam runs along +x, a bit toward the apex) */
  torch: [-0.5, 0.035] as V2,
  dir: [1, 0] as V2,
  minDeg: -40,
  maxDeg: 40,
};

export function prismPoly(angleDeg: number) {
  return prismPolygon(PRISM.center, PRISM.side, PRISM.baseDeg + angleDeg);
}

/** White screen: centred on the green ray at slider 0, 0.5 m after the prism. */
export const PRISM_SCREEN = (() => {
  const green = SPECTRUM[3];
  const t = traceThroughPolygon(PRISM.torch, PRISM.dir, prismPoly(0), glassIndex(green.nm), 1);
  const exit = t.points[t.points.length - 2];
  const center = add(exit, mul(t.dir, 0.5));
  const normal = mul(t.dir, -1); // faces back to the prism
  const tangent: V2 = [-normal[1], normal[0]];
  return { center, normal, tangent, half: 0.27 };
})();

export interface PrismRay {
  band: Band;
  /** polyline: torch → entry → … → end (screen or a fading far point) */
  points: V2[];
  hit: boolean;
  /** total internal reflections inside the glass */
  tir: number;
  /** where it lands on the screen (null = misses it) */
  onScreen: V2 | null;
  /** position across the screen, metres from its centre (+ = tangent side) */
  across: number;
}

export type PrismStatus = 'pelangi' | 'sebagian' | 'pantul' | 'meleset';

function hitScreen(o: V2, d: V2): { p: V2; across: number } | null {
  const { center, normal, tangent, half } = PRISM_SCREEN;
  const den = dot(d, normal);
  if (den > -1e-6) return null; // moving away from / along the screen face
  const t = dot(sub(center, o), normal) / den;
  if (t <= 0) return null;
  const p = add(o, mul(d, t));
  const across = dot(sub(p, center), tangent);
  if (Math.abs(across) > half) return null;
  return { p, across };
}

/** Trace the white torch beam through the prism, one ray per rainbow colour. */
export function tracePrism(angleDeg: number, far = 0.75): { rays: PrismRay[]; status: PrismStatus; entry: V2 | null } {
  const poly = prismPoly(clamp(angleDeg, PRISM.minDeg, PRISM.maxDeg));
  const rays = SPECTRUM.map<PrismRay>((band) => {
    const t = traceThroughPolygon(PRISM.torch, PRISM.dir, poly, glassIndex(band.nm), far);
    const pts = t.points.slice(0, -1);
    const last = pts[pts.length - 1];
    const s = t.hit ? hitScreen(last, t.dir) : null;
    pts.push(s ? s.p : add(last, mul(t.dir, far)));
    return { band, points: pts, hit: t.hit, tir: t.tir, onScreen: s?.p ?? null, across: s?.across ?? 0 };
  });
  const entry = rays[0].hit ? rays[0].points[1] : null;
  const clean = rays.filter((r) => r.hit && r.tir === 0 && r.onScreen).length;
  const status: PrismStatus = !rays[0].hit ? 'meleset' : clean === 7 ? 'pelangi' : clean > 0 ? 'sebagian' : 'pantul';
  return { rays, status, entry };
}

export const PRISM_STATUS_TEXT: Record<PrismStatus, string> = {
  pelangi: 'Pelangi lengkap di layar',
  sebagian: 'Sebagian warna terpantul di dalam prisma',
  pantul: 'Cahaya terpantul di dalam prisma',
  meleset: 'Cahaya tidak mengenai prisma',
};

/* ---------------------------------------------------------------- raindrop */

/** Water index with exaggerated dispersion (so the magnified drop shows a fan). */
export function waterIndex(nm: number) {
  return 1.3195 + 5200 / (nm * nm);
}

function circleHit(o: V2, d: V2, c: V2, r: number, inside: boolean): V2 | null {
  const oc = sub(o, c);
  const b = dot(oc, d);
  const cc = dot(oc, oc) - r * r;
  const disc = b * b - cc;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t = inside ? -b + s : -b - s;
  if (t <= 1e-9) return null;
  return add(o, mul(d, t));
}

/**
 * Side view of one raindrop (unit radius, centre 0): sunlight comes along +x
 * at height `b` (0…1). Light refracts in, reflects once at the back, refracts
 * out. Returns the polyline and the angle (deg) between the exit ray and the
 * way back to the sun — ~42° for red, ~40° for violet (the rainbow angle).
 */
export function traceDrop(n: number, b = 0.86, far = 2) {
  const c: V2 = [0, 0];
  const o: V2 = [-3, b];
  const d0: V2 = [1, 0];
  const p1 = circleHit(o, d0, c, 1, false)!;
  const d1 = refract(d0, p1, 1, n)!;
  const p2 = circleHit(p1, d1, c, 1, true)!;
  const d2 = reflect(d1, p2);
  const p3 = circleHit(p2, d2, c, 1, true)!;
  const d3 = refract(d2, p3, n, 1) ?? reflect(d2, p3);
  const back: V2 = [-1, 0];
  const angle = (Math.acos(clamp(dot(norm(d3), back), -1, 1)) * 180) / Math.PI;
  return { points: [o, p1, p2, p3, add(p3, mul(d3, far))] as V2[], out: d3, angle };
}

/* ------------------------------------------------------------ Newton disc */

export const NEWTON_MAX_RPS = 14;

export function newtonSpeedWord(rps: number) {
  if (rps < 0.05) return 'Diam';
  if (rps < 2) return 'Pelan';
  if (rps < 6) return 'Sedang';
  if (rps < 10) return 'Cepat';
  return 'Sangat cepat';
}

/** What the eye sees on the spinning disc. */
export function newtonSeen(rps: number) {
  const k = newtonBlend(rps);
  if (k < 0.15) return 'Tujuh warna terlihat jelas';
  if (k < 0.75) return 'Warna mulai bercampur';
  return 'Warna menyatu, tampak putih';
}

/* --------------------------------------------------- warna benda (3B) */

export const OBJECT_IDS: ObjectId[] = ['apel', 'daun', 'balok', 'kertas'];
export const FILTER_IDS: FilterId[] = ['putih', 'merah', 'hijau', 'biru'];

/** The single colour each object keeps (the rest it absorbs). */
const OWN: Record<ObjectId, { word: string; key: 'r' | 'g' | 'b' | 'all' }> = {
  apel: { word: 'merah', key: 'r' },
  daun: { word: 'hijau', key: 'g' },
  balok: { word: 'biru', key: 'b' },
  kertas: { word: 'semua warna', key: 'all' },
};

export function seenRgb(obj: ObjectId, filter: FilterId): RGB {
  return reflectedLight(OBJECT_REFLECT[obj].rgb, LIGHT_FILTERS[filter].rgb);
}

export function seenName(obj: ObjectId, filter: FilterId) {
  return colorName(seenRgb(obj, filter));
}

export function isDark(obj: ObjectId, filter: FilterId) {
  return seenName(obj, filter) === 'Gelap / Hitam';
}

/** Only a little light comes back (e.g. a blue block under green light). */
export function isDim(obj: ObjectId, filter: FilterId) {
  const c = seenRgb(obj, filter);
  return !isDark(obj, filter) && Math.max(c[0], c[1], c[2]) < 0.3;
}

/** colorName() plus "redup" when only a little light is reflected. */
export function seenLabel(obj: ObjectId, filter: FilterId) {
  return isDim(obj, filter) ? `${seenName(obj, filter)} redup` : seenName(obj, filter);
}

const lightWord = (f: FilterId) => (f === 'putih' ? 'Cahaya putih' : `Cahaya ${LIGHT_FILTERS[f].name.toLowerCase()}`);

/** 1–2 kid-friendly sentences for one object under one filter. */
export function explainColor(obj: ObjectId, filter: FilterId) {
  const name = OBJECT_REFLECT[obj].name;
  const own = OWN[obj];
  const seen = seenName(obj, filter).toLowerCase();
  if (own.key === 'all') {
    return filter === 'putih'
      ? `${name} memantulkan semua warna cahaya, jadi tampak putih.`
      : `${name} memantulkan semua warna. ${lightWord(filter)} hanya membawa warna ${LIGHT_FILTERS[filter].name.toLowerCase()}, jadi kertas tampak ${seen}.`;
  }
  if (filter === 'putih') return `${lightWord(filter)} berisi banyak warna. ${name} menyerap warna lain dan hanya memantulkan warna ${own.word} ke mata, jadi tampak ${own.word}.`;
  if (isDim(obj, filter))
    return `${name} terutama memantulkan warna ${own.word}. ${lightWord(filter)} tidak punya warna ${own.word}, jadi hanya sedikit cahaya yang terpantul: tampak ${seen} redup (agak gelap).`;
  if (isDark(obj, filter))
    return `${name} hanya memantulkan warna ${own.word}. ${lightWord(filter)} tidak punya warna ${own.word}, jadi ${name.split(' ')[0].toLowerCase()} tampak gelap.`;
  return `${lightWord(filter)} punya warna ${own.word}. ${name} memantulkannya ke mata, jadi tetap tampak ${seen}.`;
}

/** Normalised display colour + brightness of the light bouncing to the eye. */
export function seenBeam(obj: ObjectId, filter: FilterId) {
  const c = seenRgb(obj, filter);
  const m = Math.max(c[0], c[1], c[2]);
  const to255 = (v: number) => Math.round(clamp(v / Math.max(1e-6, m), 0, 1) * 255);
  const hex = `#${[c[0], c[1], c[2]].map((v) => to255(v).toString(16).padStart(2, '0')).join('')}`;
  return { hex, strength: m, dark: isDark(obj, filter) };
}
