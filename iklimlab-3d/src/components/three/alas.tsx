import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Diam } from './alat';
import { useKayu } from './Ruang';
import { DOF, KACA, LOGAM, batang, bola, cincin, gradasi, kotak, part, putar, silinder } from './model';
import { Teks } from './dasar';
import { dekat, type Daya } from './gerak';

/* Bases, thermometers and small helpers that several scenes share. */

/** Springs up when it appears; give it a `key` so that a new thing pops up again. */
export const Timbul: React.FC<{ tunda?: number; children: React.ReactNode }> = ({ tunda = 0, children }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(-tunda);
  const invalidate = useThree((s) => s.invalidate);
  useFrame((_, dt) => {
    const jalan = t.current < 1.3;
    t.current += Math.min(dt, 0.04);
    const u = Math.max(0, t.current);
    const k = jalan ? Math.max(0.001, 1 - Math.exp(-u * 6.5) * Math.cos(u * 11)) : 1;
    g.current!.scale.set(0.6 + 0.4 * Math.min(1, u * 5), k, 0.6 + 0.4 * Math.min(1, u * 5));
    g.current!.visible = u > 0;
    if (jalan) invalidate();
  });
  return <group ref={g} visible={false}>{children}</group>;
};
/** Round wooden plate for a diorama; its top is at y = 0.3. */
export const Piring: React.FC<{ r: number }> = ({ r }) => {
  const kayu = useKayu(1.1, 1.1);
  return (
    <mesh position={[0, 0.17, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[r, r + 0.06, 0.26, 72]} />
      <meshStandardMaterial attach="material-0" color="#c99b62" roughness={0.7} />
      <meshStandardMaterial attach="material-1" map={kayu} color="#f1d9b6" roughness={0.75} />
      <meshStandardMaterial attach="material-2" color="#a57a48" />
    </mesh>
  );
};
/** Rectangular wooden tray for a diorama; its top is at y = 0.3. */
export const Baki: React.FC<{ w: number; d: number }> = ({ w, d }) => {
  const kayu = useKayu(w / 9, d / 9);
  return <mesh position={[0, 0.17, 0]} castShadow receiveShadow><boxGeometry args={[w, 0.26, d]} /><meshStandardMaterial map={kayu} color="#f1d9b6" roughness={0.72} /></mesh>;
};

const RAKSA = new THREE.MeshPhysicalMaterial({ color: '#e0342b', emissive: '#c81f18', emissiveIntensity: 0.35, roughness: 0.25, clearcoat: 1 });
const UNGU = new THREE.MeshPhysicalMaterial({ color: '#8b5cc7', emissive: '#7a48bd', emissiveIntensity: 0.35, roughness: 0.25, clearcoat: 1 });
/** Standing thermometer, h high, looking towards +z. `isi` gives the level 0…1 every frame. */
export const Termometer: React.FC<{ h: number; isi: () => number; tanda: Array<[number, string]>; ungu?: boolean; papan?: boolean; s?: number }> = ({ h, isi, tanda, ungu, papan = true, s = 0.26 }) => {
  const kol = useRef<THREE.Mesh>(null);
  const k = useRef(-1);
  const invalidate = useThree((v) => v.invalidate);
  const [y0, L] = [0.62, h - 1.05];
  useFrame((_, dt) => {
    const ke = Math.max(0, Math.min(1, isi()));
    const lama = k.current;
    k.current = lama < 0 ? ke : dekat(lama, ke, Math.min(dt, 0.05), 9);
    kol.current!.scale.y = Math.max(0.02, k.current * L + 0.2);
    kol.current!.position.y = y0 - 0.2 + kol.current!.scale.y / 2;
    if (k.current !== lama) invalidate();
  });
  return (
    <group>
      {papan && <Diam n={`termo-papan${h}`} m={DOF} b={() => [part(kotak(1.25, h, 0.12, 0.05), '#fffdf8', { p: [0, h / 2 + 0.05, -0.1] }), part(kotak(1.37, h + 0.12, 0.08, 0.05), '#cfa269', { p: [0, h / 2 + 0.05, -0.15] })]} />}
      {papan && <Diam n="termo-kaki" m={DOF} b={() => [part(kotak(1.7, 0.16, 0.9, 0.05), '#b98a55', { p: [0, 0.08, -0.12] })]} />}
      <group position={[papan ? -0.22 : 0, 0, 0.06]}>
        <mesh material={ungu ? UNGU : RAKSA} position={[0, 0.42, 0]} castShadow><sphereGeometry args={[0.2, 28, 20]} /></mesh>
        <mesh ref={kol} material={ungu ? UNGU : RAKSA}><cylinderGeometry args={[0.062, 0.062, 1, 18]} /></mesh>
        <mesh material={KACA} position={[0, y0 + L / 2 + 0.1, 0]}><capsuleGeometry args={[0.115, L + 0.3, 8, 24]} /></mesh>
        <mesh material={KACA} position={[0, 0.42, 0]}><sphereGeometry args={[0.25, 28, 20]} /></mesh>
        <Diam n={`termo-garis${h}-${tanda.length}-${papan}`} m={DOF} bayang={false} b={() => tanda.map(([u]) => part(kotak(papan ? 0.2 : 0.12, 0.022, 0.012, 0.004), '#54514b', { p: [papan ? 0.26 : 0, y0 + u * L, papan ? -0.09 : 0.122] }))} />
        <group position={[0, 0, papan ? -0.09 : 0.1]} rotation-x={Math.PI / 2}>{tanda.map(([u, t]) => t && <Teks key={u} at={[papan ? 0.42 : 0.2, y0 + u * L]} s={s} rata="kiri" y={0.012}>{t}</Teks>)}</group>
      </group>
    </group>
  );
};

/** Glass jar of radius 1.45: glass, rim, soil, and a sheet of plastic when `tutup` runs to 1. */
export const TOPLES_H = 3.9;
export const Toples: React.FC<{ tutup: Daya }> = ({ tutup }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const k = tutup.current;
    g.current!.visible = k > 0.02;
    g.current!.position.set((1 - k) * 0.8, TOPLES_H + (1 - k) * 2.2, 0);
    g.current!.rotation.z = -(1 - k) * 0.5;
    g.current!.scale.setScalar(Math.min(1, k * 4));
  });
  return (
    <group>
      <Diam n="toples-tanah" m={DOF} b={() => [part(silinder(1.36, 1.28, 0.62, 48), '#5d3f28', { p: [0, 0.36, 0] }), part(bola(40, 16), (v) => gradasi('#54361f', '#8a6240', 0.5 + 0.35 * Math.sin(v.x * 13) * Math.sin(v.z * 11)), { p: [0, 0.64, 0], s: [1.35, 0.13, 1.35] }), ...Array.from({ length: 9 }, (_, i) => part(bola(8, 6), i % 2 ? '#a79480' : '#7c6a58', { p: [Math.cos(i * 2.4) * (0.4 + 0.09 * i), 0.76 - 0.008 * i, Math.sin(i * 2.4) * (0.4 + 0.09 * i)], s: [0.075, 0.045, 0.06] }))]} />
      <mesh material={KACA} renderOrder={4} geometry={KACA_TOPLES} />
      <mesh material={KACA} position={[0, TOPLES_H - 0.02, 0]} rotation-x={Math.PI / 2} renderOrder={4}><torusGeometry args={[1.19, 0.06, 12, 60]} /></mesh>
      <group ref={g} visible={false}>
        <mesh material={PLASTIK} geometry={GEO_PLASTIK} renderOrder={5} />
        <Diam n="karet-toples" b={() => [part(cincin(1.265, 0.045, 60), '#e2453c', { r: [Math.PI / 2, 0, 0], p: [0, -0.17, 0] })]} />
      </group>
    </group>
  );
};
const KACA_TOPLES = putar([[0, 0.02], [1.2, 0.03], [1.42, 0.2], [1.45, 0.8], [1.45, 2.4], [1.42, 3.1], [1.24, 3.5], [1.19, 3.7], [1.19, 3.88]], 64);
const PLASTIK = new THREE.MeshPhysicalMaterial({ color: '#dff1fb', roughness: 0.18, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, envMapIntensity: 1.6 });
/** Plastic wrap: flat on the mouth, with a wavy edge that hangs over the rim. */
const GEO_PLASTIK = (() => {
  const g = new THREE.RingGeometry(0.001, 1, 72, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getY(i)];
    const r = Math.hypot(x, z);
    const f = Math.atan2(z, x);
    const luar = Math.max(0, r - 0.72) / 0.28;
    const R = luar ? 1.22 + 0.2 * luar * luar * (1 + 0.35 * Math.sin(f * 13)) : (r / 0.72) * 1.22;
    p.setXYZ(i, Math.cos(f) * R, 0.07 - 0.05 * (1 - Math.min(1, r / 0.72) ** 2) - luar * 0.56 * (1 + 0.16 * Math.sin(f * 9 + 1)), Math.sin(f) * R);
  }
  g.computeVertexNormals();
  return g;
})();
/** Lamp on a bar, mouth down; the origin is the bulb. */
export const KapLampu: React.FC = () => <Diam n="kap-lampu" m={LAMPU} b={() => [part(putar([[0.2, 0.95], [0.28, 0.82], [0.46, 0.6], [0.92, -0.08], [0.98, -0.2]], 48), '#2f5fa8'), part(silinder(0.2, 0.2, 0.34, 24), '#dfe4e8', { p: [0, 1.08, 0] }), ...batang([0, 1.2, 0], [0, 1.7, 0], 0.045, '#7b838b')]} />;
const LAMPU = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.7, side: THREE.DoubleSide });
/** Stand with a bar for the lamps. */
export const TiangLampu: React.FC<{ x: number; h: number }> = ({ x, h }) => <Diam n={`tiang-lampu${x}-${h}`} m={LOGAM} b={() => [...[-x, x].flatMap((k) => [part(kotak(0.9, 0.12, 1.3, 0.04), '#8a929a', { p: [k, 0.06, 0] }), ...batang([k, 0.1, 0], [k, h, 0], 0.075, '#c9d0d6')]), ...batang([-x, h, 0], [x, h, 0], 0.075, '#c9d0d6'), ...[-x, x].map((k) => part(bola(16, 12), '#d9483f', { p: [k, h, 0], s: 0.13 }))]} />;
