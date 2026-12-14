import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SceneCamera } from '../Viewport';
import { Label3D } from '../Label3D';
import { Plant, Rain } from '../soil/Organic';
import { mulberry32 } from '../soil/noise';
import type { TexId } from '../textures';
import { DND_TYPE, konservasiStore, placeAt, removePlacement, setKonservasi, setPupuk, toggleTool, useKonservasi, usePlan, type Placement } from '../../../store/konservasiStore';
import { MONTH_NAMES, SCENARIOS, TOOLS, cumulativeLoss, derive, fmt, isRainy, lossToMm, rainAt, resp, stateAt, type PlaceTool, type ScenarioId, type ToggleTool, type ToolId } from '../../../science/conservation';
import { TerrainBlock, type TerrainLook } from './konservasi/Terrain';
import { DRAIN_X, HALF_D, HALF_W, PLOT_D, PLOT_W, PUDDLES, aBottomY, surfaceY, type Shape } from './konservasi/heightmap';
import { BioporiHole, CoverPatch, DrainChannel, FaceWorms, GhostCursor, Greywater, LegumeRow, MulchStraws, PhMeter, PlasticLitter, Puddles, SceneryRocks, SedimentFan, SedimentFlow, TOOL_RADIUS, WormSpot } from './konservasi/Props';

/* ============================================================================
 * Modul 4 — Studio Restorasi & Konservasi Tanah Berkelanjutan (TP 8)
 * A cut-away land plot per problem scenario. Students drop interventions on
 * it (click a tool, then click the land — or drag a tool onto the canvas),
 * then run the 12-month time-lapse: terraces form, mulch/dolomite/compost
 * cover the surface, cover crops spread, puddles shrink, erosion stops,
 * earthworms appear and the soil darkens with humus.
 * ========================================================================== */

const RAIN_AREA: [number, number] = [PLOT_W, PLOT_D];
const RAIN_CENTER: [number, number, number] = [0, 0, 0];

/** Eased scalar that re-renders (quantised) only while it moves. */
function useEased(target: number, speed: number, quantum: number) {
  const cur = useRef(target);
  const [v, setV] = useState(target);
  const last = useRef(target);
  useFrame((_, dt) => {
    if (cur.current === target) return;
    cur.current += (target - cur.current) * (1 - Math.exp(-Math.min(dt, 0.1) * speed));
    if (Math.abs(target - cur.current) < quantum * 0.5) cur.current = target;
    const q = cur.current === target ? target : Math.round(cur.current / quantum) * quantum;
    if (q !== last.current) {
      last.current = q;
      setV(q);
    }
  });
  return v;
}

interface ScenarioLook {
  topTex: TexId;
  topTint: string;
  aTex: TexId;
  aTint: string;
  bTex: TexId;
  bTint?: string;
  cTex: TexId;
  cTint?: string;
  goodTex: TexId;
  aBase: number;
  muddy: string;
}

const LOOKS: Record<ScenarioId, ScenarioLook> = {
  lereng: { topTex: 'horizon_a', topTint: '#d8b896', aTex: 'horizon_a', aTint: '#ffffff', bTex: 'horizon_b', cTex: 'horizon_c', goodTex: 'horizon_o', aBase: 0.3, muddy: '#6e6150' },
  tandus: { topTex: 'hardpan', topTint: '#e8b88f', aTex: 'clay', aTint: '#e2b190', bTex: 'horizon_b', bTint: '#e7a774', cTex: 'horizon_c', goodTex: 'horizon_a', aBase: 0.34, muddy: '#77654f' },
  halaman: { topTex: 'hardpan', topTint: '#d4cdc2', aTex: 'silt', aTint: '#bdb09f', bTex: 'clay', bTint: '#cfb7a4', cTex: 'horizon_c', goodTex: 'horizon_a', aBase: 0.2, muddy: '#6c7472' },
};

const CROPS: Record<ScenarioId, Array<[number, number]>> = {
  lereng: [
    [-3.7, -1.2],
    [-3.2, 0.7],
    [-2.0, -0.4],
    [-1.1, 1.2],
    [-0.2, -1.4],
    [0.7, 0.3],
    [1.6, -0.9],
    [2.5, 1.0],
    [-1.6, 2.05],
  ],
  tandus: [
    [-3.6, -1.3],
    [-3.3, 1.2],
    [-2.6, -0.2],
    [0.2, -1.3],
    [-0.1, 0.0],
    [2.8, 0.9],
    [2.6, -1.6],
    [3.2, 0.1],
    [-2.3, 2.05],
  ],
  halaman: [
    [-3.8, 1.5],
    [-1.9, -1.6],
    [0.6, -1.6],
    [3.0, 1.2],
    [-3.3, 0.2],
  ],
};

