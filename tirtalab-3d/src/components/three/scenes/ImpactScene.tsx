import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { computeHumanImpact } from '../../../science/hydrology';
import { impactStore, useImpact } from '../../../store/impactStore';
import { SceneCamera } from '../Viewport';
import { PbrMaterial } from '../textures';
import { slabGeometry } from '../slabGeometry';
import { AnimatedWaterMaterial } from '../WaterSurface';
import { Label3D } from '../Label3D';
import { CloudCluster, DioramaPlinth, RainField, TreePbr } from '../DioramaParts';

/* ============================================================================
 * Modul 2: Lab Dampak Kegiatan Manusia & Keseimbangan Siklus Air (TP 2 & TP 4)
 * Clickable 3D watershed cutaway: Hutan, Halaman/Jalan, Sungai, Pompa Air Tanah.
 * ========================================================================== */

const W = 10.2;
const D = 5.6;
const BASE_Y = 0.24;

function watershedHeight(x: number, z: number): number {
  const wave = Math.sin(x * 0.55 + z * 0.6) * 0.04;
  // Back-left forested slope
  if (x < -1.8) {
    const t = Math.min(1, (-1.8 - x) / 3.4);
    return BASE_Y + 1.55 + t * 1.15 + wave;
  }
  // River channel groove along x ~ 1.15
  const channel = Math.exp(-Math.pow((x - 1.15) / 0.65, 2)) * 0.42;
  return BASE_Y + 1.55 - channel + wave;
}

