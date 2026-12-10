import React, { useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';
import { computeRefraction, MEDIUM_PRESETS } from '../../../physics/opticsEngine';
import { useOptics } from '../../../store/OpticsContext';
import {
  DashedRay3D,
  LaserEmitter3D,
  OpticalRail3D,
  Protractor3D,
  RayBeam3D,
} from '../OpticalPrimitives';

const RAINBOW = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
];

const PerforatedCardboard: React.FC<{ position: [number, number, number]; label: string }> = ({
  position,
  label,
}) => {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.95, -1.35);
    s.lineTo(0.95, -1.35);
    s.lineTo(0.95, 1.35);
    s.lineTo(-0.95, 1.35);
    s.closePath();

    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.2, 0, Math.PI * 2, true);
    s.holes.push(hole);
    return s;
  }, []);

  return (
    <group position={position}>
      <mesh position={[0, 0, -0.04]} castShadow receiveShadow>
        <extrudeGeometry args={[shape, { depth: 0.08, bevelEnabled: false }]} />
        <meshStandardMaterial color="#d97706" roughness={0.8} />
      </mesh>
      <mesh position={[0, -1.6, 0]}>
        <boxGeometry args={[0.45, 0.5, 0.5]} />
        <meshStandardMaterial color="#475569" metalness={0.3} roughness={0.6} />
      </mesh>
      <Text position={[0, 1.65, 0]} fontSize={0.26} color="#0f172a" anchorX="center">
        {label}
      </Text>
    </group>
  );
};

