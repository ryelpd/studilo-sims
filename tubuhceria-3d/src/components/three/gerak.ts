import type { BagianId, BendaId } from '../../math/tubuh';
import type { V3 } from './model';
import { jalan, type Jari, type Pose, type Ujung } from './orang';
import { campur, campur3, kedip, melambai, santai } from './tokoh';

/* How the child moves: standing to be looked at, showing a part, touching it to the beat, using a thing. All in the child's own units. */

type Dua<T> = [T, T];
const halus = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cermin = (p: V3): Dua<V3> => [p, [-p[0], p[1], p[2]]];
const ujung2 = (p: V3, k = 1): Dua<Ujung> => [[...p, k], [-p[0], p[1], p[2], k]];
const TIDAK: Ujung = [0, 0, 0, 0];
const j2 = (j: Jari): Dua<Jari> => [j, j];

/** Stands with open hands, so that every part can be seen. */
export const berdiri = (t: number): Pose => ({
  ...santai(t), kaki: cermin([0.19, 0.14, 0]), tangan: cermin([0.66, 1.17 + 0.012 * Math.sin(t * 1.9), 0.2]), siku: cermin([0.7, -0.2, -0.8]), telapak: cermin([0.12, 0.1, 1]), raut: 'senang',
});
/** Shows what a part can do. */
export function peragakan(b: BagianId, t: number): Pose {
  const o = berdiri(t);
  const u = Math.sin(t * 2.6);
  switch (b) {
    case 'kepala': return { ...o, teleng: 0.16 * u };
    case 'rambut': return { ...o, toleh: 0.22 * u, teleng: 0.05 * Math.sin(t * 5.2) };
    case 'mata': { const w = t % 1.7; return { ...o, toleh: 0.12 * Math.sin(t * 0.9), mata: w < 0.24 ? Math.abs(w - 0.12) / 0.12 : 1.06, raut: 'biasa' }; }
    case 'telinga': return { ...o, tangan: [[0.62, 2.36, 0.08], o.tangan![1]], siku: [[1, -0.35, 0.1], o.siku![1]], telapak: [[-0.5, 0, 1], o.telapak![1]], ujung: [[0.58, 2.8, 0.02, 0.9], TIDAK], teleng: -0.1 + 0.03 * u, toleh: -0.24 };
    case 'hidung': return { ...o, condong: 0.05 + 0.025 * u, tunduk: -0.06 - 0.05 * u, raut: 'biasa', mata: u > 0.1 ? 0.05 : 1 };
    case 'mulut': return { ...o, raut: Math.sin(t * 9) + 0.6 * Math.sin(t * 5.3) > 0 ? 'senang' : 'biasa', tunduk: 0.03 * u };
    case 'leher': { const w = (t % 5) / 5; return { ...o, toleh: 0.62 * Math.sin(Math.min(1, w / 0.6) * Math.PI * 2), tunduk: 0.2 * Math.sin(Math.max(0, (w - 0.6) / 0.4) * Math.PI * 4) }; }
    case 'bahu': return { ...o, miring: 0.13 * u, teleng: -0.09 * u, tangan: cermin([0.56, 1.14, 0.12]) };
    case 'tangan': return { ...o, tangan: [o.tangan![0], [-0.7 + 0.13 * Math.sin(t * 7), 2.3, 0.18]], siku: [o.siku![0], [-1, -0.3, 0.1]], telapak: [o.telapak![0], [0, 0.1, 1]], teleng: -0.06 };
    case 'jari': { const buka = Math.floor(t / 0.55) % 3; return { ...o, tangan: [[0.6, 1.95 + 0.02 * u, 0.34], o.tangan![1]], siku: [[0.9, -0.5, -0.1], o.siku![1]], telapak: [[0, 0.1, 1], o.telapak![1]], ujung: [[0.62, 2.6, 0.36, 1], TIDAK], jari: [buka === 0 ? 'kepal' : buka === 1 ? 'tunjuk' : 'buka', 'buka'], toleh: 0.22, raut: 'senang' }; }
    case 'lutut': { const k = 0.5 - 0.5 * Math.cos(t * 3.2); return { ...o, p: [0, 1.085 - 0.27 * k, 0], condong: 0.2 * k, kaki: cermin([0.21, 0.14, 0]), tangan: cermin([0.7, 1.17 + 0.22 * k, 0.25 + 0.15 * k]) }; }
    case 'kaki': { const a = jalan(t, 4.6); return { ...a, kaki: a.kaki!.map(([x, y, z]): V3 => [x * 1.2, y, z]) as Dua<V3>, raut: 'senang', mata: kedip(t) }; }
  }
}
/** Hands on a part of the body, bobbing to the beat; `d` 0…1 = within the beat. */
export function sentuh(b: BagianId, d: number): Pose {
  const tepuk = 0.5 + 0.5 * Math.cos(d * Math.PI * 2); // 1 on the beat: the hands lie on the part
  const l = 1 - tepuk;
  const dasar: Pose = { p: [0, 1.085 - 0.03 * tepuk, 0], kaki: cermin([0.2, 0.14, 0]), raut: 'senang', mata: 1 };
  const s = (p: V3, luar: V3): Dua<V3> => cermin([p[0] + luar[0] * l, p[1] + luar[1] * l, p[2] + luar[2] * l]);
  switch (b) {
    case 'kepala': case 'rambut': return { ...dasar, tangan: s([0.37, 2.76, 0.12], [0.07, 0.06, 0.04]), siku: cermin([1, 0.1, 0.1]), telapak: cermin([-0.7, -0.7, 0]), ujung: ujung2([0.08, 2.98, 0.04], 0.9), teleng: 0.05 * (l - 0.5) };
    case 'mata': return { ...dasar, tangan: s([0.35, 2.43, 0.56], [0.06, -0.03, 0.05]), siku: cermin([1, -0.5, 0.2]), telapak: cermin([-0.2, 0, -1]), jari: j2('tunjuk'), ujung: ujung2([0.165, 2.485, 0.42]) };
    case 'telinga': return { ...dasar, tangan: s([0.62, 2.37, 0.16], [0.07, -0.02, 0.03]), siku: cermin([1, -0.4, 0.1]), telapak: cermin([-0.2, 0, -1]), jari: j2('tunjuk'), ujung: ujung2([0.42, 2.45, 0.0]) };
    case 'mulut': return { ...dasar, tangan: s([0.27, 2.2, 0.55], [0.05, -0.04, 0.05]), siku: cermin([1, -0.6, 0.1]), telapak: cermin([-0.2, 0, -1]), jari: j2('tunjuk'), ujung: ujung2([0.09, 2.31, 0.4]) };
    case 'hidung': return { ...dasar, tangan: [[0.42, 1.24, 0.12], [-0.13 - 0.03 * l, 2.29 - 0.04 * l, 0.63 + 0.05 * l]], siku: [[1, 0.1, -0.5], [-1, -0.7, 0.1]], telapak: [[-0.95, 0.05, 0.3], [0.2, 0, -1]], jari: ['buka', 'tunjuk'], ujung: [TIDAK, [0, 2.43, 0.44, 1]] };
    case 'leher': return { ...dasar, tangan: s([0.26, 1.98, 0.2], [0.05, 0, 0.05]), siku: cermin([1, -0.3, 0.2]), telapak: cermin([-1, 0, -0.3]), ujung: ujung2([0.05, 2.12, 0.05], 0.8) };
    case 'bahu': return { ...dasar, tangan: s([0.4, 1.92, 0.17], [0.05, 0.07, 0.04]), siku: cermin([1, 0.05, 0.5]), telapak: cermin([-0.1, -1, 0]), ujung: ujung2([0.2, 1.95, -0.15], 0.95) };
    case 'lutut': return { ...dasar, p: [0, 0.99 - 0.03 * tepuk, -0.12], condong: 0.72, tunduk: -0.2, kaki: cermin([0.21, 0.14, 0]), tangan: s([0.25, 0.7, 0.33], [0.05, 0.08, 0.05]), siku: cermin([1, 0.1, -0.2]), telapak: cermin([-0.15, -0.35, -1]), ujung: ujung2([0.19, 0.42, 0.36], 0.8) };
    case 'kaki': return { ...dasar, p: [0, 0.74 - 0.03 * tepuk, -0.2], condong: 0.86, tunduk: -0.34, kaki: cermin([0.2, 0.14, 0]), tangan: s([0.36, 0.4, 0.3], [0.06, 0.09, 0.05]), siku: cermin([1, 0.2, -0.1]), telapak: cermin([-0.5, -0.8, 0]), ujung: ujung2([0.24, 0.2, 0.24], 0.95) };
    default: return { ...dasar, tangan: cermin([0.3, 1.7, 0.42]) };
  }
}
export { melambai };

