import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { SoilMaterial } from '../../textures';
import { rockGeometry } from '../../soil/Organic';
import { Earthworm } from '../../soil/Fauna';
import { mulberry32 } from '../../soil/noise';
import { Label3D } from '../../Label3D';
import { ORG_BY_ID, soilBiology, type OrgGroupId } from '../../../../science/organisms';
import { pickGroup, useHorizon } from '../../../../store/horizonStore';
import { grooveGeometry, hyphaeGeometry, leafCard, rootPath } from './geo';
import { Arthropods, Bacteria, type BugSpec } from './Critters';
import { Sprayer, Tyre } from './Machines';
import { Scatter, type ScatterItem } from './Scatter';
import { LITTER_TINTS, LegumePlant } from './Vegetation';

/* ============================================================================
 * Modul 2B magnified micro-diorama of horizons O (litter) and A (aggregates &
 * pores): earthworm in a biopore with air & water entering, arthropods,
 * decomposer hyphae & bacteria on litter, legume root nodules fixing N₂,
 * mycorrhizal hyphae bringing P & water, and the nutrient cycle. Disturbances
 * (pesticide, compaction) drive populations, decomposition and pore space.
 * Coordinates are local; the box spans x ±2.8, z ±0.85, y BASE…O_TOP.
 * ========================================================================== */

export const DW = 5.6;
const HX = DW / 2;
const DZ = 0.85;
export const BASE = 0.16;
export const A_TOP = 2.1;
export const O_TOP = 2.72;
const COMPACT_S = 0.74;

const TUNNEL = [
  [1.95, O_TOP + 0.02, -0.28],
  [1.78, 2.0, -0.3],
  [2.08, 1.45, -0.34],
  [1.78, 0.9, -0.3],
  [1.98, 0.42, -0.3],
].map(([x, y, z]) => new THREE.Vector3(x, y, z));
const PLANT_X = -0.85;
const PLANT_Z = 0.15;

interface DioramaProps {
  position: [number, number, number];
}

