import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SoilMaterial } from '../../textures';
import { SoilColumn, type SoilLayer } from '../../soil/SoilColumn';
import { Plant, Rock, rockGeometry } from '../../soil/Organic';
import { Earthworm } from '../../soil/Fauna';
import { mulberry32 } from '../../soil/noise';
import { Label3D } from '../../Label3D';
import { HORIZONS, type HorizonId } from '../../../../science/horizons';
import { HORIZON_PROFILE } from '../../../../science/organisms';
import { rootPath, rootsByBand, type RootSpec } from './geo';
import { Scatter, type ScatterItem } from './Scatter';
import { GrassTufts, LITTER_TINTS, LitterLeaves, Tree } from './Vegetation';

/* ============================================================================
 * Modul 2A monolith: O-A-B-C-R soil profile with vegetation, roots exposed on
 * the cut face (split per horizon so the exploded view pulls them apart) and
 * 3D detail per horizon (litter, crumbs & pores, iron mottles, rock
 * fragments, fractured bedrock).
 * ========================================================================== */

export const PROFILE: Array<{ id: HorizonId; t: number; wave: number }> = [
  { id: 'O', t: 0.34, wave: 0.04 },
  { id: 'A', t: 1.1, wave: 0.08 },
  { id: 'B', t: 1.25, wave: 0.1 },
  { id: 'C', t: 1.0, wave: 0.12 },
  { id: 'R', t: 1.0, wave: 0 },
];
export const TOTAL = PROFILE.reduce((a, l) => a + l.t, 0);
export const EXPLODE_GAP = 0.55;
/** band tops from the surface down, then the base */
export const BOUNDS = PROFILE.reduce<number[]>((acc, l) => [...acc, acc[acc.length - 1] - l.t], [TOTAL]);

export function bandMid(i: number, explode: boolean) {
  return (BOUNDS[i] + BOUNDS[i + 1]) / 2 + (explode ? EXPLODE_GAP * (PROFILE.length - 1 - i) : 0);
}

export interface MonolithProps {
  width?: number;
  depth?: number;
  explode?: boolean;
  highlight?: HorizonId | null;
  dimOthers?: boolean;
  onPick?: (id: HorizonId) => void;
  roots?: boolean;
  labels?: 'full' | 'short' | 'none';
  ruler?: boolean;
  seed?: number;
}

