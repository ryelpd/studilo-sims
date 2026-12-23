import type { Pose } from './orang';
import type { V3 } from './model';
import { campur, campur3, kedip, melambai, santai } from './tokoh';

/* What people do. All in their own size (1.09 = hips), looking to +z; left hand first (+x). */

export { melambai, santai };
export type Laku = (t: number, f?: number) => Pose;
const { sin, cos, max, min, PI } = Math;
const halus = (a: number, b: number, x: number) => { const u = max(0, min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const SAMPING: [V3, V3] = [[1, -0.6, -0.1], [-1, -0.6, -0.1]];
const KEPAL: Pose['jari'] = ['kepal', 'kepal'];
const DATAR: Pose['telapak'] = [[-0.3, 0, 1], [0.3, 0, 1]];
/** The mouth of somebody who talks; `laju` lets speakers take turns. */
const ngomong = (t: number): Pose['raut'] => (sin(t * 9) + sin(t * 13) > -0.3 ? 'senang' : 'biasa');

/* ------------------------------------------------- calm */
export const bicara: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[0.46, 1.42 + 0.1 * sin(t * 2.3 + f), 0.4], [-0.44, 1.36 + 0.1 * sin(t * 2.3 + f + 1.7), 0.42]], siku: SAMPING, telapak: [[-0.4, 0.9, 0.3], [0.4, 0.9, 0.3]], tunduk: 0.05 + 0.05 * sin(t * 2.3 + f), raut: ngomong(t + f) });
export const dengar: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[0.12, 1.12, 0.34], [-0.12, 1.12, 0.36]], siku: SAMPING, tunduk: 0.08 + 0.09 * max(0, sin(t * 2.1 + f)), raut: 'senang' });
export const usul: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[0.42, 1.04, 0.1], [-0.4, 2.36 + 0.03 * sin(t * 3 + f), 0.12]], siku: [[0.5, -0.3, -1], [-1, 0, 0.2]], telapak: [[-0.95, 0.05, 0.3], [0, 0, 1]], raut: ngomong(t + f), tunduk: -0.05 });
export const tepuk: Laku = (t, f = 0) => { const d = 0.05 + 0.13 * Math.abs(sin(t * 6 + f)); return { ...santai(t, f), tangan: [[d, 1.5, 0.46], [-d, 1.5, 0.46]], siku: SAMPING, telapak: [[-1, 0, 0], [1, 0, 0]], raut: 'senang' }; };
export const baca: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[0.25, 1.36, 0.52], [-0.25, 1.36, 0.52]], siku: SAMPING, telapak: [[-0.6, 0.5, 0.5], [0.6, 0.5, 0.5]], tunduk: 0.24, toleh: 0.1 * sin(t * 0.9 + f) });
export const jelaskan: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[0.42, 1.4 + 0.08 * sin(t * 2.1), 0.38], [-0.86, 1.78 + 0.06 * sin(t * 1.4), 0.0]], siku: [[1, -0.6, -0.1], [-0.6, -1, -0.2]], jari: ['buka', 'tunjuk'], telapak: [[-0.4, 0.9, 0.3], [0, 0, 1]], ujung: [[0, 0, 0, 0], [-1.6, 2.0, -0.3, 0.8]], toleh: 0.12 * sin(t * 0.8), raut: ngomong(t + f) });
export const bawa: Laku = (t, f = 0) => ({ ...santai(t, f), condong: -0.03, tangan: [[0.36, 1.2, 0.5], [-0.36, 1.2, 0.5]], siku: SAMPING, telapak: [[-1, 0.2, 0], [1, 0.2, 0]], raut: 'senang' });
export const beri: Laku = (t, f = 0) => { const k = 0.5 + 0.5 * sin(t * 1.5 + f); return { ...santai(t, f), condong: 0.08, tangan: [[0.2, 1.34, 0.5 + 0.1 * k], [-0.2, 1.34, 0.5 + 0.1 * k]], siku: SAMPING, telapak: [[-0.5, 0.8, 0.2], [0.5, 0.8, 0.2]], raut: 'senang' }; };
export const salam: Laku = (t, f = 0) => ({ ...santai(t, f), condong: 0.14 + 0.05 * sin(t * 1.6 + f), tangan: [[0.045, 1.5, 0.42], [-0.045, 1.5, 0.42]], siku: SAMPING, telapak: [[-1, 0, 0], [1, 0, 0]], ujung: [[0.045, 2.4, 0.5, 0.9], [-0.045, 2.4, 0.5, 0.9]], tunduk: 0.12, raut: 'senang' });
/** Bows over the hand of an elder. */
export const cium: Laku = (t, f = 0) => ({ ...santai(t, f), condong: 0.42 + 0.04 * sin(t * 1.5 + f), p: [0, 1.06, -0.08], tangan: [[0.08, 1.4, 0.72], [-0.08, 1.4, 0.72]], siku: SAMPING, tunduk: 0.34, raut: 'senang', mata: 0.4 });
export const ulur: Laku = (t, f = 0) => ({ ...santai(t, f), condong: 0.1, tangan: [[0.42, 1.04, 0.1], [-0.12, 1.2, 0.66]], siku: [[0.5, -0.3, -1], [-1, -0.6, -0.1]], tunduk: 0.2, raut: 'senang' });
export const hormatTunduk: Laku = (t, f = 0) => ({ ...melambai(t, f), condong: 0.06 });
export const tahan: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[0.42, 1.04, 0.1], [-0.4, 1.7 + 0.02 * sin(t * 2), 0.6]], siku: [[0.5, -0.3, -1], [-1, -0.6, 0]], telapak: [[-0.95, 0.05, 0.3], [0, 0.1, 1]], ujung: [[0, 0, 0, 0], [-0.4, 3, 0.6, 0.9]] });

