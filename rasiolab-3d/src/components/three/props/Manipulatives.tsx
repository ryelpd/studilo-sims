import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cached } from '../pbr/canvas';
import { getBasketballMaps, getVolleyballMaps } from '../pbr/surfaces';
import { InstancedParts, type InstancePart, type InstanceSpec } from '../InstancedParts';
import { mergeParts } from './geometry';

export const BALL_R = 0.26;
export const CUBE_SIZE = 0.42;

function ghost(dim: boolean) {
  return dim ? { transparent: true, opacity: 0.3, depthWrite: false } : {};
}

/** Centred sphere; InstancedBalls lifts each placement by its radius so it rests on y. */
function getBallGeometry() {
  return cached('geo:ball', () => new THREE.SphereGeometry(BALL_R, 56, 36));
}

export type BallKind = 'basketball' | 'volleyball';

export const InstancedBalls: React.FC<{ kind: BallKind; items: InstanceSpec[]; dim?: boolean }> = ({
  kind,
  items,
  dim = false,
}) => {
  const parts = useMemo<InstancePart[]>(() => {
    const maps = kind === 'basketball' ? getBasketballMaps() : getVolleyballMaps();
    const material = new THREE.MeshPhysicalMaterial({
      ...maps,
      roughness: 1,
      metalness: 0,
      normalScale: new THREE.Vector2(0.9, 0.9),
      clearcoat: kind === 'volleyball' ? 0.25 : 0,
      clearcoatRoughness: 0.45,
      sheen: kind === 'basketball' ? 0.25 : 0,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color('#ffb080'),
      envMapIntensity: 0.8,
      ...ghost(dim),
    });
    return [{ geometry: getBallGeometry(), material }];
  }, [kind, dim]);
  useEffect(() => () => parts.forEach((p) => (p.material as THREE.Material).dispose()), [parts]);
  // balls can sit in any orientation, so they rotate about their centre (lifted by r)
  const lifted = useMemo(() => items.map((it) => ({ ...it, y: it.y + BALL_R * (it.scale ?? 1) })), [items]);
  return <InstancedParts parts={parts} items={lifted} />;
};

/** Interlocking unit cube (stud on top), pivot at the bottom. */
function getCubeGeometry() {
  return cached('geo:link-cube', () => {
    const body = new RoundedBoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE, 4, 0.045);
    body.translate(0, CUBE_SIZE / 2, 0);
    const stud = new THREE.CylinderGeometry(0.075, 0.08, 0.055, 24, 1);
    stud.translate(0, CUBE_SIZE + 0.0275, 0);
    const ring = new THREE.TorusGeometry(0.077, 0.008, 6, 24);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, CUBE_SIZE + 0.055, 0);
    return mergeParts([body, stud, ring]);
  });
}

export const InstancedCubes: React.FC<{ color: string; items: InstanceSpec[]; dim?: boolean }> = ({
  color,
  items,
  dim = false,
}) => {
  const parts = useMemo<InstancePart[]>(() => {
    const material = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.34,
      metalness: 0,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
      specularIntensity: 0.7,
      envMapIntensity: 0.85,
      ...ghost(dim),
    });
    return [{ geometry: getCubeGeometry(), material }];
  }, [color, dim]);
  useEffect(() => () => parts.forEach((p) => (p.material as THREE.Material).dispose()), [parts]);
  return <InstancedParts parts={parts} items={items} />;
};
