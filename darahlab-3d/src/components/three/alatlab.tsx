import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { batang, part, silinder, type Geo } from './model';

/* Things every module needs: many small round things in one draw call, blood cells, lens and stand. */

export const [MERAH, BIRU] = ['#EF4444', '#3B82F6'];
export const [O2, CO2, GIZI] = ['#ff5a4d', '#3f6fd8', '#f2b52e'];
const bisu = () => null;
/** Many small things in one draw call; `di` places number i (scale 0 hides it). */
export const Butir: React.FC<{ n: number; g?: THREE.BufferGeometry; m: THREE.Material; warna?: boolean; bayang?: boolean; di: (i: number, o: THREE.Object3D, c: THREE.Color) => void }> = ({ n, g, m, warna, bayang, di }) => {
  const r = useRef<THREE.InstancedMesh>(null);
  const o = useMemo(() => new THREE.Object3D(), []);
  const c = useMemo(() => new THREE.Color(), []);
  const bulat = useMemo(() => g ?? new THREE.SphereGeometry(1, 12, 9), [g]);
  useFrame(() => {
    const q = r.current!;
    for (let i = 0; i < n; i++) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(0);
      di(i, o, c);
      o.updateMatrix();
      q.setMatrixAt(i, o.matrix);
      if (warna) q.setColorAt(i, c);
    }
    q.instanceMatrix.needsUpdate = true;
    if (q.instanceColor) q.instanceColor.needsUpdate = true;
  });
  return <instancedMesh ref={r} args={[bulat, m, n]} frustumCulled={false} raycast={bisu} castShadow={bayang} />;
};
export const SEL = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.42, clearcoat: 0.35, envMapIntensity: 0.8 });
let selG: THREE.BufferGeometry | null = null;
/** Red blood cell: a disc that is thin in the middle; its face looks to +z. */
export const selDarah = () => (selG ??= new THREE.LatheGeometry([[0, 0.12], [0.35, 0.16], [0.75, 0.34], [0.98, 0.16], [0.98, -0.16], [0.75, -0.34], [0.35, -0.16], [0, -0.12]].map(([x, y]) => new THREE.Vector2(x, y)), 20).rotateX(Math.PI / 2));
export const acak = (i: number) => { const v = Math.sin(i * 91.7 + 2) * 43758.5453; return v - Math.floor(v); };
/** Round frame of the magnifier. */
export const lensa = (R: number): Geo => [part(new THREE.TorusGeometry(R, 0.085, 16, 72), '#26477d'), part(new THREE.TorusGeometry(R - 0.1, 0.03, 10, 72), '#e9eef5')];
export const kakiStasiun = (w: number, h: number): Geo => [part(silinder(w * 0.42, w * 0.46, 0.2, 56), '#a8743f', { p: [0, 0.1, 0] }), part(silinder(w * 0.4, w * 0.4, 0.05, 56), '#c4925a', { p: [0, 0.21, 0] }), ...batang([0, 0.2, -0.35], [0, h, -0.35], 0.11, '#8a5a2c')];
/** A shape with morph targets whose strengths come from `kuat`. */
export const Lentuk: React.FC<{ g: THREE.BufferGeometry; m: THREE.Material; kuat: () => number[]; bayang?: boolean }> = ({ g, m, kuat, bayang = true }) => {
  const r = useRef<THREE.Mesh>(null);
  useLayoutEffect(() => { r.current!.updateMorphTargets(); r.current!.morphTargetInfluences = kuat().slice(); }, [g]); // eslint-disable-line
  useFrame(() => { const i = r.current!.morphTargetInfluences; if (i) kuat().forEach((k, n) => (i[n] = k)); });
  return <mesh ref={r} geometry={g} material={m} castShadow={bayang} receiveShadow raycast={bisu} />;
};
/** Adds morph targets that move every corner by `f`. */
export function lenturkan(g: THREE.BufferGeometry, fs: Array<(v: THREE.Vector3, n: THREE.Vector3) => THREE.Vector3>) {
  if (g.morphAttributes.position) return g;
  const [p, q] = [g.attributes.position, g.attributes.normal];
  const [v, n] = [new THREE.Vector3(), new THREE.Vector3()];
  g.morphAttributes.position = fs.map((f) => {
    const a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const d = f(v.fromBufferAttribute(p, i), n.fromBufferAttribute(q, i)); a.set([d.x, d.y, d.z], i * 3); }
    return new THREE.Float32BufferAttribute(a, 3);
  });
  g.morphTargetsRelative = true;
  return g;
}
