import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { PbrMaterial } from '../textures';
import { canvasTexture, FONT } from './canvasTex';
import type { FieldFn } from '../../../science/field';

/* ============================================================================
 * Lab compass: brass bezel, printed dial (U/T/S/B), red-white needle on a
 * pivot under a clear glass dome (meshPhysical transmission; plain glass in
 * Balanced quality). The needle follows the horizontal component of B with
 * damped-spring physics, so it swings and settles like a real one.
 * `heading` (rad, 0 = +X, CCW from above) can be given directly instead of
 * `field`. `mini` = small, low-poly version for compass grids.
 * ========================================================================== */

let dialTex: THREE.CanvasTexture | null = null;
function dial() {
  if (dialTex) return dialTex;
  dialTex = canvasTexture(512, 512, (ctx, w) => {
    const c = w / 2;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r0 = i % 9 === 0 ? c * 0.78 : i % 3 === 0 ? c * 0.84 : c * 0.88;
      ctx.lineWidth = i % 9 === 0 ? 5 : 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.lineTo(c + Math.cos(a) * c * 0.95, c + Math.sin(a) * c * 0.95);
      ctx.stroke();
    }
    ctx.font = `800 ${w * 0.12}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // dial printed with U at −Z ("north" of the table), T east (+X), S south, B west
    const marks: Array<[string, number, string]> = [
      ['U', -Math.PI / 2, '#b91c1c'],
      ['T', 0, '#0f172a'],
      ['S', Math.PI / 2, '#0f172a'],
      ['B', Math.PI, '#0f172a'],
    ];
    for (const [t, a, col] of marks) {
      ctx.fillStyle = col;
      ctx.fillText(t, c + Math.cos(a) * c * 0.6, c + Math.sin(a) * c * 0.6);
    }
  });
  return dialTex;
}

export interface CompassProps {
  radius?: number;
  field?: FieldFn;
  heading?: number;
  mini?: boolean;
  /** glass dome (off in Balanced quality / grids) */
  glass?: boolean;
  /** report the settled heading (rad) */
  onHeading?: (h: number) => void;
}

const tmpP = new THREE.Vector3();
const tmpB = new THREE.Vector3();

export const Compass: React.FC<CompassProps & ThreeElements['group']> = ({ radius = 0.32, field, heading, mini, glass = true, onHeading, ...rest }) => {
  const g = useRef<THREE.Group>(null);
  const needle = useRef<THREE.Group>(null);
  const st = useRef({ a: Math.random() * 6, w: 0 });
  // two-coloured needle: split with a clipping-free trick (two shapes)
  const halves = useMemo(() => {
    const mk = (sign: 1 | -1) => {
      const s = new THREE.Shape();
      const L = radius * 0.8;
      s.moveTo(sign * L, 0);
      s.lineTo(0, radius * 0.1);
      s.lineTo(0, -radius * 0.1);
      s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: radius * 0.035, bevelEnabled: false });
    };
    return { n: mk(1), s: mk(-1) };
  }, [radius]);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    let target = heading;
    if (target === undefined && field && g.current) {
      g.current.getWorldPosition(tmpP);
      field(tmpP, tmpB);
      if (tmpB.x * tmpB.x + tmpB.z * tmpB.z > 1e-10) target = Math.atan2(-tmpB.z, tmpB.x);
    }
    const s = st.current;
    if (target !== undefined) {
      let d = target - s.a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      s.w += (d * 26 - s.w * 3.2) * dt; // spring + damping
    } else s.w *= 1 - dt * 2;
    s.a += s.w * dt;
    if (needle.current) needle.current.rotation.y = s.a;
    if (onHeading && Math.abs(s.w) < 0.02 && target !== undefined) onHeading(s.a);
  });
  const h = radius * 0.28;
  return (
    <group ref={g} {...rest}>
      {/* bezel */}
      <mesh castShadow receiveShadow position={[0, h / 2, 0]}>
        <cylinderGeometry args={[radius * 1.08, radius * 1.12, h, mini ? 20 : 48, 1, true]} />
        <PbrMaterial tex="brass" metalness={1} roughness={0.28} envMapIntensity={1.2} side={THREE.DoubleSide} />
      </mesh>
      <mesh receiveShadow position={[0, 0.006, 0]}>
        <cylinderGeometry args={[radius * 1.1, radius * 1.12, 0.012, mini ? 20 : 48]} />
        <PbrMaterial tex="brass" metalness={1} roughness={0.3} />
      </mesh>
      {!mini && (
        <mesh position={[0, h, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[radius * 1.08, radius * 0.045, 10, 48]} />
          <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
        </mesh>
      )}
      {/* dial */}
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[radius, mini ? 24 : 48]} />
        <meshStandardMaterial map={dial()} roughness={0.6} />
      </mesh>
      {/* needle + pivot */}
      <group ref={needle} position={[0, h * 0.55, 0]}>
        <mesh geometry={halves.n} rotation={[-Math.PI / 2, 0, 0]} castShadow>
          <meshStandardMaterial color="#dc2626" roughness={0.35} metalness={0.3} />
        </mesh>
        <mesh geometry={halves.s} rotation={[-Math.PI / 2, 0, 0]} castShadow>
          <meshStandardMaterial color="#f1f5f9" roughness={0.35} metalness={0.3} />
        </mesh>
      </group>
      <mesh position={[0, h * 0.5, 0]}>
        <cylinderGeometry args={[radius * 0.05, radius * 0.05, h * 0.3, 12]} />
        <PbrMaterial tex="brass" metalness={1} roughness={0.2} />
      </mesh>
      {/* glass */}
      {glass && !mini && (
        <mesh position={[0, h, 0]}>
          <cylinderGeometry args={[radius * 1.04, radius * 1.04, 0.01, 48]} />
          <meshPhysicalMaterial color="#ffffff" roughness={0.02} clearcoat={1} transparent opacity={0.18} depthWrite={false} envMapIntensity={1.4} />
        </mesh>
      )}
    </group>
  );
};
