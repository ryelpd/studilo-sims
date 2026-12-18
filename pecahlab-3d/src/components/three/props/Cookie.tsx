import React from 'react';
import * as THREE from 'three';
import { cached } from '../pbr/canvas';
import { getEnamelMaterial } from '../pbr/materials';
import { getCookieMaps } from '../pbr/surfaces';
import { Boing } from './Boing';
import { lathe } from './geometry';

const THICK = 0.09;

/** Planar UVs over the disc (the cookie art is one round picture). */
function planarUv(g: THREE.BufferGeometry, radius: number) {
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / (radius * 2) + 0.5;
    uv[i * 2 + 1] = pos.getZ(i) / (radius * 2) + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Whole round cookie, lying on y = 0. */
function getCookieGeometry(radius: number) {
  return cached(`geo:cookie:${radius}`, () => {
    const t = THICK;
    return planarUv(
      lathe(
        [
          [0, 0],
          [radius * 0.9, 0],
          [radius * 0.985, t * 0.18],
          [radius, t * 0.5],
          [radius * 0.975, t * 0.82],
          [radius * 0.82, t * 0.97],
          [radius * 0.4, t],
          [0, t * 1.01],
        ],
        64,
      ),
      radius,
    );
  });
}

/** Slice `i` of `count` (clockwise from twelve o'clock) of a cookie of the given radius. */
function getCookieSlice(radius: number, i: number, count: number) {
  return cached(`geo:cookie-slice:${radius}:${i}:${count}`, () => {
    const theta = (Math.PI * 2) / count;
    const gap = Math.min(0.045, theta * 0.1);
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.absarc(0, 0, radius, gap, theta - gap, false);
    s.lineTo(0, 0);
    const bevel = 0.016;
    const g = new THREE.ExtrudeGeometry(s, {
      depth: THICK - bevel * 2,
      curveSegments: 14,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 3,
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, bevel, 0);
    g.rotateY(Math.PI / 2 - (i + 1) * theta);
    return planarUv(g, radius);
  });
}

function useCookieMaterial(chips: boolean) {
  const maps = getCookieMaps(chips);
  return cached(`mat:cookie:${chips}`, () =>
    new THREE.MeshPhysicalMaterial({
      map: maps.map,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(1, 1),
      roughness: 0.82,
      sheen: 0.35,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color('#ffd9a0'),
      envMapIntensity: 0.55,
    }),
  );
}

export interface CookieProps {
  position?: [number, number, number];
  radius?: number;
  /** chocolate-chip golden cookie, or a pale vanilla one */
  chips?: boolean;
  /** cut into this many slices … */
  slices?: number;
  /** … of which the first `picked` are golden with chips and the rest pale */
  picked?: number;
  delay?: number;
  onActivate?: () => void;
}

/** A round cookie, optionally cut into slices of which some are picked. */
export const Cookie: React.FC<CookieProps> = ({ position, radius = 0.3, chips = true, slices = 1, picked = 0, delay = 0, onActivate }) => {
  const golden = useCookieMaterial(true);
  const pale = useCookieMaterial(false);
  const groove = getEnamelMaterial('#9a6a3a', { roughness: 0.7, clearcoat: 0 });
  return (
    <Boing position={position} delay={delay} onActivate={onActivate}>
      {slices <= 1 ? (
        <mesh geometry={getCookieGeometry(radius)} material={chips ? golden : pale} castShadow receiveShadow />
      ) : (
        <>
          <mesh position={[0, 0.002, 0]} rotation-x={-Math.PI / 2} material={groove}>
            <circleGeometry args={[radius * 0.985, 40]} />
          </mesh>
          {Array.from({ length: slices }, (_, i) => (
            <mesh key={i} geometry={getCookieSlice(radius, i, slices)} material={i < picked ? golden : pale} castShadow receiveShadow />
          ))}
        </>
      )}
    </Boing>
  );
};
