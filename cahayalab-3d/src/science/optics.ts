/* ============================================================================
 * Deterministic optics used by every module (PRD §5 "raycasting 3D
 * deterministik"). Pure functions, no three.js, unit tested in optics.test.ts.
 * Everything is qualitative-friendly for SD Kelas V: the numbers drive what is
 * drawn; the HUD only shows simple words ("tegak", "lebih kecil", …).
 * ========================================================================== */

export type V2 = [number, number];

export const add = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];
export const mul = (a: V2, k: number): V2 => [a[0] * k, a[1] * k];
export const dot = (a: V2, b: V2) => a[0] * b[0] + a[1] * b[1];
export const len = (a: V2) => Math.hypot(a[0], a[1]);
export const norm = (a: V2): V2 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};
export const rot = (a: V2, rad: number): V2 => [a[0] * Math.cos(rad) - a[1] * Math.sin(rad), a[0] * Math.sin(rad) + a[1] * Math.cos(rad)];
export const deg = (r: number) => (r * 180) / Math.PI;
export const rad = (d: number) => (d * Math.PI) / 180;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/* ---------------------------------------------------------------- vectors */

/** Mirror reflection of direction `d` on a surface with normal `n` (sudut datang = sudut pantul). */
export function reflect(d: V2, n: V2): V2 {
  const nn = norm(n);
  return sub(d, mul(nn, 2 * dot(d, nn)));
}

/**
 * Snell refraction of direction `d` through a surface with normal `n`
 * (n points against the incoming ray or not — handled), from index n1 to n2.
 * Returns null on total internal reflection.
 */
export function refract(d: V2, n: V2, n1: number, n2: number): V2 | null {
  let nn = norm(n);
  let cosi = -dot(norm(d), nn);
  if (cosi < 0) {
    nn = mul(nn, -1);
    cosi = -cosi;
  }
  const eta = n1 / n2;
  const k = 1 - eta * eta * (1 - cosi * cosi);
  if (k < 0) return null;
  return norm(add(mul(norm(d), eta), mul(nn, eta * cosi - Math.sqrt(k))));
}

/** Angle (deg) between a ray direction and a surface normal, 0…90. */
export function incidence(d: V2, n: V2) {
  return deg(Math.acos(clamp(Math.abs(dot(norm(d), norm(n))), 0, 1)));
}

/* --------------------------------------------------------------- spectrum */

export interface Band {
  key: string;
  /** Me-Ji-Ku-Hi-Bi-Ni-U */
  short: string;
  name: string;
  nm: number;
  hex: string;
}

/** The 7 rainbow colours (mejikuhibiniu), red first. */
export const SPECTRUM: Band[] = [
  { key: 'merah', short: 'Me', name: 'Merah', nm: 680, hex: '#ff2a2a' },
  { key: 'jingga', short: 'Ji', name: 'Jingga', nm: 615, hex: '#ff8a00' },
  { key: 'kuning', short: 'Ku', name: 'Kuning', nm: 580, hex: '#ffe500' },
  { key: 'hijau', short: 'Hi', name: 'Hijau', nm: 530, hex: '#22d046' },
  { key: 'biru', short: 'Bi', name: 'Biru', nm: 475, hex: '#1e7bff' },
  { key: 'nila', short: 'Ni', name: 'Nila', nm: 445, hex: '#4b3cff' },
  { key: 'ungu', short: 'U', name: 'Ungu', nm: 410, hex: '#a020f0' },
];

/**
 * Refractive index of the toy prism glass (Cauchy). Dispersion is
 * exaggerated (dense flint × ~4) so the rainbow fans out visibly on a table-
 * sized screen; the HUD says so.
 */
export function glassIndex(nm: number) {
  return 1.56 + 26000 / (nm * nm);
}
export const WATER_N = 1.33;
export const GLASS_N = 1.5;

/* ------------------------------------------------------ polygon ray trace */

export interface TraceResult {
  /** polyline from the origin through every surface hit to the last point */
  points: V2[];
  /** final direction after leaving the polygon (or the last direction) */
  dir: V2;
  /** the ray entered the polygon at all */
  hit: boolean;
  /** number of total internal reflections inside */
  tir: number;
}

