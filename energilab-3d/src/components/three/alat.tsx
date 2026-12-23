import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { DOF, G, HALUS, KACA, LOGAM, batang, bola, cincin, gradasi, kotak, lekuk, part, pipa, putar, silinder, type V3 } from './model';
import { sinar, useDaya } from './partikel';
import type { BendaId } from '../../math/energi';

/* ============================================================================
 * The things of the lab. Each stands on y = 0, looks towards +z, is about
 * 2–3.4 units high and really works: `on` starts it (after `tunda` seconds).
 * ========================================================================== */

export interface AlatProps {
  on?: boolean;
  tunda?: number;
}
type Daya = React.RefObject<number>;
export const Diam: React.FC<{ n: string; b: () => THREE.BufferGeometry[]; m?: THREE.Material; bayang?: boolean } & Omit<React.JSX.IntrinsicElements['mesh'], 'ref' | 'args'>> = ({ n, b, m = HALUS, bayang = true, ...rest }) => <mesh geometry={G(n, b)} material={m} castShadow={bayang} receiveShadow {...rest} />;
/** Turns its children about `sumbu` at `laju` radians per second × power. */
export const Putar: React.FC<{ k: Daya; laju: number; sumbu?: 'x' | 'y' | 'z'; at?: V3; children: React.ReactNode }> = ({ k, laju, sumbu = 'z', at, children }) => {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (k.current > 0) g.current!.rotation[sumbu] += Math.min(dt, 0.05) * laju * k.current;
  });
  return <group position={at}><group ref={g}>{children}</group></group>;
};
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
/** Soft white puffs that rise. */
export const Uap: React.FC<{ k: Daya; at: V3; s?: number }> = ({ k, at, s = 1 }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  const m = useMemo(() => Array.from({ length: 5 }, () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })), []);
  useEffect(() => () => m.forEach((x) => x.dispose()), [m]);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05) * 0.55;
    g.current!.children.forEach((c, i) => {
      const u = (t.current + i / 5) % 1;
      c.position.set(Math.sin(u * 5 + i * 2) * 0.14 * s, u * 1.5 * s, Math.cos(i * 3) * 0.1 * s);
      c.scale.setScalar((0.08 + 0.2 * u) * s);
      m[i].opacity = 0.5 * k.current * Math.sin(u * Math.PI);
    });
  });
  return <group ref={g} position={at}>{m.map((x, i) => <mesh key={i} material={x}><sphereGeometry args={[1, 12, 8]} /></mesh>)}</group>;
};

