import React, { useLayoutEffect, useMemo, useRef } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { useUi } from '../../../../store/uiStore';
import { RealEye } from '../../kit/eye';

/* ============================================================================
 * Modul 1 props: cardboard card with a hole, desk lamp, model eye, pencil,
 * glass of water and the cardboard "kotak gelap". Origins sit on y = 0.
 * ========================================================================== */

/** Square cardboard card (side `size`) with a round hole at height `holeY`, on wooden feet. Faces ±X. */
export const HoledCard: React.FC<{ size?: number; holeY: number; holeR: number; color?: string; highlight?: boolean } & ThreeElements['group']> = ({
  size = 0.22,
  holeY,
  holeR,
  color = '#ffffff',
  highlight,
  ...rest
}) => {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    const h = size / 2;
    s.moveTo(-h, 0);
    s.lineTo(h, 0);
    s.lineTo(h, size);
    s.lineTo(-h, size);
    s.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, holeY, holeR, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false, curveSegments: 40 });
    g.translate(0, 0, -0.0025);
    // planar UVs in metres → tile the cardboard texture
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.2, uv.getY(i) * 2.2);
    return g;
  }, [size, holeY, holeR]);
  return (
    <group {...rest}>
      {/* the card plane is the local XY plane; the group is rotated to face the torch */}
      <mesh geometry={geo} position={[0, 0.03, 0]} castShadow receiveShadow>
        <PbrMaterial tex="cardboard" color={color} roughness={0.92} normalScale={0.5} />
      </mesh>
      {/* coloured paper ring around the hole */}
      <mesh position={[0, 0.03 + holeY, 0.0029]}>
        <ringGeometry args={[holeR, holeR + 0.009, 40]} />
        <meshStandardMaterial color={highlight ? '#f97316' : '#fbbf24'} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.03 + holeY, -0.0029]} rotation={[0, Math.PI, 0]}>
        <ringGeometry args={[holeR, holeR + 0.009, 40]} />
        <meshStandardMaterial color={highlight ? '#f97316' : '#fbbf24'} roughness={0.8} />
      </mesh>
      {/* wooden foot */}
      <RoundedBox args={[size * 0.75, 0.03, 0.09]} radius={0.006} smoothness={2} position={[0, 0.015, 0]} castShadow receiveShadow>
        <PbrMaterial tex="painted_wood" color="#60a5fa" roughness={0.5} clearcoat={0.3} />
      </RoundedBox>
    </group>
  );
};

/** Spot light inside the lamp shade, aimed down the shade's axis (target is a real child). */
const LampSpot: React.FC<{ high: boolean }> = ({ high }) => {
  const spot = useRef<THREE.SpotLight>(null);
  const target = useRef<THREE.Object3D>(null);
  useLayoutEffect(() => {
    if (spot.current && target.current) spot.current.target = target.current;
  }, []);
  return (
    <>
      <spotLight
        ref={spot}
        position={[0, -0.02, 0]}
        angle={0.95}
        penumbra={0.6}
        intensity={4}
        distance={2.2}
        decay={1.5}
        color="#fff1d0"
        castShadow
        shadow-mapSize-width={high ? 1024 : 512}
        shadow-mapSize-height={high ? 1024 : 512}
        shadow-bias={-0.0008}
        shadow-camera-near={0.02}
      />
      <object3D ref={target} position={[0, -1, 0]} />
    </>
  );
};

