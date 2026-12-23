import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { IkonId } from '../../math/data';
import { PapanCtx } from './kertas';
import type { Pt } from './dasar';
import { MATERIAL, geometri } from './model';
import { useKayu } from './Ruang';

/* The solid side of the data: standing boards, unit blocks, objects, tally sticks. Inside a board the page
   coordinates of `dasar` stay the same: (x, y) on the page, and the height is now towards the reader. */

const KAYU = '#d9b483';
/** A sheet and everything on it, standing upright on the table on a wooden board. */
export const Berdiri: React.FC<{ z?: number; d: number; papan: Array<{ x: number; w: number }>; children: React.ReactNode }> = ({ z = 0, d, papan, children }) => {
  const g = useRef<THREE.Group>(null);
  const kayu = useKayu(1.2, 0.4);
  return (
    <group ref={g} position={[0, d / 2 + 0.16, z]} rotation={[Math.PI / 2, 0, 0]}>
      <PapanCtx.Provider value={g}>
        {papan.map((p) => (
          <React.Fragment key={p.x}>
            <mesh position={[p.x, -0.1, 0]} castShadow receiveShadow>
              <boxGeometry args={[p.w + 0.28, 0.2, d + 0.28]} />
              <meshStandardMaterial map={kayu} color="#f4dfc2" roughness={0.75} />
            </mesh>
            {[-1, 1].map((k) => (
              <mesh key={k} position={[p.x + k * (p.w / 2 - 0.9), 0.05, d / 2 + 0.02]} castShadow receiveShadow>
                <boxGeometry args={[0.34, 1.9, 0.26]} />
                <meshStandardMaterial color={KAYU} roughness={0.75} />
              </mesh>
            ))}
          </React.Fragment>
        ))}
        {children}
      </PapanCtx.Provider>
    </group>
  );
};
/** Wood on the page: centre (x, y), size w × h, from height a to b. */
export const Kayu: React.FC<{ x: number; y: number; w: number; h: number; a?: number; b: number; warna?: string }> = ({ x, y, w, h, a = 0.04, b, warna = KAYU }) => (
  <mesh position={[x, (a + b) / 2, -y]} castShadow receiveShadow>
    <boxGeometry args={[w, b - a, h]} />
    <meshStandardMaterial color={warna} roughness={0.75} envMapIntensity={0.6} />
  </mesh>
);
/** Children grow to full size when they appear. The size is set on every frame, also when done: R3F applies the
    JSX props again when a sorted list moves its children, which would leave them at the starting size. */
export const Muncul: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [invalidate]);
  useFrame((_, dt) => {
    if (!g.current) return;
    const gerak = t.current < 1;
    t.current = Math.min(1, t.current + Math.min(dt, 0.05) / 0.22);
    const k = t.current;
    g.current.scale.setScalar(Math.max(0.01, k * (1 + 0.3 * Math.sin(k * Math.PI))));
    if (gerak) invalidate();
  });
  return <group ref={g} scale={0.01}>{children}</group>;
};
/** One block of the bar = one datum. Same size, same geometry. */
const kubus = new Map<string, THREE.BufferGeometry>();
export function geoBalok(w: number, t: number, h: number) {
  const k = [w, t, h].map((n) => n.toFixed(2)).join();
  let g = kubus.get(k);
  if (!g) kubus.set(k, (g = new RoundedBoxGeometry(w, t, h, 3, Math.min(w, t, h) * 0.14)));
  return g;
}
const cat = new Map<string, THREE.MeshPhysicalMaterial>();
export function warnaBalok(c: string) {
  let m = cat.get(c);
  if (!m) cat.set(c, (m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35, envMapIntensity: 0.7 })));
  return m;
}
const REDUP = new THREE.MeshStandardMaterial({ color: '#dedbd6', roughness: 0.9, transparent: true, opacity: 0.55 });
/** The solid object of a category, s wide or high. `hadap`: it stands on a page that itself stands upright. */
export const Benda: React.FC<{ id: IkonId; s: number; at?: [number, number, number]; hadap?: boolean; redup?: boolean }> = ({ id, s, at = [0, 0, 0], hadap, redup }) => (
  <mesh geometry={geometri(id)} material={redup ? REDUP : MATERIAL} position={at} rotation={[hadap ? -Math.PI / 2 : 0, 0, 0]} scale={s} castShadow={!redup} receiveShadow />
);
/** Object centred on a point of a standing page, its back just off the paper. */
export const BendaDi: React.FC<{ id: IkonId; at: Pt; s: number; h?: number; redup?: boolean }> = ({ id, at, s, h = 0.06, redup }) => {
  const b = geometri(id).boundingBox!;
  return <Benda id={id} s={s} hadap redup={redup} at={[at[0], h + b.max.z * s, -(at[1] - (b.max.y * s) / 2)]} />;
};
/** Tally strokes as wooden sticks. */
export const Stik: React.FC<{ r: Array<[Pt, Pt]>; tebal: number; redup?: boolean }> = ({ r, tebal, redup }) => {
  const k = r.map((s) => s.flat().map((n) => n.toFixed(2)).join()).join('|');
  const g = useMemo(() => {
    if (!r.length) return null;
    const parts = r.map(([a, b]) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const miring = Math.abs(b[0] - a[0]) > 0.02;
      const q = new THREE.CapsuleGeometry(tebal, L - tebal, 4, 8);
      q.rotateX(-Math.PI / 2); // lies along the page's y
      q.rotateY(-Math.atan2(b[0] - a[0], b[1] - a[1]));
      return q.translate((a[0] + b[0]) / 2, 0.05 + tebal * (miring ? 2.8 : 1), -(a[1] + b[1]) / 2);
    });
    return mergeGeometries(parts);
  }, [k, tebal]); // eslint-disable-line
  useEffect(() => () => void g?.dispose(), [g]);
  if (!g) return null;
  return (
    <mesh geometry={g} castShadow>
      <meshStandardMaterial color={redup ? '#dedbd6' : '#c98d4b'} roughness={0.7} />
    </mesh>
  );
};
