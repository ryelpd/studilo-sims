import React, { useMemo } from 'react';
import * as THREE from 'three';
import { WARNA, type Pt, type WarnaId } from '../../math/bentuk';
import { HALUS, gradasi, papan } from './model';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* Painted wooden pieces for every flat shape of the maths. They lie in the x-y plane, top at +z. */

export const TEBAL = 0.17;
const simpan = new Map<string, THREE.BufferGeometry>();
/** Pulls the outline in by the size of the bevel, so that the finished piece has exactly the size of the maths. */
function dalam(p: Pt[], d: number): Pt[] {
  const s = Math.sign(p.reduce((a, q, i) => { const w = p[(i + 1) % p.length]; return a + q[0] * w[1] - w[0] * q[1]; }, 0));
  return p.map((q, i) => {
    const [a, b] = [p[(i + p.length - 1) % p.length], p[(i + 1) % p.length]];
    const n = (u: Pt, v: Pt): Pt => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(-s * (v[1] - u[1])) / l, (s * (v[0] - u[0])) / l]; };
    const [m, k] = [n(a, q), n(q, b)];
    const t = Math.max(0.15, 1 + m[0] * k[0] + m[1] * k[1]);
    return [q[0] + ((m[0] + k[0]) * d) / t, q[1] + ((m[1] + k[1]) * d) / t];
  });
}
/** Light wooden board with a layer of paint on top. */
export function geoKeping(p: Pt[], warna: WarnaId): THREE.BufferGeometry {
  const n = `${warna}${p.length > 8 ? `o${p.length}` : ''}${p.slice(0, 5).map((q) => q.map((v) => v.toFixed(2)).join()).join(';')}`;
  let g = simpan.get(n);
  if (!g) {
    const hex = WARNA[warna].hex;
    const [lo, hi] = [Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))];
    g = mergeGeometries([
      papan(dalam(p, 0.03), TEBAL * 0.62, 0.03, '#e6c08a', { p: [0, 0, TEBAL * 0.31] }, true),
      papan(dalam(p, 0.036), TEBAL * 0.5, 0.036, (v) => gradasi(hex, '#ffffff', 0.13 * ((v.y - lo) / (hi - lo || 1))), { p: [0, 0, TEBAL * 0.75] }, true),
    ])!;
    g.computeBoundingSphere();
    simpan.set(n, g);
  }
  return g;
}
export const KepingB: React.FC<{ p: Pt[]; warna: WarnaId; bayang?: boolean }> = ({ p, warna, bayang = true }) => <mesh geometry={geoKeping(p, warna)} material={HALUS} castShadow={bayang} receiveShadow />;
/** Flat paper cut-out: the shadow of a pattern, or a mark on the table. */
export const Datar: React.FC<{ p: Pt[]; warna: string; o?: number; z?: number }> = ({ p, warna, o = 1, z = 0 }) => {
  const g = useMemo(() => new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)))), [p]);
  return <mesh geometry={g} position={[0, 0, z]} receiveShadow><meshStandardMaterial color={warna} roughness={0.95} transparent={o < 1} opacity={o} envMapIntensity={0.5} polygonOffset polygonOffsetFactor={-1} /></mesh>;
};
