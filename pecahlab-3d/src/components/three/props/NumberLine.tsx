import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cached } from '../pbr/canvas';
import { DECAL_RENDER_ORDER, getEnamelMaterial, usePaintedWood } from '../pbr/materials';
import { getEmblemTexture, getLabelPlate, getRulerTexture } from '../pbr/printed';
import { Boing } from './Boing';
import { flatExtrude, roundedRectShape } from './geometry';

export const RULER_LEN = 6.0;
export const BENCH_W = 7.3;
export const BENCH_D = 2.0;
export const BENCH_H = 0.15;

/** world x of a value given in tenths (0 … 30) */
export const xForTenths = (t: number) => -RULER_LEN / 2 + (Math.min(30, Math.max(0, t)) / 30) * RULER_LEN;

/**
 * A wooden bench: a plain lane at the back where the pawns stand and a printed
 * 0,0 – 3,0 ruler along the front, so a pawn's number can be read straight below it.
 * The bench top is at BENCH_H; the lane's centre is at z = −0.45.
 */
export const RulerBench: React.FC<{ position?: [number, number, number] }> = ({ position }) => {
  const wood = usePaintedWood('#f1d49c', [0.7, 0.7]);
  const lane = usePaintedWood('#fbeccb', [0.8, 0.8], Math.PI / 2);
  const ruler = getRulerTexture(RULER_LEN, 0.42, 0.96);
  const rulerMat = useMemo(
    () => cached(`ruler-mat:${ruler.uuid}`, () => new THREE.MeshStandardMaterial({ map: ruler, roughness: 0.6, envMapIntensity: 0.5 })),
    [ruler],
  );
  const slab = cached('geo:bench', () => flatExtrude(roundedRectShape(BENCH_W, BENCH_D, 0.22), BENCH_H, 0.035, 14));
  return (
    <group position={position}>
      <mesh geometry={slab} material={wood} castShadow receiveShadow />
      {/* pawn lane */}
      <mesh position={[0, BENCH_H + 0.002, -0.42]} rotation-x={-Math.PI / 2} material={lane} receiveShadow>
        <planeGeometry args={[BENCH_W - 0.4, 0.9]} />
      </mesh>
      {/* printed ruler */}
      <mesh position={[0, BENCH_H + 0.003, 0.5]} rotation-x={-Math.PI / 2} material={rulerMat} receiveShadow>
        <planeGeometry args={[RULER_LEN + 0.84, 0.96]} />
      </mesh>
    </group>
  );
};

/** A paper flag on a cocktail stick: name and value of the thing the pawn stands for. */
export const Flag: React.FC<{ position: [number, number, number]; text: string; sub?: string; accent: string; stick?: number }> = ({
  position,
  text,
  sub,
  accent,
  stick = 0.5,
}) => {
  const plate = getLabelPlate(text, sub, accent);
  const h = sub ? 0.42 : 0.3;
  const w = h * plate.aspect;
  const paper = useMemo(() => new THREE.MeshStandardMaterial({ map: plate.tex, alphaTest: 0.5, roughness: 0.82, side: THREE.DoubleSide }), [plate.tex]);
  return (
    <group position={position}>
      <mesh position={[0, stick / 2, 0]} material={getEnamelMaterial('#f6e7c8', { roughness: 0.6, clearcoat: 0.2 })} castShadow>
        <cylinderGeometry args={[0.011, 0.011, stick, 8]} />
      </mesh>
      <mesh position={[0, stick + h / 2 - 0.02, 0.012]} material={paper} castShadow>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  );
};

function getTowerGeometry(h: number) {
  return cached(`geo:tower:${h.toFixed(3)}`, () => {
    const g = new RoundedBoxGeometry(0.72, h, 0.56, 4, Math.min(0.07, h * 0.3));
    g.translate(0, h / 2, 0);
    return g;
  });
}

/** A toy block whose height stands for a value, with a round emoji sticker on its front. */
export const Tower: React.FC<{ position: [number, number, number]; height: number; color: string; emoji?: string; delay?: number }> = ({
  position,
  height,
  color,
  emoji,
  delay = 0,
}) => {
  const sticker = useMemo(() => {
    if (!emoji) return null;
    const tex = getEmblemTexture(emoji, color);
    return cached(`mat:emblem:${tex.uuid}`, () => new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 }));
  }, [emoji, color]);
  const r = Math.min(0.26, height * 0.38);
  return (
    <Boing position={position} delay={delay}>
      <mesh geometry={getTowerGeometry(height)} material={getEnamelMaterial(color)} castShadow receiveShadow />
      {sticker && (
        <mesh position={[0, height / 2, 0.285]} material={sticker} renderOrder={DECAL_RENDER_ORDER}>
          <circleGeometry args={[r, 28]} />
        </mesh>
      )}
    </Boing>
  );
};
