import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeElements } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../textures';
import { canvasTexture, FONT } from './canvasTex';

/* ============================================================================
 * Analog centre-zero galvanometer (PRD M3): bakelite case, printed arc scale
 * −10…0…+10, black needle with damped-spring physics, glass window, brass
 * binding posts (+ red, − black). `value` in −1…1 (full scale). The front
 * faces +Z; origin = bottom centre.
 * ========================================================================== */

export interface GalvanometerProps {
  value: number;
  title?: string;
  unit?: string;
  /** −max … +max printed on the scale */
  max?: number;
  zeroCenter?: boolean;
  width?: number;
}

function scaleTex(title: string, unit: string, max: number, zeroCenter: boolean) {
  return canvasTexture(1024, 640, (ctx, w, h) => {
    ctx.fillStyle = '#fbfaf6';
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h * 0.95;
    const R = h * 0.78;
    const a0 = -Math.PI * 0.78;
    const a1 = -Math.PI * 0.22;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, R, a0, a1);
    ctx.stroke();
    const n = 20;
    ctx.font = `700 ${h * 0.07}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      const major = i % 5 === 0;
      const r0 = R - (major ? h * 0.08 : h * 0.045);
      ctx.lineWidth = major ? 5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.stroke();
      if (major) {
        const v = zeroCenter ? -max + (2 * max * i) / n : (max * i) / n;
        ctx.fillStyle = v === 0 ? '#b91c1c' : '#0f172a';
        ctx.fillText(String(Math.round(v)), cx + Math.cos(a) * (R - h * 0.15), cy + Math.sin(a) * (R - h * 0.15));
      }
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = `800 ${h * 0.08}px ${FONT}`;
    ctx.fillText(title, cx, h * 0.5);
    ctx.fillStyle = '#64748b';
    ctx.font = `600 ${h * 0.06}px ${FONT}`;
    ctx.fillText(unit, cx, h * 0.62);
  });
}

export const Galvanometer: React.FC<GalvanometerProps & ThreeElements['group']> = ({ value, title = 'GALVANOMETER', unit = 'µA', max = 10, zeroCenter = true, width = 1.1, ...rest }) => {
  const W = width;
  const H = W * 0.7;
  const D = W * 0.42;
  const tex = useMemo(() => scaleTex(title, unit, max, zeroCenter), [title, unit, max, zeroCenter]);
  const needle = useRef<THREE.Group>(null);
  const st = useRef({ a: 0, w: 0 });
  const span = Math.PI * 0.56;
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const v = Math.max(-1.08, Math.min(1.08, value));
    const target = zeroCenter ? -v * (span / 2) : span / 2 - Math.max(0, v) * span;
    const s = st.current;
    s.w += ((target - s.a) * 70 - s.w * 9) * dt;
    s.a += s.w * dt;
    if (needle.current) needle.current.rotation.z = s.a;
  });
  const faceW = W * 0.82;
  const faceH = faceW * (640 / 1024);
  return (
    <group {...rest}>
      <RoundedBox args={[W, H, D]} radius={0.04} smoothness={3} position={[0, H / 2, 0]} castShadow receiveShadow>
        <PbrMaterial tex="bakelite" roughness={0.55} metalness={0.05} repeat={[1.5, 1]} />
      </RoundedBox>
      {/* scale plate */}
      <mesh position={[0, H * 0.58, D / 2 + 0.003]}>
        <planeGeometry args={[faceW, faceH]} />
        <meshStandardMaterial map={tex} roughness={0.5} />
      </mesh>
      {/* needle: pivot near bottom of the plate */}
      <group ref={needle} position={[0, H * 0.58 - faceH / 2 + faceH * 0.05, D / 2 + 0.012]}>
        <mesh position={[0, faceH * 0.38, 0]}>
          <boxGeometry args={[0.012, faceH * 0.78, 0.004]} />
          <meshStandardMaterial color="#111827" roughness={0.4} />
        </mesh>
        <mesh position={[0, faceH * 0.78, 0]}>
          <boxGeometry args={[0.006, faceH * 0.06, 0.004]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.4} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.02, 20]} />
          <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
        </mesh>
      </group>
      {/* glass window */}
      <mesh position={[0, H * 0.58, D / 2 + 0.03]}>
        <planeGeometry args={[faceW + 0.02, faceH + 0.02]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.03} transparent opacity={0.12} clearcoat={1} envMapIntensity={1.5} />
      </mesh>
      {/* binding posts */}
      {[
        [-W * 0.3, '#b91c1c'],
        [W * 0.3, '#111827'],
      ].map(([x, col]) => (
        <group key={String(x)} position={[x as number, H * 0.14, D / 2 + 0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.05, 0.055, 0.08, 20]} />
            <meshStandardMaterial color={col as string} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.06, 14]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
