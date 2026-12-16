/* ============================================================================
 * Modul 2 — Studio Bayangan & Eksperimen Cermin: rig geometry and kid-word
 * helpers on top of the shared optics (shadowScale, penumbra, sunAt,
 * mirrorImage …). Pure functions, unit tested in bayangan.test.ts.
 * ========================================================================== */

import { clamp, describeImage, mirrorImage, penumbra, rad, shadowDarkness, shadowScale, sunAt, sunShadow, TRANSMISSION, type Clarity, type MirrorKind } from './optics';

/* --------------------------------------------------- 2A panggung bayangan */

/** Shadow-puppet rail (metres, rig-local: rail along +X, table top at y = 0). */
export const RIG = {
  railFrom: -0.82,
  railTo: 0.82,
  railTop: 0.03,
  /** height of the torch axis above the table */
  axisY: 0.35,
  /** screen surface position along the rail */
  screenX: 0.79,
  screenW: 0.8,
  screenH: 0.64,
  /** torch body centre limits (lens sits +0.12 ahead) */
  torchMin: -0.68,
  torchMax: -0.25,
  lensOffset: 0.12,
  /** size of the glowing LED behind the lens = light source size (soft edges) */
  sourceSize: 0.014,
  /** half-angle of the torch cone (rad) */
  beamAngle: 0.22,
  /** closest an object may come to the lens / to the screen */
  minGap: 0.14,
  screenGap: 0.12,
} as const;

export interface ShadowRig {
  lensX: number;
  /** distances in metres */
  lightToObject: number;
  lightToScreen: number;
  objectToScreen: number;
  /** shadow size ÷ object size */
  scale: number;
  /** width of the soft rim on the screen (m) */
  rim: number;
  /** radius of the lit circle on the screen (m) */
  spotR: number;
}

export function clampTorch(x: number) {
  return clamp(x, RIG.torchMin, RIG.torchMax);
}

export function clampObject(torchX: number, objX: number) {
  const lens = clampTorch(torchX) + RIG.lensOffset;
  return clamp(objX, lens + RIG.minGap, RIG.screenX - RIG.screenGap);
}

export function shadowRig(torchX: number, objX: number): ShadowRig {
  const lensX = clampTorch(torchX) + RIG.lensOffset;
  const ox = clampObject(torchX, objX);
  const lightToObject = ox - lensX;
  const lightToScreen = RIG.screenX - lensX;
  const objectToScreen = RIG.screenX - ox;
  return {
    lensX,
    lightToObject,
    lightToScreen,
    objectToScreen,
    scale: shadowScale(lightToObject, lightToScreen),
    rim: penumbra(RIG.sourceSize, lightToObject, objectToScreen),
    spotR: lightToScreen * Math.tan(RIG.beamAngle),
  };
}

export const cm = (m: number) => Math.round(m * 100);

/** "Bayangan 3× lebih besar dari benda" (rounded to halves for kids). */
export function sizeWords(scale: number) {
  const r = Math.round(scale * 2) / 2;
  if (r <= 1.05) return 'Bayangan hampir sama besar dengan benda';
  const n = Number.isInteger(r) ? String(r) : r.toLocaleString('id-ID');
  return `Bayangan ${n}× lebih besar dari benda`;
}

/** Benda dekat senter / di tengah / dekat layar. */
export function placeWords(rig: ShadowRig) {
  const t = rig.lightToObject / rig.lightToScreen;
  if (t < 0.3) return 'dekat senter';
  if (t > 0.7) return 'dekat layar';
  return 'di tengah';
}

export const MATERIALS: Record<Clarity, { name: string; thing: string; sub: string; swatch: string; shadow: string }> = {
  gelap: { name: 'Benda Gelap', thing: 'Balok kayu', sub: 'tidak tembus cahaya', swatch: '#7c4a21', shadow: 'Bayangan gelap pekat' },
  buram: { name: 'Benda Buram', thing: 'Kertas kalkir', sub: 'sedikit tembus cahaya', swatch: '#e8e2d0', shadow: 'Bayangan samar (abu-abu)' },
  bening: { name: 'Benda Bening', thing: 'Plastik bening', sub: 'tembus cahaya', swatch: '#cfeefa', shadow: 'Hampir tidak ada bayangan' },
};

/** Share of torch light that passes through (0…1) and how dark the shadow is (0…1). */
export function materialShadow(c: Clarity) {
  return { through: TRANSMISSION[c], darkness: Math.max(0, shadowDarkness(c)) };
}

/* --------------------------------------------------------- 2A matahari */

/** Height of the flag pole in the school yard (m). */
export const POLE_H = 1.5;

