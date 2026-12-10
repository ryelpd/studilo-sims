import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { getBrushedMetalMaps, getWaterRippleMaps } from '../pbr/textures';
import { useVibra } from '../../../store/VibraContext';
import {
  classifySoundSpectrum,
  computeAirColumnResonance,
  computeTuningForkResonance,
  MEDIUM_DESCRIPTORS,
} from '../../../physics/waveEngine';
import { soundEngine } from '../../../audio/soundEngine';

/* ============================================================================
 * 3A. TABUNG VAKUM (UJI MEDIUM RAMBAT)
 * ============================================================================ */
const VacuumBellSubScene: React.FC = () => {
  const { vacuumOn, airDensity, setAirDensity, audioEnabled, isPlaying, simTimeRef } = useVibra();
  const metalMaps = useMemo(() => getBrushedMetalMaps([2, 2]), []);

  const hammerRef = useRef<THREE.Group>(null);
  const ringsRef = useRef<THREE.Mesh[]>([]);
  const particlesRef = useRef<THREE.Mesh[]>([]);
  const densityRef = useRef(airDensity);
  const syncTimerRef = useRef(0);

  const particleSeeds = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => {
        const angle = (i / 42) * Math.PI * 2 * 3.7;
        const r = 0.25 + ((i * 17) % 100) / 115;
        const y = 0.35 + ((i * 31) % 100) / 42;
        return { angle, r, y, speed: 0.6 + (i % 5) * 0.25 };
      }),
    [],
  );

  // Clean up bell loop when unmounting
  useEffect(() => () => soundEngine.setBellLoop(false, 0), []);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    const targetDensity = vacuumOn ? 0.0 : 1.0;
    densityRef.current = THREE.MathUtils.lerp(densityRef.current, targetDensity, dt * 1.8);

    syncTimerRef.current += delta;
    if (syncTimerRef.current > 0.08) {
      syncTimerRef.current = 0;
      if (Math.abs(densityRef.current - airDensity) > 0.015) {
        setAirDensity(Number(densityRef.current.toFixed(2)));
      }
      soundEngine.setBellLoop(audioEnabled && isPlaying, densityRef.current);
    }

    const t = simTimeRef.current;
    if (hammerRef.current && isPlaying) {
      // Electric bell hammer always keeps vibrating mechanically inside the jar!
      hammerRef.current.rotation.z = Math.sin(t * 42) * 0.22;
    }

    // Air particles bounce inside jar when dense, fade & drop when vacuumed
    for (let i = 0; i < particleSeeds.length; i++) {
      const m = particlesRef.current[i];
      if (!m) continue;
      const s = particleSeeds[i];
      const a = s.angle + t * s.speed;
      m.position.set(
        Math.cos(a) * s.r,
        TABLE_TOP_Y + 0.55 + s.y + Math.sin(t * 2.5 + i) * 0.14,
        Math.sin(a) * s.r,
      );
      const scale = Math.max(0.001, densityRef.current);
      m.scale.setScalar(scale);
    }

    // Sound ripple rings visible proportional to airDensity
    for (let i = 0; i < 3; i++) {
      const ring = ringsRef.current[i];
      if (!ring) continue;
      const phase = ((t * 1.1 + i / 3) % 1);
      const rad = 0.35 + phase * 1.25;
      ring.scale.setScalar(rad);
      const mat = ring.material as THREE.MeshStandardMaterial;
      mat.opacity = (1 - phase) * densityRef.current * 0.72;
    }
  });

  return (
    <group>
      {/* Heavy Vacuum Pump Steel Base */}
      <mesh position={[0, TABLE_TOP_Y + 0.16, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.95, 2.05, 0.32, 48]} />
        <meshStandardMaterial color="#1e293b" metalness={0.68} roughness={0.35} normalMap={metalMaps.normalMap} />
      </mesh>
      {/* Brass Vacuum Valve & Pressure Gauge on Side */}
      <mesh position={[2.2, TABLE_TOP_Y + 0.14, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.09, 0.09, 0.7, 16]} />
        <meshStandardMaterial color="#d49b38" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[2.6, TABLE_TOP_Y + 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.32, 0.12, 24]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.82} roughness={0.25} />
      </mesh>
      <LabLabel
        position={[2.6, TABLE_TOP_Y + 1.0, 0]}
        text={vacuumOn ? 'POMPA VAKUM: AKTIF' : 'UDARA NORMAL (1 atm)'}
        color={vacuumOn ? '#dc2626' : '#0284c7'}
        fontSize={0.22}
      />

      {/* Electric Bell Rig Inside Bell Jar */}
      <mesh position={[0, TABLE_TOP_Y + 1.15, -0.25]} castShadow>
        <boxGeometry args={[0.14, 1.7, 0.14]} />
        <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Brass Dome Bell */}
      <mesh position={[0, TABLE_TOP_Y + 1.5, 0.08]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <sphereGeometry args={[0.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#e5aa3c" metalness={0.94} roughness={0.16} />
      </mesh>
      {/* Vibrating Hammer Striker */}
      <group ref={hammerRef} position={[0.45, TABLE_TOP_Y + 1.1, 0.15]}>
        <mesh position={[0, 0.24, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 0.48, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh position={[-0.04, 0.48, 0]} castShadow>
          <sphereGeometry args={[0.08, 16, 16]} />
          <meshStandardMaterial color="#dc2626" metalness={0.4} roughness={0.3} />
        </mesh>
      </group>

      {/* Air Molecules */}
      {particleSeeds.map((_, i) => (
        <mesh
          key={`air-${i}`}
          ref={(el) => {
            if (el) particlesRef.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.042, 10, 10]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.6} roughness={0.3} />
        </mesh>
      ))}

      {/* Expanding Sound Ripple Rings */}
      {[0, 1, 2].map((i) => (
        <mesh
          key={`ring-${i}`}
          ref={(el) => {
            if (el) ringsRef.current[i] = el;
          }}
          position={[0, TABLE_TOP_Y + 1.5, 0.12]}
        >
          <torusGeometry args={[1, 0.02, 10, 48]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.4} transparent opacity={0.6} />
        </mesh>
      ))}

      {/* Glass Bell Jar (Rendered after interior meshes for clean transmission) */}
      <mesh position={[0, TABLE_TOP_Y + 1.65, 0]}>
        <cylinderGeometry args={[1.45, 1.45, 2.7, 48, 1, true]} />
        <meshPhysicalMaterial
          color="#eef6ff"
          transmission={0.84}
          transparent
          opacity={0.32}
          roughness={0.07}
          ior={1.48}
          thickness={0.25}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, TABLE_TOP_Y + 3.0, 0]}>
        <sphereGeometry args={[1.45, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial
          color="#eef6ff"
          transmission={0.84}
          transparent
          opacity={0.32}
          roughness={0.07}
          ior={1.48}
          thickness={0.25}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Top glass knob */}
      <mesh position={[0, TABLE_TOP_Y + 4.55, 0]} castShadow>
        <sphereGeometry args={[0.18, 24, 24]} />
        <meshPhysicalMaterial color="#e0f2fe" transmission={0.8} roughness={0.08} ior={1.5} />
      </mesh>

      <LabLabel
        position={[0, TABLE_TOP_Y + 5.05, 0]}
        text={
          densityRef.current < 0.15
            ? 'Hampa Udara: Bunyi Tidak Merambat'
            : 'Medium Udara Ada: Bunyi Terdengar'
        }
        color={densityRef.current < 0.15 ? '#dc2626' : '#059669'}
        fontSize={0.25}
      />
    </group>
  );
};

/* ============================================================================
 * 3B. UJI MEDIUM RAMBAT (UDARA vs AIR vs BESI)
 * ============================================================================ */
const MediumRaceSubScene: React.FC = () => {
  const { mediumType, mediumPulseNonce, isPlaying, slowMo } = useVibra();
  const metalMaps = useMemo(() => getBrushedMetalMaps([3, 1]), []);

  const pulsesRef = useRef<THREE.Mesh[]>([]);
  const pulseTimeRef = useRef(0);

  useEffect(() => {
    pulseTimeRef.current = 0;
  }, [mediumPulseNonce]);

  const tracks = useMemo(
    () => [
      { key: 'udara' as const, y: 1.65, color: '#38bdf8', speed: MEDIUM_DESCRIPTORS.udara.speedMs, label: 'Udara (340 m/s)' },
      { key: 'air' as const, y: 0.3, color: '#0284c7', speed: MEDIUM_DESCRIPTORS.air.speedMs, label: 'Air (1.500 m/s)' },
      { key: 'besi' as const, y: -1.05, color: '#f59e0b', speed: MEDIUM_DESCRIPTORS.besi.speedMs, label: 'Besi (5.100 m/s)' },
    ],
    [],
  );

  const START_X = -4.2;
  const SPAN = 8.4;

  useFrame((_, delta) => {
    if (isPlaying) {
      pulseTimeRef.current += Math.min(0.05, delta) * slowMo;
    }
    const loopDuration = 4.2;
    const tLoop = pulseTimeRef.current % loopDuration;

    tracks.forEach((tr, idx) => {
      const m = pulsesRef.current[idx];
      if (!m) return;
      // Normalize speed relative to slowest (udara takes ~3.8s across SPAN)
      const relSpeed = (tr.speed / 340) * 2.2;
      const x = Math.min(START_X + SPAN, START_X + tLoop * relSpeed);
      m.position.x = x;
      const done = x >= START_X + SPAN - 0.05;
      m.scale.setScalar(done ? 1.15 : 1.0);
    });
  });

  return (
    <group>
      {/* Left Emitter Frame & Right Receiver Wall */}
      <mesh position={[START_X - 0.4, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 4.9, 1.4]} />
        <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} normalMap={metalMaps.normalMap} />
      </mesh>
      <mesh position={[START_X + SPAN + 0.4, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 4.9, 1.4]} />
        <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.45} normalMap={metalMaps.normalMap} />
      </mesh>

      {tracks.map((tr, idx) => {
        const isSelected = mediumType === tr.key;
        return (
          <group key={tr.key}>
            {/* Tube / Bar */}
            <mesh position={[START_X + SPAN / 2, tr.y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.36, 0.36, SPAN, 28]} />
              {tr.key === 'besi' ? (
                <meshStandardMaterial
                  color="#94a3b8"
                  metalness={0.9}
                  roughness={0.24}
                  normalMap={metalMaps.normalMap}
                />
              ) : (
                <meshPhysicalMaterial
                  color={tr.key === 'air' ? '#38bdf8' : '#e2e8f0'}
                  transmission={tr.key === 'air' ? 0.72 : 0.85}
                  transparent
                  opacity={tr.key === 'air' ? 0.55 : 0.25}
                  roughness={0.1}
                  ior={tr.key === 'air' ? 1.33 : 1.05}
                />
              )}
            </mesh>

            {/* Traveling Wavefront Disc */}
            <mesh
              ref={(el) => {
                if (el) pulsesRef.current[idx] = el;
              }}
              position={[START_X, tr.y, 0]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.42, 0.42, 0.16, 24]} />
              <meshStandardMaterial
                color={tr.color}
                emissive={tr.color}
                emissiveIntensity={isSelected ? 1.8 : 0.9}
              />
            </mesh>

            <LabLabel
              position={[START_X + SPAN / 2, tr.y + 0.62, 0]}
              text={isSelected ? `>> ${tr.label} <<` : tr.label}
              color={isSelected ? '#0284c7' : '#334155'}
              fontSize={isSelected ? 0.26 : 0.22}
            />
          </group>
        );
      })}
    </group>
  );
};

