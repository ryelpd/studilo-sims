import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { computeHumanImpact } from '../../../science/hydrology';
import { impactStore, useImpact } from '../../../store/impactStore';
import { SceneCamera } from '../Viewport';
import { PbrMaterial } from '../textures';
import { slabGeometry } from '../slabGeometry';
import { WaterBody } from '../WaterSurface';
import { useSlabMaterials, useSoilMaterial } from '../terrain';
import { Label3D } from '../Label3D';
import { CloudCluster, DioramaPlinth, GrassTufts, RainField, RockScatter, TreePbr } from '../DioramaParts';
import { Block, House } from '../props';
import { rng } from '../proceduralTextures';

/* ============================================================================
 * Modul 2: Lab Dampak Kegiatan Manusia & Keseimbangan Siklus Air (TP 2 & TP 4)
 * Clickable 3D watershed cutaway: Hutan, Halaman/Jalan, Sungai, Pompa Air Tanah.
 * ========================================================================== */

const W = 10.2;
const D = 5.6;
const BASE_Y = 0.24;
const RIVER_Y = BASE_Y + 1.36;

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

const rTop = () => BASE_Y + 0.42;
const cTop = (x: number, z: number) => watershedHeight(x, z) - 0.28;

const ImpactTerrain: React.FC<{ wetY: number; bare: boolean }> = ({ wetY, bare }) => {
  const geos = useMemo(
    () => ({
      r: slabGeometry(W, D, rTop, () => BASE_Y, 28, 12),
      c: slabGeometry(W, D, cTop, rTop, 60, 24),
      a: slabGeometry(W, D, watershedHeight, cTop, 90, 36),
    }),
    []
  );
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  const grass = useSoilMaterial({
    tex: 'grass_top',
    color: '#d2e8a4',
    roughness: 0.95,
    normalScale: 1.1,
    sand: { y: RIVER_Y + 0.07, tex: 'sand', color: '#d9c7a4' },
  });
  const clay = useSoilMaterial({
    tex: 'clay',
    color: '#cfb397',
    roughness: 0.95,
    normalScale: 1.3,
    sand: { y: RIVER_Y + 0.07, tex: 'sand', color: '#c9b08a' },
  });
  const humus = useSoilMaterial({ tex: 'horizon_a', color: '#e6dccf', roughness: 0.95, normalScale: 1.3, wetY });
  const subsoil = useSoilMaterial({ tex: 'horizon_c', color: '#e2d3bd', roughness: 0.9, normalScale: 1.4, wetY });
  const bedrock = useSoilMaterial({ tex: 'bedrock_r', color: '#c9ccd0', roughness: 0.88, normalScale: 1.4 });
  const topMats = useSlabMaterials(bare ? clay : grass, humus);

  return (
    <group>
      <mesh geometry={geos.r} material={bedrock} receiveShadow />
      <mesh geometry={geos.c} material={subsoil} receiveShadow />
      <mesh geometry={geos.a} material={topMats} receiveShadow castShadow />
    </group>
  );
};

/** Porous paving: interlocking concrete pavers with grass joints (one instanced draw). */
const PorousPaving: React.FC = () => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const cells = useMemo(() => {
    const out: [number, number][] = [];
    for (let ix = 0; ix < 6; ix++) for (let iz = 0; iz < 11; iz++) out.push([-1.85 + ix * 0.4, -2.35 + iz * 0.42]);
    return out.filter(([x, z]) => !(x > -1.6 && x < -0.1 && z < -0.75));
  }, []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const r = rng(9);
    cells.forEach(([x, z], i) => {
      o.position.set(x, watershedHeight(x, z) + 0.012, z);
      o.rotation.set(0, (r() - 0.5) * 0.06, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [cells]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, cells.length]} castShadow receiveShadow>
      <boxGeometry args={[0.32, 0.05, 0.34]} />
      <PbrMaterial tex="concrete" color="#d6d3cc" roughness={0.86} normalScale={1.2} />
    </instancedMesh>
  );
};

const TRASH_COLORS = ['#f8fafc', '#ef4444', '#facc15', '#3b82f6', '#e2e8f0', '#22c55e', '#fb923c'];

