import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { LabLabel } from '../LabLabel';

type V3 = [number, number, number];

let shadowTex: THREE.CanvasTexture | null = null;
function getShadowTexture(): THREE.CanvasTexture {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(15,23,42,0.42)');
  grad.addColorStop(0.55, 'rgba(15,23,42,0.16)');
  grad.addColorStop(1, 'rgba(15,23,42,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  shadowTex = new THREE.CanvasTexture(c);
  return shadowTex;
}

/** Soft blurred contact shadow under an object (no real-time shadows on Chromebooks). */
export const SoftShadow: React.FC<{ w: number; d: number; opacity?: number }> = ({ w, d, opacity = 0.75 }) => {
  const map = useMemo(getShadowTexture, []);
  return (
    <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} opacity={opacity} />
    </mesh>
  );
};

/** Dimension line with end ticks and a label (engineering-drawing style). */
export const Dim: React.FC<{
  a: V3;
  b: V3;
  tick: V3;
  label: string;
  labelOffset: V3;
  color?: string;
}> = ({ a, b, tick, label, labelOffset, color = '#475569' }) => {
  const pa = new THREE.Vector3(...a);
  const pb = new THREE.Vector3(...b);
  const t = new THREE.Vector3(...tick);
  const mid = pa.clone().add(pb).multiplyScalar(0.5).add(new THREE.Vector3(...labelOffset));
  return (
    <group>
      <Line points={[pa, pb]} color={color} lineWidth={1.8} />
      <Line points={[pa.clone().sub(t), pa.clone().add(t)]} color={color} lineWidth={1.8} />
      <Line points={[pb.clone().sub(t), pb.clone().add(t)]} color={color} lineWidth={1.8} />
      <LabLabel position={[mid.x, mid.y, mid.z]} text={label} color={color} fontSize={0.15} />
    </group>
  );
};

/** Thin dashed helper line (projection guides). */
export const Guide: React.FC<{ a: V3; b: V3; color?: string }> = ({ a, b, color = '#94a3b8' }) => (
  <Line
    points={[new THREE.Vector3(...a), new THREE.Vector3(...b)]}
    color={color}
    lineWidth={1.1}
    dashed
    dashSize={0.06}
    gapSize={0.05}
  />
);

/** Tennis-ball seam: classic two-lobe curve projected on the sphere, as a real tube. */
export function makeTennisSeam(radius: number): THREE.TubeGeometry {
  const a = 0.75;
  const b = 0.25;
  const c = 2 * Math.sqrt(a * b);
  const pts = Array.from({ length: 160 }, (_, i) => {
    const t = (i / 160) * Math.PI * 2;
    return new THREE.Vector3(
      a * Math.cos(t) + b * Math.cos(3 * t),
      c * Math.sin(2 * t),
      a * Math.sin(t) - b * Math.sin(3 * t),
    )
      .normalize()
      .multiplyScalar(radius * 1.003);
  });
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.TubeGeometry(curve, 220, radius * 0.028, 6, true);
}
