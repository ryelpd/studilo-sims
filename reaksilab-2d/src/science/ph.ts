/* ============================================================================
 * Shared acid–base core (SMP IX level, but computed honestly):
 *  - a solution is described by its net excess of strong acid `c` (mol/L):
 *    c > 0 acidic, c < 0 basic (−[OH⁻] excess), 0 = pure water.
 *    [H⁺] = (c + √(c² + 4Kw)) / 2  → pH never crosses 7 on dilution.
 *  - weak acids/bases used for everyday samples are represented by an
 *    "equivalent" c that reproduces their pH (fine for dilution trends).
 *  - indicator colours (lakmus, universal, kubis ungu, kunyit, bunga sepatu,
 *    bromtimol biru) with Indonesian colour names for the accessibility labels.
 * ========================================================================== */

export const KW = 1e-14;

/** [H⁺] for a net acid excess c; solved for the majority ion so strong bases keep full precision. */
export const hFromC = (c: number) => {
  if (c >= 0) return (c + Math.sqrt(c * c + 4 * KW)) / 2;
  const oh = (-c + Math.sqrt(c * c + 4 * KW)) / 2;
  return KW / oh;
};
export const phFromC = (c: number) => {
  if (c >= 0) return -Math.log10(hFromC(c));
  const oh = (-c + Math.sqrt(c * c + 4 * KW)) / 2;
  return 14 + Math.log10(oh);
};
export const hFromPh = (ph: number) => 10 ** -ph;
export const ohFromPh = (ph: number) => 10 ** -(14 - ph);
/** Net acid excess c that gives this pH (inverse of phFromC). */
export const cFromPh = (ph: number) => hFromPh(ph) - ohFromPh(ph);

/** Dilute by `factor` (e.g. 10 = add 9 parts water). */
export const dilute = (ph: number, factor: number) => phFromC(cFromPh(ph) / factor);

/** Strong acid (Ca, Va mL) + strong base (Cb, Vb mL) → pH of the mixture. */
export function mixPh(ca: number, va: number, cb: number, vb: number): number {
  const v = va + vb;
  if (v <= 0) return 7;
  return phFromC((ca * va - cb * vb) / v);
}

export type PhClass = 'asam kuat' | 'asam lemah' | 'netral' | 'basa lemah' | 'basa kuat';
export function phClass(ph: number): PhClass {
  if (ph <= 3) return 'asam kuat';
  if (ph < 6.5) return 'asam lemah';
  if (ph <= 7.5) return 'netral';
  if (ph < 11) return 'basa lemah';
  return 'basa kuat';
}
export const isAcid = (ph: number) => ph < 6.5;
export const isBase = (ph: number) => ph > 7.5;

/** GHS pictogram per PRD: korosif for pH ≤ 2 or ≥ 12, iritan for 2 < pH ≤ 3 or 11 ≤ pH < 12. */
export function ghs(ph: number): 'korosif' | 'iritan' | 'none' {
  if (ph <= 2 || ph >= 12) return 'korosif';
  if (ph <= 3 || ph >= 11) return 'iritan';
  return 'none';
}

export interface Swatch {
  hex: string;
  /** Indonesian colour name (for "Label Aksesibilitas Warna") */
  name: string;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function hexToRgb(h: string) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r: number, g: number, b: number) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}
export function mixHex(a: string, b: string, t: number) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
}

/** Piecewise colour ramp: stops [pH, hex, name]; name = nearest stop's name. */
function ramp(stops: Array<[number, string, string]>, ph: number): Swatch {
  const p = Math.min(14, Math.max(0, ph));
  for (let i = 0; i < stops.length - 1; i++) {
    const [p0, h0, n0] = stops[i];
    const [p1, h1, n1] = stops[i + 1];
    if (p <= p1) {
      const t = p1 === p0 ? 0 : (p - p0) / (p1 - p0);
      return { hex: mixHex(h0, h1, t), name: t < 0.5 ? n0 : n1 };
    }
  }
  const last = stops[stops.length - 1];
  return { hex: last[1], name: last[2] };
}