/** Desk lamp with a glowing bulb; `on` adds a real point light. Bulb at local (0.16, 0.36, 0). */
export const DeskLamp: React.FC<{ on: boolean; onToggle?: () => void } & ThreeElements['group']> = ({ on, onToggle, ...rest }) => {
  const high = useUi((s) => s.quality) === 'high';
  return (
    <group {...rest}>
      <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.075, 0.085, 0.024, 36]} />
        <PbrMaterial tex="painted_wood" color="#ef4444" roughness={0.35} clearcoat={0.7} />
      </mesh>
      {/* switch */}
      <mesh
        position={[0.04, 0.03, 0.03]}
        onClick={(e) => {
          if (!onToggle) return;
          e.stopPropagation();
          onToggle();
        }}
        onPointerOver={() => onToggle && (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <cylinderGeometry args={[0.012, 0.012, 0.014, 16]} />
        <meshStandardMaterial color={on ? '#22c55e' : '#334155'} emissive={on ? '#22c55e' : '#000'} emissiveIntensity={on ? 0.8 : 0} />
      </mesh>
      <mesh position={[0, 0.17, 0]} rotation={[0, 0, -0.12]} castShadow>
        <cylinderGeometry args={[0.009, 0.009, 0.3, 12]} />
        <PbrMaterial tex="flashlight_metal" color="#e2e8f0" metalness={0.9} roughness={0.25} />
      </mesh>
      <mesh position={[0.08, 0.325, 0]} rotation={[0, 0, -1.05]} castShadow>
        <cylinderGeometry args={[0.008, 0.008, 0.17, 12]} />
        <PbrMaterial tex="flashlight_metal" color="#e2e8f0" metalness={0.9} roughness={0.25} />
      </mesh>
      {/* shade (open cone pointing down-right) */}
      <group position={[0.16, 0.36, 0]} rotation={[0, 0, 0.55]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.025, 0.07, 0.08, 32, 1, true]} />
          <PbrMaterial tex="painted_wood" color="#ef4444" roughness={0.35} clearcoat={0.7} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, -0.015, 0]}>
          <sphereGeometry args={[0.025, 20, 14]} />
          <meshStandardMaterial color={on ? '#fff7d6' : '#e5e7eb'} emissive="#fff2c4" emissiveIntensity={on ? 4 : 0} toneMapped={false} />
        </mesh>
        {on && <LampSpot high={high} />}
        {on && <pointLight position={[0, -0.03, 0]} intensity={0.35} distance={0.9} decay={1.6} color="#fff1d0" />}
      </group>
    </group>
  );
};

/** Realistic model eye (OptikaLab textures) radius r on a stand, looking along local +X. */
export const ModelEye: React.FC<{ r?: number; look?: [number, number] } & ThreeElements['group']> = ({ r = 0.05, look = [0, 0], ...rest }) => (
  <group {...rest}>
    <RealEye r={r} rotation={[0, look[0], look[1]]} />
    {/* stand (stays upright while the eye turns) */}
    <mesh position={[0, -r - 0.05, 0]} castShadow>
      <cylinderGeometry args={[0.006, 0.006, 0.1, 10]} />
      <PbrMaterial tex="flashlight_metal" color="#cbd5e1" metalness={0.9} roughness={0.3} />
    </mesh>
    <mesh position={[0, -r - 0.1, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.035, 0.04, 0.012, 28]} />
      <PbrMaterial tex="painted_wood" color="#8b5cf6" roughness={0.45} clearcoat={0.5} />
    </mesh>
  </group>
);

/** Hexagonal yellow pencil along +Y from its tip (y = 0) to the eraser (y = length). */
export const PencilGeometry = (length: number) => {
  const shaftL = length - 0.035;
  const shaft = new THREE.CylinderGeometry(0.0042, 0.0042, shaftL, 6);
  shaft.translate(0, 0.022 + shaftL / 2, 0);
  return { shaft, shaftL };
};

export const Pencil: React.FC<{ length?: number; part?: 'all' } & ThreeElements['group']> = ({ length = 0.19, ...rest }) => {
  const { shaft, shaftL } = useMemo(() => PencilGeometry(length), [length]);
  return (
    <group {...rest}>
      <mesh geometry={shaft} castShadow>
        <PbrMaterial tex="painted_wood" color="#facc15" roughness={0.4} clearcoat={0.6} />
      </mesh>
      {/* sharpened wood cone + graphite tip */}
      <mesh position={[0, 0.0135, 0]}>
        <coneGeometry args={[0.0042, 0.017, 6]} />
        <meshStandardMaterial color="#e9c99a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.0025, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.0014, 0.005, 8]} />
        <meshStandardMaterial color="#27272a" roughness={0.5} metalness={0.2} />
      </mesh>
      {/* metal ferrule + pink eraser */}
      <mesh position={[0, 0.022 + shaftL + 0.004, 0]}>
        <cylinderGeometry args={[0.0046, 0.0046, 0.008, 16]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.022 + shaftL + 0.0115, 0]}>
        <cylinderGeometry args={[0.0043, 0.0043, 0.007, 16]} />
        <meshStandardMaterial color="#f472b6" roughness={0.7} />
      </mesh>
    </group>
  );
};

