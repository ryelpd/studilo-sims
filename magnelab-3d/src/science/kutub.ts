/* ============================================================================
 * Modul 1 — Kutub Magnet, Pembuatan Magnet & Kemagnetan Bumi (pure physics).
 *
 *  - Magnet pair (1A): Gilbert pole model, force on each magnet = Σ q·B_other,
 *    classification tarik-menarik / tolak-menolak from the radial component.
 *  - Material test (1A): ferro / para / diamagnetic response of hanging samples.
 *  - Magnet elementer / domains (1B): every domain has an alignment a ∈ [−1, 1]
 *    along the bar (+1 = points to +X, so the +X end becomes U). An applied
 *    field H flips a domain only above its pinning threshold (coercivity), soft
 *    iron relaxes back to random when H disappears (temporary magnet), steel
 *    keeps its alignment (permanent). Hammer blows and heat (Curie point)
 *    randomise; an AC field with shrinking amplitude leaves it neutral.
 *  - Earth (1C): tilted geocentric dipole (≈ 11° from the rotation axis),
 *    declination / inclination at any latitude / longitude.
 * Units are qualitative but consistent (the lab shows directions & ratios).
 * ========================================================================== */

import * as THREE from 'three';
import { polesField, type Pole, type Vec3 } from './field';

export const DEG = Math.PI / 180;

/* ------------------------------------------------------------ 1A magnets --- */

export type MagnetKind = 'batang' | 'ladam';

export interface MagnetPose {
  kind: MagnetKind;
  x: number;
  z: number;
  /** yaw (rad); 0 → local +X (U side of a bar / opening of a horseshoe) = world +X */
  rot: number;
}

export const BAR = { length: 1.6, width: 0.34, height: 0.22 } as const;
export const HORSESHOE = { reach: 0.62, gap: 0.24, leg: 0.17, height: 0.22, back: 0.5 } as const;

/** local XZ → world XZ for a yaw rotation (three.js rotation.y convention) */
export function localToWorld(m: Pick<MagnetPose, 'x' | 'z' | 'rot'>, lx: number, lz: number): [number, number] {
  const c = Math.cos(m.rot);
  const s = Math.sin(m.rot);
  return [m.x + lx * c + lz * s, m.z - lx * s + lz * c];
}

/** Pole points of a magnet on the table (y = plane height). U = +1, S = −1. */
export function magnetPoles(m: MagnetPose, y: number, strength = 1): Pole[] {
  if (m.kind === 'batang') {
    const h = BAR.length * 0.42;
    const [ux, uz] = localToWorld(m, h, 0);
    const [sx, sz] = localToWorld(m, -h, 0);
    return [
      { p: [ux, y, uz], q: strength },
      { p: [sx, y, sz], q: -strength },
    ];
  }
  // horseshoe: tips at +X, U leg at −Z, S leg at +Z (local)
  const tip = HORSESHOE.reach - 0.06;
  const off = HORSESHOE.gap / 2 + HORSESHOE.leg / 2;
  const [ux, uz] = localToWorld(m, tip, -off);
  const [sx, sz] = localToWorld(m, tip, off);
  return [
    { p: [ux, y, uz], q: strength * 1.15 },
    { p: [sx, y, sz], q: -strength * 1.15 },
  ];
}

/** Footprint half-extents + centre offset (local) used for collisions. */
export function footprint(kind: MagnetKind): { hx: number; hz: number; cx: number } {
  if (kind === 'batang') return { hx: BAR.length / 2, hz: BAR.width / 2, cx: 0 };
  const hz = HORSESHOE.gap / 2 + HORSESHOE.leg;
  return { hx: (HORSESHOE.reach + HORSESHOE.back) / 2, hz, cx: (HORSESHOE.reach - HORSESHOE.back) / 2 };
}

/** Oriented rectangle (2D) of a magnet: centre + axes + half extents. */
export function obb(m: MagnetPose) {
  const f = footprint(m.kind);
  const [cx, cz] = localToWorld(m, f.cx, 0);
  const c = Math.cos(m.rot);
  const s = Math.sin(m.rot);
  return { c: [cx, cz] as [number, number], ax: [[c, -s], [s, c]] as [[number, number], [number, number]], h: [f.hx, f.hz] as [number, number] };
}

/**
 * Minimum translation vector to push B out of A (2D SAT on two OBBs),
 * or null when they do not overlap. `pad` adds clearance.
 */
