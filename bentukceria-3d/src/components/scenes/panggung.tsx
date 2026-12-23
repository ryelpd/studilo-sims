import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Diam, sinar } from '../three/alat';
import { Cetak } from '../three/adegan';
import { type Bawa } from '../three/bawa';
import { G, bola, gradasi, kotak, lekuk, papan, part, silinder, type Geo, type V3 } from '../three/model';
import { type Pt } from '../../math/bentuk';
import { diDepan } from './cetakan';

/* What the four scenes share: standing boards, glowing outlines, shadows and dashed lines of the shapes. */

const RAD = Math.PI / 180;
export const rad = (d: number) => d * RAD;
/** Standing frame for a sheet of paper, foot at y = 0. */
export const bingkaiKertas = (w: number, h: number) => (): Geo => [
  part(kotak(w + 0.3, h + 0.3, 0.1, 0.05), '#c48c4c', { p: [0, h / 2 + 0.32, -0.06] }), part(kotak(w + 0.02, h + 0.02, 0.06, 0.02), '#ffffff', { p: [0, h / 2 + 0.32, 0.0] }),
  ...[-1, 1].flatMap((s) => [part(kotak(0.2, 0.2, 1.3, 0.06), '#a8713c', { p: [s * (w / 2 - 0.45), 0.1, 0] }), ...lekuk([[s * (w / 2 - 0.45), 0.15, -0.55], [s * (w / 2 - 0.45), h * 0.4, -0.12]], 0.05, '#a8713c', 4)]),
];
export const bintangKecil = (): Geo => [papan([[0, 0.5], [0.15, 0.18], [0.48, 0.15], [0.23, -0.07], [0.3, -0.4], [0, -0.22], [-0.3, -0.4], [-0.23, -0.07], [-0.48, 0.15], [-0.15, 0.18]], 0.1, 0.03, '#ffc93c')];
/** Wooden shelf step: `w` wide, `h` high. */
export const undak = (w: number, h: number, d: number) => (): Geo => [part(kotak(w, 0.12, d, 0.04), '#e3b97c', { p: [0, h - 0.06, 0] }), part(kotak(w - 0.12, h - 0.1, d - 0.12, 0.03), (v) => gradasi('#b98146', '#cb9557', v.y / h + 0.5), { p: [0, (h - 0.1) / 2, 0] }), ...[-1, 1].map((s) => part(silinder(0.05, 0.05, 0.03, 14), '#8a5a2c', { p: [s * (w / 2 - 0.3), h * 0.5, d / 2 - 0.05], r: [Math.PI / 2, 0, 0] }))];