export const Monolith: React.FC<MonolithProps> = ({ width: W = 6.4, depth: D = 3, explode = false, highlight = null, dimOthers = false, onPick, roots = true, labels = 'full', ruler = false, seed = 21 }) => {
  const layers: SoilLayer[] = useMemo(
    () =>
      PROFILE.map((p, i) => ({
        id: p.id,
        tex: HORIZONS[i].tex,
        thickness: p.t,
        wave: p.wave,
        topTex: i === 0 ? 'litter_top' : undefined,
        roughness: p.id === 'R' ? 0.85 : 1,
      })),
    [],
  );
  const bands = useRef<Array<THREE.Group | null>>([]);
  const ex = useRef(explode ? EXPLODE_GAP : 0);
  useFrame((_, dt) => {
    const target = explode ? EXPLODE_GAP : 0;
    ex.current += (target - ex.current) * (1 - Math.exp(-dt * 5));
    bands.current.forEach((g, i) => {
      if (g) g.position.y = ex.current * (PROFILE.length - 1 - i);
    });
  });
  const T = TOTAL;
  const zf = D / 2;
  const treeX = -W * 0.26;

  // ------------------------------------------------------------- roots ---
  const rootGeoms = useMemo(() => {
    const r = mulberry32(seed);
    const z = zf + 0.012;
    const specs: RootSpec[] = [];
    const tapLen = PROFILE[0].t + PROFILE[1].t + PROFILE[2].t * 0.85;
    const tap = rootPath(new THREE.Vector3(treeX, T + 0.02, z), new THREE.Vector3(0.04, -1, 0), tapLen, seed, 0.1, 10, 0.004);
    specs.push({ pts: tap, r0: 0.085, r1: 0.022 });
    const tapCurve = new THREE.CatmullRomCurve3(tap);
    const lateralAt = [0.08, 0.16, 0.26, 0.36, 0.48, 0.6, 0.72];
    lateralAt.forEach((u, i) => {
      const s = tapCurve.getPoint(u);
      const side = i % 2 === 0 ? 1 : -1;
      const len = (u < 0.5 ? 0.9 : 0.6) + r() * 0.5;
      specs.push({ pts: rootPath(s, new THREE.Vector3(side, -0.35 - r() * 0.35, 0), len, seed + i * 7, 0.22, 7, 0.01), r0: u < 0.5 ? 0.04 : 0.03, r1: 0.008 });
    });
    // one fine root just reaching into C, nothing reaches R
    const deep = tapCurve.getPoint(0.9);
    specs.push({ pts: rootPath(deep, new THREE.Vector3(0.25, -1, 0), 0.62, seed + 99, 0.15, 6, 0.004), r0: 0.016, r1: 0.005 });
    // herbaceous plants: fibrous roots in O + A
    const herbX = [W * 0.04, W * 0.2, W * 0.34];
    herbX.forEach((x, h) => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 8 - 0.5) * 2;
        const len = (PROFILE[0].t + PROFILE[1].t) * (0.35 + r() * 0.6);
        specs.push({ pts: rootPath(new THREE.Vector3(x, T, z), new THREE.Vector3(a * 0.8, -1, 0), len, seed + 200 + h * 20 + i, 0.35, 7, 0.01), r0: 0.017, r1: 0.006 });
      }
    });
    // grass: short hair roots in O / upper A
    [-W * 0.45, -W * 0.08, W * 0.12, W * 0.42].forEach((x, g) => {
      for (let i = 0; i < 5; i++) specs.push({ pts: rootPath(new THREE.Vector3(x + (i - 2) * 0.05, T, z), new THREE.Vector3((i - 2) * 0.3, -1, 0), 0.25 + r() * 0.4, seed + 400 + g * 10 + i, 0.4, 5, 0.006), r0: 0.009, r1: 0.004 });
    });
    return rootsByBand(specs, BOUNDS);
  }, [seed, W, zf, T, treeX]);
  useEffect(() => () => rootGeoms.forEach((g) => g?.dispose()), [rootGeoms]);

  // ------------------------------------------------------------ details ---
  const det = useMemo(() => {
    const r = mulberry32(seed + 5);
    const xIn = () => (r() - 0.5) * (W - 0.3);
    const inBand = (i: number, pad = 0.06) => BOUNDS[i + 1] + pad + r() * (PROFILE[i].t - pad * 2);
    // O: leaf fragments on the cut face + on top
    const oFace: ScatterItem[] = Array.from({ length: 34 }, () => ({ p: [xIn(), inBand(0, 0.04), zf + 0.012], r: [0.2 + (r() - 0.5) * 0.4, (r() - 0.5) * 0.6, r() * Math.PI * 2], s: 0.55 + r() * 0.5, c: LITTER_TINTS[Math.floor(r() * 5)] }));
    const oTop: ScatterItem[] = Array.from({ length: 70 }, () => ({ p: [xIn(), T + 0.035, (r() - 0.5) * (D - 0.3)], r: [-Math.PI / 2 + (r() - 0.5) * 0.3, 0, r() * Math.PI * 2], s: 0.8 + r() * 0.6, c: LITTER_TINTS[Math.floor(r() * 5)] }));
    const twigs = Array.from({ length: 7 }, (_, i) => ({ p: [xIn(), i < 3 ? inBand(0, 0.08) : T + 0.04, i < 3 ? zf + 0.02 : (r() - 0.5) * (D - 0.6)] as [number, number, number], rot: r() * Math.PI, len: 0.35 + r() * 0.4 }));
    // A: crumbs + pores
    const crumbs: ScatterItem[] = Array.from({ length: 46 }, () => ({ p: [xIn(), inBand(1), zf - 0.01], r: [r() * 3, r() * 3, r() * 3], s: 0.035 + r() * 0.05 }));
    const pores: ScatterItem[] = Array.from({ length: 34 }, () => {
      const s = 0.022 + r() * 0.035;
      return { p: [xIn(), inBand(1), zf + 0.002], r: [0, 0, r() * 3], s: [s * (1 + r()), s, 0.01] };
    });
    // B: iron mottles + clay films
    const mottles: ScatterItem[] = Array.from({ length: 44 }, () => ({ p: [xIn(), inBand(2), zf + 0.002], r: [0, 0, r() * 3], s: [0.035 + r() * 0.06, 0.025 + r() * 0.04, 0.006], c: ['#f0a070', '#d98a55', '#e8b080', '#c9774a'][Math.floor(r() * 4)] }));
    const clay: ScatterItem[] = Array.from({ length: 8 }, () => ({ p: [xIn(), inBand(2), zf + 0.003], r: [0, 0, (r() - 0.5) * 0.6], s: [0.12 + r() * 0.1, 0.018 + r() * 0.012, 0.006] }));
    // C: rock fragments protruding from the face
    const frags = Array.from({ length: 13 }, (_, i) => {
      const rad = 0.1 + r() * 0.17;
      return { p: [xIn() * 0.97, inBand(3, rad * 0.6), zf - rad * 0.2] as [number, number, number], rad, seed: i + 50, tex: (i % 3 === 0 ? 'bedrock_r' : 'horizon_c') as 'bedrock_r' | 'horizon_c' };
    });
    // R: fractures
    const cracks = Array.from({ length: 6 }, (_, i) => {
      const pts: THREE.Vector3[] = [];
      const vertical = i % 2 === 0;
      let x = -W / 2 + 0.3 + (i / 5) * (W - 0.6);
      let y = vertical ? BOUNDS[4] - 0.02 : BOUNDS[5] + 0.2 + r() * 0.6;
      if (!vertical) x = -W / 2 + 0.1 + r() * W * 0.4;
      pts.push(new THREE.Vector3(x, y, zf + 0.004));
      for (let k = 0; k < 4; k++) {
        if (vertical) {
          x += (r() - 0.5) * 0.25;
          y -= PROFILE[4].t / 4.2;
        } else {
          x += 0.35 + r() * 0.3;
          y += (r() - 0.5) * 0.18;
        }
        pts.push(new THREE.Vector3(x, Math.max(BOUNDS[5] + 0.03, y), zf + 0.004));
      }
      return new THREE.CatmullRomCurve3(pts);
    });
    // R: angular joint blocks just proud of the face
    const blocks = Array.from({ length: 5 }, (_, i) => ({ p: [-W / 2 + 0.6 + i * (W - 1.2) / 4 + (r() - 0.5) * 0.3, BOUNDS[5] + 0.25 + r() * 0.5, zf - 0.04] as [number, number, number], r: [r() * 0.4, r() * 3, r() * 0.4] as [number, number, number], s: [0.3 + r() * 0.15, 0.2 + r() * 0.1, 0.16] as [number, number, number] }));
    return { oFace, oTop, twigs, crumbs, pores, mottles, clay, frags, cracks, blocks };
  }, [seed, W, D, zf, T]);
  const crumbGeom = useMemo(() => rockGeometry(1, 7, 0.45, 2, 0.8), []);
  const blockGeom = useMemo(() => rockGeometry(1, 13, 0.18, 1, 0.8), []);
  const sphere = useMemo(() => new THREE.SphereGeometry(1, 14, 10), []);
  useEffect(
    () => () => {
      crumbGeom.dispose();
      blockGeom.dispose();
      sphere.dispose();
    },
    [crumbGeom, blockGeom, sphere],
  );
  const wormPath = useMemo(() => {
    const y0 = BOUNDS[1] - 0.25;
    return [new THREE.Vector3(W * 0.08, y0, zf + 0.04), new THREE.Vector3(W * 0.16, y0 - 0.18, zf + 0.04), new THREE.Vector3(W * 0.25, y0 - 0.1, zf + 0.04), new THREE.Vector3(W * 0.33, y0 - 0.35, zf + 0.04), new THREE.Vector3(W * 0.4, y0 - 0.55, zf + 0.04)];
  }, [W, zf]);

  const rootMat = <SoilMaterial tex="root_bark" repeat={[1, 3]} color="#f0dcc0" roughness={0.9} />;
  const rootMatDeep = <SoilMaterial tex="root_bark" repeat={[1, 3]} color="#8f6a48" roughness={0.85} />;
  const lbl = (i: number) => {
    if (labels === 'none' || (labels === 'short' && i > 1)) return null;
    const h = HORIZONS[i];
    const local = (BOUNDS[i] + BOUNDS[i + 1]) / 2;
    return (
      <Label3D
        position={[W / 2 + 0.04, local, zf]}
        title={labels === 'full' ? `${h.name} · ${h.alias}` : h.name}
        sub={labels === 'full' ? HORIZON_PROFILE[h.id].depth : undefined}
        color={h.ui}
        active={highlight === h.id}
        onClick={onPick ? () => onPick(h.id) : undefined}
        small={labels !== 'full'}
      />
    );
  };

  return (
    <group>
      <SoilColumn layers={layers} width={W} depth={D} explode={explode ? EXPLODE_GAP : 0} highlight={highlight} dimOthers={dimOthers} onPick={onPick ? (id) => onPick(id as HorizonId) : undefined} seed={seed} />

      {/* O — vegetation, litter, twigs */}
      <group ref={(g) => (bands.current[0] = g)}>
        <Tree position={[treeX, T - 0.04, zf - 0.32]} seed={seed} />
        <Plant position={[W * 0.04, T, zf - 0.12]} height={0.85} showRoots={false} seed={3} leaves={6} />
        <Plant position={[W * 0.2, T, zf - 0.16]} height={1.05} showRoots={false} seed={8} leaves={7} />
        <Plant position={[W * 0.34, T, zf - 0.12]} height={0.75} showRoots={false} seed={12} leaves={6} />
        <Plant position={[W * 0.1, T, -D * 0.25]} height={0.9} showRoots={false} seed={5} />
        <GrassTufts
          spots={[
            [-W * 0.45, T, zf - 0.1],
            [-W * 0.08, T, zf - 0.1],
            [W * 0.12, T, zf - 0.08],
            [W * 0.42, T, zf - 0.1],
            [-W * 0.38, T, -0.6],
            [-W * 0.02, T, 0.2],
            [W * 0.28, T, -0.8],
            [W * 0.44, T, 0.4],
            [-W * 0.18, T, -1.0],
          ]}
        />
        <LitterLeaves items={det.oTop} size={0.2} />
        <LitterLeaves items={det.oFace} size={0.15} />
        {det.twigs.map((t, i) => (
          <mesh key={i} position={t.p} rotation={t.p[2] > zf ? [0, 0, Math.PI / 2 + (t.rot - 1.5) * 0.3] : [Math.PI / 2, 0, t.rot]} castShadow>
            <cylinderGeometry args={[0.014, 0.02, t.len, 6]} />
            <SoilMaterial tex="root_bark" repeat={[0.3, 1]} color="#6b4a2e" />
          </mesh>
        ))}
        {roots && rootGeoms[0] && <mesh geometry={rootGeoms[0]} castShadow>{rootMat}</mesh>}
        {lbl(0)}
      </group>

      {/* A — crumbs, pores, earthworm */}
      <group ref={(g) => (bands.current[1] = g)}>
        <Scatter geometry={crumbGeom} items={det.crumbs}>
          <SoilMaterial tex="horizon_a" color="#d9c2a6" />
        </Scatter>
        <Scatter geometry={sphere} items={det.pores} castShadow={false}>
          <meshStandardMaterial color="#120b06" roughness={1} />
        </Scatter>
        <Earthworm path={wormPath} length={0.62} radius={0.035} speed={0.08} />
        {roots && rootGeoms[1] && <mesh geometry={rootGeoms[1]} castShadow>{rootMat}</mesh>}
        {lbl(1)}
      </group>

      {/* B — iron mottles & clay films, taproot anchor */}
      <group ref={(g) => (bands.current[2] = g)}>
        <Scatter geometry={crumbGeom} items={det.mottles} castShadow={false}>
          <SoilMaterial tex="terra_rossa" roughness={0.95} normalScale={0.5} />
        </Scatter>
        <Scatter geometry={sphere} items={det.clay} castShadow={false}>
          <SoilMaterial tex="clay" color="#d8c6b4" roughness={0.55} />
        </Scatter>
        {roots && rootGeoms[2] && <mesh geometry={rootGeoms[2]} castShadow>{rootMatDeep}</mesh>}
        {lbl(2)}
      </group>

      {/* C — weathered rock fragments */}
      <group ref={(g) => (bands.current[3] = g)}>
        {det.frags.map((f) => (
          <Rock key={f.seed} position={f.p} radius={f.rad} seed={f.seed} tex={f.tex} lumpy={0.38} squash={0.7} color={f.tex === 'horizon_c' ? '#e5ddd0' : '#ffffff'} />
        ))}
        {roots && rootGeoms[3] && <mesh geometry={rootGeoms[3]} castShadow>{rootMatDeep}</mesh>}
        {lbl(3)}
      </group>

      {/* R — fractured solid bedrock */}
      <group ref={(g) => (bands.current[4] = g)}>
        {det.cracks.map((c, i) => (
          <mesh key={i} scale={[1, 1, 0.35]} position={[0, 0, zf * 0.65]}>
            <tubeGeometry args={[c, 48, 0.0065, 5, false]} />
            <meshStandardMaterial color="#2a2826" roughness={1} />
          </mesh>
        ))}
        {det.blocks.map((b, i) => (
          <mesh key={i} geometry={blockGeom} position={b.p} rotation={b.r} scale={b.s} castShadow receiveShadow>
            <SoilMaterial tex="bedrock_r" color="#e4e5e6" roughness={0.8} />
          </mesh>
        ))}
        {lbl(4)}
      </group>

      {ruler && <DepthRuler x={-W / 2 - 0.4} z={zf} visible={!explode} />}
    </group>
  );
};

/** Ruler with the typical depth of each horizon boundary. */
const DepthRuler: React.FC<{ x: number; z: number; visible: boolean }> = ({ x, z, visible }) => {
  const marks = ['0 cm', '5 cm', '30 cm', '90 cm', '150 cm'];
  return (
    <group position={[x, 0, z]} visible={visible}>
      <mesh position={[0, TOTAL / 2, 0]} castShadow>
        <boxGeometry args={[0.05, TOTAL, 0.05]} />
        <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.6} />
      </mesh>
      {marks.map((m, i) => (
        <group key={m} position={[0, BOUNDS[i], 0]}>
          <mesh position={[0.1, 0, 0]}>
            <boxGeometry args={[0.2, 0.022, 0.035]} />
            <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.6} />
          </mesh>
          <Label3D position={[-0.05, 0, 0]} side="left" title={m} color="#334155" small />
        </group>
      ))}
    </group>
  );
};
