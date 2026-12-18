import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cached } from '../pbr/canvas';
import { DECAL_RENDER_ORDER, getEnamelMaterial, usePaintedWood } from '../pbr/materials';
import { getTileLabel } from '../pbr/printed';
import { Boing } from './Boing';
import { flatExtrude, roundedRectShape, roundedRingShape } from './geometry';
import { LabelPlate, labelPlateWidth } from './LabelPlate';
import { OpSign, SIGN_R, type OpKind } from './OpSign';

export const TILE_H = 0.27;
export const TILE_D = 0.6;
const FLOOR_H = 0.05;
const RIM_H = 0.14;
const RIM_T = 0.12;

const GOLD = getEnamelMaterial('#ffc933', { roughness: 0.3 });

/** Cream plastic of the pieces that are not part of the fraction. */
export const EMPTY_TILE = '#f6eedd';
/** Faded blue-grey of the pieces that are "taken away". */
export const FADED_TILE = '#cfd6e3';

function getTileGeometry(w: number, h: number, d: number) {
  return cached(`geo:tile:${w.toFixed(3)}:${h}:${d}`, () => {
    const g = new RoundedBoxGeometry(w, h, d, 4, Math.min(0.08, w * 0.3, h * 0.4));
    g.translate(0, h / 2, 0);
    return g;
  });
}

export interface TileText {
  top: string;
  bottom?: string;
}