/* ============================================================================
 * 3C. SPEKTRUM FREKUENSI & SPEAKER 3D
 * ============================================================================ */
const SpectrumSpeakerSubScene: React.FC = () => {
  const { spectrumFreq, spectrumAmp, audioEnabled, isPlaying, simTimeRef } = useVibra();
  const metalMaps = useMemo(() => getBrushedMetalMaps([2, 2]), []);
  const info = useMemo(() => classifySoundSpectrum(spectrumFreq), [spectrumFreq]);

  const coneRef = useRef<THREE.Mesh>(null);
  const ringsRef = useRef<THREE.Mesh[]>([]);

  useEffect(() => {
    soundEngine.setContinuousTone(audioEnabled && isPlaying, spectrumFreq, spectrumAmp);
    return () => soundEngine.setContinuousTone(false, 440, 0);
  }, [audioEnabled, isPlaying, spectrumFreq, spectrumAmp]);

  const zoneColor = info.zone === 'infrasonik' ? '#6366f1' : info.zone === 'audiosonik' ? '#10b981' : '#06b6d4';

  useFrame(() => {
    const t = simTimeRef.current;
    // Compress visual oscillation rate logarithmically so ultrasonic stays visibly rapid without aliasing
    const visualRate = 2.5 + Math.log10(Math.max(1, spectrumFreq)) * 4.5;
    if (coneRef.current) {
      coneRef.current.position.x = -2.28 + Math.sin(t * visualRate) * spectrumAmp * 0.16;
    }
    const waveSpeedVis = 0.7 + Math.log10(Math.max(1, spectrumFreq)) * 0.35;
    for (let i = 0; i < 5; i++) {
      const ring = ringsRef.current[i];
      if (!ring) continue;
      const p = (t * waveSpeedVis + i / 5) % 1;
      ring.position.x = -2.0 + p * 6.5;
      ring.scale.setScalar(0.55 + p * 1.45 * spectrumAmp);
      const mat = ring.material as THREE.MeshStandardMaterial;
      mat.opacity = (1 - p) * 0.75;
    }
  });

  return (
    <group>
      {/* Studio Speaker Cabinet */}
      <mesh position={[-3.2, TABLE_TOP_Y + 1.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 3.1, 1.8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.65} metalness={0.25} normalMap={metalMaps.normalMap} />
      </mesh>
      {/* Speaker Trim Ring */}
      <mesh position={[-2.38, TABLE_TOP_Y + 1.75, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.72, 0.07, 16, 40]} />
        <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.28} />
      </mesh>
      {/* Vibrating Speaker Cone */}
      <mesh ref={coneRef} position={[-2.28, TABLE_TOP_Y + 1.75, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
        <coneGeometry args={[0.68, 0.35, 32]} />
        <meshStandardMaterial color="#0f172a" roughness={0.48} metalness={0.2} />
      </mesh>

      {/* Expanding Wavefront Rings */}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={`sp-ring-${i}`}
          ref={(el) => {
            if (el) ringsRef.current[i] = el;
          }}
          position={[-2.0, TABLE_TOP_Y + 1.75, 0]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <torusGeometry args={[0.8, 0.03, 12, 40]} />
          <meshStandardMaterial color={zoneColor} emissive={zoneColor} emissiveIntensity={1.5} transparent opacity={0.6} />
        </mesh>
      ))}

      <LabLabel
        position={[0.8, TABLE_TOP_Y + 3.25, 0]}
        text={`${info.label.toUpperCase()} (${spectrumFreq >= 1000 ? `${(spectrumFreq / 1000).toFixed(1)} kHz` : `${Math.round(spectrumFreq)} Hz`})`}
        color={zoneColor}
        fontSize={0.28}
      />
    </group>
  );
};