/* ------------------------------------------------- electric things */
const Setrika: React.FC<{ k: Daya }> = ({ k }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05) * k.current;
    g.current!.position.x = Math.sin(t.current * 1.7) * 0.55;
  });
  const tapak = (s: number, h: number, y: number, w: string) => {
    const b = new THREE.Shape();
    b.moveTo(-1.15 * s, -0.5 * s);
    b.lineTo(0.1, -0.55 * s);
    b.quadraticCurveTo(0.95 * s, -0.42 * s, 1.25 * s, 0);
    b.quadraticCurveTo(0.95 * s, 0.42 * s, 0.1, 0.55 * s);
    b.lineTo(-1.15 * s, 0.5 * s);
    b.closePath();
    return part(new THREE.ExtrudeGeometry(b, { depth: h, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 3, curveSegments: 16 }), w, { p: [0, y, 0], r: [-Math.PI / 2, 0, 0] });
  };
  return (
    <group>
      <Diam n="alas-setrika" m={DOF} b={() => [part(kotak(4.6, 0.22, 2.3, 0.1), '#e8dcc6', { p: [0, 0.11, 0] }), part(kotak(3.7, 0.09, 1.8, 0.04), '#9cc4e6', { p: [0.1, 0.27, 0] }), ...[-1.3, -0.4, 0.6, 1.4].map((x, i) => part(silinder(0.025, 0.025, 1.4, 8), '#86b1d6', { p: [x, 0.32, 0.05 * i], r: [Math.PI / 2, 0, 0.35 - i * 0.2] }))]} />
      <group ref={g} position-y={0.34}>
        <Diam n="setrika-tapak" m={LOGAM} b={() => [tapak(1, 0.08, 0.02, '#c9d0d6')]} />
        <Diam n="setrika" b={() => [tapak(0.93, 0.28, 0.14, '#2f6fb8'), tapak(0.74, 0.22, 0.46, '#f3f5f6'), ...lekuk([[-0.85, 0.62, 0], [-0.85, 1.25, 0], [-0.45, 1.45, 0], [0.25, 1.35, 0], [0.62, 0.72, 0]], 0.13, '#2f6fb8'), part(silinder(0.2, 0.22, 0.1), '#f0b429', { p: [0.02, 0.78, 0] })]} />
        <Menyala k={k} warna="#ff4a1c" mati="#7a2a1c" kuat={3} position={[0.42, 0.78, 0.22]}><sphereGeometry args={[0.07, 14, 10]} /></Menyala>
        <Uap k={k} at={[0.9, 0.2, 0]} />
      </group>
    </group>
  );
};
const Kipas: React.FC<{ k: Daya }> = ({ k }) => (
  <group>
    <Diam n="kipas" b={() => [part(silinder(0.75, 0.88, 0.2, 40), '#f4f6f7', { p: [0, 0.1, 0] }), part(silinder(0.13, 0.17, 1.2), '#f4f6f7', { p: [0, 0.75, -0.1] }), part(kotak(0.5, 0.5, 0.75, 0.16), '#f4f6f7', { p: [0, 1.95, -0.38] }), part(silinder(0.09, 0.09, 0.7), '#dfe4e7', { p: [0, 1.5, -0.2] }), ...['#e0554a', '#f0b429', '#4fae6a'].map((c, i) => part(silinder(0.075, 0.085, 0.07), c, { p: [-0.25 + i * 0.25, 0.22, 0.5] }))]} />
    <Putar k={k} laju={17} at={[0, 1.95, 0.12]}>
      <Diam n="baling" b={() => [part(silinder(0.2, 0.2, 0.22), '#f4f6f7', { r: [Math.PI / 2, 0, 0] }), ...[0, 1, 2].map((i) => (i * Math.PI * 2) / 3).map((a) => part(bola(22, 12), '#3f8fd8', { p: [Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0], r: [0.42, 0, a], s: [0.5, 0.3, 0.035] }).applyMatrix4(new THREE.Matrix4()))]} />
    </Putar>
    <Diam n="kipas-rangka" bayang={false} m={LOGAM} b={() => [part(cincin(1.16, 0.035, 56), '#dfe5e9', { p: [0, 1.95, 0.12] }), ...[0.38, 0.72, 1].flatMap((r) => [part(cincin(r, 0.012, 44), '#dfe5e9', { p: [0, 1.95, 0.34 - r * 0.08] })]), ...Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6).flatMap((a) => batang([Math.cos(a) * 0.2, 1.95 + Math.sin(a) * 0.2, 0.36], [Math.cos(a) * 1.16, 1.95 + Math.sin(a) * 1.16, 0.14], 0.011, '#dfe5e9')), part(silinder(0.2, 0.2, 0.05), '#3f8fd8', { p: [0, 1.95, 0.37], r: [Math.PI / 2, 0, 0] })]} />
  </group>
);
const Blender: React.FC<{ k: Daya }> = ({ k }) => {
  const jus = useRef<THREE.Mesh>(null);
  const buah = useRef<THREE.Group>(null);
  const halus = useRef(0);
  useFrame((_, dt) => {
    if (k.current > 0.5) halus.current = Math.min(1, halus.current + Math.min(dt, 0.05) / 3);
    const h = halus.current;
    buah.current!.scale.setScalar(Math.max(0.001, 1 - h));
    jus.current!.scale.y = 0.35 + 0.65 * h;
    jus.current!.position.y = 1.12 + 0.55 * (0.35 + 0.65 * h);
  });
  return (
    <group>
      <Diam n="blender" b={() => [part(silinder(0.55, 0.75, 0.8, 36), '#d64a43', { p: [0, 0.4, 0] }), part(silinder(0.6, 0.56, 0.18, 36), '#f4f6f7', { p: [0, 0.88, 0] }), part(silinder(0.17, 0.17, 0.08), '#f4f6f7', { p: [0, 0.42, 0.66], r: [Math.PI / 2 - 0.24, 0, 0] }), part(silinder(0.78, 0.74, 0.16, 36), '#d64a43', { p: [0, 2.78, 0] }), part(silinder(0.24, 0.28, 0.16), '#f4f6f7', { p: [0, 2.92, 0] }), ...lekuk([[0.7, 2.5, 0], [1.12, 2.4, 0], [1.08, 1.6, 0], [0.62, 1.4, 0]], 0.08, '#dfe8ec')]} />
      <mesh ref={jus} position={[0, 1.4, 0]} renderOrder={1}><cylinderGeometry args={[0.62, 0.5, 1.1, 36]} /><meshPhysicalMaterial color="#f59a2c" roughness={0.3} transparent opacity={0.88} /></mesh>
      <Putar k={k} laju={15} sumbu="y" at={[0, 1.6, 0]}>
        <group ref={buah}><Diam n="blender-buah" b={() => ([[0.3, 0.2, 0, '#f6c945'], [-0.28, 0.35, 0.12, '#e2453c'], [0.02, 0.6, -0.26, '#f6c945'], [-0.05, 0.1, 0.3, '#f08a2c'], [0.24, 0.72, 0.18, '#e2453c'], [-0.3, 0.75, -0.1, '#f08a2c']] as const).map(([x, y, z, c]) => part(kotak(0.27, 0.27, 0.27, 0.07), c, { p: [x, y, z], r: [x * 3, y * 4, z * 5] }))} /></group>
        <Diam n="blender-pisau" m={LOGAM} b={() => [0, 1].map((i) => part(kotak(0.72, 0.03, 0.1, 0.012), '#cfd6db', { p: [0, -0.42, 0], r: [0.2, i * 1.57, 0.12] }))} />
      </Putar>
      <mesh material={KACA} position={[0, 1.85, 0]} renderOrder={4}><cylinderGeometry args={[0.76, 0.55, 1.75, 40, 1, true]} /></mesh>
    </group>
  );
};
const LampuMeja: React.FC<{ k: Daya }> = ({ k }) => (
  <group>
    <Diam n="lampu" b={() => [part(silinder(0.72, 0.8, 0.16, 40), '#e9a92b', { p: [-0.5, 0.08, 0] }), ...batang([-0.5, 0.15, 0], [-0.95, 1.5, 0], 0.06, '#c9cfd3'), ...batang([-0.95, 1.5, 0], [0.15, 2.65, 0], 0.06, '#c9cfd3'), part(bola(16, 12), '#e9a92b', { p: [-0.95, 1.5, 0], s: 0.12 }), part(silinder(0.09, 0.09, 0.08), '#d9483f', { p: [-0.15, 0.19, 0.35] })]} />
    <group position={[0.25, 2.58, 0]} rotation={[0, 0, 0.42]}>
      <Diam n="lampu-kap" b={() => [part(new THREE.LatheGeometry([[0.13, 0.2], [0.2, 0.12], [0.62, -0.5], [0.66, -0.52], [0.6, -0.5], [0.16, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 40), '#e9a92b'), part(bola(16, 12), '#e9a92b', { p: [0, 0.18, 0], s: 0.15 })]} />
      <Menyala k={k} warna="#ffd66b" mati="#fbf6e6" kuat={3.4} position={[0, -0.26, 0]}><sphereGeometry args={[0.24, 24, 16]} /></Menyala>
    </group>
    <Lampu k={k} at={[0.55, 1.9, 0.2]} kuat={13} />
  </group>
);
const BERKAS = (() => {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d')!;
  const l = g.createLinearGradient(0, 0, 0, 64);
  l.addColorStop(0, '#000');
  l.addColorStop(1, '#fff');
  g.fillStyle = l;
  g.fillRect(0, 0, 4, 64);
  return new THREE.MeshBasicMaterial({ color: '#ffe48a', alphaMap: new THREE.CanvasTexture(c), transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
})();
const Senter: React.FC<{ k: Daya }> = ({ k }) => {
  const b = useRef<THREE.Mesh>(null);
  useFrame(() => {
    b.current!.visible = k.current > 0.02;
    b.current!.scale.setScalar(Math.max(0.01, k.current));
  });
  return (
    <group position={[-0.5, 0.75, 0]}>
      <Diam n="senter" b={() => [part(silinder(0.32, 0.32, 1.7, 32), '#d9483f', { p: [-0.35, 0, 0], r: [0, 0, Math.PI / 2] }), ...[-0.9, -0.7, -0.5].map((x) => part(cincin(0.325, 0.03, 30), '#b5372f', { p: [x, 0, 0], r: [0, Math.PI / 2, 0] })), part(silinder(0.62, 0.34, 0.6, 36), '#33363b', { p: [0.75, 0, 0], r: [0, 0, -Math.PI / 2] }), part(kotak(0.36, 0.1, 0.2, 0.04), '#f0b429', { p: [-0.05, 0.34, 0] }), part(kotak(0.5, 0.5, 1.1, 0.08), '#c69a63', { p: [-0.5, -0.55, 0] }), part(kotak(0.4, 0.3, 0.9, 0.06), '#c69a63', { p: [0.55, -0.6, 0] })]} />
      <Menyala k={k} warna="#ffe08a" mati="#eef3f5" kuat={3} position={[1.055, 0, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[0.55, 36]} /></Menyala>
      <mesh ref={b} material={BERKAS} position={[1.08, 0, 0]} renderOrder={5} visible={false}><cylinderGeometry args={[1.2, 0.55, 2.6, 36, 1, true]} onUpdate={(g) => { if (!g.userData.siap) { g.translate(0, 1.3, 0).rotateZ(-Math.PI / 2); g.userData.siap = true; } }} /></mesh>
      <Lampu k={k} at={[2, 0.3, 0.6]} kuat={14} jauh={7} />
    </group>
  );
};
let layar: THREE.CanvasTexture | null = null;
/** A little landscape that slides past: hills, sun, clouds and a kite. */
function gambarLayar() {
  if (layar) return layar;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 288;
  const g = c.getContext('2d')!;
  const l = g.createLinearGradient(0, 0, 0, 288);
  l.addColorStop(0, '#58b4ee');
  l.addColorStop(1, '#cdeefa');
  g.fillStyle = l;
  g.fillRect(0, 0, 1024, 288);
  const awan = (x: number, y: number, s: number) => [[0, 0, 26], [28, -10, 32], [60, 0, 24]].forEach(([a, b, r]) => { g.beginPath(); g.arc(x + a * s, y + b * s, r * s, 0, 7); g.fill(); });
  g.fillStyle = '#ffd84d';
  g.beginPath();
  g.arc(210, 74, 38, 0, 7);
  g.fill();
  g.fillStyle = '#ffffff';
  awan(380, 70, 1);
  awan(760, 96, 0.8);
  for (const [w, h, a, f] of [['#7cc46a', 175, 22, 2], ['#4fa552', 215, 18, 3], ['#2f8443', 254, 10, 4]] as const) {
    g.fillStyle = w;
    g.beginPath();
    g.moveTo(0, 288);
    for (let x = 0; x <= 1024; x += 8) g.lineTo(x, h - a * Math.sin((x / 1024) * Math.PI * 2 * f + h));
    g.lineTo(1024, 288);
    g.fill();
  }
  g.fillStyle = '#e2453c';
  g.beginPath();
  g.moveTo(600, 40);
  g.lineTo(630, 78);
  g.lineTo(600, 122);
  g.lineTo(570, 78);
  g.fill();
  layar = new THREE.CanvasTexture(c);
  layar.colorSpace = THREE.SRGBColorSpace;
  layar.wrapS = THREE.RepeatWrapping;
  layar.repeat.set(0.5, 1);
  return layar;
}
const Tv: React.FC<{ k: Daya }> = ({ k }) => {
  const m = useMemo(() => new THREE.MeshBasicMaterial({ map: gambarLayar(), color: '#000' }), []);
  useEffect(() => () => m.dispose(), [m]);
  useFrame((_, dt) => {
    m.color.setScalar(0.03 + k.current * 1.05);
    if (k.current > 0.05) m.map!.offset.x = (m.map!.offset.x + Math.min(dt, 0.05) * 0.05) % 1;
  });
  return (
    <group>
      <Diam n="tv" b={() => [part(kotak(3.9, 2.35, 0.2, 0.08), '#2b2d31', { p: [0, 1.62, 0] }), part(kotak(0.5, 0.5, 0.16, 0.05), '#2b2d31', { p: [0, 0.32, -0.03] }), part(kotak(1.9, 0.1, 0.9, 0.045), '#2b2d31', { p: [0, 0.05, 0] })]} />
      <mesh material={m} position={[0, 1.65, 0.105]}><planeGeometry args={[3.62, 2.04]} /></mesh>
    </group>
  );
};
const Radio: React.FC<{ k: Daya }> = ({ k }) => {
  const s = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    s.current!.position.z = 0.44 + 0.05 * k.current * Math.sin(t.current * 34);
  });
  return (
    <group>
      <Diam n="radio" b={() => [part(kotak(2.9, 1.7, 0.85, 0.22), '#2f9a94', { p: [0, 0.95, 0] }), part(kotak(2.62, 1.42, 0.06, 0.03), '#f6efdc', { p: [0, 0.95, 0.42] }), part(kotak(1.05, 0.34, 0.05, 0.02), '#fdf9ee', { p: [0.68, 1.36, 0.45] }), part(kotak(0.03, 0.3, 0.05, 0.01), '#d9483f', { p: [0.8, 1.36, 0.47] }), ...[0.42, 0.94].map((x) => part(silinder(0.19, 0.21, 0.14), '#c98a3c', { p: [x, 0.78, 0.5], r: [Math.PI / 2, 0, 0] })), ...lekuk([[-1.1, 1.75, 0], [-1.05, 2.15, 0], [1.05, 2.15, 0], [1.1, 1.75, 0]], 0.06, '#c98a3c'), ...batang([1.2, 1.75, -0.2], [1.75, 3.05, -0.2], 0.025, '#c9d0d6'), part(bola(12, 8), '#c9d0d6', { p: [1.75, 3.05, -0.2], s: 0.06 }), ...[-1, 1].map((q) => part(kotak(0.4, 0.14, 0.7, 0.05), '#26706c', { p: [q * 0.95, 0.07, 0] }))]} />
      <group ref={s} position={[-0.66, 0.95, 0.44]}><Diam n="radio-corong" b={() => [part(cincin(0.5, 0.05, 40), '#33363b'), part(silinder(0.48, 0.16, 0.12, 36), '#4a4e54', { p: [0, 0, 0], r: [Math.PI / 2, 0, 0] }), part(bola(18, 12), '#c98a3c', { p: [0, 0, 0.05], s: [0.17, 0.17, 0.08] })]} /></group>
      <Menyala k={k} warna="#5fd06a" mati="#31533a" kuat={3} position={[1.22, 0.42, 0.47]}><sphereGeometry args={[0.06, 12, 8]} /></Menyala>
    </group>
  );
};

/* ------------------------------------------------- music */
const badanGitar = (s: number) => {
  const b = new THREE.Shape();
  b.moveTo(0, -0.92 * s);
  b.bezierCurveTo(0.95 * s, -0.95 * s, 0.98 * s, -0.12 * s, 0.52 * s, 0.05 * s);
  b.bezierCurveTo(0.42 * s, 0.14 * s, 0.68 * s, 0.34 * s, 0.6 * s, 0.62 * s);
  b.bezierCurveTo(0.5 * s, 0.98 * s, 0.1 * s, 0.86 * s, 0, 0.86 * s);
  b.bezierCurveTo(-0.1 * s, 0.86 * s, -0.5 * s, 0.98 * s, -0.6 * s, 0.62 * s);
  b.bezierCurveTo(-0.68 * s, 0.34 * s, -0.42 * s, 0.14 * s, -0.52 * s, 0.05 * s);
  b.bezierCurveTo(-0.98 * s, -0.12 * s, -0.95 * s, -0.95 * s, 0, -0.92 * s);
  return b;
};
const TALI = [-0.12, -0.072, -0.024, 0.024, 0.072, 0.12];
const Gitar: React.FC<{ k: Daya }> = ({ k }) => {
  const g = useRef<THREE.Group>(null);
  const p = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    const q = (t.current * 0.9) % 1;
    g.current!.children.forEach((c, i) => void (c.position.x = TALI[i] + 0.022 * k.current * Math.exp(-q * 2) * Math.sin(t.current * (52 + i * 9))));
    p.current!.position.x = -0.28 + 0.56 * Math.min(1, q * 4) * k.current;
    p.current!.visible = k.current > 0.05;
  });
  return (
    <group position={[0, 0.12, 0]} rotation={[-0.12, 0, 0]}>
      <Diam n="gitar" b={() => [part(new THREE.ExtrudeGeometry(badanGitar(1), { depth: 0.36, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 22 }), '#8a4a20', { p: [0, 0.98, -0.2] }), part(new THREE.ExtrudeGeometry(badanGitar(0.955), { depth: 0.03, bevelEnabled: false, curveSegments: 22 }), '#dc9a4a', { p: [0, 0.98, 0.175] }), part(silinder(0.25, 0.25, 0.02, 36), '#2c1c12', { p: [0, 1.2, 0.21], r: [Math.PI / 2, 0, 0] }), part(cincin(0.28, 0.022, 36), '#5e3216', { p: [0, 1.2, 0.21] }), part(kotak(0.6, 0.09, 0.08, 0.02), '#4a2813', { p: [0, 0.6, 0.23] }), part(kotak(0.32, 1.65, 0.12, 0.03), '#4a2813', { p: [0, 2.24, 0.17] }), ...[0, 1, 2, 3, 4, 5].map((i) => part(kotak(0.31, 0.016, 0.02, 0.006), '#e4dcc8', { p: [0, 1.62 + i * 0.25, 0.235] })), part(kotak(0.44, 0.5, 0.12, 0.05), '#8a4a20', { p: [0, 3.2, 0.12], r: [-0.12, 0, 0] }), ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => part(bola(10, 8), '#e9e4d8', { p: [s * 0.29, 3.05 + i * 0.15, 0.12], s: [0.08, 0.045, 0.045] }))), ...[-1, 1].flatMap((s) => batang([s * 0.55, 0.1, 0.1], [s * 0.35, 0.3, -0.75], 0.045, '#4a4e54')), ...batang([-0.35, 0.28, -0.7], [0.35, 0.28, -0.7], 0.045, '#4a4e54')]} />
      <group ref={g} position={[0, 1.85, 0.27]}>{TALI.map((x, i) => <mesh key={i} position-x={x}><cylinderGeometry args={[0.007 + (5 - i) * 0.0014, 0.007 + (5 - i) * 0.0014, 2.52, 5]} /><meshStandardMaterial color="#f3efe2" metalness={0.4} roughness={0.3} /></mesh>)}</group>
      <mesh ref={p} position={[0, 1.02, 0.33]} rotation={[Math.PI, 0, 0]} visible={false}><coneGeometry args={[0.13, 0.24, 3]} /><meshStandardMaterial color="#10b981" roughness={0.4} /></mesh>
    </group>
  );
};
const Gendang: React.FC<{ k: Daya }> = ({ k }) => {
  const s = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const kulit = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05) * k.current;
    s.forEach((r, i) => void (r.current!.rotation.z = (i ? -1 : 1) * (0.2 + 0.55 * Math.abs(Math.sin(t.current * 4.2 + (i * Math.PI) / 2)) * k.current)));
    kulit.current!.position.y = 2.05 + 0.03 * k.current * Math.sin(t.current * 40);
  });
  return (
    <group>
      <Diam n="gendang" b={() => [part(putar([[0.55, 0], [0.62, 0.06], [0.5, 0.5], [0.52, 0.85], [0.92, 1.45], [0.98, 1.85], [0.94, 2.02], [0, 2.02]], 44), (q) => gradasi('#7a3d18', '#b5652c', q.y / 2)), part(cincin(0.98, 0.055, 48), '#d9483f', { p: [0, 1.88, 0], r: [Math.PI / 2, 0, 0] }), part(cincin(0.6, 0.045, 40), '#d9483f', { p: [0, 0.95, 0], r: [Math.PI / 2, 0, 0] }), ...Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).flatMap((a, i) => batang([Math.cos(a) * 1, 1.86, Math.sin(a) * 1], [Math.cos(a + (i % 2 ? 0.2 : -0.2)) * 0.61, 0.97, Math.sin(a + (i % 2 ? 0.2 : -0.2)) * 0.61], 0.018, '#f3e7cc'))]} />
      <mesh ref={kulit} position={[0, 2.05, 0]} receiveShadow><cylinderGeometry args={[0.95, 0.96, 0.05, 44]} /><meshStandardMaterial color="#f5ead2" roughness={0.75} /></mesh>
      {s.map((r, i) => <group key={i} ref={r} position={[(i ? 1 : -1) * 1.5, 2.35, 0.25]}><Diam n={`tongkat${i}`} b={() => [...batang([0, 0, 0], [(i ? -1 : 1) * 1.25, -0.02, -0.1], 0.05, '#e2bd86'), part(bola(16, 12), '#e2bd86', { p: [(i ? -1 : 1) * 1.25, -0.02, -0.1], s: 0.11 })]} /></group>)}
    </group>
  );
};

