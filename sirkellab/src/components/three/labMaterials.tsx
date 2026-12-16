import React, { useEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { getBrushedMetalMaps, getGranularMaps } from './pbr/textures';

export type V3 = [number, number, number];

export const GLASS_RENDER_ORDER = 3;

const glassCache = new Map<string, THREE.MeshPhysicalMaterial>();

export function getGlassMaterial(opacity = 0.14, tint = '#e0f2fe', edge = 0.52): THREE.MeshPhysicalMaterial {
  const key = `${opacity}:${tint}:${edge}`;
  const hit = glassCache.get(key);
  if (hit) return hit;

  const m = new THREE.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.5,
    ior: 1.5,
  });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
      float glassFr = clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
      float glassEdge = pow(glassFr, 2.3);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.58, 0.72, 0.76), glassEdge * 0.65);
      gl_FragColor.a = clamp(gl_FragColor.a + glassEdge * ${edge.toFixed(3)}, 0.0, 0.88);`,
    );
  };
  m.customProgramCacheKey = () => `sirkel-glass-${edge.toFixed(3)}`;
  glassCache.set(key, m);
  return m;
}

export const Glass: React.FC<{ opacity?: number; tint?: string; edge?: number }> = ({ opacity, tint, edge }) => (
  <primitive object={getGlassMaterial(opacity, tint, edge)} attach="material" />
);

export const SteelMaterial: React.FC<{ roughness?: number; color?: string }> = ({
  roughness = 0.22,
  color = '#d8dde3',
}) => {
  const maps = useMemo(() => getBrushedMetalMaps([1, 2]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={0.96}
      roughness={roughness}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.24, 0.24)}
      clearcoat={0.28}
      clearcoatRoughness={0.2}
    />
  );
};

export const ChromeMaterial: React.FC<{ color?: string; roughness?: number }> = ({
  color = '#eef2f6',
  roughness = 0.08,
}) => (
  <meshPhysicalMaterial
    color={color}
    metalness={1}
    roughness={roughness}
    clearcoat={0.6}
    clearcoatRoughness={0.08}
  />
);

export const BrassMaterial: React.FC<{ color?: string; roughness?: number }> = ({
  color = '#d6a23e',
  roughness = 0.24,
}) => {
  const maps = useMemo(() => getBrushedMetalMaps([1, 1]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={0.95}
      roughness={roughness}
      normalMap={maps.normalMap}
      clearcoat={0.25}
      clearcoatRoughness={0.18}
    />
  );
};

export const CastIronMaterial: React.FC<{ color?: string }> = ({ color = '#394655' }) => {
  const maps = useMemo(() => getGranularMaps('#94a3b8', 0.16, [3, 3]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={0.32}
      roughness={0.48}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.32, 0.32)}
      clearcoat={0.35}
      clearcoatRoughness={0.35}
    />
  );
};

export const RubberMaterial: React.FC<{ color?: string }> = ({ color = '#2b3139' }) => {
  const maps = useMemo(() => getGranularMaps('#808080', 0.12, [4, 4]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={0.05}
      roughness={0.8}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.18, 0.18)}
      clearcoat={0.1}
      clearcoatRoughness={0.6}
    />
  );
};

export const PaintMaterial: React.FC<{
  color: string;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
}> = ({
  color,
  roughness = 0.34,
  metalness = 0.24,
  emissive,
  emissiveIntensity = 0,
  transparent = false,
  opacity = 1,
}) => (
  <meshPhysicalMaterial
    color={color}
    metalness={metalness}
    roughness={roughness}
    clearcoat={0.82}
    clearcoatRoughness={0.14}
    emissive={emissive ?? '#000000'}
    emissiveIntensity={emissiveIntensity}
    transparent={transparent}
    opacity={opacity}
  />
);

export const AcrylicMaterial: React.FC<{ color: string; opacity?: number }> = ({
  color,
  opacity = 0.62,
}) => (
  <meshPhysicalMaterial
    color={color}
    transparent
    opacity={opacity}
    roughness={0.12}
    metalness={0.04}
    clearcoat={0.92}
    clearcoatRoughness={0.06}
    ior={1.49}
    depthWrite={false}
    side={THREE.DoubleSide}
  />
);

export const OpticalMetalMaterial: React.FC<{
  repeat?: [number, number];
  color?: string;
  roughness?: number;
}> = ({ repeat = [3, 1], color = '#ffffff', roughness = 0.38 }) => {
  const src = useTexture(`${import.meta.env.BASE_URL}textures/optical-metal.webp`);
  const tex = useMemo(() => {
    const t = src.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, repeat[0], repeat[1]]);
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <meshPhysicalMaterial
      map={tex}
      color={color}
      metalness={0.75}
      roughness={roughness}
      clearcoat={0.2}
      clearcoatRoughness={0.25}
    />
  );
};

export const OakWoodMaterial: React.FC<{
  repeat?: [number, number];
  color?: string;
  roughness?: number;
}> = ({ repeat = [1.5, 1], color = '#ffffff', roughness = 0.72 }) => {
  const src = useTexture(`${import.meta.env.BASE_URL}textures/wood-rough.webp`);
  const tex = useMemo(() => {
    const t = src.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, repeat[0], repeat[1]]);
  useEffect(() => () => tex.dispose(), [tex]);

  return <meshStandardMaterial map={tex} color={color} roughness={roughness} metalness={0} envMapIntensity={0.65} />;
};

/** Point-to-point cylinder / rod / taut line helper. */
export const Rod: React.FC<{
  a: V3;
  b: V3;
  radius: number;
  children: React.ReactNode;
  castShadow?: boolean;
  radialSegments?: number;
}> = ({ a, b, radius, children, castShadow = true, radialSegments = 14 }) => {
  const { mid, len, quat } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const d = vb.clone().sub(va);
    const length = Math.max(1e-4, d.length());
    return {
      mid: va.clone().add(vb).multiplyScalar(0.5),
      len: length,
      quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a[0], a[1], a[2], b[0], b[1], b[2]]);

  return (
    <mesh position={mid} quaternion={quat} castShadow={castShadow} receiveShadow>
      <cylinderGeometry args={[radius, radius, len, radialSegments]} />
      {children}
    </mesh>
  );
};