/* ============================================================================
 * 3D. GARPU TALA KEMBAR (RESONANSI SIMPATIS + BOLA PINGPONG)
 * ============================================================================ */
const TuningForkMesh: React.FC<{
  position: [number, number, number];
  label: string;
  vibeRef: React.RefObject<THREE.Group | null>;
  woodTex: THREE.Texture;
  metalMaps: ReturnType<typeof getBrushedMetalMaps>;
}> = ({ position, label, vibeRef, woodTex, metalMaps }) => (
  <group position={position}>
    {/* Hollow Oak Resonance Box */}
    <mesh position={[0, TABLE_TOP_Y + 0.45, 0]} castShadow receiveShadow>
      <boxGeometry args={[1.5, 0.9, 1.1]} />
      <meshStandardMaterial map={woodTex} roughness={0.78} metalness={0.0} />
    </mesh>
    {/* Tuning Fork Assembly */}
    <group position={[0, TABLE_TOP_Y + 0.9, 0]}>
      {/* Stem */}
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 0.5, 16]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} normalMap={metalMaps.normalMap} />
      </mesh>
      {/* U-shoulder */}
      <mesh position={[0, 0.52, 0]} castShadow>
        <boxGeometry args={[0.56, 0.1, 0.12]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} normalMap={metalMaps.normalMap} />
      </mesh>
      {/* Vibrating Prongs */}
      <group ref={vibeRef}>
        <mesh position={[-0.22, 1.12, 0]} castShadow>
          <boxGeometry args={[0.1, 1.25, 0.12]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.16} normalMap={metalMaps.normalMap} />
        </mesh>
        <mesh position={[0.22, 1.12, 0]} castShadow>
          <boxGeometry args={[0.1, 1.25, 0.12]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.16} normalMap={metalMaps.normalMap} />
        </mesh>
      </group>
    </group>
    <LabLabel position={[0, TABLE_TOP_Y + 2.75, 0]} text={label} color="#0f172a" fontSize={0.25} />
  </group>
);

