import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Label3D } from '../../Label3D';
import { SoilColumn, type SoilLayer } from '../../soil/SoilColumn';
import { LeafLitter, Plant, Rock } from '../../soil/Organic';
import { Earthworm } from '../../soil/Fauna';
import { GrassField } from '../../soil/Grass';
import { GroundWater, RainCloud, WetFront, useLevel } from '../../soil/Weather';
import { mulberry32 } from '../../soil/noise';
import { House } from './House';
import { setPembentukan } from '../../../../store/pembentukanStore';
import { FUNCTIONS, type FunctionId } from '../../../../science/composition';
import { useFrame } from '@react-three/fiber';

/* ============================================================================
 * Living soil block for Modul 1A — the four functions of soil:
 *  1 plants & roots (nutrients), 2 habitat (earthworm in its biopore),
 *  3 water storage & filtering (rain → infiltration front → groundwater),
 *  4 support for ecosystems & people (house on foundation piles).
 * ========================================================================== */

const LAYERS: SoilLayer[] = [
  { id: 'O', tex: 'horizon_o', thickness: 0.2, topTex: 'horizon_a', wave: 0.05 },
  { id: 'A', tex: 'horizon_a', thickness: 0.95, wave: 0.08 },
  { id: 'B', tex: 'horizon_b', thickness: 0.9, wave: 0.1 },
  { id: 'C', tex: 'horizon_c', thickness: 0.65 },
];
const W = 5;
const D = 2.6;
const TOP = LAYERS.reduce((a, l) => a + l.thickness, 0);
const FRONT = D / 2;
const HOUSE: [number, number] = [1.6, FRONT - 0.62];

export const FunctionBlock: React.FC<{ position: [number, number, number]; active: FunctionId | null; raining: boolean }> = ({ position, active, raining }) => {
  const wet = useLevel(raining ? 1 : 0, 0.35);
  const [wetNow, setWetNow] = React.useState(0);
  useFrame(() => {
    const v = Math.round(wet.current * 20) / 20;
    if (v !== wetNow) setWetNow(v);
  });
  const dim = (id: FunctionId) => !!active && active !== id;
  const wormPath = useMemo(
    () => [new THREE.Vector3(-2.1, TOP - 0.5, FRONT + 0.03), new THREE.Vector3(-1.55, TOP - 0.72, FRONT + 0.03), new THREE.Vector3(-0.95, TOP - 0.62, FRONT + 0.03), new THREE.Vector3(-0.45, TOP - 0.9, FRONT + 0.03)],
    [],
  );
  const tunnel = useMemo(() => new THREE.CatmullRomCurve3([new THREE.Vector3(-2.3, TOP - 0.05, 0), ...wormPath.map((p) => new THREE.Vector3(p.x, p.y, 0)), new THREE.Vector3(-0.2, TOP - 1.05, 0)]), [wormPath]);
  const pebbles = useMemo(() => {
    const r = mulberry32(77);
    return Array.from({ length: 16 }, (_, i) => ({ x: (r() - 0.5) * (W - 0.4), y: 0.08 + r() * (LAYERS[3].thickness - 0.15), s: 0.07 + r() * 0.09, seed: i }));
  }, []);
  return (
    <group position={position}>
      <SoilColumn layers={LAYERS} width={W} depth={D} seed={8} animate={false} />
      {/* rock fragments of the C horizon breaking out of the cut face */}
      {pebbles.map((p) => (
        <Rock key={p.seed} position={[p.x, p.y, FRONT - p.s * 0.35]} radius={p.s} seed={p.seed + 50} tex="horizon_c" lumpy={0.35} />
      ))}
      <GrassField width={W - 0.06} depth={D - 0.06} y={TOP + 0.03} wet={wetNow} exclude={[[HOUSE[0] - 0.68, HOUSE[1] - 0.52, HOUSE[0] + 0.68, HOUSE[1] + 0.95]]} />
      <LeafLitter area={[W - 0.6, D - 0.6]} y={TOP + 0.05} count={10} seed={3} />

      {/* 1 — plants & roots exposed on the cut face */}
      <group visible={!dim('tumbuh')}>
        <Plant position={[-1.45, TOP, FRONT - 0.06]} height={1.5} rootDepth={1.3} rootSpread={0.62} rootZ={0.085} seed={4} />
        <Plant position={[-0.35, TOP, -0.2]} height={1.05} rootDepth={0.9} showRoots={false} seed={9} />
        <Plant position={[0.55, TOP, 0.55]} height={0.75} rootDepth={0.6} rootZ={FRONT - 0.55 + 0.085} seed={12} />
      </group>

      {/* 2 — habitat: earthworm in its burrow (biopore) */}
      <group visible={!dim('habitat')}>
        <mesh position={[0, 0, FRONT + 0.006]} scale={[1, 1, 0.12]}>
          <tubeGeometry args={[tunnel, 60, 0.075, 8, false]} />
          <meshStandardMaterial color="#1a100a" roughness={1} />
        </mesh>
        <Earthworm path={wormPath} length={0.82} radius={0.05} speed={0.1} />
      </group>

      {/* 3 — water: rain, wetting front, groundwater */}
      <group visible={!dim('air')}>
        <RainCloud area={[W + 0.4, D + 0.2]} cloudY={TOP + 1.85} surface={TOP + 0.03} intensity={raining ? 1.2 : 0} />
        <WetFront width={W - 0.02} z={FRONT + 0.004} top={TOP - 0.01} maxDepth={TOP - LAYERS[3].thickness * 0.55} raining={raining} />
        <GroundWater width={W - 0.02} z={FRONT + 0.005} bottom={0.02} level={LAYERS[3].thickness * 0.45} rise={0.38} raining={raining} />
      </group>

      {/* 4 — house on foundation piles */}
      <group visible={!dim('penopang')} position={[HOUSE[0], TOP + 0.01, HOUSE[1]]}>
        <House pileDepth={1.0} frontZ={FRONT - HOUSE[1] - 0.06} />
      </group>

      {FUNCTIONS.map((f, i) => {
        const pos: Array<[number, number, number]> = [
          [-1.45, TOP + 1.75, FRONT],
          [-2.35, TOP - 0.62, FRONT + 0.1],
          [-W / 2, LAYERS[3].thickness * 0.4, FRONT + 0.1],
          [HOUSE[0], TOP + 1.35, HOUSE[1]],
        ];
        return (
          <Label3D
            key={f.id}
            position={pos[i]}
            side={i === 1 || i === 2 ? 'left' : 'center'}
            title={`${f.no}. ${f.label}`}
            sub={i === 2 ? (raining ? 'Hujan meresap → air tanah naik' : 'Air tanah tersimpan di pori') : undefined}
            color={active === f.id ? '#b45309' : '#334155'}
            active={active === f.id}
            onClick={() => setPembentukan(active === f.id ? { fn: null } : f.id === 'air' ? { fn: f.id, rain: true } : { fn: f.id })}
            small
          />
        );
      })}
    </group>
  );
};
