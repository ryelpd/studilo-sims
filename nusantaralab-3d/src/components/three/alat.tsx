import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { DOF, G, HALUS, batang, bola, gradasi, part, putar, silinder, type V3 } from './model';
import { useDaya, type Daya } from './gerak';

/* Shared 3D things: the merged-mesh helper, a turning group, light, fire, sun, cloud, the toy car. */

export const Diam: React.FC<{ n: string; b: () => THREE.BufferGeometry[]; m?: THREE.Material; bayang?: boolean } & Omit<React.JSX.IntrinsicElements['mesh'], 'ref' | 'args'>> = ({ n, b, m = HALUS, bayang = true, ...rest }) => <mesh geometry={G(n, b)} material={m} castShadow={bayang} receiveShadow {...rest} />;
/** Turns its children about `sumbu` at `laju` radians per second × power. */
export const Putar: React.FC<{ k: Daya; laju: number; sumbu?: 'x' | 'y' | 'z'; at?: V3; children: React.ReactNode }> = ({ k, laju, sumbu = 'z', at, children }) => {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (k.current > 0) g.current!.rotation[sumbu] += Math.min(dt, 0.05) * laju * k.current;
  });
  return <group position={at}><group ref={g}>{children}</group></group>;
};

const bahanSinar = new Map<string, THREE.MeshBasicMaterial>();
/** Unlit and a little brighter than white paper, so that it glows. */
export function sinar(warna: string, terang = 1.35, o = 1) {
  const k = `${warna}${terang}${o}`;
  let m = bahanSinar.get(k);
  if (!m) bahanSinar.set(k, (m = new THREE.MeshBasicMaterial({ color: new THREE.Color(warna).multiplyScalar(terang), transparent: o < 1, opacity: o, depthWrite: o === 1 })));
  return m;
}
/** Light material whose strength follows the power. */
export const Menyala: React.FC<{ k: Daya; warna: string; mati: string; kuat?: number; children: React.ReactNode } & Omit<React.JSX.IntrinsicElements['mesh'], 'ref' | 'args'>> = ({ k, warna, mati, kuat = 2.2, children, ...rest }) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: mati, emissive: warna, emissiveIntensity: 0, roughness: 0.3 }), [warna, mati]);
  useEffect(() => () => m.dispose(), [m]);
  useFrame(() => void (m.emissiveIntensity = k.current * kuat));
  return <mesh material={m} {...rest}>{children}</mesh>;
};
export const Lampu: React.FC<{ k: Daya; at: V3; kuat: number; jauh?: number; warna?: string; kedip?: number }> = ({ k, at, kuat, jauh = 9, warna = '#ffdf9a', kedip = 0 }) => {
  const l = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => void (l.current!.intensity = k.current * kuat * 0.55 * (1 + kedip * Math.sin(clock.elapsedTime * 13) * Math.sin(clock.elapsedTime * 7.3))));
  return <pointLight ref={l} position={at} intensity={0} distance={jauh} decay={1.6} color={warna} />;
};
const api = (() => {
  let g: THREE.BufferGeometry | null = null;
  return () => (g ??= putar([[0, 0], [0.2, 0.12], [0.26, 0.34], [0.17, 0.66], [0.06, 0.92], [0, 1.08]], 20));
})();
/** A flame 1 unit high that flickers. */
export const Api: React.FC<{ k: Daya; at: V3; s?: number; biru?: boolean }> = ({ k, at, s = 1, biru }) => {
  const g = useRef<THREE.Group>(null);
  const f = useRef(Math.abs(at[0] * 7 + at[2] * 3));
  useFrame((_, dt) => {
    f.current += Math.min(dt, 0.05);
    const t = f.current;
    const q = k.current * s;
    g.current!.visible = q > 0.02;
    g.current!.scale.set(q * (1 + 0.06 * Math.sin(t * 17)), q * (1 + 0.1 * Math.sin(t * 11) + 0.05 * Math.sin(t * 23)), q);
    g.current!.rotation.z = 0.06 * Math.sin(t * 5.3);
  });
  return (
    <group position={at}>
      <group ref={g} visible={false}>
        <mesh geometry={api()} material={sinar(biru ? '#3f7dff' : '#ff8a1c', 1.5, 0.72)} renderOrder={2} />
        <mesh geometry={api()} material={sinar(biru ? '#a9d4ff' : '#ffe07a', 1.8, 0.95)} scale={[0.55, 0.62, 0.55]} position={[0, 0.03, 0]} renderOrder={3} />
      </group>
    </group>
  );
};
const Matahari: React.FC<{ k: Daya; tiang?: number }> = ({ k, tiang = 1.4 }) => (
  <group>
    {tiang > 0 && <Diam n={`tiang${tiang}`} b={() => [part(silinder(0.55, 0.62, 0.14, 36), '#c69a63', { p: [0, 0.07, 0] }), ...batang([0, 0.1, 0], [0, tiang, 0], 0.045, '#c9a34a')]} />}
    <group position={[0, tiang + 0.75, 0]}>
      <Menyala k={k} warna="#ffb52b" mati="#ffc93c" kuat={0.62} castShadow><sphereGeometry args={[0.72, 36, 26]} /></Menyala>
      <Putar k={k} laju={0.7}><Diam n="sinar" b={() => Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6).map((a, i) => part(new THREE.ConeGeometry(0.15, i % 2 ? 0.32 : 0.46, 14), '#f79a1f', { p: [Math.cos(a) * (i % 2 ? 1 : 1.07), Math.sin(a) * (i % 2 ? 1 : 1.07), 0], r: [0, 0, a - Math.PI / 2] }))} /></Putar>
    </group>
    <Lampu k={k} at={[0.6, tiang + 0.8, 1.4]} kuat={5} jauh={10} warna="#ffd98a" />
  </group>
);
const gumpal = (k: number, terang: string, gelap: string) => ([[0, 0.2, 0.42], [-0.5, 0.05, 0.32], [0.48, 0.06, 0.34], [-0.2, 0.42, 0.32], [0.25, 0.46, 0.3], [0, -0.05, 0.36]] as V3[]).map(([a, b, r]) => part(bola(20, 14), (q) => gradasi(gelap, terang, q.y * 0.6 + 0.8), { p: [a * k, b * k, 0], s: [r * k, r * k * 0.88, r * k * 0.85] }));
export const Awan: React.FC<{ s?: number; mendung?: boolean }> = ({ s = 1, mendung }) => <Diam n={`awan${s}${mendung}`} m={DOF} b={() => gumpal(s, mendung ? '#c3cad3' : '#ffffff', mendung ? '#7c8794' : '#c4dcef')} />;
export const MatahariGantung: React.FC<{ on?: boolean }> = ({ on = true }) => {
  const k = useDaya(on);
  return <Matahari k={k} tiang={0} />;
};