function raySegment(o: V2, d: V2, a: V2, b: V2): { t: number; u: number } | null {
  const e = sub(b, a);
  const den = d[0] * e[1] - d[1] * e[0];
  if (Math.abs(den) < 1e-12) return null;
  const w = sub(a, o);
  const t = (w[0] * e[1] - w[1] * e[0]) / den;
  const u = (w[0] * d[1] - w[1] * d[0]) / den;
  if (t <= 1e-7 || u < 0 || u > 1) return null;
  return { t, u };
}

function firstHit(o: V2, d: V2, poly: V2[], skip = -1) {
  let best: { t: number; i: number } | null = null;
  for (let i = 0; i < poly.length; i++) {
    if (i === skip) continue;
    const h = raySegment(o, d, poly[i], poly[(i + 1) % poly.length]);
    if (h && (!best || h.t < best.t)) best = { t: h.t, i };
  }
  return best;
}

function edgeNormal(poly: V2[], i: number): V2 {
  const a = poly[i];
  const b = poly[(i + 1) % poly.length];
  const e = sub(b, a);
  return norm([e[1], -e[0]]);
}

/**
 * Trace one ray (2D, top view) through a convex glass polygon with index n,
 * surrounded by air. `far` is how long the outgoing ray is drawn.
 */
export function traceThroughPolygon(origin: V2, dir: V2, poly: V2[], n: number, far = 10): TraceResult {
  const d0 = norm(dir);
  const enter = firstHit(origin, d0, poly);
  if (!enter) return { points: [origin, add(origin, mul(d0, far))], dir: d0, hit: false, tir: 0 };
  const p1 = add(origin, mul(d0, enter.t));
  let d = refract(d0, edgeNormal(poly, enter.i), 1, n);
  if (!d) return { points: [origin, p1, add(p1, mul(reflect(d0, edgeNormal(poly, enter.i)), far))], dir: reflect(d0, edgeNormal(poly, enter.i)), hit: true, tir: 0 };
  const points: V2[] = [origin, p1];
  let p = p1;
  let skip = enter.i;
  let tir = 0;
  for (let k = 0; k < 6; k++) {
    const h = firstHit(p, d, poly, skip);
    if (!h) break;
    p = add(p, mul(d, h.t));
    points.push(p);
    const out = refract(d, edgeNormal(poly, h.i), n, 1);
    if (out) {
      points.push(add(p, mul(out, far)));
      return { points, dir: out, hit: true, tir };
    }
    d = reflect(d, edgeNormal(poly, h.i));
    skip = h.i;
    tir++;
  }
  points.push(add(p, mul(d, far)));
  return { points, dir: d, hit: true, tir };
}

/** Equilateral prism (top view) centred on c, side s, rotated by `angleDeg`. */
export function prismPolygon(c: V2, s: number, angleDeg: number): V2[] {
  const r = s / Math.sqrt(3);
  return [90, 210, 330].map((a) => add(c, rot([r, 0], rad(a + angleDeg))));
}

/* ------------------------------------------------- Modul 1: sifat cahaya */

/**
 * Three cards with holes between a torch and a screen (cahaya merambat lurus).
 * `offsets` are the sideways shifts of each hole from the torch axis. The ray
 * passes only if every hole still contains the (thin) beam. Returns the index
 * of the first card that blocks, or -1 when the light reaches the screen.
 */
export function firstBlockingCard(offsets: number[], holeRadius: number, beamRadius = 0) {
  return offsets.findIndex((x) => Math.abs(x) > holeRadius - beamRadius);
}

export type Clarity = 'bening' | 'buram' | 'gelap';
/** Share of light that goes through each kind of material. */
export const TRANSMISSION: Record<Clarity, number> = { bening: 0.9, buram: 0.35, gelap: 0 };

/** Plane mirror (pemantulan teratur) vs rough paper/wood (pemantulan baur). */
export function scatterDirections(n: V2, count: number, seed = 1): V2[] {
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const nn = norm(n);
  return Array.from({ length: count }, () => rot(nn, rad((rand() - 0.5) * 170)));
}

/** Apparent depth of something under water seen from straight above (pensil tampak patah). */
export function apparentDepth(realDepth: number, n = WATER_N) {
  return realDepth / n;
}