/* ------------------------------------------------- sun, flame, wind */
const Panel: React.FC<{ k: Daya }> = ({ k }) => (
  <group>
    <group position={[-0.35, 1.25, 0]} rotation={[-0.75, 0, 0]}>
      <Diam n="panel" b={() => [part(kotak(3, 1.9, 0.1, 0.03), '#d9dfe3'), ...[0, 1, 2, 3].flatMap((i) => [0, 1, 2].map((j) => part(kotak(0.66, 0.54, 0.04, 0.012), (i + j) % 2 ? '#1f3f86' : '#254a98', { p: [-1.07 + i * 0.713, -0.6 + j * 0.6, 0.05] }))), ...[0, 1, 2, 3].flatMap((i) => [-0.13, 0.13].map((q) => part(kotak(0.012, 1.76, 0.01, 0.003), '#b9c7de', { p: [-1.07 + i * 0.713 + q, 0, 0.074] })))]} />
    </group>
    <Diam n="panel-kaki" b={() => [...batang([-1.3, 0.05, 0.6], [-1.3, 1.5, -0.25], 0.055, '#8b949c'), ...batang([0.6, 0.05, 0.6], [0.6, 1.5, -0.25], 0.055, '#8b949c'), ...batang([-1.3, 0.05, -0.7], [-1.3, 1.7, -0.45], 0.055, '#8b949c'), ...batang([0.6, 0.05, -0.7], [0.6, 1.7, -0.45], 0.055, '#8b949c'), ...lekuk([[0.6, 0.5, -0.4], [0.95, 0.12, -0.2], [1.35, 0.06, 0.1], [1.75, 0.16, 0.1]], 0.035, '#33363b'), part(silinder(0.3, 0.36, 0.3), '#c69a63', { p: [1.8, 0.15, 0.1] })]} />
    <Menyala k={k} warna="#ffd66b" mati="#fbf6e6" kuat={2.8} position={[1.8, 0.62, 0.1]}><sphereGeometry args={[0.3, 24, 18]} /></Menyala>
    <Lampu k={k} at={[1.8, 0.9, 0.7]} kuat={3} jauh={5} />
  </group>
);
const Kompor: React.FC<{ k: Daya }> = ({ k }) => {
  const t = useRef(0);
  const tutup = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    tutup.current!.position.y = 2.02 + 0.025 * k.current * Math.max(0, Math.sin(t.current * 19));
  });
  return (
    <group>
      <Diam n="kompor" b={() => [part(kotak(3, 0.62, 2, 0.1), '#e9edf0', { p: [0, 0.36, 0] }), part(silinder(0.5, 0.56, 0.14, 36), '#3a3d42', { p: [0, 0.72, 0] }), ...[0, 1, 2, 3].map((i) => (i * Math.PI) / 2 + 0.78).flatMap((a) => lekuk([[Math.cos(a) * 0.95, 0.68, Math.sin(a) * 0.95], [Math.cos(a) * 0.95, 1.08, Math.sin(a) * 0.95], [Math.cos(a) * 0.4, 1.08, Math.sin(a) * 0.4]], 0.04, '#33363b', 10)), part(silinder(0.2, 0.22, 0.14), '#33363b', { p: [0.95, 0.38, 1.04], r: [Math.PI / 2, 0, 0] }), part(kotak(0.05, 0.22, 0.06, 0.02), '#f0b429', { p: [0.95, 0.38, 1.13] })]} />
      {Array.from({ length: 10 }, (_, i) => (i * Math.PI) / 5).map((a, i) => <Api key={i} k={k} s={0.36} biru at={[Math.cos(a) * 0.5, 0.74, Math.sin(a) * 0.5]} />)}
      <Diam n="panci" m={LOGAM} b={() => [part(putar([[0, 1.13], [0.7, 1.13], [0.85, 1.2], [0.87, 1.6], [0.87, 1.98]], 44), '#cdd4d9'), part(cincin(0.87, 0.03, 48), '#cdd4d9', { p: [0, 1.98, 0], r: [Math.PI / 2, 0, 0] })]} />
      <Diam n="panci-gagang" b={() => [-1, 1].flatMap((s) => lekuk([[s * 0.85, 1.8, -0.18], [s * 1.12, 1.82, -0.1], [s * 1.12, 1.82, 0.1], [s * 0.85, 1.8, 0.18]], 0.05, '#33363b', 10))} />
      <group ref={tutup} position={[0, 2.02, 0]}><Diam n="panci-tutup" m={LOGAM} b={() => [part(bola(36, 14), '#d5dbdf', { s: [0.88, 0.17, 0.88] }), part(bola(14, 10), '#7d868d', { p: [0, 0.23, 0], s: 0.1 })]} /></group>
      <Uap k={k} at={[0.45, 2.1, 0.2]} s={1.2} />
      <Lampu k={k} at={[0, 1, 1.4]} kuat={6} jauh={5} warna="#7fb0ff" kedip={0.15} />
    </group>
  );
};
export const Lilin: React.FC<{ k: Daya; tinggi?: number; cahaya?: boolean }> = ({ k, tinggi = 1.7, cahaya = true }) => (
  <group>
    <Diam n="lilin-piring" b={() => [part(putar([[0, 0.02], [0.7, 0.02], [0.95, 0.14], [1, 0.26], [0.92, 0.2], [0.6, 0.12], [0, 0.12]], 44), '#7fa9c9'), ...lekuk([[0.95, 0.2, 0], [1.35, 0.32, 0], [1.3, 0.05, 0], [0.9, 0.08, 0]], 0.05, '#7fa9c9', 16)]} />
    <mesh position={[0, 0.12 + tinggi / 2, 0]} castShadow receiveShadow><cylinderGeometry args={[0.33, 0.36, tinggi, 36]} /><meshPhysicalMaterial color="#fbf3de" roughness={0.5} emissive="#ffc46b" emissiveIntensity={0.06} /></mesh>
    <mesh position={[0, 0.12 + tinggi + 0.1, 0]}><cylinderGeometry args={[0.022, 0.026, 0.22, 8]} /><meshStandardMaterial color="#3a322b" /></mesh>
    <Api k={k} s={0.72} at={[0, 0.12 + tinggi + 0.12, 0]} />
    {cahaya && <Lampu k={k} at={[0, tinggi + 0.7, 0.5]} kuat={8} jauh={8} warna="#ffb35c" kedip={0.12} />}
  </group>
);

