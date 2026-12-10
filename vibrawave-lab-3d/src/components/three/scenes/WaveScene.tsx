import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { getBrushedMetalMaps } from '../pbr/textures';
import { useVibra } from '../../../store/VibraContext';
import { computeWaveKinematics } from '../../../physics/waveEngine';

const BEAD_COUNT = 46;
const SLINKY_RINGS = 40;
const WAVE_SPAN = 10.0; // scene units covering X from -4.5 to +5.5
const START_X = -4.5;
const TRACKED_INDEX = 16;

interface TransverseRigProps {
  yBase: number;
  labelPrefix?: string;
}

const TransverseRig: React.FC<TransverseRigProps> = ({ yBase }) => {
  const { waveFreq, waveAmp, waveSpeed, simTimeRef, showTools, rulerOffsetX } = useVibra();
  const metalMaps = useMemo(() => getBrushedMetalMaps([2, 2]), []);
  const kinematics = useMemo(() => computeWaveKinematics(waveFreq, waveSpeed), [waveFreq, waveSpeed]);

  const beadsRef = useRef<THREE.Mesh[]>([]);
  const linksRef = useRef<THREE.Mesh[]>([]);
  const pistonRef = useRef<THREE.Mesh>(null);
  const wheelRef = useRef<THREE.Mesh>(null);

  const standHeight = yBase - TABLE_TOP_Y;

  useFrame(() => {
    const t = simTimeRef.current;
    const k = kinematics.waveNumber;
    const w = kinematics.angularFreq;
    const amp = 0.25 + waveAmp * 0.72;

    if (wheelRef.current) {
      wheelRef.current.rotation.z = -w * t;
    }

    const firstY = amp * Math.sin(-w * t);
    if (pistonRef.current) {
      pistonRef.current.position.y = yBase + firstY;
    }

    let prevX = START_X;
    let prevY = yBase + firstY;

    for (let i = 0; i < BEAD_COUNT; i++) {
      const x = START_X + (i / (BEAD_COUNT - 1)) * WAVE_SPAN;
      const dx = x - START_X;
      const y = yBase + amp * Math.sin(k * dx - w * t);
      const bead = beadsRef.current[i];
      if (bead) {
        bead.position.set(x, y, 0);
      }

      if (i > 0) {
        const link = linksRef.current[i - 1];
        if (link) {
          const segDx = x - prevX;
          const segDy = y - prevY;
          const len = Math.hypot(segDx, segDy);
          link.position.set((prevX + x) / 2, (prevY + y) / 2, 0);
          link.rotation.z = Math.atan2(segDy, segDx) - Math.PI / 2;
          link.scale.set(1, len, 1);
        }
      }
      prevX = x;
      prevY = y;
    }
  });

  const trackedX = START_X + (TRACKED_INDEX / (BEAD_COUNT - 1)) * WAVE_SPAN;
  const visualLambda = Math.min(WAVE_SPAN * 0.9, Math.max(0.8, kinematics.wavelength));

  return (
    <group>
      {/* Left Motor & Oscillator Base */}
      <mesh position={[START_X - 0.9, TABLE_TOP_Y + standHeight / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, standHeight + 0.6, 1.2]} />
        <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.42} normalMap={metalMaps.normalMap} />
      </mesh>
      <mesh ref={wheelRef} position={[START_X - 0.55, yBase, 0.55]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.38, 0.14, 24]} />
        <meshStandardMaterial color="#d49b38" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh ref={pistonRef} position={[START_X - 0.12, yBase, 0]} castShadow>
        <boxGeometry args={[0.24, 0.24, 0.28]} />
        <meshStandardMaterial color="#0ea5e9" metalness={0.6} roughness={0.3} />
      </mesh>

      {/* Right Anchor Post */}
      <mesh position={[START_X + WAVE_SPAN + 0.35, TABLE_TOP_Y + (standHeight + 0.3) / 2, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.12, standHeight + 0.3, 20]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.24} normalMap={metalMaps.normalMap} />
      </mesh>

      {/* Equilibrium dashed reference line */}
      <Line
        points={[
          [START_X, yBase, 0],
          [START_X + WAVE_SPAN, yBase, 0],
        ]}
        color="#64748b"
        lineWidth={1.2}
        dashed
        dashSize={0.14}
        gapSize={0.1}
      />

      {/* Connector segments */}
      {Array.from({ length: BEAD_COUNT - 1 }).map((_, idx) => (
        <mesh
          key={`link-${idx}`}
          ref={(el) => {
            if (el) linksRef.current[idx] = el;
          }}
          castShadow
        >
          <cylinderGeometry args={[0.025, 0.025, 1, 8]} />
          <meshStandardMaterial color="#38bdf8" metalness={0.55} roughness={0.32} />
        </mesh>
      ))}

      {/* Beads */}
      {Array.from({ length: BEAD_COUNT }).map((_, idx) => {
        const isTracked = idx === TRACKED_INDEX;
        return (
          <mesh
            key={`bead-${idx}`}
            ref={(el) => {
              if (el) beadsRef.current[idx] = el;
            }}
            castShadow
          >
            <sphereGeometry args={[isTracked ? 0.135 : 0.082, 20, 20]} />
            <meshStandardMaterial
              color={isTracked ? '#ef4444' : '#0284c7'}
              metalness={isTracked ? 0.35 : 0.72}
              roughness={isTracked ? 0.28 : 0.24}
              emissive={isTracked ? '#ef4444' : '#000000'}
              emissiveIntensity={isTracked ? 0.6 : 0}
            />
          </mesh>
        );
      })}

      {/* Tracked Particle Vertical Guide & Labels */}
      {showTools && (
        <group>
          <Line
            points={[
              [trackedX, yBase - 1.15, 0],
              [trackedX, yBase + 1.15, 0],
            ]}
            color="#ef4444"
            lineWidth={1.8}
            dashed
            dashSize={0.1}
            gapSize={0.07}
          />
          <LabLabel position={[trackedX, yBase + 1.38, 0]} text="Partikel (Naik-Turun)" color="#dc2626" fontSize={0.22} />

          {/* Wavelength Ruler Bar */}
          <group position={[rulerOffsetX, yBase - 1.32, 0.25]}>
            <mesh castShadow>
              <boxGeometry args={[visualLambda, 0.075, 0.12]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.78} roughness={0.28} />
            </mesh>
            <mesh position={[-visualLambda / 2, 0.14, 0]}>
              <boxGeometry args={[0.04, 0.35, 0.12]} />
              <meshStandardMaterial color="#d97706" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[visualLambda / 2, 0.14, 0]}>
              <boxGeometry args={[0.04, 0.35, 0.12]} />
              <meshStandardMaterial color="#d97706" metalness={0.8} roughness={0.25} />
            </mesh>
            <LabLabel
              position={[0, -0.26, 0]}
              text={`1 lambda = ${kinematics.wavelength.toFixed(2)} m`}
              color="#b45309"
              fontSize={0.24}
            />
          </group>

          <LabLabel position={[START_X + WAVE_SPAN - 1.2, yBase + 1.1, 0]} text="Bukit (Puncak)" color="#0369a1" fontSize={0.22} />
          <LabLabel position={[START_X + WAVE_SPAN - 1.2, yBase - 1.05, 0]} text="Lembah" color="#0369a1" fontSize={0.22} />
        </group>
      )}
    </group>
  );
};