export const MicroDiorama: React.FC<DioramaProps> = ({ position }) => {
  const lensOn = useHorizon((s) => s.lensOn);
  const sel = useHorizon((s) => s.group);
  const pestisida = useHorizon((s) => s.pestisida);
  const pemadatan = useHorizon((s) => s.pemadatan);
  const cycle = useHorizon((s) => s.cycle);
  const bio = soilBiology({ pestisida, pemadatan });

  // eased state shared with animations (refs, read in useFrame)
  const sq = useRef(pemadatan ? COMPACT_S : 1);
  const live = useRef({ ...bio.pop, decomp: bio.halted ? 0 : bio.decomposition, air: bio.air / 25, water: bio.water / 25, infil: bio.infiltration / 80 });
  const target = { ...bio.pop, decomp: bio.halted ? 0 : bio.decomposition, air: bio.air / 25, water: bio.water / 25, infil: bio.infiltration / 80 };
  const tgt = useRef(target);
  tgt.current = target;
  const squashG = useRef<THREE.Group>(null);
  const upperG = useRef<THREE.Group>(null);
  const mapY = (y: number) => (y <= O_TOP ? BASE + (y - BASE) * sq.current : y - (O_TOP - BASE) * (1 - sq.current));

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 3.5);
    sq.current += ((pemadatan ? COMPACT_S : 1) - sq.current) * k;
    const L = live.current as Record<string, number>;
    const T = tgt.current as Record<string, number>;
    for (const key of Object.keys(T)) L[key] += (T[key] - L[key]) * (1 - Math.exp(-dt * 6));
    if (squashG.current) {
      squashG.current.scale.y = sq.current;
      squashG.current.position.y = BASE * (1 - sq.current);
    }
    if (upperG.current) upperG.current.position.y = -(O_TOP - BASE) * (1 - sq.current);
  });

  // --------------------------------------------------------- layout data ---
  const layout = useMemo(() => {
    const r = mulberry32(31);
    // roots of the legume (taproot + laterals) in the soil box
    const tap = rootPath(new THREE.Vector3(PLANT_X, O_TOP + 0.02, PLANT_Z), new THREE.Vector3(0.05, -1, 0), 2.2, 4, 0.12, 9, 0.02);
    const tapCurve = new THREE.CatmullRomCurve3(tap);
    const laterals: THREE.Vector3[][] = [];
    [0.22, 0.36, 0.5, 0.64, 0.78].forEach((u, i) => {
      const s = tapCurve.getPoint(u);
      laterals.push(rootPath(s, new THREE.Vector3(-1, -0.35, 0), 0.9 + r() * 0.6, 40 + i, 0.25, 7, 0.1));
      laterals.push(rootPath(s, new THREE.Vector3(1, -0.4, 0), 0.7 + r() * 0.5, 60 + i, 0.25, 7, 0.1));
    });
    const rootCurves = [tap, ...laterals].map((p) => new THREE.CatmullRomCurve3(p));
    const rootSamples = rootCurves.flatMap((c) => c.getSpacedPoints(24));
    const tunnelCurve = new THREE.CatmullRomCurve3(TUNNEL);
    const tunnelSamples = tunnelCurve.getSpacedPoints(40);
    // nodules on right-hand laterals and the upper taproot (A horizon)
    const nodules: Array<{ p: THREE.Vector3; s: number }> = [];
    rootCurves.forEach((c, i) => {
      if (i === 0 || i % 2 === 0) return; // right-hand laterals (odd indices)
      [0.32, 0.62].forEach((u) => nodules.push({ p: c.getPoint(u).add(new THREE.Vector3(0, 0.015, 0.03)), s: 0.05 + r() * 0.03 }));
    });
    // aggregates (crumbs) with pores between them
    const aggs: Array<{ p: THREE.Vector3; r: number }> = [];
    const near = (p: THREE.Vector3, list: THREE.Vector3[], d: number) => list.some((q) => q.distanceTo(p) < d);
    for (let i = 0; i < 900 && aggs.length < 44; i++) {
      const rad = 0.17 + r() * 0.17;
      const p = new THREE.Vector3((r() - 0.5) * (DW - 0.4), BASE + 0.12 + r() * (A_TOP - BASE - 0.2), -0.7 + r() * 1.15);
      if (aggs.some((a) => a.p.distanceTo(p) < a.r + rad + 0.07)) continue;
      if (near(p, tunnelSamples, rad + 0.24)) continue;
      if (near(p, rootSamples, rad + 0.07)) continue;
      aggs.push({ p, r: rad });
    }
    const pores: Array<{ p: THREE.Vector3; r: number; water: boolean }> = [];
    for (let i = 0; i < 700 && pores.length < 60; i++) {
      const p = new THREE.Vector3((r() - 0.5) * (DW - 0.3), BASE + 0.08 + r() * (A_TOP - BASE - 0.12), -0.6 + r() * 1.3);
      let gap = Infinity;
      for (const a of aggs) gap = Math.min(gap, a.p.distanceTo(p) - a.r);
      if (gap < 0.04 || gap > 0.22) continue;
      if (pores.some((q) => q.p.distanceTo(p) < 0.16)) continue;
      if (near(p, rootSamples, 0.08)) continue;
      pores.push({ p, r: Math.min(0.11, gap * 0.8), water: r() < 0.45 });
    }
    // decomposer hyphae over the litter (right half of O)
    const dhSeeds = Array.from({ length: 16 }, () => new THREE.Vector3(0.1 + r() * 2.4, A_TOP + 0.06 + r() * 0.5, -0.5 + r() * 1.2));
    const dHyphae = hyphaeGeometry(dhSeeds, { seed: 8, len: 0.6, branches: 4, radius: 0.0034, bounds: new THREE.Box3(new THREE.Vector3(-0.2, A_TOP - 0.15, -0.75), new THREE.Vector3(HX - 0.1, O_TOP + 0.02, 0.75)), down: 0.05 });
    // mycorrhizal hyphae around the left laterals, reaching into pores
    const mSeeds: THREE.Vector3[] = [];
    rootCurves.forEach((c, i) => {
      if (i === 0) return;
      const tips = i % 2 === 0 ? [0.7, 0.85, 0.95, 1] : [0.92, 1];
      tips.forEach((u) => mSeeds.push(c.getPoint(u)));
    });
    const mHyphae = hyphaeGeometry(mSeeds, { seed: 12, len: 0.7, branches: 4, radius: 0.003, bounds: new THREE.Box3(new THREE.Vector3(-HX + 0.08, BASE + 0.05, -0.7), new THREE.Vector3(0.6, A_TOP - 0.05, 0.75)), down: 0.02 });
    // litter fragments in O
    const litter = Array.from({ length: 76 }, () => ({
      p: new THREE.Vector3((r() - 0.5) * (DW - 0.25), A_TOP + 0.04 + r() * (O_TOP - A_TOP - 0.06), -0.75 + r() * 1.5),
      rot: new THREE.Euler(-Math.PI / 2 + (r() - 0.5) * 0.9, (r() - 0.5) * 0.6, r() * Math.PI * 2),
      s: 1.1 + r() * 0.9,
      tint: LITTER_TINTS[Math.floor(r() * 4)],
      age: r(),
    }));
    const humus: ScatterItem[] = Array.from({ length: 70 }, () => ({ p: [(r() - 0.5) * (DW - 0.2), A_TOP + r() * 0.12, -0.75 + r() * 1.5], r: [r() * 3, r() * 3, r() * 3], s: 0.04 + r() * 0.05 }));
    const twigs = Array.from({ length: 5 }, () => ({ p: [(r() - 0.5) * (DW - 1), A_TOP + 0.15 + r() * 0.35, -0.5 + r() * 1.1] as [number, number, number], rot: r() * Math.PI, len: 0.6 + r() * 0.6 }));
    // bacteria on litter & around roots
    const bact: THREE.Vector3[] = [];
    for (let i = 0; i < 16; i++) {
      if (i < 12) {
        const l = litter[Math.floor(r() * litter.length)];
        bact.push(l.p.clone().add(new THREE.Vector3(0, 0.025, 0)));
      } else bact.push(rootSamples[Math.floor(r() * rootSamples.length)].clone().add(new THREE.Vector3(0, 0.03, 0.04)));
    }
    const shrooms = Array.from({ length: 5 }, (_, i) => ({ p: [0.35 + i * 0.45 + (r() - 0.5) * 0.15, O_TOP - 0.03, -0.35 + r() * 0.8] as [number, number, number], h: 0.09 + r() * 0.08, cap: 0.045 + r() * 0.035 }));
    const bugs: BugSpec[] = [
      { kind: 'springtail', center: [-1.9, O_TOP + 0.01, 0.35], radius: [0.35, 0.2], speed: 0.7, phase: 0 },
      { kind: 'springtail', center: [0.3, O_TOP + 0.01, 0.4], radius: [0.3, 0.18], speed: -0.6, phase: 2 },
      { kind: 'springtail', center: [1.0, O_TOP + 0.01, -0.2], radius: [0.4, 0.25], speed: 0.5, phase: 4 },
      { kind: 'springtail', center: [-2.3, O_TOP + 0.01, -0.3], radius: [0.25, 0.2], speed: 0.8, phase: 1 },
      { kind: 'mite', center: [-0.2, O_TOP + 0.01, 0.5], radius: [0.22, 0.12], speed: 0.45, phase: 1 },
      { kind: 'mite', center: [1.5, O_TOP + 0.01, 0.45], radius: [0.25, 0.15], speed: -0.4, phase: 3 },
      { kind: 'mite', center: [-1.4, O_TOP + 0.01, -0.1], radius: [0.2, 0.2], speed: 0.4, phase: 5 },
      { kind: 'ant', center: [0.8, O_TOP + 0.01, 0.2], radius: [0.6, 0.3], speed: 0.55, phase: 0.5 },
      { kind: 'ant', center: [-1.6, O_TOP + 0.01, 0.15], radius: [0.55, 0.3], speed: -0.5, phase: 2.5 },
    ];
    return { rootCurves, tunnelCurve, nodules, aggs, pores, dHyphae, mHyphae, litter, humus, twigs, bact, bugs, shrooms };
  }, []);
  useEffect(
    () => () => {
      layout.dHyphae.geometry.dispose();
      layout.mHyphae.geometry.dispose();
    },
    [layout],
  );

  const aggGeoms = useMemo(() => [rockGeometry(1, 3, 0.42, 3, 0.82), rockGeometry(1, 11, 0.5, 3, 0.78)], []);
  const aggItems = useMemo(() => {
    const r = mulberry32(5);
    const a: ScatterItem[][] = [[], []];
    layout.aggs.forEach((g, i) => a[i % 2].push({ p: [g.p.x, g.p.y, g.p.z], r: [r() * 3, r() * 3, r() * 3], s: [g.r * 1.08, g.r, g.r * 1.08] }));
    return a;
  }, [layout]);
  const tunnelGeoms = useMemo(() => ({ open: grooveGeometry(layout.tunnelCurve, 0.17), shut: grooveGeometry(layout.tunnelCurve, 0.06) }), [layout]);
  const rootGeom = useMemo(() => layout.rootCurves.map((c, i) => new THREE.TubeGeometry(c, 32, i === 0 ? 0.05 : 0.026, 7, false)), [layout]);
  useEffect(
    () => () => {
      aggGeoms.forEach((g) => g.dispose());
      tunnelGeoms.open.dispose();
      tunnelGeoms.shut.dispose();
      rootGeom.forEach((g) => g.dispose());
    },
    [aggGeoms, tunnelGeoms, rootGeom],
  );

  const glow = (id: OrgGroupId) => sel === id;
  const clickGroup = (id: OrgGroupId) => ({
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      pickGroup(id);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      document.body.style.cursor = '';
    },
  });
  const wormVisible = bio.pop.cacing >= 0.2;
  const wormActive = bio.pop.cacing >= 0.5 ? 1 : 0;
  const rootMat = <SoilMaterial tex="root_bark" repeat={[1, 4]} color="#f3e3c8" roughness={0.85} />;
  const lensBand = lensOn === 'O' ? [A_TOP, O_TOP] : [BASE, A_TOP];

  return (
    <group position={position}>
      {/* museum-case lighting: warm key from the front-top, cool fill */}
      <pointLight position={[0.6, O_TOP + 1.2, 2.6]} intensity={16} distance={9} decay={2} color="#fff1dc" />
      <pointLight position={[-2.4, 1.0, 2.4]} intensity={5} distance={7} decay={2} color="#e6eeff" />
      {/* plinth */}
      <mesh position={[0, BASE / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[DW + 0.5, BASE, DZ * 2 + 0.5]} />
        <meshStandardMaterial color="#2f3a47" roughness={0.38} metalness={0.55} />
      </mesh>

      {/* ---------------------------------------------- soil (squashable) */}
      <group ref={squashG}>
        <SoilBox />
        {/* aggregates */}
        <Scatter geometry={aggGeoms[0]} items={aggItems[0]}>
          <SoilMaterial tex="horizon_a" repeat={[0.6, 0.6]} color="#fff1e0" normalScale={1.3} />
        </Scatter>
        <Scatter geometry={aggGeoms[1]} items={aggItems[1]}>
          <SoilMaterial tex="compost" repeat={[0.6, 0.6]} color="#f6e6d2" normalScale={1.3} />
        </Scatter>
        <Pores pores={layout.pores} live={live} />
        {/* humus crumbs at the base of the litter */}
        <Scatter geometry={aggGeoms[0]} items={layout.humus}>
          <SoilMaterial tex="compost" color="#cfc0ad" />
        </Scatter>
        <Litter items={layout.litter} live={live} />
        {layout.twigs.map((t, i) => (
          <mesh key={i} position={t.p} rotation={[Math.PI / 2, 0, t.rot]} castShadow>
            <cylinderGeometry args={[0.025, 0.035, t.len, 8]} />
            <SoilMaterial tex="root_bark" repeat={[0.3, 1]} color="#6b4a2e" />
          </mesh>
        ))}

        {/* 1 — earthworm in its biopore tunnel, air & water entering */}
        <group {...clickGroup('cacing')}>
          <mesh geometry={pemadatan ? tunnelGeoms.shut : tunnelGeoms.open} receiveShadow>
            <SoilMaterial tex="horizon_a" repeat={[1, 1]} color={glow('cacing') ? '#8a5a3a' : '#5c4330'} side={THREE.DoubleSide} emissive={glow('cacing') ? '#f59e0b' : '#000000'} emissiveIntensity={glow('cacing') ? 0.25 : 0} />
          </mesh>
          <group visible={wormVisible}>
            <Earthworm path={TUNNEL.map((p) => p.clone().add(new THREE.Vector3(0, 0, 0.03)))} length={1.05} radius={0.075} speed={0.12} activity={wormActive} />
          </group>
        </group>
        <TunnelFlow curve={layout.tunnelCurve} live={live} />

        {/* 3 — legume roots with Rhizobium nodules */}
        {rootGeom.map((g, i) => (
          <mesh key={i} geometry={g} castShadow>
            {rootMat}
          </mesh>
        ))}
        <group {...clickGroup('rhizobium')}>
          <Nodules nodules={layout.nodules} live={live} glow={glow('rhizobium')} />
        </group>

        {/* 2 — decomposer hyphae + bacteria */}
        <group {...clickGroup('dekomposer')}>
          <Hyphae geometry={layout.dHyphae.geometry} amount={() => live.current.dekomposer} color="#f3eee4" glow={glow('dekomposer')} glowColor="#a855f7" />
          <Bacteria centers={layout.bact} amount={bio.pop.dekomposer} glow={glow('dekomposer')} />
          <Mushrooms items={layout.shrooms} live={live} glow={glow('dekomposer')} />
        </group>

        {/* 4 — mycorrhizal network bringing P & water to the roots */}
        <group {...clickGroup('mikoriza')}>
          <Hyphae geometry={layout.mHyphae.geometry} amount={() => live.current.mikoriza} color="#ecdcb8" glow={glow('mikoriza')} glowColor="#eab308" />
        </group>
        <HyphalFlow curves={layout.mHyphae.curves} live={live} />

        {/* lens focus frame */}
        <FocusFrame y0={lensBand[0]} y1={lensBand[1]} />
        <Label3D position={[2.0, 0.62, DZ]} side="center" title={`1 · ${ORG_BY_ID.cacing.short}`} color={ORG_BY_ID.cacing.color} active={glow('cacing')} onClick={() => pickGroup('cacing')} small />
        <Label3D position={[1.35, A_TOP + 0.12, DZ]} side="center" title={`2 · ${ORG_BY_ID.dekomposer.short}`} color={ORG_BY_ID.dekomposer.color} active={glow('dekomposer')} onClick={() => pickGroup('dekomposer')} small />
        <Label3D position={[-0.1, 1.0, DZ]} side="center" title={`3 · ${ORG_BY_ID.rhizobium.short}`} color={ORG_BY_ID.rhizobium.color} active={glow('rhizobium')} onClick={() => pickGroup('rhizobium')} small />
        <Label3D position={[-1.95, 0.5, DZ]} side="center" title={`4 · ${ORG_BY_ID.mikoriza.short}`} color={ORG_BY_ID.mikoriza.color} active={glow('mikoriza')} onClick={() => pickGroup('mikoriza')} small />
      </group>

      {/* ------------------------------------- above ground (moves down) */}
      <group ref={upperG}>
        <LegumePlant position={[PLANT_X, O_TOP, PLANT_Z]} height={1.3} seed={6} vigor={0.55 + 0.45 * Math.min(1, (bio.nutrients.N + bio.nutrients.P) / 2)} stress={1 - Math.min(1, (bio.nutrients.N + bio.nutrients.P) / 2)} />
        <Puddle on={pemadatan} />
      </group>
      <Arthropods bugs={layout.bugs} alive={bio.pop.cacing} glow={glow('cacing')} mapY={mapY} />
      <group {...clickGroup('cacing')}>
        <mesh position={[0, O_TOP + 0.08, 0]} visible={false}>
          <boxGeometry args={[DW, 0.16, DZ * 2]} />
        </mesh>
      </group>
      <NitrogenFlow nodules={layout.nodules} live={live} mapY={mapY} />
      {cycle && <NutrientCycle live={live} mapY={mapY} />}
      <Sprayer on={pestisida} nozzle={[0.75, O_TOP + 0.95, 0.45]} area={[0.3, 3.4]} surface={O_TOP} />
      {pestisida && <Label3D position={[1.55, O_TOP + 1.55, 0.45]} side="right" title="Pestisida kimia berlebih" sub="organisme bukan sasaran ikut mati" color="#65a30d" small />}
      <Tyre on={pemadatan} x={2.0} surface={() => BASE + (O_TOP - BASE) * sq.current} />
      {pemadatan && <Label3D position={[2.0, O_TOP + 0.75, 0.55]} side="center" title="Roda alat berat" sub="tanah dipadatkan" color="#b91c1c" small />}
    </group>
  );
};