/* ---------------------------------------------- Modul 2: bayangan & cermin */

/** Shadow on a screen from a point-like torch: similar triangles. */
export function shadowScale(lightToObject: number, lightToScreen: number) {
  return lightToScreen / Math.max(1e-6, lightToObject);
}

/** Width of the soft blurry rim (penumbra) for a torch lens of size `source`. */
export function penumbra(source: number, lightToObject: number, objectToScreen: number) {
  return (source * objectToScreen) / Math.max(1e-6, lightToObject);
}

/** Darkness of a shadow (0 = none, 1 = pekat) for each material. */
export function shadowDarkness(c: Clarity) {
  return 1 - TRANSMISSION[c] * (c === 'bening' ? 1.05 : 1);
}

export interface SunShadow {
  /** shadow length for a pole of height h */
  length: number;
  /** compass direction the shadow points to, degrees (0 = east → 180 = west) */
  towardDeg: number;
}

/**
 * Sun moving over a day: `hour` 6 → 18. Elevation follows a simple arc
 * (max ~80° at 12:00); the shadow always points away from the sun.
 */
export function sunAt(hour: number) {
  const t = clamp((hour - 6) / 12, 0, 1); // 0 sunrise (east) … 1 sunset (west)
  const elevation = Math.sin(t * Math.PI) * 80 + 4;
  const azimuth = t * 180; // 0 = east, 180 = west
  return { elevation, azimuth };
}
export function sunShadow(height: number, hour: number): SunShadow {
  const { elevation, azimuth } = sunAt(hour);
  return { length: height / Math.tan(rad(elevation)), towardDeg: (azimuth + 180) % 360 };
}

export type MirrorKind = 'datar' | 'cembung' | 'cekung';

export interface MirrorImage {
  /** image distance behind (virtual, > 0) or in front (real) of the mirror */
  distance: number;
  /** size ratio image/object (always positive) */
  size: number;
  upright: boolean;
  /** behind the mirror (maya) or in front (nyata) */
  virtual: boolean;
  /** left-right swapped as seen in the mirror */
  flipped: boolean;
  /** concave at the focal point: no clear image */
  none: boolean;
}

/**
 * Image of an object `d` in front of a mirror with focal length `f` (> 0).
 * Uses 1/d + 1/d' = 1/f with f > 0 for cekung and f < 0 for cembung.
 */
export function mirrorImage(kind: MirrorKind, d: number, f: number): MirrorImage {
  if (kind === 'datar') return { distance: d, size: 1, upright: true, virtual: true, flipped: true, none: false };
  const F = kind === 'cembung' ? -Math.abs(f) : Math.abs(f);
  if (Math.abs(d - F) < 1e-3 * Math.abs(F)) return { distance: Infinity, size: Infinity, upright: true, virtual: true, flipped: true, none: true };
  const di = (d * F) / (d - F); // > 0 real in front, < 0 virtual behind
  const m = -di / d;
  return { distance: Math.abs(di), size: Math.abs(m), upright: m > 0, virtual: di < 0, flipped: m > 0, none: false };
}

/** Simple words for a mirror image (no formulas in the HUD). */
export function describeImage(img: MirrorImage) {
  if (img.none) return 'Bayangan kabur, tidak terbentuk jelas';
  const size = img.size > 1.04 ? 'lebih besar' : img.size < 0.96 ? 'lebih kecil' : 'sama besar';
  return `${img.upright ? 'Tegak' : 'Terbalik'}, ${size}`;
}

/* ----------------------------------------------- Modul 3: cahaya & warna */

export type RGB = [number, number, number];

export const LIGHT_FILTERS = {
  putih: { name: 'Cahaya Putih', rgb: [1, 1, 1] as RGB, hex: '#ffffff' },
  merah: { name: 'Merah', rgb: [1, 0.04, 0.04] as RGB, hex: '#ff2a2a' },
  hijau: { name: 'Hijau', rgb: [0.04, 1, 0.08] as RGB, hex: '#22d046' },
  biru: { name: 'Biru', rgb: [0.05, 0.12, 1] as RGB, hex: '#1e7bff' },
} as const;
export type FilterId = keyof typeof LIGHT_FILTERS;