export function separation(a: MagnetPose, b: MagnetPose, pad = 0): [number, number] | null {
  const A = obb(a);
  const B = obb(b);
  const d: [number, number] = [B.c[0] - A.c[0], B.c[1] - A.c[1]];
  let best = Infinity;
  let axis: [number, number] = [1, 0];
  for (const ax of [...A.ax, ...B.ax]) {
    const proj = (o: typeof A) => Math.abs(o.ax[0][0] * ax[0] + o.ax[0][1] * ax[1]) * o.h[0] + Math.abs(o.ax[1][0] * ax[0] + o.ax[1][1] * ax[1]) * o.h[1];
    const dist = d[0] * ax[0] + d[1] * ax[1];
    const overlap = proj(A) + proj(B) + pad - Math.abs(dist);
    if (overlap <= 0) return null;
    if (overlap < best) {
      best = overlap;
      axis = dist < 0 ? [-ax[0], -ax[1]] : [ax[0], ax[1]];
    }
  }
  return [axis[0] * best, axis[1] * best];
}

const tmpB = new THREE.Vector3();
const tmpP = new THREE.Vector3();

/** Net horizontal force on a set of poles in an external field. */
export function forceOnPoles(poles: Pole[], others: Pole[]): [number, number] {
  const f = polesField(others);
  let fx = 0;
  let fz = 0;
  for (const p of poles) {
    f(tmpP.set(...p.p), tmpB);
    fx += p.q * tmpB.x;
    fz += p.q * tmpB.z;
  }
  return [fx, fz];
}

export type Interaction = 'tarik' | 'tolak' | 'lemah';

export interface PairReport {
  /** force on B (A is its mirror) */
  fB: [number, number];
  /** radial component along A→B: > 0 pushes apart */
  radial: number;
  kind: Interaction;
  /** the two poles that face each other (closest pair) */
  facing: ['U' | 'S', 'U' | 'S'];
  gap: number;
}

export function pairReport(a: MagnetPose, b: MagnetPose, y = 0): PairReport {
  const pa = magnetPoles(a, y);
  const pb = magnetPoles(b, y);
  const fB = forceOnPoles(pb, pa);
  let dx = b.x - a.x;
  let dz = b.z - a.z;
  const dl = Math.hypot(dx, dz) || 1;
  dx /= dl;
  dz /= dl;
  const radial = fB[0] * dx + fB[1] * dz;
  let best = Infinity;
  let facing: ['U' | 'S', 'U' | 'S'] = ['U', 'U'];
  for (const p of pa)
    for (const q of pb) {
      const d = Math.hypot(p.p[0] - q.p[0], p.p[2] - q.p[2]);
      if (d < best) {
        best = d;
        facing = [p.q > 0 ? 'U' : 'S', q.q > 0 ? 'U' : 'S'];
      }
    }
  const mag = Math.hypot(fB[0], fB[1]);
  const kind: Interaction = mag < 0.12 ? 'lemah' : radial < 0 ? 'tarik' : 'tolak';
  return { fB, radial, kind, facing, gap: best };
}

/** Like poles repel, unlike poles attract (the rule the readout teaches). */
export function poleRule(a: 'U' | 'S', b: 'U' | 'S'): Interaction {
  return a === b ? 'tolak' : 'tarik';
}

/* -------------------------------------------------------- 1A cut magnet --- */

export interface Piece {
  /** centre along the original bar (local x) */
  x: number;
  length: number;
  /** U end is always at +X: the domains keep pointing the same way */
  u: number;
  s: number;
}

/** Cut a bar of length L into n equal pieces; each keeps its own U (+X) and S (−X). */
export function cutMagnet(L: number, n: number): Piece[] {
  const len = L / n;
  return Array.from({ length: n }, (_, i) => {
    const x = -L / 2 + len * (i + 0.5);
    return { x, length: len, u: x + len / 2, s: x - len / 2 };
  });
}

/* ------------------------------------------------------- 1A material test --- */

export type MaterialId = 'besi' | 'baja' | 'nikel' | 'kobalt' | 'aluminium' | 'platina' | 'tembaga' | 'kayu' | 'plastik' | 'bismut';
export type MagClass = 'feromagnetik' | 'paramagnetik' | 'diamagnetik';

export interface MaterialInfo {
  name: string;
  cls: MagClass;
  /** relative magnetic response (signed: − = repelled) */
  k: number;
  reaction: string;
  note: string;
}

export const MATERIAL_IDS: MaterialId[] = ['besi', 'baja', 'nikel', 'kobalt', 'aluminium', 'platina', 'tembaga', 'kayu', 'plastik', 'bismut'];

