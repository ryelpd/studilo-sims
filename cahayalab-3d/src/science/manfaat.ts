/* ============================================================================
 * Modul 4 — Bengkel Pemanfaatan Cahaya Sehari-hari: module maths.
 * Pure functions (no three.js), unit tested in manfaat.test.ts. Built on the
 * shared optics (reflect, periscopeAligned, magnifier, torchBeam, solarOutput,
 * bubbleRate) so the 3D scene and the HUD always agree.
 * ========================================================================== */

import { bubbleRate, clamp, dot, magnifier, norm, periscopeAligned, rad, reflect, rot, solarOutput, torchBeam, type V2 } from './optics';

/* ------------------------------------------------------------- periskop */

/**
 * Cardboard periscope seen from the side (x to the boat, y up, metres; x is
 * relative to the tube axis, y above the table top). Light from the boat comes
 * in horizontally (−x) through the top opening, the student turns both mirrors.
 */
export const PERI = {
  /** inner width of the square tube */
  w: 0.08,
  /** mirror pivots */
  yTop: 0.46,
  yBot: 0.09,
  /** half height of the two openings */
  open: 0.035,
  yCeil: 0.515,
  yFloor: 0.012,
  /** where the eye sits (left of the tube) and the boat (right, behind the wall) */
  eyeX: -0.2,
  boatX: 0.74,
  mirrorLen: 0.11,
};

/** Half length of a mirror card at `deg` (it must fit inside the tube). */
export function mirrorHalf(deg: number) {
  const c = Math.abs(Math.cos(rad(deg)));
  return Math.min(PERI.mirrorLen, (0.98 * PERI.w) / Math.max(c, 1e-3)) / 2;
}

export type PeriStatus = 'mata' | 'dinding' | 'balik' | 'meleset';

interface Seg {
  a: V2;
  b: V2;
  kind: 'wall' | 'mirror' | 'openTop' | 'openBot';
}

/** Ray p + t·d against segment a–b: t (> eps) or null. */
function hit(p: V2, d: V2, a: V2, b: V2): number | null {
  const e: V2 = [b[0] - a[0], b[1] - a[1]];
  const den = d[0] * -e[1] - d[1] * -e[0];
  if (Math.abs(den) < 1e-9) return null;
  const w: V2 = [a[0] - p[0], a[1] - p[1]];
  const t = (w[0] * -e[1] - w[1] * -e[0]) / den;
  const s = (d[0] * w[1] - d[1] * w[0]) / den;
  if (t <= 1e-6 || s < -1e-6 || s > 1 + 1e-6) return null;
  return t;
}

function mirrorSeg(y: number, deg: number): Seg {
  const h = mirrorHalf(deg);
  const u = rot([1, 0], rad(deg));
  return { a: [-u[0] * h, y - u[1] * h], b: [u[0] * h, y + u[1] * h], kind: 'mirror' };
}

function tubeSegs(): Seg[] {
  const { w, yTop, yBot, open, yCeil, yFloor } = PERI;
  const h = w / 2;
  return [
    { a: [h, yFloor], b: [h, yTop - open], kind: 'wall' },
    { a: [h, yTop + open], b: [h, yCeil], kind: 'wall' },
    { a: [-h, yFloor], b: [-h, yBot - open], kind: 'wall' },
    { a: [-h, yBot + open], b: [-h, yCeil], kind: 'wall' },
    { a: [-h, yCeil], b: [h, yCeil], kind: 'wall' },
    { a: [-h, yFloor], b: [h, yFloor], kind: 'wall' },
    { a: [h, yTop - open], b: [h, yTop + open], kind: 'openTop' },
    { a: [-h, yBot - open], b: [-h, yBot + open], kind: 'openBot' },
  ];
}

function nearest(p: V2, d: V2, segs: Seg[]) {
  let best: { t: number; seg: Seg } | null = null;
  for (const s of segs) {
    const t = hit(p, d, s.a, s.b);
    if (t !== null && (!best || t < best.t)) best = { t, seg: s };
  }
  return best;
}

const at = (p: V2, d: V2, t: number): V2 => [p[0] + d[0] * t, p[1] + d[1] * t];

export interface PeriTrace {
  /** light path (tube-relative), starts at the boat */
  points: V2[];
  status: PeriStatus;
  /** both mirrors at (about) 45° */
  aligned: boolean;
}

/**
 * Follow the light from the boat through the periscope: top mirror → (down the
 * tube) → bottom mirror → out to the eye. Stops on the cardboard wall, or when
 * the light leaves through an opening.
 */
