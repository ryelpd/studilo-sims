import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { G, HALUS, bola, kotak, part, silinder, type V3 } from './model';
import { Teks } from './dasar';
import type { Daya } from './gerak';

/* Shared 3D things: the merged-mesh helper, a turning group, the toy car, ball and magnet. */

export const Diam: React.FC<{ n: string; b: () => THREE.BufferGeometry[]; m?: THREE.Material; bayang?: boolean } & Omit<React.JSX.IntrinsicElements['mesh'], 'ref' | 'args'>> = ({ n, b, m = HALUS, bayang = true, ...rest }) => <mesh geometry={G(n, b)} material={m} castShadow={bayang} receiveShadow {...rest} />;
/** Turns its children about `sumbu` at `laju` radians per second × power. */
export const Putar: React.FC<{ k: Daya; laju: number; sumbu?: 'x' | 'y' | 'z'; at?: V3; children: React.ReactNode }> = ({ k, laju, sumbu = 'z', at, children }) => {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (k.current > 0) g.current!.rotation[sumbu] += Math.min(dt, 0.05) * laju * k.current;
  });
  return <group position={at}><group ref={g}>{children}</group></group>;
};
const R90 = Math.PI / 2;
export const RODA_R = 0.3;
const rodaMobil = () => [
  part(new THREE.LatheGeometry([[0.6, -0.15], [0.9, -0.16], [1, -0.09], [1, 0.09], [0.9, 0.16], [0.6, 0.15]].map(([r, y]) => new THREE.Vector2(r, y)), 40).rotateX(R90), '#2b2f35'),
  part(silinder(0.62, 0.62, 0.26, 32), '#e9edf0', { r: [R90, 0, 0] }),
  ...[0, 1, 2, 3, 4].map((i) => part(kotak(0.5, 0.15, 0.3, 0.04), '#8d969e', { p: [Math.cos((i * Math.PI * 2) / 5) * 0.3, Math.sin((i * Math.PI * 2) / 5) * 0.3, 0], r: [0, 0, (i * Math.PI * 2) / 5] })),
  part(silinder(0.15, 0.15, 0.34, 20), '#d9403a', { r: [R90, 0, 0] }),
];
/** Toy car 2.4 long that looks along +x; its origin is on the road under the middle. `putar` turns the wheels. */
export const MobilMainan: React.FC<{ roda: React.RefObject<THREE.Group[]>; warna?: string }> = ({ roda, warna = '#e2453c' }) => (
  <group>
    <Diam n={`mobil${warna}`} b={() => [
      part(kotak(2.4, 0.42, 1.16, 0.18), warna, { p: [0, 0.5, 0] }),
      part(kotak(1.3, 0.5, 1, 0.2), warna, { p: [-0.12, 0.86, 0] }),
      part(kotak(1.16, 0.32, 1.03, 0.1), '#26384c', { p: [-0.12, 0.88, 0] }),
      part(kotak(1.33, 0.29, 0.84, 0.1), '#26384c', { p: [-0.12, 0.88, 0] }),
      part(kotak(0.09, 0.42, 1.04, 0.03), warna, { p: [-0.14, 0.88, 0] }),
      part(kotak(2.44, 0.1, 1.18, 0.04), '#f6f2e8', { p: [0, 0.42, 0] }),
      ...[-1, 1].flatMap((k) => [part(bola(18, 12), '#fff2c0', { p: [1.17, 0.58, k * 0.38], s: [0.07, 0.11, 0.13] }), part(kotak(0.06, 0.12, 0.24, 0.03), '#a8231e', { p: [-1.19, 0.58, k * 0.38] })]),
      ...[-0.72, 0.72].flatMap((x) => [-1, 1].map((k) => part(silinder(0.37, 0.37, 0.1, 32), '#23272c', { p: [x, 0.34, k * 0.545], r: [R90, 0, 0] }))),
    ]} />
    {[-0.72, 0.72].flatMap((x, a) => [-0.57, 0.57].map((z, b) => <group key={`${x}${z}`} position={[x, RODA_R, z]} ref={(r) => void (r && (roda.current[a * 2 + b] = r))}><Diam n="roda-mobil" b={rodaMobil} scale={[RODA_R, RODA_R, 0.62]} /></group>))}
  </group>
);
/** Red and white ball of radius 1. */
export const geoBola = () => [part(new THREE.SphereGeometry(1, 60, 40), (p) => (Math.abs(p.y) > 0.93 ? '#e2453c' : Math.floor(((Math.atan2(p.z, p.x) + Math.PI) / (Math.PI * 2)) * 6 + 1e-6) % 2 ? '#e2453c' : '#fbf8f1'), { flat: true })];

/** Bar magnet along x, lying on y = 0: U red at the left, S blue at the right (`balik`: the other way round). */
export const MagnetBatang: React.FC<{ p?: number; t?: number; balik?: boolean }> = ({ p = 4, t = 0.8, balik }) => {
  const [a, b] = balik ? ['#2f6fd0', '#e0393a'] : ['#e0393a', '#2f6fd0'];
  return (
    <group>
      <Diam n={`magnet${p}-${t}${balik}`} b={() => [part(kotak(p / 2, t, t * 1.3, 0.09), a, { p: [-p / 4, t / 2, 0] }), part(kotak(p / 2, t, t * 1.3, 0.09), b, { p: [p / 4, t / 2, 0] }), part(kotak(0.2, t * 0.985, t * 1.285, 0.01), a, { p: [-0.1, t / 2, 0] }), part(kotak(0.2, t * 0.985, t * 1.285, 0.01), b, { p: [0.1, t / 2, 0] })]} />
      <Teks at={[-p * 0.29, 0]} s={t * 0.92} y={t + 0.012} warna="#ffffff">{balik ? 'S' : 'U'}</Teks>
      <Teks at={[p * 0.29, 0]} s={t * 0.92} y={t + 0.012} warna="#ffffff">{balik ? 'U' : 'S'}</Teks>
    </group>
  );
};