const TuningForksSubScene: React.FC = () => {
  const { forkFreqA, forkFreqB, forkStrikeNonce, audioEnabled, simTimeRef } = useVibra();
  const woodSrc = useTexture('/textures/wood-rough.webp');
  const metalMaps = useMemo(() => getBrushedMetalMaps([1, 1]), []);
  const res = useMemo(() => computeTuningForkResonance(forkFreqA, forkFreqB), [forkFreqA, forkFreqB]);

  const forkARef = useRef<THREE.Group>(null);
  const forkBRef = useRef<THREE.Group>(null);
  const ballPivotRef = useRef<THREE.Group>(null);
  const strikeTimeRef = useRef<number>(-999);
  const waveRingRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    if (forkStrikeNonce === 0) return;
    strikeTimeRef.current = simTimeRef.current;
    if (audioEnabled) {
      soundEngine.playTuningForkPing(forkFreqA, res.isResonant);
    }
  }, [forkStrikeNonce, audioEnabled, forkFreqA, res.isResonant, simTimeRef]);

  useFrame(() => {
    const elapsed = simTimeRef.current - strikeTimeRef.current;
    const active = elapsed >= 0 && elapsed < 3.6;
    const decayA = active ? Math.exp(-elapsed * 0.9) : 0;

    if (forkARef.current) {
      const vib = decayA * Math.sin(elapsed * 68) * 0.06;
      forkARef.current.scale.set(1 + vib, 1, 1);
    }

    // Sympathetic vibration builds up after wave crosses gap (~0.25s)
    const decayB = active && elapsed > 0.2 ? Math.exp(-(elapsed - 0.2) * 0.9) * res.sympatheticAmplitude : 0;
    if (forkBRef.current) {
      const vibB = decayB * Math.sin(elapsed * 68) * 0.06;
      forkBRef.current.scale.set(1 + vibB, 1, 1);
    }

    // Suspended ping-pong ball bounces off Fork B when resonating
    if (ballPivotRef.current) {
      const bounce = res.isResonant ? Math.abs(Math.sin(elapsed * 18)) * decayB * 0.55 : decayB * 0.08;
      ballPivotRef.current.rotation.z = bounce;
    }

    if (waveRingRef.current) {
      if (active && elapsed < 1.8) {
        const p = (elapsed * 1.4) % 1;
        waveRingRef.current.visible = true;
        waveRingRef.current.position.x = -2.2 + p * 4.4;
        waveRingRef.current.scale.setScalar(0.5 + p * 0.7);
        (waveRingRef.current.material as THREE.MeshStandardMaterial).opacity = (1 - p) * 0.75;
      } else {
        waveRingRef.current.visible = false;
      }
    }
  });

  return (
    <group>
      <TuningForkMesh
        position={[-2.35, 0, 0]}
        label={`Garpu A (${forkFreqA} Hz)`}
        vibeRef={forkARef}
        woodTex={woodSrc}
        metalMaps={metalMaps}
      />
      <TuningForkMesh
        position={[2.35, 0, 0]}
        label={`Garpu B (${forkFreqB} Hz)`}
        vibeRef={forkBRef}
        woodTex={woodSrc}
        metalMaps={metalMaps}
      />

      {/* Sound wave traveling between forks */}
      <mesh ref={waveRingRef} position={[0, TABLE_TOP_Y + 2.0, 0]} rotation={[0, Math.PI / 2, 0]} visible={false}>
        <torusGeometry args={[0.75, 0.03, 12, 36]} />
        <meshStandardMaterial color="#0ea5e9" emissive="#0ea5e9" emissiveIntensity={1.6} transparent opacity={0.7} />
      </mesh>

      {/* Stand holding suspended ping-pong ball touching Fork B */}
      <group position={[3.45, 0, 0]}>
        <mesh position={[0, TABLE_TOP_Y + 1.5, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.05, 3.0, 14]} />
          <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[-0.35, TABLE_TOP_Y + 2.95, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.75, 12]} />
          <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} />
        </mesh>
        <group ref={ballPivotRef} position={[-0.65, TABLE_TOP_Y + 2.95, 0]}>
          <mesh position={[0, -0.45, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.9, 8]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[0, -0.92, 0]} castShadow>
            <sphereGeometry args={[0.14, 24, 24]} />
            <meshStandardMaterial color="#f97316" roughness={0.35} metalness={0.05} />
          </mesh>
        </group>
      </group>

      <LabLabel
        position={[0, TABLE_TOP_Y + 3.45, 0]}
        text={res.isResonant ? 'RESONANSI TERJADI! (fA = fB)' : 'Tidak Resonansi (fA != fB)'}
        color={res.isResonant ? '#059669' : '#dc2626'}
        fontSize={0.27}
      />
    </group>
  );
};

