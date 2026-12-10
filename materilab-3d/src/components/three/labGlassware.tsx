import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { getBeakerScaleTexture, getBrushedMetalMaps } from './pbr/textures';
import { TABLE_TOP_Y } from './SceneViewport';
import { LabLabel } from './LabLabel';

export const BOROSILICATE_GLASS_PROPS = {
  color: '#f2f9ff',
  transmission: 0.9,
  transparent: true,
  opacity: 0.3,
  roughness: 0.04,
  ior: 1.47,
  thickness: 0.14,
  clearcoat: 1,
  clearcoatRoughness: 0.05,
  depthWrite: false,
  side: THREE.DoubleSide,
} as const;

export const SteelMaterial: React.FC<{ roughness?: number; color?: string }> = ({
  roughness = 0.22,
  color = '#d8dde3',
}) => {
  const maps = useMemo(() => getBrushedMetalMaps([1, 2]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={1}
      roughness={roughness}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.25, 0.25)}
      clearcoat={0.28}
      clearcoatRoughness={0.2}
    />
  );
};

export const BrassMaterial: React.FC = () => {
  const maps = useMemo(() => getBrushedMetalMaps([1, 1]), []);
  return (
    <meshPhysicalMaterial
      color="#d6a23e"
      metalness={0.92}
      roughness={0.2}
      normalMap={maps.normalMap}
      clearcoat={0.25}
    />
  );
};

interface BeakerProps {
  position?: [number, number, number];
  radius?: number;
  height?: number;
  maxMl?: number;
  fillFraction?: number; // 0..0.92
  liquidColor?: string;
  liquidOpacity?: number;
  liquidRoughness?: number;
  sedimentLevel?: number; // 0..1
  sedimentColor?: string;
  oilLayerFraction?: number; // 0..0.35 floating phase
  children?: React.ReactNode;
}

/**
 * Precision borosilicate glass beaker (LatheGeometry profile + volumetric mL graduations).
 * Local origin is the bottom center resting on the surface.
 */
export const BorosilicateBeaker: React.FC<BeakerProps> = ({
  position = [0, 0, 0],
  radius = 0.85,
  height = 2.0,
  maxMl = 500,
  fillFraction = 0.55,
  liquidColor = '#bae6fd',
  liquidOpacity = 0.65,
  liquidRoughness = 0.1,
  sedimentLevel = 0,
  sedimentColor = '#c8a974',
  oilLayerFraction = 0,
  children,
}) => {
  const scaleTex = useMemo(() => getBeakerScaleTexture(maxMl), [maxMl]);

  const wallGeom = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(radius * 0.94, 0.0),
      new THREE.Vector2(radius, 0.06),
      new THREE.Vector2(radius, height * 0.92),
      new THREE.Vector2(radius * 1.07, height),
    ];
    return new THREE.LatheGeometry(pts, 44);
  }, [radius, height]);

  const fillH = Math.max(0, Math.min(0.88, fillFraction)) * height;
  const sedH = Math.min(fillH * 0.45, sedimentLevel * 0.32);
  const oilH = Math.min(fillH * 0.42, oilLayerFraction * height);
  const mainH = Math.max(0.01, fillH - oilH);

  return (
    <group position={position}>
      {/* Bottom Sediment Mound */}
      {sedH > 0.015 && (
        <mesh position={[0, sedH / 2 + 0.03, 0]}>
          <cylinderGeometry args={[radius * 0.91, radius * 0.94, sedH, 36]} />
          <meshStandardMaterial color={sedimentColor} roughness={0.9} metalness={0.05} />
        </mesh>
      )}

      {/* Lower / Main Liquid Phase */}
      {fillFraction > 0.02 && (
        <mesh position={[0, mainH / 2 + 0.03, 0]}>
          <cylinderGeometry args={[radius * 0.94, radius * 0.94, mainH, 36]} />
          <meshPhysicalMaterial
            color={liquidColor}
            transparent
            opacity={liquidOpacity}
            roughness={liquidRoughness}
            transmission={Math.max(0.08, 1 - liquidOpacity)}
            ior={1.33}
          />
        </mesh>
      )}

      {/* Upper Floating Oil Layer (for immiscible water + oil) */}
      {oilH > 0.02 && (
        <mesh position={[0, mainH + oilH / 2 + 0.03, 0]}>
          <cylinderGeometry args={[radius * 0.94, radius * 0.94, oilH, 36]} />
          <meshPhysicalMaterial
            color="#facc15"
            transparent
            opacity={0.78}
            roughness={0.08}
            transmission={0.35}
            ior={1.47}
          />
        </mesh>
      )}

      {children}

      {/* Printed Volumetric Graduation Overlay */}
      <mesh position={[0, height * 0.48, 0]}>
        <cylinderGeometry args={[radius * 1.003, radius * 1.003, height * 0.86, 40, 1, true]} />
        <meshBasicMaterial map={scaleTex} transparent depthWrite={false} side={THREE.FrontSide} />
      </mesh>

      {/* Outer Borosilicate Glass Shell */}
      <mesh geometry={wallGeom} castShadow>
        <meshPhysicalMaterial {...BOROSILICATE_GLASS_PROPS} />
      </mesh>
    </group>
  );
};