export const MATERIALS: Record<MaterialId, MaterialInfo> = {
  besi: { name: 'Besi', cls: 'feromagnetik', k: 1, reaction: 'ditarik sangat kuat', note: 'Magnet elementernya mudah disearahkan oleh magnet.' },
  baja: { name: 'Baja', cls: 'feromagnetik', k: 0.85, reaction: 'ditarik sangat kuat', note: 'Paduan besi–karbon; bahan magnet permanen.' },
  nikel: { name: 'Nikel', cls: 'feromagnetik', k: 0.6, reaction: 'ditarik kuat', note: 'Dipakai untuk melapisi magnet neodimium.' },
  kobalt: { name: 'Kobalt', cls: 'feromagnetik', k: 0.75, reaction: 'ditarik kuat', note: 'Bahan magnet Alnico (aluminium-nikel-kobalt).' },
  aluminium: { name: 'Aluminium', cls: 'paramagnetik', k: 0.0012, reaction: 'ditarik sangat lemah', note: 'Tarikannya sangat kecil — hampir tak terasa.' },
  platina: { name: 'Platina', cls: 'paramagnetik', k: 0.0016, reaction: 'ditarik sangat lemah', note: 'Logam mulia; ditarik lemah sekali.' },
  tembaga: { name: 'Tembaga', cls: 'diamagnetik', k: -0.00006, reaction: 'tidak tampak bereaksi', note: 'Ditolak sangat-sangat lemah; tampak tidak bereaksi.' },
  kayu: { name: 'Kayu', cls: 'diamagnetik', k: -0.00003, reaction: 'tidak tampak bereaksi', note: 'Bahan non-logam; tergolong non-magnetik.' },
  plastik: { name: 'Plastik', cls: 'diamagnetik', k: -0.00003, reaction: 'tidak tampak bereaksi', note: 'Bahan non-logam; tergolong non-magnetik.' },
  bismut: { name: 'Bismut', cls: 'diamagnetik', k: -0.0009, reaction: 'ditolak sangat lemah', note: 'Bahan diamagnetik terkuat — sedikit menjauhi magnet.' },
};

export const CLASS_INFO: Record<MagClass, { label: string; color: string; desc: string }> = {
  feromagnetik: { label: 'Feromagnetik', color: '#b91c1c', desc: 'Ditarik kuat oleh magnet; dapat dijadikan magnet.' },
  paramagnetik: { label: 'Paramagnetik', color: '#b45309', desc: 'Ditarik sangat lemah oleh magnet.' },
  diamagnetik: { label: 'Diamagnetik', color: '#1d4ed8', desc: 'Ditolak sangat lemah / tidak tertarik magnet.' },
};

/** Weak (para/dia) responses are drawn this many times larger so they can be seen. */
export const WEAK_EXAGGERATION = 10;

/**
 * Horizontal pull on a hanging sample (in units of its weight) at distance d
 * from the magnet pole. Positive = toward the magnet.
 */
export function samplePull(k: number, d: number, exaggerate = true): number {
  const f = 0.035 / Math.pow(Math.max(d, 0.08), 3);
  const weak = Math.abs(k) < 0.2 && exaggerate ? WEAK_EXAGGERATION : 1;
  return k * f * weak;
}

/* --------------------------------------------- 1B magnet elementer model --- */

export type BarMaterial = 'besi_lunak' | 'baja';
export type Method = 'gosok' | 'induksi' | 'dc' | 'pukul' | 'panas' | 'ac';

export interface BarMatInfo {
  name: string;
  /** field needed to turn the domains (relative) */
  coercivity: number;
  /** how fast a domain turns once the field is above its threshold (1/s) */
  rate: number;
  /** relaxation back to random without field (1/s) — soft iron is temporary */
  relax: number;
  /** fraction of alignment lost per hammer blow */
  hitLoss: number;
  note: string;
}

export const BAR_MATERIALS: Record<BarMaterial, BarMatInfo> = {
  besi_lunak: { name: 'Besi lunak', coercivity: 0.22, rate: 20, relax: 0.5, hitLoss: 0.5, note: 'Mudah dijadikan magnet, tetapi juga mudah hilang (magnet sementara).' },
  baja: { name: 'Baja', coercivity: 0.75, rate: 12, relax: 0.002, hitLoss: 0.16, note: 'Sulit dijadikan magnet, tetapi kemagnetannya bertahan lama (magnet permanen).' },
};

