import React, { useMemo } from 'react';
import { useExcreta } from '../../../store/ExcretaContext';
import { NanoReliefPlane } from '../NanoReliefPlane';
import { ParticleStream } from '../ParticleStream';
import { LabLabel } from '../LabLabel';
import { computeLifestyleImpact, PATHOLOGY_PRESETS } from '../../../biology/excretionEngine';

const asset = (p: string) => `${import.meta.env.BASE_URL}assets/${p}.webp`;

// Renal artery carrying blood/protein from left hilum up to inflamed cortical glomeruli
const KIDNEY_RENAL_ARTERY_PATH: [number, number, number][] = [
  [-1.29, 0.37, 0.33],
  [-0.69, 0.23, 0.32],
  [-0.18, 0.69, 0.26],
  [0.12, 1.16, 0.22],
];

// Upper inflamed renal pyramid -> upper calyx -> renal pelvis -> ureter straight down
const KIDNEY_UPPER_CALYX_URETER_PATH: [number, number, number][] = [
  [0.14, 1.18, 0.22],
  [0.09, 0.64, 0.25],
  [-0.05, 0.0, 0.26],
  [-0.51, -0.28, 0.23],
  [-0.7, -0.46, 0.22],
  [-0.82, -0.78, 0.24],
  [-0.89, -1.25, 0.21],
  [-0.92, -1.82, 0.19],
];

// Mid inflamed renal pyramid -> mid calyx -> renal pelvis -> ureter straight down
const KIDNEY_MID_CALYX_URETER_PATH: [number, number, number][] = [
  [0.65, 0.09, 0.23],
  [0.32, 0.09, 0.22],
  [-0.05, 0.0, 0.26],
  [-0.51, -0.28, 0.23],
  [-0.7, -0.46, 0.22],
  [-0.82, -0.78, 0.24],
  [-0.89, -1.25, 0.21],
  [-0.92, -1.82, 0.19],
];

// Blue renal vein: urea & waste backing up into bloodstream (uremia in Nefritis & Gagal Ginjal)
const KIDNEY_RENAL_VEIN_UREMIA_PATH: [number, number, number][] = [
  [0.18, -0.24, 0.28],
  [-0.18, -0.45, 0.28],
  [-0.55, -0.1, 0.3],
  [-0.92, -0.04, 0.31],
  [-1.29, -0.02, 0.3],
];

// Batu Ginjal: urine from upper cream calyx pooling and stalling right at renal pelvis stones
const KIDNEY_STONE_UPPER_BLOCKED_PATH: [number, number, number][] = [
  [0.06, 0.44, 0.22],
  [0.05, 0.24, 0.22],
  [-0.04, 0.0, 0.24],
  [-0.28, -0.12, 0.24],
  [-0.46, -0.23, 0.24],
];

// Batu Ginjal: urine from mid/lower cream calyx backing up before the stone obstruction
const KIDNEY_STONE_MID_BLOCKED_PATH: [number, number, number][] = [
  [0.25, 0.06, 0.22],
  [-0.02, -0.02, 0.24],
  [-0.28, -0.14, 0.24],
  [-0.46, -0.23, 0.24],
];

// Batu Ginjal: sparse hematuria / obstructed urine trickling strictly BELOW the lowest stone in ureter
const KIDNEY_URETER_TRICKLE_PATH: [number, number, number][] = [
  [-0.88, -0.88, 0.24],
  [-0.9, -1.18, 0.22],
  [-0.91, -1.48, 0.21],
  [-0.92, -1.8, 0.19],
];

// Hepatitis / Sirosis: sluggish bilirubin backing up toward gallbladder & bile duct
const LIVER_BILE_BACKUP_PATH: [number, number, number][] = [
  [0.45, 0.55, 0.3],
  [0.05, 0.15, 0.3],
  [-0.45, -0.35, 0.3],
  [-0.81, -0.77, 0.3],
];

// Biang Keringat (Miliaria): sweat droplets rising from coiled sweat gland & trapped beneath clogged pore
const SKIN_BLOCKED_SWEAT_PATH: [number, number, number][] = [
  [-0.82, -0.73, 0.29],
  [-0.75, -0.55, 0.29],
  [-0.86, -0.43, 0.29],
  [-0.77, -0.19, 0.28],
  [-0.76, 0.02, 0.28],
  [-0.8, 0.23, 0.28],
  [-0.81, 0.44, 0.29],
];

// Emfisema / Asma: sluggish CO2 trapped/slowed in narrowed bronchus -> carina -> trachea
const LUNGS_EMPHYSEMA_CO2_PATH: [number, number, number][] = [
  [-0.92, -0.95, 0.24],
  [-0.78, -0.48, 0.25],
  [-0.56, -0.02, 0.27],
  [-0.35, 0.28, 0.28],
  [-0.05, 0.44, 0.28],
  [-0.04, 0.85, 0.28],
  [-0.04, 1.35, 0.26],
  [-0.02, 1.75, 0.21],
];

