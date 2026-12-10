import React, { useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { computeEyeOptics } from '../../../physics/opticsEngine';
import { useOptics } from '../../../store/OpticsContext';
import { GlassLens3D, RayBeam3D } from '../OpticalPrimitives';

export const EyeLabScene: React.FC = () => {
  const {
    eyeCondition,
    eyeObjectMode,
    eyeLightIntensity,
    eyeCorrectionType,
    eyeCorrectionDiopter,
  } = useOptics();

  const irisTex = useLoader(THREE.TextureLoader, '/textures/eye-iris.webp');
  const scleraTex = useLoader(THREE.TextureLoader, '/textures/eye-sclera.webp');

  const optics = useMemo(
    () =>
      computeEyeOptics({
        condition: eyeCondition,
        objectDistanceMode: eyeObjectMode,
        lightIntensity: eyeLightIntensity,
        correctionDiopter: eyeCorrectionDiopter,
        correctionType: eyeCorrectionType,
      }),
    [eyeCondition, eyeObjectMode, eyeLightIntensity, eyeCorrectionDiopter, eyeCorrectionType]
  );

  // Eyeball centered at x = 2.2 (facing left -x toward incoming light)
  const eyeCenterX = 2.2;
  const baseRadius = 2.4;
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
        {/* Outer Sclera Half-Shell Cutaway (bottom + back hemisphere) */}
        <mesh scale={[axialScale, 1, 1]} rotation={[0, 0, 0]} receiveShadow>
          <sphereGeometry args={[baseRadius, 40, 32, -Math.PI * 0.15, Math.PI * 1.15, 0.25, Math.PI - 0.5]} />
          <meshStandardMaterial
            map={scleraTex}
            color="#f8fafc"
            roughness={0.45}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Inner Retina Golden-Rose Cup Lining */}
        <mesh scale={[axialScale, 1, 1]}>
          <sphereGeometry args={[baseRadius * 0.94, 36, 28, -Math.PI * 0.48, Math.PI * 0.96, 0.3, Math.PI - 0.6]} />
          <meshStandardMaterial
            color="#fb7185"
            emissive="#f43f5e"
            emissiveIntensity={0.18}
            roughness={0.5}
            side={THREE.BackSide}
          />
        </mesh>

        {/* Optic Nerve Stem exiting back */}
        <mesh
          position={[baseRadius * axialScale + 0.55, -0.25, 0]}
          rotation={[0, 0, Math.PI / 2 - 0.15]}
        >
          <cylinderGeometry args={[0.38, 0.48, 1.4, 20]} />
          <meshStandardMaterial color="#fda4af" roughness={0.55} />
        </mesh>

        {/* Bulging Transparent Cornea Dome */}
        <mesh position={[-baseRadius * axialScale * 0.85, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <sphereGeometry args={[1.25, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
          <meshPhysicalMaterial
            color="#e0f2fe"
            transparent
            opacity={0.34}
            roughness={0.05}
            transmission={0.75}
            clearcoat={1}
          />
        </mesh>
      </group>

      {/* Iris & Dynamic Pupil */}
      <group position={[irisX, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <ringGeometry args={[optics.pupilRadius, 1.05, 48]} />
          <meshStandardMaterial map={irisTex} side={THREE.DoubleSide} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.01]}>
          <circleGeometry args={[optics.pupilRadius, 36]} />
          <meshBasicMaterial color="#020617" side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Ciliary Muscles (top & bottom anchors holding crystalline lens) */}
      <mesh position={[lensX, 1.05, 0]}>
        <boxGeometry args={[0.35, 0.42, 0.7]} />
        <meshStandardMaterial color="#e11d48" roughness={0.6} />
      </mesh>
      <mesh position={[lensX, -1.05, 0]}>
        <boxGeometry args={[0.35, 0.42, 0.7]} />
        <meshStandardMaterial color="#e11d48" roughness={0.6} />
      </mesh>

      {/* Crystalline Eye Lens (dynamically bulges with accommodation) */}
      <GlassLens3D
        variant="convex"
        height={1.65}
        thickness={0.32 * optics.lensBulgeScale}
        position={[lensX, 0, 0]}
        color="#bae6fd"
      />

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