const LongitudinalRig: React.FC<{ yBase: number }> = ({ yBase }) => {
  const { waveFreq, waveAmp, waveSpeed, simTimeRef, showTools, rulerOffsetX } = useVibra();
  const metalMaps = useMemo(() => getBrushedMetalMaps([2, 2]), []);
  const kinematics = useMemo(() => computeWaveKinematics(waveFreq, waveSpeed), [waveFreq, waveSpeed]);

  const ringsRef = useRef<THREE.Mesh[]>([]);
  const pusherRef = useRef<THREE.Mesh>(null);
  const standHeight = yBase - TABLE_TOP_Y;

  useFrame(() => {
    const t = simTimeRef.current;
    const k = kinematics.waveNumber;
    const w = kinematics.angularFreq;
    const amp = 0.08 + waveAmp * 0.24;

    if (pusherRef.current) {
      pusherRef.current.position.x = START_X - 0.15 + amp * Math.sin(-w * t);
    }

    for (let i = 0; i < SLINKY_RINGS; i++) {
      const xEq = START_X + (i / (SLINKY_RINGS - 1)) * WAVE_SPAN;
      const dx = xEq - START_X;
      const x = xEq + amp * Math.sin(k * dx - w * t);
      const ring = ringsRef.current[i];
      if (ring) {
        ring.position.set(x, yBase, 0);
      }
    }
  });

  const trackedEqX = START_X + (TRACKED_INDEX / (SLINKY_RINGS - 1)) * WAVE_SPAN;
  const visualLambda = Math.min(WAVE_SPAN * 0.9, Math.max(0.8, kinematics.wavelength));

  return (
    <group>
      {/* Left Motor & Horizontal Pusher */}
      <mesh position={[START_X - 0.95, TABLE_TOP_Y + standHeight / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.05, standHeight + 0.5, 1.2]} />
        <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.42} normalMap={metalMaps.normalMap} />
      </mesh>
      <mesh ref={pusherRef} position={[START_X - 0.15, yBase, 0]} castShadow>
        <boxGeometry args={[0.14, 0.9, 0.9]} />
        <meshStandardMaterial color="#d49b38" metalness={0.85} roughness={0.24} />
      </mesh>

      {/* Twin Polished Guide Rails */}
      {[-0.36, 0.36].map((zOff, idx) => (
        <mesh key={idx} position={[START_X + WAVE_SPAN / 2, yBase - 0.42, zOff]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.032, 0.032, WAVE_SPAN + 0.5, 16]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
        </mesh>
      ))}

      {/* Right Support Post */}
      <mesh position={[START_X + WAVE_SPAN + 0.35, TABLE_TOP_Y + (standHeight + 0.25) / 2, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.12, standHeight + 0.25, 20]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.24} normalMap={metalMaps.normalMap} />
      </mesh>

      {/* Slinky Coils */}
      {Array.from({ length: SLINKY_RINGS }).map((_, idx) => {
        const isTracked = idx === TRACKED_INDEX;
        return (
          <mesh
            key={`coil-${idx}`}
            ref={(el) => {
              if (el) ringsRef.current[idx] = el;
            }}
            rotation={[0, Math.PI / 2, 0]}
            castShadow
          >
            <torusGeometry args={[0.42, isTracked ? 0.048 : 0.03, 12, 28]} />
            <meshStandardMaterial
              color={isTracked ? '#ef4444' : '#38bdf8'}
              metalness={isTracked ? 0.55 : 0.85}
              roughness={isTracked ? 0.25 : 0.2}
              emissive={isTracked ? '#ef4444' : '#000000'}
              emissiveIntensity={isTracked ? 0.5 : 0}
            />
          </mesh>
        );
      })}

      {showTools && (
        <group>
          <Line
            points={[
              [trackedEqX - 0.65, yBase + 0.62, 0],
              [trackedEqX + 0.65, yBase + 0.62, 0],
            ]}
            color="#ef4444"
            lineWidth={2}
          />
          <LabLabel position={[trackedEqX, yBase + 0.88, 0]} text="Partikel (Maju-Mundur)" color="#dc2626" fontSize={0.22} />

          {/* Wavelength Ruler Bar */}
          <group position={[rulerOffsetX, yBase - 0.95, 0.3]}>
            <mesh castShadow>
              <boxGeometry args={[visualLambda, 0.075, 0.12]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.78} roughness={0.28} />
            </mesh>
            <LabLabel
              position={[0, -0.25, 0]}
              text={`1 lambda (Rapatan-Rapatan) = ${kinematics.wavelength.toFixed(2)} m`}
              color="#b45309"
              fontSize={0.21}
            />
          </group>

          <LabLabel position={[START_X + WAVE_SPAN - 2.2, yBase + 0.72, 0]} text="Rapatan" color="#0369a1" fontSize={0.22} />
          <LabLabel position={[START_X + WAVE_SPAN - 0.6, yBase + 0.72, 0]} text="Renggangan" color="#059669" fontSize={0.22} />
        </group>
      )}
    </group>
  );
};

export const WaveScene: React.FC = () => {
  const { waveMode } = useVibra();

  if (waveMode === 'split') {
    return (
      <group>
        <TransverseRig yBase={1.8} />
        <LongitudinalRig yBase={-0.65} />
      </group>
    );
  }

  return (
    <group>
      {waveMode === 'transversal' ? <TransverseRig yBase={0.45} /> : <LongitudinalRig yBase={0.25} />}
    </group>
  );
};