export const KonservasiScene: React.FC = () => {
  const scenario = useKonservasi((s) => s.scenario);
  const month = useKonservasi((s) => s.month);
  const playing = useKonservasi((s) => s.playing);
  const rainManual = useKonservasi((s) => s.rain);
  const mode = useKonservasi((s) => s.mode);
  const placed = useKonservasi((s) => s.plans[s.scenario].placed);
  const plan = usePlan();
  const sc = SCENARIOS[scenario];
  const L = LOOKS[scenario];

  /* time-lapse driver: ≈ 1,1 s per month */
  const acc = useRef(0);
  useFrame((_, dt) => {
    const s = konservasiStore.get();
    if (!s.playing) return;
    acc.current += Math.min(dt, 0.1);
    if (acc.current < 1 / 15) return;
    const m = Math.min(12, s.month + acc.current / 1.1);
    acc.current = 0;
    setKonservasi({ month: m, playing: m < 12 });
  });

  const m = useEased(month, playing ? 8 : 2.2, 0.05);
  const st = useMemo(() => stateAt(scenario, plan, m), [scenario, plan, m]);
  const d = useMemo(() => derive(scenario, plan, m, st), [scenario, plan, m, st]);
  const cumLoss = useMemo(() => (scenario === 'lereng' ? cumulativeLoss(scenario, plan, m, 0.5) : 0), [scenario, plan, m]);
  const raining = rainManual || (playing && isRainy(month));

  const terr = useEased(scenario === 'lereng' && plan.toggles.terasering ? 1 : 0, 2.4, 1 / 30);
  const drain = useEased(plan.toggles.drainase ? 1 : 0, 2.6, 1 / 20);
  const q = (v: number, step: number) => Math.round(v / step) * step;
  const shape: Shape = useMemo(
    () => ({
      scenario,
      terr: scenario === 'lereng' ? terr : 0,
      drain,
      rill: scenario === 'lereng' ? q(0.09 * THREE.MathUtils.clamp(1 - st.erosionRes / 60, 0, 1), 0.015) : 0,
      aThick: q(L.aBase + 0.07 * (st.humus - sc.init.humus), 0.02),
      erodeUp: scenario === 'lereng' ? q(THREE.MathUtils.clamp(1 - st.erosionRes / 50, 0, 1), 0.1) : 0,
    }),
    [scenario, terr, drain, st.erosionRes, st.humus, L.aBase, sc.init.humus],
  );

  const humusGain = THREE.MathUtils.clamp((st.humus - sc.init.humus) / 2, 0, 1);
  const darkA = new THREE.Color(L.aTint).lerp(new THREE.Color('#6f5a48'), humusGain * 0.65).getStyle();
  const look: TerrainLook = {
    topTex: L.topTex,
    topTint: L.topTint,
    aTex: L.aTex,
    aTint: darkA,
    bTex: L.bTex,
    bTint: L.bTint,
    cTex: L.cTex,
    cTint: L.cTint,
    goodTex: L.goodTex,
    good: THREE.MathUtils.clamp((st.humus - sc.init.humus) / 1.6, 0, 1) * 0.92,
    compost: plan.toggles.kompos ? 0.85 * (1 - 0.75 * resp(m, 3)) : 0,
    dolomite: plan.toggles.dolomit ? 0.8 * (1 - resp(m, 1.5)) + 0.05 : 0,
    mulch: plan.toggles.mulsa ? 1 : 0,
    wet: raining ? (scenario === 'lereng' ? 0.2 + 0.5 * d.runoff : 0.3) : 0,
  };

  /* ---------------- interaction: click-to-place, erase, drag & drop -- */
  const meshRef = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState<THREE.Vector3 | null>(null);
  useEffect(() => {
    document.body.style.cursor = mode && hover ? (mode === 'hapus' ? 'not-allowed' : 'crosshair') : '';
  }, [mode, hover]);
  useEffect(() => () => void (document.body.style.cursor = ''), []);
  useEffect(() => {
    if (!mode) setHover(null);
  }, [mode]);

  const pick = (p: THREE.Vector3) => {
    const md = konservasiStore.get().mode;
    if (!md) return;
    if (md === 'hapus') {
      const near = placed.map((pl) => ({ pl, d: Math.hypot(pl.x - p.x, pl.z - p.z) })).sort((a, b) => a.d - b.d)[0];
      if (near && near.d < 0.7) removePlacement(near.pl.id);
      return;
    }
    placeAt(md, p.x, p.z);
  };
  const erase = mode === 'hapus' ? (id: string) => removePlacement(id) : undefined;

  const { gl, camera } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes(DND_TYPE)) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }
    };
    const drop = (e: DragEvent) => {
      const tool = e.dataTransfer?.getData(DND_TYPE) as ToolId | '';
      if (!tool || !(tool in TOOLS)) return;
      e.preventDefault();
      const info = TOOLS[tool];
      if (info.kind === 'toggle') return void toggleTool(tool as ToggleTool, true);
      if (info.kind === 'dose') return void (konservasiStore.get().plans[konservasiStore.get().scenario].pupuk === 0 && setPupuk(100));
      const rect = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, camera);
      const hit = meshRef.current ? rc.intersectObject(meshRef.current)[0] : undefined;
      if (hit && Math.abs(hit.point.x) < HALF_W - 0.2 && Math.abs(hit.point.z) < HALF_D - 0.2) placeAt(tool as PlaceTool, hit.point.x, hit.point.z);
    };
    el.addEventListener('dragover', over);
    el.addEventListener('drop', drop);
    return () => {
      el.removeEventListener('dragover', over);
      el.removeEventListener('drop', drop);
    };
  }, [gl, camera]);

  /* ---------------- derived visuals ---------------------------------- */
  const health = d.plantHealth;
  const vigor = Math.round((0.15 + 0.85 * health) * 20) / 20;
  const stress = Math.round(THREE.MathUtils.clamp(1 - d.scores.kimia / 70, 0, 1) * 10) / 10;
  const coverGrowth = resp(m, 3) * (0.5 + 0.5 * d.habitat);
  const legGrowth = 0.3 + 0.7 * resp(m, 2.5);
  const wormAct = THREE.MathUtils.clamp(d.habitat * (0.25 + resp(m, 2)), 0, 1);
  const faceWorms = st.organisms >= 18 ? Math.min(4, Math.floor(st.organisms / 20)) : 0;
  const fanSize = THREE.MathUtils.clamp(0.35 + (cumLoss / 90) * 0.65, 0, 1.2);
  const topY = scenario === 'lereng' ? surfaceY(shape, -HALF_W, 0) : surfaceY(shape, 0, 0);
  const meterX = -HALF_W + 0.55;
  const meterZ = HALF_D - 0.5;
  const aMid = (x: number) => (surfaceY(shape, x, HALF_D) + aBottomY(shape, x, HALF_D)) / 2;
  const bMid = (x: number) => aBottomY(shape, x, HALF_D) - 0.35;
  const mainPuddle = PUDDLES[scenario][0];
  const firstFrontBio = placed.find((p) => p.tool === 'biopori' && p.z > 0)?.id;
  const topsoilCm = sc.topsoilCm + 4 * (st.humus - sc.init.humus) - lossToMm(cumLoss) / 10;
  const monthIdx = Math.min(12, Math.round(m));

  return (
    <group>
      {scenario === 'lereng' ? <SceneCamera target={[-0.2, 1.7, 0.2]} dir={[0.3, 0.5, 1]} fit={[14.6, 8.4]} /> : <SceneCamera target={[-0.2, 1.0, 0.2]} dir={[0.28, 0.62, 1]} fit={[13.8, 7.4]} />}

      <TerrainBlock shape={shape} look={look} meshRef={meshRef} interactive={!!mode} onHover={setHover} onPick={pick} />

      {/* crops / weeds */}
      {CROPS[scenario]
        .filter(([x]) => !(plan.toggles.drainase && Math.abs(x - DRAIN_X) < 0.45))
        .map(([x, z], i) => {
          const front = z > HALF_D - 0.4;
          const weed = scenario === 'halaman';
          return (
            <Plant
              key={`${scenario}-${i}`}
              position={[x, surfaceY(shape, x, z), z]}
              height={weed ? 0.45 : scenario === 'lereng' ? 0.85 : 1.05}
              vigor={vigor}
              stress={stress}
              leaves={weed ? 5 : 7}
              seed={i * 3 + 5}
              showRoots={front}
              rootZ={front ? HALF_D + 0.03 - z : 0}
              rootDepth={0.3 + 0.5 * health}
              rootSpread={0.25 + 0.25 * health}
            />
          );
        })}
      <SceneryRocks scenario={scenario} shape={shape} />

      {/* area interventions */}
      <MulchStraws shape={shape} on={plan.toggles.mulsa} />
      <DrainChannel shape={shape} flowing={raining || (scenario === 'halaman' && plan.toggles.drainase) ? 1 : 0} />

      {/* placed interventions */}
      {placed.map((p, i) => (
        <PlacedItem key={p.id} p={p} index={i} shape={shape} growth={p.tool === 'cover' ? coverGrowth : legGrowth} vigor={vigor} wormAct={wormAct} onErase={erase} sectionLabel={p.id === firstFrontBio} />
      ))}
      {mode && hover && <GhostCursor p={hover} color={mode === 'hapus' ? '#dc2626' : TOOLS[mode].color} radius={TOOL_RADIUS[mode]} />}

      {/* water, erosion, pollution */}
      {PUDDLES[scenario].length > 0 && <Puddles shape={shape} extent={d.ponding} raining={raining} muddy={L.muddy} />}
      {raining && <Rain area={RAIN_AREA} top={scenario === 'lereng' ? 5.4 : 4.2} bottom={scenario === 'lereng' ? 0.9 : 1.3} intensity={Math.min(2.2, rainAt(month) / 200 + (rainManual ? 0.9 : 0))} center={RAIN_CENTER} />}
      {scenario === 'lereng' && (
        <>
          <SedimentFlow shape={shape} amount={THREE.MathUtils.clamp(d.soilLoss / 90, d.soilLoss > 1 ? 0.04 : 0, 1)} active={raining} />
          <SedimentFan size={fanSize} label={d.soilLoss > 5 ? 'Topsoil terbawa erosi' : 'Sedimen lama'} sub={`laju ${fmt(d.soilLoss, d.soilLoss < 10 ? 1 : 0)} t/ha/th`} />
        </>
      )}
      {scenario === 'halaman' && (
        <>
          <PlasticLitter shape={shape} present={!plan.toggles.sampah} />
          <Greywater shape={shape} foam={st.contamination / 70} filtered={plan.toggles.drainase} flowing={raining || playing || !plan.toggles.drainase} />
          {!plan.toggles.sampah && <Label3D position={[-1.4, topY + 0.6, -1.5]} side="center" title="Sampah plastik" sub="tidak terurai, menutup pori" color="#475569" small />}
          {st.contamination > 20 && <Label3D position={[3.0, topY + 0.95, -HALF_D + 0.2]} side="center" title="Air cucian berdeterjen" sub={plan.toggles.drainase ? 'disaring biofilter' : 'langsung ke tanah'} color="#7c3aed" small />}
        </>
      )}
      {mainPuddle && d.ponding > 0.2 && <Label3D position={[mainPuddle.x, surfaceY(shape, mainPuddle.x, mainPuddle.z) + 0.4, mainPuddle.z]} side="center" title="Genangan air" sub={`limpasan ± ${Math.round(d.runoff * 100)}% air hujan`} color="#0369a1" small />}

      {/* soil life in the cut face */}
      <FaceWorms shape={shape} count={faceWorms} activity={Math.max(0.2, d.habitat)} />

      {/* instruments & labels */}
      <PhMeter position={[meterX, surfaceY(shape, meterX, meterZ), meterZ]} pH={st.pH} label={`pH ${fmt(st.pH, 1)}`} />
      <Label3D position={[-HALF_W, aMid(-HALF_W), HALF_D]} side="left" title="Topsoil (Horizon A)" sub={`± ${fmt(Math.max(1, topsoilCm), 0)} cm · humus ${fmt(st.humus, 1)}%`} color="#5b3a1e" small />
      <Label3D position={[-HALF_W, bMid(-HALF_W), HALF_D]} side="left" title="Subsoil (Horizon B)" sub={scenario === 'halaman' ? 'padat' : undefined} color="#9a6a3a" small />
      {faceWorms > 0 && <Label3D position={[1.2, aMid(1.2) - 0.05, HALF_D + 0.05]} side="right" title="Cacing tanah" sub={`± ${d.worms} ekor/m²`} color="#be185d" small />}
      <Label3D position={[-HALF_W + 1.2, topY + 0.75, -HALF_D + 0.3]} side="center" title={`Bulan ${monthIdx} · ${MONTH_NAMES[monthIdx]}`} sub={`${raining ? 'Hujan · ' : ''}curah hujan ${rainAt(monthIdx)} mm/bln`} color={raining ? '#0369a1' : '#334155'} />
    </group>
  );
};

/* ---------------------------------------------------------------------- */

const PlacedItem: React.FC<{ p: Placement; index: number; shape: Shape; growth: number; vigor: number; wormAct: number; onErase?: (id: string) => void; sectionLabel: boolean }> = ({ p, index, shape, growth, vigor, wormAct, onErase, sectionLabel }) => {
  const click = onErase ? () => onErase(p.id) : undefined;
  const seed = useMemo(() => Math.floor(mulberry32(p.id.length * 97 + index)() * 1000), [p.id, index]);
  switch (p.tool) {
    case 'biopori':
      return <BioporiHole x={p.x} z={p.z} shape={shape} onClick={click} showSection={p.z > 0} label={sectionLabel} />;
    case 'cover':
      return <CoverPatch x={p.x} z={p.z} shape={shape} growth={growth} seed={seed} onClick={click} />;
    case 'legum':
      return <LegumeRow x={p.x} z={p.z} shape={shape} vigor={vigor} growth={growth} seed={seed} onClick={click} />;
    case 'cacing':
      return <WormSpot x={p.x} z={p.z} shape={shape} activity={wormAct} seed={seed} onClick={click} />;
  }
};