export const ClinicScene: React.FC = () => {
  const {
    clinicSub,
    activePathology,
    xrayMode,
    isPlaying,
    simSpeed,
    habits,
    lifestyleMonths,
  } = useExcreta();

  const pSpec = PATHOLOGY_PRESETS[activePathology];
  const lifestyle = useMemo(() => computeLifestyleImpact(habits, lifestyleMonths), [habits, lifestyleMonths]);

  if (clinicSub === 'gaya_hidup') {
    return (
      <group position={[0, 0.1, 0]}>
        {/* 2x2 3D PBR Organ Gallery morphing live from Healthy -> Pathology based on 6 Lifestyle Levers */}
        <group position={[-2.25, 1.25, 0]}>
          <NanoReliefPlane
            albedoUrl={asset('kidney/master')}
            normalUrl={asset('kidney/normal')}
            depthUrl={asset('kidney/depth')}
            pathologyUrl={asset('kidney/pathology_stone')}
            pathologyBlend={lifestyle.kidneyDamage01}
            width={2.5}
            height={2.5}
            reliefDepth={0.28}
            xrayMode={xrayMode}
          />
          <LabLabel
            position={[0, -1.45, 0.2]}
            text={`Ginjal (${Math.round((1 - lifestyle.kidneyDamage01) * 100)}% Sehat)`}
            color={lifestyle.kidneyDamage01 > 0.45 ? '#dc2626' : '#059669'}
            fontSize={0.2}
          />
        </group>

        <group position={[2.25, 1.25, 0]}>
          <NanoReliefPlane
            albedoUrl={asset('liver/master')}
            normalUrl={asset('liver/normal')}
            depthUrl={asset('liver/depth')}
            pathologyUrl={asset('liver/pathology_cirrhosis')}
            pathologyBlend={lifestyle.liverDamage01}
            width={2.5}
            height={2.5}
            reliefDepth={0.28}
            xrayMode={xrayMode}
          />
          <LabLabel
            position={[0, -1.45, 0.2]}
            text={`Hati (${Math.round((1 - lifestyle.liverDamage01) * 100)}% Sehat)`}
            color={lifestyle.liverDamage01 > 0.45 ? '#dc2626' : '#059669'}
            fontSize={0.2}
          />
        </group>

        <group position={[-2.25, -1.35, 0]}>
          <NanoReliefPlane
            albedoUrl={asset('skin/master')}
            normalUrl={asset('skin/normal')}
            depthUrl={asset('skin/depth')}
            pathologyUrl={asset('skin/pathology_miliaria')}
            pathologyBlend={lifestyle.skinDamage01}
            width={2.5}
            height={2.5}
            reliefDepth={0.28}
            xrayMode={xrayMode}
          />
          <LabLabel
            position={[0, -1.45, 0.2]}
            text={`Kulit (${Math.round((1 - lifestyle.skinDamage01) * 100)}% Sehat)`}
            color={lifestyle.skinDamage01 > 0.45 ? '#dc2626' : '#059669'}
            fontSize={0.2}
          />
        </group>

        <group position={[2.25, -1.35, 0]}>
          <NanoReliefPlane
            albedoUrl={asset('lungs/master')}
            normalUrl={asset('lungs/normal')}
            depthUrl={asset('lungs/depth')}
            pathologyUrl={asset('lungs/pathology_emphysema')}
            pathologyBlend={lifestyle.lungDamage01}
            width={2.5}
            height={2.5}
            reliefDepth={0.28}
            xrayMode={xrayMode}
          />
          <LabLabel
            position={[0, -1.45, 0.2]}
            text={`Paru-paru (${Math.round((1 - lifestyle.lungDamage01) * 100)}% Sehat)`}
            color={lifestyle.lungDamage01 > 0.45 ? '#dc2626' : '#059669'}
            fontSize={0.2}
          />
        </group>

      </group>
    );
  }

  // Sub-Modul 4A & 4B: Diseased Organ Relief + Virtual Lab Sample Tube
  const organAssets = (() => {
    if (pSpec.organ === 'hati') {
      return {
        albedo: asset('liver/master'),
        normal: asset('liver/normal'),
        depth: asset('liver/depth'),
        path: asset('liver/pathology_cirrhosis'),
      };
    }
    if (pSpec.organ === 'kulit') {
      return {
        albedo: asset('skin/master'),
        normal: asset('skin/normal'),
        depth: asset('skin/depth'),
        path: asset('skin/pathology_miliaria'),
      };
    }
    if (pSpec.organ === 'paru_paru') {
      return {
        albedo: asset('lungs/master'),
        normal: asset('lungs/normal'),
        depth: asset('lungs/depth'),
        path: asset('lungs/pathology_emphysema'),
      };
    }
    return {
      albedo: asset('kidney/master'),
      normal: asset('kidney/normal'),
      depth: asset('kidney/depth'),
      path: pSpec.assetKey === 'kidney_stone' ? asset('kidney/pathology_stone') : asset('kidney/pathology_nefritis'),
    };
  })();

  const isHealthy = activePathology === 'sehat';

  return (
    <group position={[0, 0.1, 0]}>
      {/* Organ Relief + Anatomically Locked Pathology Streams */}
      <group position={[-0.75, 0, 0]}>
        <NanoReliefPlane
          albedoUrl={organAssets.albedo}
          normalUrl={organAssets.normal}
          depthUrl={organAssets.depth}
          pathologyUrl={organAssets.path}
          pathologyBlend={isHealthy ? 0 : 1}
          width={4.6}
          height={4.6}
          position={[0, 0, 0]}
          reliefDepth={0.38}
          xrayMode={xrayMode}
        />

        {/* Kondisi Sehat Normal: balanced arterial blood & clean urine/water flow */}
        {activePathology === 'sehat' && (
          <>
            <ParticleStream
              points={KIDNEY_RENAL_ARTERY_PATH}
              color="#dc2626"
              count={5}
              radius={0.042}
              speed={0.4}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.008}
              fadeEnds
            />
            <ParticleStream
              points={KIDNEY_UPPER_CALYX_URETER_PATH}
              color="#eab308"
              count={7}
              radius={0.048}
              speed={0.38}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.01}
              fadeEnds
              showPathGuide
            />
            <ParticleStream
              points={KIDNEY_MID_CALYX_URETER_PATH}
              color="#38bdf8"
              count={6}
              radius={0.044}
              speed={0.36}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              phaseOffset={0.45}
              jitter={0.01}
              fadeEnds
            />
          </>
        )}

        {/* Batu Ginjal: arterial inflow + urine pooling cleanly inside calyces up to stone + hematuria below stone */}
        {activePathology === 'batu_ginjal' && (
          <>
            <ParticleStream
              points={KIDNEY_RENAL_ARTERY_PATH}
              color="#dc2626"
              count={5}
              radius={0.042}
              speed={0.36}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.006}
              fadeEnds
            />
            <ParticleStream
              points={KIDNEY_STONE_UPPER_BLOCKED_PATH}
              color="#eab308"
              count={5}
              radius={0.046}
              speed={0.22}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.008}
              fadeEnds
              showPathGuide
            />
            <ParticleStream
              points={KIDNEY_STONE_MID_BLOCKED_PATH}
              color="#eab308"
              count={5}
              radius={0.044}
              speed={0.22}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              phaseOffset={0.45}
              jitter={0.008}
              fadeEnds
              showPathGuide
            />
            <ParticleStream
              points={KIDNEY_URETER_TRICKLE_PATH}
              color="#ef4444"
              count={4}
              radius={0.044}
              speed={0.18}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.006}
              fadeEnds
              showPathGuide
            />
          </>
        )}

        {/* Nefritis (Infeksi Nefron): arterial blood -> uremia backup in renal vein + cloudy urine & mild protein leak */}
        {activePathology === 'nefritis' && (
          <>
            <ParticleStream
              points={KIDNEY_RENAL_ARTERY_PATH}
              color="#dc2626"
              count={5}
              radius={0.044}
              speed={0.34}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.008}
              fadeEnds
              showPathGuide
            />
            <ParticleStream
              points={KIDNEY_RENAL_VEIN_UREMIA_PATH}
              color="#8b5cf6"
              count={7}
              radius={0.052}
              speed={0.3}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.01}
              fadeEnds
              showPathGuide
            />
            <ParticleStream
              points={KIDNEY_UPPER_CALYX_URETER_PATH}
              color="#ca8a04"
              count={7}
              radius={0.05}
              speed={0.24}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.01}
              fadeEnds
              showPathGuide
            />
            <ParticleStream
              points={KIDNEY_MID_CALYX_URETER_PATH}
              color="#ef4444"
              count={4}
              radius={0.044}
              speed={0.22}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              phaseOffset={0.5}
              jitter={0.01}
              fadeEnds
            />
          </>
        )}

        {/* Gagal Ginjal (Uremia): heavy toxin buildup in renal vein + severe oliguria */}
        {activePathology === 'gagal_ginjal' && (
          <>
            <ParticleStream
              points={KIDNEY_RENAL_VEIN_UREMIA_PATH}
              color="#7c3aed"
              count={10}
              radius={0.056}
              speed={0.34}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.012}
              fadeEnds
              showPathGuide
            />
            <ParticleStream
              points={KIDNEY_URETER_TRICKLE_PATH}
              color="#92400e"
              count={3}
              radius={0.046}
              speed={0.12}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.008}
              fadeEnds
              showPathGuide
            />
          </>
        )}

        {/* Hepatitis / Sirosis: sluggish bilirubin backing up toward gallbladder & bile duct */}
        {activePathology === 'hepatitis_sirosis' && (
          <ParticleStream
            points={LIVER_BILE_BACKUP_PATH}
            color="#ca8a04"
            count={7}
            radius={0.052}
            speed={0.22}
            isPlaying={isPlaying}
            simSpeed={simSpeed}
            jitter={0.014}
            fadeEnds
            showPathGuide
          />
        )}

        {/* Biang Keringat (Miliaria): trapped sweat droplets beneath clogged dermal pore */}
        {activePathology === 'biang_keringat' && (
          <ParticleStream
            points={SKIN_BLOCKED_SWEAT_PATH}
            color="#38bdf8"
            count={6}
            radius={0.05}
            speed={0.18}
            isPlaying={isPlaying}
            simSpeed={simSpeed}
            jitter={0.015}
            fadeEnds
            showPathGuide
          />
        )}

        {/* Emfisema / Asma: sluggish CO2 exiting narrowed bronchus & trachea */}
        {activePathology === 'emfisema_asma' && (
          <ParticleStream
            points={LUNGS_EMPHYSEMA_CO2_PATH}
            color="#8b5cf6"
            count={7}
            radius={0.048}
            speed={0.14}
            isPlaying={isPlaying}
            simSpeed={simSpeed}
            jitter={0.012}
            fadeEnds
            showPathGuide
          />
        )}

        {/* Albuminuria: protein enters via renal artery -> leaks through inflamed pyramids/calyces -> renal pelvis -> ureter */}
        {activePathology === 'albuminuria' && (
          <>
            <ParticleStream
              points={KIDNEY_RENAL_ARTERY_PATH}
              color="#dc2626"
              count={5}
              radius={0.044}
              speed={0.38}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.008}
              fadeEnds
              showPathGuide
            />
            <ParticleStream
              points={KIDNEY_UPPER_CALYX_URETER_PATH}
              color="#ef4444"
              count={8}
              radius={0.054}
              speed={0.34}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.01}
              fadeEnds
              showPathGuide
            />
            <ParticleStream
              points={KIDNEY_MID_CALYX_URETER_PATH}
              color="#ef4444"
              count={6}
              radius={0.05}
              speed={0.32}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              phaseOffset={0.45}
              jitter={0.01}
              fadeEnds
              showPathGuide
            />
          </>
        )}

        {/* Diabetes Melitus: un-reabsorbed glucose draining down calyces -> renal pelvis -> ureter */}
        {activePathology === 'diabetes_melitus' && (
          <>
            <ParticleStream
              points={KIDNEY_UPPER_CALYX_URETER_PATH}
              color="#10b981"
              count={8}
              radius={0.052}
              speed={0.36}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              jitter={0.01}
              fadeEnds
              showPathGuide
            />
            <ParticleStream
              points={KIDNEY_MID_CALYX_URETER_PATH}
              color="#10b981"
              count={6}
              radius={0.048}
              speed={0.34}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              phaseOffset={0.45}
              jitter={0.01}
              fadeEnds
              showPathGuide
            />
          </>
        )}
      </group>

      {/* Virtual Lab Urine Sample Tube on Right */}
      <group position={[1.92, -1.35, 0]}>
        <mesh position={[0, 1.1, 0]}>
          <cylinderGeometry args={[0.45, 0.45, 2.2, 32, 1, true]} />
          <meshPhysicalMaterial
            color="#94a3b8"
            transparent
            opacity={0.28}
            roughness={0.1}
            metalness={0.1}
            side={2}
          />
        </mesh>
        <mesh position={[0, 2.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.45, 0.02, 12, 36]} />
          <meshStandardMaterial color="#64748b" metalness={0.45} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.58, 0.62, 0.08, 28]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <cylinderGeometry args={[0.41, 0.41, 1.35, 28]} />
          <meshStandardMaterial
            color={pSpec.urineColorHex}
            transparent={pSpec.urineTurbidity < 0.4}
            opacity={0.72 + pSpec.urineTurbidity * 0.28}
            roughness={0.18 + pSpec.urineTurbidity * 0.45}
          />
        </mesh>
        <LabLabel position={[0, 2.52, 0]} text="Sampel Uji Lab Urine" color="#0369a1" fontSize={0.19} />
      </group>
    </group>
  );
};
