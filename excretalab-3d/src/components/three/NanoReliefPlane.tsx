import React, { useMemo } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

export interface NanoReliefPlaneProps {
  albedoUrl: string;
  normalUrl: string;
  depthUrl: string;
  width: number;
  height: number;
  position?: [number, number, number];
  reliefDepth?: number;
  opacity?: number;
  depthWrite?: boolean;
  renderOrder?: number;
  xrayMode?: boolean;
  highlightColor?: string;
  emissiveIntensity?: number;
  pathologyUrl?: string;
  pathologyBlend?: number; // 0..1 cross-fade overlay using identical depth+normal relief!
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
}

/**
 * Renders a Gemini Nano Banana 3 anatomical asset as a true 3D PBR displaced relief mesh:
 * - RGBA albedo with alphaCutout
 * - Camera-space 3D tangent normal map
 * - Monocular metric depth map driving 128x128 vertex displacement
 * - Optional pixel-aligned pathology overlay morphing smoothly with `pathologyBlend`
 */
export const NanoReliefPlane: React.FC<NanoReliefPlaneProps> = ({
  albedoUrl,
  normalUrl,
  depthUrl,
  width,
  height,
  position = [0, 0, 0],
  reliefDepth = 0.28,
  opacity = 1,
  depthWrite = true,
  renderOrder = 0,
  xrayMode = false,
  highlightColor,
  emissiveIntensity = 0,
  pathologyUrl,
  pathologyBlend = 0,
  onClick,
}) => {
  const [albedoRaw, normalRaw, depthRaw] = useTexture([albedoUrl, normalUrl, depthUrl]);
  const pathRaw = useTexture(pathologyUrl ?? albedoUrl);

  const { albedo, normal, depth, pathTex } = useMemo(() => {
    albedoRaw.colorSpace = THREE.SRGBColorSpace;
    albedoRaw.anisotropy = 8;
    normalRaw.colorSpace = THREE.NoColorSpace;
    normalRaw.anisotropy = 8;
    depthRaw.colorSpace = THREE.NoColorSpace;
    pathRaw.colorSpace = THREE.SRGBColorSpace;
    pathRaw.anisotropy = 8;
    return { albedo: albedoRaw, normal: normalRaw, depth: depthRaw, pathTex: pathRaw };
  }, [albedoRaw, normalRaw, depthRaw, pathRaw]);

  const showPathology = Boolean(pathologyUrl && pathologyBlend > 0.02);

  return (
    <group position={position}>
      {/* Healthy Base Relief */}
      <mesh
        castShadow={depthWrite}
        receiveShadow={depthWrite}
        renderOrder={renderOrder}
        onClick={onClick}
      >
        <planeGeometry args={[width, height, 112, 112]} />
        <meshPhysicalMaterial
          map={albedo}
          normalMap={normal}
          normalScale={new THREE.Vector2(1.05, 1.05)}
          displacementMap={depth}
          displacementScale={reliefDepth}
          displacementBias={-reliefDepth * 0.25}
          transparent
          depthWrite={depthWrite}
          alphaTest={0.04}
          opacity={xrayMode ? Math.min(opacity, 0.58) : opacity * (showPathology ? Math.max(0.15, 1 - pathologyBlend * 0.85) : 1)}
          color={xrayMode ? '#67e8f9' : highlightColor ?? '#ffffff'}
          emissive={xrayMode ? '#0891b2' : highlightColor ?? '#000000'}
          emissiveIntensity={xrayMode ? 0.55 : emissiveIntensity}
          roughness={0.34}
          metalness={0.04}
          clearcoat={0.42}
          clearcoatRoughness={0.25}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Pixel-Anchored Pathology Overlay sharing the same depth & normal relief */}
      {showPathology && (
        <mesh position={[0, 0, 0.015]} onClick={onClick}>
          <planeGeometry args={[width, height, 112, 112]} />
          <meshPhysicalMaterial
            map={pathTex}
            normalMap={normal}
            normalScale={new THREE.Vector2(1.05, 1.05)}
            displacementMap={depth}
            displacementScale={reliefDepth}
            displacementBias={-reliefDepth * 0.25}
            transparent
            alphaTest={0.04}
            opacity={xrayMode ? Math.min(0.62, pathologyBlend * opacity) : Math.min(1, pathologyBlend) * opacity}
            color={xrayMode ? '#67e8f9' : highlightColor ?? '#ffffff'}
            emissive={xrayMode ? '#0891b2' : highlightColor ?? '#000000'}
            emissiveIntensity={xrayMode ? 0.55 : emissiveIntensity}
            roughness={0.38}
            metalness={0.04}
            clearcoat={0.35}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
};