export function tracePeriscope(topDeg: number, bottomDeg: number): PeriTrace {
  const { yTop, yBot, boatX, eyeX } = PERI;
  const aligned = periscopeAligned(topDeg, bottomDeg);
  const pts: V2[] = [
    [boatX, yTop],
    [0, yTop],
  ];
  const walls = tubeSegs();
  const d0: V2 = [-1, 0];
  const nTop = rot([0, 1], rad(topDeg));
  // a (nearly) flat top mirror: the light just slides past it
  const d1 = Math.abs(dot(d0, nTop)) < 0.03 ? d0 : norm(reflect(d0, nTop));

  const leave = (p: V2, d: V2, kind: Seg['kind']): PeriTrace => {
    if (kind === 'openBot' && d[0] < -0.2) {
      const t = (eyeX - p[0]) / d[0];
      const e = at(p, d, t);
      if (Math.abs(e[1] - yBot) < 0.03) return { points: [...pts, p, e], status: 'mata', aligned };
      return { points: [...pts, p, at(p, d, Math.min(t, 0.2))], status: 'meleset', aligned };
    }
    return { points: [...pts, p, at(p, d, 0.18)], status: kind === 'openTop' ? 'balik' : 'meleset', aligned };
  };

  // leg 1: from the top mirror down the tube
  const h1 = nearest([0, yTop], d1, [...walls, mirrorSeg(yBot, bottomDeg)]);
  if (!h1) return { points: [...pts, at([0, yTop], d1, 0.1)], status: 'dinding', aligned };
  const p1 = at([0, yTop], d1, h1.t);
  if (h1.seg.kind === 'openTop' || h1.seg.kind === 'openBot') return leave(p1, d1, h1.seg.kind);
  if (h1.seg.kind === 'wall') return { points: [...pts, p1], status: 'dinding', aligned };

  // leg 2: off the bottom mirror
  pts.push(p1);
  const d2 = norm(reflect(d1, rot([0, 1], rad(bottomDeg))));
  const top = mirrorSeg(yTop, topDeg);
  const h2 = nearest(p1, d2, [...walls, { ...top, kind: 'wall' }]);
  if (!h2) return { points: [...pts, at(p1, d2, 0.1)], status: 'dinding', aligned };
  const p2 = at(p1, d2, h2.t);
  if (h2.seg.kind === 'openTop' || h2.seg.kind === 'openBot') return leave(p2, d2, h2.seg.kind);
  return { points: [...pts, p2], status: 'dinding', aligned };
}

export const PERI_TEXT: Record<PeriStatus, string> = {
  mata: 'Cahaya dari kapal masuk lewat lubang atas, dipantulkan cermin atas ke bawah, lalu cermin bawah memantulkannya ke mata. Kapal di balik tembok terlihat!',
  dinding: 'Cahaya dari kapal dipantulkan ke dinding tabung kardus, jadi tidak sampai ke mata. Putar lagi cerminnya.',
  balik: 'Cahaya dari kapal dipantulkan kembali keluar lewat lubang atas. Mata belum bisa melihat kapal.',
  meleset: 'Cahaya keluar dari tabung, tetapi tidak tepat menuju mata. Putar sedikit lagi cerminnya.',
};

/* ------------------------------------------------- spion & lampu senter */

/** Field of view (deg) shown by a road mirror: convex = wide, flat = narrow. */
export const MIRROR_FOV = { cembung: 100, datar: 26 } as const;
export type RoadMirror = keyof typeof MIRROR_FOV;

/** Is a direction (from the mirror) within the mirror's view cone around `axis`? */
export function inMirrorView(kind: RoadMirror, axis: [number, number, number], toObject: [number, number, number]) {
  const la = Math.hypot(...axis) || 1;
  const lb = Math.hypot(...toObject) || 1;
  const c = (axis[0] * toObject[0] + axis[1] * toObject[1] + axis[2] * toObject[2]) / (la * lb);
  return Math.acos(clamp(c, -1, 1)) <= rad(MIRROR_FOV[kind] / 2);
}

export type Reflector = 'cekung' | 'tanpa';

/** Light patch a torch makes on a screen `dist` metres away (radius capped to the screen). */
export function torchSpot(reflector: Reflector, dist: number, maxRadius = 0.26) {
  const b = torchBeam(reflector);
  const raw = dist * Math.tan(rad(b.halfAngle));
  const radius = Math.min(raw, maxRadius);
  // the same light spread over a bigger patch looks fainter
  const strength = reflector === 'cekung' ? 1.15 : 0.34;
  return { radius, raw, strength, halfAngle: b.halfAngle, reach: b.reach };
}

/* -------------------------------------------------------------------- lup */

/** Focal length of the toy magnifying glass (cm). */
export const LUP_F = 10;

export interface LupView {
  /** how much bigger the object looks (already capped for drawing) */
  zoom: number;
  /** real factor from the lens (0 at the focal point) */
  size: number;
  upright: boolean;
  sharp: boolean;
}

/** What you see through the lens held `hCm` above the paper. */
export function lupView(hCm: number, f = LUP_F): LupView {
  const m = magnifier(hCm, f);
  const zoom = m.size === 0 ? 1 : clamp(m.size, 1, 6);
  return { zoom, size: m.size, upright: m.upright, sharp: m.sharp };
}

/** "2", "1,3" … for the HUD. */
export function fmtTimes(v: number) {
  const r = v >= 3 ? Math.round(v) : Math.round(v * 10) / 10;
  return r.toLocaleString('id-ID');
}

export function lupSentence(v: LupView) {
  if (!v.sharp) return v.size === 0 ? 'Bayangan kabur sekali, benda tidak bisa dikenali' : 'Bayangan kabur dan terbalik';
  if (v.size > 6) return 'Benda tampak sangat besar (lebih dari 6×), tetapi mulai sulit dilihat';
  return `Benda tampak ${fmtTimes(v.size)}× lebih besar`;
}

/* --------------------------------------------------------------- matahari */

/** Sun and cloud of the garden station (x, y above the table, z). */
export const SUN = {
  pos: [-0.95, 1.0, -0.55] as [number, number, number],
  cloudY: 0.75,
  /** the cloud is dragged along x on this z, right on the line sun → table */
  cloudZ: -0.41,
  blockX: -0.71,
};

/** 0 = cloud far away … 1 = cloud right in front of the sun. */
export function cloudCover(cloudX: number) {
  return clamp(1 - Math.abs(cloudX - SUN.blockX) / 0.34, 0, 1);
}

/** Sunlight that actually reaches the table (a cloud blocks most of it). */
export function sunAtTable(sun: number, cloudX: number) {
  return clamp(sun, 0, 1) * (1 - 0.8 * cloudCover(cloudX));
}

export function lifeFromSun(sunLevel: number) {
  const power = solarOutput(sunLevel);
  const rate = bubbleRate(sunLevel);
  return { power, rate, perMinute: Math.round(rate * 60) };
}
