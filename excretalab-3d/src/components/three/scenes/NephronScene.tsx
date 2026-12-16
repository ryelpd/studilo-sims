import React, { useMemo } from 'react';
import { useExcreta } from '../../../store/ExcretaContext';
import { NanoReliefPlane } from '../NanoReliefPlane';
import { ParticleStream } from '../ParticleStream';
import { LabLabel } from '../LabLabel';
import { computeUrineProduction } from '../../../biology/excretionEngine';

const asset = (p: string) => `${import.meta.env.BASE_URL}assets/${p}.webp`;

// 1. Red blood cells & plasma proteins: afferent arteriole -> glomerulus -> efferent arteriole
const GLOMERULUS_RBC_PATH: [number, number, number][] = [
  [-2.50, 1.58, 0.25],
  [-2.30, 1.34, 0.24],
  [-1.98, 1.44, 0.23],
  [-1.78, 1.25, 0.24],
  [-1.98, 1.06, 0.25],
  [-2.37, 1.01, 0.23],
  [-2.56, 0.72, 0.24],
];

// 2. Glucose & amino acids: Bowman's capsule -> TKP S-bend -> reabsorbed into peritubular vein
const GLUCOSE_REABS_PATH: [number, number, number][] = [
  [-1.54, 1.22, 0.23],
  [-1.22, 1.28, 0.24],
  [-1.09, 1.76, 0.25],
  [-0.83, 1.16, 0.24],
  [-0.90, 0.73, 0.24],
  [-1.15, 0.70, 0.24],
  [-1.41, 0.57, 0.24],
];

// 3. Full nephron lumen: Bowman's outlet -> TKP -> Loop of Henle -> TKD -> Collecting Duct
const FULL_NEPHRON_TUBULE_PATH: [number, number, number][] = [
  // Bowman's capsule outlet -> TKP (Tubulus Kontortus Proksimal)
  [-1.54, 1.22, 0.23],
  [-1.22, 1.28, 0.24],
  [-1.09, 1.78, 0.26],
  [-0.83, 1.15, 0.25],
  [-0.58, 1.94, 0.26],
  [-0.45, 1.42, 0.25],
  [-0.32, 1.10, 0.25],
  // Descending limb of Loop of Henle
  [-0.13, 0.80, 0.24],
  [-0.13, 0.10, 0.24],
  [-0.14, -0.65, 0.25],
  [-0.13, -1.45, 0.25],
  [-0.10, -1.86, 0.25],
  // Hairpin U-turn
  [0.13, -2.02, 0.24],
  // Ascending limb of Loop of Henle
  [0.38, -1.78, 0.24],
  [0.40, -1.00, 0.25],
  [0.39, -0.20, 0.24],
  [0.40, 0.65, 0.23],
  [0.42, 1.32, 0.25],
  // TKD (Tubulus Kontortus Distal)
  [0.54, 1.54, 0.26],
  [0.77, 1.18, 0.29],
  [0.92, 1.72, 0.27],
  [1.18, 1.82, 0.26],
  [1.52, 1.48, 0.27],
  // Junction -> Collecting Duct (Tubulus Kolektivus) straight down
  [1.96, 1.30, 0.25],
  [2.01, 0.70, 0.27],
  [1.98, 0.00, 0.28],
  [2.01, -0.72, 0.27],
  [1.97, -1.44, 0.29],
  [1.99, -2.02, 0.29],
];

const FULL_NEPHRON_SALT_PATH: [number, number, number][] = FULL_NEPHRON_TUBULE_PATH.map(
  ([x, y, z]) => [x, y, z + 0.015],
);

// 5. Augmentasi: urea & waste secreted from peritubular capillary -> TKD -> Collecting Duct
const AUGMENTATION_UREA_PATH: [number, number, number][] = [
  [0.84, 0.77, 0.26],
  [1.01, 1.06, 0.26],
  [1.15, 1.34, 0.27],
  [1.24, 1.72, 0.27],
  [1.54, 1.48, 0.28],
  [1.96, 1.30, 0.26],
  [2.01, 0.70, 0.28],
  [1.98, 0.00, 0.29],
  [2.01, -0.72, 0.28],
  [1.97, -1.44, 0.30],
  [1.99, -2.02, 0.30],
];