export const ImpactScene: React.FC = () => {
  const forestCover = useImpact((s) => s.forestCover);
  const surfaceType = useImpact((s) => s.surfaceType);
  const riverCleanliness = useImpact((s) => s.riverCleanliness);
  const groundwaterExtraction = useImpact((s) => s.groundwaterExtraction);
  const stormActive = useImpact((s) => s.stormActive);

  const metrics = useMemo(
    () =>
      computeHumanImpact({
        forestCover,
        surfaceType,
        riverCleanliness,
        groundwaterExtraction,
        stormActive,
      }),
    [forestCover, surfaceType, riverCleanliness, groundwaterExtraction, stormActive]
  );

  const bedrockGeo = useMemo(
    () => slabGeometry(W, D, () => BASE_Y + 0.42, () => BASE_Y, 28, 12),
    []
  );
  const subsoilGeo = useMemo(
    () =>
      slabGeometry(
        W,
        D,
        (x, z) => watershedHeight(x, z) - 0.28,
        () => BASE_Y + 0.42,
        38,
        16
      ),
    []
  );
  const topsoilGeo = useMemo(
    () =>
      slabGeometry(
        W,
        D,
        (x, z) => watershedHeight(x, z),
        (x, z) => watershedHeight(x, z) - 0.28,
        38,
        16
      ),
    []
  );

  useEffect(
    () => () => {
      bedrockGeo.dispose();
      subsoilGeo.dispose();
      topsoilGeo.dispose();
    },
    [bedrockGeo, subsoilGeo, topsoilGeo]
  );

  const pumpPistonRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!pumpPistonRef.current) return;
    const speed = groundwaterExtraction === 'berlebih' ? 9 : 2.2;
    pumpPistonRef.current.position.y = 0.55 + Math.sin(state.clock.elapsedTime * speed) * 0.14;
  });

  const aquiferH = 0.22 + (metrics.aquiferLevelPct / 100) * 0.78;
  const riverColor = riverCleanliness === 'bersih' ? '#0ea5e9' : '#785a3a';
  const floodColor = riverCleanliness === 'bersih' ? '#38bdf8' : '#856544';
  const isStump = forestCover === 'gundul';

  const treeSpots: [number, number, number][] = [
    [-4.3, watershedHeight(-4.3, -1.6), -1.6],
    [-3.4, watershedHeight(-3.4, -1.0), -1.0],
    [-4.1, watershedHeight(-4.1, 0.2), 0.2],
    [-2.9, watershedHeight(-2.9, 0.9), 0.9],
    [-3.7, watershedHeight(-3.7, 1.8), 1.8],
    [-2.4, watershedHeight(-2.4, -1.7), -1.7],
  ];

  const trashSpots: [number, number, number, string][] = [
    [1.0, BASE_Y + 1.4, -1.6, '#f8fafc'],
    [1.25, BASE_Y + 1.4, -0.7, '#ef4444'],
    [0.95, BASE_Y + 1.4, 0.35, '#facc15'],
    [1.3, BASE_Y + 1.4, 1.2, '#3b82f6'],
    [1.1, BASE_Y + 1.4, 1.9, '#e2e8f0'],
  ];

  return (
    <group>
      <SceneCamera target={[0, 1.9, 0]} dir={[0.38, 0.42, 1]} fit={[12.4, 7.2]} />

      <DioramaPlinth width={W} depth={D} height={BASE_Y} />

      {/* Geological Cutaway */}
      <mesh geometry={bedrockGeo} receiveShadow castShadow>
        <PbrMaterial tex="bedrock_r" color="#64748b" roughness={0.94} />
      </mesh>
      <mesh geometry={subsoilGeo} receiveShadow castShadow>
        <PbrMaterial tex="horizon_c" color="#b09373" roughness={0.9} />
      </mesh>
      <mesh geometry={topsoilGeo} receiveShadow castShadow>
        <PbrMaterial
          tex={forestCover === 'gundul' ? 'clay' : 'grass_top'}
          color={forestCover === 'gundul' ? '#b38961' : '#7ba65b'}
          roughness={0.86}
        />
      </mesh>

      {/* Real-time Cutaway Aquifer Water Table */}
      <mesh position={[0, BASE_Y + 0.42 + aquiferH * 0.5, 0.02]}>
        <boxGeometry args={[W + 0.02, aquiferH, D + 0.03]} />
        <AnimatedWaterMaterial
          color={metrics.aquiferLevelPct < 40 ? '#0369a1' : '#0ea5e9'}
          opacity={0.64}
          repeat={[4, 1]}
          speedX={-0.05}
        />
      </mesh>

      {/* 1. Forest Slope (Click-to-Toggle) */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          impactStore.set({ forestCover: forestCover === 'lebat' ? 'gundul' : 'lebat' });
        }}
      >
        {treeSpots.map(([x, y, z], i) => (
          <TreePbr key={i} position={[x, y - 0.04, z]} scale={0.95} stump={isStump} />
        ))}
      </group>

      {/* 2. Urban Terrace: Porous Grass/Paving vs Impervious Asphalt/Concrete */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          impactStore.set({ surfaceType: surfaceType === 'berpori' ? 'beton_penuh' : 'berpori' });
        }}
      >
        {surfaceType === 'beton_penuh' ? (
          <mesh position={[-0.75, BASE_Y + 1.59, 0]} receiveShadow castShadow>
            <boxGeometry args={[2.5, 0.1, D - 0.3]} />
            <PbrMaterial tex="asphalt" repeat={[2, 3]} color="#6b7280" roughness={0.88} />
          </mesh>
        ) : (
          <group>
            {/* Spaced porous paving stones over grass */}
            {[-1.4, -0.7, 0.0].map((px, i) =>
              [-1.7, -0.6, 0.5, 1.6].map((pz, j) => (
                <mesh key={`${i}-${j}`} position={[px, BASE_Y + 1.58, pz]} receiveShadow>
                  <boxGeometry args={[0.46, 0.05, 0.46]} />
                  <PbrMaterial tex="concrete" color="#cbd5e1" roughness={0.86} />
                </mesh>
              ))
            )}
          </group>
        )}

        {/* Small Neighborhood House on terrace */}
        <group position={[-0.85, BASE_Y + 1.62, -1.45]}>
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.35, 0.9, 1.15]} />
            <PbrMaterial tex="wall_plaster" color="#f5f0e6" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.14, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[1.15, 0.6, 4]} />
            <PbrMaterial tex="trafo_roof_tile" repeat={[2, 1]} color="#c2633e" roughness={0.78} />
          </mesh>
        </group>
      </group>

      {/* 3. River Channel (Clean vs Trash/Polluted) */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          impactStore.set({ riverCleanliness: riverCleanliness === 'bersih' ? 'penuh_sampah' : 'bersih' });
        }}
      >
        <mesh position={[1.15, BASE_Y + 1.32, 0]} receiveShadow>
          <boxGeometry args={[1.15, 0.28, D + 0.02]} />
          <AnimatedWaterMaterial color={riverColor} opacity={0.85} repeat={[1, 3]} speedX={0} speedY={0.18} />
        </mesh>
        {riverCleanliness === 'penuh_sampah' &&
          trashSpots.map(([tx, ty, tz, col], idx) => (
            <mesh key={idx} position={[tx, ty, tz]} rotation={[idx * 0.5, idx * 0.9, 0]} castShadow>
              <dodecahedronGeometry args={[0.14, 0]} />
              <meshStandardMaterial color={col} roughness={0.65} />
            </mesh>
          ))}
      </group>

      {/* Surface Flood Puddle when runoff is high / storm active */}
      {metrics.floodDepth > 0.06 && (
        <mesh position={[0.25, BASE_Y + 1.64 + metrics.floodDepth * 0.16, 0.35]}>
          <boxGeometry args={[4.4, 0.06 + metrics.floodDepth * 0.14, D - 0.4]} />
          <AnimatedWaterMaterial color={floodColor} opacity={0.76} repeat={[3, 2]} speedX={0.04} speedY={0.06} />
        </mesh>
      )}

      {/* 4. Groundwater Pump Station on Right (Wajar vs Berlebih) */}
      <group
        position={[3.45, BASE_Y + 1.56, 0.2]}
        onClick={(e) => {
          e.stopPropagation();
          impactStore.set({ groundwaterExtraction: groundwaterExtraction === 'wajar' ? 'berlebih' : 'wajar' });
        }}
      >
        {/* Well / Pump casing descending down into aquifer */}
        <mesh position={[0, -0.55, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 1.5, 16]} />
          <PbrMaterial tex="aluminum" color="#94a3b8" metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
          <boxGeometry args={[groundwaterExtraction === 'berlebih' ? 1.0 : 0.65, 0.48, 0.72]} />
          <PbrMaterial
            tex={groundwaterExtraction === 'berlebih' ? 'brick_wall' : 'concrete'}
            color={groundwaterExtraction === 'berlebih' ? '#b91c1c' : '#cbd5e1'}
            roughness={0.75}
          />
        </mesh>
        <mesh ref={pumpPistonRef} position={[0, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.42, 14]} />
          <meshStandardMaterial color={groundwaterExtraction === 'berlebih' ? '#dc2626' : '#0284c7'} metalness={0.5} roughness={0.35} />
        </mesh>
      </group>

      {/* Storm Clouds & Heavy Rain */}
      {stormActive && (
        <>
          <CloudCluster position={[-2.2, 4.7, -0.5]} scale={1.35} saturation={0.92} />
          <CloudCluster position={[0.4, 4.9, 0.2]} scale={1.5} saturation={0.96} />
          <CloudCluster position={[2.8, 4.7, -0.3]} scale={1.3} saturation={0.9} />
          <RainField area={[0, 4.55, 0]} spread={[8.8, 4.6]} floorY={BASE_Y + 1.55} intensity={1} />
        </>
      )}

      {/* Clickable 3D Hotspots */}
      <Label3D
        position={[-3.5, BASE_Y + 3.2, -0.5]}
        title={forestCover === 'lebat' ? 'Hutan Lebat' : 'Lahan Gundul'}
        ipa={forestCover === 'lebat' ? 'Resapan Tinggi' : 'Rawan Erosi & Banjir'}
        color={forestCover === 'lebat' ? '#15803d' : '#b45309'}
        onClick={() => impactStore.set({ forestCover: forestCover === 'lebat' ? 'gundul' : 'lebat' })}
        small
      />
      <Label3D
        position={[-0.75, BASE_Y + 2.25, 1.35]}
        title={surfaceType === 'berpori' ? 'Rumput & Paving Berpori' : 'Aspal & Beton Penuh'}
        ipa={surfaceType === 'berpori' ? 'Air Mudah Meresap' : 'Pori Tanah Tertutup'}
        color={surfaceType === 'berpori' ? '#0f766e' : '#b91c1c'}
        onClick={() => impactStore.set({ surfaceType: surfaceType === 'berpori' ? 'beton_penuh' : 'berpori' })}
        small
      />
      <Label3D
        position={[1.15, BASE_Y + 2.05, 1.85]}
        title={riverCleanliness === 'bersih' ? 'Sungai Bersih' : 'Penuh Sampah & Limbah'}
        ipa={riverCleanliness === 'bersih' ? 'Aliran Lancar' : 'Tersumbat & Keruh'}
        color={riverCleanliness === 'bersih' ? '#0284c7' : '#92400e'}
        onClick={() => impactStore.set({ riverCleanliness: riverCleanliness === 'bersih' ? 'penuh_sampah' : 'bersih' })}
        small
      />
      <Label3D
        position={[3.45, BASE_Y + 2.55, 0.2]}
        title={groundwaterExtraction === 'wajar' ? 'Pompa Wajar' : 'Penyedotan Berlebih'}
        ipa={`Akuifer: ${metrics.aquiferLevelPct}%`}
        color={groundwaterExtraction === 'wajar' ? '#2563eb' : '#dc2626'}
        onClick={() => impactStore.set({ groundwaterExtraction: groundwaterExtraction === 'wajar' ? 'berlebih' : 'wajar' })}
        small
      />
      <Label3D
        position={[0, BASE_Y + 0.72, D * 0.5 + 0.12]}
        title={`Muka Air Tanah: ${metrics.aquiferLevelPct}%`}
        ipa={`Infiltrasi ${metrics.infiltrationRatePct}% | Aliran Permukaan ${metrics.surfaceRunoffPct}%`}
        color="#0369a1"
        small
      />
    </group>
  );
};