/** Transparent print on a tile's top face, with the numerals slightly embossed. */
function getDecalMaterial(text: TileText, empty: boolean) {
  const label = getTileLabel({
    top: text.top,
    bottom: text.bottom,
    ink: empty ? '#bdae92' : '#ffffff',
    edge: empty ? 'rgba(255,255,255,0.55)' : 'rgba(18,28,60,0.38)',
  });
  return cached(`decal:${label.map.uuid}`, () => ({
    aspect: label.aspect,
    material: new THREE.MeshPhysicalMaterial({
      map: label.map,
      normalMap: label.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      transparent: true,
      depthWrite: false,
      roughness: 0.42,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  }));
}

export interface TileProps {
  x: number;
  z?: number;
  y?: number;
  w: number;
  h?: number;
  d?: number;
  color: string;
  /** pale piece that belongs to the whole but not to the fraction */
  empty?: boolean;
  text?: TileText;
  delay?: number;
  onActivate?: () => void;
}

/** One chunky moulded piece of a fraction bar, with its numerals printed on top. */
export const Tile: React.FC<TileProps> = ({ x, z = 0, y = 0, w, h = TILE_H, d = TILE_D, color, empty = false, text, delay = 0, onActivate }) => {
  const material = empty ? getEnamelMaterial(EMPTY_TILE, { roughness: 0.46, clearcoat: 0.55 }) : getEnamelMaterial(color);
  const decal = text ? getDecalMaterial(text, empty) : null;
  let pw = 0;
  let ph = 0;
  if (decal) {
    const stacked = decal.aspect < 1;
    ph = stacked ? Math.min(d * 0.9, (w * 0.9) / decal.aspect) : Math.min(w * 0.9, d * 0.9) / decal.aspect;
    pw = ph * decal.aspect;
  }
  return (
    <Boing position={[x, y, z]} delay={delay} onActivate={onActivate}>
      <mesh geometry={getTileGeometry(w, h, d)} material={material} castShadow receiveShadow />
      {decal && (
        <mesh position={[0, h + 0.002, 0]} rotation-x={-Math.PI / 2} material={decal.material} renderOrder={DECAL_RENDER_ORDER}>
          <planeGeometry args={[pw, ph]} />
        </mesh>
      )}
    </Boing>
  );
};

function getFrameGeometry(w: number, d: number) {
  return cached(`geo:tray-frame:${w}x${d}`, () => flatExtrude(roundedRingShape(w, d, 0.2, RIM_T), RIM_H, 0.03, 12));
}
function getFloorGeometry(w: number, d: number) {
  return cached(`geo:tray-floor:${w}x${d}`, () => flatExtrude(roundedRectShape(w - 0.02, d - 0.02, 0.18), FLOOR_H, 0.012, 12));
}

/** Painted wooden tray with a raised rim; things stand on `TRAY_FLOOR`. */
export const TRAY_FLOOR = FLOOR_H;

export const ToyTray: React.FC<{
  width: number;
  depth: number;
  frameColor: string;
  floorColor?: string;
  position?: [number, number, number];
  children?: React.ReactNode;
}> = ({ width, depth, frameColor, floorColor = '#fbf3e2', position, children }) => {
  const frame = usePaintedWood(frameColor, [1.4, 1.4]);
  const floor = usePaintedWood(floorColor, [1.2, 1.2], Math.PI / 2);
  return (
    <group position={position}>
      <mesh geometry={getFloorGeometry(width, depth)} material={floor} castShadow receiveShadow />
      <mesh geometry={getFrameGeometry(width, depth)} material={frame} castShadow receiveShadow />
      <group position={[0, FLOOR_H, 0]}>{children}</group>
    </group>
  );
};

export interface FractionBarProps {
  position: [number, number, number];
  num: number;
  den: number;
  slicerDen: number;
  color: string;
  trayColor: string;
  label: string;
  showLabel: boolean;
  dimmed?: boolean;
  /** pieces right after the coloured ones that were taken away: shown faded instead of cream */
  takenNum?: number;
  /** a toy + , − or = token standing in front of the name plate */
  sign?: OpKind;
  /** small second line on the plate, and the colour of its top band */
  labelSub?: string;
  labelAccent?: string;
  length?: number;
  /** numerals printed on each piece (default: 1 over the number of pieces) */
  tileText?: (pieces: number) => TileText | undefined;
  /** draw the gold cut marks of the original denominator (default on) */
  showCuts?: boolean;
  onActivate?: () => void;
}

/**
 * A fraction strip on its tray: `slicerDen` equal pieces, the first
 * round(num/den · slicerDen) coloured, the rest cream, with a gold line wherever
 * the original denominator would cut.
 */
export const FractionBar: React.FC<FractionBarProps> = ({
  position,
  num,
  den,
  slicerDen,
  color,
  trayColor,
  label,
  showLabel,
  dimmed = false,
  takenNum = 0,
  sign,
  labelSub,
  labelAccent,
  length = 3.6,
  tileText = (pieces) => ({ top: '1', bottom: String(pieces) }),
  showCuts = true,
  onActivate,
}) => {
  const ratio = Math.min(1, Math.max(0, num / den));
  const segCount = Math.max(1, slicerDen);
  const segW = length / segCount;
  const filled = Math.round(ratio * segCount);
  const trayW = length + RIM_T * 2 + 0.2;
  const trayD = TILE_D + RIM_T * 2 + 0.06;
  const fill = dimmed ? FADED_TILE : color;
  const taken = Math.max(0, Math.min(takenNum, segCount - filled));

  const tiles = useMemo(
    () =>
      Array.from({ length: segCount }, (_, i) => ({
        i,
        x: -length / 2 + (i + 0.5) * segW,
        isFilled: i < filled,
        isTaken: i >= filled && i < filled + taken,
      })),
    [segCount, segW, filled, taken, length],
  );

  // the sign stands left of the plate (or of the tray when labels are off)
  const plateLeft = -trayW / 2 - 0.16 - (showLabel ? labelPlateWidth(label, labelSub) : 0);

  return (
    <group position={position}>
      <ToyTray width={trayW} depth={trayD} frameColor={trayColor}>
        {tiles.map((t) => (
          <Tile
            key={`${segCount}-${t.i}`}
            x={t.x}
            w={Math.max(0.1, segW - 0.024)}
            color={t.isTaken ? FADED_TILE : fill}
            empty={!t.isFilled && !t.isTaken}
            text={tileText(segCount)}
            delay={t.i * 0.035}
            onActivate={onActivate}
          />
        ))}
        {/* gold inlay wherever the original denominator would cut */}
        {Array.from({ length: showCuts ? Math.max(0, den - 1) : 0 }, (_, i) => (
          <mesh
            key={`cut-${den}-${i}`}
            position={[-length / 2 + ((i + 1) / den) * length, TILE_H + 0.006, 0]}
            material={GOLD}
            castShadow
          >
            <boxGeometry args={[0.026, 0.012, TILE_D + 0.02]} />
          </mesh>
        ))}
      </ToyTray>
      {showLabel && (
        <LabelPlate text={label} sub={labelSub} accent={labelAccent ?? color} position={[-trayW / 2 - 0.16, 0, 0.05]} anchor="right" />
      )}
      {sign && <OpSign key={sign} kind={sign} position={[plateLeft - 0.14 - SIGN_R, 0, 0.05]} />}
    </group>
  );
};
