import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { BagianId } from '../../math/tubuh';
import { Diam, sinar } from './alat';
import { muka } from './anakModel';
import type { Rangka } from './orang';
import { G, batang, bola, cincin, gradasi, lekuk, papan, part, type Geo, type V3 } from './model';

/* What travels from a thing to a sense: light, sound waves, scent, taste, and what the skin feels. */

export type Jenis = 'cahaya' | 'bunyi' | 'aroma';
const nada = (): Geo => [part(bola(16, 12), '#7a55c4', { p: [-0.1, -0.34, 0], r: [0, 0, 0.4], s: [0.2, 0.15, 0.09] }), ...batang([0.07, -0.3, 0], [0.07, 0.4, 0], 0.036, '#7a55c4'), ...lekuk([[0.07, 0.4, 0], [0.2, 0.26, 0], [0.28, 0.06, 0]], 0.045, '#7a55c4', 12)];
const kelopakAroma = (): Geo => [papan([[0, -0.5], [0.3, -0.05], [0.24, 0.36], [0, 0.55], [-0.24, 0.36], [-0.3, -0.05]], 0.12, 0.05, (v) => gradasi('#f39cc0', '#ffe0ee', v.y + 0.5))];
const PELANGI = ['#ff5a4d', '#ffb02e', '#ffe14d', '#57d06a', '#4aa8ff', '#a374ff'];

const [A, B, C, P, N, M] = Array.from({ length: 6 }, () => new THREE.Vector3());
const Z = new THREE.Vector3(0, 0, 1);
/** `k()` 0…1 opens and closes the stream. */
export const Aliran: React.FC<{ jenis: Jenis[]; dari: () => V3 | THREE.Vector3; ke: () => V3 | THREE.Vector3; k: () => number; n?: number; s?: number; /** height of the arc */ lengkung?: number; lama?: number; /** width of the source */ sebar?: number }> = ({ jenis, dari, ke, k, n = 7, s = 1, lengkung = 0.5, lama = 2.3, sebar = 0.35 }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  const cinc = useMemo(() => Array.from({ length: n }, () => new THREE.MeshBasicMaterial({ color: '#8f6ae0', transparent: true, opacity: 0, depthWrite: false })), [n]);
  const taruh = (o: THREE.Vector3, p: V3 | THREE.Vector3) => (Array.isArray(p) ? o.set(...p) : o.copy(p));
  useFrame(({ camera }, dt) => {
    const q = k();
    t.current += Math.min(dt, 0.05);
    g.current!.visible = q > 0.01;
    if (q <= 0.01) return;
    taruh(A, dari());
    taruh(B, ke());
    C.copy(A).lerp(B, 0.5).setY((A.y + B.y) / 2 + lengkung);
    g.current!.children.forEach((c, i) => {
      const u = (t.current / lama + i / n) % 1;
      const j = jenis[i % jenis.length];
      const d = 1 - u;
      P.copy(A).multiplyScalar(d * d).addScaledVector(C, 2 * u * d).addScaledVector(B, u * u);
      const hadir = Math.min(1, u * 5) * Math.min(1, d * 5) * q;
      if (j === 'bunyi') {
        c.position.copy(P);
        N.copy(C).sub(A).multiplyScalar(d).addScaledVector(B, u).addScaledVector(C, -u).normalize();
        N.lerp(M.copy(camera.position).sub(P).normalize(), 0.5).normalize();
        c.quaternion.setFromUnitVectors(Z, N);
        c.scale.setScalar(s * (0.62 - 0.38 * u) * (0.6 + 0.4 * q));
        cinc[i].opacity = 0.9 * hadir;
        return;
      }
      const f = i * 2.4 + t.current * (j === 'aroma' ? 1.5 : 0.7);
      const l = sebar * s * d * (j === 'cahaya' ? 0.8 : 1);
      c.position.set(P.x + Math.cos(f) * l, P.y + Math.sin(f) * l * 0.8 + (j === 'aroma' ? 0.12 * s * Math.sin(u * 9 + i) : 0), P.z + Math.sin(f * 0.7) * l * 0.5);
      c.quaternion.copy(camera.quaternion);
      if (j === 'aroma') c.rotateZ(t.current * 1.6 + i);
      c.scale.setScalar(Math.max(0.0001, (j === 'aroma' ? 0.24 : 0.11) * s * hadir));
    });
  });
  return (
    <group ref={g} visible={false}>
      {Array.from({ length: n }, (_, i) => {
        const j = jenis[i % jenis.length];
        if (j === 'cahaya') return <group key={i}><mesh material={sinar(PELANGI[i % 6], 1.25)}><sphereGeometry args={[0.62, 16, 12]} /></mesh><mesh material={sinar(PELANGI[i % 6], 1.3, 0.28)}><sphereGeometry args={[1.15, 18, 12]} /></mesh></group>;
        if (j === 'bunyi') return <mesh key={i} material={cinc[i]} geometry={G('ar-cincin', () => [part(cincin(1, 0.055, 48), '#ffffff')])} />;
        return <Diam key={i} n="ar-aroma" b={kelopakAroma} bayang={false} />;
      })}
    </group>
  );
};
/** Notes that dance up from something that sings. */
export const Nada: React.FC<{ at: V3; k: () => number; s?: number; n?: number }> = ({ at, k, s = 1, n = 4 }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    const q = k();
    g.current!.visible = q > 0.01;
    g.current!.children.forEach((c, i) => {
      const u = (t.current / 2.2 + i / n) % 1;
      c.position.set((i % 2 ? 0.5 : -0.35) * u * 1.5 + 0.12 * Math.sin(u * 8 + i), u * 1.25, 0.1);
      c.rotation.z = 0.35 * Math.sin(u * 7 + i);
      c.scale.setScalar(Math.max(0.0001, 0.62 * q * Math.sin(u * Math.PI) ** 0.6));
    });
  });
  return <group ref={g} position={at} scale={s}>{Array.from({ length: n }, (_, i) => <Diam key={i} n="ar-nada" b={nada} bayang={false} />)}</group>;
};