export const METHOD_INFO: Record<Method, { name: string; kind: 'buat' | 'hilang'; desc: string }> = {
  gosok: { name: 'Menggosok searah', kind: 'buat', desc: 'Gosokkan satu kutub magnet berulang kali ke satu arah. Ujung terakhir yang digosok menjadi kutub yang berlawanan dengan kutub penggosok.' },
  induksi: { name: 'Induksi magnetik', kind: 'buat', desc: 'Dekatkan batang ke kutub magnet kuat. Ujung terdekat menjadi kutub yang berlawanan dengan kutub magnet induk.' },
  dc: { name: 'Arus listrik searah', kind: 'buat', desc: 'Lilitkan kawat dan alirkan arus DC. Kutub ditentukan kaidah tangan kanan: genggam kumparan searah arus, ibu jari menunjuk kutub U.' },
  pukul: { name: 'Dipukul', kind: 'hilang', desc: 'Pukulan palu menggetarkan magnet elementer sehingga arahnya kembali acak.' },
  panas: { name: 'Dipanaskan', kind: 'hilang', desc: 'Pemanasan sampai suhu Curie (± 770 °C untuk besi) membuat magnet elementer bergetar kuat dan acak.' },
  ac: { name: 'Arus bolak-balik', kind: 'hilang', desc: 'Medan solenoida AC berbalik terus. Saat magnet ditarik menjauh perlahan, medan melemah dan magnet elementer tertinggal acak (netral).' },
};

export const CURIE_C = 770;
export const ROOM_C = 28;

export interface DomainSet {
  n: number;
  /** normalised position along the bar, −1 (left end) … 1 (right end) */
  u: Float32Array;
  /** cross-section position (y, z) in −1…1 */
  v: Float32Array;
  w: Float32Array;
  /** random rest direction (unit, 3 per domain) */
  rnd: Float32Array;
  /** pinning threshold factor (× coercivity) */
  thr: Float32Array;
  /** alignment along +X, −1…1 */
  a: Float32Array;
}