export const OpticalBenchScene: React.FC = () => {
  const {
    benchSubLab,
    propertyStation,
    cardboardShift,
    barrierType,
    reflectionAngleDeg,
    diffuseSurface,
    refractionAngleDeg,
    mediumTopId,
    mediumBottomId,
    showTools,
  } = useOptics();

  const woodTex = useLoader(THREE.TextureLoader, '/textures/wood-rough.webp');
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;

  const prismGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.35, -1.05);
    s.lineTo(1.35, -1.05);
    s.lineTo(0, 1.25);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.8, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04 });
    g.center();
    return g;
  }, []);

  // Sub-lab 1A: Sifat Cahaya
  if (benchSubLab === 'properties') {
    const aligned = Math.abs(cardboardShift) <= 0.22;

    return (
      <group>
        <OpticalRail3D length={16} y={-1.9} showRuler={showTools} />

        {/* Laser emitter stand on left */}
        <group position={[-6.5, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.24, 0.28, 1.1, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0.56, 0, 0]}>
            <sphereGeometry args={[0.14, 14, 14]} />
            <meshBasicMaterial color={propertyStation === 'dispersi' ? '#ffffff' : '#ef4444'} />
          </mesh>
          <mesh position={[0, -0.95, 0]}>
            <cylinderGeometry args={[0.09, 0.14, 1.8, 12]} />
            <meshStandardMaterial color="#475569" metalness={0.5} />
          </mesh>
        </group>

        {propertyStation === 'lurus' && (
          <group>
            <PerforatedCardboard position={[-3.2, 0, 0]} label="Karton 1" />
            <group position={[0, 0, cardboardShift]}>
              <PerforatedCardboard position={[0, 0, 0]} label="Karton 2 (Geser)" />
            </group>
            <PerforatedCardboard position={[3.2, 0, 0]} label="Karton 3" />

            {/* Back projection screen */}
            <mesh position={[6.2, 0, 0]} receiveShadow>
              <boxGeometry args={[0.16, 3.2, 3.2]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.7} />
            </mesh>

            {aligned ? (
              <>
                <RayBeam3D start={[-5.95, 0, 0]} end={[6.1, 0, 0]} color="#ef4444" />
                <mesh position={[6.1, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
                  <circleGeometry args={[0.22, 24]} />
                  <meshBasicMaterial color="#ef4444" />
                </mesh>
              </>
            ) : (
              <RayBeam3D start={[-5.95, 0, 0]} end={[0, 0, 0]} color="#ef4444" />
            )}
          </group>
        )}

        {propertyStation === 'medium' && (
          <group>
            {/* Barrier block in center */}
            <mesh position={[0, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.35, 3.0, 2.8]} />
              {barrierType === 'kaca_bening' ? (
                <meshPhysicalMaterial
                  color="#bae6fd"
                  transparent
                  opacity={0.35}
                  roughness={0.05}
                  transmission={0.75}
                />
              ) : barrierType === 'kertas_buram' ? (
                <meshStandardMaterial color="#f1f5f9" transparent opacity={0.78} roughness={0.9} />
              ) : (
                <meshStandardMaterial map={woodTex} roughness={0.88} />
              )}
            </mesh>
            <Text position={[0, 1.85, 0]} fontSize={0.28} color="#0f172a" anchorX="center">
              {barrierType === 'kaca_bening'
                ? 'Kaca Bening (Transparan)'
                : barrierType === 'kertas_buram'
                ? 'Kertas Buram (Translusen)'
                : 'Balok Kayu (Opak)'}
            </Text>

            {/* Back screen */}
            <mesh position={[5.6, 0, 0]} receiveShadow>
              <boxGeometry args={[0.16, 3.2, 3.2]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.7} />
            </mesh>

            <RayBeam3D start={[-5.95, 0, 0]} end={[-0.18, 0, 0]} color="#ef4444" />
            {barrierType === 'kaca_bening' && (
              <RayBeam3D start={[0.18, 0, 0]} end={[5.5, 0, 0]} color="#ef4444" opacity={0.95} />
            )}
            {barrierType === 'kertas_buram' && (
              <>
                <RayBeam3D start={[0.18, 0, 0]} end={[5.5, 0.75, 0.35]} color="#fca5a5" opacity={0.35} radius={0.05} />
                <RayBeam3D start={[0.18, 0, 0]} end={[5.5, -0.75, -0.35]} color="#fca5a5" opacity={0.35} radius={0.05} />
                <RayBeam3D start={[0.18, 0, 0]} end={[5.5, 0.1, -0.7]} color="#fca5a5" opacity={0.35} radius={0.05} />
              </>
            )}
          </group>
        )}

        {propertyStation === 'pantul' && (
          <group>
            {/* Angled mirror at center */}
            <group position={[1.5, 0, 0]} rotation={[0, 0, Math.PI / 4]}>
              <mesh castShadow>
                <boxGeometry args={[0.12, 3.2, 2.4]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.08} />
              </mesh>
              <mesh position={[0.09, 0, 0]}>
                <boxGeometry args={[0.08, 3.28, 2.48]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
            </group>

            {/* Target screen on top-back */}
            <mesh position={[1.5, 3.2, 0]} rotation={[0, 0, Math.PI / 2]}>
              <boxGeometry args={[0.14, 2.6, 2.6]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>

            <RayBeam3D start={[-5.95, 0, 0]} end={[1.45, 0, 0]} color="#ef4444" />
            <RayBeam3D start={[1.45, 0, 0]} end={[1.45, 3.12, 0]} color="#ef4444" />
            <DashedRay3D
              points={[
                [1.45, 0, 0],
                [-0.5, 1.95, 0],
              ]}
              color="#64748b"
            />
          </group>
        )}

        {propertyStation === 'dispersi' && (
          <group>
            {/* Triangular 3D Glass Prism */}
            <mesh geometry={prismGeo} position={[0, 0.1, 0]} castShadow>
              <meshPhysicalMaterial
                color="#e0f2fe"
                transparent
                opacity={0.48}
                roughness={0.04}
                transmission={0.72}
                ior={1.54}
                clearcoat={1}
              />
            </mesh>
            <Text position={[0, 1.85, 0]} fontSize={0.28} color="#0f172a" anchorX="center">
              Prisma Kaca (Dispersi Spektrum)
            </Text>

            {/* Screen on right */}
            <mesh position={[6.0, -0.35, 0]} receiveShadow>
              <boxGeometry args={[0.16, 3.8, 3.2]} />
              <meshStandardMaterial color="#0f172a" roughness={0.85} />
            </mesh>

            {/* Incoming white light */}
            <RayBeam3D start={[-5.95, 0, 0]} end={[-0.72, 0, 0]} color="#ffffff" radius={0.045} />

            {/* Refracted 7 rainbow colors inside & exiting prism */}
            {RAINBOW.map((col, idx) => {
              const offset = (idx - 3) * 0.34;
              const exitY = -0.15 + offset * 0.25;
              const screenY = -0.35 + offset;
              return (
                <group key={col}>
                  <RayBeam3D
                    start={[-0.72, 0, 0]}
                    end={[0.68, exitY, 0]}
                    color={col}
                    radius={0.022}
                    animatePhoton={false}
                  />
                  <RayBeam3D
                    start={[0.68, exitY, 0]}
                    end={[5.9, screenY, 0]}
                    color={col}
                    radius={0.03}
                  />
                </group>
              );
            })}
          </group>
        )}
      </group>
    );
  }

  // Sub-lab 1B: Hukum Pemantulan
  if (benchSubLab === 'reflection') {
    const rad = (reflectionAngleDeg * Math.PI) / 180;
    const len = 5.4;
    const srcX = -Math.sin(rad) * len;
    const srcY = Math.cos(rad) * len - 0.8;
    const hitY = -0.8;
    const refX = Math.sin(rad) * len;
    const refY = Math.cos(rad) * len - 0.8;

    return (
      <group>
        {/* Horizontal surface (beveled silver mirror on anodized frame vs rough wood) */}
        {diffuseSurface ? (
          <mesh position={[0, hitY - 0.14, 0]} receiveShadow>
            <boxGeometry args={[12, 0.26, 4.5]} />
            <meshStandardMaterial map={woodTex} roughness={0.92} />
          </mesh>
        ) : (
          <group position={[0, hitY - 0.14, 0]}>
            {/* Anodized aluminum base frame */}
            <mesh receiveShadow castShadow>
              <boxGeometry args={[12.2, 0.26, 4.7]} />
              <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.35} />
            </mesh>
            {/* Polished silver mirror top plate */}
            <mesh position={[0, 0.11, 0]} receiveShadow>
              <boxGeometry args={[11.7, 0.06, 4.2]} />
              <meshStandardMaterial
                color="#f8fafc"
                metalness={0.96}
                roughness={0.04}
                envMapIntensity={1.6}
              />
            </mesh>
          </group>
        )}

        {/* Dashed Normal Line */}
        <DashedRay3D
          points={[
            [0, hitY, 0],
            [0, hitY + 4.4, 0],
          ]}
          color="#475569"
        />
        <Billboard position={[0, hitY + 4.55, 0]}>
          <Text fontSize={0.26} color="#334155" anchorX="center">
            Garis Normal
          </Text>
        </Billboard>

        {showTools && <Protractor3D position={[0, hitY + 0.02, 0.04]} radius={2.6} />}

        {/* Realistic Laser Pointer */}
        <LaserEmitter3D
          position={[srcX, srcY, 0]}
          rotationZ={rad - Math.PI}
          beamColor="#ef4444"
        />

        {!diffuseSurface ? (
          <>
            <RayBeam3D start={[srcX, srcY, 0]} end={[0, hitY, 0]} color="#ef4444" />
            <RayBeam3D start={[0, hitY, 0]} end={[refX, refY, 0]} color="#2563eb" />
          </>
        ) : (
          // 5 parallel incoming rays scattering in irregular diffuse directions
          [-1.6, -0.8, 0, 0.8, 1.6].map((offsetX, i) => {
            const scatterAngles = [-0.65, 0.15, 0.85, -0.25, 0.48];
            const ang = scatterAngles[i];
            const sx = offsetX - Math.sin(rad) * 4.2;
            const sy = hitY + Math.cos(rad) * 4.2;
            const ex = offsetX + Math.sin(ang) * 4.0;
            const ey = hitY + Math.cos(ang) * 4.0;
            return (
              <group key={offsetX}>
                <RayBeam3D start={[sx, sy, 0]} end={[offsetX, hitY, 0]} color="#ef4444" radius={0.022} />
                <RayBeam3D start={[offsetX, hitY, 0]} end={[ex, ey, 0]} color="#f97316" radius={0.022} />
              </group>
            );
          })
        )}
      </group>
    );
  }

  // Sub-lab 1C: Hukum Pembiasan
  const medTop = MEDIUM_PRESETS.find((m) => m.id === mediumTopId) ?? MEDIUM_PRESETS[0];
  const medBot = MEDIUM_PRESETS.find((m) => m.id === mediumBottomId) ?? MEDIUM_PRESETS[1];
  const refRes = computeRefraction(refractionAngleDeg, medTop.n, medBot.n);

  const radI = (refractionAngleDeg * Math.PI) / 180;
  const len = 4.6;
  const srcX = -Math.sin(radI) * len;
  const srcY = Math.cos(radI) * len;

  const radR = refRes.thetaRDeg !== null ? (refRes.thetaRDeg * Math.PI) / 180 : 0;
  const endRX = Math.sin(radR) * len;
  const endRY = -Math.cos(radR) * len;

  const tirX = Math.sin(radI) * len;
  const tirY = Math.cos(radI) * len;

  return (
    <group>
      {/* Top Medium Slab */}
      <mesh position={[0, 1.75, 0]}>
        <boxGeometry args={[12, 3.5, 4.2]} />
        <meshPhysicalMaterial
          color={medTop.color}
          transparent
          opacity={medTop.opacity}
          roughness={0.1}
          depthWrite={false}
        />
      </mesh>

      {/* Bottom Medium Slab */}
      <mesh position={[0, -1.75, 0]}>
        <boxGeometry args={[12, 3.5, 4.2]} />
        <meshPhysicalMaterial
          color={medBot.color}
          transparent
          opacity={medBot.opacity}
          roughness={0.1}
          depthWrite={false}
        />
      </mesh>

      {/* Interface Plane line */}
      <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 4.2]} />
        <meshBasicMaterial color="#0284c7" transparent opacity={0.14} side={THREE.DoubleSide} />
      </mesh>

      <Billboard position={[-4.5, 2.8, 1.2]}>
        <Text fontSize={0.28} color="#0f172a" anchorX="center">
          {`${medTop.name} (n₁ = ${medTop.n.toFixed(2)})`}
        </Text>
      </Billboard>
      <Billboard position={[-4.5, -2.8, 1.2]}>
        <Text fontSize={0.28} color="#0f172a" anchorX="center">
          {`${medBot.name} (n₂ = ${medBot.n.toFixed(2)})`}
        </Text>
      </Billboard>

      {/* Dashed Normal Line */}
      <DashedRay3D
        points={[
          [0, 3.8, 0],
          [0, -3.8, 0],
        ]}
        color="#475569"
      />

      {showTools && <Protractor3D position={[0, 0, 0.04]} radius={2.3} />}

      {/* Laser Emitter */}
      <LaserEmitter3D
        position={[srcX, srcY, 0]}
        rotationZ={radI - Math.PI}
        beamColor="#ef4444"
      />

      {/* Incident Beam */}
      <RayBeam3D start={[srcX, srcY, 0]} end={[0, 0, 0]} color="#ef4444" />

      {refRes.isTIR ? (
        <RayBeam3D start={[0, 0, 0]} end={[tirX, tirY, 0]} color="#f59e0b" radius={0.04} />
      ) : (
        <>
          <RayBeam3D start={[0, 0, 0]} end={[endRX, endRY, 0]} color="#16a34a" />
          {/* Faint partial reflection */}
          <RayBeam3D start={[0, 0, 0]} end={[tirX, tirY, 0]} color="#ef4444" opacity={0.25} radius={0.018} animatePhoton={false} />
        </>
      )}
    </group>
  );
};
