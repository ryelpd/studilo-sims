import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import {
  CYCLE_STAGES,
  computeCycleRates,
  dropletPosition,
} from '../../../science/hydrology';
import { advanceCyclePhase, jumpToStage, useCycle } from '../../../store/cycleStore';
import { useUi } from '../../../store/uiStore';
import { SceneCamera } from '../Viewport';
import { PbrMaterial } from '../textures';
import { slabGeometry } from '../slabGeometry';
import { FoamLine, WaterBody, shoreCrossingX, useWaterMaterial } from '../WaterSurface';
import { useSlabMaterials, useSoilMaterial } from '../terrain';
import { Label3D } from '../Label3D';
import { CloudCluster, DioramaPlinth, GrassTufts, RainField, RockScatter, SunOrb, TreePbr, VaporField } from '../DioramaParts';
import { rng } from '../proceduralTextures';

/* ============================================================================
 * Modul 1: Diorama 3D Perjalanan Siklus Air (TP 1)
 * Laut (kiri) -> Daratan & Hutan -> Gunung (kanan) -> Akuifer Bawah Tanah.
 * ========================================================================== */

const W = 10.4;
const D = 5.4;
const BASE_Y = 0.24;
const SEA_Y = BASE_Y + 1.08;

function terrainHeight(x: number, z: number): number {
  const wave = Math.sin(x * 0.7 + z * 0.55) * 0.08;
  // Ocean basin on the left (x < -1.8)
  if (x < -1.8) {
    const t = Math.max(0, (-1.8 - x) / 3.4);
    return BASE_Y + 0.95 - t * 0.45 + wave * 0.3;
  }
  // Gentle shore to forest hill (-1.8 .. 1.5)
  if (x < 1.5) {
    const t = (x + 1.8) / 3.3;
    const smooth = t * t * (3 - 2 * t);
    // Subtle river channel groove along z ~ 0.55
    const riverGroove = Math.exp(-Math.pow((z - 0.55) / 0.55, 2)) * 0.22;
    return BASE_Y + 0.95 + smooth * 0.95 - riverGroove + wave;
  }
  // Mountain rise on right (x >= 1.5)
  const t = Math.min(1, (x - 1.5) / 3.7);
  const ridge = Math.pow(t, 1.35) * 1.95 * (1 - Math.abs(z) / (D * 0.72) * 0.35);
  return BASE_Y + 1.9 + ridge + wave;
}

// Geological strata boundaries (R bedrock → C gravel/aquifer → B subsoil → A humus)
const rTop = (x: number, z: number) => Math.max(BASE_Y + 0.3 + Math.sin(x * 0.5 + z * 0.4) * 0.03, terrainHeight(x, z) - 1.55);
const cTop = (x: number, z: number) => Math.min(terrainHeight(x, z) - 0.12, Math.max(terrainHeight(x, z) - 0.42, rTop(x, z) + 0.06));
const bTop = (x: number, z: number) => Math.min(terrainHeight(x, z) - 0.05, Math.max(terrainHeight(x, z) - 0.16, cTop(x, z) + 0.03));

/** River path from the mountain spring down the groove into the sea. */
const RIVER_PATH: [number, number][] = [
  [3.35, 0.05],
  [2.95, 0.18],
  [2.45, 0.34],
  [1.9, 0.48],
  [1.3, 0.55],
  [0.6, 0.55],
  [-0.05, 0.56],
  [-0.6, 0.58],
];

function riverGeometry(width: number) {
  // densify path
  const pts: [number, number][] = [];
  for (let i = 0; i < RIVER_PATH.length - 1; i++) {
    const [ax, az] = RIVER_PATH[i];
    const [bx, bz] = RIVER_PATH[i + 1];
    const n = 10;
    for (let k = 0; k < n; k++) pts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  pts.push(RIVER_PATH[RIVER_PATH.length - 1]);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let len = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    const [px, pz] = pts[Math.max(0, i - 1)];
    const [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
    let tx = nx - px;
    let tz = nz - pz;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    if (i > 0) len += Math.hypot(x - px, z - pz);
    const taper = Math.min(1, 0.45 + len * 0.35);
    const hw = (width / 2) * taper;
    const y = Math.max(terrainHeight(x, z), terrainHeight(x - tz * hw * 0.6, z + tx * hw * 0.6) - 0.02) + 0.04;
    pos.push(x + tz * hw, y, z - tx * hw, x - tz * hw, y, z + tx * hw);
    uv.push(len / 1.2, 0, len / 1.2, 0.5);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function mountainGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 4);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n =
      1 +
      0.16 * Math.sin(x * 4.1 + 0.7) * Math.sin(z * 3.7 + 1.1) * Math.sin(y * 3.3) +
      0.07 * Math.sin(x * 9.3 + y * 7.1 + z * 8.7) +
      0.035 * Math.sin(x * 19.1 - y * 15.3 + z * 17.9);
    const peak = y > 0 ? Math.pow(y, 1.6) : y;
    p.setXYZ(i, x * n * 1.25, peak * n * 1.3, z * n * 1.2);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i) * 0.6) * 0.9, p.getY(i) * 0.9);
  return g;
}