export const ErlenmeyerFlask: React.FC<{
  position?: [number, number, number];
  scale?: number;
  fillFraction?: number;
  liquidColor?: string;
}> = ({ position = [0, 0, 0], scale = 1, fillFraction = 0.4, liquidColor = '#bae6fd' }) => {
  const glassGeom = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.75, 0.0),
      new THREE.Vector2(0.8, 0.1),
      new THREE.Vector2(0.24, 1.35),
      new THREE.Vector2(0.24, 1.85),
      new THREE.Vector2(0.3, 1.94),
    ];
    return new THREE.LatheGeometry(pts, 40);
  }, []);

  const liqH = Math.max(0.02, Math.min(0.7, fillFraction)) * 1.25;
  const topR = THREE.MathUtils.lerp(0.74, 0.25, liqH / 1.3);

  return (
    <group position={position} scale={scale}>
      {fillFraction > 0.02 && (
        <mesh position={[0, liqH / 2 + 0.03, 0]}>
          <cylinderGeometry args={[topR, 0.74, liqH, 32]} />
          <meshPhysicalMaterial color={liquidColor} transparent opacity={0.62} roughness={0.08} ior={1.33} />
        </mesh>
      )}
      <mesh geometry={glassGeom} castShadow>
        <meshPhysicalMaterial {...BOROSILICATE_GLASS_PROPS} />
      </mesh>
    </group>
  );
};

export const RoundBottomFlask: React.FC<{
  position?: [number, number, number];
  fillColor?: string;
  fillFraction?: number;
}> = ({ position = [0, 0, 0], fillColor = '#bae6fd', fillFraction = 0.55 }) => {
  const radius = 0.75;
  return (
    <group position={position}>
      {/* Liquid pool inside lower hemisphere */}
      <mesh position={[0, -0.05, 0]}>
        <sphereGeometry
          args={[
            radius * 0.94,
            32,
            24,
            0,
            Math.PI * 2,
            Math.PI * (1 - Math.min(0.8, fillFraction)),
            Math.PI * Math.min(0.8, fillFraction),
          ]}
        />
        <meshPhysicalMaterial color={fillColor} transparent opacity={0.68} roughness={0.1} ior={1.33} />
      </mesh>

      {/* Glass sphere + neck */}
      <mesh>
        <sphereGeometry args={[radius, 36, 28]} />
        <meshPhysicalMaterial {...BOROSILICATE_GLASS_PROPS} />
      </mesh>
      <mesh position={[0, radius + 0.3, 0]}>
        <cylinderGeometry args={[0.2, 0.22, 0.75, 28, 1, true]} />
        <meshPhysicalMaterial {...BOROSILICATE_GLASS_PROPS} />
      </mesh>
      {/* Black rubber stopper */}
      <mesh position={[0, radius + 0.68, 0]}>
        <cylinderGeometry args={[0.22, 0.19, 0.22, 24]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>
    </group>
  );
};

export const BunsenBurner: React.FC<{
  position: [number, number, number];
  lit?: boolean;
  scale?: number;
}> = ({ position, lit = false, scale = 1 }) => {
  const outerFlameRef = useRef<THREE.Mesh>(null);
  const innerConeRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!lit) return;
    const t = clock.getElapsedTime();
    const flicker = 1 + Math.sin(t * 28) * 0.06 + Math.cos(t * 41) * 0.04;
    if (outerFlameRef.current) outerFlameRef.current.scale.set(1, flicker, 1);
    if (innerConeRef.current) innerConeRef.current.scale.set(1, 1 + Math.sin(t * 34) * 0.05, 1);
  });

  return (
    <group position={position} scale={scale}>
      {/* Heavy cast base */}
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.35, 0.42, 0.12, 24]} />
        <meshStandardMaterial color="#1f242b" metalness={0.55} roughness={0.45} />
      </mesh>
      {/* Brass air collar */}
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.12, 0.16, 20]} />
        <BrassMaterial />
      </mesh>
      {/* Chrome burner barrel */}
      <mesh position={[0, 0.56, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.085, 0.58, 20]} />
        <SteelMaterial roughness={0.25} />
      </mesh>
      {/* Dual HDR Flame Cones */}
      {lit && (
        <group position={[0, 0.85, 0]}>
          <mesh ref={innerConeRef} position={[0, 0.14, 0]}>
            <coneGeometry args={[0.065, 0.28, 20]} />
            <meshBasicMaterial color={[0.45, 1.35, 2.6]} toneMapped={false} />
          </mesh>
          <mesh ref={outerFlameRef} position={[0, 0.28, 0]}>
            <coneGeometry args={[0.11, 0.56, 20]} />
            <meshBasicMaterial color={[0.18, 0.58, 1.55]} transparent opacity={0.55} toneMapped={false} />
          </mesh>
        </group>
      )}
    </group>
  );
};

