import React, { useEffect, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';
import { PostMount3D } from './OpticalPrimitives';
import { getScleraMap } from './pbr/textures';

interface Props {
  position: [number, number, number];
  radius?: number;
  /** Table height the display post stands on. */
  standBaseY: number;
  label?: string;
  /** Lights up the label when light reaches the eye. */
  seesLight?: boolean;
}

/** Iris radius as a fraction of the eyeball radius (≈ 6 mm iris on a 12 mm eyeball). */
const IRIS_FRACTION = 0.5;

/**
 * A model human eye looking along +x. The sclera is a shell with a round opening at the
 * front; the textured iris (with its pupil) fills the opening and a clear corneal dome
 * bulges over it, so the iris is seen through the cornea as on a real eye.
 */
export const ObserverEye3D: React.FC<Props> = ({ position, radius = 0.36, standBaseY, label, seesLight = false }) => {
  const irisTex = useLoader(THREE.TextureLoader, `${import.meta.env.BASE_URL}textures/eye-iris.webp`);
  useMemo(() => {
    irisTex.colorSpace = THREE.SRGBColorSpace;
    irisTex.anisotropy = 8;
  }, [irisTex]);
  const scleraMap = useMemo(() => getScleraMap(), []);

  const thetaLimbus = Math.asin(IRIS_FRACTION);
  const irisR = radius * IRIS_FRACTION;
  const irisX = radius * Math.cos(thetaLimbus);
  const corneaR = radius * 0.62;
  // Place the corneal sphere so its base circle meets the limbus and its apex bulges forward.
  const corneaCap = Math.asin(Math.min(1, irisR / corneaR));
  const corneaCenterX = irisX - corneaR * Math.cos(corneaCap);

  const { scleraGeo, corneaGeo } = useMemo(() => {
    // Sphere pole on +y, rotated onto +x; θ from the pole leaves the opening for the iris.
    const sclera = new THREE.SphereGeometry(radius, 64, 40, 0, Math.PI * 2, thetaLimbus, Math.PI - thetaLimbus);
    sclera.rotateZ(-Math.PI / 2);
    const cornea = new THREE.SphereGeometry(corneaR, 48, 16, 0, Math.PI * 2, 0, corneaCap);
    cornea.rotateZ(-Math.PI / 2);
    return { scleraGeo: sclera, corneaGeo: cornea };
  }, [radius, thetaLimbus, corneaR, corneaCap]);
  useEffect(
    () => () => {
      scleraGeo.dispose();
      corneaGeo.dispose();
    },
    [scleraGeo, corneaGeo]
  );

  return (
    <group position={position}>
      {/* Sclera: moist but matte tissue (a light clearcoat is the tear film) */}
      <mesh geometry={scleraGeo} castShadow>
        <meshPhysicalMaterial
          map={scleraMap}
          roughness={0.42}
          clearcoat={0.55}
          clearcoatRoughness={0.18}
          envMapIntensity={0.55}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Iris + pupil (from the photo texture), slightly recessed behind the cornea */}
      <mesh position={[irisX - radius * 0.015, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <circleGeometry args={[irisR * 1.02, 64]} />
        <meshStandardMaterial map={irisTex} roughness={0.7} envMapIntensity={0.3} />
      </mesh>
      {/* Cornea: clear dome with a wet highlight */}
      <mesh geometry={corneaGeo} position={[corneaCenterX, 0, 0]}>
        <meshPhysicalMaterial
          color="#ffffff"
          transmission={1}
          roughness={0.0}
          thickness={0.04}
          ior={1.376}
          clearcoat={1}
          clearcoatRoughness={0}
          envMapIntensity={0.9}
          side={THREE.FrontSide}
        />
      </mesh>
      <PostMount3D topY={-radius} baseY={standBaseY - position[1]} />
      {label && (
        <Billboard position={[0, radius + 0.35, 0.4]}>
          <Text
            fontSize={0.24}
            color={seesLight ? '#15803d' : '#0f172a'}
            anchorX="center"
            outlineWidth={0.014}
            outlineColor="#ffffff"
          >
            {label}
          </Text>
        </Billboard>
      )}
    </group>
  );
};