/* ------------------------------------------------- people */
const KULIT = '#c98a5c';
const Kepala: React.FC<{ helm?: string }> = ({ helm }) => (
  <Diam n={`kepala${helm ?? ''}`} b={() => [part(bola(28, 20), KULIT, { s: [0.4, 0.42, 0.38] }), ...(helm ? [part(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), helm, { p: [0, 0.05, 0], s: [0.47, 0.46, 0.47] }), ...lekuk([[-0.4, 0.05, 0.05], [-0.28, -0.32, 0.12], [0.28, -0.32, 0.12], [0.4, 0.05, 0.05]], 0.02, '#33363b')] : [part(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), '#2b2019', { p: [0, 0.06, -0.03], r: [-0.28, 0, 0], s: [0.43, 0.42, 0.42] })]), ...[-1, 1].flatMap((s) => [part(bola(12, 8), KULIT, { p: [s * 0.39, -0.02, 0], s: [0.06, 0.09, 0.07] }), part(bola(12, 8), '#2b2019', { p: [s * 0.14, 0.02, 0.355], s: [0.042, 0.055, 0.03] }), part(bola(12, 8), '#e59a7c', { p: [s * 0.23, -0.1, 0.31], s: [0.06, 0.035, 0.03] })]), part(cincin(0.1, 0.017, 14, Math.PI), '#8c3b2c', { p: [0, -0.12, 0.36], r: [-0.2, 0, Math.PI] }), part(bola(10, 8), '#bb7d50', { p: [0, -0.05, 0.385], s: 0.04 })]} />
);
const Anggota: React.FC<{ r: React.RefObject<THREE.Group | null>; bawah: React.RefObject<THREE.Group | null>; at: V3; kaki?: boolean }> = ({ r, bawah, at, kaki }) => (
  <group ref={r} position={at}>
    <Diam n={kaki ? 'paha' : 'lengan'} b={() => (kaki ? [part(new THREE.CapsuleGeometry(0.15, 0.36, 6, 14), '#2c4a7c', { p: [0, -0.24, 0] })] : [part(new THREE.CapsuleGeometry(0.115, 0.16, 6, 12), '#d9483f', { p: [0, -0.1, 0] }), part(new THREE.CapsuleGeometry(0.085, 0.3, 6, 12), KULIT, { p: [0, -0.24, 0] })])} />
    <group ref={bawah} position={[0, kaki ? -0.5 : -0.42, 0]}>
      <Diam n={kaki ? 'betis' : 'tangan'} b={() => (kaki ? [part(new THREE.CapsuleGeometry(0.095, 0.38, 6, 12), KULIT, { p: [0, -0.22, 0] }), part(kotak(0.24, 0.17, 0.44, 0.07), '#f4f6f7', { p: [0, -0.5, 0.08] }), part(kotak(0.25, 0.05, 0.46, 0.02), '#3f8fd8', { p: [0, -0.575, 0.08] })] : [part(new THREE.CapsuleGeometry(0.078, 0.26, 6, 12), KULIT, { p: [0, -0.16, 0] }), part(bola(14, 10), KULIT, { p: [0, -0.36, 0], s: 0.115 })])} />
    </group>
  </group>
);
const useBadan = () => {
  const r = useRef<THREE.Group>(null);
  const b = useRef<THREE.Group>(null);
  return { r, b };
};
const Anak: React.FC<{ k: Daya }> = ({ k }) => {
  const [k1, k2, l1, l2] = [useBadan(), useBadan(), useBadan(), useBadan()];
  const g = useRef<THREE.Group>(null);
  const garis = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    t.current += d * 9.5 * k.current;
    const q = k.current;
    const a = Math.sin(t.current);
    [k1, k2].forEach(({ r, b }, i) => {
      const s = i ? -a : a;
      const c = Math.cos(t.current + (i ? Math.PI : 0));
      r.current!.rotation.x = -s * 0.85 * q - 0.12 * q;
      b.current!.rotation.x = q * (0.45 + 0.75 * Math.max(0, -c));
    });
    [l1, l2].forEach(({ r, b }, i) => {
      r.current!.rotation.x = (i ? -a : a) * 0.8 * q;
      r.current!.rotation.z = (i ? 1 : -1) * 0.12;
      b.current!.rotation.x = -0.15 - 1.2 * q;
    });
    g.current!.position.y = 1.12 + Math.abs(Math.cos(t.current)) * 0.12 * q;
    g.current!.rotation.x = 0.14 * q;
    // the track slides away under the feet
    garis.current!.children.forEach((c, i) => void (c.position.z = ((((i * 0.7 - t.current * 0.17) % 2.1) + 2.1) % 2.1) - 1.05));
  });
  return (
    <group rotation-y={0.75}>
      <Diam n="lintasan" m={DOF} b={() => [part(kotak(1.9, 0.12, 2.6, 0.05), '#c4603f', { p: [0, 0.06, 0] }), ...[-0.82, 0.82].map((x) => part(kotak(0.06, 0.02, 2.5, 0.008), '#ffffff', { p: [x, 0.125, 0] }))]} />
      <group ref={garis} position-y={0.127}>{[0, 1, 2].map((i) => <mesh key={i}><boxGeometry args={[0.08, 0.012, 0.36]} /><meshBasicMaterial color="#ffffff" /></mesh>)}</group>
      <group ref={g} position={[0, 1.12, 0]}>
        <Diam n="badan" b={() => [part(new THREE.CapsuleGeometry(0.31, 0.42, 8, 20), '#d9483f', { p: [0, 0.4, 0], s: [1, 1, 0.82] }), part(silinder(0.32, 0.34, 0.24), '#2c4a7c', { p: [0, 0.02, 0], s: [1, 1, 0.84] }), part(silinder(0.11, 0.12, 0.16), KULIT, { p: [0, 0.98, 0] })]} />
        <group position={[0, 1.36, 0.02]}><Kepala /></group>
        <Anggota kaki r={k1.r} bawah={k1.b} at={[-0.17, 0, 0]} />
        <Anggota kaki r={k2.r} bawah={k2.b} at={[0.17, 0, 0]} />
        <Anggota r={l1.r} bawah={l1.b} at={[0.4, 0.72, 0]} />
        <Anggota r={l2.r} bawah={l2.b} at={[-0.4, 0.72, 0]} />
      </group>
    </group>
  );
};
const RODA: V3[] = [[-0.95, 0.55, 0], [0.95, 0.55, 0]];
const Sepeda: React.FC<{ k: Daya }> = ({ k }) => {
  const [k1, k2] = [useBadan(), useBadan()];
  const ped = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05) * 5 * k.current;
    ped.current!.rotation.z = -t.current;
    // legs follow the pedals: simple two-bone reach
    [k1, k2].forEach(({ r, b }, i) => {
      const a = -t.current + (i ? Math.PI : 0);
      const [x, y] = [-0.05 + Math.cos(a) * 0.24 + 0.42, 0.55 + Math.sin(a) * 0.24 + 0.12 - 1.52];
      const d = Math.min(0.98, Math.hypot(x, y));
      const lutut = Math.PI - Math.acos(Math.max(-1, Math.min(1, (0.25 + 0.25 - d * d) / 0.5)));
      r.current!.rotation.x = -(Math.atan2(x, -y) + lutut / 2);
      b.current!.rotation.x = lutut;
    });
  });
  const W = '#36a04f';
  return (
    <group>
      <Diam n="sepeda" b={() => [...batang([-0.95, 0.55, 0], [-0.05, 0.55, 0], 0.045, W), ...batang([-0.95, 0.55, 0], [-0.42, 1.28, 0], 0.045, W), ...batang([-0.05, 0.55, 0], [-0.46, 1.42, 0], 0.05, W), ...batang([-0.05, 0.55, 0], [0.62, 1.32, 0], 0.05, W), ...batang([-0.42, 1.28, 0], [0.62, 1.32, 0], 0.05, W), ...batang([0.95, 0.55, 0], [0.56, 1.62, 0], 0.045, W), ...batang([0.56, 1.62, -0.36], [0.56, 1.62, 0.36], 0.035, '#c4cacf'), ...[-1, 1].flatMap((s) => batang([0.56, 1.62, s * 0.36], [0.38, 1.62, s * 0.4], 0.055, '#33363b')), part(bola(18, 12), '#33363b', { p: [-0.48, 1.47, 0], s: [0.28, 0.08, 0.16] })]} />
      {RODA.map((p, i) => <Putar key={i} k={k} laju={-7} at={p}><Diam n="roda" b={() => [part(cincin(0.5, 0.055, 40), '#2f3033'), part(silinder(0.07, 0.07, 0.16), '#c4cacf', { r: [Math.PI / 2, 0, 0] }), ...[0, 1, 2, 3].map((j) => part(silinder(0.011, 0.011, 0.96, 5), '#c4cacf', { r: [0, 0, (j * Math.PI) / 4] }))]} /></Putar>)}
      <group ref={ped} position={[-0.05, 0.55, 0]}><Diam n="pedal" b={() => [part(silinder(0.15, 0.15, 0.05, 20), '#c4cacf', { p: [0, 0, 0.09], r: [Math.PI / 2, 0, 0] }), ...batang([0, 0, 0.15], [0.24, 0, 0.15], 0.025, '#c4cacf'), ...batang([0, 0, -0.15], [-0.24, 0, -0.15], 0.025, '#c4cacf')]} /></group>
      <group position={[-0.47, 1.52, 0]}>
        <group rotation={[0, Math.PI / 2, 0]}>
          <Anggota kaki r={k1.r} bawah={k1.b} at={[-0.17, 0, 0]} />
          <Anggota kaki r={k2.r} bawah={k2.b} at={[0.17, 0, 0]} />
          <group rotation={[0.42, 0, 0]}>
            <Diam n="badan2" b={() => [part(new THREE.CapsuleGeometry(0.29, 0.4, 8, 20), '#f0b429', { p: [0, 0.4, 0], s: [1, 1, 0.82] }), part(silinder(0.11, 0.12, 0.16), KULIT, { p: [0, 0.95, 0] }), ...[-1, 1].flatMap((s) => pipa([[s * 0.34, 0.68, 0], [s * 0.42, 0.36, 0.32], [s * 0.34, 0.27, 0.86]], () => 0.085, (q) => (q < 0.3 ? '#f0b429' : KULIT), 16, 10))]} />
            <group position={[0, 1.33, 0.04]} rotation={[-0.42, 0, 0]}><Kepala helm="#d9483f" /></group>
          </group>
        </group>
      </group>
    </group>
  );
};

