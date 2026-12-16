import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import {
  WATER_PORTION_STEPS,
  computeDroughtTimeline,
} from '../../../science/hydrology';
import { advanceDroughtMonth, useScarcity } from '../../../store/scarcityStore';
import { SceneCamera } from '../Viewport';
import { EARTH_MAP_URL, PbrMaterial } from '../textures';
import { slabGeometry } from '../slabGeometry';
import { AnimatedWaterMaterial } from '../WaterSurface';
import { Label3D } from '../Label3D';
import { CloudCluster, DioramaPlinth, RainField, TreePbr } from '../DioramaParts';

/* ============================================================================
 * Modul 3: Lab Ketersediaan Air Bersih (3A) & Simulasi Kemarau 12 Bulan (3B)
 * ========================================================================== */

const PortionScanner3A: React.FC = () => {
  const step = useScarcity((s) => s.portionStep);
  const earthTex = useTexture(EARTH_MAP_URL);
  const globeRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    earthTex.colorSpace = THREE.SRGBColorSpace;
    earthTex.needsUpdate = true;
  }, [earthTex]);

  useFrame((_, dt) => {
    if (globeRef.current) globeRef.current.rotation.y += Math.min(0.05, dt) * 0.22;
  });

  const info = WATER_PORTION_STEPS[Math.min(3, Math.max(0, step))];
  const cylH = 3.6;
  const cylR = 0.78;
  const saltH = (info.saltMl / 1000) * cylH;
  const topFreshH = Math.max(0.06, ((1000 - info.saltMl) / 1000) * cylH);

  // Zoomed 30 mL freshwater beaker on right (height represents 30 mL)
  const freshCylH = 2.6;
  const freshCylR = 0.56;
  const iceH = (info.iceMl / 30) * freshCylH;
  const deepH = (info.deepGroundMl / 30) * freshCylH;
  const usableH = Math.max(0.06, (info.usableMl / 30) * freshCylH);

  return (
    <group>
      <SceneCamera target={[0, 2.0, 0]} dir={[0.22, 0.25, 1]} fit={[11.2, 6.4]} />
      <DioramaPlinth width={9.6} depth={4.4} height={0.24} />

      {/* 1. Rotating 3D Earth Globe on Classroom Stand (Left) */}
      <group position={[-2.95, 0.24, 0]}>
        <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.72, 0.86, 0.16, 32]} />
          <PbrMaterial tex="painted_wood" color="#5c4033" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.1, 0.65, 16]} />
          <PbrMaterial tex="aluminum" color="#94a3b8" metalness={0.75} roughness={0.25} />
        </mesh>
        <group position={[0, 1.95, 0]} rotation={[0, 0, -0.35]}>
          <mesh ref={globeRef} castShadow>
            <sphereGeometry args={[1.28, 48, 32]} />
            <meshStandardMaterial map={earthTex} roughness={0.55} metalness={0.05} />
          </mesh>
          {/* Thin atmospheric Fresnel rim */}
          <mesh>
            <sphereGeometry args={[1.32, 32, 24]} />
            <meshStandardMaterial color="#93c5fd" transparent opacity={0.14} roughness={0.2} depthWrite={false} />
          </mesh>
        </group>
        <Label3D position={[0, 3.65, 0]} title="Bumi (~71% Air)" ipa="Total = 1.000 mL" color="#1d4ed8" small />
      </group>

      {/* 2. Main 1.000 mL PBR Glass Graduated Cylinder (Center) */}
      <group position={[0.25, 0.24, 0]}>
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[cylR * 1.18, cylR * 1.24, 0.1, 36]} />
          <PbrMaterial tex="aluminum" color="#cbd5e1" metalness={0.55} roughness={0.3} />
        </mesh>
        {/* Outer Glass Cylinder */}
        <mesh position={[0, 0.1 + cylH * 0.5, 0]} renderOrder={3}>
          <cylinderGeometry args={[cylR, cylR, cylH, 40, 1, true]} />
          <meshPhysicalMaterial
            color="#f0f9ff"
            transparent
            opacity={0.22}
            roughness={0.06}
            metalness={0.05}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Top Rim */}
        <mesh position={[0, 0.1 + cylH, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[cylR, 0.024, 12, 40]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.2} metalness={0.65} />
        </mesh>
        {/* Graduation Rings at 250 / 500 / 750 / 1000 mL */}
        {[0.25, 0.5, 0.75, 1.0].map((frac, idx) => (
          <mesh key={idx} position={[0, 0.1 + cylH * frac, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[cylR * 1.005, 0.008, 6, 36]} />
            <meshStandardMaterial color="#475569" roughness={0.5} />
          </mesh>
        ))}

        {/* Saltwater Volume (970 mL or 1000 mL at step 0) */}
        <mesh position={[0, 0.1 + saltH * 0.5, 0]} renderOrder={1}>
          <cylinderGeometry args={[cylR * 0.94, cylR * 0.94, saltH, 36]} />
          <AnimatedWaterMaterial color={step === 0 ? '#0ea5e9' : '#1e3a8a'} opacity={0.86} repeat={[2, 2]} speedX={0.05} />
        </mesh>

        {/* Top 3% Freshwater Band on Main Cylinder when step >= 1 */}
        {step >= 1 && (
          <mesh position={[0, 0.1 + saltH + topFreshH * 0.5, 0]} renderOrder={2}>
            <cylinderGeometry args={[cylR * 0.94, cylR * 0.94, topFreshH, 36]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.12} transparent opacity={0.92} />
          </mesh>
        )}

        <Label3D
          position={[0, 0.1 + saltH * 0.5, cylR + 0.18]}
          title={step === 0 ? 'Semua Air Bumi (1.000 mL)' : '97% Air Asin (970 mL)'}
          ipa={step === 0 ? '100% Hidrosfer' : 'Air Laut (Tidak Langsung Diminum)'}
          color="#1e3a8a"
          small
        />
      </group>

      {/* 3. Zoomed 30 mL Freshwater Breakdown Beaker (Right, shown at step >= 1) */}
      {step >= 1 && (
        <group position={[2.85, 0.24, 0]}>
          <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[freshCylR * 1.18, freshCylR * 1.24, 0.08, 32]} />
            <PbrMaterial tex="aluminum" color="#cbd5e1" metalness={0.55} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.08 + freshCylH * 0.5, 0]} renderOrder={3}>
            <cylinderGeometry args={[freshCylR, freshCylR, freshCylH, 36, 1, true]} />
            <meshPhysicalMaterial
              color="#f0f9ff"
              transparent
              opacity={0.22}
              roughness={0.06}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0.08 + freshCylH, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[freshCylR, 0.02, 10, 36]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.2} metalness={0.65} />
          </mesh>

          {/* Step 1: unified 30 mL freshwater; Step 2+: split into Ice + Deep Groundwater + Usable <1% */}
          {step === 1 ? (
            <mesh position={[0, 0.08 + freshCylH * 0.5, 0]} renderOrder={1}>
              <cylinderGeometry args={[freshCylR * 0.93, freshCylR * 0.93, freshCylH, 32]} />
              <AnimatedWaterMaterial color="#38bdf8" opacity={0.86} repeat={[1, 2]} />
            </mesh>
          ) : (
            <>
              {/* Deep Groundwater (8.6 mL) at bottom */}
              <mesh position={[0, 0.08 + deepH * 0.5, 0]} renderOrder={1}>
                <cylinderGeometry args={[freshCylR * 0.93, freshCylR * 0.93, deepH, 32]} />
                <meshStandardMaterial color="#0369a1" roughness={0.2} transparent opacity={0.88} />
              </mesh>
              {/* Polar Ice & Glaciers (20.6 mL) frosted white-blue */}
              <mesh position={[0, 0.08 + deepH + iceH * 0.5, 0]} renderOrder={1}>
                <cylinderGeometry args={[freshCylR * 0.93, freshCylR * 0.93, iceH, 32]} />
                <PbrMaterial tex="frosted_glass" color="#e0f2fe" roughness={0.35} transparent opacity={0.92} />
              </mesh>
              {/* Usable Liquid Freshwater (< 1% = 0.8 mL) glowing turquoise top sliver */}
              <mesh position={[0, 0.08 + deepH + iceH + usableH * 0.5, 0]} renderOrder={2}>
                <cylinderGeometry args={[freshCylR * 0.94, freshCylR * 0.94, usableH, 32]} />
                <meshStandardMaterial color="#14b8a6" emissive="#0d9488" emissiveIntensity={step === 3 ? 1.1 : 0.4} roughness={0.1} />
              </mesh>
            </>
          )}

          <Label3D
            position={[0, 0.08 + freshCylH + 0.35, 0]}
            title={step === 1 ? '3% Air Tawar (30 mL)' : 'Siap Dipakai: < 1% (0,8 mL!)'}
            ipa={step === 1 ? 'Perbesaran 30 mL' : 'Hanya ~16 Tetes dari 1 Liter!'}
            color={step === 3 ? '#0f766e' : '#0284c7'}
            active={step === 3}
            small
          />
          {step >= 2 && (
            <Label3D
              position={[freshCylR + 0.15, 0.08 + deepH + iceH * 0.5, 0]}
              title="Es Kutub & Gletser"
              ipa="20,6 mL (~2%)"
              color="#475569"
              side="right"
              small
            />
          )}
        </group>
      )}
    </group>
  );
};