/* ------------------------------------------------- using the eight things */
/** A pose for a point of the scene when the child is turned by `yaw`. */
export const putarBalik = ([x, y, z]: V3, yaw: number): V3 => { const [c, s] = [Math.cos(yaw), Math.sin(yaw)]; return [x * c - z * s, y, x * s + z * c]; };

/* writing: three letters on the paper of the easel, stroke by stroke */
export const KERTAS_T: V3 = [-1.3, 1.92, 0.34];
export const [YAW_T, YAW_K] = [-0.62, 0.3];
const busur = (cx: number, cy: number, rx: number, ry: number, a: number, b: number, n = 14): Array<[number, number]> => Array.from({ length: n + 1 }, (_, i) => { const w = a + ((b - a) * i) / n; return [cx + Math.cos(w) * rx, cy + Math.sin(w) * ry]; });
const PI = Math.PI;
/** a · k · u, about 0.86 wide */
export const GORES: Array<Array<[number, number]>> = [
  [...busur(-0.3, 0, 0.115, 0.12, 0.35, PI * 2 - 0.35, 20), [-0.185, 0.12], [-0.185, -0.12]],
  [[-0.06, 0.27], [-0.06, 0.05], [-0.06, -0.12]],
  [[0.1, 0.12], [-0.05, -0.005], [0.11, -0.12]],
  [[0.2, 0.12], [0.2, -0.02], ...busur(0.295, -0.025, 0.095, 0.1, PI, PI * 2, 12), [0.39, 0.12], [0.39, -0.12]],
];
const PANJANG = GORES.map((g) => g.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - g[i][0], p[1] - g[i][1]), 0));
const TOTAL = PANJANG.reduce((a, b) => a + b, 0);
const [TULIS, ANGKAT, TAHAN] = [3.0, 0.3, 1.7];
export const LAMA_TULIS = TULIS + ANGKAT * 3 + TAHAN;
/** Where the point of the pencil is, how much of every stroke stands on the paper, and whether it touches. */
export function tulisan(t: number): { p: [number, number]; isi: number[]; angkat: number } {
  let w = t % LAMA_TULIS;
  const isi = GORES.map(() => 0);
  for (let i = 0; i < GORES.length; i++) {
    const l = (PANJANG[i] / TOTAL) * TULIS;
    if (w <= l) {
      let d = (w / l) * PANJANG[i];
      isi[i] = w / l;
      const g = GORES[i];
      for (let k = 1; k < g.length; k++) {
        const s = Math.hypot(g[k][0] - g[k - 1][0], g[k][1] - g[k - 1][1]);
        if (d <= s || k === g.length - 1) { const q = Math.min(1, d / s); return { p: [campur(g[k - 1][0], g[k][0], q), campur(g[k - 1][1], g[k][1], q)], isi, angkat: 0 }; }
        d -= s;
      }
    }
    isi[i] = 1;
    w -= l;
    const akhir = GORES[i][GORES[i].length - 1];
    if (i === GORES.length - 1) {
      // steps back and looks at the word, then starts again
      const u = Math.min(1, w / 0.4) * (1 - halus(TAHAN - 0.4, TAHAN, w));
      const awal = GORES[0][0];
      const k = halus(TAHAN * 0.5, TAHAN, w);
      return { p: [campur(akhir[0], awal[0], k), campur(akhir[1], awal[1], k)], isi: w > TAHAN - 0.45 ? isi.map(() => 1 - halus(TAHAN - 0.45, TAHAN - 0.05, w)) : isi, angkat: u * 1.6 };
    }
    if (w <= ANGKAT) { const u = w / ANGKAT; const b = GORES[i + 1][0]; return { p: [campur(akhir[0], b[0], halus(0, 1, u)), campur(akhir[1], b[1], halus(0, 1, u))], isi, angkat: Math.sin(u * PI) * 0.6 }; }
    w -= ANGKAT;
  }
  return { p: [0, 0], isi, angkat: 1 };
}
/** From the paper to the scene. */
export const diKertas = ([x, y]: [number, number], z = 0): V3 => [KERTAS_T[0] + x * Math.cos(YAW_K) + z * Math.sin(YAW_K), KERTAS_T[1] + y, KERTAS_T[2] - x * Math.sin(YAW_K) + z * Math.cos(YAW_K)];
/** Way from the point of the pencil to its end. */
export const ARAH_P: V3 = [0.56, 0.36, 0.75];
export const pensilDi = (t: number): V3 => { const w = tulisan(t); return diKertas(w.p, 0.03 + 0.14 * w.angkat); };

