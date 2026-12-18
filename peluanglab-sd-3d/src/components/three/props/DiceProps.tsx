import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cached } from '../pbr/canvas';
import { FACE_NORMALS, getCoinFace, pipDieMaterials, stickerDieMaterials, type StickerFaceSpec } from '../pbr/diceTextures';

/**
 * The things that get thrown: resin dice (pips drilled into the faces, or theme
 * stickers) and a brass coin with a "gambar" side up and an "angka" side down.
 * Every die shows value v on the face whose normal is FACE_NORMALS[v].
 */

export const DIE_SIZE = 0.82;
export const COIN_R = 0.58;
export const COIN_T = 0.1;

const dieGeometry = () => cached('die:geo', () => new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 6, 0.11));

export const PipDie: React.FC<{ base?: string; pip?: string }> = ({ base = '#f6f1e4', pip = '#1d1b1a' }) => {
  const materials = useMemo(() => pipDieMaterials(base, pip), [base, pip]);
  return <mesh geometry={dieGeometry()} material={materials} castShadow receiveShadow />;
};

export const StickerDie: React.FC<{ faces: StickerFaceSpec[] }> = ({ faces }) => {
  const materials = useMemo(() => stickerDieMaterials(faces), [faces]);
  return <mesh geometry={dieGeometry()} material={materials} castShadow receiveShadow />;
};

const UP = new THREE.Vector3(0, 1, 0);

/** Orientation that shows `value` on top, turned `yaw` radians about the vertical. */
export function dieRestQuaternion(value: number, yaw: number) {
  const n = new THREE.Vector3(...(FACE_NORMALS[value] ?? FACE_NORMALS[1]));
  const align = new THREE.Quaternion().setFromUnitVectors(n, UP);
  return new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(align);
}

/** Orientation of the coin lying with the given side up. */
export function coinRestQuaternion(side: 'gambar' | 'angka', yaw: number) {
  const flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), side === 'gambar' ? 0 : Math.PI);
  return new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(flip);
}

function coinGeos() {
  return cached('coin:geos', () => ({
    rim: new THREE.CylinderGeometry(COIN_R, COIN_R, COIN_T, 72, 1, true),
    face: new THREE.CircleGeometry(COIN_R - 0.035, 72),
    bead: new THREE.TorusGeometry(COIN_R - 0.014, 0.032, 12, 72).rotateX(Math.PI / 2),
  }));
}

const brassMaterial = () => cached('coin:brass', () => new THREE.MeshStandardMaterial({ color: '#d9a640', metalness: 1, roughness: 0.3, envMapIntensity: 1.5 }));

const coinFaceMaterial = (side: 'gambar' | 'angka') =>
  cached(`coin:facemat:${side}`, () => {
    const maps = getCoinFace(side);
    return new THREE.MeshStandardMaterial({
      map: maps.map,
      normalMap: maps.normal,
      normalScale: new THREE.Vector2(1.3, 1.3),
      metalness: 0.92,
      roughness: 0.36,
      envMapIntensity: 1.5,
    });
  });

/** Brass coin lying flat: "gambar" faces up, "angka" is underneath. */
export const Coin: React.FC = () => {
  const geos = coinGeos();
  const brass = brassMaterial();
  return (
    <group>
      <mesh geometry={geos.rim} material={brass} castShadow receiveShadow />
      <mesh geometry={geos.face} material={coinFaceMaterial('gambar')} position={[0, COIN_T / 2 + 0.001, 0]} rotation-x={-Math.PI / 2} castShadow />
      <mesh geometry={geos.face} material={coinFaceMaterial('angka')} position={[0, -COIN_T / 2 - 0.001, 0]} rotation-x={Math.PI / 2} castShadow />
      <mesh geometry={geos.bead} material={brass} position={[0, COIN_T / 2, 0]} castShadow />
      <mesh geometry={geos.bead} material={brass} position={[0, -COIN_T / 2, 0]} castShadow />
    </group>
  );
};
