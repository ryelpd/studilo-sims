import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Diam, sinar } from './alat';
import { LUNAK } from './model';
import { Butir, CO2, O2 } from './patung';
import { MARUN, MERAH, alveolus, kapiler, type Keadaan } from './jaringan';

/* Gas exchange (PRD §3.1): oxygen goes through the thin wall into the blood, carbon dioxide comes out of it. */

const acak = (i: number) => { const v = Math.sin(i * 91.7 + 2) * 43758.5453; return v - Math.floor(v); };
const SEL = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, envMapIntensity: 0.8 });
let selG: THREE.BufferGeometry | null = null;
const selDarah = () => (selG ??= new THREE.LatheGeometry([[0, 0.12], [0.35, 0.16], [0.75, 0.34], [0.98, 0.16], [0.98, -0.16], [0.75, -0.34], [0.35, -0.16], [0, -0.12]].map(([x, y]) => new THREE.Vector2(x, y)), 22).rotateX(Math.PI / 2));
const [A, B, P] = [new THREE.Color(MARUN), new THREE.Color(MERAH), new THREE.Vector3()];
/** `lancar`: how well gas gets through, 1 = healthy. `masuk()`: 1 while breathing in. */
export const TukarGas: React.FC<{ k?: Keadaan; masuk: () => number; v: () => number; lancar?: number }> = ({ k = 'sehat', masuk, v, lancar = 1 }) => {
  const g = useRef<THREE.Group>(null);
  const j = useRef({ o: 0, c: 0, darah: 0 });
  const q = useMemo(() => kapiler(k), [k]);
  // one path per small place on the wall; blood goes from u = 0 to 1
  const jalan = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const u = 0.2 + (i / 13) * 0.6;
    const w = q.getPointAt(u);
    const n = w.clone().setZ(0).normalize();
    const kel = q.getPointAt(Math.min(0.99, u + 0.09));
    const x = (acak(i) - 0.5) * 0.3;
    const z = 0.14;
    return new THREE.CatmullRomCurve3([new THREE.Vector3(x, 2.8, z), new THREE.Vector3(x * 0.8, 1.4, z), new THREE.Vector3(x * 0.6 + n.x * 0.4, n.y * 0.4 + 0.1, z), w.clone().multiplyScalar(0.72).setZ(z), w.clone().setZ(z), kel.clone().setZ(z)], false, 'centripetal');
  }), [q]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const m = masuk();
    j.current.o += dt * (0.04 + 0.24 * m) * (0.5 + 0.5 * lancar);
    j.current.c += dt * (0.04 + 0.24 * (1 - m));
    j.current.darah += dt * 0.06;
    g.current!.scale.setScalar(0.95 + 0.07 * v());
  });
  const [nO, nC] = [Math.round(28 * lancar), 22];
  return (
    <group ref={g}>
      <Diam n={`jr-alveolus-${k}`} b={alveolus(k)} m={LUNAK} raycast={() => null} />
      <Butir n={26} g={selDarah()} m={SEL} warna di={(i, o, c) => {
        const u = (i / 26 + j.current.darah) % 1;
        q.getPointAt(u, o.position);
        o.position.z = 0.1;
        o.rotation.set(0.5 * Math.sin(i * 2.1 + u * 9), 0.7 * Math.sin(i * 1.3 + u * 11), 0);
        o.scale.setScalar(0.125 * Math.min(1, u * 14, (1 - u) * 14));
        const s = THREE.MathUtils.smoothstep(u, 0.2, 0.8) * (0.35 + 0.65 * lancar);
        c.copy(A).lerp(B, s);
      }} />
      <Butir n={nO} m={sinar(O2, 1.15)} di={(i, o) => {
        const u = (acak(i + 5) + j.current.o) % 1;
        jalan[i % 14].getPointAt(u, o.position);
        o.position.x += 0.05 * Math.sin(i * 3 + u * 12);
        o.scale.setScalar(0.07 * Math.min(1, u * 9, (1 - u) * 7));
      }} />
      <Butir n={nC} m={sinar(CO2, 1.1)} di={(i, o) => {
        const u = (acak(i + 77) + j.current.c) % 1;
        jalan[(i * 5 + 2) % 14].getPointAt(1 - u, P);
        o.position.copy(P);
        o.position.x += 0.06 * Math.cos(i * 2 + u * 10);
        o.scale.setScalar(0.07 * Math.min(1, u * 7, (1 - u) * 9));
      }} />
    </group>
  );
};