/* ------------------------------------------------- sitting; `y` = height of the hips */
export const duduk = (y: number, o: Partial<Pose> = {}): Laku => (t, f = 0) => ({ p: [0, y + 0.005 * sin(t * 1.9 + f), 0], duduk: true, condong: 0.05, kaki: [[0.15, 0.14, 0.44], [-0.15, 0.14, 0.44]], tangan: [[0.24, y + 0.2, 0.44], [-0.24, y + 0.2, 0.44]], siku: SAMPING, mata: kedip(t + f), raut: 'senang', tunduk: 0.05 + 0.06 * max(0, sin(t * 1.7 + f)), ...o });
/** On the floor with crossed legs. */
export const bersila = (o: Partial<Pose> = {}): Laku => (t, f = 0) => ({ p: [0, 0.24 + 0.004 * sin(t * 1.9 + f), 0], duduk: true, condong: 0.06, kaki: [[-0.2, 0.12, 0.36], [0.2, 0.12, 0.46]], tangan: [[0.4, 0.42, 0.4], [-0.4, 0.42, 0.4]], siku: SAMPING, mata: kedip(t + f), raut: 'senang', tunduk: 0.05 + 0.06 * max(0, sin(t * 1.7 + f)), ...o });
export const menulis = (y: number, meja: number): Laku => (t, f = 0) => ({ ...duduk(y)(t, f), condong: 0.2, tangan: [[0.24, meja + 0.09, 0.62], [-0.16 + 0.07 * sin(t * 5 + f), meja + 0.13, 0.62 + 0.02 * sin(t * 11)]], jari: ['buka', 'kepal'], telapak: [[0, -1, 0.1], [0.3, -0.6, 0.5]], tunduk: 0.3 - 0.24 * halus(0.75, 0.95, sin(t * 0.7 + f)), raut: 'biasa' });

