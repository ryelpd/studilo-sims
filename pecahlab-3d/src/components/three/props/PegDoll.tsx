import React, { useMemo } from 'react';
import * as THREE from 'three';
import { cached } from '../pbr/canvas';
import { DECAL_RENDER_ORDER, getEnamelMaterial } from '../pbr/materials';
import { getEmblemTexture } from '../pbr/printed';
import { Boing } from './Boing';
import { lathe, smoothProfile } from './geometry';

/** Turned wooden "peg person" body (a skittle shape), base at y = 0, ~0.37 tall. */
function getBodyGeometry() {
  return cached('geo:peg-body', () =>
    lathe(
      smoothProfile(
        [
          [0, 0],
          [0.112, 0],
          [0.125, 0.016],
          [0.112, 0.09],
          [0.088, 0.2],
          [0.07, 0.285],
          [0.078, 0.33],
          [0.058, 0.365],
          [0.02, 0.38],
        ],
        40,
      ),
      40,
    ),
  );
}

const headGeo = () => cached('geo:peg-head', () => new THREE.SphereGeometry(0.088, 28, 20));
const hairGeo = () => cached('geo:peg-hair', () => new THREE.SphereGeometry(0.094, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.56));
const eyeGeo = () => cached('geo:peg-eye', () => new THREE.SphereGeometry(0.0115, 10, 8));
const smileGeo = () => cached('geo:peg-smile', () => new THREE.TorusGeometry(0.024, 0.0048, 6, 16, Math.PI));
const cheekGeo = () => cached('geo:peg-cheek', () => new THREE.CircleGeometry(0.016, 14));

const BLACK = () => cached('mat:peg-black', () => new THREE.MeshStandardMaterial({ color: '#241a14', roughness: 0.4 }));
const BLUSH = () => cached('mat:peg-blush', () => new THREE.MeshStandardMaterial({ color: '#ff8fa3', roughness: 0.8, transparent: true, opacity: 0.8 }));

export interface PegDollProps {
  position?: [number, number, number];
  color: string;
  hair?: string;
  skin?: string;
  scale?: number;
  /** a round emoji sticker on the belly */
  emoji?: string;
  /** glow ring + a little extra height for the one being compared */
  highlight?: boolean;
  delay?: number;
  onActivate?: () => void;
}

/** A smiling wooden peg doll: the number-line markers and the children sharing the cake. */
export const PegDoll: React.FC<PegDollProps> = ({
  position,
  color,
  hair = '#3a2a1e',
  skin = '#f3cfa8',
  scale = 1.5,
  emoji,
  highlight = false,
  delay = 0,
  onActivate,
}) => {
  const body = getEnamelMaterial(color, { roughness: 0.3 });
  const skinMat = getEnamelMaterial(skin, { roughness: 0.45, clearcoat: 0.5 });
  const hairMat = getEnamelMaterial(hair, { roughness: 0.38 });
  const sticker = useMemo(() => {
    if (!emoji) return null;
    const tex = getEmblemTexture(emoji, color);
    return cached(`mat:emblem:${tex.uuid}`, () => new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 }));
  }, [emoji, color]);
  const ring = cached('mat:peg-ring', () => new THREE.MeshBasicMaterial({ color: '#ffae1a', transparent: true, opacity: 0.9, toneMapped: false, side: THREE.DoubleSide }));

  return (
    <Boing position={position} delay={delay} onActivate={onActivate} hoverScale={1.06}>
      <group scale={scale * (highlight ? 1.14 : 1)}>
        <mesh geometry={getBodyGeometry()} material={body} castShadow receiveShadow />
        {sticker && (
          <mesh position={[0, 0.17, 0.087]} rotation-x={-0.06} material={sticker} renderOrder={DECAL_RENDER_ORDER}>
            <circleGeometry args={[0.062, 24]} />
          </mesh>
        )}
        <group position={[0, 0.425, 0]} rotation-x={0.06}>
          <mesh geometry={headGeo()} material={skinMat} castShadow />
          <mesh geometry={hairGeo()} material={hairMat} rotation-x={-0.32} castShadow />
          <mesh geometry={eyeGeo()} material={BLACK()} position={[-0.03, 0.012, 0.079]} />
          <mesh geometry={eyeGeo()} material={BLACK()} position={[0.03, 0.012, 0.079]} />
          <mesh geometry={smileGeo()} material={BLACK()} position={[0, -0.008, 0.083]} rotation-z={Math.PI} />
          <mesh geometry={cheekGeo()} material={BLUSH()} position={[-0.054, -0.016, 0.066]} rotation-y={-0.7} />
          <mesh geometry={cheekGeo()} material={BLUSH()} position={[0.054, -0.016, 0.066]} rotation-y={0.7} />
        </group>
      </group>
      {highlight && (
        <mesh position={[0, 0.006, 0]} rotation-x={-Math.PI / 2} material={ring} renderOrder={DECAL_RENDER_ORDER}>
          <ringGeometry args={[0.24 * scale * 0.6, 0.29 * scale * 0.6, 40]} />
        </mesh>
      )}
    </Boing>
  );
};
