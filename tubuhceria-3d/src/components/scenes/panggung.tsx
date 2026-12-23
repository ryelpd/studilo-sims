import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { BagianId } from '../../math/tubuh';
import { sinar } from '../three/alat';
import { Sentuh } from '../three/adegan';
import { ketukan } from '../three/kertas';
import { gradasi, kotak, lekuk, papan, part, putar, silinder, type Geo, type V3 } from '../three/model';
import { titikBagian } from '../three/arus';
import type { Pose, Rangka } from '../three/orang';
import { antara } from '../three/tokoh';

/* What the four scenes share: the round stage, movements without jumps, and the points on the body. */

/** Round wooden stage with a paper top. `r` = radius. */
export const panggung = (r: number) => (): Geo => [
  part(putar([[0, 0], [r + 0.06, 0], [r + 0.1, 0.05], [r + 0.1, 0.13], [r + 0.02, 0.17], [r, 0.18], [r, 0.33], [r - 0.05, 0.38], [0, 0.38]], 96), (v) => (v.y < 0.175 ? '#a8713c' : v.y < 0.36 ? (Math.floor((Math.atan2(v.z, v.x) / Math.PI + 1) * 24) % 2 ? '#e3b36c' : '#d9a55c') : Math.hypot(v.x, v.z) > r - 0.16 ? '#f0c98c' : '#fbf8f0')),
  ...Array.from({ length: 2 }, (_, i) => part(new THREE.TorusGeometry(r - 0.36 - i * 0.12, 0.012, 6, 90), '#9fb9d8', { p: [0, 0.382, 0], r: [Math.PI / 2, 0, 0] })),
];
export const PANGGUNG_Y = 0.38;
/** From one movement to the next without a jump: `kunci` names the movement. */
export function useGerak(mau: () => Pose, kunci: () => string, cepat = 2.7): () => Pose {
  const o = useRef<{ k: number; kunci: string; lama: Pose; kini: Pose }>({ k: 1, kunci: '', lama: {}, kini: {} });
  const l = useRef(0);
  useFrame((_, dt) => void (l.current = Math.min(dt, 0.05)), -4);
  return () => {
    const s = o.current;
    const n = kunci();
    if (s.kunci !== n) [s.k, s.lama, s.kunci] = [s.kunci ? 0 : 1, s.kini, n];
    s.k = Math.min(1, s.k + l.current * cepat);
    const m = mau();
    s.kini = s.k < 1 ? antara(s.lama, m, s.k * s.k * (3 - 2 * s.k)) : m;
    return s.kini;
  };
}
const [V, N] = [new THREE.Vector3(), new THREE.Vector3()];
/** Soft pulsing point on the skin that asks to be touched. */
export const Titik: React.FC<{ di: (o: THREE.Vector3) => void; k: () => number; r: number; warna?: string }> = ({ di, k, r, warna = '#ffc22e' }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(r * 9);
  useFrame(({ camera }, dt) => {
    t.current += Math.min(dt, 0.05);
    const o = g.current!;
    const q = k();
    o.visible = q > 0.02;
    if (!o.visible) return;
    di(o.position);
    o.quaternion.copy(camera.quaternion);
    o.position.addScaledVector(N.copy(camera.position).sub(o.position).normalize(), 0.16);
    const u = (t.current * 0.75) % 1;
    o.children[0].scale.setScalar(r * q * (0.92 + 0.1 * Math.sin(t.current * 4.7)));
    o.children[1].scale.setScalar(r * q * 1.32);
    o.children[2].scale.setScalar(r * q * (1.3 + 1.1 * u));
    o.children[2].visible = u < 0.85;
  });
  return (
    <group ref={g} visible={false}>
      <mesh material={sinar(warna, 1.12)} position={[0, 0, 0.02]}><circleGeometry args={[1, 28]} /></mesh>
      <mesh material={sinar('#ffffff', 1.05)}><circleGeometry args={[1, 28]} /></mesh>
      <mesh material={sinar(warna, 1.1, 0.42)}><ringGeometry args={[0.86, 1, 40]} /></mesh>
    </group>
  );
};
/** Catches the finger anywhere on the child and finds the part that lies nearest on the screen. */
export const SentuhTubuh: React.FC<{ r: Rangka; s: number; y: number; at: V3; w: number; h: number; bagian: Array<[BagianId, 0 | 1]>; onKetuk: (b: BagianId) => void }> = ({ r, s, y, at, w, h, bagian, onKetuk }) => {
  const { camera, size } = useThree();
  const cari = (p: THREE.Vector3) => {
    N.copy(p).project(camera);
    const [px, py] = [N.x * size.width, N.y * size.height];
    let [d, out] = [1e9, bagian[0][0]];
    for (const [b, i] of bagian) {
      titikBagian(r, b, s, y, i, V).project(camera);
      const l = Math.hypot(V.x * size.width - px, V.y * size.height - py);
      if (l < d) [d, out] = [l, b];
    }
    onKetuk(out);
  };
  return <Sentuh w={w} h={h} d={1.1} position={at} {...ketukan((e) => cari(e.point))} />;
};
/** A line from a card to a part of the body, with a round end; follows when the child moves. */
export const Garis: React.FC<{ dari: (o: THREE.Vector3) => void; ke: (o: THREE.Vector3) => void; k?: () => number; warna?: string; tebal?: number }> = ({ dari, ke, k = () => 1, warna = '#26477d', tebal = 0.028 }) => {
  const [b, u] = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const [a, c] = useMemo(() => [new THREE.Vector3(), new THREE.Vector3()], []);
  useFrame(({ camera }) => {
    const q = k();
    b.current!.visible = u.current!.visible = q > 0.02;
    if (q <= 0.02) return;
    dari(a);
    ke(c);
    // in front of the body, never through it
    c.addScaledVector(N.copy(camera.position).sub(c).normalize(), 0.14);
    c.lerp(a, 1 - q);
    const l = a.distanceTo(c);
    b.current!.position.copy(a).lerp(c, 0.5);
    b.current!.quaternion.setFromUnitVectors(V.set(0, 1, 0), N.copy(c).sub(a).normalize());
    b.current!.scale.set(tebal, l, tebal);
    u.current!.position.copy(c);
    u.current!.scale.setScalar(tebal * 3.1);
  });
  return <><mesh ref={b} material={sinar(warna, 1)}><cylinderGeometry args={[1, 1, 1, 10]} /></mesh><mesh ref={u} material={sinar(warna, 1)}><sphereGeometry args={[1, 18, 14]} /></mesh></>;
};
/** Letter block of light wood; the letter is printed on its face. */
export const kubusHuruf = (): Geo => [part(kotak(0.74, 0.8, 0.26, 0.09), (v) => (Math.abs(v.z) > 0.118 ? '#fffaf0' : gradasi('#dba25a', '#efc684', v.y + 0.5)))];
/** Standing frame for a sheet of paper, foot at y = 0. */
export const bingkaiKertas = (w: number, h: number) => (): Geo => [
  part(kotak(w + 0.3, h + 0.3, 0.1, 0.05), '#c48c4c', { p: [0, h / 2 + 0.32, -0.06] }), part(kotak(w + 0.02, h + 0.02, 0.06, 0.02), '#ffffff', { p: [0, h / 2 + 0.32, 0.0] }),
  ...[-1, 1].flatMap((s) => [part(kotak(0.2, 0.2, 1.3, 0.06), '#a8713c', { p: [s * (w / 2 - 0.45), 0.1, 0] }), ...lekuk([[s * (w / 2 - 0.45), 0.15, -0.55], [s * (w / 2 - 0.45), h * 0.4, -0.12]], 0.05, '#a8713c', 4)]),
];
export const bintangKecil = (): Geo => [papan([[0, 0.5], [0.15, 0.18], [0.48, 0.15], [0.23, -0.07], [0.3, -0.4], [0, -0.22], [-0.3, -0.4], [-0.23, -0.07], [-0.48, 0.15], [-0.15, 0.18]], 0.1, 0.03, '#ffc93c')];
/** Wooden shelf step: `w` wide, `h` high. */
export const undak = (w: number, h: number, d: number) => (): Geo => [part(kotak(w, 0.12, d, 0.04), '#e3b97c', { p: [0, h - 0.06, 0] }), part(kotak(w - 0.12, h - 0.1, d - 0.12, 0.03), (v) => gradasi('#b98146', '#cb9557', v.y / h + 0.5), { p: [0, (h - 0.1) / 2, 0] }), ...[-1, 1].map((s) => part(silinder(0.05, 0.05, 0.03, 14), '#8a5a2c', { p: [s * (w / 2 - 0.3), h * 0.5, d / 2 - 0.05], r: [Math.PI / 2, 0, 0] }))];
