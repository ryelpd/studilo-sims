import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { BorosilicateBeaker, MicroLensBubble, SteelMaterial } from '../labGlassware';
import { useMateri } from '../../../store/MateriContext';
import { evaluateMixture, SOLUTES } from '../../../chemistry/chemistryEngine';

export const MixingBenchScene: React.FC = () => {
  const { solvent, solute, scoops, isStirring, settleSec, tyndallOn, microView } = useMateri();

  const evalMix = useMemo(
    () => evaluateMixture(solvent, solute, scoops, isStirring, settleSec),
    [solvent, solute, scoops, isStirring, settleSec],
  );
  const soluteSpec = SOLUTES[solute];

  const stirrerRef = useRef<THREE.Group>(null);
  const particlesRef = useRef<THREE.Mesh[]>([]);
  const microDotsRef = useRef<THREE.Mesh[]>([]);

  const particleSeeds = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        angle: (i / 24) * Math.PI * 2 * 2.3,
        r: 0.12 + ((i * 29) % 100) / 160,
        yNorm: ((i * 43) % 100) / 100,
        speed: 0.6 + (i % 5) * 0.25,
      })),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (stirrerRef.current) {
      if (isStirring) {
        const ang = t * 5.2;
        stirrerRef.current.position.set(Math.cos(ang) * 0.34, TABLE_TOP_Y + 0.35, Math.sin(ang) * 0.34);
        stirrerRef.current.rotation.z = Math.sin(ang) * 0.08;
      } else {
        stirrerRef.current.position.set(0.32, TABLE_TOP_Y + 0.55, 0);
        stirrerRef.current.rotation.z = -0.18;
      }
    }

    // Animate suspended particles inside main beaker
    for (let i = 0; i < particleSeeds.length; i++) {
      const m = particlesRef.current[i];
      if (!m) continue;
      const s = particleSeeds[i];
      const swirl = isStirring ? t * 3.5 : t * 0.4;
      const a = s.angle + swirl;
      const sinkFactor = evalMix.sedimentLevel;
      const y = TABLE_TOP_Y + 0.2 + s.yNorm * 1.45 * (1 - sinkFactor * 0.78);
      m.position.set(Math.cos(a) * s.r, y, Math.sin(a) * s.r);
    }

    // Animate particles inside right MicroLensBubble
    for (let i = 0; i < particleSeeds.length; i++) {
      const m = microDotsRef.current[i];
      if (!m) continue;
      const s = particleSeeds[i];
      const angle = s.angle + t * (isStirring ? 2.2 : 0.45);
      const r = 0.2 + (i % 7) * 0.1;
      let py = Math.sin(angle) * r;
      if (evalMix.phaseSeparation > 0.2 && i < 12) {
        py = 0.25 + (i % 3) * 0.14;
      } else if (evalMix.sedimentLevel > 0.15) {
        py = THREE.MathUtils.lerp(py, -0.58 + (i % 4) * 0.07, evalMix.sedimentLevel);
      }
      m.position.set(Math.cos(angle) * r, py, 0);
    }
  });

  const BEAKER_R = 1.1;
  const BEAKER_H = 2.45;
  const LASER_Y = TABLE_TOP_Y + 1.05;

  return (
    <group>
      {/* Left Mounted Laser Pointer (Efek Tyndall) */}
      <group position={[-3.3, TABLE_TOP_Y, 0]}>
        <RoundedBox args={[0.9, 0.14, 0.9]} radius={0.03} position={[0, 0.07, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.45} />
        </RoundedBox>
        <mesh position={[0, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.06, 0.96, 16]} />
          <SteelMaterial roughness={0.22} />
        </mesh>
        {/* Anodized laser body */}
        <mesh position={[0.15, 1.05, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 0.95, 24]} />
          <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.25} />
        </mesh>
        <mesh position={[0.64, 1.05, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.06, 0.06, 0.04, 16]} />
          <meshBasicMaterial color={tyndallOn ? [0.4, 2.5, 0.8] : '#334155'} toneMapped={false} />
        </mesh>
        <LabLabel position={[0.1, 1.48, 0]} text="Senter Laser (Tyndall)" color="#059669" fontSize={0.22} />
      </group>

      {/* Laser Beams */}
      {tyndallOn && (
        <group>
          {/* Incident beam (laser -> beaker left wall) */}
          <mesh position={[-1.88, LASER_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.028, 0.028, 1.56, 12]} />
            <meshBasicMaterial color={[0.45, 2.6, 0.9]} toneMapped={false} />
          </mesh>

          {/* Beam inside liquid — bright volumetric cone for Colloid (Susu)! */}
          {evalMix.tyndallEffect === 'positif_kuat' && (
            <mesh position={[0, LASER_Y, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <cylinderGeometry args={[0.14, 0.075, BEAKER_R * 1.9, 24]} />
              <meshBasicMaterial
                color={[0.55, 2.8, 1.1]}
                transparent
                opacity={0.75}
                toneMapped={false}
              />
            </mesh>
          )}
          {evalMix.tyndallEffect === 'terhalang_keruh' && (
            <mesh position={[-0.45, LASER_Y, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <cylinderGeometry args={[0.18, 0.06, 1.0, 20]} />
              <meshBasicMaterial color="#4ade80" transparent opacity={0.38} />
            </mesh>
          )}
          {evalMix.tyndallEffect === 'negatif' && (
            <mesh position={[0, LASER_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.014, 0.014, BEAKER_R * 1.9, 10]} />
              <meshBasicMaterial color="#22c55e" transparent opacity={0.18} />
            </mesh>
          )}

          {/* Exit beam onto target plate when not blocked */}
          {evalMix.tyndallEffect !== 'terhalang_keruh' && (
            <mesh position={[1.55, LASER_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.025, 0.025, 0.9, 12]} />
              <meshBasicMaterial
                color={[0.4, 2.2, 0.85]}
                transparent
                opacity={evalMix.tyndallEffect === 'negatif' ? 0.95 : 0.45}
                toneMapped={false}
              />
            </mesh>
          )}
        </group>
      )}

      {/* Laser Catcher Screen */}
      <group position={[2.05, TABLE_TOP_Y, 0]}>
        <RoundedBox args={[0.14, 1.9, 1.2]} radius={0.03} position={[0, 0.95, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#f8fafc" roughness={0.65} />
        </RoundedBox>
        {tyndallOn && evalMix.tyndallEffect !== 'terhalang_keruh' && (
          <mesh position={[-0.08, 1.05, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <circleGeometry args={[evalMix.tyndallEffect === 'negatif' ? 0.07 : 0.14, 20]} />
            <meshBasicMaterial color={[0.45, 2.8, 0.95]} toneMapped={false} />
          </mesh>
        )}
      </group>

      {/* Center 500 mL Beaker */}
      <BorosilicateBeaker
        position={[0, TABLE_TOP_Y, 0]}
        radius={BEAKER_R}
        height={BEAKER_H}
        maxMl={500}
        fillFraction={0.68}
        liquidColor={evalMix.liquidColor}
        liquidOpacity={Math.min(0.92, 0.35 + evalMix.turbidity * 0.6)}
        sedimentLevel={evalMix.sedimentLevel}
        sedimentColor={soluteSpec.colorHex}
        oilLayerFraction={evalMix.phaseSeparation > 0.15 ? 0.18 * evalMix.phaseSeparation : 0}
      >
        {/* Macro suspended particles when heterogen or saturated */}
        {(evalMix.classification === 'heterogen' || evalMix.isSaturated) &&
          particleSeeds.map((_, i) => (
            <mesh
              key={i}
              ref={(el) => {
                if (el) particlesRef.current[i] = el;
              }}
            >
              <sphereGeometry args={[0.042, 10, 10]} />
              <meshStandardMaterial color={soluteSpec.colorHex} roughness={0.85} />
            </mesh>
          ))}
      </BorosilicateBeaker>

      {/* Glass Stirring Rod */}
      <group ref={stirrerRef} position={[0.32, TABLE_TOP_Y + 0.55, 0]}>
        <mesh position={[0, 1.35, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 2.85, 16]} />
          <meshPhysicalMaterial color="#e0f2fe" transmission={0.85} roughness={0.05} ior={1.5} />
        </mesh>
      </group>

      <LabLabel
        position={[-0.35, TABLE_TOP_Y + 2.88, 0]}
        text={`${evalMix.categoryLabel}`}
        color={evalMix.classification === 'homogen' ? '#059669' : evalMix.classification === 'koloid' ? '#0284c7' : '#d97706'}
        fontSize={0.2}
      />

      {/* Right Micro-View Magnifying Lens */}
      {microView && (
        <MicroLensBubble position={[3.95, TABLE_TOP_Y + 2.35, 0]} radius={1.0} title="Lensa Partikel (Mikro)">
          {particleSeeds.map((_, i) => {
            const isOil = evalMix.phaseSeparation > 0.2 && i < 12;
            const col = isOil
              ? '#facc15'
              : evalMix.classification === 'homogen'
                ? '#38bdf8'
                : evalMix.classification === 'koloid'
                  ? '#fef08a'
                  : soluteSpec.colorHex;
            const rad =
              evalMix.classification === 'homogen'
                ? 0.045
                : evalMix.classification === 'koloid'
                  ? 0.075
                  : 0.1;

            return (
              <mesh
                key={i}
                ref={(el) => {
                  if (el) microDotsRef.current[i] = el;
                }}
              >
                <sphereGeometry args={[rad, 14, 14]} />
                <meshPhysicalMaterial color={col} roughness={0.28} clearcoat={0.5} />
              </mesh>
            );
          })}
        </MicroLensBubble>
      )}
    </group>
  );
};