/** Universal indicator colour chart 0–14 (the printed swatch card). */
export const UNIVERSAL_STOPS: Array<[number, string, string]> = [
  [0, '#C0262D', 'merah tua'],
  [1, '#E0312B', 'merah'],
  [2, '#EF4B2F', 'merah'],
  [3, '#F2702B', 'jingga kemerahan'],
  [4, '#F7942B', 'jingga'],
  [5, '#F9B92C', 'kuning jingga'],
  [6, '#E6D22C', 'kuning'],
  [7, '#7CC242', 'hijau'],
  [8, '#33A853', 'hijau tua'],
  [9, '#1F9C8E', 'hijau kebiruan'],
  [10, '#1D7FC1', 'biru'],
  [11, '#2B54A6', 'biru tua'],
  [12, '#463B97', 'nila'],
  [13, '#5B2A86', 'ungu'],
  [14, '#4A1F6B', 'ungu tua'],
];
export const universal = (ph: number) => ramp(UNIVERSAL_STOPS, ph);

export const LITMUS_RED = '#E8707F';
export const LITMUS_BLUE = '#4F6FD1';
/** Litmus paper after dipping: red litmus turns blue above ~8.3, blue turns red below ~4.5. */
export function litmus(paper: 'merah' | 'biru', ph: number): Swatch {
  if (paper === 'biru') {
    if (ph < 4.5) return { hex: LITMUS_RED, name: 'merah' };
    if (ph < 5.5) return { hex: mixHex(LITMUS_RED, LITMUS_BLUE, ph - 4.5), name: 'ungu kemerahan' };
    return { hex: LITMUS_BLUE, name: 'biru (tetap)' };
  }
  if (ph > 8.3) return { hex: LITMUS_BLUE, name: 'biru' };
  if (ph > 7.3) return { hex: mixHex(LITMUS_RED, LITMUS_BLUE, ph - 7.3), name: 'ungu kebiruan' };
  return { hex: LITMUS_RED, name: 'merah (tetap)' };
}

/** Purple cabbage (anthocyanin) extract. */
export const cabbage = (ph: number) =>
  ramp(
    [
      [1, '#D7263D', 'merah'],
      [3, '#F472B6', 'merah muda'],
      [5, '#A855F7', 'ungu'],
      [7, '#7C3AED', 'ungu kebiruan'],
      [8, '#3B5BDB', 'biru'],
      [10, '#14B8A6', 'hijau kebiruan'],
      [12, '#22C55E', 'hijau'],
      [13.5, '#EAB308', 'kuning'],
    ],
    ph,
  );

/** Turmeric (curcumin): yellow in acid / neutral, red-brown in base. */
export const turmeric = (ph: number) =>
  ramp(
    [
      [0, '#F5C518', 'kuning'],
      [7.4, '#F5B70F', 'kuning'],
      [8.6, '#D9531E', 'jingga kemerahan'],
      [10, '#9A2A12', 'merah kecokelatan'],
      [14, '#7A1E0E', 'cokelat kemerahan'],
    ],
    ph,
  );

/** Hibiscus (bunga sepatu) extract: red / pink in acid, violet-grey near neutral, green → yellow in base. */
export const hibiscus = (ph: number) =>
  ramp(
    [
      [1, '#C81E5A', 'merah'],
      [4, '#E0559A', 'merah muda'],
      [7, '#8B6BA8', 'ungu keabuan'],
      [9, '#4D9E6A', 'hijau'],
      [12, '#7FB23A', 'hijau kekuningan'],
      [14, '#D4B21C', 'kuning'],
    ],
    ph,
  );

/** Bromothymol blue (titration indicator). */
export const bromothymol = (ph: number) =>
  ramp(
    [
      [0, '#F2D21B', 'kuning'],
      [6.0, '#E9D51E', 'kuning'],
      [7.0, '#4CAF50', 'hijau'],
      [7.6, '#2F6FD6', 'biru'],
      [14, '#1E4FB0', 'biru'],
    ],
    ph,
  );
