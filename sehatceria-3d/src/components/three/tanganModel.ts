import { balok, cermin, lebur, lentur, ruas, type Jarak } from './lentur';
import { bola, gradasi, part, pipa, putar, type Geo, type V3 } from './model';
import type { TempatKuman } from '../../math/sehat';

/* A child's hand: wrist at the origin, fingers along +y, palm towards +z, thumb towards +x. */

const KULIT = '#dca67a';
const TELAPAK = '#efbd97';
interface Jari { a: V3; arah: number; l: number; r: number }
export const JARI: Jari[] = [
  { a: [0.4, 1.06, 0.0], arah: 0.17, l: 0.88, r: 0.142 },
  { a: [0.135, 1.13, 0.0], arah: 0.05, l: 0.98, r: 0.146 },
  { a: [-0.135, 1.1, 0.0], arah: -0.07, l: 0.9, r: 0.14 },
  { a: [-0.385, 0.99, 0.0], arah: -0.2, l: 0.7, r: 0.122 },
];
const ruasJari = ({ a, arah, l }: Jari, t: number, z: number): V3 => [a[0] + Math.sin(arah) * l * t, a[1] + Math.cos(arah) * l * t, a[2] + z];
const bentuk = (): Jarak => {
  const jari = JARI.map((j) => {
    const p = [ruasJari(j, -0.35, -0.02), ruasJari(j, 0.4, 0.0), ruasJari(j, 0.74, 0.045), ruasJari(j, 1, 0.12)];
    const s = [ruas(p[0], p[1], j.r * 1.02, j.r), ruas(p[1], p[2], j.r, j.r * 0.95), ruas(p[2], p[3], j.r * 0.95, j.r * 0.86)];
    return (x: number, y: number, z: number) => lebur(lebur(s[0](x, y, z), s[1](x, y, z), 0.04), s[2](x, y, z), 0.04);
  });
  const ibu = [ruas([0.3, 0.3, 0.06], [0.66, 0.62, 0.13], 0.2, 0.165), ruas([0.66, 0.62, 0.13], [0.84, 0.98, 0.15], 0.165, 0.135)];
  const telapak = balok([0, 0.64, 0], [0.54, 0.56, 0.17], 0.16);
  const bantal = [ruas([0.27, 0.28, 0.07], [0.3, 0.5, 0.08], 0.2, 0.15), ruas([-0.3, 0.26, 0.06], [-0.32, 0.6, 0.06], 0.18, 0.15), ruas([-0.38, 0.98, 0.03], [0.4, 1.04, 0.03], 0.15, 0.16)];
  const lengan = ruas([0, 0.12, 0], [0, -1.7, 0], 0.27, 0.36);
  return (x, y, z) => {
    // the wrist is wider than it is thick
    let d = lebur(telapak(x, y, z), lengan(x * 0.92, y, z * 1.18), 0.34);
    for (const b of bantal) d = lebur(d, b(x, y, z), 0.12);
    d = lebur(d, lebur(ibu[0](x, y, z), ibu[1](x, y, z), 0.05), 0.2);
    let j = 9;
    for (const q of jari) j = Math.min(j, q(x, y, z));
    return lebur(d, j, 0.1);
  };
};
const kuku = (p: V3, r: V3, s: V3) => part(bola(16, 10), '#f9d8c6', { p, r, s });
const garis = (pts: V3[]) => pipa(pts, (t) => 0.004 + 0.011 * Math.sin(Math.PI * t), () => '#c98a63', 24, 6);
/** The right-thumb version; `kanan` = false gives its mirror image. */
export const tangan = (kanan: boolean) => (): Geo => {
  const g = part(lentur(bentuk(), [-0.75, -1.75, -0.45], [1.1, 2.3, 0.45], 0.042), (v) => gradasi(KULIT, TELAPAK, (v.z + 0.02) / 0.16));
  const isi = [
    g,
    ...JARI.map((j) => { const p = ruasJari(j, 0.93, -0.085 + 0.09); return kuku([p[0], p[1], p[2] - j.r * 0.9 - 0.0], [0.42, 0, -j.arah], [j.r * 0.62, j.r * 0.78, 0.022]); }),
    kuku([0.84, 0.93, 0.01], [0.1, 0, -0.45], [0.09, 0.11, 0.022]),
    ...garis([[0.5, 0.78, 0.175], [0.2, 0.84, 0.172], [-0.05, 0.72, 0.172], [-0.36, 0.52, 0.215]]),
    ...garis([[-0.5, 0.86, 0.17], [-0.2, 0.86, 0.176], [0.1, 0.98, 0.19], [0.22, 1.08, 0.18]]),
    ...garis([[0.46, 0.74, 0.18], [0.16, 0.66, 0.178], [0.02, 0.42, 0.2], [0.02, 0.2, 0.225]]),
    // sleeve
    part(putar([[0, -2.13], [0.46, -2.12], [0.5, -2.05], [0.47, -1.7], [0.44, -1.36], [0.43, -1.32], [0.46, -1.28], [0.47, -1.2], [0.44, -1.13], [0.3, -1.12]], 34), (v) => (v.y > -1.31 ? '#fbf3e2' : '#3f8f6a'), { s: [1, 1, 0.92] }),
  ];
  return kanan ? isi : isi.map(cermin);
};
/** Where germs sit on the right-thumb hand, and which way is up there. */
export const TEMPAT_KUMAN: Record<TempatKuman, Array<{ p: V3; n: V3 }>> = {
  telapak: [{ p: [-0.16, 0.92, 0.2], n: [0, 0, 1] }, { p: [0.12, 0.38, 0.24], n: [0, 0, 1] }],
  punggung: [{ p: [0.18, 0.82, -0.19], n: [0, 0, -1] }, { p: [-0.2, 0.4, -0.19], n: [0, 0, -1] }],
  sela: [{ p: [0.28, 1.36, 0.06], n: [0, 0.4, 1] }, { p: [-0.29, 1.28, 0.06], n: [0, 0.4, 1] }],
};
/** Little visitors, not monsters: round, with short legs and big eyes. */
export const KUMAN_WARNA = ['#8fc63f', '#b77fdc', '#f0a03c'];
export const kuman = (i: number) => (): Geo => {
  const w = KUMAN_WARNA[i % 3];
  const g = gradasi(w, '#000000', 0.25);
  const kaki = Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2 + 0.2; return pipa([[Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.05], [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.06], [Math.cos(a + 0.15) * 0.21, Math.sin(a + 0.15) * 0.21, 0.03]], (t) => 0.022 - 0.006 * t, (t) => (t > 0.75 ? w : g), 6, 6); }).flat();
  return [
    part(bola(20, 14), (v) => (Math.sin(v.x * 7 + i) * Math.sin(v.y * 8) > 0.55 ? g : w), { p: [0, 0, 0.09], s: [0.135, 0.125, 0.1] }), ...kaki,
    ...[-1, 1].flatMap((s) => [part(bola(12, 10), '#ffffff', { p: [s * 0.05, 0.03, 0.17], s: 0.042 }), part(bola(8, 6), '#231a16', { p: [s * 0.045, 0.024, 0.205], s: 0.02 })]),
    ...pipa([[-0.035, -0.045, 0.178], [0, -0.062, 0.18], [0.035, -0.045, 0.178]], () => 0.009, () => '#4a2a2a', 6, 6),
  ];
};
