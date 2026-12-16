import React, { useEffect, useMemo } from 'react';
import { useLoader, type ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';

/* ============================================================================
 * Realistic model eye (same build and textures as OptikaLab's observer eye):
 * a sclera shell with a round opening at the front, the photographic iris +
 * pupil filling the opening, and a clear corneal dome bulging over it.
 * Looks along local +X. `glow` lights the iris a little (e.g. "light reaches
 * the eye").
 * ========================================================================== */

const IRIS_FRACTION = 0.5;
const url = (f: string) => `${import.meta.env.BASE_URL}textures/${f}`;

export const RealEye: React.FC<{ r?: number; glow?: number } & ThreeElements['group']> = ({ r = 0.05, glow = 0, ...rest }) => {
  const [irisTex, scleraTex] = useLoader(THREE.TextureLoader, [url('eye-iris.webp'), url('eye-sclera.webp')]);
  useMemo(() => {
    for (const t of [irisTex, scleraTex]) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
    }
    scleraTex.wrapS = scleraTex.wrapT = THREE.RepeatWrapping;
  }, [irisTex, scleraTex]);

  const thetaLimbus = Math.asin(IRIS_FRACTION);
  const irisR = r * IRIS_FRACTION;
  const irisX = r * Math.cos(thetaLimbus);
  const corneaR = r * 0.62;
  const corneaCap = Math.asin(Math.min(1, irisR / corneaR));
  const corneaCenterX = irisX - corneaR * Math.cos(corneaCap);

  const { scleraGeo, corneaGeo } = useMemo(() => {
    // sphere pole on +Y rotated onto +X; θ from the pole leaves the opening for the iris
    const sclera = new THREE.SphereGeometry(r, 64, 40, 0, Math.PI * 2, thetaLimbus, Math.PI - thetaLimbus);
    sclera.rotateZ(-Math.PI / 2);
    const cornea = new THREE.SphereGeometry(corneaR, 48, 16, 0, Math.PI * 2, 0, corneaCap);
    cornea.rotateZ(-Math.PI / 2);
    return { scleraGeo: sclera, corneaGeo: cornea };
  }, [r, thetaLimbus, corneaR, corneaCap]);
  useEffect(
    () => () => {
      scleraGeo.dispose();
      corneaGeo.dispose();
    },
    [scleraGeo, corneaGeo],
  );

  return (
    <group {...rest}>
      {/* sclera: moist but matte tissue; the light clearcoat is the tear film */}
      <mesh geometry={scleraGeo} castShadow>
        <meshPhysicalMaterial map={scleraTex} roughness={0.42} clearcoat={0.55} clearcoatRoughness={0.18} envMapIntensity={0.55} side={THREE.DoubleSide} />
      </mesh>
      {/* iris + pupil, slightly recessed behind the cornea */}
      <mesh position={[irisX - r * 0.015, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <circleGeometry args={[irisR * 1.02, 64]} />
        <meshStandardMaterial map={irisTex} roughness={0.7} envMapIntensity={0.3} emissiveMap={irisTex} emissive="#ffffff" emissiveIntensity={0.12 + glow * 0.6} />
      </mesh>
      {/* cornea: clear dome with a wet highlight */}
      <mesh geometry={corneaGeo} position={[corneaCenterX, 0, 0]}>
        <meshPhysicalMaterial color="#ffffff" transmission={1} roughness={0} thickness={r * 0.11} ior={1.376} clearcoat={1} clearcoatRoughness={0} envMapIntensity={0.9} />
      </mesh>
    </group>
  );
};
