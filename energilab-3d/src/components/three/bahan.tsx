import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ENERGI, type Jenis } from '../../math/energi';
import { Ruas, type Pt } from './dasar';
import { PapanCtx, ketukan, useKanvas } from './kertas';
import { Diam } from './alat';
import { useDaya } from './partikel';
import { bola, cincin, kotak, part, putar, silinder, type V3 } from './model';
import { useKayu } from './Ruang';

/* Parts that several activities share: chips and arrows on the paper, the switch, energy lamps, the board. */

/** A paper chip lying on the sheet, centred on `at`; the coloured dot belongs to a kind of energy. */
export const Cip: React.FC<{ at: Pt; w: number; h?: number; teks: string; warna?: string; tinta?: string; redup?: boolean; penuh?: boolean; y?: number }> = ({ at, w, h = 0.8, teks, warna, tinta = '#31302d', redup, penuh, y = 0.055 }) => {
  const P = 110;
  const t = useKanvas(
    Math.round(w * P),
    Math.round(h * P),
    (g) => {
      const { width: W, height: H } = g.canvas;
      g.globalAlpha = redup ? 0.45 : 1;
      g.beginPath();
      g.roundRect(4, 4, W - 8, H - 8, H * 0.28);
      g.fillStyle = penuh ? '#26477d' : '#ffffff';
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = penuh ? '#26477d' : (warna ?? '#c9cdd3');
      g.stroke();
      let px = H * 0.5;
      g.font = `700 ${px}px "Google Sans", Arial, sans-serif`;
      const dot = warna ? H * 0.56 : 0;
      const muat = W - H * 0.7 - dot;
      const lebar = g.measureText(teks).width;
      if (lebar > muat) px *= muat / lebar;
      g.font = `700 ${px}px "Google Sans", Arial, sans-serif`;
      const isi = Math.min(lebar, muat) + dot;
      const x = (W - isi) / 2;
      if (warna) {
        g.fillStyle = warna;
        g.beginPath();
        g.arc(x + H * 0.19, H / 2, H * 0.19, 0, 7);
        g.fill();
      }
      g.fillStyle = penuh ? '#ffffff' : tinta;
      g.textBaseline = 'middle';
      g.fillText(teks, x + dot, H / 2 + px * 0.05);
    },
    [teks, warna, tinta, redup, penuh],
  );
  return (
    <mesh position={[at[0], y, -at[1]]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={t} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-3} />
    </mesh>
  );
};
export const CipEnergi: React.FC<{ at: Pt; jenis: Jenis; w?: number; h?: number; sedikit?: boolean; redup?: boolean }> = ({ at, jenis, w = 2.7, h, sedikit, redup }) => (
  <Cip at={at} w={w} h={h} teks={`${sedikit ? 'sedikit ' : ''}${ENERGI[jenis].nama}`} warna={ENERGI[jenis].warna} tinta={ENERGI[jenis].tinta} redup={redup} />
);
export const Panah: React.FC<{ a: Pt; b: Pt; warna?: string; w?: number }> = ({ a, b, warna = '#6b7280', w = 0.09 }) => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [ux, uy] = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  const s = 0.3;
  const sayap = (k: number): Pt => [b[0] - ux * s - uy * s * 0.62 * k, b[1] - uy * s + ux * s * 0.62 * k];
  return <Ruas r={[[a, b], [b, sayap(1)], [b, sayap(-1)]]} warna={warna} w={w} />;
};

/** Knife-size table switch: tap it to start or stop. */
export const Saklar: React.FC<{ at: V3; on: boolean; onTap: () => void; s?: number }> = ({ at, on, onTap, s = 1 }) => {
  const t = useRef<THREE.Group>(null);
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [on, invalidate]);
  useFrame((_, dt) => {
    const ke = on ? -0.36 : 0.36;
    const d = ke - t.current!.rotation.z;
    t.current!.rotation.z += d * (1 - Math.exp(-Math.min(dt, 0.05) * 18));
    if (Math.abs(d) > 0.004) invalidate();
  });
  return (
    <group position={at} scale={s} {...ketukan(onTap)}>
      <mesh position={[0, 0.5, 0]} visible={false}><boxGeometry args={[2.4, 1.4, 1.8]} /></mesh>
      <Diam n="saklar" b={() => [part(kotak(1.9, 0.4, 1.25, 0.12), '#f4f1ea', { p: [0, 0.2, 0] }), part(kotak(1.35, 0.08, 0.82, 0.04), '#c9c4ba', { p: [0, 0.42, 0] })]} />
      <group ref={t} position={[0, 0.44, 0]} rotation-z={0.36}>
        <mesh castShadow geometry={KNOP}><meshPhysicalMaterial color={on ? '#26477d' : '#ffffff'} roughness={0.4} clearcoat={0.5} /></mesh>
      </group>
    </group>
  );
};
const KNOP = kotak(1.2, 0.3, 0.68, 0.1);