/* kicking */
export const [YAW_B, LAMA_B] = [1.02, 3.3];
const KENA = 0.62;
/** Ball in front of the child (z = the way it looks), its turn, and how far the net is pushed. */
export function bolaDi(t: number): { p: V3; putar: number; jala: number } {
  const w = t % LAMA_B;
  const [z0, z1] = [0.52, 2.62];
  if (w < KENA) return { p: [-0.13, 0.2, z0], putar: 0, jala: 0 };
  const u = w - KENA;
  if (u < 0.5) { const k = u / 0.5; const e = 1 - (1 - k) ** 1.5; return { p: [-0.13 * (1 - k), 0.2 + 0.62 * Math.sin(k * PI * 0.82), campur(z0, z1, e)], putar: e * 9, jala: 0 }; }
  const v = u - 0.5;
  const y0 = 0.2 + 0.62 * Math.sin(PI * 0.82);
  const jala = Math.exp(-v * 5) * Math.sin(Math.min(PI, v * 9)) * 1.2;
  const y = Math.max(0.2, y0 - 4.5 * v * v) + (v > 0.28 ? 0.13 * Math.exp(-(v - 0.28) * 4) * Math.abs(Math.sin((v - 0.28) * 11)) : 0);
  const k = halus(0.5, 1.9, v);
  return { p: [-0.13 * k, y, campur(z1 + 0.14 * Math.max(0, jala) - 0.1 * halus(0.1, 0.4, v), z0, k)], putar: 9 - 9.6 * k, jala: Math.max(0, jala) };
}
const tendang = (t: number): Pose => {
  const w = t % LAMA_B;
  const tarik = halus(0.1, 0.46, w) * (1 - halus(0.46, KENA, w));
  const ayun = halus(0.48, KENA + 0.1, w) * (1 - halus(KENA + 0.32, KENA + 0.8, w));
  const senang = halus(1.2, 1.5, w) * (1 - halus(2.5, 2.9, w));
  const loncat = senang * Math.abs(Math.sin((w - 1.2) * 7)) * 0.12;
  const kaki: V3 = [-0.13, 0.14 + 0.24 * tarik + 0.36 * ayun + loncat, -0.52 * tarik + 0.6 * ayun];
  return {
    yaw: YAW_B, p: [0.03 * (tarik + ayun), 1.075 - 0.03 * tarik + loncat, 0.05 * ayun], condong: 0.12 * tarik - 0.13 * ayun, putar: 0.22 * tarik - 0.22 * ayun,
    kaki: [[0.15, 0.14 + loncat, 0.05], kaki], jinjit: [0, 0.7 * tarik - 0.5 * ayun],
    tangan: [campur3([0.52, 1.25, 0.1 + 0.3 * tarik - 0.25 * ayun], [0.5, 2.45, 0.15], senang), campur3([-0.55, 1.3, 0.1 - 0.3 * tarik + 0.35 * ayun], [-0.5, 2.45, 0.15], senang)],
    siku: cermin([0.8, -0.3, -0.5]), telapak: cermin([0, 0, 1]), jari: senang > 0.5 ? j2('kepal') : j2('buka'), toleh: -0.12, tunduk: 0.12 * (1 - senang), raut: senang > 0.4 ? 'senang' : ayun + tarik > 0.3 ? 'kuat' : 'biasa', mata: kedip(t),
  };
};

