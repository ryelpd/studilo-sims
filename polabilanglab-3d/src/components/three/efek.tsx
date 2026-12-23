import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { G, papan, type V3 } from './model';
import { sinar } from './alat';

/* Sparkles, a gentle bounce, and the clock that lets the garden live. */

export const bintang = (n = 5, R = 1, r = 0.46) => Array.from({ length: n * 2 }, (_, i): [number, number] => { const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2; const q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; });
const WARNA = ['#ffd94f', '#fff3b8', '#ffb84a'];
/** A burst of little stars at a point whenever `no` changes to something other than 0. */
export const Kilau: React.FC<{ at: V3; no: number; r?: number; s?: number }> = ({ at, no, r = 0.9, s = 0.12 }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(9);
  const awal = useRef(no);
  const { invalidate, camera } = useThree();
  const arah = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ a: (i / 12) * Math.PI * 2 + (i % 3) * 0.2, j: 0.75 + ((i * 0.618) % 1) * 0.45, s: 0.7 + ((i * 0.37) % 1) * 0.6 })), []);
  useEffect(() => {
    if (no === awal.current) return;
    awal.current = no;
    if (!no) return;
    t.current = 0;
    invalidate();
  }, [no, invalidate]);
  useFrame((_, dt) => {
    const o = g.current!;
    o.visible = t.current < 1;
    if (!o.visible) return;
    t.current += Math.min(dt, 0.04) / 0.95;
    const u = Math.min(1, t.current);
    const e = 1 - (1 - u) ** 3;
    o.quaternion.copy(camera.quaternion);
    o.children.forEach((c, i) => {
      const q = arah[i];
      c.position.set(Math.cos(q.a) * r * q.j * e, Math.sin(q.a) * r * q.j * e - 0.25 * u * u, 0.1);
      c.rotation.z = q.a + u * 2.4;
      c.scale.setScalar(Math.max(0.001, s * q.s * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.6));
    });
    invalidate();
  });
  return <group ref={g} position={at} visible={false}>{arah.map((_, i) => <mesh key={i} geometry={G('kilau', () => [papan(bintang(4, 1, 0.34), 0.16, 0.04, '#ffffff', {}, true)])} material={sinar(WARNA[i % 3], 1.25)} />)}</group>;
};

let terakhir = 0;
if (typeof window !== 'undefined') for (const k of ['pointerdown', 'pointermove', 'keydown']) window.addEventListener(k, () => (terakhir = performance.now()), { passive: true });
/** Keeps drawing while somebody is there; the garden rests a minute after the last touch. */
export const Hidupkan: React.FC = () => {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    terakhir = performance.now();
    const bangun = () => invalidate();
    window.addEventListener('pointerdown', bangun);
    return () => window.removeEventListener('pointerdown', bangun);
  }, [invalidate]);
  useFrame(() => {
    if (performance.now() - terakhir < 60000) invalidate();
  });
  return null;
};
/** Spring from 0 to 1 with one small overshoot, `t` in seconds. */
export const mantul = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-7 * t) * Math.cos(11 * t));
