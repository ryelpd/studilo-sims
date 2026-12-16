import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePbrMaps } from './textures';
import { useUi } from '../../store/uiStore';

interface AnimatedWaterMaterialProps {
  color?: THREE.ColorRepresentation;
  opacity?: number;
  repeat?: [number, number];
  speedX?: number;
  speedY?: number;
  roughness?: number;
  metalness?: number;
  normalScale?: number;
  side?: THREE.Side;
  depthWrite?: boolean;
}

/**
 * Lightweight animated PBR water material using sea_water normal/albedo maps
 * with UV scrolling ripples and crisp daylight sky specular highlights.
 */
export const AnimatedWaterMaterial: React.FC<AnimatedWaterMaterialProps> = ({
  color = '#2b8cc4',
  opacity = 0.84,
  repeat = [3, 2],
  speedX = 0.08,
  speedY = 0.03,
  roughness = 0.14,
  metalness = 0.12,
  normalScale = 0.75,
  side = THREE.DoubleSide,
  depthWrite = false,
}) => {
  const quality = useUi((s) => s.quality);
  const baseMaps = usePbrMaps('sea_water', repeat);

  const maps = useMemo(() => {
    const map = baseMaps.map.clone();
    const normalMap = baseMaps.normalMap.clone();
    const roughnessMap = baseMaps.roughnessMap.clone();
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    map.needsUpdate = true;
    normalMap.needsUpdate = true;
    roughnessMap.needsUpdate = true;
    return { map, normalMap, roughnessMap };
  }, [baseMaps]);

  const ns = useMemo(
    () => new THREE.Vector2(quality === 'high' ? normalScale : normalScale * 0.4, quality === 'high' ? normalScale : normalScale * 0.4),
    [quality, normalScale]
  );

  const tRef = useRef(0);
  useFrame((_, dt) => {
    const mult = quality === 'high' ? 1 : 0.45;
    tRef.current += Math.min(0.05, dt) * mult;
    maps.normalMap.offset.set(tRef.current * speedX, tRef.current * speedY);
    maps.map.offset.set(tRef.current * speedX * 0.4, -tRef.current * speedY * 0.3);
  });

  return (
    <meshStandardMaterial
      map={maps.map}
      normalMap={maps.normalMap}
      roughnessMap={maps.roughnessMap}
      normalScale={ns}
      color={color}
      roughness={roughness}
      metalness={metalness}
      envMapIntensity={quality === 'high' ? 1.15 : 0.75}
      transparent
      opacity={opacity}
      side={side}
      depthWrite={depthWrite}
    />
  );
};
