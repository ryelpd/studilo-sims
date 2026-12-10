import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { getBraidedRopeMaps, getBrushedMetalMaps } from '../pbr/textures';
import {
  absorberEnvelope,
  createRopeGeometry,
  DamperStand,
  DRIVER_HOUSING_TOP,
  WaveDriver,
  WavelengthTape,
} from '../waveRig';
import { useVibra } from '../../../store/VibraContext';
import { computeWaveKinematics } from '../../../physics/waveEngine';

const SLINKY_RINGS = 40;
const WAVE_SPAN = 10.0; // scene units (1 unit = 1 m) covering X from -4.5 to +5.5
const START_X = -4.5;
const END_X = START_X + WAVE_SPAN;
const TRACKED_INDEX = 16;
/** Length of the absorbing section at the far end, where the wave dies out without reflecting. */
const ABSORBER_TAPER = 1.4;

const ROPE_SAMPLES = 240;
const ROPE_RADIAL = 12;
const ROPE_RADIUS = 0.05;
/** Braid repeats every this many metres along the rope. */
const ROPE_TILE = 0.18;
const AMP_MAX = 0.97;

const TRACKED_X = START_X + (TRACKED_INDEX / 45) * WAVE_SPAN;

interface TransverseRigProps {
  yBase: number;
  /** Split view: tape above the rope and no crest/trough labels (the slinky sits below). */
  compact?: boolean;
}

