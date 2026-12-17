import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash01 } from '../pbr/canvas';
import { usePbrSet } from '../pbr/pbrSets';
import { getLaneTexture, type LaneSpec } from '../pbr/printed';
import type { InstanceSpec } from '../InstancedParts';
import { PottedSeedlings } from './Plants';

type V3 = [number, number, number];

/* ------------------------------------------------------------ road lane */

/** Top of the asphalt (vehicles rest here). */
export const LANE_TOP_Y = 0.07;

/** One lane of a miniature road: concrete kerb base, asphalt, painted markings. */
export const Lane: React.FC<{ spec: LaneSpec; position: V3 }> = ({ spec, position }) => {
  const asphalt = usePbrSet('asphalt', [spec.lengthU / 1.4, spec.widthU / 1.4]);
  const paint = getLaneTexture(spec);
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[spec.lengthU + 0.18, 0.04, spec.widthU + 0.18]} />
        <meshStandardMaterial color="#c9c3b8" roughness={0.9} envMapIntensity={0.5} />
      </mesh>
      <mesh position={[0, 0.055, 0]} receiveShadow>
        <boxGeometry args={[spec.lengthU, 0.03, spec.widthU]} />
        <meshStandardMaterial {...asphalt} color="#9a9a9a" roughness={1} envMapIntensity={0.5} />
      </mesh>
      <mesh position={[0, LANE_TOP_Y + 0.0008, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[spec.lengthU, spec.widthU]} />
        <meshStandardMaterial
          map={paint}
          transparent
          depthWrite={false}
          roughness={0.75}
          envMapIntensity={0.5}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
    </group>
  );
};

/* ------------------------------------------------------------ garden */

/** Top of the artificial-grass display board. */
export const GRASS_TOP_Y = 0.06;

/** Grass-topped diorama board the garden beds stand on. */
export const GrassBoard: React.FC<{ width: number; depth: number; position?: V3 }> = ({
  width,
  depth,
  position = [0, 0, 0],
}) => {
  const grass = usePbrSet('grass', [width / 1.1, depth / 1.1]);
  return (
    <group position={position}>
      <mesh position={[0, GRASS_TOP_Y / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, GRASS_TOP_Y, depth]} />
        {/* sides: painted MDF; top: grass */}
        <meshStandardMaterial attach="material-0" color="#8a6e4f" roughness={0.85} />
        <meshStandardMaterial attach="material-1" color="#8a6e4f" roughness={0.85} />
        <meshStandardMaterial attach="material-2" {...grass} roughness={1} envMapIntensity={0.5} />
        <meshStandardMaterial attach="material-3" color="#8a6e4f" roughness={0.85} />
        <meshStandardMaterial attach="material-4" color="#8a6e4f" roughness={0.85} />
        <meshStandardMaterial attach="material-5" color="#8a6e4f" roughness={0.85} />
      </mesh>
    </group>
  );
};

const BED_H = 0.2;
const PLANK_T = 0.06;

/** Pot layout inside one 1 m² cell (fractions of the cell size). */
const CELL_LAYOUT: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-0.22, -0.18],
    [0.22, 0.18],
  ],
  3: [
    [-0.24, -0.2],
    [0.24, -0.2],
    [0, 0.22],
  ],
  4: [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0.22],
    [0.22, 0.22],
  ],
};

/**
 * Raised garden bed (bedengan) of `cells` × 1 m², divided by jute twine on
 * bamboo pegs, with `potsPerCell` potted seedlings in every metre. When
 * `focusFirst`, the first metre is framed in orange and the others fade.
 */
