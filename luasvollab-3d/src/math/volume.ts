/* ============================================================================
 * LuasVolLab core, volume. Vessels are inner profiles [radius, height]; levels,
 * capacities and pouring angles are computed from them, so what you see on the
 * table is the real relation between volume and height. Pure; tested.
 * Scene unit³ are used for all volumes; ML converts from millilitres.
 * ========================================================================== */

export type Titik = [number, number];
export interface Wadah {
  /** inner profile from the bottom centre up to the rim */
  p: Titik[];
  /** rim height and radius */
  H: number;
  R: number;
  /** volume when full (up to the fill line) and the height of that line */
  cap: number;
  isiY: number;
}

/** Volume below height h (stack of cone frustums). */
export function volumeSampai(p: Titik[], h: number): number {
  let v = 0;
  for (let i = 1; i < p.length; i++) {
    const [r0, y0] = p[i - 1];
    const [r1, y1] = p[i];
    if (y1 <= y0 || h <= y0) continue;
    const t = Math.min(1, (h - y0) / (y1 - y0));
    const r = r0 + (r1 - r0) * t;
    v += (Math.PI * (y1 - y0) * t * (r0 * r0 + r0 * r + r * r)) / 3;
  }
  return v;
}
/** Height of the surface when the vessel stands upright with volume v. */
export function tinggiAir(w: Wadah, v: number): number {
  let a = 0;
  let b = w.H;
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (volumeSampai(w.p, m) < v) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
/** Scale a drawn shape so that it holds exactly `cap` up to its fill line. */
function wadah(shape: Titik[], isi: number, cap: number): Wadah {
  const s = Math.cbrt(cap / volumeSampai(shape, isi));
  const p = shape.map(([r, y]) => [r * s, y * s] as Titik);
  const [R, H] = p[p.length - 1];
  return { p, H, R, cap, isiY: isi * s };
}
const tabung = (r: number, H: number, isi: number): Wadah => ({ p: [[0, 0], [r, 0], [r, H]], H, R: r, cap: Math.PI * r * r * isi, isiY: isi });

/* ------------------------------------------------- Modul 3: informal units */
export type TargetId = 'teko' | 'ember' | 'botol';
export type TakarId = 'sendok' | 'cangkir' | 'gelas';
export const TARGET: Record<TargetId, Wadah & { nama: string }> = {
  teko: { nama: 'Teko', ...wadah([[0, 0], [0.75, 0], [0.95, 0.14], [1.08, 0.42], [1.1, 0.7], [1, 1.02], [0.8, 1.32], [0.66, 1.5], [0.64, 1.66]], 1.36, 36) },
  ember: { nama: 'Ember Mini', ...wadah([[0, 0], [0.8, 0], [1.02, 1.22]], 1.1, 48) },
  botol: { nama: 'Botol Air', ...wadah([[0, 0], [0.5, 0], [0.56, 0.07], [0.56, 1.35], [0.5, 1.52], [0.3, 1.75], [0.24, 1.86], [0.24, 2.1]], 1.6, 24) },
};
export const TAKAR: Record<TakarId, Wadah & { nama: string; pendek: string }> = {
  sendok: { nama: 'Sendok Besar', pendek: 'sendok', ...wadah(Array.from({ length: 9 }, (_, i) => [Math.sin((i / 8) * (Math.PI / 2)), 1 - Math.cos((i / 8) * (Math.PI / 2))] as Titik), 0.94, 1) },
  cangkir: { nama: 'Cangkir Kecil', pendek: 'cangkir', ...wadah([[0, 0], [0.58, 0], [0.72, 0.12], [0.86, 0.8], [0.92, 1.1]], 0.98, 3) },
  gelas: { nama: 'Gelas Sedang', pendek: 'gelas', ...wadah([[0, 0], [0.62, 0], [0.76, 1.75]], 1.56, 6) },
};
export const TARGETS = Object.keys(TARGET) as TargetId[];
export const TAKARS = Object.keys(TAKAR) as TakarId[];
export const perluTakar = (t: TargetId, k: TakarId) => Math.round(TARGET[t].cap / TAKAR[k].cap);

/* ------------------------------------------------- Modul 3: unit cubes */
export interface Kotak {
  p: number;
  l: number;
  t: number;
}
export const isiKotak = (k: Kotak) => k.p * k.l * k.t;
export const perLapis = (k: Kotak) => k.p * k.l;
export const lapis = (k: Kotak, n: number) => ({ penuh: Math.floor(n / perLapis(k)), sisa: n % perLapis(k) });
/** Place of cube i: along the length, then the width, then the next layer. */
export const tempatKubus = (k: Kotak, i: number) => ({ x: i % k.p, z: Math.floor(i / k.p) % k.l, y: Math.floor(i / perLapis(k)) });
export const KOTAK: Record<'kado' | 'dadu' | 'panjang', Kotak & { nama: string }> = {
  kado: { nama: 'Kotak Kado', p: 4, l: 3, t: 2 },
  dadu: { nama: 'Kubus', p: 3, l: 3, t: 3 },
  panjang: { nama: 'Kotak Panjang', p: 6, l: 2, t: 2 },
};
export const BATAS: Record<keyof Kotak, [number, number]> = { p: [2, 6], l: [2, 4], t: [1, 4] };

/* ------------------------------------------------- Modul 4: mL and L */
/** 1 cm in scene units on Modul 4's table, and 1 mL (= 1 cm³) in unit³ */
export const CM = 0.4;
export const ML = CM ** 3 / 2;
export const LITER = 1000;
export const UKUR = tabung(1.35, 6.3, (LITER * ML) / (Math.PI * 1.35 ** 2));
export type SumberId = 'susu' | 'minum' | 'sirup';
export const SUMBER: Record<SumberId, Wadah & { nama: string; ml: number }> = {
  susu: { nama: 'Kotak Susu', ml: 250, ...wadah([[0, 0], [0.56, 0], [0.56, 1.5], [0.2, 1.72], [0.2, 1.78]], 1.44, 250 * ML) },
  minum: { nama: 'Botol Minum', ml: 500, ...wadah([[0, 0], [0.5, 0], [0.55, 0.08], [0.55, 1.5], [0.46, 1.72], [0.24, 1.95], [0.22, 2.2]], 1.7, 500 * ML) },
  sirup: { nama: 'Botol Sirup', ml: 1000, ...wadah([[0, 0], [0.55, 0], [0.6, 0.08], [0.6, 1.45], [0.5, 1.7], [0.22, 2.05], [0.2, 2.5]], 1.74, 1000 * ML) },
};
export const SUMBERS = Object.keys(SUMBER) as SumberId[];

/** 500 mL in three glasses: narrow, medium, wide (heights 16, 8 and 4 cm). */
export type BentukId = 'tinggi' | 'sedang' | 'lebar';
export const AIR_ML = 500;
const gelasCm = (airCm: number, bibirCm: number): Wadah => tabung(Math.sqrt(AIR_ML / (Math.PI * airCm)) * CM, bibirCm * CM, airCm * CM);
export const BENTUK: Record<BentukId, Wadah & { nama: string; cm: number }> = {
  tinggi: { nama: 'Gelas Tinggi Sempit', cm: 16, ...gelasCm(16, 18) },
  sedang: { nama: 'Gelas Sedang', cm: 8, ...gelasCm(8, 10) },
  lebar: { nama: 'Mangkuk Pendek Lebar', cm: 4, ...gelasCm(4, 6) },
};
export const BENTUKS = Object.keys(BENTUK) as BentukId[];

/* ------------------------------------------------- pouring
 * The vessel turns about the z axis by `a` (its mouth moves to −x). The water
 * surface stays level: its height is the quantile of points spread evenly
 * through the vessel, and the vessel is turned until that surface reaches the lip. */
const N = 900;
const cache = new WeakMap<Wadah, { q: Titik[]; sudut: number[] }>();
function sebar(w: Wadah): Titik[] {
  const total = volumeSampai(w.p, w.H);
  return Array.from({ length: N }, (_, i) => {
    const y = tinggiAir(w, ((i + 0.5) / N) * total);
    let r = w.R;
    for (let k = 1; k < w.p.length; k++) if (y <= w.p[k][1] && w.p[k][1] > w.p[k - 1][1]) {
      r = w.p[k - 1][0] + ((w.p[k][0] - w.p[k - 1][0]) * (y - w.p[k - 1][1])) / (w.p[k][1] - w.p[k - 1][1]);
      break;
    }
    // low-discrepancy point of the disc, seen from the side
    const a = i * 2.399963;
    return [Math.sqrt((i * 0.618034) % 1) * Math.cos(a) * r, y];
  });
}
const isiDari = (w: Wadah) => {
  let c = cache.get(w);
  if (!c) cache.set(w, (c = { q: sebar(w), sudut: [] }));
  return c;
};
/** World height (above the vessel's origin) of the water surface at turn a, for volume v. */
export function mukaAir(w: Wadah, v: number, a: number): number {
  const { q } = isiDari(w);
  const s = Math.sin(a);
  const c = Math.cos(a);
  const ys = q.map(([x, y]) => x * s + y * c).sort((m, n) => m - n);
  const i = (v / volumeSampai(w.p, w.H)) * N - 0.5;
  const k = Math.max(0, Math.min(N - 2, Math.floor(i)));
  return ys[k] + (ys[k + 1] - ys[k]) * Math.max(0, Math.min(1, i - k));
}
/** Turn at which volume v just reaches the lip; table of 25 steps of the filled share. */
export function sudutTuang(w: Wadah, bagian: number): number {
  const c = isiDari(w);
  if (!c.sudut.length)
    for (let k = 0; k <= 24; k++) {
      let a = 0;
      let b = 2.3;
      for (let i = 0; i < 16; i++) {
        const m = (a + b) / 2;
        if (mukaAir(w, Math.max(0.004, k / 24) * w.cap, m) < -w.R * Math.sin(m) + w.H * Math.cos(m)) a = m;
        else b = m;
      }
      c.sudut.push((a + b) / 2);
    }
  const x = Math.max(0, Math.min(1, bagian)) * 24;
  const k = Math.min(23, Math.floor(x));
  return c.sudut[k] + (c.sudut[k + 1] - c.sudut[k]) * (x - k);
}