/* ------------------------------------------------- sources */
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
const Baterai: React.FC = () => (
  <group>
    {[-0.42, 0.42].map((x) => (
      <group key={x} position={[x, 0, 0]}>
        <Diam n="baterai" b={() => [part(silinder(0.36, 0.36, 1.05, 36), '#2f3338', { p: [0, 0.55, 0] }), part(silinder(0.362, 0.362, 0.62, 36), '#e0862b', { p: [0, 1.36, 0] }), part(silinder(0.3, 0.36, 0.06, 36), '#c9d0d6', { p: [0, 1.7, 0] }), part(silinder(0.13, 0.13, 0.14), '#c9d0d6', { p: [0, 1.79, 0] }), part(kotak(0.2, 0.05, 0.02, 0.008), '#ffffff', { p: [0, 1.4, 0.36] }), part(kotak(0.05, 0.2, 0.02, 0.008), '#ffffff', { p: [0, 1.4, 0.36] }), part(kotak(0.2, 0.05, 0.02, 0.008), '#ffffff', { p: [0, 0.42, 0.36] })]} />
      </group>
    ))}
  </group>
);
const Makanan: React.FC = () => (
  <Diam n="makanan" b={() => [part(putar([[0, 0.04], [0.8, 0.04], [1.2, 0.2], [1.28, 0.27], [1.15, 0.22], [0.78, 0.12], [0, 0.12]], 48), '#f7f9fa'), part(cincin(1.24, 0.03, 56), '#3f8fd8', { p: [0, 0.255, 0], r: [Math.PI / 2, 0, 0] }), part(bola(26, 16), '#fffdf4', { p: [-0.35, 0.16, -0.2], s: [0.52, 0.44, 0.48] }), part(bola(22, 10), '#ffffff', { p: [0.42, 0.17, 0.42], s: [0.44, 0.06, 0.4] }), part(bola(18, 12), '#f9b52b', { p: [0.42, 0.21, 0.42], s: [0.18, 0.12, 0.18] }), ...pipa([[0.15, 0.24, -0.72], [0.62, 0.3, -0.52], [0.92, 0.36, -0.1], [0.98, 0.44, 0.2]], (t) => 0.06 + 0.13 * Math.sin(Math.PI * (0.12 + 0.76 * t)), (t) => (t > 0.93 || t < 0.04 ? '#5b4320' : '#f7d13f'), 26, 12), ...[-0.75, -0.5, -0.25].map((x, i) => part(bola(14, 10), '#3f9a45', { p: [x, 0.2, 0.52 + (i % 2) * 0.12], s: [0.17, 0.11, 0.14] })), part(bola(16, 10), '#e2453c', { p: [-0.02, 0.22, 0.72], s: [0.17, 0.13, 0.17] })]} />
);
const gumpal = (k: number, w = '#ffffff') => ([[0, 0.2, 0.42], [-0.5, 0.05, 0.32], [0.48, 0.06, 0.34], [-0.2, 0.42, 0.32], [0.25, 0.46, 0.3], [0, -0.05, 0.36]] as V3[]).map(([a, b, r]) => part(bola(20, 14), (q) => gradasi('#c4dcef', w, q.y * 0.6 + 0.8), { p: [a * k, b * k, 0], s: [r * k, r * k * 0.88, r * k * 0.85] }));
export const Awan: React.FC<{ s?: number }> = ({ s = 1 }) => <Diam n={`awan${s}`} m={DOF} b={() => gumpal(s)} />;
const Angin: React.FC<{ k: Daya }> = ({ k }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    g.current!.children.forEach((c, i) => {
      c.position.x = 0.9 + 0.25 * k.current * Math.sin(t.current * 4 + i);
      c.scale.x = 0.55 + 0.45 * k.current;
    });
  });
  return (
    <group>
      <Diam n="angin-tiang" b={() => [part(silinder(0.55, 0.62, 0.14, 36), '#c69a63', { p: [0, 0.07, 0] }), ...batang([0, 0.1, 0], [0, 1.6, 0], 0.045, '#c9a34a')]} />
      <group position={[0, 1.95, 0]}><Awan s={1.15} /></group>
      <group ref={g} position={[0, 1.95, 0.1]}>
        {[0.42, 0.05, -0.32].map((y, i) => <Diam key={i} n={`tiup${i}`} b={() => lekuk([[0, y, 0], [0.7, y + 0.06, 0], [1.25, y, 0], [1.45, y + 0.2, 0], [1.25, y + 0.32, 0], [1.12, y + 0.2, 0]].slice(0, i === 1 ? 3 : 6) as V3[], 0.035, '#7fb6dc')} />)}
      </group>
    </group>
  );
};
const Stopkontak: React.FC = () => (
  <Diam n="stopkontak" b={() => [part(kotak(1.7, 0.18, 1.1, 0.06), '#c69a63', { p: [0, 0.09, 0] }), part(kotak(1.5, 2.1, 0.24, 0.05), '#e9e2d4', { p: [0, 1.2, -0.2] }), part(kotak(1.1, 1.1, 0.12, 0.07), '#ffffff', { p: [0, 1.35, -0.04] }), part(silinder(0.4, 0.4, 0.06, 40), '#eceff1', { p: [0, 1.35, 0.03], r: [Math.PI / 2, 0, 0] }), part(kotak(0.42, 0.5, 0.42, 0.1), '#33363b', { p: [0, 1.32, 0.26] }), ...lekuk([[0, 1.1, 0.35], [0.05, 0.6, 0.6], [0.4, 0.12, 0.7], [1.2, 0.06, 0.5], [2.2, 0.06, 0.25], [3.4, 0.06, 0.05]], 0.05, '#33363b', 40)]} />
);
const Gas: React.FC = () => (
  <Diam n="gas" b={() => [part(putar([[0, 0.16], [0.6, 0.16], [0.85, 0.42], [0.92, 0.85], [0.84, 1.28], [0.5, 1.52], [0, 1.58]], 40), (q) => gradasi('#4fae3f', '#7fd061', q.y / 1.6)), part(cincin(0.56, 0.05, 40), '#3f9434', { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0] }), part(silinder(0.56, 0.6, 0.16, 36), '#3f9434', { p: [0, 0.1, 0] }), ...[0, 1, 2].map((i) => (i * Math.PI * 2) / 3 + 0.5).flatMap((a) => batang([Math.cos(a) * 0.46, 1.45, Math.sin(a) * 0.46], [Math.cos(a) * 0.46, 1.9, Math.sin(a) * 0.46], 0.04, '#3f9434')), part(cincin(0.46, 0.05, 36), '#3f9434', { p: [0, 1.9, 0], r: [Math.PI / 2, 0, 0] }), part(silinder(0.1, 0.12, 0.3), '#c9a34a', { p: [0, 1.7, 0] }), part(kotak(0.36, 0.2, 0.26, 0.06), '#33363b', { p: [0.08, 1.88, 0] }), ...lekuk([[0.2, 1.88, 0], [0.9, 1.75, 0.2], [1.3, 0.8, 0.35], [1.9, 0.16, 0.3], [3.4, 0.14, 0.05]], 0.055, '#e0862b', 36)]} />
);
/** Three spare candles: the wax is the fuel. */
const BahanLilin: React.FC = () => <Diam n="bahan-lilin" b={() => [part(kotak(1.9, 0.16, 1.3, 0.06), '#c69a63', { p: [0, 0.08, 0] }), ...([[-0.55, 1.5, '#fbf3de'], [0, 1.9, '#f3c9b5'], [0.55, 1.2, '#fbf3de']] as const).flatMap(([x, h, c]) => [part(silinder(0.24, 0.25, h, 28), c, { p: [x, 0.16 + h / 2, 0] }), part(silinder(0.02, 0.02, 0.18, 6), '#3a322b', { p: [x, 0.24 + h, 0] })])]} />;
const Tangan: React.FC<{ k: Daya }> = ({ k }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    g.current!.rotation.z = -0.15 + 0.2 * k.current * Math.sin(t.current * 8);
  });
  return (
    <group>
      <Diam n="tangan-alas" b={() => [part(silinder(0.62, 0.7, 0.18, 36), '#c69a63', { p: [0, 0.09, 0] })]} />
      <group ref={g} position={[0, 0.3, 0]}>
        <Diam n="telapak" b={() => [part(silinder(0.36, 0.42, 0.7, 28), '#d9483f', { p: [0, 0.2, 0], s: [1, 1, 0.75] }), part(silinder(0.4, 0.4, 0.12, 28), '#ffffff', { p: [0, 0.56, 0], s: [1, 1, 0.75] }), part(kotak(0.82, 0.86, 0.36, 0.17), KULIT, { p: [0, 1.02, 0] }), ...[-0.3, -0.1, 0.1, 0.3].map((x, i) => part(new THREE.CapsuleGeometry(0.095, [0.36, 0.48, 0.46, 0.3][i], 6, 12), KULIT, { p: [x, 1.6 + [0, 0.06, 0.05, -0.04][i], 0], r: [0, 0, -x * 0.35] })), part(new THREE.CapsuleGeometry(0.105, 0.36, 6, 12), KULIT, { p: [0.52, 1.12, 0.03], r: [0, 0, -0.85] })]} />
      </group>
    </group>
  );
};
const Turbin: React.FC<{ k: Daya }> = ({ k }) => (
  <group>
    <Diam n="turbin" b={() => [part(silinder(0.5, 0.58, 0.14, 36), '#b9c1c7', { p: [0, 0.07, 0] }), part(silinder(0.075, 0.15, 2.7, 24), '#f7f9fa', { p: [0, 1.45, 0] }), part(kotak(0.26, 0.28, 0.6, 0.1), '#f7f9fa', { p: [0, 2.85, 0] })]} />
    <Putar k={k} laju={-5} at={[0, 2.86, 0.36]}><Diam n="turbin-baling" b={() => [part(bola(18, 12), '#d9483f', { s: [0.14, 0.14, 0.16] }), ...[0, 1, 2].map((i) => (i * Math.PI * 2) / 3 + 0.5).map((a) => part(bola(20, 10), (q) => (q.x > 0.72 ? '#d9483f' : '#f7f9fa'), { p: [Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0], r: [0.3, 0, a], s: [0.62, 0.095, 0.03] }))]} /></Putar>
  </group>
);

