import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBox, useTexture } from '@react-three/drei';
import { getBrushedMetalMaps } from './pbr/textures';
import { TABLE_TOP_Y } from './SceneViewport';
import { useLcdTexture } from './waveRig';

/** Polished steel used for forks, rods and clamps. */
export const SteelMaterial: React.FC<{ roughness?: number }> = ({ roughness = 0.2 }) => {
  const maps = useMemo(() => getBrushedMetalMaps([1, 2]), []);
  return (
    <meshPhysicalMaterial
      color="#d8dde3"
      metalness={1}
      roughness={roughness}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.25, 0.25)}
      clearcoat={0.3}
      clearcoatRoughness={0.2}
    />
  );
};

interface TuningForkProps {
  prongLen?: number;
  /** Distance between the prong centres. */
  gap?: number;
  prongR?: number;
  stemLen?: number;
  /** Groups pivoting at the bend; rotate them about z (left +, right -) to vibrate. */
  leftRef?: React.Ref<THREE.Group>;
  rightRef?: React.Ref<THREE.Group>;
  /** Frequency stamped on the fork, e.g. "440". */
  stamp?: string;
}

/**
 * Steel tuning fork in its local frame: the U-bend centre at the origin, prongs along +y
 * (separated along x), stem along -y ending in a ball foot.
 */
export const TuningFork: React.FC<TuningForkProps> = ({
  prongLen = 1.3,
  gap = 0.3,
  prongR = 0.05,
  stemLen = 0.4,
  leftRef,
  rightRef,
  stamp,
}) => {
  const stampTex = useLcdStamp(stamp);
  return (
    <group>
      {/* U-bend */}
      <mesh rotation={[0, 0, Math.PI]} castShadow>
        <torusGeometry args={[gap / 2, prongR, 14, 32, Math.PI]} />
        <SteelMaterial />
      </mesh>
      {/* Stem + foot */}
      <mesh position={[0, -gap / 2 - stemLen / 2, 0]} castShadow>
        <cylinderGeometry args={[prongR * 1.05, prongR * 1.05, stemLen, 18]} />
        <SteelMaterial />
      </mesh>
      <mesh position={[0, -gap / 2 - stemLen, 0]} castShadow>
        <sphereGeometry args={[prongR * 1.6, 20, 16]} />
        <SteelMaterial />
      </mesh>
      {/* Prongs */}
      {[
        { x: -gap / 2, ref: leftRef },
        { x: gap / 2, ref: rightRef },
      ].map((p) => (
        <group key={p.x} ref={p.ref} position={[p.x, 0, 0]}>
          <mesh position={[0, prongLen / 2, 0]} castShadow>
            <capsuleGeometry args={[prongR, prongLen - prongR * 2, 6, 18]} />
            <SteelMaterial />
          </mesh>
        </group>
      ))}
      {stampTex && (
        <mesh position={[-gap / 2, prongLen * 0.3, prongR + 0.002]}>
          <planeGeometry args={[prongR * 1.6, prongR * 4.5]} />
          <meshStandardMaterial map={stampTex} transparent roughness={0.4} metalness={0.6} />
        </mesh>
      )}
    </group>
  );
};

function useLcdStamp(text?: string) {
  const tex = useMemo(() => {
    if (!text) return null;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 180;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.translate(32, 90);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = 'rgba(40,44,50,0.85)';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 0);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [text]);
  useEffect(() => () => tex?.dispose(), [tex]);
  return tex;
}

/** Small instrument housing with a green LCD, e.g. a timer or a signal generator. */
export const LcdBox: React.FC<{
  position: [number, number, number];
  size?: [number, number, number];
  text: string;
  fontPx?: number;
  color?: string;
  rotationY?: number;
  children?: React.ReactNode;
}> = ({ position, size = [0.9, 0.5, 0.6], text, fontPx = 54, color = '#2b3038', rotationY = 0, children }) => {
  const lcd = useLcdTexture(text, fontPx);
  const [w, h, d] = size;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <RoundedBox args={size} radius={0.04} smoothness={3} castShadow receiveShadow>
        <meshPhysicalMaterial color={color} roughness={0.55} metalness={0.15} clearcoat={0.3} clearcoatRoughness={0.4} />
      </RoundedBox>
      <mesh position={[0, h * 0.12, d / 2 + 0.002]}>
        <planeGeometry args={[w * 0.72, h * 0.4]} />
        <meshStandardMaterial map={lcd} emissive="#ffffff" emissiveMap={lcd} emissiveIntensity={0.85} roughness={0.3} />
      </mesh>
      {children}
    </group>
  );
};

/** Retort stand: heavy base plate and a vertical rod; children are positioned in world space. */
export const RetortStand: React.FC<{ x: number; z: number; height: number; baseOffsetX?: number }> = ({
  x,
  z,
  height,
  baseOffsetX = 0,
}) => (
  <group>
    <RoundedBox
      args={[1.0, 0.1, 0.7]}
      radius={0.03}
      smoothness={3}
      position={[x + baseOffsetX, TABLE_TOP_Y + 0.05, z]}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color="#22262c" metalness={0.55} roughness={0.5} />
    </RoundedBox>
    <mesh position={[x, TABLE_TOP_Y + height / 2, z]} castShadow>
      <cylinderGeometry args={[0.045, 0.045, height, 18]} />
      <SteelMaterial roughness={0.25} />
    </mesh>
  </group>
);