/* ------------------------------------------------------------------------ */

type Live = { current: Record<OrgGroupId, number> & { decomp: number; air: number; water: number; infil: number } };

/** Enclosure: soil back & side walls (O over A) and steel frame edges. */
const SoilBox: React.FC = () => {
  const wallT = 0.1;
  const hA = A_TOP - BASE;
  const hO = O_TOP - A_TOP;
  const steel = <meshStandardMaterial color="#b9c0c8" metalness={1} roughness={0.3} />;
  return (
    <group>
      <mesh position={[0, BASE + hA / 2, -DZ - wallT / 2]} receiveShadow>
        <boxGeometry args={[DW, hA, wallT]} />
        <SoilMaterial tex="horizon_a" repeat={[DW / 1.6, hA / 1.6]} color="#d9c4ae" />
      </mesh>
      <mesh position={[0, A_TOP + hO / 2, -DZ - wallT / 2]} receiveShadow>
        <boxGeometry args={[DW, hO, wallT]} />
        <SoilMaterial tex="horizon_o" repeat={[DW / 1.6, hO / 1.6]} color="#bba68f" />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (HX + wallT / 2), BASE + hA / 2, 0]} receiveShadow castShadow>
            <boxGeometry args={[wallT, hA, DZ * 2]} />
            <SoilMaterial tex="horizon_a" repeat={[1, 1]} color="#bfa893" />
          </mesh>
          <mesh position={[s * (HX + wallT / 2), A_TOP + hO / 2, 0]} receiveShadow castShadow>
            <boxGeometry args={[wallT, hO, DZ * 2]} />
            <SoilMaterial tex="horizon_o" repeat={[1, 0.4]} color="#bba68f" />
          </mesh>
          <mesh position={[s * (HX + wallT / 2), (BASE + O_TOP) / 2, DZ]} castShadow>
            <boxGeometry args={[wallT + 0.05, O_TOP - BASE, 0.06]} />
            {steel}
          </mesh>
        </group>
      ))}
      <mesh position={[0, BASE + 0.03, 0]} receiveShadow>
        <boxGeometry args={[DW, 0.06, DZ * 2]} />
        <SoilMaterial tex="horizon_a" repeat={[DW / 1.6, 1]} color="#a8927c" />
      </mesh>
      <mesh position={[0, BASE + 0.03, DZ]}>
        <boxGeometry args={[DW + 0.25, 0.06, 0.06]} />
        {steel}
      </mesh>
    </group>
  );
};