export const TripodGauze: React.FC<{ position: [number, number, number]; height?: number }> = ({
  position,
  height = 1.35,
}) => (
  <group position={position}>
    {/* Support ring */}
    <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <torusGeometry args={[0.68, 0.035, 12, 32]} />
      <SteelMaterial roughness={0.35} color="#475569" />
    </mesh>
    {/* Wire gauze disc */}
    <mesh position={[0, height + 0.02, 0]} receiveShadow>
      <cylinderGeometry args={[0.66, 0.66, 0.03, 28]} />
      <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.5} />
    </mesh>
    {/* 3 angled tripod legs */}
    {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, idx) => (
      <mesh
        key={idx}
        position={[Math.cos(ang) * 0.72, height / 2, Math.sin(ang) * 0.72]}
        rotation={[Math.sin(ang) * 0.12, 0, -Math.cos(ang) * 0.12]}
        castShadow
      >
        <cylinderGeometry args={[0.03, 0.03, height + 0.08, 12]} />
        <SteelMaterial roughness={0.35} color="#334155" />
      </mesh>
    ))}
  </group>
);

export const RetortStand: React.FC<{ x: number; z: number; height: number; baseOffsetX?: number }> = ({
  x,
  z,
  height,
  baseOffsetX = 0,
}) => (
  <group>
    <RoundedBox
      args={[1.15, 0.12, 0.85]}
      radius={0.03}
      smoothness={3}
      position={[x + baseOffsetX, TABLE_TOP_Y + 0.06, z]}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color="#1f242c" metalness={0.55} roughness={0.48} />
    </RoundedBox>
    <mesh position={[x, TABLE_TOP_Y + height / 2, z]} castShadow>
      <cylinderGeometry args={[0.05, 0.05, height, 18]} />
      <SteelMaterial roughness={0.22} />
    </mesh>
  </group>
);

export const AlnicoBarMagnet: React.FC<{
  position: [number, number, number];
  rotation?: [number, number, number];
  length?: number;
}> = ({ position, rotation = [0, 0, 0], length = 1.8 }) => (
  <group position={position} rotation={rotation}>
    {/* Red North half */}
    <RoundedBox args={[length / 2, 0.28, 0.34]} radius={0.025} position={[-length / 4, 0, 0]} castShadow>
      <meshPhysicalMaterial color="#dc2626" roughness={0.32} metalness={0.25} clearcoat={0.5} />
    </RoundedBox>
    {/* Blue South half */}
    <RoundedBox args={[length / 2, 0.28, 0.34]} radius={0.025} position={[length / 4, 0, 0]} castShadow>
      <meshPhysicalMaterial color="#2563eb" roughness={0.32} metalness={0.25} clearcoat={0.5} />
    </RoundedBox>
    <LabLabel position={[-length / 4, 0.22, 0]} text="U" color="#dc2626" fontSize={0.2} />
    <LabLabel position={[length / 4, 0.22, 0]} text="S" color="#2563eb" fontSize={0.2} />
  </group>
);

/**
 * Optical Micro-View magnifying lens ring for real-time 3D particle inspection.
 */
export const MicroLensBubble: React.FC<{
  position: [number, number, number];
  radius?: number;
  title?: string;
  children: React.ReactNode;
}> = ({ position, radius = 0.95, title, children }) => (
  <group position={position}>
    {/* High-contrast dark sapphire glass background disc */}
    <mesh position={[0, 0, -0.06]}>
      <circleGeometry args={[radius * 0.98, 40]} />
      <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.1} transparent opacity={0.92} />
    </mesh>
    {/* Chrome lens bezel */}
    <mesh castShadow>
      <torusGeometry args={[radius, 0.055, 16, 48]} />
      <SteelMaterial roughness={0.16} />
    </mesh>
    {/* Particles / Molecules rendered inside lens */}
    <group position={[0, 0, 0.08]}>{children}</group>
    {title && <LabLabel position={[0, radius + 0.24, 0]} text={title} color="#0369a1" fontSize={0.21} />}
  </group>
);
