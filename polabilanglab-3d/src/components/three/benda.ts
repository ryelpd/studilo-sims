import * as THREE from 'three';
import { bola, cincin, gradasi, kotak, part, pipa, putar, silinder, type Geo } from './model';
import { bintang } from './efek';
import type { BendaId } from '../../math/pola';

/* The six things that patterns are made of, standing on y = 0, not larger than 1 in any direction.
   `kasar` = fewer triangles, for a hundred of them in one cabinet. */

const kelereng = (k: boolean): Geo => [
  // glass with a twisted ribbon of colour inside
  part(new THREE.SphereGeometry(0.46, k ? 24 : 72, k ? 16 : 48), (v) => {
    const p = Math.sin((Math.atan2(v.z, v.x) + v.y * 2.6) * 2);
    const kaca = gradasi('#1c67c4', '#5db3ee', v.y + 0.55);
    const t = THREE.MathUtils.smoothstep(p, 0.25, 0.6);
    return '#' + new THREE.Color(kaca).lerp(new THREE.Color(p > 0.85 ? '#ffffff' : '#fff3da'), t).getHexString();
  }, { p: [0, 0.46, 0], r: [0.35, 0.5, 0.3] }),
];
const bintangnya = (k: boolean): Geo => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(bintang(5, 0.43, 0.215).map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.09, bevelSegments: k ? 1 : 4 });
  g.translate(0, 0, -0.05);
  return [part(g, (v) => gradasi('#ffb21f', '#ffe36b', v.y + 0.6), { p: [0, 0.39, 0] })];
};
const kubus = (k: boolean): Geo => [
  part(k ? new THREE.BoxGeometry(0.76, 0.76, 0.76) : kotak(0.78, 0.78, 0.78, 0.07), (v) => gradasi('#d79a55', '#efc48a', 0.5 + 0.5 * Math.sin(v.y * 19 + Math.sin(v.x * 6) * 1.1)), { p: [0, 0.39, 0], r: [0, -0.42, 0] }),
];
const bunga = (k: boolean): Geo => [
  ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.52; return part(bola(k ? 7 : 14, k ? 5 : 10), (v) => gradasi('#ef6fa3', '#ffb3cf', v.x * 0.6 + 0.45), { p: [Math.cos(a) * 0.265, 0.45 + Math.sin(a) * 0.265, 0], r: [0, 0, a], s: [0.19, 0.145, 0.075] }); }),
  part(bola(k ? 8 : 16, k ? 6 : 12), '#ffce3d', { p: [0, 0.45, 0.05], s: [0.15, 0.15, 0.1] }),
];
const apel = (k: boolean): Geo => [
  part(putar([[0, 0.05], [0.14, 0.0], [0.3, 0.09], [0.43, 0.38], [0.4, 0.62], [0.26, 0.76], [0.1, 0.74], [0, 0.66]], k ? 12 : 28), (v) => gradasi('#c62a28', '#ee5a44', v.y * 0.9 + v.x * 0.35 + 0.05)),
  ...(k ? [part(silinder(0.022, 0.03, 0.22, 6), '#6d4524', { p: [0.02, 0.79, 0], r: [0, 0, -0.2] })] : pipa([[0, 0.66, 0], [0.015, 0.8, 0], [0.06, 0.92, 0]], (t) => 0.024 + t * 0.008, () => '#6d4524', 6, 6)),
  part(bola(k ? 7 : 14, k ? 5 : 8), '#4fa544', { p: [0.17, 0.86, 0.02], r: [0.3, 0, 0.45], s: [0.14, 0.03, 0.07] }),
];
const kancing = (k: boolean): Geo => {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.4, 0, Math.PI * 2, false);
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const h = new THREE.Path(); h.absarc(x * 0.105, y * 0.105, 0.052, 0, Math.PI * 2, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: k ? 1 : 3, curveSegments: k ? 9 : 22 });
  g.translate(0, 0, -0.045);
  return [part(g, '#8456c4', { p: [0, 0.43, 0] }), part(cincin(0.33, 0.05, k ? 18 : 44), '#a37bdc', { p: [0, 0.43, 0.07] })];
};
export const MODEL: Record<BendaId, (kasar: boolean) => Geo> = { kelereng, bintang: bintangnya, kubus, bunga, apel, kancing };
