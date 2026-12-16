import React, { useEffect, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { computeEyeOptics } from '../../../physics/opticsEngine';
import { useOptics } from '../../../store/OpticsContext';
import { GlassLens3D, RayBeam3D } from '../OpticalPrimitives';
import { TABLE_TOP_BY_MODULE } from '../tableLayout';

const EYE_TABLE_TOP_Y = TABLE_TOP_BY_MODULE.eye;

/**
 * Part of a sphere whose pole points to the front of the eye (−x, towards the cornea),
 * so θ measures the angle from the visual axis:
 *  - θ from `thetaStart` leaves a round opening at the front (the cornea's place);
 *  - φ ∈ [0.9π, 2.1π] keeps the far half (z ≤ 0) plus a small lip, so the cut faces the camera.
 */
function eyeShellGeometry(radius: number, thetaStart: number, thetaLength: number) {
  const g = new THREE.SphereGeometry(radius, 72, 48, Math.PI * 0.9, Math.PI * 1.2, thetaStart, thetaLength);
  g.rotateZ(Math.PI / 2); // (x, y, z) → (−y, x, z): pole +y becomes −x
  return g;
}

export const EyeLabScene: React.FC = () => {
  const {
    eyeCondition,
    eyeObjectMode,
    eyeLightIntensity,
    eyeCorrectionType,
    eyeCorrectionDiopter,
    eyePatient,
  } = useOptics();

  const irisTex = useLoader(THREE.TextureLoader, `${import.meta.env.BASE_URL}textures/eye-iris.webp`);
  const scleraTex = useLoader(THREE.TextureLoader, `${import.meta.env.BASE_URL}textures/eye-sclera.webp`);

  const optics = useMemo(
    () =>
      computeEyeOptics({
        condition: eyeCondition,
        objectDistanceMode: eyeObjectMode,
        lightIntensity: eyeLightIntensity,
        correctionDiopter: eyeCorrectionDiopter,
        correctionType: eyeCorrectionType,
        patient: eyePatient,
      }),
    [eyeCondition, eyeObjectMode, eyeLightIntensity, eyeCorrectionDiopter, eyeCorrectionType, eyePatient]
  );

  // Eyeball centered at x = 2.2 (facing left -x toward incoming light)
  const eyeCenterX = 2.2;
  const baseRadius = 2.4;

  const { scleraGeo, retinaGeo } = useMemo(
    () => ({
      // Corneal opening: radius ≈ r·sin(0.45) ≈ 1.04, matching the iris (1.05).
      scleraGeo: eyeShellGeometry(baseRadius, 0.45, Math.PI - 0.45),
      // Retina lines the posterior wall, from just in front of the equator to the back pole.
      retinaGeo: eyeShellGeometry(baseRadius * 0.94, Math.PI * 0.42, Math.PI * 0.58),
    }),
    []
  );
  useEffect(
    () => () => {
      scleraGeo.dispose();
      retinaGeo.dispose();
    },
    [scleraGeo, retinaGeo]
  );
  const axialScale = optics.eyeballAxialScale;
  const retinaX = eyeCenterX + baseRadius * axialScale * 0.94;
  const corneaX = eyeCenterX - baseRadius * axialScale * 0.98;
  const irisX = corneaX + 0.55;
  const lensX = irisX + 0.45;
  const glassLensX = corneaX - 1.35;

  // Focal convergence X inside/beyond eyeball
  const focalX = retinaX + optics.focusOffsetMm * 0.22;
  const focalX2 = focalX + optics.astigmatismSplitMm * 0.28;

  const incomingStartX = eyeObjectMode === 'jauh' ? -7.2 : -4.2;

  return (
    <group>
      {/* Corrective Eyeglass Lens in front of cornea */}
      {eyeCorrectionType !== 'none' && (
        <group>
          <GlassLens3D
            variant={
              eyeCorrectionType === 'concave'
                ? 'concave'
                : eyeCorrectionType === 'bifocal'
                ? 'bifocal'
                : eyeCorrectionType === 'cylindrical'
                ? 'cylindrical'
                : 'convex'
            }
            height={2.8}
            thickness={0.34}
            position={[glassLensX, 0, 0]}
          />
          <Text position={[glassLensX, 1.85, 0]} fontSize={0.26} color="#0284c7" anchorX="center">
            {`Lensa Koreksi (${eyeCorrectionDiopter > 0 ? '+' : ''}${eyeCorrectionDiopter.toFixed(2)} D)`}
          </Text>
        </group>
      )}

      {/* 3D Cutaway Human Eyeball (Upper-front cutaway so inner lens & rays are clearly visible) */}
      <group position={[eyeCenterX, 0, 0]}>
        {/* Outer Sclera: far half-shell (cut faces the camera) with a corneal opening at the front */}
        <mesh geometry={scleraGeo} scale={[axialScale, 1, 1]} receiveShadow>
          {/* Wet sclera: tissue base + clear tear-film coat */}
          <meshPhysicalMaterial
            map={scleraTex}
            color="#f7f1ea"
            roughness={0.5}
            clearcoat={1}
            clearcoatRoughness={0.08}
            sheen={0.3}
            sheenColor="#ffe9e0"
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Inner Retina Golden-Rose Cup Lining */}
        <mesh geometry={retinaGeo} scale={[axialScale, 1, 1]}>
          <meshPhysicalMaterial
            color="#d9533f"
            emissive="#7f1d1d"
            emissiveIntensity={0.15}
            roughness={0.45}
            clearcoat={0.7}
            clearcoatRoughness={0.15}
            side={THREE.BackSide}
          />
        </mesh>

        {/* Optic Nerve Stem exiting back */}
        <mesh
          position={[baseRadius * axialScale + 0.55, -0.25, 0]}
          rotation={[0, 0, Math.PI / 2 - 0.15]}
        >
          <cylinderGeometry args={[0.38, 0.48, 1.4, 20]} />
          <meshPhysicalMaterial color="#e9c6b1" roughness={0.6} sheen={0.5} sheenColor="#fff1ea" clearcoat={0.4} clearcoatRoughness={0.2} />
        </mesh>

        {/* Bulging Transparent Cornea Dome */}
        <mesh position={[-baseRadius * axialScale * 0.85, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <sphereGeometry args={[1.25, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
          {/* Cornea: clear tissue, n ≈ 1.376 */}
          <meshPhysicalMaterial
            color="#ffffff"
            transmission={1}
            thickness={0.25}
            roughness={0}
            ior={1.376}
            specularIntensity={1}
            envMapIntensity={1.4}
            side={THREE.FrontSide}
          />
        </mesh>
      </group>

      {/* Iris & Dynamic Pupil */}
      <group position={[irisX, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <ringGeometry args={[optics.pupilRadius, 1.05, 48]} />
          <meshPhysicalMaterial map={irisTex} side={THREE.DoubleSide} roughness={0.55} clearcoat={1} clearcoatRoughness={0.05} />
        </mesh>
        <mesh position={[0, 0, 0.01]}>
          <circleGeometry args={[optics.pupilRadius, 36]} />
          <meshBasicMaterial color="#020617" side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Ciliary Muscles (top & bottom anchors holding crystalline lens) */}
      {[1.05, -1.05].map((cy) => (
        <mesh key={cy} position={[lensX, cy, 0]} castShadow>
          <capsuleGeometry args={[0.17, 0.4, 6, 16]} />
          <meshPhysicalMaterial color="#a3263a" roughness={0.5} clearcoat={0.5} clearcoatRoughness={0.2} sheen={0.4} sheenColor="#ffb4b4" />
        </mesh>
      ))}

      {/* Crystalline Eye Lens (dynamically bulges with accommodation) */}
      <GlassLens3D
        variant="convex"
        height={1.65}
        thickness={0.32 * optics.lensBulgeScale}
        position={[lensX, 0, 0]}
        color="#fde7c0"
        bare
      />

      {/* Display stand: the anatomical model rests in a cradle on a post */}
      <group position={[eyeCenterX, 0, 0]}>
        <mesh position={[0, -2.42, 0]} castShadow>
          <cylinderGeometry args={[0.9, 0.9, 0.08, 48]} />
          <meshStandardMaterial color="#1d2025" metalness={0.72} roughness={0.42} />
        </mesh>
        <mesh position={[0, (-2.46 + EYE_TABLE_TOP_Y) / 2, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, -2.46 - EYE_TABLE_TOP_Y, 20]} />
          <meshStandardMaterial color="#c9ced4" metalness={1} roughness={0.28} />
        </mesh>
        <mesh position={[0, EYE_TABLE_TOP_Y + 0.05, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.1, 1.2, 0.1, 48]} />
          <meshStandardMaterial color="#1d2025" metalness={0.72} roughness={0.42} />
        </mesh>
      </group>

      {/* Retina Target Dot */}
      <mesh position={[retinaX, 0, 0]}>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshBasicMaterial color={optics.isSharp ? '#16a34a' : '#f59e0b'} />
      </mesh>

      {/* Anatomy Labels */}
      <Text position={[corneaX - 0.1, 1.75, 0]} fontSize={0.22} color="#334155" anchorX="center">
        Kornea
      </Text>
      <Text position={[irisX, -1.55, 0]} fontSize={0.22} color="#334155" anchorX="center">
        Iris & Pupil
      </Text>
      <Text position={[lensX + 0.1, 1.75, 0]} fontSize={0.22} color="#334155" anchorX="center">
        Lensa Mata
      </Text>
      <Text position={[retinaX + 0.2, 1.85, 0]} fontSize={0.24} color="#be123c" anchorX="center">
        Retina
      </Text>

      {/* Incoming & Converging Light Rays */}
      {[-0.68, 0.68].map((rayY, idx) => {
        const entryY = eyeObjectMode === 'jauh' ? rayY : rayY * 0.25;
        const lensEntryY = rayY * Math.min(1, optics.pupilRadius / 0.36);
        const startPt: [number, number, number] = [incomingStartX, entryY, 0];
        const preGlassPt: [number, number, number] =
          eyeCorrectionType !== 'none' ? [glassLensX, entryY * 0.96, 0] : [lensX, lensEntryY, 0];

        return (
          <group key={idx}>
            <RayBeam3D start={startPt} end={preGlassPt} color="#f59e0b" radius={0.024} />
            {eyeCorrectionType !== 'none' && (
              <RayBeam3D
                start={preGlassPt}
                end={[lensX, lensEntryY, 0]}
                color="#f59e0b"
                radius={0.024}
              />
            )}
            <RayBeam3D
              start={[lensX, lensEntryY, 0]}
              end={[focalX, 0, 0]}
              color={optics.isSharp ? '#16a34a' : '#ef4444'}
              radius={0.026}
            />
            {optics.astigmatismSplitMm > 0.4 && (
              <RayBeam3D
                start={[lensX, lensEntryY * 0.85, 0.12]}
                end={[focalX2, 0.18, 0]}
                color="#8b5cf6"
                radius={0.022}
              />
            )}
          </group>
        );
      })}

      {/* Focal convergence indicator */}
      <mesh position={[focalX, 0, 0]}>
        <sphereGeometry args={[0.13, 16, 16]} />
        <meshBasicMaterial color={optics.isSharp ? '#16a34a' : '#ef4444'} />
      </mesh>
    </group>
  );
};