export const GardenBed: React.FC<{
  cells: number;
  cell: number;
  potsPerCell: number;
  position: V3;
  focusFirst?: boolean;
  seed?: number;
}> = ({ cells, cell, potsPerCell, position, focusFirst = false, seed = 1 }) => {
  const length = cells * cell;
  const wood = usePbrSet('rough_wood', [1.4, 0.25]);
  const soil = usePbrSet('potting_soil', [length / 1.1, cell / 1.1]);

  const { focusPots, otherPots } = useMemo(() => {
    const focus: InstanceSpec[] = [];
    const other: InstanceSpec[] = [];
    const layout = CELL_LAYOUT[potsPerCell] ?? CELL_LAYOUT[1];
    for (let c = 0; c < cells; c++) {
      const cx = -length / 2 + (c + 0.5) * cell;
      layout.forEach(([fx, fz], k) => {
        const i = c * 10 + k;
        const spec: InstanceSpec = {
          x: cx + fx * cell + (hash01(i, seed) - 0.5) * 0.04,
          y: BED_H - 0.02,
          z: fz * cell + (hash01(i, seed + 3) - 0.5) * 0.04,
          yaw: hash01(i, seed + 5) * Math.PI * 2,
          scale: 0.92 + hash01(i, seed + 7) * 0.1,
        };
        (c === 0 || !focusFirst ? focus : other).push(spec);
      });
    }
    return { focusPots: focus, otherPots: other };
  }, [cells, cell, potsPerCell, length, focusFirst, seed]);

  const planks: { pos: V3; size: V3 }[] = [
    { pos: [0, BED_H / 2, cell / 2 + PLANK_T / 2], size: [length + PLANK_T * 2, BED_H, PLANK_T] },
    { pos: [0, BED_H / 2, -cell / 2 - PLANK_T / 2], size: [length + PLANK_T * 2, BED_H, PLANK_T] },
    { pos: [length / 2 + PLANK_T / 2, BED_H / 2, 0], size: [PLANK_T, BED_H, cell] },
    { pos: [-length / 2 - PLANK_T / 2, BED_H / 2, 0], size: [PLANK_T, BED_H, cell] },
  ];
  const twineY = BED_H + 0.012;
  const zEdge = cell / 2 + PLANK_T + 0.02;
  const frame = '#f59e0b';

  return (
    <group position={position}>
      {planks.map((p, k) => (
        <mesh key={k} position={p.pos} castShadow receiveShadow>
          <boxGeometry args={p.size} />
          <meshStandardMaterial {...wood} color="#c9a27a" roughness={1} envMapIntensity={0.5} />
        </mesh>
      ))}
      <mesh position={[0, (BED_H - 0.02) / 2, 0]} receiveShadow>
        <boxGeometry args={[length, BED_H - 0.02, cell]} />
        <meshStandardMaterial {...soil} roughness={1} envMapIntensity={0.4} />
      </mesh>

      {/* jute twine on bamboo pegs every metre */}
      {Array.from({ length: cells - 1 }, (_, k) => {
        const x = -length / 2 + (k + 1) * cell;
        return (
          <group key={k} position={[x, 0, 0]}>
            <mesh position={[0, twineY, 0]} rotation-x={Math.PI / 2} castShadow>
              <cylinderGeometry args={[0.008, 0.008, zEdge * 2, 6]} />
              <meshStandardMaterial color="#d8c6a0" roughness={0.9} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[0, BED_H - 0.02, s * zEdge]} castShadow>
                <cylinderGeometry args={[0.018, 0.016, 0.12, 8]} />
                <meshStandardMaterial color="#c9b073" roughness={0.6} />
              </mesh>
            ))}
          </group>
        );
      })}

      {focusFirst && (
        <group position={[-length / 2 + cell / 2, twineY + 0.012, 0]}>
          {[
            { p: [0, 0, cell / 2 - 0.03] as V3, r: [0, 0, Math.PI / 2] as V3, l: cell - 0.04 },
            { p: [0, 0, -cell / 2 + 0.03] as V3, r: [0, 0, Math.PI / 2] as V3, l: cell - 0.04 },
            { p: [cell / 2 - 0.03, 0, 0] as V3, r: [Math.PI / 2, 0, 0] as V3, l: cell - 0.04 },
            { p: [-cell / 2 + 0.03, 0, 0] as V3, r: [Math.PI / 2, 0, 0] as V3, l: cell - 0.04 },
          ].map((s, k) => (
            <mesh key={k} position={s.p} rotation={s.r}>
              <cylinderGeometry args={[0.014, 0.014, s.l, 8]} />
              <meshStandardMaterial color={frame} emissive={new THREE.Color(frame)} emissiveIntensity={0.35} roughness={0.6} />
            </mesh>
          ))}
        </group>
      )}

      <PottedSeedlings kind="mango" items={focusPots} />
      {otherPots.length > 0 && <PottedSeedlings kind="mango" items={otherPots} dim />}
    </group>
  );
};
