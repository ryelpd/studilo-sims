import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial, TexId } from './textures';
import { useUi } from '../../store/uiStore';
import { useWaterMaterial } from './WaterSurface';

/* ============================================================================
 * Shared architectural / lab props: miniature house with gable roof and
 * glazed windows, real glass material (transmission on 'high').
 * ========================================================================== */

/** Clear lab glass. 'high' → true transmission (IOR 1.5); 'balanced' → cheap transparent. */
export function useGlassMaterial(tint: THREE.ColorRepresentation = '#f4fbff', frosted = 0) {
  const high = useUi((s) => s.quality) === 'high';
  const mat = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({ ior: 1.5, specularIntensity: 1, side: THREE.FrontSide });
    if (high) {
      m.transmission = 1;
      m.thickness = 0.08;
      m.roughness = 0.03 + frosted;
      m.transparent = false;
      m.envMapIntensity = 1.2;
    } else {
      m.transmission = 0;
      m.transparent = true;
      m.opacity = 0.1 + frosted * 0.6;
      m.roughness = 0.04 + frosted;
      m.depthWrite = false;
      m.envMapIntensity = 1.6;
      m.side = THREE.DoubleSide;
    }
    m.clearcoat = 0.6;
    m.clearcoatRoughness = 0.04;
    return m;
  }, [high, frosted]);
  mat.color.set(tint);
  useEffect(() => () => mat.dispose(), [mat]);
  return mat;
}

/** Hollow lathe profile for cylinders / tanks: outer wall, rim, inner wall, thick base. */
export function hollowCylinderGeometry(r: number, h: number, wall = 0.03, base = 0.08, seg = 48) {
  const pts = [
    new THREE.Vector2(0.0001, 0),
    new THREE.Vector2(r, 0),
    new THREE.Vector2(r, h),
    new THREE.Vector2(r - wall * 0.5, h + wall * 0.25),
    new THREE.Vector2(r - wall, h),
    new THREE.Vector2(r - wall, base),
    new THREE.Vector2(0.0001, base),
  ];
  return new THREE.LatheGeometry(pts, seg);
}

const Window: React.FC<{ position: [number, number, number]; size: [number, number]; rotY?: number }> = ({
  position,
  size,
  rotY = 0,
}) => (
  <group position={position} rotation={[0, rotY, 0]}>
    <mesh position={[0, 0, 0.012]}>
      <boxGeometry args={[size[0] + 0.06, size[1] + 0.06, 0.03]} />
      <meshStandardMaterial color="#f7f4ee" roughness={0.5} />
    </mesh>
    <mesh position={[0, 0, 0.03]}>
      <boxGeometry args={[size[0], size[1], 0.012]} />
      <meshPhysicalMaterial color="#5f86a6" roughness={0.06} metalness={0.1} clearcoat={1} clearcoatRoughness={0.03} envMapIntensity={1.6} />
    </mesh>
    <mesh position={[0, 0, 0.04]}>
      <boxGeometry args={[0.018, size[1], 0.01]} />
      <meshStandardMaterial color="#f7f4ee" roughness={0.5} />
    </mesh>
    <mesh position={[0, 0, 0.04]}>
      <boxGeometry args={[size[0], 0.018, 0.01]} />
      <meshStandardMaterial color="#f7f4ee" roughness={0.5} />
    </mesh>
    <mesh position={[0, -size[1] / 2 - 0.04, 0.04]}>
      <boxGeometry args={[size[0] + 0.12, 0.03, 0.07]} />
      <meshStandardMaterial color="#e9e3d8" roughness={0.6} />
    </mesh>
  </group>
);

