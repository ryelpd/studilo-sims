import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import {
  CYCLE_STAGES,
  computeCycleRates,
  dropletPosition,
} from '../../../science/hydrology';
import { advanceCyclePhase, jumpToStage, useCycle } from '../../../store/cycleStore';
import { SceneCamera } from '../Viewport';
import { PbrMaterial } from '../textures';
import { slabGeometry } from '../slabGeometry';
import { AnimatedWaterMaterial } from '../WaterSurface';
import { Label3D } from '../Label3D';
import { CloudCluster, DioramaPlinth, RainField, TreePbr, VaporField } from '../DioramaParts';

/* ============================================================================
 * Modul 1: Diorama 3D Perjalanan Siklus Air (TP 1)
 * Laut (kiri) -> Daratan & Hutan -> Gunung (kanan) -> Akuifer Bawah Tanah.
 * ========================================================================== */

const W = 10.4;
const D = 5.4;
const BASE_Y = 0.24;

function terrainHeight(x: number, z: number): number {
  const wave = Math.sin(x * 0.7 + z * 0.55) * 0.08;
  // Ocean basin on the left (x < -1.8)
  if (x < -1.8) {
    const t = Math.max(0, (-1.8 - x) / 3.4);
    return BASE_Y + 0.95 - t * 0.45 + wave * 0.3;
  }
  // Gentle shore to forest hill (-1.8 .. 1.5)
  if (x < 1.5) {
    const t = (x + 1.8) / 3.3;
    const smooth = t * t * (3 - 2 * t);
    // Subtle river channel groove along z ~ 0.55
    const riverGroove = Math.exp(-Math.pow((z - 0.55) / 0.55, 2)) * 0.22;
    return BASE_Y + 0.95 + smooth * 0.95 - riverGroove + wave;
  }
  // Mountain rise on right (x >= 1.5)
  const t = Math.min(1, (x - 1.5) / 3.7);
  const ridge = Math.pow(t, 1.35) * 1.95 * (1 - Math.abs(z) / (D * 0.72) * 0.35);
  return BASE_Y + 1.9 + ridge + wave;
}