/** Which colours each object reflects (the rest is absorbed). */
export const OBJECT_REFLECT = {
  apel: { name: 'Apel Merah', rgb: [0.85, 0.06, 0.06] as RGB },
  daun: { name: 'Daun Hijau', rgb: [0.08, 0.7, 0.1] as RGB },
  balok: { name: 'Balok Biru', rgb: [0.06, 0.18, 0.85] as RGB },
  kertas: { name: 'Kertas Putih', rgb: [0.9, 0.9, 0.9] as RGB },
} as const;
export type ObjectId = keyof typeof OBJECT_REFLECT;

/** Light that bounces off an object toward the eye = light colour × what the object reflects. */
export function reflectedLight(obj: RGB, light: RGB): RGB {
  return [obj[0] * light[0], obj[1] * light[1], obj[2] * light[2]];
}

/** Name of what the eye sees for reflected light `c` (kid-friendly). */
export function colorName(c: RGB) {
  const [r, g, b] = c;
  const max = Math.max(r, g, b);
  if (max < 0.12) return 'Gelap / Hitam';
  const on = (v: number) => v > max * 0.55;
  const key = `${on(r) ? 'r' : ''}${on(g) ? 'g' : ''}${on(b) ? 'b' : ''}`;
  return (
    {
      r: 'Merah',
      g: 'Hijau',
      b: 'Biru',
      rg: 'Kuning',
      rb: 'Ungu',
      gb: 'Biru Kehijauan',
      rgb: 'Putih',
    } as Record<string, string>
  )[key] ?? 'Gelap / Hitam';
}

/**
 * Newton's colour disc: how far the 7 sectors blend into white for a given
 * spin (rotations per second). Below ~2 rps the colours are clearly seen; by
 * ~9 rps the eye blends them into (almost) white.
 */
export function newtonBlend(rps: number) {
  return smoothstep(1.8, 9, rps);
}

/** Rainbow: a raindrop sends each colour back at ~40–42° from the anti-solar point. */
export const RAINBOW_DEG = { merah: 42, ungu: 40 };

/* ------------------------------------------- Modul 4: pemanfaatan cahaya */

/** Periscope: both mirrors must sit at 45° to send the light down the tube. */
export function periscopeAligned(topDeg: number, bottomDeg: number, tol = 4) {
  return Math.abs(topDeg - 45) <= tol && Math.abs(bottomDeg - 45) <= tol;
}

/**
 * 2D periscope trace (side view, y up). Light from the target comes in
 * horizontally (−x direction) at the top opening, hits the top mirror, must
 * travel down, hit the bottom mirror and leave horizontally (−x) to the eye.
 * Mirrors are tilted by `deg` from horizontal. Returns the exit direction.
 */
export function periscopeTrace(topDeg: number, bottomDeg: number): { down: V2; out: V2 } {
  // both mirrors are parallel at 45°: their normals point up-left
  const down = reflect([-1, 0], rot([0, 1], rad(topDeg)));
  const out = reflect(down, rot([0, 1], rad(bottomDeg)));
  return { down: norm(down), out: norm(out) };
}

/** Magnifying glass (lensa cembung): object within the focal length → upright, bigger. */
export function magnifier(d: number, f: number) {
  if (d >= f * 0.98) return { size: d > f * 1.02 ? Math.abs(f / (f - d)) : 0, upright: false, sharp: false };
  return { size: f / (f - d), upright: true, sharp: true };
}

/** Torch with a concave reflector vs a bare bulb: beam half-angle (deg) and relative reach. */
export function torchBeam(reflector: 'cekung' | 'tanpa') {
  return reflector === 'cekung' ? { halfAngle: 9, reach: 1 } : { halfAngle: 55, reach: 0.25 };
}

/** Mini solar panel → garden lamp brightness 0…1 (needs some light to start). */
export function solarOutput(sun: number) {
  return smoothstep(0.08, 0.95, sun);
}

/** Water plant oxygen bubbles per second at sunlight level 0…1 (fotosintesis). */
export function bubbleRate(sun: number) {
  return sun < 0.05 ? 0 : 0.4 + sun * 5.5;
}
