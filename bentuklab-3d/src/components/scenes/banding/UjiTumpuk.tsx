import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SolidModel, solidDims } from '../../three/Solid3D';
import type { SolidId } from '../../../math/solids';
import { standHeight } from '../../../math/banding';
import type { FallenPiece, TowerPiece } from '../../../store/bandingStore';
import { TOWER_SIZE } from './actions';
import { PaperMat, Wood } from './rig';

/* ============================================================================
 * Uji Tumpuk: a square wooden base where the child builds a tower. Kubus,
 * balok and upright tabung stack; a kerucut can cap the tower; a bola (or
 * anything put on a cone's point) lands, wobbles and rolls off onto the
 * table beside the tower.
 * ========================================================================== */

export const TOWER_X = -1.0;
export const BASE_HALF = 0.85;
const DROP = 0.42;

const ease = (k: number) => k * k;

const Piece: React.FC<{ p: TowerPiece; y: number }> = ({ p, y }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    const t = (Date.now() - p.at) / 1000;
    let dy = 0;
    if (t < DROP) dy = 1.6 * (1 - ease(t / DROP));
    else if (t < DROP + 0.5) dy = Math.abs(Math.sin(((t - DROP) / 0.5) * Math.PI)) * 0.06 * (1 - (t - DROP) / 0.5);
    g.current.position.y = y + dy;
  });
  return (
    <group ref={g} position={[0, y, 0]} rotation={[0, p.yaw + (p.id === 'balok' ? 0 : 0.35), 0]}>
      <SolidModel kind={p.id} size={TOWER_SIZE} />
    </group>
  );
};

/** Where fallen piece number `slot` comes to rest. */
const restOf = (slot: number): [number, number] => {
  const col = slot % 3;
  const row = Math.floor(slot / 3) % 2;
  return [TOWER_X + 1.9 + col * 1.0 + row * 0.5, -0.55 + row * 1.05 - col * 0.12];
};

const Fallen: React.FC<{ f: FallenPiece }> = ({ f }) => {
  const g = useRef<THREE.Group>(null);
  const d = solidDims(f.id, TOWER_SIZE);
  const round = f.id === 'bola';
  const tumble = f.id === 'balok' ? -Math.PI : -Math.PI / 2;
  const lift = round || f.id === 'tabung' || f.id === 'kerucut' ? d.r : d.h / 2; // resting centre height (tabung lies down)
  const [rx, rz] = restOf(f.slot);
  // landing height: the top of the tower (cone tip already counted in `from`)
  const land = 0.08 + f.from + (round ? d.r : d.h / 2);
  useFrame(() => {
    if (!g.current) return;
    const t = (Date.now() - f.at) / 1000;
    let x = TOWER_X;
    let y = land;
    let z = 0;
    let rot = 0;
    if (t < DROP) {
      y = land + 1.6 * (1 - ease(t / DROP));
    } else if (t < DROP + 0.55) {
      // wobble on top, then start to tip
      const k = (t - DROP) / 0.55;
      x = TOWER_X + 0.35 * k * k;
      rot = -0.5 * k * k;
    } else if (t < DROP + 1.25) {
      // fall to the table in an arc
      const k = (t - DROP - 0.55) / 0.7;
      const x0 = TOWER_X + 0.35;
      const x1 = TOWER_X + BASE_HALF + 0.55;
      x = x0 + (x1 - x0) * k;
      y = land + (lift - land) * k * k + Math.sin(k * Math.PI) * 0.15;
      z = rz * 0.3 * k;
      rot = -0.5 - k * (round ? 2.5 : -tumble - 0.5);
    } else {
      // roll / tumble on the table to rest
      const k = Math.min(1, (t - DROP - 1.25) / (round ? 1.3 : 0.5));
      const e = 1 - Math.pow(1 - k, 2);
      const x0 = TOWER_X + BASE_HALF + 0.55;
      x = x0 + (rx - x0) * e;
      z = rz * 0.3 + (rz - rz * 0.3) * e;
      y = lift;
      rot = round ? -3 - (x - x0) / d.r : tumble;
    }
    g.current.position.set(x, y, z);
    g.current.rotation.set(0, 0, rot);
  });
  return (
    <group ref={g} position={[TOWER_X, land + 1.6, 0]}>
      <SolidModel kind={f.id} size={TOWER_SIZE} anchor="center" />
    </group>
  );
};

export const TowerArea: React.FC<{ tower: TowerPiece[]; fallen: FallenPiece[] }> = ({ tower, fallen }) => {
  let y = 0.08;
  const ys = tower.map((p) => {
    const at = y;
    y += standHeight(p.id as SolidId, TOWER_SIZE);
    return at;
  });
  return (
    <group>
      {/* wooden base with a paper square */}
      <mesh position={[TOWER_X, 0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[BASE_HALF * 2, 0.08, BASE_HALF * 2]} />
        <Wood repeat={[1, 1]} tint="#f0dcc2" />
      </mesh>
      <mesh position={[TOWER_X, 0.082, 0]} receiveShadow>
        <boxGeometry args={[BASE_HALF * 2 - 0.16, 0.004, BASE_HALF * 2 - 0.16]} />
        <PaperMat />
      </mesh>
      {tower.length === 0 && (
        <mesh position={[TOWER_X, 0.086, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.42, 0.5, 4, 1, Math.PI / 4]} />
          <meshBasicMaterial color="#db2777" transparent opacity={0.7} />
        </mesh>
      )}
      <group position={[TOWER_X, 0, 0]}>
        {tower.map((p, i) => (
          <Piece key={`${p.at}-${i}`} p={p} y={ys[i]} />
        ))}
      </group>
      {fallen.map((f) => (
        <Fallen key={`${f.at}-${f.slot}`} f={f} />
      ))}
    </group>
  );
};