export const CycleScene: React.FC = () => {
  const sunPct = useCycle((s) => s.sunPct);
  const windPct = useCycle((s) => s.windPct);
  const phase = useCycle((s) => s.phase);
  const activeStage = useCycle((s) => s.activeStage);
  const trackDroplet = useCycle((s) => s.trackDroplet);

  const rates = useMemo(() => computeCycleRates(sunPct, windPct), [sunPct, windPct]);

  // Cutaway geological slabs
  const bedrockGeo = useMemo(
    () =>
      slabGeometry(
        W,
        D,
        (x, z) => BASE_Y + 0.46 + Math.sin(x * 0.5 + z * 0.4) * 0.04,
        () => BASE_Y,
        36,
        14
      ),
    []
  );
  const gravelGeo = useMemo(
    () =>
      slabGeometry(
        W,
        D,
        (x, z) => Math.max(BASE_Y + 0.65, terrainHeight(x, z) - 0.34),
        (x, z) => BASE_Y + 0.46 + Math.sin(x * 0.5 + z * 0.4) * 0.04,
        42,
        16
      ),
    []
  );
  const topsoilGeo = useMemo(
    () =>
      slabGeometry(
        W,
        D,
        (x, z) => terrainHeight(x, z),
        (x, z) => Math.max(BASE_Y + 0.65, terrainHeight(x, z) - 0.34),
        46,
        18
      ),
    []
  );

  useEffect(
    () => () => {
      bedrockGeo.dispose();
      gravelGeo.dispose();
      topsoilGeo.dispose();
    },
    [bedrockGeo, gravelGeo, topsoilGeo]
  );

  // Dashed droplet trajectory curve
  const trackPts = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const [x, y, z] = dropletPosition(i / 72);
      pts.push(new THREE.Vector3(x, y, z));
    }
    return pts;
  }, []);

  const cloudGroupRef = useRef<THREE.Group>(null);
  const dropletMeshRef = useRef<THREE.Mesh>(null);
  const driftRef = useRef(0);

  useFrame((_, dt) => {
    const clampedDt = Math.min(0.05, dt);
    advanceCyclePhase(clampedDt);

    // Gentle cloud drift from ocean toward mountain driven by wind speed
    driftRef.current += clampedDt * (0.25 + (windPct / 100) * 0.9);
    if (cloudGroupRef.current) {
      cloudGroupRef.current.position.x = Math.sin(driftRef.current * 0.45) * 0.55;
    }
  });

  const [dropX, dropY, dropZ] = dropletPosition(phase);
  const sunScale = 0.58 + (sunPct / 100) * 0.42;
  const aquiferH = 0.25 + (rates.aquiferTargetPct / 100) * 0.52;

  const forestPositions: [number, number, number, number][] = [
    [-0.95, terrainHeight(-0.95, -1.2), -1.2, 0.88],
    [-0.25, terrainHeight(-0.25, -1.5), -1.5, 1.0],
    [0.55, terrainHeight(0.55, -1.1), -1.1, 0.95],
    [1.25, terrainHeight(1.25, -1.5), -1.5, 0.82],
    [0.2, terrainHeight(0.2, -0.35), -0.35, 0.85],
    [1.1, terrainHeight(1.1, 1.45), 1.45, 0.9],
    [-0.3, terrainHeight(-0.3, 1.65), 1.65, 0.78],
  ];

  const stageInfo = CYCLE_STAGES.find((s) => s.id === activeStage)!;

  return (
    <group>
      <SceneCamera target={[0, 2.2, 0]} dir={[0.42, 0.36, 1]} fit={[12.8, 7.6]} />

      {/* Tabletop wooden plinth */}
      <DioramaPlinth width={W} depth={D} height={BASE_Y} />

      {/* Geological Cutaway Layers */}
      <mesh geometry={bedrockGeo} receiveShadow castShadow>
        <PbrMaterial tex="bedrock_r" color="#6b7280" roughness={0.94} />
      </mesh>
      <mesh geometry={gravelGeo} receiveShadow castShadow>
        <PbrMaterial tex="horizon_c" color="#b69d7e" roughness={0.9} />
      </mesh>
      <mesh geometry={topsoilGeo} receiveShadow castShadow>
        <PbrMaterial tex="grass_top" color="#7da85c" roughness={0.86} />
      </mesh>

      {/* Mountain rocky cap */}
      <mesh position={[3.65, BASE_Y + 3.0, -0.25]} castShadow receiveShadow>
        <coneGeometry args={[1.65, 1.85, 7]} />
        <PbrMaterial tex="lichen_rock" repeat={[2, 2]} color="#94a3b8" roughness={0.9} />
      </mesh>

      {/* Glowing Cutaway Aquifer Water Table visible along front/right faces */}
      <mesh position={[1.45, BASE_Y + 0.46 + aquiferH * 0.5, 0.02]}>
        <boxGeometry args={[7.52, aquiferH, D + 0.03]} />
        <AnimatedWaterMaterial color="#0ea5e9" opacity={0.62} repeat={[4, 1]} speedX={-0.06} speedY={0.01} />
      </mesh>

      {/* Ocean Basin on Left (x = -5.2 .. -1.65) */}
      <mesh position={[-3.42, BASE_Y + 1.06, 0]}>
        <boxGeometry args={[3.58, 0.56, D + 0.02]} />
        <AnimatedWaterMaterial color="#0284c7" opacity={0.84} repeat={[3, 2]} speedX={0.08} speedY={0.03} />
      </mesh>

      {/* Winding Surface River flowing down from mountain to sea */}
      <mesh position={[0.45, BASE_Y + 1.48, 0.55]} rotation={[-Math.PI / 2, 0.24, 0]}>
        <planeGeometry args={[4.4, 0.72]} />
        <AnimatedWaterMaterial color="#38bdf8" opacity={0.86} repeat={[3, 1]} speedX={-0.25} speedY={0} />
      </mesh>

      {/* Forest Trees on Slopes */}
      {forestPositions.map(([tx, ty, tz, sc], idx) => (
        <TreePbr key={idx} position={[tx, ty - 0.04, tz]} scale={sc} />
      ))}

      {/* Glowing 3D Sun */}
      <group position={[-4.1, 5.1, -1.6]} scale={sunScale}>
        <mesh>
          <sphereGeometry args={[0.68, 28, 20]} />
          <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.6 + (sunPct / 100) * 1.4} roughness={0.2} />
        </mesh>
      </group>

      {/* Evaporation Vapor from Ocean & Transpiration Mist from Forest */}
      <VaporField origin={[-3.5, BASE_Y + 1.4, 0]} spread={[2.6, 3.2]} riseHeight={3.0} intensity={rates.evapRate} />
      <VaporField
        origin={[0.2, BASE_Y + 2.35, -0.5]}
        spread={[2.4, 2.4]}
        riseHeight={2.1}
        intensity={rates.transpRate * 0.85}
        color="#dcfce7"
      />

      {/* 3D Multi-Puff Clouds drifting across sky */}
      <group ref={cloudGroupRef}>
        <CloudCluster position={[-1.4, 4.7, -0.4]} scale={1.05} saturation={rates.cloudSaturation * 0.45} />
        <CloudCluster position={[0.9, 4.95, 0.1]} scale={1.25} saturation={rates.cloudSaturation * 0.72} />
        <CloudCluster position={[2.8, 4.75, -0.2]} scale={1.35} saturation={Math.min(1, rates.cloudSaturation * 0.95)} />
      </group>

      {/* 3D Raindrops falling on land & mountain */}
      <RainField
        area={[2.25, 4.45, 0.0]}
        spread={[3.6, 3.4]}
        floorY={BASE_Y + 1.85}
        intensity={rates.rainRate}
      />

      {/* Tracked 3D Glowing Droplet + Dashed Trajectory */}
      {(trackDroplet || activeStage) && (
        <>
          <Line
            points={trackPts}
            color="#2e5797"
            lineWidth={trackDroplet ? 2.6 : 1.5}
            dashed
            dashSize={0.22}
            gapSize={0.14}
            transparent
            opacity={trackDroplet ? 0.9 : 0.45}
          />
          <mesh ref={dropletMeshRef} position={[dropX, dropY, dropZ]}>
            <sphereGeometry args={[trackDroplet ? 0.24 : 0.16, 20, 16]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0284c7"
              emissiveIntensity={trackDroplet ? 1.8 : 0.9}
              roughness={0.1}
            />
          </mesh>
          {trackDroplet && (
            <Label3D
              position={[dropX, dropY + 0.45, dropZ]}
              title={`Tetes Air: ${stageInfo.everydayTitle}`}
              ipa={stageInfo.ipaTitle}
              color={stageInfo.color}
              active
            />
          )}
        </>
      )}

      {/* Interactive 5-Stage 3D Callouts */}
      <Label3D
        position={[-3.5, 2.55, 0.4]}
        title="1. Air Menguap"
        ipa="Evaporasi"
        color="#b45309"
        active={activeStage === 'evaporasi'}
        onClick={() => jumpToStage('evaporasi')}
        small
      />
      <Label3D
        position={[0.1, 3.35, -0.7]}
        title="2. Uap Daun Pohon"
        ipa="Transpirasi"
        color="#15803d"
        active={activeStage === 'transpirasi'}
        onClick={() => jumpToStage('transpirasi')}
        small
      />
      <Label3D
        position={[0.9, 5.65, 0]}
        title="3. Membentuk Awan"
        ipa="Kondensasi"
        color="#2563eb"
        active={activeStage === 'kondensasi'}
        onClick={() => jumpToStage('kondensasi')}
        small
      />
      <Label3D
        position={[3.15, 3.7, 0.5]}
        title="4. Hujan Turun"
        ipa="Presipitasi"
        color="#1d4ed8"
        active={activeStage === 'presipitasi'}
        onClick={() => jumpToStage('presipitasi')}
        small
      />
      <Label3D
        position={[1.5, BASE_Y + 0.72, D * 0.5 + 0.1]}
        title="5. Air Tanah & Aliran"
        ipa={`Infiltrasi & Akuifer (${rates.aquiferTargetPct}%)`}
        color="#0f766e"
        active={activeStage === 'infiltrasi'}
        onClick={() => jumpToStage('infiltrasi')}
        small
      />
    </group>
  );
};