/** Standing magnet board with its sheet; foot at y = 0. */
export const PapanMagnet: React.FC<{ w: number; h: number; z: number; titik?: boolean; judul?: string }> = ({ w, h, z, titik, judul }) => (
  <group position={[0, 0, z]}>
    <Diam n={`pm-${w}x${h}`} b={bingkaiKertas(w, h)} />
    <Cetak w={w} h={h} p={150} position={[0, h / 2 + 0.32, 0.036]} deps={[w, h, titik]} gambar={(g, W, H, P) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, W, H);
      if (titik) {
        g.fillStyle = '#d3dae4';
        for (let x = (W / 2) % (0.43 * P); x < W; x += 0.43 * P) for (let y = (H / 2) % (0.43 * P); y < H; y += 0.43 * P) { g.beginPath(); g.arc(x, y, 0.022 * P, 0, 7); g.fill(); }
      }
    }} />
    {judul && <TidakDifoto>
      <Cetak w={4.4} h={0.9} p={150} bening position={[-w / 2 + 2.35, h + 0.32 - 0.5, 0.042]} deps={[judul]} gambar={(g, W, H, P) => { g.clearRect(0, 0, W, H); g.font = `700 ${0.5 * P}px Kalam, cursive`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#222120'; g.fillText(judul, 0.2 * P, H / 2); }} />
    </TidakDifoto>}
  </group>
);
const sisi = () => [part(new THREE.CylinderGeometry(1, 1, 1, 12), '#ffffff', { r: [0, 0, Math.PI / 2] })];
const ujung = () => [part(bola(16, 12), '#ffffff')];
/** Straight bar from a to b in the plane of the shape. */
export const Batang: React.FC<{ a: Pt; b: Pt; r: number; m: THREE.Material }> = ({ a, b, r, m }) => <mesh geometry={G('gr-sisi', sisi)} material={m} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]} rotation={[0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])]} scale={[Math.hypot(b[0] - a[0], b[1] - a[1]), r, r]} />;
export const Butir3: React.FC<{ p: Pt; r: number; m: THREE.Material }> = ({ p, r, m }) => <mesh geometry={G('gr-ujung', ujung)} material={m} position={[p[0], p[1], 0]} scale={r} />;
/** Closed glowing line around a shape. */
export const Tepi: React.FC<{ p: Pt[]; r?: number; warna: string; terang?: number }> = ({ p, r = 0.035, warna, terang = 1.1 }) => {
  const m = sinar(warna, terang);
  const g = useMemo(() => new THREE.TubeGeometry(p.reduce((c, q, i) => { const w = p[(i + 1) % p.length]; c.add(new THREE.LineCurve3(new THREE.Vector3(q[0], q[1], 0), new THREE.Vector3(w[0], w[1], 0))); return c; }, new THREE.CurvePath<THREE.Vector3>()), Math.max(64, p.length * 2), r, 8, false), [p, r]);
  useEffect(() => () => g.dispose(), [g]);
  return p.length > 8 ? <mesh geometry={g} material={m} /> : <>{p.map((q, i) => <React.Fragment key={i}><Batang a={q} b={p[(i + 1) % p.length]} r={r} m={m} /><Butir3 p={q} r={r} m={m} /></React.Fragment>)}</>;
};
/** Appears with a small growth. */
export const Muncul: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame(({ invalidate }, dt) => {
    if (t.current >= 1) return;
    t.current = Math.min(1, t.current + Math.min(dt, 0.05) * 3.4);
    g.current!.scale.setScalar(Math.max(0.01, 1 + 1.9 * (t.current - 1) ** 3 + 0.9 * (t.current - 1) ** 2));
    invalidate();
  });
  return <group ref={g} scale={0.01}>{children}</group>;
};

/** Slanted board on which pieces lie facing the child. `y`, `z` = its middle. */
export const Lereng: React.FC<{ w: number; d: number; z: number; y: number; miring: number }> = ({ w, d, z, y, miring }) => (
  <Diam n={`lr-${w}x${d}`} b={() => [
    part(kotak(w, 0.14, d, 0.05), '#e3b97c', { p: [0, y, z], r: [miring, 0, 0] }), part(kotak(w - 0.3, 0.02, d - 0.34, 0.008), '#fdfcf8', { p: [0, y + Math.cos(miring) * 0.072, z + Math.sin(miring) * 0.072], r: [miring, 0, 0] }),
    part(kotak(w, 0.26, 0.12, 0.04), '#c08a4c', { p: [0, y - Math.sin(miring) * (d / 2) + 0.07, z + Math.cos(miring) * (d / 2)], r: [miring, 0, 0] }),
    ...[-1, 1].map((s) => part(kotak(0.18, y + Math.sin(miring) * (d / 2) - 0.12, 0.2, 0.05), '#a8713c', { p: [s * (w / 2 - 0.5), (y + Math.sin(miring) * (d / 2) - 0.12) / 2, z - Math.cos(miring) * (d / 2) + 0.2] })),
  ]} />
);
/** Point (u to the right, v up the slope) on such a board, `naik` above its surface. */
export const bersandar = ([u, v]: Pt, [x, y, z]: V3, miring: number, naik: number): V3 => [x + u, y + Math.sin(miring) * v + Math.cos(miring) * naik, z - Math.cos(miring) * v + Math.sin(miring) * naik];
/** Things in front of the board that stay out of the photo. */
export const TidakDifoto: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const g = useRef<THREE.Group>(null);
  useEffect(() => { const o = g.current!; diDepan.add(o); return () => void diDepan.delete(o); }, []);
  return <group ref={g}>{children}</group>;
};
/** Resting place of a piece on the slanted board: stays put for the finger when the piece itself is lifted. */
export const Zona: React.FC<{ id: string; b: Bawa; at: V3; w: number; d: number; miring: number }> = ({ id, b, at, w, d, miring }) => (
  <mesh position={at} rotation={[miring - Math.PI / 2, 0, 0]} onPointerDown={(e) => b.mulai(e, id)} onClick={(e) => e.stopPropagation()} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}>
    <planeGeometry args={[w, d]} />
    <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
  </mesh>
);