/** Miniature Indonesian village house: plaster walls, gable tile roof, windows, door. */
export const House: React.FC<{
  position: [number, number, number];
  size: [number, number, number];
  wallColor?: string;
  roofTex?: TexId;
  roofColor?: string;
  rotY?: number;
}> = ({ position, size, wallColor = '#f3ede2', roofTex = 'trafo_roof_tile', roofColor = '#c8694a', rotY = 0 }) => {
  const [w, h, d] = size;
  const rh = Math.min(w, d) * 0.42;
  const slope = Math.atan2(rh, d / 2);
  const slab = Math.hypot(rh, d / 2) + 0.12;
  const gable = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-d / 2, 0);
    s.lineTo(d / 2, 0);
    s.lineTo(0, rh);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false });
    g.translate(0, 0, -0.02);
    return g;
  }, [d, rh]);
  useEffect(() => () => gable.dispose(), [gable]);
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* plinth course */}
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.06, 0.1, d + 0.06]} />
        <PbrMaterial tex="concrete" color="#b9b3a8" roughness={0.9} />
      </mesh>
      <mesh position={[0, h / 2 + 0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h - 0.1, d]} />
        <PbrMaterial tex="wall_plaster" repeat={[1.5, 1]} color={wallColor} roughness={0.88} />
      </mesh>
      {/* gable ends */}
      {[-1, 1].map((sx) => (
        <mesh key={sx} geometry={gable} position={[sx * (w / 2 - 0.02), h, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <meshStandardMaterial color={wallColor} roughness={0.88} />
        </mesh>
      ))}
      {/* roof slopes */}
      {[-1, 1].map((sz) => (
        <mesh
          key={sz}
          position={[0, h + rh / 2 + 0.02, (sz * d) / 4 + sz * 0.035]}
          rotation={[sz * slope, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[w + 0.24, 0.05, slab]} />
          <PbrMaterial tex={roofTex} repeat={[Math.max(1, w * 1.2), Math.max(1, slab * 1.6)]} color={roofColor} roughness={0.72} normalScale={1.3} />
        </mesh>
      ))}
      <mesh position={[0, h + rh + 0.035, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.045, 0.045, w + 0.26, 10]} />
        <PbrMaterial tex="terracotta" color="#a9553a" roughness={0.7} />
      </mesh>
      {/* front door + windows */}
      <mesh position={[w * 0.22, 0.33, d / 2 + 0.012]} castShadow>
        <boxGeometry args={[w * 0.2, 0.5, 0.04]} />
        <PbrMaterial tex="painted_wood" color="#8a5a3c" roughness={0.6} />
      </mesh>
      <mesh position={[w * 0.22 + w * 0.06, 0.32, d / 2 + 0.04]}>
        <sphereGeometry args={[0.018, 8, 6]} />
        <meshStandardMaterial color="#d9b15a" metalness={1} roughness={0.25} />
      </mesh>
      <Window position={[-w * 0.18, h * 0.55, d / 2]} size={[w * 0.24, h * 0.3]} />
      <Window position={[w / 2, h * 0.55, 0]} size={[d * 0.3, h * 0.3]} rotY={Math.PI / 2} />
      <Window position={[-w / 2, h * 0.55, 0]} size={[d * 0.3, h * 0.3]} rotY={-Math.PI / 2} />
    </group>
  );
};

/** Rounded concrete / painted block helper. */
export const Block: React.FC<{
  position: [number, number, number];
  size: [number, number, number];
  tex?: TexId;
  color?: string;
  roughness?: number;
  metalness?: number;
  radius?: number;
  repeat?: [number, number];
}> = ({ position, size, tex = 'concrete', color = '#ffffff', roughness = 0.85, metalness = 0, radius = 0.02, repeat }) => (
  <RoundedBox args={size} radius={radius} smoothness={2} position={position} castShadow receiveShadow>
    <PbrMaterial tex={tex} color={color} roughness={roughness} metalness={metalness} repeat={repeat} />
  </RoundedBox>
);

/* ------------------------------------------------------------ plumbing */

/** Running tap water: a glossy tapered stream with downward-scrolling ripples + splash ring. */
export const WaterStream: React.FC<{
  position: [number, number, number];
  height: number;
  active: boolean;
  thin?: boolean;
  spray?: boolean;
}> = ({ position, height, active, thin = false, spray = false }) => {
  const mat = useWaterMaterial({
    color: '#bfe9ff',
    opacity: spray ? 0.42 : thin ? 0.75 : 0.85,
    repeat: [0.5, 2],
    speedX: 0,
    speedY: 1.6,
    roughness: 0.04,
    normalScale: 0.9,
    side: THREE.DoubleSide,
    glint: 3,
    emissive: '#5bb8ea',
    emissiveIntensity: 0.18,
  });
  const splash = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const m = splash.current;
    if (!m) return;
    const t = (clock.elapsedTime * 2.4) % 1;
    const s = 0.6 + t * 0.9;
    m.scale.set(s, s, 1);
    (m.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.7;
  });
  if (!active) return null;
  const r = thin ? 0.014 : spray ? 0.11 : 0.032;
  return (
    <group position={position}>
      <mesh position={[0, -height / 2, 0]} material={mat} renderOrder={3}>
        <cylinderGeometry args={[spray ? 0.05 : r * 0.8, r * 1.15, height, spray ? 18 : 12, 1, spray]} />
      </mesh>
      <mesh ref={splash} position={[0, -height + 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <ringGeometry args={[r * 1.3, r * 2.6 + 0.03, 24]} />
        <meshBasicMaterial color="#e6f6ff" transparent opacity={0.6} depthWrite={false} />
      </mesh>
    </group>
  );
};

/** Organic puddle / small pond: wet dark rim + glossy rippling water blob. */
export const Puddle: React.FC<{ position: [number, number, number]; radius: number; seed?: number; deep?: boolean }> = ({
  position,
  radius,
  seed = 1,
  deep = false,
}) => {
  const geos = useMemo(() => {
    const blob = (scale: number) => {
      const s = new THREE.Shape();
      const n = 40;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rr =
          radius * scale * (1 + 0.14 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 + seed * 2.3) + 0.05 * Math.sin(a * 9 + seed));
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr * 0.82;
        if (i === 0) s.moveTo(x, y);
        else s.lineTo(x, y);
      }
      const g = new THREE.ShapeGeometry(s, 4);
      // planar UVs in world units for the ripple normal map
      const p = g.attributes.position as THREE.BufferAttribute;
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 1.4, p.getY(i) * 1.4);
      return g;
    };
    return { water: blob(1), rim: blob(1.18) };
  }, [radius, seed]);
  useEffect(() => () => {
    geos.water.dispose();
    geos.rim.dispose();
  }, [geos]);
  const mat = useWaterMaterial({
    color: deep ? '#22709e' : '#3f88ad',
    opacity: deep ? 0.9 : 0.82,
    repeat: [1, 1],
    speedX: 0.03,
    speedY: 0.02,
    roughness: 0.03,
    normalScale: 0.45,
    side: THREE.FrontSide,
    glint: 3,
    envMapIntensity: 1.3,
  });
  return (
    <group position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh geometry={geos.rim} position={[0, 0, 0.001]} receiveShadow>
        <meshStandardMaterial color="#3c3226" transparent opacity={0.45} roughness={0.35} depthWrite={false} />
      </mesh>
      <mesh geometry={geos.water} material={mat} position={[0, 0, 0.004]} renderOrder={2} />
    </group>
  );
};