/* ============================================================================
 * 3E. TABUNG RESONANSI (KOLOM UDARA & AIR)
 * ============================================================================ */
const AirColumnSubScene: React.FC = () => {
  const { airColumnCm, columnFreqHz, audioEnabled, isPlaying, simTimeRef } = useVibra();
  const metalMaps = useMemo(() => getBrushedMetalMaps([2, 2]), []);
  const waterMaps = useMemo(() => getWaterRippleMaps([2, 2]), []);
  const colRes = useMemo(() => computeAirColumnResonance(columnFreqHz, airColumnCm), [columnFreqHz, airColumnCm]);

  const forkRef = useRef<THREE.Group>(null);
  const waveGlowRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    const vol = 0.15 + colRes.resonanceIntensity * 0.85;
    soundEngine.setContinuousTone(audioEnabled && isPlaying, columnFreqHz, vol);
    return () => soundEngine.setContinuousTone(false, 440, 0);
  }, [audioEnabled, isPlaying, columnFreqHz, colRes.resonanceIntensity]);

  // Tube visual height = 3.6 units representing 100 cm
  const TUBE_H = 3.6;
  const airFraction = Math.min(0.95, Math.max(0.08, airColumnCm / 100));
  const airH = TUBE_H * airFraction;
  const waterH = TUBE_H - airH;

  useFrame(() => {
    const t = simTimeRef.current;
    if (forkRef.current) {
      const vib = Math.sin(t * 55) * 0.05;
      forkRef.current.scale.set(1 + vib, 1, 1);
    }
    if (waveGlowRef.current) {
      const pulse = 0.85 + 0.15 * Math.sin(t * 16);
      const mat = waveGlowRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = (0.25 + colRes.resonanceIntensity * 2.1) * pulse;
      mat.opacity = 0.15 + colRes.resonanceIntensity * 0.55;
    }
  });

  return (
    <group>
      {/* Heavy Lab Base */}
      <mesh position={[0, TABLE_TOP_Y + 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.25, 1.35, 0.24, 36]} />
        <meshStandardMaterial color="#1e293b" metalness={0.62} roughness={0.38} normalMap={metalMaps.normalMap} />
      </mesh>

      {/* Water Column Inside Tube */}
      <mesh position={[0, TABLE_TOP_Y + 0.24 + waterH / 2, 0]}>
        <cylinderGeometry args={[0.42, 0.42, waterH, 32]} />
        <meshPhysicalMaterial
          color="#0ea5e9"
          transmission={0.65}
          transparent
          opacity={0.72}
          roughness={0.12}
          ior={1.33}
          normalMap={waterMaps.normalMap}
        />
      </mesh>

      {/* Standing Wave Energy Column inside Air Gap */}
      <mesh ref={waveGlowRef} position={[0, TABLE_TOP_Y + 0.24 + waterH + airH / 2, 0]}>
        <cylinderGeometry args={[0.22, 0.36, airH * 0.92, 24]} />
        <meshStandardMaterial
          color={colRes.activeHarmonic ? '#10b981' : '#38bdf8'}
          emissive={colRes.activeHarmonic ? '#10b981' : '#0284c7'}
          emissiveIntensity={1}
          transparent
          opacity={0.35}
        />
      </mesh>

      {/* Outer Glass Graduated Cylinder */}
      <mesh position={[0, TABLE_TOP_Y + 0.24 + TUBE_H / 2, 0]}>
        <cylinderGeometry args={[0.48, 0.48, TUBE_H, 36, 1, true]} />
        <meshPhysicalMaterial
          color="#f0f9ff"
          transmission={0.86}
          transparent
          opacity={0.28}
          roughness={0.06}
          ior={1.48}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Vibrating Tuning Fork Held Above Mouth */}
      <group position={[0, TABLE_TOP_Y + 0.24 + TUBE_H + 0.35, 0]} rotation={[0, 0, Math.PI / 2]}>
        <group ref={forkRef}>
          <mesh position={[-0.14, 0, 0]} castShadow>
            <boxGeometry args={[0.07, 0.85, 0.08]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.16} />
          </mesh>
          <mesh position={[0.14, 0, 0]} castShadow>
            <boxGeometry args={[0.07, 0.85, 0.08]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.16} />
          </mesh>
        </group>
      </group>

      <LabLabel
        position={[1.45, TABLE_TOP_Y + 0.24 + waterH + airH / 2, 0]}
        text={`Kolom Udara L = ${airColumnCm} cm`}
        color="#0369a1"
        fontSize={0.24}
      />
      <LabLabel
        position={[0, TABLE_TOP_Y + 0.24 + TUBE_H + 0.95, 0]}
        text={
          colRes.activeHarmonic
            ? `RESONANSI HARMONIK KE-${colRes.activeHarmonic}!`
            : `Target L1 = ${colRes.harmonicsCm[0].toFixed(1)} cm`
        }
        color={colRes.activeHarmonic ? '#059669' : '#475569'}
        fontSize={0.25}
      />
    </group>
  );
};

export const AcousticsScene: React.FC = () => {
  const { acousticsLab } = useVibra();

  return (
    <group>
      {acousticsLab === 'vakum' && <VacuumBellSubScene />}
      {acousticsLab === 'medium' && <MediumRaceSubScene />}
      {acousticsLab === 'spektrum' && <SpectrumSpeakerSubScene />}
      {acousticsLab === 'garpu' && <TuningForksSubScene />}
      {acousticsLab === 'kolom' && <AirColumnSubScene />}
    </group>
  );
};