/** Air bubbles & water films in the pores; scale with aeration / water space. */
const Pores: React.FC<{ pores: Array<{ p: THREE.Vector3; r: number; water: boolean }>; live: Live }> = ({ pores, live }) => {
  const air = useRef<THREE.InstancedMesh>(null);
  const wat = useRef<THREE.InstancedMesh>(null);
  const lists = useMemo(() => ({ air: pores.filter((p) => !p.water), water: pores.filter((p) => p.water) }), [pores]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const a = Math.max(0.15, live.current.air);
    const w = Math.max(0.15, live.current.water);
    lists.air.forEach((p, i) => {
      const s = p.r * 0.75 * a * (1 + Math.sin(t * 2 + i) * 0.04);
      m.makeScale(s, s, s).setPosition(p.p.x, p.p.y, p.p.z);
      air.current?.setMatrixAt(i, m);
    });
    lists.water.forEach((p, i) => {
      const s = p.r * w;
      m.makeScale(s * 1.5, s * 0.42, s * 1.3).setPosition(p.p.x, p.p.y - p.r * 0.35, p.p.z);
      wat.current?.setMatrixAt(i, m);
    });
    if (air.current) air.current.instanceMatrix.needsUpdate = true;
    if (wat.current) wat.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={air} args={[undefined, undefined, lists.air.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshPhysicalMaterial color="#f4f7fa" roughness={0.03} transmission={0.95} thickness={0.15} ior={1.02} transparent opacity={0.32} clearcoat={1} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={wat} args={[undefined, undefined, lists.water.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshPhysicalMaterial color="#c5dced" roughness={0.02} transmission={0.9} thickness={0.25} ior={1.33} transparent opacity={0.55} clearcoat={1} depthWrite={false} />
      </instancedMesh>
    </>
  );
};

const litM = new THREE.Matrix4();
const litQ = new THREE.Quaternion();
const litS = new THREE.Vector3();
const litC = new THREE.Color();
const HUMUS = new THREE.Color('#2e1f12');

/** Litter fragments that shrink & darken while decomposition runs (recycled). */
const Litter: React.FC<{ items: Array<{ p: THREE.Vector3; rot: THREE.Euler; s: number; tint: string; age: number }>; live: Live }> = ({ items, live }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const g = useMemo(() => leafCard(0.3, 0.17, 0.08, 5), []);
  useEffect(() => () => g.dispose(), [g]);
  const st = useMemo(() => items.map((it) => ({ ...it, age: it.age, fresh: new THREE.Color(it.tint) })), [items]);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const rate = live.current.decomp;
    st.forEach((it, i) => {
      it.age += dt * rate * 0.06;
      if (it.age >= 1) it.age = 0;
      const k = it.age;
      litQ.setFromEuler(it.rot);
      litS.setScalar(it.s * (1 - 0.6 * k));
      litM.compose(it.p, litQ, litS);
      mesh.setMatrixAt(i, litM);
      mesh.setColorAt(i, litC.copy(it.fresh).lerp(HUMUS, k * 0.85));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[g, undefined, items.length]} castShadow receiveShadow frustumCulled={false}>
      <SoilMaterial tex="leaf" side={THREE.DoubleSide} roughness={0.85} />
    </instancedMesh>
  );
};

/** Merged hyphal network; the drawn share follows the population. */
const Hyphae: React.FC<{ geometry: THREE.BufferGeometry; amount: () => number; color: string; glow: boolean; glowColor: string }> = ({ geometry, amount, color, glow, glowColor }) => {
  const total = geometry.index ? geometry.index.count : geometry.attributes.position.count;
  useFrame(() => {
    const n = Math.floor((total * Math.max(0, Math.min(1, amount()))) / 3) * 3;
    geometry.setDrawRange(0, n);
  });
  return (
    <mesh geometry={geometry} castShadow frustumCulled={false}>
      <meshPhysicalMaterial color={color} roughness={0.5} sheen={1} sheenColor="#ffffff" sheenRoughness={0.35} transparent opacity={0.72} emissive={glow ? glowColor : '#000000'} emissiveIntensity={glow ? 0.8 : 0.02} />
    </mesh>
  );
};

/** Root nodules: pink (active leghaemoglobin) → pale green when Rhizobium dies. */
const Nodules: React.FC<{ nodules: Array<{ p: THREE.Vector3; s: number }>; live: Live; glow: boolean }> = ({ nodules, live, glow }) => {
  const grp = useRef<THREE.Group>(null);
  const pink = useMemo(() => new THREE.Color('#c98377'), []);
  const pale = useMemo(() => new THREE.Color('#c4c3a6'), []);
  const geo = useMemo(() => rockGeometry(1, 19, 0.25, 3, 0.85), []);
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.3 }), []);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  useEffect(() => {
    mat.emissive.set(glow ? '#e11d48' : '#000000');
    mat.emissiveIntensity = glow ? 0.45 : 0;
  }, [glow, mat]);
  useFrame(() => {
    const p = live.current.rhizobium;
    mat.color.copy(pale).lerp(pink, Math.min(1, Math.max(0, (p - 0.25) / 0.75)));
    if (grp.current) grp.current.children.forEach((c, i) => c.scale.setScalar(nodules[i].s * (0.75 + 0.25 * p)));
  });
  return (
    <group ref={grp}>
      {nodules.map((n, i) => (
        <mesh key={i} geometry={geo} material={mat} position={n.p} castShadow />
      ))}
    </group>
  );
};

const pm = new THREE.Matrix4();

/** Air bubbles and water droplets moving down the biopore tunnel. */
const TunnelFlow: React.FC<{ curve: THREE.CatmullRomCurve3; live: Live }> = ({ curve, live }) => {
  const w = useRef<THREE.InstancedMesh>(null);
  const a = useRef<THREE.InstancedMesh>(null);
  const u = useRef(Array.from({ length: 16 }, (_, i) => i / 16));
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const flow = live.current.infil;
    const vis = Math.min(1, flow * 2);
    u.current.forEach((uu, i) => {
      const nu = (((uu + Math.min(dt, 0.1) * 0.12 * flow) % 1) + 1) % 1;
      u.current[i] = nu;
      curve.getPointAt(nu, v);
      const s = (i % 2 ? 0.035 : 0.04) * vis * (nu < 0.05 ? nu / 0.05 : 1);
      pm.makeScale(s, s * (i % 2 ? 1 : 1.25), s).setPosition(v.x + Math.sin(nu * 30 + i) * 0.03, v.y, v.z + 0.02);
      (i % 2 ? a : w).current?.setMatrixAt(i >> 1, pm);
    });
    if (w.current) w.current.instanceMatrix.needsUpdate = true;
    if (a.current) a.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={w} args={[undefined, undefined, 8]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshPhysicalMaterial color="#9ccbea" roughness={0.03} transmission={0.7} thickness={0.3} ior={1.33} clearcoat={1} emissive="#3b6ea8" emissiveIntensity={0.25} />
      </instancedMesh>
      <instancedMesh ref={a} args={[undefined, undefined, 8]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.05} transmission={0.8} thickness={0.1} transparent opacity={0.75} clearcoat={1} />
      </instancedMesh>
    </>
  );
};

/** Phosphorus (orange) and water (blue) travelling along mycorrhizal hyphae to the root. */
const HyphalFlow: React.FC<{ curves: THREE.CatmullRomCurve3[]; live: Live }> = ({ curves, live }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const parts = useMemo(() => {
    const r = mulberry32(14);
    return Array.from({ length: 22 }, (_, i) => ({ c: curves[Math.floor(r() * curves.length)], u: r(), water: i % 3 === 0 }));
  }, [curves]);
  const v = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    const c = new THREE.Color();
    parts.forEach((p, i) => ref.current?.setColorAt(i, c.set(p.water ? '#9cc8e6' : '#d39060')));
    if (ref.current?.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [parts]);
  useFrame((_, dt) => {
    const pop = live.current.mikoriza;
    parts.forEach((p, i) => {
      p.u = (((p.u - Math.min(dt, 0.1) * 0.18 * pop) % 1) + 1) % 1;
      p.c.getPointAt(p.u, v);
      const s = 0.022 * Math.min(1, pop * 1.6);
      pm.makeScale(s, s, s).setPosition(v.x, v.y, v.z + 0.02);
      ref.current?.setMatrixAt(i, pm);
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, parts.length]} frustumCulled={false}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshPhysicalMaterial roughness={0.3} clearcoat={0.8} emissive="#5a2e12" emissiveIntensity={0.25} />
    </instancedMesh>
  );
};

/** N₂ molecules from the air into the nodules, nitrate out along the root. */
const NitrogenFlow: React.FC<{ nodules: Array<{ p: THREE.Vector3 }>; live: Live; mapY: (y: number) => number }> = ({ nodules, live, mapY }) => {
  const n2 = useRef<THREE.InstancedMesh>(null);
  const no3 = useRef<THREE.InstancedMesh>(null);
  const mol = useMemo(() => {
    const r = mulberry32(23);
    return Array.from({ length: 10 }, (_, i) => ({ start: new THREE.Vector3(-0.3 + r() * 1.2, O_TOP + 0.5 + r() * 0.6, 0.2 + r() * 0.4), target: nodules[i % nodules.length].p, t: r(), spin: r() * 6 }));
  }, [nodules]);
  const crown = useMemo(() => new THREE.Vector3(PLANT_X, A_TOP - 0.1, PLANT_Z + 0.05), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const off = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, dt) => {
    const pop = live.current.rhizobium;
    mol.forEach((m, i) => {
      m.t = (m.t + Math.min(dt, 0.1) * 0.09 * pop) % 1;
      const fix = pop > 0.4;
      if (m.t < 0.6 || !fix) {
        const u = Math.min(1, m.t / 0.6);
        v.lerpVectors(m.start, m.target, u * u * (3 - 2 * u));
        v.x += Math.sin(u * 9 + i) * 0.05;
        v.y = mapY(v.y);
        const ang = clock.elapsedTime * 2 + m.spin;
        off.set(Math.cos(ang) * 0.028, Math.sin(ang) * 0.028, 0);
        const s = 0.02;
        pm.makeScale(s, s, s).setPosition(v.x + off.x, v.y + off.y, v.z);
        n2.current?.setMatrixAt(i * 2, pm);
        pm.makeScale(s, s, s).setPosition(v.x - off.x, v.y - off.y, v.z);
        n2.current?.setMatrixAt(i * 2 + 1, pm);
        pm.makeScale(0, 0, 0);
        no3.current?.setMatrixAt(i, pm);
      } else {
        const u = (m.t - 0.6) / 0.4;
        v.lerpVectors(m.target, crown, u);
        v.y = mapY(v.y);
        pm.makeScale(0.028, 0.028, 0.028).setPosition(v.x, v.y, v.z + 0.04);
        no3.current?.setMatrixAt(i, pm);
        pm.makeScale(0, 0, 0);
        n2.current?.setMatrixAt(i * 2, pm);
        n2.current?.setMatrixAt(i * 2 + 1, pm);
      }
    });
    if (n2.current) n2.current.instanceMatrix.needsUpdate = true;
    if (no3.current) no3.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={n2} args={[undefined, undefined, mol.length * 2]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshPhysicalMaterial color="#b4c8e4" roughness={0.25} clearcoat={1} emissive="#4a6fa8" emissiveIntensity={0.2} />
      </instancedMesh>
      <instancedMesh ref={no3} args={[undefined, undefined, mol.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshPhysicalMaterial color="#9fcf8f" roughness={0.25} clearcoat={1} emissive="#3f7a34" emissiveIntensity={0.25} />
      </instancedMesh>
    </>
  );
};

/* Nutrient-cycle loop: serasah → pengurai → humus & mineral → akar → tumbuhan → daun gugur. */
const CYCLE_PTS = [
  [1.45, O_TOP - 0.1, 0.62],
  [0.95, O_TOP - 0.35, 0.66],
  [0.45, A_TOP - 0.2, 0.7],
  [-0.15, A_TOP - 0.55, 0.7],
  [-0.65, 1.25, 0.55],
  [-0.82, A_TOP - 0.1, 0.45],
  [-0.86, O_TOP + 0.55, 0.4],
  [-0.6, O_TOP + 1.25, 0.4],
  [0.25, O_TOP + 1.05, 0.55],
  [1.05, O_TOP + 0.45, 0.6],
].map(([x, y, z]) => new THREE.Vector3(x, y, z));

const NUTRIENT = ['#7f9fd6', '#d9925e', '#b58cbc'];

const NutrientCycle: React.FC<{ live: Live; mapY: (y: number) => number }> = ({ live, mapY }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const curve = useMemo(() => new THREE.CatmullRomCurve3(CYCLE_PTS, true, 'centripetal'), []);
  // arc-length parameter of each control point
  const us = useMemo(() => {
    const samples = curve.getSpacedPoints(400);
    return CYCLE_PTS.map((p) => {
      let best = 0;
      let bd = Infinity;
      samples.forEach((s, i) => {
        const d = s.distanceTo(p);
        if (d < bd) {
          bd = d;
          best = i / 400;
        }
      });
      return best;
    });
  }, [curve]);
  const N = 34;
  const phase = useRef(0);
  const v = useMemo(() => new THREE.Vector3(), []);
  const c = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    phase.current += dt * 0.035 * live.current.decomp;
    for (let i = 0; i < N; i++) {
      const u = (((i / N + phase.current) % 1) + 1) % 1;
      curve.getPointAt(u, v);
      v.y = mapY(v.y);
      let col: string;
      let s = 0.03;
      if (u < us[1]) col = '#8a6440';
      else if (u < us[2]) col = '#ddd3e6';
      else if (u < us[4]) {
        col = NUTRIENT[i % 3];
        s = 0.034;
      } else if (u < us[6]) col = '#8fbf7a';
      else if (u < us[8]) col = '#6e9a58';
      else {
        col = '#b8924a';
        s = 0.036;
      }
      pm.makeScale(s, s, s).setPosition(v.x, v.y, v.z);
      mesh.setMatrixAt(i, pm);
      mesh.setColorAt(i, c.set(col));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  const at = (i: number, dy = 0): [number, number, number] => [CYCLE_PTS[i].x, mapY(CYCLE_PTS[i].y) + dy, CYCLE_PTS[i].z + 0.05];
  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshPhysicalMaterial roughness={0.3} clearcoat={0.8} emissive="#ffffff" emissiveIntensity={0.05} />
      </instancedMesh>
      <Label3D position={at(8, 0.12)} side="center" title="Daur hara ↻" sub="serasah → N·P·K → akar → daun" color="#4d7c0f" small />
    </group>
  );
};

/** Glowing frame around the horizon band the magnifier points at. */
const FocusFrame: React.FC<{ y0: number; y1: number }> = ({ y0, y1 }) => {
  const g = useRef<THREE.Group>(null);
  const cur = useRef({ y0, y1 });
  const t = 0.035;
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 6);
    cur.current.y0 += (y0 - cur.current.y0) * k;
    cur.current.y1 += (y1 - cur.current.y1) * k;
    const grp = g.current;
    if (!grp) return;
    const { y0: a, y1: b } = cur.current;
    const [top, bot, l, r] = grp.children;
    top.position.set(0, b, 0);
    bot.position.set(0, a, 0);
    l.position.set(-HX - 0.02, (a + b) / 2, 0);
    l.scale.y = b - a;
    r.position.set(HX + 0.02, (a + b) / 2, 0);
    r.scale.y = b - a;
  });
  const mat = <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.4} toneMapped={false} />;
  return (
    <group ref={g} position={[0, 0, DZ + 0.05]}>
      <mesh>
        <boxGeometry args={[DW + 0.08, t, t]} />
        {mat}
      </mesh>
      <mesh>
        <boxGeometry args={[DW + 0.08, t, t]} />
        {mat}
      </mesh>
      <mesh>
        <boxGeometry args={[t, 1, t]} />
        {mat}
      </mesh>
      <mesh>
        <boxGeometry args={[t, 1, t]} />
        {mat}
      </mesh>
    </group>
  );
};

/** Water ponding on the compacted surface (no infiltration). */
const Puddle: React.FC<{ on: boolean }> = ({ on }) => {
  const ref = useRef<THREE.Mesh>(null);
  const k = useRef(0);
  useFrame((_, dt) => {
    k.current += ((on ? 1 : 0) - k.current) * (1 - Math.exp(-dt * 1.5));
    if (ref.current) {
      ref.current.visible = k.current > 0.02;
      ref.current.scale.set(k.current, 1, k.current * 0.6);
    }
  });
  return (
    <mesh ref={ref} position={[-1.9, O_TOP + 0.04, 0.2]} receiveShadow>
      <cylinderGeometry args={[0.75, 0.75, 0.02, 40]} />
      <meshPhysicalMaterial color="#b9d3e3" transmission={0.85} roughness={0.02} thickness={0.05} ior={1.33} clearcoat={1} transparent opacity={0.6} />
    </mesh>
  );
};

/** Small mushroom fruiting bodies of the decomposer fungi on the litter. */
const Mushrooms: React.FC<{ items: Array<{ p: [number, number, number]; h: number; cap: number }>; live: Live; glow: boolean }> = ({ items, live, glow }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const k = Math.max(0, Math.min(1, (live.current.dekomposer - 0.3) / 0.6));
    g.current?.children.forEach((c) => c.scale.setScalar(Math.max(0.001, k)));
  });
  const capGeo = useMemo(() => new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), []);
  useEffect(() => () => capGeo.dispose(), [capGeo]);
  return (
    <group ref={g}>
      {items.map((m, i) => (
        <group key={i} position={m.p}>
          <mesh position={[0, m.h / 2, 0]} castShadow>
            <cylinderGeometry args={[m.cap * 0.16, m.cap * 0.24, m.h, 10]} />
            <meshPhysicalMaterial color="#ece2cf" roughness={0.65} sheen={0.6} sheenColor="#ffffff" />
          </mesh>
          <mesh geometry={capGeo} position={[0, m.h - m.cap * 0.1, 0]} scale={[m.cap, m.cap * 0.62, m.cap]} castShadow>
            <meshPhysicalMaterial color={i % 2 ? '#8b6446' : '#a07a52'} roughness={0.5} clearcoat={0.25} sheen={0.4} sheenColor="#e8d5b8" emissive={glow ? '#a855f7' : '#000000'} emissiveIntensity={glow ? 0.35 : 0} />
          </mesh>
          <mesh position={[0, m.h - m.cap * 0.1 - 0.001, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[m.cap * 0.97, 24]} />
            <meshStandardMaterial color="#d6c6a6" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