const CycleTerrain: React.FC<{ wetY: number }> = ({ wetY }) => {
  const geos = useMemo(
    () => ({
      r: slabGeometry(W, D, rTop, () => BASE_Y, 36, 14),
      c: slabGeometry(W, D, cTop, rTop, 52, 20),
      b: slabGeometry(W, D, bTop, cTop, 60, 24),
      a: slabGeometry(W, D, terrainHeight, bTop, 84, 34),
    }),
    []
  );
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  const top = useSoilMaterial({
    tex: 'grass_top',
    color: '#d2e8a4',
    roughness: 0.95,
    normalScale: 1.1,
    sand: { y: SEA_Y + 0.05, color: '#f2e2c4' },
    rock: { slope: 0.8, y: 3.25, color: '#c7c3b8' },
  });
  const humus = useSoilMaterial({ tex: 'horizon_a', color: '#e6dccf', roughness: 0.95, normalScale: 1.3, wetY });
  const subsoil = useSoilMaterial({ tex: 'horizon_b', color: '#d6b08c', roughness: 0.92, normalScale: 1.3, wetY });
  const gravel = useSoilMaterial({ tex: 'horizon_c', color: '#e4d8c4', roughness: 0.9, normalScale: 1.4, wetY });
  const bedrock = useSoilMaterial({ tex: 'bedrock_r', color: '#c9ccd0', roughness: 0.88, normalScale: 1.4 });
  const topMats = useSlabMaterials(top, humus);

  return (
    <group>
      <mesh geometry={geos.r} material={bedrock} receiveShadow />
      <mesh geometry={geos.c} material={gravel} receiveShadow />
      <mesh geometry={geos.b} material={subsoil} receiveShadow />
      <mesh geometry={geos.a} material={topMats} receiveShadow castShadow />
    </group>
  );
};

const River: React.FC = () => {
  const geo = useMemo(() => riverGeometry(0.42), []);
  useEffect(() => () => geo.dispose(), [geo]);
  const mat = useWaterMaterial({
    color: '#2f86b5',
    opacity: 0.86,
    repeat: [1, 1],
    speedX: -0.55,
    speedY: 0.02,
    roughness: 0.05,
    normalScale: 0.7,
    side: THREE.FrontSide,
    glint: 2.4,
    envMapIntensity: 0.7,
  });
  return <mesh geometry={geo} material={mat} receiveShadow renderOrder={2} />;
};