/** Clear drinking glass (radius r, height h) with water up to `level`, sits on y = 0. */
export const WaterGlass: React.FC<{ r?: number; h?: number; level?: number } & ThreeElements['group']> = ({ r = 0.042, h = 0.13, level = 0.085, ...rest }) => {
  const high = useUi((s) => s.quality) === 'high';
  return (
    <group {...rest}>
      <mesh position={[0, h / 2, 0]} renderOrder={2}>
        <cylinderGeometry args={[r, r * 0.92, h, 48, 1, true]} />
        {high ? (
          <meshPhysicalMaterial color="#ffffff" roughness={0.03} transmission={1} thickness={0.004} ior={1.5} transparent opacity={1} side={THREE.DoubleSide} envMapIntensity={1.2} />
        ) : (
          <meshPhysicalMaterial color="#e0f2fe" roughness={0.05} transparent opacity={0.22} side={THREE.DoubleSide} />
        )}
      </mesh>
      {/* thick glass bottom */}
      <mesh position={[0, 0.005, 0]}>
        <cylinderGeometry args={[r * 0.92, r * 0.92, 0.01, 48]} />
        <meshPhysicalMaterial color="#dbeafe" roughness={0.08} transparent opacity={0.45} />
      </mesh>
      {/* water body (slightly blue, see-through) */}
      <mesh position={[0, 0.01 + (level - 0.01) / 2, 0]} renderOrder={1}>
        <cylinderGeometry args={[r * 0.985, r * 0.92, level - 0.01, 48]} />
        <meshPhysicalMaterial color="#7cc4ff" roughness={0.05} transparent opacity={0.16} ior={1.33} depthWrite={false} />
      </mesh>
      {/* water surface */}
      <mesh position={[0, level, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <circleGeometry args={[r * 0.985, 48]} />
        <meshPhysicalMaterial color="#9fd3ff" roughness={0.02} metalness={0.1} transparent opacity={0.4} depthWrite={false} />
      </mesh>
    </group>
  );
};

/**
 * Cardboard "kotak gelap" (inside size w × h × d), open at the front (+Z) so
 * we can look in, with a lid. Inside it is dark unless its own lamp is on.
 */
export const DarkBox: React.FC<{ w?: number; h?: number; d?: number } & ThreeElements['group']> = ({ w = 1.1, h = 0.55, d = 0.7, ...rest }) => {
  const t = 0.012;
  return (
    <group {...rest}>
      {[
        // back, left, right, lid, floor
        { p: [0, h / 2, -d / 2] as THREE.Vector3Tuple, s: [w + 2 * t, h, t] as THREE.Vector3Tuple },
        { p: [-w / 2 - t / 2, h / 2, 0] as THREE.Vector3Tuple, s: [t, h, d] as THREE.Vector3Tuple },
        { p: [w / 2 + t / 2, h / 2, 0] as THREE.Vector3Tuple, s: [t, h, d] as THREE.Vector3Tuple },
        { p: [0, h + t / 2, -0.03] as THREE.Vector3Tuple, s: [w + 2 * t, t, d + 0.06] as THREE.Vector3Tuple },
        { p: [0, t / 2, 0] as THREE.Vector3Tuple, s: [w, t, d] as THREE.Vector3Tuple },
      ].map((b, i) => (
        <mesh key={i} position={b.p} castShadow receiveShadow>
          <boxGeometry args={b.s} />
          <PbrMaterial tex="cardboard" repeat={[Math.max(b.s[0], b.s[2]) * 2, Math.max(b.s[1], b.s[2]) * 2]} color={i === 4 ? '#3b3530' : i === 0 ? '#2b2724' : '#8d7b66'} roughness={0.95} normalScale={0.4} />
        </mesh>
      ))}
      {/* black paper lining inside the back so the box reads dark */}
      <mesh position={[0, h / 2, -d / 2 + t / 2 + 0.001]}>
        <planeGeometry args={[w, h]} />
        <PbrMaterial tex="construction_paper" color="#1f1d1b" roughness={1} />
      </mesh>
      {/* coloured tape strips on the edges */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (w / 2 + t / 2), h + t, d / 2 - 0.02]} rotation={[0, 0, 0]}>
          <boxGeometry args={[0.05, 0.004, 0.05]} />
          <meshStandardMaterial color={s < 0 ? '#f472b6' : '#22d3ee'} roughness={0.9} transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
};