/* ------------------------------------------------- where the parts of the body are */
const DI: Record<BagianId, [bagian: 'kepala' | 'badan' | 'buka' | 'betis' | 'kaki', kiri: V3]> = {
  kepala: ['kepala', muka(-0.02, 0.17, 0.05)], rambut: ['kepala', [0.13, 0.42, 0.09]], mata: ['kepala', muka(0.14, 0.018, 0.04)], telinga: ['kepala', [0.44, -0.035, 0.05]], hidung: ['kepala', muka(0, -0.05, 0.05)], mulut: ['kepala', muka(0, -0.165, 0.02)],
  leher: ['badan', [0, 0.925, 0.1]], bahu: ['badan', [0.29, 0.79, 0.06]], tangan: ['buka', [0, 0.0, 0.04]], jari: ['buka', [0, -0.135, 0.04]], lutut: ['betis', [0, 0.0, 0.085]], kaki: ['kaki', [0, 0.0, 0.17]],
};
/** World place of a part of somebody drawn by `Tokoh` (size `s`, standing at height `y`). `sisi`: 0 = the side at the right of the picture. */
export function titikBagian(r: Rangka, b: BagianId, s: number, y: number, sisi: 0 | 1, out: THREE.Vector3) {
  const [n, [x, q, z]] = DI[b];
  const m = n === 'kepala' ? r.kepala : n === 'badan' ? r.m.badan : r.m[`${n}${sisi}`];
  out.set(sisi && (n === 'kepala' || n === 'badan') ? -x : x, q, z).applyMatrix4(m).multiplyScalar(s);
  out.y += y;
  return out;
}
/** A soft light on the part of the body that is at work. */
export const Pijar: React.FC<{ di: (o: THREE.Vector3) => void; k: () => number; warna?: string; r?: number }> = ({ di, k, warna = '#ffc93c', r = 0.16 }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame(({ camera }, dt) => {
    t.current += Math.min(dt, 0.05);
    const o = g.current!;
    const q = k();
    o.visible = q > 0.01;
    di(o.position);
    o.quaternion.copy(camera.quaternion);
    o.position.addScaledVector(N.copy(camera.position).sub(o.position).normalize(), 0.25);
    const u = 0.5 + 0.5 * Math.sin(t.current * 4);
    o.children[0].scale.setScalar(r * q * (1.15 + 0.12 * u));
    o.children[1].scale.setScalar(r * q * (1.5 + 0.6 * u));
  });
  return <group ref={g}><mesh material={sinar(warna, 1.2)}><torusGeometry args={[1, 0.17, 12, 44]} /></mesh><mesh material={sinar(warna, 1.15, 0.38)}><torusGeometry args={[1, 0.08, 10, 44]} /></mesh></group>;
};