/* ------------------------------------------------- work */
/** Both hands on a stick whose end wipes over the floor at `x`, `z`. */
const tongkat = (x: number, z: number, atas: V3): [V3, V3] => [campur3(atas, [x, 0, z], 0.1), campur3(atas, [x, 0, z], 0.44)];
export const menyapu: Laku = (t, f = 0) => { const a = sin(t * 2.7 + f); return { ...santai(t, f), condong: 0.16, putar: 0.14 * a, tangan: tongkat(0.34 * a - 0.1, 0.92 - 0.12 * a * a, [0.1 + 0.06 * a, 1.84, 0.34]), siku: SAMPING, jari: KEPAL, telapak: DATAR, tunduk: 0.24, raut: 'senang' }; };
export const mengepel: Laku = (t, f = 0) => { const a = sin(t * 2.2 + f); return { ...santai(t, f), p: [0, 1.07, 0.03 * a], condong: 0.2 + 0.06 * a, kaki: [[0.17, 0.14, 0.16], [-0.17, 0.14, -0.18]], tangan: tongkat(0.06 * cos(t * 1.1), 1.0 + 0.24 * a, [0.08, 1.86, 0.3 + 0.08 * a]), siku: SAMPING, jari: KEPAL, telapak: DATAR, tunduk: 0.26, raut: 'senang' }; };
export const mengelap = (y: number): Laku => (t, f = 0) => ({ ...santai(t, f), condong: 0.26, putar: 0.1 * sin(t * 3 + f), tangan: [[0.34, y + 0.1, 0.5], [-0.1 + 0.2 * sin(t * 3 + f), y + 0.08, 0.72 + 0.08 * cos(t * 3 + f)]], siku: SAMPING, telapak: [[0, -1, 0.1], [0, -1, 0.1]], tunduk: 0.22, raut: 'senang' });
export const mengaduk = (y: number): Laku => (t, f = 0) => ({ ...santai(t, f), condong: 0.1, tangan: [[0.3, y + 0.16, 0.56], [-0.12 + 0.07 * cos(t * 3.4), y + 0.4, 0.62 + 0.07 * sin(t * 3.4)]], siku: SAMPING, jari: ['buka', 'kepal'], tunduk: 0.18, raut: 'senang' });
export const menyiram: Laku = (t, f = 0) => ({ ...santai(t, f), condong: 0.1, tangan: [[0.2, 1.2 + 0.03 * sin(t * 1.6), 0.5], [-0.12, 1.34 + 0.03 * sin(t * 1.6), 0.44]], siku: SAMPING, jari: KEPAL, tunduk: 0.22, raut: 'senang' });
/** Bends, drops something into a box or a bin, straightens up; `u` 0…1 of the round. */
export const LAMA_BUANG = 3.2;
export const putaran = (t: number, l = LAMA_BUANG) => (((t % l) + l) % l) / l;
export const membuang = (y: number): Laku => (t, f = 0) => { const u = putaran(t + f); const k = halus(0.16, 0.42, u) * (1 - halus(0.66, 0.92, u)); return { ...santai(t, f), condong: 0.04 + 0.22 * k, tangan: [[0.42, 1.04, 0.1], [-0.16, campur(1.24, y + 0.3, k), campur(0.44, 0.78, k)]], siku: [[0.5, -0.3, -1], [-1, -0.5, -0.1]], jari: ['buka', u > 0.44 && u < 0.94 ? 'buka' : 'kepal'], tunduk: 0.1 + 0.16 * k, raut: 'senang' }; };
export const memungut: Laku = (t, f = 0) => { const k = 0.5 + 0.5 * sin(t * 1.6 + f); return { ...santai(t, f), p: [0, 1.06 - 0.36 * k, -0.12 * k], condong: 0.1 + 0.62 * k, tangan: [[0.36, 1.04 - 0.3 * k, 0.3], [-0.16, campur(1.02, 0.26, k), campur(0.3, 0.72, k)]], siku: SAMPING, tunduk: 0.2, raut: 'senang' }; };
export const meraih: Laku = (t, f = 0) => { const k = 0.5 + 0.5 * sin(t * 1.3 + f); return { ...santai(t, f), tangan: [[0.24, 1.26, 0.42], [-0.26, campur(1.4, 2.1, k), 0.52]], siku: SAMPING, jari: ['kepal', 'kepal'], tunduk: 0.05 - 0.2 * k, raut: 'senang' }; };

/* ------------------------------------------------- moving on the spot, or along a path (see `lintas`) */
export const lari = (t: number, w = 9): Pose => {
  const a = t * w;
  const kaki = [0, 1].map((i): V3 => { const q = a + i * PI; return [(i ? -1 : 1) * 0.12, 0.14 + max(0, cos(q)) * 0.34, sin(q) * 0.42 - 0.04]; }) as [V3, V3];
  return { p: [0, 1.04 + 0.05 * Math.abs(cos(a)), 0], condong: 0.2, putar: 0.14 * sin(a), kaki, jinjit: [0, 1].map((i) => max(0, -sin(a + i * PI)) * 0.8) as [number, number], tangan: [0, 1].map((i): V3 => [(i ? -1 : 1) * 0.36, 1.36, 0.18 - sin(a + i * PI) * 0.34]) as [V3, V3], siku: [[0.5, -0.4, -1], [-0.5, -0.4, -1]], jari: KEPAL, mata: kedip(t) };
};
export const berlari: Laku = (t, f = 0) => ({ ...lari(t + f), raut: 'senang' });