const FloatingTrash: React.FC<{ level: number }> = ({ level }) => {
  const group = useRef<THREE.Group>(null);
  const items = useMemo(() => {
    const r = rng(21);
    return Array.from({ length: 11 }, (_, i) => ({
      x: 1.15 + (r() - 0.5) * 0.7,
      z: -2.5 + (i / 10) * 5.0 + (r() - 0.5) * 0.3,
      kind: i % 3,
      color: TRASH_COLORS[i % TRASH_COLORS.length],
      rot: r() * Math.PI * 2,
      ph: r() * 6,
    }));
  }, []);
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.children.forEach((c, i) => {
      const it = items[i];
      c.position.y = level + 0.02 + Math.sin(t * 1.6 + it.ph) * 0.015;
      c.position.z = it.z + Math.sin(t * 0.3 + it.ph) * 0.05;
      c.rotation.y = it.rot + Math.sin(t * 0.5 + it.ph) * 0.3;
    });
  });
  return (
    <group ref={group}>
      {items.map((it, i) => (
        <group key={i} position={[it.x, level, it.z]}>
          {it.kind === 0 && (
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <capsuleGeometry args={[0.035, 0.14, 4, 10]} />
              <meshPhysicalMaterial color={it.color} roughness={0.15} transmission={0} clearcoat={1} />
            </mesh>
          )}
          {it.kind === 1 && (
            <mesh scale={[1.3, 0.45, 1]} castShadow>
              <icosahedronGeometry args={[0.1, 1]} />
              <meshStandardMaterial color={it.color} roughness={0.55} flatShading />
            </mesh>
          )}
          {it.kind === 2 && (
            <mesh rotation={[0.3, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 0.12, 12]} />
              <meshStandardMaterial color={it.color} metalness={0.7} roughness={0.3} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
};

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

  const pumpPistonRef = useRef<THREE.Mesh>(null);
  const pumpArmRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    const speed = groundwaterExtraction === 'berlebih' ? 9 : 2.2;
    const s = Math.sin(state.clock.elapsedTime * speed);
    if (pumpPistonRef.current) pumpPistonRef.current.position.y = 0.62 + s * 0.08;
    if (pumpArmRef.current) pumpArmRef.current.rotation.z = s * 0.18;
  });

  const aquiferH = 0.22 + (metrics.aquiferLevelPct / 100) * 0.78;
  const polluted = riverCleanliness !== 'bersih';
  const isStump = forestCover === 'gundul';
  const sealed = surfaceType === 'beton_penuh';
  const floodLevel = BASE_Y + 1.6 + 0.03 + metrics.floodDepth * 0.18;

  const treeSpots: [number, number, number][] = [
    [-4.3, watershedHeight(-4.3, -1.6), -1.6],
    [-3.4, watershedHeight(-3.4, -1.0), -1.0],
    [-4.1, watershedHeight(-4.1, 0.2), 0.2],
    [-2.9, watershedHeight(-2.9, 0.9), 0.9],
    [-3.7, watershedHeight(-3.7, 1.8), 1.8],
    [-2.4, watershedHeight(-2.4, -1.7), -1.7],
    [-4.55, watershedHeight(-4.55, 1.0), 1.0],
    [-2.55, watershedHeight(-2.55, 2.2), 2.2],
  ];

  const tufts = useMemo(() => {
    const r = rng(8);
    const out: [number, number, number][] = [];
    const ok = (x: number) => (x < -2.0 || (x > 2.05 && x < W / 2 - 0.05)) && Math.abs(x - 1.15) > 0.75;
    for (let x = -W / 2 + 0.08; x < W / 2 - 0.05; x += 0.12) {
      for (const z of [D / 2 - 0.05, -D / 2 + 0.05]) if (ok(x)) out.push([x, watershedHeight(x, z), z]);
    }
    for (let i = 0; i < 220; i++) {
      const x = -W / 2 + 0.1 + r() * (W - 0.2);
      const z = (r() - 0.5) * (D - 0.2);
      if (ok(x)) out.push([x, watershedHeight(x, z), z]);
    }
    return out;
  }, []);

  const rocks = useMemo<[number, number, number, number][]>(
    () => [
      [0.55, watershedHeight(0.55, -2.3), -2.3, 0.13],
      [1.8, watershedHeight(1.8, 1.9), 1.9, 0.12],
      [1.75, watershedHeight(1.75, -0.9), -0.9, 0.09],
      [0.5, watershedHeight(0.5, 0.8), 0.8, 0.08],
      [-1.95, watershedHeight(-1.95, 2.45), 2.45, 0.15],
    ],
    []
  );

  return (
    <group>
      <SceneCamera target={[0, 1.9, 0]} dir={[0.38, 0.42, 1]} fit={[12.4, 7.2]} />

      <DioramaPlinth width={W} depth={D} height={BASE_Y} title="Daerah Aliran Sungai" />

      {/* Geological cut-away with live saturated aquifer zone */}
      <ImpactTerrain wetY={BASE_Y + 0.42 + aquiferH} bare={isStump} />
      {!isStump && <GrassTufts points={tufts} />}
      <RockScatter rocks={rocks} />

      {/* 1. Forest Slope (Click-to-Toggle) */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          impactStore.set({ forestCover: forestCover === 'lebat' ? 'gundul' : 'lebat' });
        }}
      >
        {treeSpots.map(([x, y, z], i) => (
          <TreePbr key={i} position={[x, y - 0.04, z]} scale={0.95} stump={isStump} variant={i % 4} />
        ))}
      </group>

      {/* 2. Urban Terrace: Porous Grass/Paving vs Impervious Asphalt/Concrete */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          impactStore.set({ surfaceType: surfaceType === 'berpori' ? 'beton_penuh' : 'berpori' });
        }}
      >
        {sealed ? (
          <group>
            <mesh position={[-0.75, BASE_Y + 1.59, 0]} receiveShadow castShadow>
              <boxGeometry args={[2.5, 0.1, D - 0.02]} />
              <PbrMaterial tex="asphalt" repeat={[2, 3]} color="#8a8f96" roughness={0.82} normalScale={1.3} />
            </mesh>
            {/* painted road markings */}
            {[-2.2, -1.2, -0.2, 0.8, 1.8].map((z) => (
              <mesh key={z} position={[-0.25, BASE_Y + 1.642, z]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.07, 0.5]} />
                <meshStandardMaterial color="#f4f1e8" roughness={0.6} />
              </mesh>
            ))}
            <mesh position={[-1.98, BASE_Y + 1.62, 0]} castShadow>
              <boxGeometry args={[0.08, 0.1, D - 0.02]} />
              <PbrMaterial tex="concrete" color="#c9c6be" roughness={0.85} />
            </mesh>
          </group>
        ) : (
          <PorousPaving />
        )}

        {/* Small Neighborhood House on terrace */}
        <House position={[-0.85, BASE_Y + 1.6, -1.45]} size={[1.35, 0.86, 1.1]} />
      </group>

      {/* 3. River Channel (Clean vs Trash/Polluted) */}
      <WaterBody
        x0={0.42}
        x1={1.9}
        z0={-D / 2}
        z1={D / 2}
        level={RIVER_Y}
        ground={watershedHeight}
        segX={20}
        segZ={40}
        cuts={['front', 'back']}
        speed={[0.01, -0.22]}
        murky={polluted}
        onClick={(e) => {
          e.stopPropagation();
          impactStore.set({ riverCleanliness: riverCleanliness === 'bersih' ? 'penuh_sampah' : 'bersih' });
        }}
      />
      {polluted && <FloatingTrash level={RIVER_Y} />}

      {/* Surface Flood Sheet when runoff is high / storm active */}
      {metrics.floodDepth > 0.06 && (
        <WaterBody
          x0={-1.98}
          x1={2.45}
          z0={-D / 2}
          z1={D / 2}
          level={floodLevel}
          ground={(x, z) => (x > -2.0 && x < 0.5 && sealed ? Math.max(watershedHeight(x, z), BASE_Y + 1.64) : watershedHeight(x, z))}
          segX={40}
          segZ={24}
          cuts={['front', 'back']}
          speed={[0.04, 0.06]}
          murky={polluted || metrics.floodDepth > 0.4}
        />
      )}

      {/* 4. Groundwater Pump Station on Right (Wajar vs Berlebih) */}
      <group
        position={[3.45, BASE_Y + 1.56, 0.2]}
        onClick={(e) => {
          e.stopPropagation();
          impactStore.set({ groundwaterExtraction: groundwaterExtraction === 'wajar' ? 'berlebih' : 'wajar' });
        }}
      >
        <Block position={[0, 0.05, 0]} size={[1.25, 0.1, 0.95]} tex="concrete" color="#cfcac0" />
        <Block
          position={[-0.2, 0.32, 0]}
          size={[groundwaterExtraction === 'berlebih' ? 0.8 : 0.58, 0.44, 0.62]}
          tex={groundwaterExtraction === 'berlebih' ? 'brick_wall' : 'concrete'}
          color={groundwaterExtraction === 'berlebih' ? '#c0573f' : '#e3e0d8'}
          radius={0.03}
        />
        {/* pump head + casing + outlet pipe */}
        <mesh position={[0.35, 0.36, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 0.56, 18]} />
          <PbrMaterial tex="aluminum" color="#b8c2cc" metalness={0.85} roughness={0.28} />
        </mesh>
        <mesh ref={pumpPistonRef} position={[0.35, 0.62, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.3, 14]} />
          <meshStandardMaterial color={groundwaterExtraction === 'berlebih' ? '#dc2626' : '#0284c7'} metalness={0.5} roughness={0.3} />
        </mesh>
        <group ref={pumpArmRef} position={[0.35, 0.78, 0]}>
          <mesh position={[0.18, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 0.5, 8]} />
            <PbrMaterial tex="aluminum" color="#6b7280" metalness={0.8} roughness={0.35} />
          </mesh>
        </group>
        <mesh position={[0.35, 0.5, 0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.36, 10]} />
          <PbrMaterial tex="aluminum" color="#94a3b8" metalness={0.8} roughness={0.3} />
        </mesh>
        {groundwaterExtraction === 'berlebih' && (
          <mesh position={[0.35, 0.52, 0.42]}>
            <sphereGeometry args={[0.05, 12, 8]} />
            <meshStandardMaterial color="#e0f2fe" emissive="#7dd3fc" emissiveIntensity={0.6} transparent opacity={0.8} />
          </mesh>
        )}
      </group>

      {/* Storm Clouds & Heavy Rain */}
      {stormActive && (
        <>
          <CloudCluster position={[-2.2, 4.7, -0.5]} scale={1.35} saturation={0.92} seed={5} />
          <CloudCluster position={[0.4, 4.9, 0.2]} scale={1.5} saturation={0.96} seed={11} />
          <CloudCluster position={[2.8, 4.7, -0.3]} scale={1.3} saturation={0.9} seed={17} />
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