/** Hour (decimal) → "07.30". */
export function fmtHour(h: number) {
  const hh = Math.floor(h + 1e-6);
  const mm = Math.round((h - hh) * 60);
  return `${String(hh + (mm === 60 ? 1 : 0)).padStart(2, '0')}.${String(mm === 60 ? 0 : mm).padStart(2, '0')}`;
}

export function partOfDay(h: number) {
  if (h < 10) return 'Pagi';
  if (h < 14.5) return 'Siang';
  return 'Sore';
}

/**
 * Unit vector toward the sun in the yard (world): Timur = +X, Barat = −X,
 * Utara = −Z, Selatan = +Z. The arc leans a little to the north so the noon
 * shadow is a short stub toward the viewer (south).
 */
export function sunDirection(hour: number): [number, number, number] {
  const { elevation, azimuth } = sunAt(hour);
  const e = rad(elevation);
  const a = rad(azimuth);
  return [Math.cos(e) * Math.cos(a), Math.sin(e), -Math.cos(e) * Math.sin(a)];
}

export interface SunWords {
  length: number;
  lengthWord: string;
  sunSide: string;
  shadowSide: string;
}

export function sunWords(hour: number, height = POLE_H): SunWords {
  const s = sunShadow(height, hour);
  const ratio = s.length / height;
  const lengthWord = ratio > 1.6 ? 'Bayangan sangat panjang' : ratio > 0.6 ? 'Bayangan panjang' : ratio > 0.25 ? 'Bayangan agak pendek' : 'Bayangan pendek sekali';
  const { azimuth } = sunAt(hour);
  const sunSide = azimuth < 60 ? 'Timur' : azimuth > 120 ? 'Barat' : 'atas kepala';
  const shadowSide = azimuth < 60 ? 'Barat' : azimuth > 120 ? 'Timur' : 'bawah tiang';
  return { length: s.length, lengthWord, sunSide, shadowSide };
}

/* ------------------------------------------------------------ 2B cermin */

/** Focal length used for the curved mirrors (m). */
export const MIRROR_F = 0.25;
export const TOY_RANGE: [number, number] = [0.08, 0.7];

export const MIRRORS: Record<MirrorKind, { name: string; sub: string }> = {
  datar: { name: 'Cermin Datar', sub: 'permukaan rata' },
  cembung: { name: 'Cermin Cembung', sub: 'menggembung keluar' },
  cekung: { name: 'Cermin Cekung', sub: 'melengkung ke dalam' },
};

export interface MirrorView {
  text: string;
  upright: boolean;
  /** image ÷ object size */
  size: number;
  /** blur of the image in the mirror (0 = sharp … 1 = very blurry) */
  blur: number;
  /** concave mirror with the toy around the focal point */
  none: boolean;
  /** concave: object nearer than the focal point */
  near: boolean;
  flipped: boolean;
}

export function mirrorView(kind: MirrorKind, d: number): MirrorView {
  const img = mirrorImage(kind, d, MIRROR_F);
  const gap = Math.abs(d - MIRROR_F) / MIRROR_F;
  // around the focal point the image is too big and smeared to be seen
  const blurry = kind === 'cekung' && gap < 0.26;
  const blur = kind === 'cekung' ? clamp(1 - (gap - 0.12) / 0.3, 0, 1) : 0;
  const text = blurry ? describeImage({ ...img, none: true }) : describeImage(img);
  return { text, upright: img.upright, size: img.size, blur, none: blurry || img.none, near: d < MIRROR_F, flipped: kind === 'datar' || img.upright };
}

/** One or two kid sentences for the "Apa yang Terjadi?" note. */
export function mirrorStory(kind: MirrorKind, d: number, word = 'AKU') {
  const v = mirrorView(kind, d);
  if (kind === 'datar') return `Bayangan di cermin datar tegak dan sama besar, tetapi kanan-kirinya tertukar.${word ? ` Lihat tulisan "${word}" jadi terbalik!` : ''}`;
  if (kind === 'cembung') return 'Cermin cembung selalu membuat bayangan tegak dan lebih kecil. Karena itu ruangan yang terlihat jadi luas, seperti kaca spion.';
  if (v.none) return 'Mainan berada di titik yang pas (titik api). Bayangannya kabur dan tidak terbentuk jelas. Geser sedikit maju atau mundur!';
  if (v.near) return 'Mainan dekat sekali dengan cermin cekung, jadi bayangannya tegak dan membesar, seperti cermin rias.';
  return 'Mainan jauh dari cermin cekung, jadi bayangannya terbalik (kepala di bawah)!';
}