export const NephronScene: React.FC = () => {
  const {
    nephronStage,
    xrayMode,
    isPlaying,
    simSpeed,
    waterIntakeL,
    adhLevel,
    nephronTempC,
    saltCaffeine,
    stressAdrenaline,
  } = useExcreta();

  const urine = useMemo(
    () =>
      computeUrineProduction({
        waterIntakeL,
        adhLevel01: adhLevel,
        ambientTempC: nephronTempC,
        saltCaffeine01: saltCaffeine,
        stressAdrenaline01: stressAdrenaline,
      }),
    [waterIntakeL, adhLevel, nephronTempC, saltCaffeine, stressAdrenaline],
  );

  const showFiltrasi = nephronStage === 'all' || nephronStage === 'filtrasi';
  const showReabs = nephronStage === 'all' || nephronStage === 'reabsorpsi';
  const showAug = nephronStage === 'all' || nephronStage === 'augmentasi';

  const tubeFillH = 0.35 + ((urine.volumeMlPerDay - 380) / 2720) * 1.95;

  return (
    <group position={[0, 0.05, 0]}>
      {/* Main 3D PBR Displaced Nephron Anatomy + Anatomically Aligned Streams & Callouts */}
      <group position={[-0.75, 0, 0]}>
        <NanoReliefPlane
          albedoUrl={asset('nephron/master')}
          normalUrl={asset('nephron/normal')}
          depthUrl={asset('nephron/depth')}
          width={6.4}
          height={4.8}
          position={[0, 0, 0]}
          reliefDepth={0.34}
          xrayMode={xrayMode}
        />

        {/* 1. Red Blood Cells & Protein staying in Glomerulus -> Efferent Capillary */}
        <ParticleStream
          points={GLOMERULUS_RBC_PATH}
          color="#ef4444"
          count={7}
          radius={0.058}
          speed={0.4}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          jitter={0.01}
          fadeEnds
          visible={showFiltrasi}
        />

        {/* 2. Glucose & Amino Acids filtered at Bowman's capsule -> REABSORBED at TKP */}
        <ParticleStream
          points={GLUCOSE_REABS_PATH}
          color="#10b981"
          count={7}
          radius={0.05}
          speed={0.34}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          jitter={0.01}
          fadeEnds
          showPathGuide
          visible={showFiltrasi || showReabs}
        />

        {/* 3. Water (H2O) flowing along TKP -> Loop of Henle -> TKD -> Collecting Duct */}
        <ParticleStream
          points={FULL_NEPHRON_TUBULE_PATH}
          color="#38bdf8"
          count={Math.max(6, Math.round(18 - adhLevel * 9))}
          radius={0.048}
          speed={0.14}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          jitter={0.009}
          fadeEnds
          showPathGuide
        />

        {/* 4. Mineral Salts (Na+) following full nephron tubule lumen */}
        <ParticleStream
          points={FULL_NEPHRON_SALT_PATH}
          color="#eab308"
          count={8}
          radius={0.044}
          speed={0.13}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          phaseOffset={0.42}
          jitter={0.01}
          fadeEnds
        />

        {/* 5. Urea & Extra Waste Secreted during Augmentasi (TKD -> Collecting Duct) */}
        <ParticleStream
          points={AUGMENTATION_UREA_PATH}
          color="#8b5cf6"
          count={8}
          radius={0.05}
          speed={0.24}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          jitter={0.009}
          fadeEnds
          showPathGuide
          visible={showAug}
        />

        {/* Stage Callout Markers */}
        <LabLabel position={[-1.85, 2.22, 0.30]} text="1. Filtrasi (Glomerulus)" color="#dc2626" fontSize={0.2} />
        <LabLabel position={[0.12, -2.35, 0.30]} text="2. Reabsorpsi (TKP & Henle)" color="#059669" fontSize={0.2} />
        <LabLabel position={[1.38, 2.22, 0.30]} text="3. Augmentasi (TKD & Kolektivus)" color="#7c3aed" fontSize={0.2} />
      </group>

      {/* Live Output Urine Measuring Cylinder on Right */}
      <group position={[2.08, -1.65, 0]}>
        <mesh position={[0, 1.35, 0]}>
          <cylinderGeometry args={[0.45, 0.45, 2.7, 32, 1, true]} />
          <meshPhysicalMaterial
            color="#94a3b8"
            transparent
            opacity={0.28}
            roughness={0.1}
            metalness={0.1}
            side={2}
          />
        </mesh>
        <mesh position={[0, 2.7, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.45, 0.02, 12, 36]} />
          <meshStandardMaterial color="#64748b" metalness={0.45} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.58, 0.62, 0.08, 32]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.45} />
        </mesh>
        <mesh position={[0, tubeFillH / 2 + 0.08, 0]}>
          <cylinderGeometry args={[0.41, 0.41, tubeFillH, 28]} />
          <meshStandardMaterial color={urine.urineColorHex} roughness={0.22} metalness={0.05} />
        </mesh>
        <LabLabel position={[0, 3.0, 0]} text={`${urine.volumeMlPerDay} mL/hari`} color="#b45309" fontSize={0.19} />
      </group>
    </group>
  );
};