/* skipping */
const TT = 0.66;
export const putaranTali = (t: number) => (t / TT) * PI * 2;
const lompat = (t: number): Pose => {
  const a = putaranTali(t);
  const naik = Math.max(0, Math.cos(a)) ** 0.8 * 0.21;
  const jongkok = Math.max(0, -Math.cos(a)) * 0.07;
  const s = 0.03 * Math.sin(a);
  return { p: [0, 1.08 + naik - jongkok, 0], condong: 0.03, kaki: cermin([0.12, 0.14 + naik, 0]), jinjit: [naik * 2.4, naik * 2.4], tangan: cermin([0.72, 1.3 + naik * 0.6, 0.16 + s]), siku: cermin([0.6, -0.6, -0.6]), jari: j2('kepal'), telapak: cermin([0, 1, 0.3]), raut: 'senang', mata: kedip(t) };
};
/* eating: up to the mouth, bite, down, chew */
export const LAMA_A = 3.6;
export const gigit = (t: number) => { const w = t % LAMA_A; return halus(0.15, 0.6, w) * (1 - halus(0.95, 1.4, w)); };
export const AKSI: Record<BendaId, (t: number) => Pose> = {
  pensil: (t) => {
    const p = pensilDi(t);
    const g: V3 = [p[0] + ARAH_P[0] * 0.2, p[1] + ARAH_P[1] * 0.2, p[2] + ARAH_P[2] * 0.2];
    const w = tulisan(t);
    return { ...santai(t), yaw: YAW_T, tangan: [[0.42, 1.03, 0.1], putarBalik(g, YAW_T)], siku: [[0.5, -0.3, -1], [-0.5, -1, 0]], jari: ['buka', 'kepal'], telapak: [[-0.95, 0.05, 0.3], putarBalik([-0.4, 0, -0.9], YAW_T)], toleh: -0.24, tunduk: 0.05, teleng: w.angkat > 1 ? 0.08 : -0.03, raut: w.angkat > 0.9 ? 'senang' : 'biasa' };
  },
  bola: tendang,
  buku: (t) => ({ ...santai(t), yaw: 0.42, condong: 0.04, tangan: cermin([0.33, 1.6 + 0.008 * Math.sin(t * 1.9), 0.52]), siku: cermin([0.8, -0.9, -0.3]), jari: j2('buka'), telapak: cermin([-0.7, 0.2, -0.5]), ujung: ujung2([0.3, 1.85, 0.62], 0.7), tunduk: 0.24, toleh: 0.13 * Math.sin(t * 1.5), raut: 'senang', mata: kedip(t) * 0.92 }),
  lonceng: (t) => ({ ...santai(t), miring: 0.03, tangan: [[0.86 + 0.03 * Math.sin(t * 13), 2.2, 0.3], [-0.42, 1.02, 0.1]], siku: [[1, -0.5, 0], [-0.5, -0.3, -1]], jari: ['kepal', 'buka'], telapak: [[-1, 0, 0.2], [0.95, 0.05, 0.3]], teleng: -0.12 + 0.025 * Math.sin(t * 6.5), toleh: 0.18, raut: 'senang', mata: kedip(t) }),
  bunga: (t) => { const u = Math.sin(t * 2.3); return { ...santai(t), condong: 0.07 + 0.03 * u, tangan: [[0.17, 1.84, 0.62], [-0.42, 1.03, 0.1]], siku: [[1, -0.8, 0], [-0.5, -0.3, -1]], jari: ['kepal', 'buka'], telapak: [[-0.6, 0, -0.8], [0.95, 0.05, 0.3]], tunduk: 0.08 - 0.05 * u, raut: 'biasa', mata: u > -0.55 ? 0.05 : 0.8 }; },
  apel: (t) => {
    const w = t % LAMA_A;
    const k = gigit(t);
    const kunyah = halus(1.3, 1.5, w) * (1 - halus(3.0, 3.3, w));
    return { ...santai(t), tangan: [[0.42, 1.03, 0.1], campur3([-0.3, 1.66, 0.5], [-0.07, 2.15, 0.66], k)], siku: [[0.5, -0.3, -1], [-1, -0.7, 0]], jari: ['buka', 'kepal'], telapak: [[-0.95, 0.05, 0.3], [0, 0.2, 1]], tunduk: 0.08 * k + 0.025 * kunyah * Math.sin(t * 13), raut: k > 0.55 && w < 0.86 ? 'senang' : kunyah > 0.4 ? (Math.sin(t * 13) > 0.2 ? 'kuat' : 'biasa') : 'biasa', mata: kunyah > 0.5 ? 0.62 : kedip(t) };
  },
  tas: (t) => { const a = jalan(t, 4.2); const y = a.p![1] - 1.045; return { ...a, putar: 0.05 * Math.sin(t * 4.2), tangan: cermin([0.21, 1.63 + y, 0.36]), siku: cermin([0.9, -0.8, -0.1]), jari: j2('kepal'), telapak: cermin([-0.3, 0, -1]), raut: 'senang', mata: kedip(t) }; },
  tali: lompat,
};
/** Puzzled in a friendly way: shoulders up, palms up. `z` tells where the thing landed. */
export function bingung(t: number, z: 'wajah' | 'bahu' | 'tangan' | 'kaki'): Pose {
  const k = halus(0, 0.35, t);
  const u = Math.sin(t * 5);
  return { ...santai(t), p: [0, 1.085 + 0.012 * u, 0], tangan: cermin([campur(0.42, 0.76, k), campur(1.02, 1.56 + 0.03 * u, k), campur(0.08, 0.4, k)]), siku: cermin([0.7, -0.7, -0.4]), telapak: cermin([0, 1, 0.35]), teleng: 0.17 * k + 0.03 * u, tunduk: z === 'kaki' ? 0.24 : z === 'wajah' ? -0.14 : 0, toleh: z === 'bahu' ? 0.45 : z === 'tangan' ? 0.4 : 0, raut: 'senang', mata: kedip(t) };
}