const BOLA = new THREE.SphereGeometry(1, 32, 22);
/** Crystal ball on a wooden stand that fills with light when its energy arrives. */
export const BolaEnergi: React.FC<{ at: V3; jenis: Jenis; on: boolean; tunda?: number; s?: number }> = ({ at, jenis, on, tunda, s = 1 }) => {
  const k = useDaya(on, tunda, 2.2);
  const { warna } = ENERGI[jenis];
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, emissive: warna }), [warna]);
  const c = useMemo(() => [new THREE.Color('#e4e6e8'), new THREE.Color(warna)], [warna]);
  useEffect(() => () => m.dispose(), [m]);
  useFrame(({ clock }) => {
    m.color.lerpColors(c[0], c[1], k.current);
    m.emissiveIntensity = k.current * (0.75 + 0.12 * Math.sin(clock.elapsedTime * 4));
  });
  return (
    <group position={at} scale={s}>
      <Diam n="dudukan" b={() => [part(putar([[0, 0], [0.62, 0], [0.62, 0.1], [0.34, 0.2], [0.3, 0.42], [0.46, 0.56], [0.4, 0.6], [0, 0.5]], 36), '#c69a63')]} />
      <mesh geometry={BOLA} material={m} scale={0.62} position={[0, 1.08, 0]} castShadow />
    </group>
  );
};

/** Round wooden stage on which one thing of a row stands. */
export const Panggung: React.FC<{ at: V3; r?: number }> = ({ at, r = 1.7 }) => (
  <mesh position={[at[0], at[1] + 0.1, at[2]]} geometry={PANGGUNG} scale={[r, 1, r]} castShadow receiveShadow>
    <meshStandardMaterial color="#d9b483" roughness={0.75} />
  </mesh>
);
const PANGGUNG = silinder(1, 1.03, 0.2, 48);

/** Magnifying glass around something. */
export const Lensa: React.FC<{ at: V3; r: number }> = ({ at, r }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(({ camera }) => void g.current!.quaternion.copy(camera.quaternion));
  return (
    <group ref={g} position={at}>
      <mesh renderOrder={6}><circleGeometry args={[r, 56]} /><meshBasicMaterial color="#dff1ff" transparent opacity={0.13} depthWrite={false} depthTest={false} /></mesh>
      <Diam n={`lensa${r}`} b={() => [part(cincin(r, 0.07, 64), '#26477d'), part(cincin(r, 0.03, 64), '#f1d678', { p: [0, 0, 0.07] }), part(kotak(0.26, r * 0.7, 0.2, 0.08), '#c69a63', { p: [r * 0.98, -r * 0.98, 0], r: [0, 0, 0.785] }), part(bola(12, 8), '#26477d', { p: [r * 0.74, -r * 0.74, 0], s: 0.15 })]} />
    </group>
  );
};

/** A sheet and everything on it, standing upright on the table on a wooden board. */
export const Berdiri: React.FC<{ x?: number; z?: number; w: number; d: number; children: React.ReactNode }> = ({ x = 0, z = 0, w, d, children }) => {
  const g = useRef<THREE.Group>(null);
  const kayu = useKayu(1.2, 0.4);
  return (
    <group ref={g} position={[x, d / 2 + 0.16, z]} rotation={[Math.PI / 2, 0, 0]}>
      <PapanCtx.Provider value={g}>
        <mesh position={[0, -0.1, 0]} castShadow receiveShadow><boxGeometry args={[w + 0.28, 0.2, d + 0.28]} /><meshStandardMaterial map={kayu} color="#f4dfc2" roughness={0.75} /></mesh>
        {[-1, 1].map((k) => <mesh key={k} position={[k * (w / 2 - 0.9), 0.05, d / 2 + 0.02]} castShadow receiveShadow><boxGeometry args={[0.34, 1.9, 0.26]} /><meshStandardMaterial color="#d9b483" roughness={0.75} /></mesh>)}
        {children}
      </PapanCtx.Provider>
    </group>
  );
};