export function mulberry(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Grid of nx × ny × nz domains with deterministic random rest directions. */
export function createDomains(nx = 24, ny = 2, nz = 3, seed = 7): DomainSet {
  const n = nx * ny * nz;
  const r = mulberry(seed);
  const d: DomainSet = { n, u: new Float32Array(n), v: new Float32Array(n), w: new Float32Array(n), rnd: new Float32Array(n * 3), thr: new Float32Array(n), a: new Float32Array(n) };
  let i = 0;
  for (let ix = 0; ix < nx; ix++)
    for (let iy = 0; iy < ny; iy++)
      for (let iz = 0; iz < nz; iz++, i++) {
        d.u[i] = -1 + (2 * (ix + 0.5)) / nx;
        d.v[i] = ny > 1 ? -1 + (2 * (iy + 0.5)) / ny : 0;
        d.w[i] = nz > 1 ? -1 + (2 * (iz + 0.5)) / nz : 0;
        // random direction, mostly in the visible plane so arrows read clearly
        const th = r() * Math.PI * 2;
        const el = (r() - 0.5) * 0.9;
        d.rnd[i * 3] = Math.cos(th) * Math.cos(el);
        d.rnd[i * 3 + 1] = Math.sin(el);
        d.rnd[i * 3 + 2] = Math.sin(th) * Math.cos(el);
        d.thr[i] = 0.45 + r() * 1.1;
        d.a[i] = 0;
      }
  return d;
}

/**
 * One time step. `H(i)` = applied field along +X at domain i (signed),
 * `agitate` = thermal / mechanical randomising rate (1/s).
 */
export function stepDomains(d: DomainSet, mat: BarMatInfo, H: (i: number) => number, dt: number, agitate = 0) {
  for (let i = 0; i < d.n; i++) {
    const h = H(i);
    const need = d.thr[i] * mat.coercivity;
    let a = d.a[i];
    if (Math.abs(h) > need) {
      // above its pinning threshold a domain swings over to the field direction
      a += Math.sign(h) * mat.rate * dt;
    } else {
      a -= a * mat.relax * dt;
    }
    if (agitate > 0) a -= a * Math.min(1, agitate * dt);
    d.a[i] = Math.max(-1, Math.min(1, a));
  }
}

/** One hammer blow: every domain loses part of its alignment. */
export function hammerBlow(d: DomainSet, mat: BarMatInfo, seed: number) {
  const r = mulberry(seed);
  for (let i = 0; i < d.n; i++) d.a[i] *= Math.max(0, 1 - mat.hitLoss * (0.55 + 0.9 * r()));
}

/** Net magnetisation along +X (−1…1). */
export function netMagnetization(d: DomainSet): number {
  let s = 0;
  for (let i = 0; i < d.n; i++) s += d.a[i];
  return s / d.n;
}

/** Mean alignment of the domains within `frac` of one end. */
export function endMagnetization(d: DomainSet, side: 'left' | 'right', frac = 0.3): number {
  let s = 0;
  let c = 0;
  for (let i = 0; i < d.n; i++) {
    const inEnd = side === 'left' ? d.u[i] < -1 + 2 * frac : d.u[i] > 1 - 2 * frac;
    if (inEnd) {
      s += d.a[i];
      c++;
    }
  }
  return c ? s / c : 0;
}

export type PoleLabel = 'U' | 'S' | '–';

/** Poles that form at the ends for a net magnetisation m (+X → right end U). */
export function barPoles(m: number, threshold = 0.12): { left: PoleLabel; right: PoleLabel } {
  if (Math.abs(m) < threshold) return { left: '–', right: '–' };
  return m > 0 ? { left: 'S', right: 'U' } : { left: 'U', right: 'S' };
}

/** Paper clips an end can hold (0…5) for an end alignment m. */
export function clipsHeld(m: number, max = 5): number {
  return Math.round(Math.max(0, Math.min(1, (Math.abs(m) - 0.15) / 0.7)) * max);
}

/** Direction a domain arrow points: blend of its random rest direction and ±X. */
export function domainDir(d: DomainSet, i: number, out: THREE.Vector3): THREE.Vector3 {
  const a = d.a[i];
  const k = Math.pow(Math.abs(a), 0.75);
  out.set(d.rnd[i * 3] * (1 - k) + Math.sign(a) * k, d.rnd[i * 3 + 1] * (1 - k), d.rnd[i * 3 + 2] * (1 - k));
  if (out.lengthSq() < 1e-6) out.set(d.rnd[i * 3], d.rnd[i * 3 + 1], d.rnd[i * 3 + 2]);
  return out.normalize();
}

/**
 * Field of a rubbing pole at bar position xp (normalised −1…1) on a domain at
 * xi, while the pole slides in direction `dir`: the horizontal component
 * points away from a U pole (toward an S pole). The rubbing magnet is held
 * tilted back, so the field ahead of the pole is weaker than the field it
 * leaves behind — the trailing field wins and the last-rubbed end gets the
 * pole opposite to the rubbing pole.
 */
export function rubField(xi: number, xp: number, pole: 1 | -1, dir: 1 | -1 = 1, strength = 1.9, w = 0.16): number {
  const dx = xi - xp;
  const ahead = dx * dir > 0;
  return pole * (dx / w) * Math.exp(-(dx * dx) / (w * w)) * strength * (ahead ? 0.35 : 1);
}

/** Induction: field along the bar from a magnet pole near its left end (gap in world units). */
export function inductionField(u: number, gap: number, pole: 1 | -1, barLength: number): number {
  const into = ((u + 1) / 2) * barLength; // distance from the near (left) end
  const base = 1.7 / Math.pow(1 + gap / 0.35, 2);
  // a ferromagnetic bar channels the flux, so the far end still feels a good part
  return pole * base * (0.5 + 0.5 * Math.exp(-into / 1.1));
}

/** Solenoid field profile (1 inside, falling off past its ends). */
export function solenoidProfile(x: number, centre: number, halfLength: number): number {
  const d = Math.abs(x - centre) / halfLength;
  return 1 / (1 + Math.pow(d, 6));
}

/** Thermal randomising rate (1/s) at temperature T (°C). */
export function thermalAgitation(T: number): number {
  if (T >= CURIE_C) return 3.5;
  const f = Math.max(0, (T - ROOM_C) / (CURIE_C - ROOM_C));
  return 0.35 * Math.pow(f, 5);
}

/** Temperature step for the spirit burner (°C). */
export function stepTemperature(T: number, heating: boolean, dt: number): number {
  const target = heating ? 930 : ROOM_C;
  const k = heating ? 0.14 : 0.07;
  return target + (T - target) * Math.exp(-k * dt);
}

/** Colour of hot steel (glow) for a temperature (0 below ~480 °C). */
export function glowAmount(T: number): number {
  return Math.max(0, Math.min(1, (T - 480) / 420));
}

/* ---------------------------------------------------------- 1C the Earth --- */

/** Geomagnetic north pole (where the field points straight down), tilt ≈ 11°. */
export const GEOMAG_POLE = { lat: 79, lon: -72 } as const;

/** Unit vector for latitude / longitude: y = up (north), lon 0 → +X, lon 90° E → −Z. */
export function latLonToVec(lat: number, lon: number, r = 1): Vec3 {
  const la = lat * DEG;
  const lo = lon * DEG;
  return [r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo)];
}

