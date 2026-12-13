import React, { useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import { useExcreta } from '../../../store/ExcretaContext';
import { NanoReliefPlane } from '../NanoReliefPlane';
import { ParticleStream } from '../ParticleStream';
import { LabLabel } from '../LabLabel';
import { computeAlveolarGasExchange, computeSweatThermoregulation } from '../../../biology/excretionEngine';

const asset = (p: string) => `/assets/${p}.webp`;

export const PathwaysScene: React.FC = () => {
  const {
    pathwaySub,
    xrayMode,
    isPlaying,
    simSpeed,
    ambientTempC,
    activityLevel,
    sphincterOpen,
    breathAnalogy,
  } = useExcreta();

  const sweat = useMemo(
    () => computeSweatThermoregulation(ambientTempC, activityLevel),
    [ambientTempC, activityLevel],
  );
  const alveolar = useMemo(() => computeAlveolarGasExchange(activityLevel), [activityLevel]);

  if (pathwaySub === 'urine') {
    return (
      <group position={[0, 2.42, 0]} scale={1.65}>
        <NanoReliefPlane
          albedoUrl={asset('torso/layer_urinary')}
          normalUrl={asset('torso/normal')}
          depthUrl={asset('torso/depth')}
          width={4.1}
          height={5.4}
          reliefDepth={0.34}
          xrayMode={xrayMode}
        />

        {/* Dirty blood entering left & right kidneys strictly along renal artery hilum stubs */}
        <ParticleStream
          points={[
            [-0.17, -0.4, 0.22],
            [-0.25, -0.41, 0.22],
            [-0.33, -0.39, 0.22],
            [-0.41, -0.39, 0.22],
          ]}
          color="#ef4444"
          count={4}
          radius={0.026}
          speed={0.48}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          jitter={0.003}
          fadeEnds
          showPathGuide
        />
        <ParticleStream
          points={[
            [0.16, -0.34, 0.22],
            [0.24, -0.36, 0.22],
            [0.33, -0.38, 0.22],
            [0.41, -0.39, 0.22],
          ]}
          color="#ef4444"
          count={4}
          radius={0.026}
          speed={0.48}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          phaseOffset={0.5}
          jitter={0.003}
          fadeEnds
          showPathGuide
        />

        {/* Peristaltic urine droplets descending down both ureters to bladder */}
        <ParticleStream
          points={[
            [-0.32, -0.58, 0.21],
            [-0.27, -0.76, 0.2],
            [-0.28, -1.02, 0.2],
            [-0.28, -1.28, 0.21],
            [-0.31, -1.52, 0.2],
            [-0.25, -1.69, 0.24],
            [-0.08, -1.84, 0.29],
          ]}
          color="#eab308"
          count={7}
          radius={0.032}
          speed={0.34}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          jitter={0.005}
          fadeEnds
          showPathGuide
        />
        <ParticleStream
          points={[
            [0.33, -0.56, 0.21],
            [0.27, -0.76, 0.2],
            [0.28, -1.02, 0.2],
            [0.28, -1.28, 0.21],
            [0.31, -1.52, 0.2],
            [0.25, -1.69, 0.24],
            [0.08, -1.84, 0.29],
          ]}
          color="#eab308"
          count={7}
          radius={0.032}
          speed={0.34}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          phaseOffset={0.5}
          jitter={0.005}
          fadeEnds
          showPathGuide
        />

        {/* Urethra discharge stream when sphincter valve is open */}
        <ParticleStream
          points={[
            [0.0, -2.02, 0.29],
            [0.0, -2.22, 0.24],
            [0.0, -2.4, 0.2],
            [0.0, -2.68, 0.2],
          ]}
          color="#facc15"
          count={7}
          radius={0.034}
          speed={0.65}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          jitter={0.005}
          fadeEnds
          showPathGuide
          visible={sphincterOpen}
        />

        {/* Sphincter valve indicator ring at bladder neck */}
        <mesh position={[0, -2.14, 0.26]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.075, 0.018, 12, 24]} />
          <meshStandardMaterial
            color={sphincterOpen ? '#10b981' : '#ef4444'}
            emissive={sphincterOpen ? '#059669' : '#dc2626'}
            emissiveIntensity={0.65}
            roughness={0.25}
          />
        </mesh>

        {/* Anatomical Callout Labels */}
        <LabLabel position={[0.88, -0.38, 0.24]} text="Ginjal" color="#dc2626" fontSize={0.12} />
        <LabLabel position={[0.66, -1.16, 0.24]} text="Ureter" color="#b45309" fontSize={0.12} />
        <LabLabel position={[0.74, -1.86, 0.28]} text="Kandung Kemih" color="#0369a1" fontSize={0.12} />
        <LabLabel
          position={[0.58, -2.32, 0.24]}
          text={sphincterOpen ? 'Uretra (Terbuka)' : 'Sfingter (Tertutup)'}
          color={sphincterOpen ? '#059669' : '#64748b'}
          fontSize={0.12}
        />
      </group>
    );
  }

  if (pathwaySub === 'keringat') {
    const sweatSpeed = 0.18 + sweat.vasodilation01 * 0.52;
    const capillaryColor =
      sweat.vasodilation01 > 0.6 ? '#dc2626' : sweat.vasodilation01 < 0.3 ? '#f87171' : '#ef4444';
    const capillaryLabel =
      sweat.vasodilation01 > 0.65
        ? 'Kapiler: Vasodilatasi'
        : sweat.vasodilation01 < 0.3
          ? 'Kapiler: Vasokonstriksi'
          : 'Kapiler Dermis';
    const sweatExitLabel =
      ambientTempC >= 30 || activityLevel === 2 ? 'Penguapan Keringat (Pendinginan)' : 'Ekskresi Keringat';

    return (
      <group position={[0, 0.1, 0]}>
        <NanoReliefPlane
          albedoUrl={asset('skin/master')}
          normalUrl={asset('skin/normal')}
          depthUrl={asset('skin/depth')}
          width={4.8}
          height={4.8}
          reliefDepth={0.38}
          xrayMode={xrayMode}
        />

        {/* Dermal Capillary Vasodilation / Vasoconstriction Blood Stream */}
        <ParticleStream
          points={[
            [-1.34, 0.28, 0.23],
            [-1.06, 0.1, 0.26],
            [-0.77, 0.02, 0.29],
            [-0.48, -0.14, 0.31],
            [-0.19, -0.22, 0.33],
            [0.1, -0.27, 0.34],
            [0.34, -0.13, 0.31],
          ]}
          color={capillaryColor}
          count={Math.max(5, Math.round(5 + sweat.vasodilation01 * 7))}
          radius={0.026 + sweat.vasodilation01 * 0.032}
          speed={0.22 + sweat.vasodilation01 * 0.45}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          jitter={0.006}
          fadeEnds
          showPathGuide
        />

        {/* Sweat (water + salt + trace urea): Coiled sweat gland -> sweat duct -> pore -> surface evaporation */}
        <ParticleStream
          points={[
            [-0.86, -0.76, 0.29],
            [-0.78, -0.58, 0.29],
            [-0.9, -0.45, 0.29],
            [-0.8, -0.2, 0.28],
            [-0.79, 0.02, 0.28],
            [-0.83, 0.24, 0.28],
            [-0.85, 0.48, 0.29],
            [-0.85, 0.72, 0.3],
            [-0.85, 1.02, 0.3],
            [-0.82, 1.38, 0.3],
          ]}
          color="#38bdf8"
          count={Math.max(5, Math.round(5 + sweat.vasodilation01 * 9))}
          radius={0.034 + sweat.vasodilation01 * 0.016}
          speed={sweatSpeed}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          jitter={0.008}
          fadeEnds
          showPathGuide
        />

        {/* Glossy Surface Sweat Bead swelling at the Sweat Pore */}
        <mesh position={[-0.85, 0.73, 0.31]}>
          <sphereGeometry args={[0.028 + sweat.vasodilation01 * 0.062, 18, 18]} />
          <meshPhysicalMaterial
            color="#7dd3fc"
            emissive="#0284c7"
            emissiveIntensity={0.25}
            transparent
            opacity={0.78}
            roughness={0.08}
            clearcoat={1}
          />
        </mesh>

        {/* Clean Anatomical Callout Labels */}
        <LabLabel position={[-2.12, 0.85, 0.55]} text="Pori Keringat" color="#0284c7" fontSize={0.17} />
        <LabLabel position={[-1.42, -1.68, 0.55]} text="Kelenjar Keringat" color="#0369a1" fontSize={0.17} />
        <LabLabel position={[0.98, -1.62, 0.55]} text={capillaryLabel} color="#dc2626" fontSize={0.17} />
        <LabLabel position={[-0.75, 1.88, 0.52]} text={sweatExitLabel} color="#0284c7" fontSize={0.17} />
      </group>
    );
  }

  // 2C. Alveoli CO2 & H2O Gas Diffusion + Optional Analogy Props
  const hasAnalogy = breathAnalogy !== 'none';
  const lungScale = hasAnalogy ? 0.92 : 1.0;
  const lungOffsetX = hasAnalogy ? -1.25 : 0;
  const tracheaExitX = lungOffsetX - 0.02 * lungScale;
  const tracheaExitY = 1.75 * lungScale;

  return (
    <group position={[0, 0.1, 0]}>
      <group position={[lungOffsetX, 0, 0]} scale={lungScale}>
        <NanoReliefPlane
          albedoUrl={asset('lungs/master')}
          normalUrl={asset('lungs/normal')}
          depthUrl={asset('lungs/depth')}
          width={4.6}
          height={4.6}
          reliefDepth={0.38}
          xrayMode={xrayMode}
          position={[0, 0, 0]}
        />

        {/* CO2 Primary Stream: left cutaway alveoli -> left bronchus -> carina -> trachea */}
        <ParticleStream
          points={[
            [-0.92, -0.95, 0.24],
            [-0.78, -0.48, 0.25],
            [-0.56, -0.02, 0.27],
            [-0.35, 0.28, 0.28],
            [-0.05, 0.44, 0.28],
            [-0.04, 0.85, 0.28],
            [-0.04, 1.35, 0.26],
            [-0.02, 1.75, 0.21],
            [-0.02, 2.15, 0.20],
          ]}
          color="#8b5cf6"
          count={Math.round(7 + alveolar.limewaterTurbidity01 * 7)}
          radius={0.052}
          speed={0.26 + alveolar.limewaterTurbidity01 * 0.38}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          jitter={0.011}
          fadeEnds
          showPathGuide
        />

        {/* H2O Primary Stream: right lung bronchiole -> right bronchus -> carina -> trachea */}
        <ParticleStream
          points={[
            [0.92, -0.30, 0.30],
            [0.64, 0.12, 0.32],
            [0.25, 0.28, 0.29],
            [-0.05, 0.44, 0.28],
            [-0.04, 0.85, 0.28],
            [-0.04, 1.35, 0.26],
            [-0.02, 1.75, 0.21],
            [-0.02, 2.15, 0.20],
          ]}
          color="#38bdf8"
          count={Math.round(6 + alveolar.mirrorFog01 * 6)}
          radius={0.048}
          speed={0.26 + alveolar.mirrorFog01 * 0.38}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          phaseOffset={0.33}
          jitter={0.011}
          fadeEnds
          showPathGuide
        />

        {/* H2O Secondary Cutaway Stream: upper-left alveoli -> left bronchus -> carina -> trachea */}
        <ParticleStream
          points={[
            [-1.10, -0.58, 0.24],
            [-0.76, -0.26, 0.26],
            [-0.56, -0.02, 0.27],
            [-0.35, 0.28, 0.28],
            [-0.05, 0.44, 0.28],
            [-0.04, 0.85, 0.28],
            [-0.04, 1.35, 0.26],
            [-0.02, 1.75, 0.21],
          ]}
          color="#38bdf8"
          count={Math.round(4 + alveolar.mirrorFog01 * 5)}
          radius={0.044}
          speed={0.24 + alveolar.mirrorFog01 * 0.35}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          phaseOffset={0.55}
          jitter={0.01}
          fadeEnds
        />

        {/* Alveolar Capillary Blood Stream (RBC) around magnified alveoli */}
        <ParticleStream
          points={[
            [-1.16, -0.45, 0.25],
            [-1.02, -0.74, 0.25],
            [-0.82, -1.04, 0.25],
            [-0.56, -0.84, 0.25],
            [-0.64, -0.52, 0.25],
          ]}
          color="#ef4444"
          count={6}
          radius={0.036}
          speed={0.22 + alveolar.limewaterTurbidity01 * 0.25}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          jitter={0.008}
          fadeEnds
        />
      </group>

      {/* Optional Breath Analogy Props */}
      {breathAnalogy === 'cermin' && (
        <>
          <ParticleStream
            points={[
              [tracheaExitX, tracheaExitY, 0.21],
              [-0.35, 1.85, 0.26],
              [0.65, 1.25, 0.28],
              [1.42, 0.25, 0.28],
            ]}
            color="#38bdf8"
            count={7}
            radius={0.044}
            speed={0.38 + alveolar.mirrorFog01 * 0.32}
            isPlaying={isPlaying}
            simSpeed={simSpeed}
            jitter={0.015}
            fadeEnds
            showPathGuide
          />
          <group position={[1.55, 0.05, 0.18]} rotation={[0, -0.18, 0]}>
            <RoundedBox args={[1.5, 2.05, 0.14]} radius={0.06} castShadow>
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.92} roughness={0.12} clearcoat={1} />
            </RoundedBox>
            {/* Condensation Fog Patch */}
            <mesh position={[0, 0.1, 0.08]}>
              <circleGeometry args={[0.45 + alveolar.mirrorFog01 * 0.25, 32]} />
              <meshStandardMaterial color="#f8fafc" transparent opacity={0.4 + alveolar.mirrorFog01 * 0.45} roughness={0.9} />
            </mesh>
            <LabLabel position={[0, -1.35, 0]} text="Uji Cermin: Embun H2O" color="#0284c7" fontSize={0.2} />
          </group>
        </>
      )}

      {breathAnalogy === 'air_kapur' && (
        <>
          <ParticleStream
            points={[
              [tracheaExitX, tracheaExitY, 0.21],
              [-0.35, 1.95, 0.24],
              [0.85, 1.75, 0.22],
              [1.55, 1.25, 0.20],
              [1.55, 0.05, 0.20],
            ]}
            color="#8b5cf6"
            count={8}
            radius={0.046}
            speed={0.38 + alveolar.limewaterTurbidity01 * 0.32}
            isPlaying={isPlaying}
            simSpeed={simSpeed}
            jitter={0.012}
            fadeEnds
            showPathGuide
          />
          <ParticleStream
            points={[
              [1.55, -0.25, 0.24],
              [1.50, 0.20, 0.24],
              [1.60, 0.58, 0.24],
            ]}
            color="#c4b5fd"
            count={6}
            radius={0.038}
            speed={0.45 + alveolar.limewaterTurbidity01 * 0.35}
            isPlaying={isPlaying}
            simSpeed={simSpeed}
            jitter={0.04}
            fadeEnds
          />
          <group position={[1.55, -0.45, 0.18]}>
            {/* Lab Beaker Pedestal Base */}
            <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.66, 0.7, 0.08, 32]} />
              <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.35} />
            </mesh>
            {/* Top Glass Rim Ring for crisp silhouette */}
            <mesh position={[0, 1.57, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.56, 0.025, 12, 36]} />
              <meshStandardMaterial color="#64748b" metalness={0.45} roughness={0.25} />
            </mesh>
            {/* Blow-straw entering limewater tube */}
            <mesh position={[0, 0.92, 0.02]}>
              <cylinderGeometry args={[0.045, 0.045, 1.65, 16]} />
              <meshPhysicalMaterial color="#0284c7" transparent opacity={0.78} roughness={0.18} clearcoat={0.8} />
            </mesh>
            {/* Glass Limewater Tube */}
            <mesh position={[0, 0.75, 0]}>
              <cylinderGeometry args={[0.56, 0.56, 1.65, 32, 1, true]} />
              <meshPhysicalMaterial
                color="#94a3b8"
                transparent
                opacity={0.32}
                roughness={0.1}
                metalness={0.1}
                side={2}
              />
            </mesh>
            {/* Limewater Liquid (Ca(OH)2 -> CaCO3 cloudy suspension) */}
            <mesh position={[0, 0.52, 0]}>
              <cylinderGeometry args={[0.51, 0.51, 1.12, 28]} />
              <meshPhysicalMaterial
                color={alveolar.limewaterTurbidity01 > 0.35 ? '#e2e8f0' : '#bae6fd'}
                transparent
                opacity={0.55 + alveolar.limewaterTurbidity01 * 0.38}
                roughness={0.25 + alveolar.limewaterTurbidity01 * 0.65}
              />
            </mesh>
            {/* Liquid Meniscus Ring */}
            <mesh position={[0, 1.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.51, 0.018, 10, 32]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.3} />
            </mesh>
            <LabLabel position={[0, -0.36, 0.1]} text="Uji Air Kapur: Keruh CO2" color="#7c3aed" fontSize={0.2} />
          </group>
        </>
      )}
    </group>
  );
};
