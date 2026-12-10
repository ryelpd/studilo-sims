import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { getBrushedMetalMaps } from '../pbr/textures';
import { useVibra } from '../../../store/VibraContext';
import { computePendulum, computeRuler, computeSpring } from '../../../physics/waveEngine';

const PIVOT_Y = 2.65;
const STAND_X = -1.6;

/**
 * Generates a helical spring geometry stretched between y=0 and y=-length.
 */
function buildSpringCurvePoints(length: number, coils = 12, radius = 0.24, segments = 140): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const lead = 0.22;
  const bodyLen = Math.max(0.4, length - lead * 2);
  pts.push(new THREE.Vector3(0, 0, 0));
  pts.push(new THREE.Vector3(0, -lead, 0));
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * coils * Math.PI * 2;
    const y = -lead - t * bodyLen;
    pts.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }
  pts.push(new THREE.Vector3(0, -lead - bodyLen, 0));
  pts.push(new THREE.Vector3(0, -length, 0));
  return pts;
}

export const VibrationScene: React.FC = () => {
  const {
    vibrationObject,
    pendulumLength,
    pendulumMass,
    springK,
    rulerLengthCm,
    vibAmplitude,
    showTools,
    simTimeRef,
    isPlaying,
    slowMo,
    stopwatchRunning,
    setStopwatchSec,
    setCycleCount,
  } = useVibra();

  const metalMaps = useMemo(() => getBrushedMetalMaps([2, 2]), []);

  // Analytical parameters
  const phys = useMemo(() => {
    if (vibrationObject === 'bandul') return computePendulum(pendulumLength);
    if (vibrationObject === 'pegas') return computeSpring(pendulumMass, springK);
    return computeRuler(rulerLengthCm);
  }, [vibrationObject, pendulumLength, pendulumMass, springK, rulerLengthCm]);

  // Refs for animated 3D meshes
  const pendulumPivotRef = useRef<THREE.Group>(null);
  const springGroupRef = useRef<THREE.Group>(null);
  const springWeightRef = useRef<THREE.Group>(null);
  const springMeshRef = useRef<THREE.Mesh>(null);
  const rulerSegmentsRef = useRef<THREE.Group[]>([]);
  const trailDotRef = useRef<THREE.Mesh>(null);

  // Stopwatch & oscillation cycle tracking refs
  const lastPhaseRef = useRef<number>(0);
  const accumTimeRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);

  useEffect(() => {
    accumTimeRef.current = 0;
    lastPhaseRef.current = simTimeRef.current * phys.angularFreq;
  }, [vibrationObject, phys.angularFreq, simTimeRef]);

  // Visual mapping for Pendulum string length in scene units
  const visualStringLen = 1.15 + ((pendulumLength - 0.4) / 1.6) * 2.25;
  const maxSwingRad = 0.12 + vibAmplitude * 0.42;

  // Visual mapping for Spring rest length & oscillation amplitude
  const springRestLen = 1.65 + (pendulumMass / 2.0) * 0.45 - ((springK - 10) / 70) * 0.35;
  const springAmpUnits = 0.25 + vibAmplitude * 0.55;

  // Visual mapping for Ruler overhang length
  const rulerOverhang = 1.6 + ((rulerLengthCm - 10) / 20) * 2.1;
  const rulerSegments = 20;

  // Reset spring geometry cleanly when resting
  const initialSpringGeom = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(buildSpringCurvePoints(springRestLen));
    return new THREE.TubeGeometry(curve, 120, 0.036, 8, false);
  }, [springRestLen]);

  useEffect(() => () => initialSpringGeom.dispose(), [initialSpringGeom]);

  useFrame((_, delta) => {
    const t = simTimeRef.current;
    const phase = t * phys.angularFreq;
    const disp = Math.cos(phase); // starts at +1 (titik A)

    // Cycle detection (completed full 2*pi rotation since last cycle)
    if (stopwatchRunning && isPlaying) {
      const dt = Math.min(0.05, delta) * slowMo;
      accumTimeRef.current += dt;
      const completedCycles = Math.floor((phase - lastPhaseRef.current) / (Math.PI * 2));
      if (completedCycles > 0) {
        lastPhaseRef.current += completedCycles * Math.PI * 2;
        setCycleCount((c) => c + completedCycles);
      }
      lastUiSyncRef.current += delta;
      if (lastUiSyncRef.current >= 0.05) {
        lastUiSyncRef.current = 0;
        setStopwatchSec(accumTimeRef.current);
      }
    } else {
      lastPhaseRef.current = phase;
    }

    // 1. Animate Bandul Sederhana
    if (vibrationObject === 'bandul' && pendulumPivotRef.current) {
      const angle = -maxSwingRad * disp; // left (-X) = A when disp=+1, right (+X) = B when disp=-1
      pendulumPivotRef.current.rotation.z = angle;

      if (trailDotRef.current) {
        trailDotRef.current.position.set(
          Math.sin(angle) * visualStringLen,
          PIVOT_Y - Math.cos(angle) * visualStringLen,
          0.35,
        );
      }
    }

    // 2. Animate Pegas Bermassa
    if (vibrationObject === 'pegas' && springWeightRef.current && springMeshRef.current) {
      const currentLen = Math.max(0.75, springRestLen - springAmpUnits * disp);
      const scaleY = currentLen / springRestLen;
      springMeshRef.current.scale.set(1, scaleY, 1);
      springWeightRef.current.position.y = PIVOT_Y - currentLen;
    }

    // 3. Animate Penggaris Cantilever
    if (vibrationObject === 'penggaris') {
      const tipDeflection = (0.18 + vibAmplitude * 0.52) * disp;
      for (let i = 0; i < rulerSegments; i++) {
        const seg = rulerSegmentsRef.current[i];
        if (!seg) continue;
        const u = (i + 0.5) / rulerSegments;
        const yBend = tipDeflection * u * u;
        const slope = (2 * tipDeflection * u) / rulerOverhang;
        seg.position.set(-0.6 + u * rulerOverhang, -0.35 + yBend, 0);
        seg.rotation.z = Math.atan(slope);
      }
    }
  });

  // Static arc points for Bandul O, A, B tools
  const pendulumArcPoints = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let i = -24; i <= 24; i++) {
      const a = (i / 24) * maxSwingRad;
      pts.push([Math.sin(a) * visualStringLen, PIVOT_Y - Math.cos(a) * visualStringLen, 0]);
    }
    return pts;
  }, [maxSwingRad, visualStringLen]);

  const standHeight = PIVOT_Y - TABLE_TOP_Y + 0.35;
  const bobRadius = 0.24 + (pendulumMass - 0.2) * 0.08;

  return (
    <group>
      {/* Retort Stand for Bandul & Pegas */}
      {vibrationObject !== 'penggaris' && (
        <group>
          {/* Cast iron rectangular base */}
          <mesh position={[STAND_X + 0.8, TABLE_TOP_Y + 0.1, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.7, 0.2, 1.8]} />
            <meshStandardMaterial
              color="#22272f"
              roughness={0.7}
              metalness={0.45}
              normalMap={metalMaps.normalMap}
              roughnessMap={metalMaps.roughnessMap}
            />
          </mesh>
          {/* Vertical brushed steel rod */}
          <mesh position={[STAND_X, TABLE_TOP_Y + standHeight / 2 + 0.1, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.075, standHeight, 24]} />
            <meshStandardMaterial
              color="#cfd6df"
              metalness={0.88}
              roughness={0.26}
              normalMap={metalMaps.normalMap}
              roughnessMap={metalMaps.roughnessMap}
            />
          </mesh>
          {/* Top horizontal support arm */}
          <mesh position={[STAND_X + 0.85, PIVOT_Y + 0.08, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.055, 0.055, 1.85, 20]} />
            <meshStandardMaterial
              color="#c5cdd8"
              metalness={0.86}
              roughness={0.28}
              normalMap={metalMaps.normalMap}
            />
          </mesh>
          {/* Brass Bosshead Clamp */}
          <mesh position={[STAND_X, PIVOT_Y + 0.08, 0]} castShadow>
            <boxGeometry args={[0.3, 0.28, 0.3]} />
            <meshStandardMaterial color="#b58934" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Pivot collar at x=0 */}
          <mesh position={[0, PIVOT_Y + 0.06, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 0.22, 16]} />
            <meshStandardMaterial color="#b58934" metalness={0.88} roughness={0.24} />
          </mesh>
        </group>
      )}

      {/* === 1A. BANDUL SEDERHANA === */}
      {vibrationObject === 'bandul' && (
        <group>
          <group ref={pendulumPivotRef} position={[0, PIVOT_Y, 0]}>
            {/* Taut steel wire */}
            <mesh position={[0, -visualStringLen / 2, 0]} castShadow>
              <cylinderGeometry args={[0.014, 0.014, visualStringLen, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.3} />
            </mesh>
            {/* Polished brass pendulum bob */}
            <mesh position={[0, -visualStringLen, 0]} castShadow>
              <sphereGeometry args={[bobRadius, 36, 36]} />
              <meshStandardMaterial
                color="#e0a93b"
                metalness={0.92}
                roughness={0.18}
                normalMap={metalMaps.normalMap}
              />
            </mesh>
          </group>

          {showTools && (
            <group>
              {/* Equilibrium dashed line (O) */}
              <Line
                points={[
                  [0, PIVOT_Y, 0],
                  [0, PIVOT_Y - visualStringLen - 0.45, 0],
                ]}
                color="#0284c7"
                lineWidth={1.6}
                dashed
                dashSize={0.12}
                gapSize={0.08}
              />
              {/* Swing arc A - O - B */}
              <Line points={pendulumArcPoints} color="#0ea5e9" lineWidth={2} />

              {/* Point A (Left extreme) */}
              <mesh position={[-Math.sin(maxSwingRad) * visualStringLen, PIVOT_Y - Math.cos(maxSwingRad) * visualStringLen, 0]}>
                <sphereGeometry args={[0.075, 16, 16]} />
                <meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={1.2} />
              </mesh>
              <LabLabel
                position={[-Math.sin(maxSwingRad) * visualStringLen - 0.35, PIVOT_Y - Math.cos(maxSwingRad) * visualStringLen, 0]}
                text="A"
                color="#ea580c"
                fontSize={0.32}
              />

              {/* Point O (Equilibrium) */}
              <mesh position={[0, PIVOT_Y - visualStringLen, 0.32]}>
                <sphereGeometry args={[0.065, 16, 16]} />
                <meshStandardMaterial color="#0284c7" emissive="#0284c7" emissiveIntensity={1.1} />
              </mesh>
              <LabLabel position={[0, PIVOT_Y - visualStringLen - 0.55, 0]} text="O (Setimbang)" color="#0369a1" fontSize={0.26} />

              {/* Point B (Right extreme) */}
              <mesh position={[Math.sin(maxSwingRad) * visualStringLen, PIVOT_Y - Math.cos(maxSwingRad) * visualStringLen, 0]}>
                <sphereGeometry args={[0.075, 16, 16]} />
                <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={1.2} />
              </mesh>
              <LabLabel
                position={[Math.sin(maxSwingRad) * visualStringLen + 0.35, PIVOT_Y - Math.cos(maxSwingRad) * visualStringLen, 0]}
                text="B"
                color="#059669"
                fontSize={0.32}
              />

              {/* Live phase tracer dot */}
              <mesh ref={trailDotRef} position={[0, PIVOT_Y - visualStringLen, 0.35]}>
                <sphereGeometry args={[0.06, 12, 12]} />
                <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.5} />
              </mesh>
            </group>
          )}
        </group>
      )}

      {/* === 1B. PEGAS BERMASSA === */}
      {vibrationObject === 'pegas' && (
        <group>
          <group ref={springGroupRef} position={[0, PIVOT_Y, 0]}>
            <mesh ref={springMeshRef} geometry={initialSpringGeom} castShadow>
              <meshStandardMaterial
                color="#94a3b8"
                metalness={0.88}
                roughness={0.22}
                normalMap={metalMaps.normalMap}
              />
            </mesh>
          </group>

          {/* Hanging Cylindrical Weight */}
          <group ref={springWeightRef} position={[0, PIVOT_Y - springRestLen, 0]}>
            <mesh position={[0, -0.32, 0]} castShadow>
              <cylinderGeometry args={[0.26 + pendulumMass * 0.08, 0.26 + pendulumMass * 0.08, 0.58, 28]} />
              <meshStandardMaterial
                color="#d49b38"
                metalness={0.9}
                roughness={0.2}
                normalMap={metalMaps.normalMap}
              />
            </mesh>
            <mesh position={[0, -0.02, 0]}>
              <torusGeometry args={[0.08, 0.022, 12, 24]} />
              <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} />
            </mesh>
          </group>

          {showTools && (
            <group position={[1.15, 0, 0]}>
              <Line
                points={[
                  [0, PIVOT_Y - springRestLen + springAmpUnits - 0.32, 0],
                  [0, PIVOT_Y - springRestLen - springAmpUnits - 0.32, 0],
                ]}
                color="#0284c7"
                lineWidth={2}
              />
              <LabLabel position={[0.45, PIVOT_Y - springRestLen + springAmpUnits - 0.32, 0]} text="A (Atas)" color="#ea580c" fontSize={0.24} />
              <LabLabel position={[0.52, PIVOT_Y - springRestLen - 0.32, 0]} text="O (Setimbang)" color="#0369a1" fontSize={0.24} />
              <LabLabel position={[0.45, PIVOT_Y - springRestLen - springAmpUnits - 0.32, 0]} text="B (Bawah)" color="#059669" fontSize={0.24} />
            </group>
          )}
        </group>
      )}

      {/* === 1C. PENGGARIS DI TEPI MEJA === */}
      {vibrationObject === 'penggaris' && (
        <group>
          {/* Heavy wooden/steel lab bench block */}
          <mesh position={[-2.2, TABLE_TOP_Y + 0.9, 0]} castShadow receiveShadow>
            <boxGeometry args={[3.2, 1.8, 2.2]} />
            <meshStandardMaterial color="#7c5b3e" roughness={0.82} metalness={0.05} />
          </mesh>
          {/* Cast iron C-Clamp holding the ruler */}
          <mesh position={[-0.9, TABLE_TOP_Y + 1.92, 0]} castShadow>
            <boxGeometry args={[0.8, 0.28, 1.3]} />
            <meshStandardMaterial color="#272c35" metalness={0.6} roughness={0.45} normalMap={metalMaps.normalMap} />
          </mesh>
          <mesh position={[-0.9, TABLE_TOP_Y + 2.2, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 0.4, 16]} />
            <meshStandardMaterial color="#d49b38" metalness={0.88} roughness={0.22} />
          </mesh>

          {/* Clamped base section of steel ruler */}
          <mesh position={[-1.4, -0.35, 0]} castShadow>
            <boxGeometry args={[1.6, 0.045, 0.65]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.22} normalMap={metalMaps.normalMap} />
          </mesh>

          {/* Segmented flexible spring-steel ruler cantilever */}
          {Array.from({ length: rulerSegments }).map((_, idx) => (
            <group
              key={idx}
              ref={(el) => {
                if (el) rulerSegmentsRef.current[idx] = el;
              }}
              position={[-0.6 + ((idx + 0.5) / rulerSegments) * rulerOverhang, -0.35, 0]}
            >
              <mesh castShadow>
                <boxGeometry args={[(rulerOverhang / rulerSegments) * 1.04, 0.04, 0.62]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? '#cbd5e1' : '#94a3b8'}
                  metalness={0.9}
                  roughness={0.2}
                />
              </mesh>
            </group>
          ))}

          {showTools && (
            <group position={[-0.6 + rulerOverhang + 0.35, -0.35, 0]}>
              <Line
                points={[
                  [0, 0.18 + vibAmplitude * 0.52, 0],
                  [0, -(0.18 + vibAmplitude * 0.52), 0],
                ]}
                color="#0284c7"
                lineWidth={2}
              />
              <LabLabel position={[0.4, 0.18 + vibAmplitude * 0.52, 0]} text="A" color="#ea580c" fontSize={0.28} />
              <LabLabel position={[0.55, 0, 0]} text="O (Setimbang)" color="#0369a1" fontSize={0.22} />
              <LabLabel position={[0.4, -(0.18 + vibAmplitude * 0.52), 0]} text="B" color="#059669" fontSize={0.28} />
            </group>
          )}
        </group>
      )}
    </group>
  );
};