/** Unit vector toward the geomagnetic north pole (the Earth-magnet's S end). */
export function magneticAxis(): THREE.Vector3 {
  return new THREE.Vector3(...latLonToVec(GEOMAG_POLE.lat, GEOMAG_POLE.lon));
}

/** Angle between the magnetic axis and the rotation axis (deg). */
export function dipoleTilt(): number {
  return 90 - GEOMAG_POLE.lat;
}

/** Dipole field (Earth radius = 1). The moment points to geographic south. */
export function earthField(p: THREE.Vector3, out: THREE.Vector3, axis = magneticAxis()): THREE.Vector3 {
  const r = p.length();
  if (r < 1e-6) return out.set(0, 0, 0);
  const m = axis.clone().negate();
  const rh = p.clone().divideScalar(r);
  const md = m.dot(rh);
  return out.copy(rh).multiplyScalar(3 * md).sub(m).divideScalar(r * r * r);
}

export interface Probe {
  lat: number;
  lon: number;
  /** compass deviation from geographic north, + = east (deg) */
  declination: number;
  /** dip below the horizontal, + = north end down (deg) */
  inclination: number;
  /** geomagnetic latitude (deg) */
  magLat: number;
}

/** Local east / north / up unit vectors. */
export function enu(lat: number, lon: number) {
  const up = new THREE.Vector3(...latLonToVec(lat, lon));
  const east = new THREE.Vector3(0, 1, 0).cross(up);
  if (east.lengthSq() < 1e-10) east.set(0, 0, -1);
  east.normalize();
  const north = up.clone().cross(east).normalize();
  return { up, east, north };
}

export function probe(latIn: number, lon: number): Probe {
  const lat = Math.max(-89.5, Math.min(89.5, latIn));
  const { up, east, north } = enu(lat, lon);
  const B = earthField(up.clone(), new THREE.Vector3());
  const bn = B.dot(north);
  const be = B.dot(east);
  const bu = B.dot(up);
  const declination = Math.atan2(be, bn) / DEG;
  const inclination = Math.atan2(-bu, Math.hypot(bn, be)) / DEG;
  const magLat = Math.asin(Math.max(-1, Math.min(1, up.dot(magneticAxis())))) / DEG;
  return { lat, lon, declination, inclination, magLat };
}

/** Dipole rule: tan I = 2 tan(magnetic latitude). */
export function inclinationFromMagLat(magLat: number): number {
  return Math.atan(2 * Math.tan(magLat * DEG)) / DEG;
}

export interface Place {
  id: string;
  name: string;
  lat: number;
  lon: number;
  note: string;
}

export const PLACES: Place[] = [
  { id: 'jakarta', name: 'Jakarta', lat: -6.2, lon: 106.8, note: 'Indonesia — dekat khatulistiwa, jarum kompas hampir datar.' },
  { id: 'pontianak', name: 'Pontianak (Khatulistiwa)', lat: 0, lon: 109.3, note: 'Kota yang dilalui garis khatulistiwa.' },
  { id: 'kutub_magnet', name: 'Kutub magnet utara', lat: GEOMAG_POLE.lat, lon: GEOMAG_POLE.lon, note: 'Di sini berada kutub S magnet Bumi: jarum inklinasi tegak 90°.' },
  { id: 'kutub_utara', name: 'Kutub Utara', lat: 88, lon: 106.8, note: 'Dekat Kutub Utara geografis (Arktik).' },
  { id: 'kutub_selatan', name: 'Kutub Selatan', lat: -88, lon: 106.8, note: 'Dekat Kutub Selatan geografis (Antarktika); ujung S jarum menukik.' },
];

/** Readable direction word for a declination. */
export function declinationWord(D: number): string {
  if (Math.abs(D) < 0.5) return 'tepat ke utara geografis';
  return `${Math.abs(D).toFixed(1).replace('.', ',')}° ke ${D > 0 ? 'timur' : 'barat'}`;
}

export function fmt(v: number, digits = 1): string {
  return v.toFixed(digits).replace('.', ',').replace('-', '−');
}