export const CycleScene: React.FC = () => {
  const sunPct = useCycle((s) => s.sunPct);
  const windPct = useCycle((s) => s.windPct);
  const phase = useCycle((s) => s.phase);
  const activeStage = useCycle((s) => s.activeStage);
  const trackDroplet = useCycle((s) => s.trackDroplet);
  const high = useUi((s) => s.quality) === 'high';

  const rates = useMemo(() => computeCycleRates(sunPct, windPct), [sunPct, windPct]);

  // Dashed droplet trajectory curve
  const trackPts = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const [x, y, z] = dropletPosition(i / 72);
      pts.push(new THREE.Vector3(x, y, z));
    }
    return pts;
  }, []);

  const shore = useMemo(() => {
    const pts: [number, number][] = [];
    for (let z = -D / 2 + 0.02; z <= D / 2 - 0.02; z += 0.12) {
      const x = shoreCrossingX(terrainHeight, SEA_Y, z, -W / 2, 2);
      if (x !== null) pts.push([x, z]);
    }
    return pts;
  }, []);

  const mountainGeo = useMemo(() => mountainGeometry(), []);
  useEffect(() => () => mountainGeo.dispose(), [mountainGeo]);

  const tufts = useMemo(() => {
    const r = rng(42);
    const out: [number, number, number][] = [];
    const ok = (x: number, z: number) => {
      const y = terrainHeight(x, z);
      if (y < SEA_Y + 0.06 || y > 3.0) return false;
      if (x < 1.6 && Math.abs(z - 0.55) < 0.32) return false;
      return true;
    };
    // front & back cut edges
    for (let x = -1.6; x < W / 2 - 0.1; x += 0.11) {
      for (const z of [D / 2 - 0.05, -D / 2 + 0.05]) {
        const xx = x + (r() - 0.5) * 0.06;
        if (ok(xx, z)) out.push([xx, terrainHeight(xx, z), z]);
      }
    }
    // scattered meadow tufts
    for (let i = 0; i < 260; i++) {
      const x = -1.6 + r() * 5.4;
      const z = (r() - 0.5) * (D - 0.2);
      if (ok(x, z)) out.push([x, terrainHeight(x, z), z]);
    }
    return out;
  }, []);

  const rocks = useMemo<[number, number, number, number][]>(
    () => [
      [-1.0, terrainHeight(-1.0, -2.2), -2.2, 0.16],
      [-0.75, terrainHeight(-0.75, -2.05), -2.05, 0.1],
      [-0.95, terrainHeight(-0.95, 2.2), 2.2, 0.13],
      [2.0, terrainHeight(2.0, 1.6), 1.6, 0.18],
      [2.3, terrainHeight(2.3, 1.85), 1.85, 0.11],
      [1.75, terrainHeight(1.75, -1.9), -1.9, 0.15],
      [2.75, terrainHeight(2.75, 0.75), 0.75, 0.12],
      [1.55, terrainHeight(1.55, 0.85), 0.85, 0.09],
      [0.2, terrainHeight(0.2, 0.86), 0.86, 0.08],
    ],
    []
  );

  const cloudGroupRef = useRef<THREE.Group>(null);
  const dropletMeshRef = useRef<THREE.Mesh>(null);
  const driftRef = useRef(0);

  useFrame((_, dt) => {
    const clampedDt = Math.min(0.05, dt);
    advanceCyclePhase(clampedDt);

    // Gentle cloud drift from ocean toward mountain driven by wind speed
    driftRef.current += clampedDt * (0.25 + (windPct / 100) * 0.9);
    if (cloudGroupRef.current) {
      cloudGroupRef.current.position.x = Math.sin(driftRef.current * 0.45) * 0.55;
    }
  });

  const [dropX, dropY, dropZ] = dropletPosition(phase);
  const sunScale = 0.58 + (sunPct / 100) * 0.42;
  const aquiferH = 0.25 + (rates.aquiferTargetPct / 100) * 0.52;

  const forestPositions: [number, number, number, number][] = [
    [-0.55, terrainHeight(-0.55, -1.25), -1.25, 0.82],
    [-0.25, terrainHeight(-0.25, -1.8), -1.8, 1.0],
    [0.55, terrainHeight(0.55, -1.1), -1.1, 0.95],
    [1.25, terrainHeight(1.25, -1.6), -1.6, 0.86],
    [0.2, terrainHeight(0.2, -0.35), -0.35, 0.85],
    [1.1, terrainHeight(1.1, 1.45), 1.45, 0.9],
    [-0.3, terrainHeight(-0.3, 1.65), 1.65, 0.78],
    ...(high
      ? ([
          [0.95, terrainHeight(0.95, -2.2), -2.2, 0.8],
          [0.5, terrainHeight(0.5, 2.15), 2.15, 0.72],
          [1.7, terrainHeight(1.7, -0.6), -0.6, 0.78],
          [-0.1, terrainHeight(-0.1, -0.9), -0.9, 0.7],
        ] as [number, number, number, number][])
      : []),
  ];

  const stageInfo = CYCLE_STAGES.find((s) => s.id === activeStage)!;

  return (
    <group>
      <SceneCamera target={[0, 2.2, 0]} dir={[0.42, 0.36, 1]} fit={[12.8, 7.6]} />

      {/* Museum display plinth */}
      <DioramaPlinth width={W} depth={D} height={BASE_Y} title="Siklus Air" />

      {/* Geological cut-away strata with saturated aquifer zone */}
      <CycleTerrain wetY={BASE_Y + 0.46 + aquiferH} />

      {/* Rocky mountain massif */}
      <mesh geometry={mountainGeo} position={[3.8, BASE_Y + 2.75, -0.45]} castShadow receiveShadow>
        <PbrMaterial tex="lichen_rock" repeat={[1.5, 1.5]} color="#cbc6bb" roughness={0.9} normalScale={1.5} />
      </mesh>

      {/* Ocean: refractive depth-tinted surface + aquarium cut faces + shoreline foam */}
      <WaterBody
        x0={-W / 2}
        x1={0.4}
        z0={-D / 2}
        z1={D / 2}
        level={SEA_Y}
        ground={terrainHeight}
        segX={56}
        segZ={24}
        cuts={['front', 'back', 'left']}
        speed={[0.05, 0.025]}
        repeat={[1, 1]}
      />
      <FoamLine points={shore} y={SEA_Y + 0.004} width={0.2} offset={-0.06} opacity={0.9} />

      {/* Mountain stream flowing down the groove into the sea */}
      <River />

      {/* Forest Trees on Slopes */}
      {forestPositions.map(([tx, ty, tz, sc], idx) => (
        <TreePbr key={idx} position={[tx, ty - 0.04, tz]} scale={sc} variant={idx % 4} />
      ))}
      <GrassTufts points={tufts} />
      <RockScatter rocks={rocks} />

      {/* Glowing Sun with halo */}
      <SunOrb position={[-4.1, 5.1, -1.6]} scale={sunScale} strength={sunPct / 100} />

      {/* Evaporation Vapor from Ocean & Transpiration Mist from Forest */}
      <VaporField origin={[-3.5, SEA_Y + 0.12, 0]} spread={[2.6, 3.2]} riseHeight={3.0} intensity={rates.evapRate} />
      <VaporField
        origin={[0.2, BASE_Y + 2.35, -0.5]}
        spread={[2.4, 2.4]}
        riseHeight={2.1}
        intensity={rates.transpRate * 0.85}
        color="#e3f7e8"
      />

      {/* Soft clouds drifting across the sky */}
      <group ref={cloudGroupRef}>
        <CloudCluster position={[-1.4, 4.7, -0.4]} scale={1.05} saturation={rates.cloudSaturation * 0.45} seed={3} />
        <CloudCluster position={[0.9, 4.95, 0.1]} scale={1.25} saturation={rates.cloudSaturation * 0.72} seed={8} />
        <CloudCluster position={[2.8, 4.75, -0.2]} scale={1.35} saturation={Math.min(1, rates.cloudSaturation * 0.95)} seed={14} />
      </group>

      {/* 3D Raindrops falling on land & mountain */}
      <RainField
        area={[2.25, 4.45, 0.0]}
        spread={[3.6, 3.4]}
        floorY={BASE_Y + 1.85}
        intensity={rates.rainRate}
      />

      {/* Tracked 3D Glowing Droplet + Dashed Trajectory */}
      {(trackDroplet || activeStage) && (
        <>
          <Line
            points={trackPts}
            color="#2e5797"
            lineWidth={trackDroplet ? 2.6 : 1.5}
            dashed
            dashSize={0.22}
            gapSize={0.14}
            transparent
            opacity={trackDroplet ? 0.9 : 0.45}
          />
          <mesh ref={dropletMeshRef} position={[dropX, dropY, dropZ]}>
            <sphereGeometry args={[trackDroplet ? 0.24 : 0.16, 24, 18]} />
            <meshPhysicalMaterial
              color="#8fdcff"
              emissive="#1593d6"
              emissiveIntensity={trackDroplet ? 1.6 : 0.8}
              roughness={0.04}
              clearcoat={1}
              clearcoatRoughness={0.05}
            />
          </mesh>
          {trackDroplet && (
            <Label3D
              position={[dropX, dropY + 0.45, dropZ]}
              title={`Tetes Air: ${stageInfo.everydayTitle}`}
              ipa={stageInfo.ipaTitle}
              color={stageInfo.color}
              active
            />
          )}
        </>
      )}

      {/* Interactive 5-Stage 3D Callouts */}
      <Label3D
        position={[-3.5, 2.55, 0.4]}
        title="1. Air Menguap"
        ipa="Evaporasi"
        color="#b45309"
        active={activeStage === 'evaporasi'}
        onClick={() => jumpToStage('evaporasi')}
        small
      />
      <Label3D
        position={[0.1, 3.35, -0.7]}
        title="2. Uap Daun Pohon"
        ipa="Transpirasi"
        color="#15803d"
        active={activeStage === 'transpirasi'}
        onClick={() => jumpToStage('transpirasi')}
        small
      />
      <Label3D
        position={[0.9, 5.65, 0]}
        title="3. Membentuk Awan"
        ipa="Kondensasi"
        color="#2563eb"
        active={activeStage === 'kondensasi'}
        onClick={() => jumpToStage('kondensasi')}
        small
      />
      <Label3D
        position={[3.15, 3.7, 0.5]}
        title="4. Hujan Turun"
        ipa="Presipitasi"
        color="#1d4ed8"
        active={activeStage === 'presipitasi'}
        onClick={() => jumpToStage('presipitasi')}
        small
      />
      <Label3D
        position={[1.5, BASE_Y + 0.72, D * 0.5 + 0.1]}
        title="5. Air Tanah & Aliran"
        ipa={`Infiltrasi & Akuifer (${rates.aquiferTargetPct}%)`}
        color="#0f766e"
        active={activeStage === 'infiltrasi'}
        onClick={() => jumpToStage('infiltrasi')}
        small
      />
    </group>
  );
};