const BENTUK: Record<BendaId | 'bahan', React.FC<{ k: Daya }>> = { setrika: Setrika, kipas: Kipas, blender: Blender, lampu: LampuMeja, senter: Senter, tv: Tv, radio: Radio, gitar: Gitar, gendang: Gendang, panel: Panel, kompor: Kompor, lilin: Lilin, anak: Anak, matahari: Matahari, baterai: Baterai, makanan: Makanan, angin: Angin, stopkontak: Stopkontak, gas: Gas, tangan: Tangan, turbin: Turbin, sepeda: Sepeda, bahan: BahanLilin };
/** Middle height where its energy leaves it. */
export const TENGAH: Record<BendaId, number> = { setrika: 0.7, kipas: 1.95, blender: 1.8, lampu: 2.2, senter: 0.8, tv: 1.6, radio: 1, gitar: 1.3, gendang: 2, panel: 1.3, kompor: 1.3, lilin: 2.2, anak: 1.4, matahari: 2.15, baterai: 1.2, makanan: 0.5, angin: 1.95, stopkontak: 1.3, gas: 1.5, tangan: 1.2, turbin: 2.8, sepeda: 1.2 };
export const Benda: React.FC<{ id: BendaId | 'bahan' } & AlatProps> = ({ id, on = false, tunda }) => {
  const k = useDaya(on, tunda);
  const B = BENTUK[id];
  return <B k={k} />;
};
export const MatahariGantung: React.FC<{ on: boolean }> = ({ on }) => {
  const k = useDaya(on);
  return <Matahari k={k} tiang={0} />;
};