/** Chrome tap: wall/deck riser + curved spout + handle. Spout outlet at local (0, 0, spout). */
export const Tap: React.FC<{ position: [number, number, number]; rotY?: number; spout?: number; riser?: number }> = ({
  position,
  rotY = 0,
  spout = 0.16,
  riser = 0.18,
}) => (
  <group position={position} rotation={[0, rotY, 0]}>
    <mesh position={[0, riser / 2, -spout]} castShadow>
      <cylinderGeometry args={[0.022, 0.026, riser, 14]} />
      <meshStandardMaterial color="#e9eef2" metalness={1} roughness={0.12} />
    </mesh>
    <mesh position={[0, riser, -spout / 2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.016, 0.018, spout, 12]} />
      <meshStandardMaterial color="#e9eef2" metalness={1} roughness={0.12} />
    </mesh>
    <mesh position={[0, riser - 0.02, 0]} castShadow>
      <cylinderGeometry args={[0.02, 0.016, 0.04, 12]} />
      <meshStandardMaterial color="#e9eef2" metalness={1} roughness={0.12} />
    </mesh>
    <mesh position={[0, riser + 0.04, -spout]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.012, 0.012, 0.12, 8]} />
      <meshStandardMaterial color="#e9eef2" metalness={1} roughness={0.15} />
    </mesh>
  </group>
);

/** White glossy ceramic bowl (sink / basin). */
export const CeramicBasin: React.FC<{ position: [number, number, number]; radius: number; depth?: number; color?: string }> = ({
  position,
  radius,
  depth = 0.14,
  color = '#fbfbf8',
}) => {
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push(new THREE.Vector2(0.0001 + radius * 0.55 + radius * 0.45 * Math.sin((t * Math.PI) / 2), depth * t));
    }
    pts.push(new THREE.Vector2(radius + 0.03, depth));
    pts.push(new THREE.Vector2(radius + 0.03, depth + 0.02));
    pts.push(new THREE.Vector2(radius - 0.02, depth + 0.02));
    for (let i = 10; i >= 0; i--) {
      const t = i / 10;
      pts.push(new THREE.Vector2(0.0001 + (radius * 0.55 + radius * 0.45 * Math.sin((t * Math.PI) / 2)) - 0.025, 0.02 + (depth - 0.0) * t));
    }
    return new THREE.LatheGeometry(pts, 40);
  }, [radius, depth]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} position={position} castShadow receiveShadow>
      <meshPhysicalMaterial color={color} roughness={0.18} clearcoat={1} clearcoatRoughness={0.08} side={THREE.DoubleSide} />
    </mesh>
  );
};