/** Boss head on the stand rod with a horizontal arm ending at (toX, y, toZ). */
export const StandArm: React.FC<{ rodX: number; rodZ: number; y: number; toX: number; toZ: number }> = ({
  rodX,
  rodZ,
  y,
  toX,
  toZ,
}) => {
  const dx = toX - rodX;
  const dz = toZ - rodZ;
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(-dz, dx);
  return (
    <group>
      <mesh position={[rodX, y, rodZ]} castShadow>
        <boxGeometry args={[0.14, 0.14, 0.14]} />
        <meshStandardMaterial color="#2b3038" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[rodX + dx / 2, y, rodZ + dz / 2]} rotation={[0, yaw, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, len, 12]} />
        <SteelMaterial roughness={0.25} />
      </mesh>
    </group>
  );
};

/** Expanding spherical-cap wavefront, opening along +x. Scale it to set the radius. */
export const capGeometry = (halfAngle: number) =>
  new THREE.SphereGeometry(1, 40, 10, 0, Math.PI * 2, 0, halfAngle).rotateZ(-Math.PI / 2);

export function useWood() {
  const tex = useTexture(`${import.meta.env.BASE_URL}textures/wood-rough.webp`);
  useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
  }, [tex]);
  return tex;
}

/** One spherical wavefront opening along +x: a faint shell plus its vertical and horizontal outline. */
export const WaveFront: React.FC<{
  geometry: THREE.BufferGeometry;
  halfAngle: number;
  color: string;
  position: [number, number, number];
  groupRef: (el: THREE.Group | null) => void;
}> = ({ geometry, halfAngle, color, position, groupRef }) => (
  <group ref={groupRef} position={position} visible={false}>
    <mesh geometry={geometry}>
      <meshBasicMaterial color={color} transparent opacity={0.03} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
    <mesh rotation={[0, 0, -halfAngle]}>
      <torusGeometry args={[1, 0.006, 4, 48, halfAngle * 2]} />
      <meshBasicMaterial color={color} transparent opacity={0.6} depthWrite={false} />
    </mesh>
    <mesh rotation={[Math.PI / 2, 0, -halfAngle]}>
      <torusGeometry args={[1, 0.006, 4, 48, halfAngle * 2]} />
      <meshBasicMaterial color={color} transparent opacity={0.6} depthWrite={false} />
    </mesh>
  </group>
);


const MON_CY = 0.18 + 1.1;
/** Woofer centre height above the monitor's base, for aiming sound at it. */
export const MONITOR_WOOFER_Y = MON_CY - 0.25;
export const MONITOR_CENTER_Y = MON_CY;

/** Walnut studio monitor facing +x; origin on the surface it stands on. Move `coneRef` along x to pump the cone. */
export const StudioMonitor: React.FC<{ coneRef?: React.Ref<THREE.Group> }> = ({ coneRef }) => {
  const wood = useWood();
  const coneGeo = useMemo(() => {
    const pts = [new THREE.Vector2(0.12, -0.2), new THREE.Vector2(0.3, -0.12), new THREE.Vector2(0.45, 0)];
    return new THREE.LatheGeometry(pts, 48).rotateZ(-Math.PI / 2);
  }, []);
  useEffect(() => () => coneGeo.dispose(), [coneGeo]);
  return (
    <group>
    {/* Isolation pads */}
    {[-0.45, 0.45].map((z) => (
      <mesh key={z} position={[0, 0.09, z]} castShadow receiveShadow>
        <boxGeometry args={[1.2, 0.18, 0.28]} />
        <meshStandardMaterial color="#3a3d42" roughness={0.95} />
      </mesh>
    ))}
    {/* Walnut cabinet with a black front baffle */}
    <RoundedBox args={[1.3, 2.2, 1.4]} radius={0.06} smoothness={4} position={[0, MON_CY, 0]} castShadow receiveShadow>
      <meshPhysicalMaterial map={wood} color="#8a5a3a" roughness={0.5} clearcoat={0.5} clearcoatRoughness={0.25} />
    </RoundedBox>
    <mesh position={[0.655, MON_CY, 0]}>
      <boxGeometry args={[0.02, 2.12, 1.32]} />
      <meshStandardMaterial color="#17181b" roughness={0.75} />
    </mesh>
    {/* Woofer: rubber surround, paper cone (moves) and dust cap */}
    <group position={[0.68, MON_CY - 0.25, 0]}>
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.5, 0.05, 14, 48]} />
        <meshStandardMaterial color="#8d939a" metalness={0.8} roughness={0.35} />
      </mesh>
      <group ref={coneRef}>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.46, 0.04, 12, 48]} />
          <meshStandardMaterial color="#202124" roughness={0.65} />
        </mesh>
        <mesh geometry={coneGeo}>
          <meshStandardMaterial color="#2a2b2e" roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[-0.16, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <sphereGeometry args={[0.14, 24, 12, 0, Math.PI * 2, 0, 1.0]} />
          <meshStandardMaterial color="#3a3c40" roughness={0.45} />
        </mesh>
      </group>
    </group>
    {/* Tweeter */}
    <group position={[0.67, MON_CY + 0.62, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.24, 0.24, 0.03, 40]} />
        <meshStandardMaterial color="#2a2c30" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0.015, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <sphereGeometry args={[0.11, 24, 12, 0, Math.PI * 2, 0, 1.2]} />
        <meshStandardMaterial color="#202124" roughness={0.6} />
      </mesh>
    </group>
    {/* Bass port */}
    <mesh position={[0.668, MON_CY - 0.88, 0.4]} rotation={[0, Math.PI / 2, 0]}>
      <torusGeometry args={[0.09, 0.02, 10, 24]} />
      <meshStandardMaterial color="#2a2c30" roughness={0.5} />
    </mesh>
    <mesh position={[0.667, MON_CY - 0.88, 0.4]} rotation={[0, Math.PI / 2, 0]}>
      <circleGeometry args={[0.09, 24]} />
      <meshStandardMaterial color="#050505" roughness={1} />
    </mesh>
    </group>
  );
};