/* ------------------------------------------------- when things go wrong */
export const murung: Laku = (t, f = 0) => ({ p: [0, 1.06, 0], condong: 0.1 + 0.01 * sin(t * 1.2 + f), kaki: [[0.12, 0.14, 0], [-0.12, 0.14, 0]], tangan: [[0.36, 1.06, 0.2], [-0.36, 1.06, 0.2]], siku: [[0.5, -0.3, -1], [-0.5, -0.3, -1]], tunduk: 0.32, teleng: 0.06 * sin(t * 0.7 + f), raut: 'sedih', mata: kedip(t + f) * 0.72 });
export const bersedekap: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[-0.12, 1.5, 0.35], [0.12, 1.42, 0.38]], siku: [[1, -0.35, 0.1], [-1, -0.35, 0.1]], jari: KEPAL, toleh: 0.5, tunduk: -0.03, raut: 'marah', mata: kedip(t + f) * 0.8 });
export const mainHp: Laku = (t, f = 0) => ({ ...santai(t, f), condong: 0.06, tangan: [[0.13, 1.46, 0.42], [-0.13, 1.46 + 0.012 * sin(t * 7), 0.42]], siku: SAMPING, jari: KEPAL, tunduk: 0.34, raut: 'biasa', mata: kedip(t + f) * 0.7 });
export const marah: Laku = (t, f = 0) => { const a = sin(t * 5.4 + f); return { ...santai(t, f), condong: 0.12 + 0.03 * a, tangan: [[0.44, 1.16, 0.06], [-0.2, 1.62 + 0.07 * a, 0.68]], siku: [[1, -0.2, -0.6], [-1, -0.5, -0.1]], jari: ['kepal', 'tunjuk'], ujung: [[0, 0, 0, 0], [-0.2, 1.75, 3, 0.9]], telapak: [[0, 0.5, 0.8], [0.3, -0.9, 0]], raut: 'marah', mata: 1 }; };
export const keluh: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[0.62, 1.36 + 0.03 * sin(t * 2.4 + f), 0.26], [-0.62, 1.36 + 0.03 * sin(t * 2.4 + f), 0.26]], siku: [[0.7, -1, -0.2], [-0.7, -1, -0.2]], telapak: [[0, 1, 0.2], [0, 1, 0.2]], teleng: 0.1, raut: 'sedih' });
export const garuk: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[0.42, 1.04, 0.1], [-0.4, 2.36 + 0.03 * sin(t * 12), 0.16]], siku: [[0.5, -0.3, -1], [-1, -0.2, 0]], teleng: -0.12, tunduk: 0.12, raut: 'sedih' });
export const lelah: Laku = (t, f = 0) => ({ ...santai(t, f), p: [0, 1.0 + 0.02 * sin(t * 3 + f), -0.06], condong: 0.42 + 0.04 * sin(t * 3 + f), kaki: [[0.2, 0.14, 0.1], [-0.2, 0.14, -0.06]], tangan: [[0.24, 0.8, 0.5], [-0.24, 0.8, 0.5]], siku: SAMPING, telapak: [[-0.5, 0, 0.6], [0.5, 0, 0.6]], tunduk: 0.1, raut: 'sedih', mata: 0.6 });
/** Pulls something in front of the body to and fro; two of them half a round apart. */
export const menarik: Laku = (t, f = 0) => { const a = sin(t * 4 + f); return { p: [0, 1.0, -0.12 - 0.07 * a], condong: -0.12 - 0.06 * a, kaki: [[0.2, 0.14, 0.24], [-0.2, 0.14, -0.2]], tangan: [[0.17, 1.32, 0.6 - 0.1 * a], [-0.17, 1.32, 0.6 - 0.1 * a]], siku: SAMPING, jari: KEPAL, raut: 'marah', mata: 1 }; };
export const mendorong: Laku = (t, f = 0) => { const a = max(0, sin(t * 3.4 + f)); return { p: [0, 1.03, 0.05 * a], condong: 0.18 + 0.08 * a, kaki: [[0.17, 0.14, 0.26], [-0.17, 0.14, -0.26]], jinjit: [0, 0.4], tangan: [[0.26, 1.5, 0.48 + 0.12 * a], [-0.26, 1.5, 0.48 + 0.12 * a]], siku: SAMPING, telapak: [[0, 0, 1], [0, 0, 1]], ujung: [[0.26, 3, 0.6, 0.85], [-0.26, 3, 0.6, 0.85]], raut: 'marah' }; };
export const tutupTelinga: Laku = (t, f = 0) => ({ ...santai(t, f), tangan: [[0.42, 1.98, 0.08], [-0.42, 1.98, 0.08]], siku: [[1, -0.3, 0.2], [-1, -0.3, 0.2]], telapak: [[-1, 0, 0], [1, 0, 0]], ujung: [[0.42, 3, 0.05, 0.9], [-0.42, 3, 0.05, 0.9]], tunduk: 0.16, raut: 'sedih', mata: 0.1 });
export const kaget: Laku = (t, f = 0) => ({ ...santai(t, f), p: [0, 1.07, -0.08], condong: -0.12, tangan: [[0.56, 1.72 + 0.03 * sin(t * 9), 0.34], [-0.56, 1.72 + 0.03 * sin(t * 9 + 1), 0.34]], siku: SAMPING, telapak: [[0, 0, 1], [0, 0, 1]], ujung: [[0.6, 3, 0.4, 0.8], [-0.6, 3, 0.4, 0.8]], raut: 'kuat' });
