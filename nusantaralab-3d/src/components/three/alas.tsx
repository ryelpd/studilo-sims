import React, { useRef } from 'react';
import type * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useKayu } from './Ruang';

/* Wooden bases and the spring with which things appear. */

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
