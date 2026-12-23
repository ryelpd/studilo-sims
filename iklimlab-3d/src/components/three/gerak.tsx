import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { V3 } from './model';

/* Motion helpers: everything is drawn on demand, so whoever moves asks for the next frame. */

export type Daya = React.RefObject<number>;
/** Eased 0…1 switch that starts `tunda` seconds after `on`; keeps drawing while it is not at rest. */
export function useDaya(on: boolean, tunda = 0, laju = 3) {
  const k = useRef(0);
  const t = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    t.current = 0;
    invalidate();
  }, [on, invalidate]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    t.current += dt;
    const ke = on && t.current >= tunda ? 1 : 0;
    k.current += (ke - k.current) * (1 - Math.exp(-dt * laju));
    if (!on && k.current < 0.004) k.current = 0;
    if (on || k.current > 0) invalidate();
  }, -1);
  return k;
}

/** Eases a ref towards a number and keeps drawing while it differs or while `hidup`. */
export function useMenuju(ke: number, laju = 3) {
  const k = useRef(ke);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [ke, invalidate]);
  useFrame((_, dt) => {
    k.current += (ke - k.current) * (1 - Math.exp(-Math.min(dt, 0.05) * laju));
    if (Math.abs(ke - k.current) < 0.002) k.current = ke;
    if (k.current !== ke || ke !== 0) invalidate();
  }, -1);
  return k;
}

/** The one "driver" of a scene: runs before the drawing, as long as it returns true or something in `deps` changes. */
export function useLaju(langkah: (dt: number) => boolean | void, deps: unknown[]) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), deps); // eslint-disable-line
  useFrame((_, raw) => {
    if (langkah(Math.min(raw, 0.04))) invalidate();
  }, -1);
}
export const halus = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export const dekat = (k: number, ke: number, dt: number, laju: number) => (Math.abs(ke - k) < 0.0015 ? ke : k + (ke - k) * (1 - Math.exp(-dt * laju)));
const [A, B, Y] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
/** Lays a unit cylinder (height 1, radius 1) between two points. */
export function antara(m: THREE.Object3D, a: V3, b: V3, r: number) {
  A.set(...a);
  B.set(...b).sub(A);
  const l = B.length() || 1e-4;
  m.position.copy(A).addScaledVector(B, 0.5);
  m.quaternion.setFromUnitVectors(Y, B.divideScalar(l));
  m.scale.set(r, l, r);
}
/** The same driver for a scene component itself: it has to sit inside the canvas. */
export const Detak = ({ f, d }: { f: (dt: number) => boolean | void; d: unknown[] }) => {
  useLaju(f, d);
  return null;
};