const TransverseRig: React.FC<TransverseRigProps> = ({ yBase, compact = false }) => {
  const { waveFreq, waveAmp, waveSpeed, simTimeRef, showTools, rulerOffsetX } = useVibra();
  const kinematics = useMemo(() => computeWaveKinematics(waveFreq, waveSpeed), [waveFreq, waveSpeed]);
  const ropeMaps = useMemo(() => getBraidedRopeMaps([1, 1]), []);

  const rope = useMemo(() => createRopeGeometry(ROPE_SAMPLES, ROPE_RADIAL, ROPE_RADIUS), []);
  useEffect(() => () => rope.geometry.dispose(), [rope]);
  const buffers = useMemo(() => {
    const xs = new Float32Array(ROPE_SAMPLES);
    const us = new Float32Array(ROPE_SAMPLES);
    for (let i = 0; i < ROPE_SAMPLES; i++) {
      xs[i] = START_X + (i / (ROPE_SAMPLES - 1)) * WAVE_SPAN;
      us[i] = (xs[i] - START_X) / ROPE_TILE;
    }
    return { xs, ys: new Float32Array(ROPE_SAMPLES), us };
  }, []);

  const rodRef = useRef<THREE.Group>(null);
  const markerRef = useRef<THREE.Mesh>(null);
  const crestRef = useRef<THREE.Group>(null);
  const troughRef = useRef<THREE.Group>(null);

  // The rod reaches down into the housing at every phase of its stroke.
  const rodLen = yBase + AMP_MAX - DRIVER_HOUSING_TOP + 0.2;
  const amp = 0.25 + waveAmp * 0.72;

  useFrame(() => {
    const t = simTimeRef.current;
    const k = kinematics.waveNumber;
    const w = kinematics.angularFreq;
    const yAt = (x: number) => yBase + amp * absorberEnvelope(x, END_X, ABSORBER_TAPER) * Math.sin(k * (x - START_X) - w * t);

    for (let i = 0; i < ROPE_SAMPLES; i++) buffers.ys[i] = yAt(buffers.xs[i]);
    rope.update(buffers.xs, buffers.ys, buffers.us);

    if (rodRef.current) rodRef.current.position.y = buffers.ys[0];
    if (markerRef.current) markerRef.current.position.set(TRACKED_X, yAt(TRACKED_X), 0);

    // Labels ride on a real crest and the trough next to it (outside the damper section).
    const lo = START_X + 0.6;
    const hi = END_X - ABSORBER_TAPER - 0.2;
    const crestPhase = Math.PI / 2;
    const target = START_X + WAVE_SPAN * 0.55;
    const n = Math.round((k * (target - START_X) - w * t - crestPhase) / (2 * Math.PI));
    const crestX = START_X + (crestPhase + w * t + 2 * Math.PI * n) / k;
    const half = kinematics.wavelength / 2;
    const troughX = crestX + half <= hi ? crestX + half : crestX - half;
    const put = (g: THREE.Group | null, x: number, sign: 1 | -1) => {
      if (!g) return;
      const ok = x >= lo && x <= hi;
      g.visible = ok;
      if (ok) g.position.set(x, yAt(x) + sign * 0.16, 0);
    };
    put(crestRef.current, crestX, 1);
    put(troughRef.current, troughX, -1);
  });

  return (
    <group>
      <WaveDriver rodX={START_X} display={`${waveFreq.toFixed(2)} Hz`} orientation="vertical">
        {/* Drive rod with the rope clamp on top; the group follows the rope's first point */}
        <group ref={rodRef} position={[START_X, yBase, 0]}>
          <mesh position={[0, -rodLen / 2, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, rodLen, 20]} />
            <meshStandardMaterial color="#d7dce2" metalness={0.95} roughness={0.18} />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[0.16, 0.16, 0.2]} />
            <meshStandardMaterial color="#1f2937" metalness={0.55} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.13]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.06, 16]} />
            <meshStandardMaterial color="#c8953a" metalness={1} roughness={0.3} />
          </mesh>
        </group>
      </WaveDriver>

      <DamperStand x={END_X} y={yBase} />

      {/* Equilibrium line */}
      <Line
        points={[
          [START_X, yBase, 0],
          [END_X, yBase, 0],
        ]}
        color="#64748b"
        lineWidth={1}
        dashed
        dashSize={0.14}
        gapSize={0.1}
      />

      {/* Braided rope */}
      <mesh geometry={rope.geometry} castShadow receiveShadow>
        <meshStandardMaterial
          map={ropeMaps.map}
          normalMap={ropeMaps.normalMap}
          normalScale={new THREE.Vector2(0.9, 0.9)}
          roughnessMap={ropeMaps.roughnessMap}
          roughness={0.85}
        />
      </mesh>

      {/* Tracked particle: a red marker clipped onto the rope */}
      <mesh ref={markerRef} castShadow>
        <sphereGeometry args={[0.11, 24, 24]} />
        <meshPhysicalMaterial color="#e11d48" roughness={0.3} clearcoat={0.8} clearcoatRoughness={0.15} />
      </mesh>

      {showTools && (
        <group>
          <Line
            points={[
              [TRACKED_X, yBase - AMP_MAX - 0.15, 0],
              [TRACKED_X, yBase + AMP_MAX + 0.15, 0],
            ]}
            color="#e11d48"
            lineWidth={1.6}
            dashed
            dashSize={0.1}
            gapSize={0.07}
          />
          <LabLabel
            position={[TRACKED_X, compact ? yBase - AMP_MAX - 0.4 : yBase + AMP_MAX + 0.4, 0]}
            text="Partikel (naik-turun)" color="#be123c" fontSize={0.22} />

          <WavelengthTape
            wavelength={kinematics.wavelength}
            centerX={START_X + WAVE_SPAN / 2 + rulerOffsetX}
            y={compact ? yBase + AMP_MAX + 0.55 : yBase - AMP_MAX - 0.5}
            minX={START_X}
            maxX={END_X - ABSORBER_TAPER}
            guideTopY={compact ? yBase - AMP_MAX : yBase + AMP_MAX}
            labelBelow={!compact}
          />

          {!compact && (
            <>
              <group ref={crestRef}>
                <mesh position={[0, 0.16, 0]} rotation={[Math.PI, 0, 0]}>
                  <coneGeometry args={[0.07, 0.18, 16]} />
                  <meshStandardMaterial color="#0369a1" />
                </mesh>
                <LabLabel position={[0, 0.48, 0]} text="Bukit (puncak)" color="#0369a1" fontSize={0.22} />
              </group>
              <group ref={troughRef}>
                <mesh position={[0, -0.16, 0]}>
                  <coneGeometry args={[0.07, 0.18, 16]} />
                  <meshStandardMaterial color="#0369a1" />
                </mesh>
                <LabLabel position={[0, -0.48, 0]} text="Lembah" color="#0369a1" fontSize={0.22} />
              </group>
              <LabLabel position={[END_X - 0.4, yBase + 0.75, 0]} text="Peredam (tanpa pantulan)" color="#475569" fontSize={0.19} />
            </>
          )}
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
  const pusherRef = useRef<THREE.Group>(null);
  const pusherRestX = START_X - 0.15;

  useFrame(() => {
    const t = simTimeRef.current;
    const k = kinematics.waveNumber;
    const w = kinematics.angularFreq;
    const amp = 0.08 + waveAmp * 0.24;

    if (pusherRef.current) {
      pusherRef.current.position.x = pusherRestX + amp * Math.sin(-w * t);
    }

    for (let i = 0; i < SLINKY_RINGS; i++) {
      const xEq = START_X + (i / (SLINKY_RINGS - 1)) * WAVE_SPAN;
      const dx = xEq - START_X;
      const x = xEq + amp * absorberEnvelope(xEq, END_X, ABSORBER_TAPER) * Math.sin(k * dx - w * t);
      const ring = ringsRef.current[i];
      if (ring) {
        ring.position.set(x, yBase, 0);
      }
    }
  });

  const trackedEqX = START_X + (TRACKED_INDEX / (SLINKY_RINGS - 1)) * WAVE_SPAN;

  return (
    <group>
      {/* Driver with a horizontal push plate on a rod */}
      <WaveDriver rodX={pusherRestX - 0.55} display={`${waveFreq.toFixed(2)} Hz`} orientation="horizontal" topY={yBase + 0.55}>
        <group ref={pusherRef} position={[pusherRestX, yBase, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.1, 0.9, 0.9]} />
            <meshStandardMaterial color="#c8953a" metalness={0.95} roughness={0.25} />
          </mesh>
          <mesh position={[-0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 1.0, 16]} />
            <meshStandardMaterial color="#d7dce2" metalness={0.95} roughness={0.18} />
          </mesh>
        </group>
      </WaveDriver>

      {/* Twin polished guide rails */}
      {[-0.36, 0.36].map((zOff, idx) => (
        <mesh key={idx} position={[START_X + WAVE_SPAN / 2, yBase - 0.42, zOff]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.032, 0.032, WAVE_SPAN + 0.5, 16]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
        </mesh>
      ))}

      {/* Supports under the rails at both ends */}
      {[START_X - 0.1, END_X + 0.2].map((x) => (
        <mesh key={x} position={[x, (TABLE_TOP_Y + yBase - 0.42) / 2, 0]} castShadow>
          <boxGeometry args={[0.12, yBase - 0.42 - TABLE_TOP_Y, 0.9]} />
          <meshStandardMaterial color="#2b3038" metalness={0.5} roughness={0.45} normalMap={metalMaps.normalMap} />
        </mesh>
      ))}

      {/* Slinky coils */}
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
            <torusGeometry args={[0.42, isTracked ? 0.048 : 0.03, 12, 36]} />
            <meshStandardMaterial
              color={isTracked ? '#e11d48' : '#9fb3c8'}
              metalness={isTracked ? 0.4 : 0.95}
              roughness={isTracked ? 0.3 : 0.22}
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
            color="#e11d48"
            lineWidth={2}
          />
          <LabLabel position={[trackedEqX, yBase + 0.88, 0]} text="Partikel (maju-mundur)" color="#be123c" fontSize={0.22} />

          <WavelengthTape
            wavelength={kinematics.wavelength}
            centerX={START_X + WAVE_SPAN / 2 + rulerOffsetX}
            y={yBase - 0.95}
            minX={START_X}
            maxX={END_X - ABSORBER_TAPER}
            guideTopY={yBase + 0.42}
            caption="1 λ (rapatan ke rapatan)"
          />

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
        {/* Side by side in depth so the two drivers and the slinky never intersect */}
        <group position={[0, 0, -1.1]}>
          <TransverseRig yBase={1.8} compact />
        </group>
        <group position={[0, 0, 1.0]}>
          <LongitudinalRig yBase={-0.65} />
        </group>
      </group>
    );
  }

  return (
    <group>
      {waveMode === 'transversal' ? <TransverseRig yBase={0.45} /> : <LongitudinalRig yBase={0.25} />}
    </group>
  );
};
