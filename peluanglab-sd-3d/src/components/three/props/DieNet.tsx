import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cached } from '../pbr/canvas';
import { getNetMatTexture, stickerFaceMaterial, type StickerFaceSpec } from '../pbr/diceTextures';
import { getEnamelMaterial } from '../pbr/materials';
import { flatExtrude, roundedRectShape, sheetGeometry } from './geometry';
import { SquareHalo, useHotspot } from './Hotspot';

/**
 * The die's net ("jaring-jaring") laid out as six sticker cards on a printed
 * worksheet. The cards wear exactly the skins of the die's faces; tapping one
 * hands the next sticker to that face. Face values follow the die: 1 opposite
 * 6, 2 opposite 5, 3 opposite 4, so the cross folds into the very die in the tray.
 */

const CARD = 0.9;
const GAP = 0.07;
const STEP = CARD + GAP;
const THICK = 0.065;
const COLS = 4;
const ROWS = 3;
const TITLE_H = 0.85;
const MARGIN = 0.32;
const MAT_H = 0.03;

const NET_W = COLS * STEP - GAP + 2 * MARGIN;
const NET_D = TITLE_H + ROWS * STEP - GAP + MARGIN;

/** Cross net: a belt 1-2-6-5 with 3 above and 4 below the "2". Value → [column, row]. */
const NET_CELLS: Record<number, [number, number]> = {
  3: [1, 0],
  1: [0, 1],
  2: [1, 1],
  6: [2, 1],
  5: [3, 1],
  4: [1, 2],
};
const VALUES = [1, 2, 3, 4, 5, 6];

/** Centre of the slot for a face value, relative to the worksheet centre. */
function slotCentre(value: number): [number, number] {
  const [col, row] = NET_CELLS[value];
  return [(col - (COLS - 1) / 2) * STEP, -NET_D / 2 + TITLE_H + CARD / 2 + row * STEP];
}

function netGeos() {
  return cached('net:geos', () => ({
    slab: flatExtrude(roundedRectShape(NET_W + 0.04, NET_D + 0.04, 0.14), MAT_H, 0.008),
    sheet: sheetGeometry(NET_W, NET_D, 0.12),
    card: new RoundedBoxGeometry(CARD, THICK, CARD, 4, 0.032),
  }));
}

const NetCard: React.FC<{
  spec: StickerFaceSpec;
  value: number;
  hint: boolean;
  onCycle: () => void;
}> = ({ spec, value, hint, onCycle }) => {
  const geos = netGeos();
  const { hovered, handlers } = useHotspot(onCycle);
  const [x, z] = slotCentre(value);
  const group = useRef<THREE.Group>(null);
  const sig = `${spec.key}:${spec.color}`;
  const run = useRef({ seen: sig, t: 1, lift: 0 });
  const materials = useMemo(() => {
    const side = getEnamelMaterial(spec.color, { roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12, peel: [4, 4], peelStrength: 0.04 });
    return [side, side, stickerFaceMaterial(spec), side, side, side];
  }, [spec]);

  // hover lifts the card; a new sticker makes it hop and turn over once
  useFrame((_, rawDt) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(rawDt, 0.05);
    const r = run.current;
    if (r.seen !== sig) {
      r.seen = sig;
      r.t = 0;
    }
    r.lift += ((hovered ? 0.07 : 0) - r.lift) * Math.min(1, dt * 14);
    let hop = 0;
    let turn = 0;
    if (r.t < 1) {
      r.t = Math.min(1, r.t + dt / 0.55);
      const e = r.t * r.t * (3 - 2 * r.t);
      hop = Math.sin(Math.PI * r.t) * 0.6;
      turn = Math.PI * 2 * e;
    }
    g.position.y = MAT_H + THICK / 2 + 0.002 + r.lift + hop;
    g.rotation.x = -turn;
  });

  return (
    <group position={[x, 0, z]}>
      <group ref={group} position={[0, MAT_H + THICK / 2 + 0.002, 0]}>
        <mesh geometry={geos.card} material={materials} castShadow receiveShadow {...handlers} />
      </group>
      <SquareHalo size={CARD + 0.16} hovered={hovered} hint={hint} position={[0, MAT_H + 0.006, 0]} />
    </group>
  );
};

export const DieNet: React.FC<{
  /** `faces[v − 1]` is the sticker on the face showing value v */
  faces: StickerFaceSpec[];
  onCycle: (faceIdx: number) => void;
  position?: [number, number, number];
  hint?: boolean;
}> = ({ faces, onCycle, position, hint = false }) => {
  const geos = netGeos();
  const sheet = useMemo(() => {
    const tex = getNetMatTexture({ w: NET_W, d: NET_D, slots: VALUES.map(slotCentre), size: CARD });
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0, envMapIntensity: 0.5 });
  }, []);
  const edge = useMemo(() => new THREE.MeshStandardMaterial({ color: '#efece2', roughness: 0.9, metalness: 0, envMapIntensity: 0.4 }), []);
  return (
    <group position={position}>
      <mesh geometry={geos.slab} material={edge} castShadow receiveShadow />
      <mesh geometry={geos.sheet} material={sheet} position={[0, MAT_H + 0.001, 0]} receiveShadow />
      {VALUES.map((v) => (
        <NetCard key={v} value={v} spec={faces[v - 1]} hint={hint} onCycle={() => onCycle(v - 1)} />
      ))}
    </group>
  );
};
