import * as THREE from 'three';
import { batuBara, geser, ikan, kakiPanel, panelSurya, pelepah } from './alam';
import { batang, bola, cincin, gradasi, kotak, lekuk, part, putar, silinder, type V3 } from './model';
import { gelondong, rumpunPadi, tandanSawit } from './satwa';
import type { SdaId } from '../../math/nusantara';

/* Natural resources: one handy piece of each (about 1 unit wide), standing on y = 0. */

type Geo = THREE.BufferGeometry[];
const TAU = Math.PI * 2;
const R90 = Math.PI / 2;

/** Coffee bush with red berries. */
export const kopi = (): Geo => [
  ...batang([0, 0, 0], [0, 0.4, 0], 0.04, '#7a5638'), ...Array.from({ length: 30 }, (_, i) => { const f = i * 2.4; const h = 0.2 + (i / 30) * 0.62; return pelepah([Math.cos(f) * 0.04, h, Math.sin(f) * 0.04], f, 0.46 - (i / 30) * 0.18, 0.16, 0.12, 0.1, '#1f5f31', i % 2 ? '#4f9a45' : '#6cb052'); }),
  ...Array.from({ length: 30 }, (_, i) => { const [f, h] = [i * 2.4 + 0.5, 0.24 + ((i * 0.7247) % 1) * 0.44]; const r = 0.34 - 0.3 * (0.24 + ((i * 0.7247) % 1) * 0.44 - 0.24) + 0.03 * (i % 3); return part(bola(10, 8), i % 5 ? '#c9252b' : '#e8a02f', { p: [Math.cos(f) * r, h, Math.sin(f) * r], s: [0.045, 0.052, 0.045] }); }),
];
export const tumpukKayu = (): Geo => [[-0.3, 0.17, 0], [0.06, 0.17, 0.02], [0.41, 0.17, 0], [-0.12, 0.47, 0], [0.24, 0.47, 0.01], [0.06, 0.77, 0]].flatMap(([x, y, z], i) => geser(gelondong(0.95, 0.17, i % 2 ? '#7d5738' : '#8c6442', '#e3bd8b', '#b98a55'), [x, y, z], 1, R90 + 0.02 * i));
/** Oil drum with a drop on it. */
export const drum = (c = '#2d5f9a'): Geo => [part(silinder(0.32, 0.32, 0.9, 40), c, { p: [0, 0.46, 0] }), ...[0.02, 0.32, 0.61, 0.9].map((y) => part(cincin(0.322, 0.022, 44), gradasi(c, '#ffffff', 0.25), { p: [0, y, 0], r: [R90, 0, 0] })), part(silinder(0.29, 0.29, 0.02, 32), gradasi(c, '#000000', 0.25), { p: [0, 0.905, 0] }), part(silinder(0.05, 0.05, 0.04, 16), '#d9dde1', { p: [0.15, 0.925, 0.05] }), part(bola(18, 14), '#15171a', { p: [0, 0.43, 0.315], s: [0.09, 0.09, 0.02] }), part(new THREE.ConeGeometry(0.078, 0.15, 18), '#15171a', { p: [0, 0.54, 0.315], s: [1, 1, 0.25] })];
/** Pumpjack over a well; the beam is a separate piece so that it can nod. */
export const pompaKaki = (): Geo => [part(kotak(1.5, 0.08, 0.5, 0.02), '#9aa1a8', { p: [0, 0.04, 0] }), ...[-1, 1].flatMap((k) => [...batang([-0.12, 0.08, k * 0.16], [0.05, 0.86, k * 0.05], 0.035, '#d1432b'), ...batang([0.24, 0.08, k * 0.16], [0.05, 0.86, k * 0.05], 0.035, '#d1432b')]), part(kotak(0.36, 0.3, 0.32, 0.04), '#3c4650', { p: [-0.5, 0.23, 0] }), part(silinder(0.07, 0.09, 0.2, 18), '#6d7780', { p: [0.68, 0.18, 0] })];
export const pompaLengan = (): Geo => [part(kotak(1.25, 0.1, 0.1, 0.02), '#e0a02c', { p: [0.02, 0, 0] }), part(kotak(0.14, 0.36, 0.13, 0.05), '#e0a02c', { p: [0.66, -0.05, 0] }), part(kotak(0.22, 0.2, 0.2, 0.03), '#3c4650', { p: [-0.55, -0.02, 0] }), ...batang([0.7, -0.15, 0], [0.7, -0.68, 0], 0.012, '#4a4f55')];
/** Green 3 kg gas bottle. */
export const tabungGas = (): Geo => [part(putar([[0.02, 0.04], [0.25, 0.05], [0.33, 0.15], [0.35, 0.3], [0.33, 0.47], [0.24, 0.58], [0.06, 0.63]], 44), (v) => gradasi('#4f9f3f', '#8fd26a', v.y * 1.2)), part(cincin(0.345, 0.012, 40), '#3f8434', { p: [0, 0.31, 0], r: [R90, 0, 0] }), part(silinder(0.24, 0.26, 0.07, 32), '#3f8434', { p: [0, 0.035, 0] }), ...[0, 1, 2].flatMap((i) => batang([Math.cos((i * TAU) / 3) * 0.17, 0.56, Math.sin((i * TAU) / 3) * 0.17], [Math.cos((i * TAU) / 3) * 0.17, 0.78, Math.sin((i * TAU) / 3) * 0.17], 0.02, '#4f9f3f')), part(cincin(0.17, 0.028, 32), '#5fb04a', { p: [0, 0.79, 0], r: [R90, 0, 0] }), part(silinder(0.05, 0.06, 0.13, 18), '#d8b45a', { p: [0, 0.68, 0] })];
const bata = (p: V3, c1: string, c2: string, ry = 0): Geo => { const g = new THREE.BoxGeometry(0.5, 0.16, 0.24); const q = g.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) q.setXYZ(i, q.getX(i) * 0.84, q.getY(i), q.getZ(i) * 0.72); g.computeVertexNormals(); return [part(g.toNonIndexed(), (v) => gradasi(c1, c2, v.y * 3 + 0.5), { p, r: [0, ry, 0], flat: true })]; };
export const batangan = (c1: string, c2: string): Geo => [...bata([-0.28, 0.08, 0], c1, c2), ...bata([0.28, 0.08, 0.02], c1, c2, 0.05), ...bata([0, 0.08, 0.3], c1, c2, -0.06), ...bata([0.02, 0.24, 0.1], c1, c2, 0.12)];
export const bijih = (a: string, b: string): Geo => ([[0, 0.17, 0, 0.3], [0.35, 0.12, 0.1, 0.2], [-0.32, 0.13, 0.08, 0.22], [0.08, 0.1, 0.32, 0.18], [0.02, 0.4, 0.02, 0.18]] as const).map(([x, y, z, r], i) => { const g = new THREE.IcosahedronGeometry(1, 1); const q = g.attributes.position; for (let j = 0; j < q.count; j++) { const k = 0.82 + 0.26 * Math.abs(Math.sin(q.getX(j) * 5.1 + i) * Math.cos(q.getZ(j) * 4.3 + q.getY(j) * 3)); q.setXYZ(j, q.getX(j) * k, q.getY(j) * k, q.getZ(j) * k); } return part(g, (v) => gradasi(a, b, v.y * 0.5 + 0.5), { p: [x, y, z], s: r, flat: true }); });
/** Water jug (the water inside) and a tumbler. */
export const kendi = (): Geo => [part(putar([[0.02, 0.02], [0.28, 0.02], [0.33, 0.2], [0.3, 0.5], [0.2, 0.68], [0.24, 0.8]], 40), (v) => (v.y > 0.55 ? '#dff1fb' : gradasi('#2f86cf', '#7cc4f0', v.y * 1.6))), part(silinder(0.262, 0.262, 0.01, 32), '#a9dbf7', { p: [0, 0.55, 0] }), ...lekuk([[0.21, 0.7, 0], [0.5, 0.66, 0], [0.48, 0.32, 0], [0.32, 0.24, 0]], 0.03, '#cfe8f6', 20)];
export const tetes = (): Geo => { const g = putar([[0, 0.02], [0.16, 0.05], [0.27, 0.17], [0.29, 0.3], [0.22, 0.46], [0.11, 0.63], [0.03, 0.8], [0, 0.85]], 40); return [part(g, (v) => gradasi('#2b7fd0', '#9ad6f7', v.y * 1.1 + 0.05)), part(bola(12, 8), '#ffffff', { p: [-0.13, 0.42, 0.18], s: [0.035, 0.08, 0.03], r: [0, 0, -0.3] })]; };
export const suryaKecil = (): Geo => [part(bola(32, 22), (v) => gradasi('#f5a51d', '#ffdf5c', v.y * 0.5 + 0.55), { p: [0, 0.48, 0], s: 0.26 }), ...Array.from({ length: 12 }, (_, i) => { const f = (i * TAU) / 12; return part(new THREE.ConeGeometry(0.055, i % 2 ? 0.14 : 0.2, 12), '#f7b52c', { p: [Math.cos(f) * 0.4, 0.48 + Math.sin(f) * 0.4, 0], r: [0, 0, f - R90] }); })];
export const gundukTanah = (): Geo => [part(bola(36, 20), (v) => gradasi('#4f3322', '#8a5d3b', v.y * 0.7 + 0.35 + 0.18 * Math.sin(v.x * 23) * Math.sin(v.z * 19 + v.y * 9)), { p: [0, 0.02, 0], s: [0.46, 0.36, 0.42] }), ...Array.from({ length: 16 }, (_, i) => part(bola(8, 6), i % 3 ? '#5d3d28' : '#a07a55', { p: [Math.cos(i * 2.4) * (0.38 + (i % 4) * 0.045), 0.03, Math.sin(i * 2.4) * (0.35 + (i % 4) * 0.04)], s: 0.03 + (i % 3) * 0.012 })), ...batang([0, 0.34, 0], [0, 0.56, 0], 0.014, '#7fae45'), pelepah([0, 0.54, 0], 0.3, 0.22, 0.12, 0.05, 0.09, '#4c9440', '#a5d46f'), pelepah([0, 0.54, 0], 3.4, 0.22, 0.12, 0.05, 0.09, '#4c9440', '#a5d46f')];
/** Pinwheel: moving air made visible. */
export const kincirKertas = (): Geo => [...batang([0, 0, 0], [0, 0.62, 0], 0.02, '#b98a55'), part(bola(14, 10), '#f3c233', { p: [0, 0.62, 0.09], s: 0.045 }), ...[0, 1, 2, 3].map((i) => { const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.34, 0.04), new THREE.Vector2(0.26, 0.24)]); const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }); g.deleteAttribute('uv'); return part(g, ['#3f8fe0', '#7cc4f0', '#2f9468', '#8ed1a6'][i], { p: [0, 0.62, 0.05], r: [0, -0.25, (i * TAU) / 4] }); })];
export const ikanSegar = (): Geo => geser(ikan('#3f78b0', '#b9d6ea'), [0, 0.3, 0], 1.15);
export const suryaPanel = (): Geo => [...kakiPanel(), ...panelSurya(1.3, 0.85).map((g) => g.applyMatrix4(new THREE.Matrix4().makeRotationX(0.6).setPosition(0, 0.46, 0)))];
export const KEPING: Record<SdaId, { b: () => Geo; s: number; logam?: boolean }> = {
  padi: { b: () => rumpunPadi('rojolele', 0.62), s: 0.95 }, kopi: { b: kopi, s: 1 }, sawit: { b: tandanSawit, s: 0.9 }, ikan: { b: ikanSegar, s: 0.95 }, kayu: { b: tumpukKayu, s: 0.9 },
  batubara: { b: batuBara, s: 1.1 }, minyak: { b: () => drum(), s: 0.95 }, gas: { b: tabungGas, s: 1 }, emas: { b: () => batangan('#c98a14', '#ffd75e'), s: 0.95, logam: true }, timah: { b: () => batangan('#7d868f', '#e3e8ec'), s: 0.95, logam: true }, nikel: { b: () => bijih('#5f7d63', '#b9d0ad'), s: 1.1 },
  air: { b: tetes, s: 1 }, matahari: { b: suryaKecil, s: 1 }, tanah: { b: gundukTanah, s: 1 }, udara: { b: kincirKertas, s: 1.05 },
};