const DroughtVillage3B: React.FC = () => {
  const mode = useScarcity((s) => s.mode);
  const monthFloat = useScarcity((s) => s.monthFloat);

  const timeline = useMemo(() => computeDroughtTimeline(mode), [mode]);
  const monthIdx = Math.min(11, Math.max(0, Math.floor(monthFloat)));
  const cur = timeline[monthIdx];

  useFrame((_, dt) => {
    advanceDroughtMonth(Math.min(0.05, dt));
  });

  const W = 10.0;
  const D = 5.4;
  const BASE_Y = 0.24;

  const bedrockGeo = useMemo(() => slabGeometry(W, D, () => BASE_Y + 0.42, () => BASE_Y, 24, 12), []);
  const soilGeo = useMemo(() => slabGeometry(W, D, () => BASE_Y + 1.65, () => BASE_Y + 0.42, 28, 12), []);

  useEffect(
    () => () => {
      bedrockGeo.dispose();
      soilGeo.dispose();
    },
    [bedrockGeo, soilGeo]
  );

  const aquiferH = 0.08 + (cur.wellWaterPct / 100) * 1.05;
  const tankWaterH = Math.max(0.04, (cur.tankLevelPct / 100) * 1.25);
  const riverW = 0.35 + (cur.riverLevelPct / 100) * 0.85;
  const grassColor = useMemo(() => {
    const g = new THREE.Color('#6fa352');
    const dry = new THREE.Color('#c5ab68');
    return g.lerp(dry, Math.max(0, Math.min(1, 1 - cur.cropHealth)));
  }, [cur.cropHealth]);

  return (
    <group>
      <SceneCamera target={[0, 1.85, 0]} dir={[0.32, 0.38, 1]} fit={[12.2, 7.0]} />
      <DioramaPlinth width={W} depth={D} height={BASE_Y} />

      {/* Cutaway Ground */}
      <mesh geometry={bedrockGeo} receiveShadow castShadow>
        <PbrMaterial tex="bedrock_r" color="#64748b" roughness={0.94} />
      </mesh>
      <mesh geometry={soilGeo} receiveShadow castShadow>
        <PbrMaterial tex="horizon_b" color="#a5825f" roughness={0.9} />
      </mesh>
      <mesh position={[0, BASE_Y + 1.68, 0]} receiveShadow>
        <boxGeometry args={[W, 0.08, D]} />
        <PbrMaterial tex="grass_top" repeat={[4, 2]} color={grassColor} roughness={0.86} />
      </mesh>

      {/* Cutaway Aquifer rising/falling with wellWaterPct */}
      <mesh position={[0, BASE_Y + 0.42 + aquiferH * 0.5, 0.02]}>
        <boxGeometry args={[W + 0.02, aquiferH, D + 0.03]} />
        <AnimatedWaterMaterial color="#0ea5e9" opacity={0.65} repeat={[4, 1]} speedX={-0.03} />
      </mesh>

      {/* 1. Cutaway Village Well (Sumur Warga) at front-left */}
      <group position={[-2.6, BASE_Y + 1.72, 1.85]}>
        {/* Brick Well Rim */}
        <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.62, 0.65, 0.68, 24, 1, true, 0, Math.PI * 1.45]} />
          <PbrMaterial tex="brick_wall" repeat={[2, 1]} color="#b4533c" roughness={0.86} side={THREE.DoubleSide} />
        </mesh>
        {/* Cutaway shaft descending into aquifer */}
        <mesh position={[0, -0.62, 0]}>
          <cylinderGeometry args={[0.52, 0.52, 1.3, 24, 1, true, 0, Math.PI * 1.35]} />
          <PbrMaterial tex="concrete" color="#94a3b8" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        {/* Live Water Column inside the Cutaway Well */}
        <mesh position={[0, -1.25 + aquiferH * 0.5, 0]}>
          <cylinderGeometry args={[0.48, 0.48, aquiferH, 24]} />
          <AnimatedWaterMaterial color="#0284c7" opacity={0.88} repeat={[1, 1]} />
        </mesh>
        {/* Wooden Bucket Pulley Frame */}
        <mesh position={[-0.52, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 1.15, 8]} />
          <PbrMaterial tex="rough_wood" color="#785233" />
        </mesh>
        <mesh position={[0.52, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 1.15, 8]} />
          <PbrMaterial tex="rough_wood" color="#785233" />
        </mesh>
        <mesh position={[0, 1.42, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 1.18, 10]} />
          <PbrMaterial tex="rough_wood" color="#785233" />
        </mesh>
        <Label3D
          position={[0, 1.82, 0]}
          title={`Sumur Warga: ${cur.wellWaterPct}%`}
          ipa={cur.wellWaterPct < 25 ? 'Hampir Kering!' : 'Cadangan Aman'}
          color={cur.wellWaterPct < 25 ? '#dc2626' : '#0284c7'}
          small
        />
      </group>

      {/* 2. Village House + Elevated Water Tank (Tandon Air) */}
      <group position={[-0.2, BASE_Y + 1.72, -0.7]}>
        <mesh position={[-0.5, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 1.1, 1.5]} />
          <PbrMaterial tex="wall_plaster" color="#f5f0e6" roughness={0.85} />
        </mesh>
        <mesh position={[-0.5, 1.42, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[1.55, 0.72, 4]} />
          <PbrMaterial tex="trafo_roof_tile" repeat={[2, 1]} color="#c2633e" roughness={0.78} />
        </mesh>
        {/* Translucent Elevated Water Tank */}
        <group position={[1.1, 0, 0.3]}>
          {[[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.5, lz]} castShadow>
              <cylinderGeometry args={[0.035, 0.035, 1.0, 8]} />
              <PbrMaterial tex="aluminum" color="#64748b" metalness={0.65} roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, 1.68, 0]} renderOrder={3}>
            <cylinderGeometry args={[0.48, 0.48, 1.32, 28, 1, true]} />
            <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.28} roughness={0.1} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 1.02 + tankWaterH * 0.5, 0]} renderOrder={1}>
            <cylinderGeometry args={[0.45, 0.45, tankWaterH, 28]} />
            <AnimatedWaterMaterial color="#0ea5e9" opacity={0.84} />
          </mesh>
          <Label3D
            position={[0, 2.58, 0]}
            title={`Tandon: ${cur.tankLevelPct}%`}
            color={cur.tankLevelPct < 30 ? '#b45309' : '#0369a1'}
            small
          />
        </group>
      </group>

      {/* 3. Village River (shrinks during drought) */}
      <mesh position={[2.6, BASE_Y + 1.71, 0]} receiveShadow>
        <boxGeometry args={[riverW, 0.08, D + 0.02]} />
        <AnimatedWaterMaterial color="#0ea5e9" opacity={0.85} repeat={[1, 3]} speedX={0} speedY={0.14} />
      </mesh>
      <Label3D
        position={[2.6, BASE_Y + 2.25, 1.75]}
        title={`Sungai: ${cur.riverLevelPct}%`}
        color="#0284c7"
        small
      />

      {/* 4. Village Garden Trees (wilting if cropHealth is low) */}
      <TreePbr position={[3.95, BASE_Y + 1.68, -1.1]} scale={0.95} health={cur.cropHealth} />
      <TreePbr position={[3.85, BASE_Y + 1.68, 0.8]} scale={0.82} health={cur.cropHealth} />
      <TreePbr position={[-3.9, BASE_Y + 1.68, -1.2]} scale={0.9} health={cur.cropHealth} />

      {/* Dynamic Weather: Rainy vs Hot Dry Sun */}
      {cur.season === 'Musim Hujan' ? (
        <>
          <CloudCluster position={[-1.5, 4.8, -0.5]} scale={1.3} saturation={0.85} />
          <CloudCluster position={[1.8, 4.9, 0.1]} scale={1.4} saturation={0.88} />
          <RainField area={[0, 4.5, 0]} spread={[8.5, 4.2]} floorY={BASE_Y + 1.7} intensity={0.85} />
        </>
      ) : (
        <mesh position={[3.6, 5.1, -1.5]} scale={cur.season === 'Kemarau Panjang' ? 1.15 : 0.85}>
          <sphereGeometry args={[0.62, 24, 18]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#f59e0b"
            emissiveIntensity={cur.season === 'Kemarau Panjang' ? 2.4 : 1.4}
          />
        </mesh>
      )}
    </group>
  );
};

export const ScarcityScene: React.FC = () => {
  const subLab = useScarcity((s) => s.subLab);
  return subLab === '3a' ? <PortionScanner3A /> : <DroughtVillage3B />;
};
