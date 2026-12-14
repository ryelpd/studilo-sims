import React, { useMemo } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { PbrMaterial } from '../textures';

/* ============================================================================
 * Enamelled copper wire models.
 *  - <Coil>: a solenoid as a real helix tube (polished copper, clear enamel
 *    coat). Visual turns are capped (`visualTurns`) — the physics uses the
 *    real N. Axis = local +X, centred at origin.
 *  - <Wire>: a smooth copper (or insulated) wire along any points.
 *  - <CoilBlock>: a dense multi-layer winding shown as a textured cylinder
 *    (transformer / dynamo windings) — cheap for many turns.
 * ========================================================================== */

export interface CoilProps {
  radius?: number;
  length?: number;
  visualTurns?: number;
  wire?: number;
  /** highlight current flow (emissive warm glow) */
  glow?: number;
}

export const Coil: React.FC<CoilProps & ThreeElements['group']> = ({ radius = 0.35, length = 1.2, visualTurns = 18, wire = 0.025, glow = 0, ...rest }) => {
  const geom = useMemo(() => {
    const n = Math.max(2, Math.round(visualTurns * 28));
    const pts = Array.from({ length: n + 1 }, (_, i) => {
      const f = i / n;
      const t = f * visualTurns * Math.PI * 2;
      return new THREE.Vector3((f - 0.5) * length, Math.cos(t) * radius, Math.sin(t) * radius);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, wire, 8, false);
  }, [radius, length, visualTurns, wire]);
  return (
    <group {...rest}>
      <mesh geometry={geom} castShadow receiveShadow>
        <PbrMaterial tex="copper" metalness={1} roughness={0.22} clearcoat={0.8} clearcoatRoughness={0.1} color="#ffd2b8" emissive="#ff7a1a" emissiveIntensity={glow * 0.6} envMapIntensity={1.3} />
      </mesh>
    </group>
  );
};

export const Wire: React.FC<{ points: Array<[number, number, number]>; radius?: number; color?: string; insulated?: boolean; tension?: number }> = ({ points, radius = 0.018, color = '#b91c1c', insulated = true, tension = 0.5 }) => {
  const geom = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
      false,
      'catmullrom',
      tension,
    );
    return new THREE.TubeGeometry(curve, Math.max(16, points.length * 16), radius, 8, false);
  }, [points, radius, tension]);
  return (
    <mesh geometry={geom} castShadow>
      {insulated ? <meshPhysicalMaterial color={color} roughness={0.38} clearcoat={0.6} clearcoatRoughness={0.3} /> : <PbrMaterial tex="copper" metalness={1} roughness={0.25} color="#ffd2b8" />}
    </mesh>
  );
};

export const CoilBlock: React.FC<{ radius: number; inner?: number; length: number; turnsLook?: number; glow?: number } & ThreeElements['group']> = ({ radius, inner, length, turnsLook = 30, glow = 0, ...rest }) => (
  <group {...rest}>
    <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
      <cylinderGeometry args={[radius, radius, length, 48, 1, inner !== undefined]} />
      <PbrMaterial tex="copper_coil" repeat={[3, turnsLook / 12]} metalness={0.9} roughness={0.28} clearcoat={0.9} clearcoatRoughness={0.12} emissive="#ff7a1a" emissiveIntensity={glow * 0.5} side={inner !== undefined ? THREE.DoubleSide : THREE.FrontSide} />
    </mesh>
    {inner !== undefined &&
      [1, -1].map((s) => (
        <mesh key={s} position={[(s * length) / 2, 0, 0]} rotation={[0, (s * Math.PI) / 2, 0]}>
          <ringGeometry args={[inner, radius, 48]} />
          <meshStandardMaterial color="#9a3412" roughness={0.4} metalness={0.6} side={THREE.DoubleSide} />
        </mesh>
      ))}
  </group>
);
