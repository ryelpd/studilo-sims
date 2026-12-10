import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { getAcousticFoamMaps, getBrushedMetalMaps, getConcreteMaps, getWaterRippleMaps } from '../pbr/textures';
import { useVibra } from '../../../store/VibraContext';
import { computeEcho, computeSonar, ROOM_MATERIALS } from '../../../physics/waveEngine';
import { soundEngine } from '../../../audio/soundEngine';

/* ============================================================================
 * 4A. PEMANTULAN BUNYI DI LAPANGAN TERBUKA / TEBING
 * ============================================================================ */
const CliffEchoSubScene: React.FC = () => {
  const { cliffDistanceM, airTempC, echoPulseNonce, audioEnabled, isPlaying, slowMo } = useVibra();
  const concreteMaps = useMemo(() => getConcreteMaps([2, 2]), []);
  const metalMaps = useMemo(() => getBrushedMetalMaps([2, 2]), []);
  const echo = useMemo(() => computeEcho(cliffDistanceM, airTempC), [cliffDistanceM, airTempC]);

  const outWaveRef = useRef<THREE.Mesh>(null);
  const backWaveRef = useRef<THREE.Mesh>(null);
  const timerRef = useRef(-1);

  const SOURCE_X = -4.2;
  // Map 50–500 m to cliff X position between -1.5 and +4.6
  const cliffX = -1.5 + ((cliffDistanceM - 50) / 450) * 6.1;

  useEffect(() => {
    if (echoPulseNonce === 0) return;
    timerRef.current = 0;
    if (audioEnabled) {
      soundEngine.playSonarPing(Math.min(2.0, echo.roundTripSec));
    }
  }, [echoPulseNonce, audioEnabled, echo.roundTripSec]);

  useFrame((_, delta) => {
    if (timerRef.current < 0) return;
    if (isPlaying) {
      timerRef.current += Math.min(0.05, delta) * slowMo;
    }

    const travelDur = Math.max(0.55, echo.oneWaySec);
    const totalDur = travelDur * 2;
    const t = timerRef.current;

    if (outWaveRef.current && backWaveRef.current) {
      if (t <= travelDur) {
        const p = t / travelDur;
        outWaveRef.current.visible = true;
        outWaveRef.current.position.x = THREE.MathUtils.lerp(SOURCE_X + 0.5, cliffX - 0.35, p);
        outWaveRef.current.scale.setScalar(0.5 + p * 0.8);
        backWaveRef.current.visible = false;
      } else if (t <= totalDur) {
        const p = (t - travelDur) / travelDur;
        outWaveRef.current.visible = false;
        backWaveRef.current.visible = true;
        backWaveRef.current.position.x = THREE.MathUtils.lerp(cliffX - 0.35, SOURCE_X + 0.5, p);
        backWaveRef.current.scale.setScalar(0.9 + p * 0.6);
      } else {
        outWaveRef.current.visible = false;
        backWaveRef.current.visible = false;
      }
    }
  });

  return (
    <group>
      {/* Scaled Distance Track Strip on Table */}
      <mesh position={[0.2, TABLE_TOP_Y + 0.04, 0]} receiveShadow>
        <boxGeometry args={[10.8, 0.08, 1.5]} />
        <meshStandardMaterial color="#334155" roughness={0.65} metalness={0.3} normalMap={metalMaps.normalMap} />
      </mesh>

      {/* Sound Megaphone Emitter Stand */}
      <group position={[SOURCE_X, TABLE_TOP_Y, 0]}>
        <mesh position={[0, 0.7, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.14, 1.4, 20]} />
          <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh position={[0.25, 1.4, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
          <coneGeometry args={[0.42, 0.75, 28, 1, true]} />
          <meshStandardMaterial color="#0284c7" metalness={0.5} roughness={0.32} side={THREE.DoubleSide} />
        </mesh>
        <LabLabel position={[0, 2.2, 0]} text="Sumber Bunyi" color="#0369a1" fontSize={0.23} />
      </group>

      {/* Movable Concrete / Cliff Reflecting Wall */}
      <group position={[cliffX, TABLE_TOP_Y + 1.45, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.7, 2.9, 3.0]} />
          <meshStandardMaterial
            color="#94a3b8"
            roughness={0.85}
            metalness={0.08}
            normalMap={concreteMaps.normalMap}
            roughnessMap={concreteMaps.roughnessMap}
          />
        </mesh>
        <LabLabel position={[0, 1.85, 0]} text="Dinding Pantul" color="#334155" fontSize={0.24} />
      </group>

      {/* Distance Guide Line */}
      <Line
        points={[
          [SOURCE_X, TABLE_TOP_Y + 0.12, 0.9],
          [cliffX, TABLE_TOP_Y + 0.12, 0.9],
        ]}
        color="#f59e0b"
        lineWidth={2}
      />
      <LabLabel
        position={[(SOURCE_X + cliffX) / 2, TABLE_TOP_Y + 0.45, 0.95]}
        text={`Jarak s = ${cliffDistanceM} m | t = ${echo.roundTripSec.toFixed(2)} s`}
        color="#b45309"
        fontSize={0.24}
      />

      {/* Outgoing Wave (Cyan) & Reflected Echo Wave (Amber) */}
      <mesh ref={outWaveRef} position={[SOURCE_X + 0.5, TABLE_TOP_Y + 1.4, 0]} rotation={[0, Math.PI / 2, 0]} visible={false}>
        <torusGeometry args={[0.55, 0.04, 12, 32]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.7} />
      </mesh>
      <mesh ref={backWaveRef} position={[cliffX - 0.35, TABLE_TOP_Y + 1.4, 0]} rotation={[0, Math.PI / 2, 0]} visible={false}>
        <torusGeometry args={[0.55, 0.04, 12, 32]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.7} />
      </mesh>
    </group>
  );
};

/* ============================================================================
 * 4B. SONAR KAPAL (KEDALAMAN LAUT)
 * ============================================================================ */
const ShipSonarSubScene: React.FC = () => {
  const { sonarDepthM, sonarPulseNonce, audioEnabled, isPlaying, slowMo, simTimeRef } = useVibra();
  const waterMaps = useMemo(() => getWaterRippleMaps([4, 2]), []);
  const sonar = useMemo(() => computeSonar(sonarDepthM), [sonarDepthM]);

  const shipRef = useRef<THREE.Group>(null);
  const pulseDownRef = useRef<THREE.Mesh>(null);
  const pulseUpRef = useRef<THREE.Mesh>(null);
  const timerRef = useRef(-1);

  const WATER_SURFACE_Y = TABLE_TOP_Y + 3.2;
  // Map 100–2500 m to seabed depth below water surface (1.2 to 2.75 units)
  const visualDepth = 1.2 + ((sonarDepthM - 100) / 2400) * 1.55;
  const seabedTopY = WATER_SURFACE_Y - visualDepth;

  useEffect(() => {
    if (sonarPulseNonce === 0) return;
    timerRef.current = 0;
    if (audioEnabled) {
      soundEngine.playSonarPing(Math.min(1.8, sonar.roundTripSec));
    }
  }, [sonarPulseNonce, audioEnabled, sonar.roundTripSec]);

  useFrame((_, delta) => {
    if (shipRef.current) {
      const t = simTimeRef.current;
      shipRef.current.position.y = WATER_SURFACE_Y + Math.sin(t * 2.1) * 0.04;
      shipRef.current.rotation.z = Math.sin(t * 1.7) * 0.025;
    }

    if (timerRef.current < 0) return;
    if (isPlaying) {
      timerRef.current += Math.min(0.05, delta) * slowMo;
    }

    const halfDur = Math.max(0.55, sonar.roundTripSec * 0.8);
    const t = timerRef.current;
    if (pulseDownRef.current && pulseUpRef.current) {
      if (t <= halfDur) {
        const p = t / halfDur;
        pulseDownRef.current.visible = true;
        pulseDownRef.current.position.y = THREE.MathUtils.lerp(WATER_SURFACE_Y - 0.25, seabedTopY + 0.1, p);
        pulseDownRef.current.scale.setScalar(0.35 + p * 0.75);
        pulseUpRef.current.visible = false;
      } else if (t <= halfDur * 2) {
        const p = (t - halfDur) / halfDur;
        pulseDownRef.current.visible = false;
        pulseUpRef.current.visible = true;
        pulseUpRef.current.position.y = THREE.MathUtils.lerp(seabedTopY + 0.1, WATER_SURFACE_Y - 0.25, p);
        pulseUpRef.current.scale.setScalar(1.0 - p * 0.4);
      } else {
        pulseDownRef.current.visible = false;
        pulseUpRef.current.visible = false;
      }
    }
  });

  const seabedThickness = Math.max(0.25, seabedTopY - TABLE_TOP_Y);

  return (
    <group>
      {/* Seabed Terrain Floor */}
      <mesh position={[0, TABLE_TOP_Y + seabedThickness / 2, 0]} receiveShadow>
        <boxGeometry args={[7.8, seabedThickness, 3.6]} />
        <meshStandardMaterial color="#8c7456" roughness={0.9} metalness={0.05} />
      </mesh>
      {/* Raised bathymetry ridge */}
      <mesh position={[-2.1, seabedTopY + 0.12, 0.2]} castShadow>
        <coneGeometry args={[1.1, 0.45, 7]} />
        <meshStandardMaterial color="#786145" roughness={0.9} />
      </mesh>

      {/* Cutaway Ocean Water Volume */}
      <mesh position={[0, seabedTopY + visualDepth / 2, 0]}>
        <boxGeometry args={[7.76, visualDepth, 3.56]} />
        <meshPhysicalMaterial
          color="#0284c7"
          transmission={0.74}
          transparent
          opacity={0.42}
          roughness={0.14}
          ior={1.33}
          normalMap={waterMaps.normalMap}
        />
      </mesh>

      {/* Research Vessel Hull & Bridge */}
      <group ref={shipRef} position={[0, WATER_SURFACE_Y, 0]}>
        <mesh position={[0, 0.14, 0]} castShadow>
          <boxGeometry args={[2.1, 0.36, 0.85]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} metalness={0.2} />
        </mesh>
        <mesh position={[0, -0.06, 0]}>
          <boxGeometry args={[1.9, 0.14, 0.78]} />
          <meshStandardMaterial color="#dc2626" roughness={0.5} metalness={0.15} />
        </mesh>
        <mesh position={[-0.25, 0.48, 0]} castShadow>
          <boxGeometry args={[0.85, 0.36, 0.62]} />
          <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.4} />
        </mesh>
      </group>

      {/* Ultrasonic SONAR Pulse Down (Cyan) & Echo Return (Amber) */}
      <mesh ref={pulseDownRef} position={[0, WATER_SURFACE_Y - 0.5, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[0.6, 0.04, 12, 32]} />
        <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={1.8} />
      </mesh>
      <mesh ref={pulseUpRef} position={[0, seabedTopY + 0.2, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[0.6, 0.04, 12, 32]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.8} />
      </mesh>

      <LabLabel
        position={[2.5, (WATER_SURFACE_Y + seabedTopY) / 2, 1.9]}
        text={`Kedalaman d = ${sonarDepthM} m | t = ${sonar.roundTripSec.toFixed(2)} s`}
        color="#0369a1"
        fontSize={0.24}
      />
    </group>
  );
};

/* ============================================================================
 * 4C. STUDIO AKUSTIK (GAUNG vs PEREDAM BUNYI)
 * ============================================================================ */
const StudioAcousticsSubScene: React.FC = () => {
  const { roomMaterial, studioClapNonce, audioEnabled, isPlaying, slowMo } = useVibra();
  const woodSrc = useTexture('/textures/wood-rough.webp');
  const foamMaps = useMemo(() => getAcousticFoamMaps([4, 2]), []);
  const concreteMaps = useMemo(() => getConcreteMaps([2, 2]), []);
  const matInfo = ROOM_MATERIALS[roomMaterial];

  const bounceRingsRef = useRef<THREE.Mesh[]>([]);
  const clapTimerRef = useRef(-1);

  useEffect(() => {
    if (studioClapNonce === 0) return;
    clapTimerRef.current = 0;
    if (audioEnabled) {
      soundEngine.playClapWithRoomReverb(matInfo.reflectionCoeff);
    }
  }, [studioClapNonce, audioEnabled, matInfo.reflectionCoeff]);

  useFrame((_, delta) => {
    if (clapTimerRef.current < 0) return;
    if (isPlaying) {
      clapTimerRef.current += Math.min(0.05, delta) * slowMo;
    }
    const t = clapTimerRef.current;
    const bounceCount = roomMaterial === 'beton' ? 4 : roomMaterial === 'kayu' ? 2 : 1;

    for (let i = 0; i < 4; i++) {
      const m = bounceRingsRef.current[i];
      if (!m) continue;
      const delay = i * 0.28;
      if (i < bounceCount && t >= delay && t < delay + 1.4) {
        const p = (t - delay) / 1.4;
        m.visible = true;
        // Alternate direction simulating reflections inside studio walls
        const dir = i % 2 === 0 ? 1 : -1;
        m.position.x = dir === 1 ? THREE.MathUtils.lerp(-2.5, 2.5, p) : THREE.MathUtils.lerp(2.5, -2.5, p);
        m.scale.setScalar(0.5 + p * 0.9);
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.opacity = (1 - p) * (i === 0 ? 0.85 : matInfo.reflectionCoeff * 0.8);
      } else {
        m.visible = false;
      }
    }
  });

  const renderWallMaterial = () => {
    if (roomMaterial === 'busa') {
      return (
        <meshStandardMaterial
          map={foamMaps.map}
          normalMap={foamMaps.normalMap}
          roughnessMap={foamMaps.roughnessMap}
          roughness={0.95}
          metalness={0}
        />
      );
    }
    if (roomMaterial === 'kayu') {
      return <meshStandardMaterial map={woodSrc} roughness={0.7} metalness={0.05} />;
    }
    return (
      <meshStandardMaterial
        color="#cbd5e1"
        normalMap={concreteMaps.normalMap}
        roughnessMap={concreteMaps.roughnessMap}
        roughness={0.62}
        metalness={0.12}
      />
    );
  };

  return (
    <group>
      {/* Studio Room Floor */}
      <mesh position={[0, TABLE_TOP_Y + 0.08, 0]} receiveShadow>
        <boxGeometry args={[7.2, 0.16, 4.2]} />
        <meshStandardMaterial
          color={roomMaterial === 'busa' ? '#334155' : '#64748b'}
          roughness={roomMaterial === 'busa' ? 0.95 : 0.45}
        />
      </mesh>
      {/* Back Acoustic Wall */}
      <mesh position={[0, TABLE_TOP_Y + 1.75, -1.95]} castShadow receiveShadow>
        <boxGeometry args={[7.2, 3.2, 0.25]} />
        {renderWallMaterial()}
      </mesh>
      {/* Left & Right Walls */}
      <mesh position={[-3.48, TABLE_TOP_Y + 1.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.25, 3.2, 4.1]} />
        {renderWallMaterial()}
      </mesh>
      <mesh position={[3.48, TABLE_TOP_Y + 1.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.25, 3.2, 4.1]} />
        {renderWallMaterial()}
      </mesh>

      {/* Studio Speaker (Left) */}
      <mesh position={[-2.6, TABLE_TOP_Y + 1.25, 0]} castShadow>
        <boxGeometry args={[0.75, 1.35, 0.85]} />
        <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.3} />
      </mesh>

      {/* Condenser Mic (Right) */}
      <group position={[2.5, TABLE_TOP_Y + 1.1, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.04, 0.04, 2.0, 12]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh position={[0, 1.08, 0]} castShadow>
          <sphereGeometry args={[0.16, 16, 16]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.28} />
        </mesh>
      </group>

      {/* Sound Bounce Rings */}
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={`b-${i}`}
          ref={(el) => {
            if (el) bounceRingsRef.current[i] = el;
          }}
          position={[0, TABLE_TOP_Y + 1.4, 0]}
          rotation={[0, Math.PI / 2, 0]}
          visible={false}
        >
          <torusGeometry args={[0.65, 0.035, 12, 36]} />
          <meshStandardMaterial
            color={i === 0 ? '#38bdf8' : '#f59e0b'}
            emissive={i === 0 ? '#0ea5e9' : '#f59e0b'}
            emissiveIntensity={1.5}
            transparent
            opacity={0.75}
          />
        </mesh>
      ))}

      <LabLabel
        position={[0, TABLE_TOP_Y + 3.65, 0]}
        text={`${matInfo.label}: ${matInfo.acousticEffect}`}
        color={roomMaterial === 'busa' ? '#059669' : roomMaterial === 'kayu' ? '#d97706' : '#dc2626'}
        fontSize={0.25}
      />
    </group>
  );
};

export const EchoSonarScene: React.FC = () => {
  const { echoLab } = useVibra();

  return (
    <group>
      {echoLab === 'tebing' && <CliffEchoSubScene />}
      {echoLab === 'sonar' && <ShipSonarSubScene />}
      {echoLab === 'studio' && <StudioAcousticsSubScene />}
    </group>
  );
};
