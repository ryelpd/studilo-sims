import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { cached, hash01 } from '../pbr/canvas';
import { usePbrSet } from '../pbr/pbrSets';
import { InstancedParts, type InstancePart, type InstanceSpec } from '../InstancedParts';
import { lathe, mergeParts, withColor } from './geometry';

/** Soil surface height inside the terracotta pot. */
export const POT_SOIL_Y = 0.255;
export const POT_RIM_R = 0.172;

/**
 * Leaf/frond blade pointing +Y with a midrib crease: `fold` lifts the edges,
 * `droop` bends the tip. Built as a grid so the crease is real geometry.
 */
function blade(length: number, width: number, fold: number, droop: number, profile: (t: number) => number, rows = 8) {
  const cols = [-1, -0.5, 0, 0.5, 1];
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const w = width * profile(t);
    for (const s of cols) {
      const x = (s * w) / 2;
      positions.push(x, t * length, -Math.abs(x) * fold + droop * t * t);
      uvs.push((s + 1) / 2, t);
    }
  }
  const C = cols.length;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < C - 1; c++) {
      const a = r * C + c;
      index.push(a, a + C, a + 1, a + 1, a + C, a + C + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const _m = new THREE.Matrix4();
const _r = new THREE.Matrix4();

/** Place a +Y blade: tilt `pitch` from vertical, then turn `yaw` around the stem. */
function placeBlade(g: THREE.BufferGeometry, at: [number, number, number], yaw: number, pitch: number, roll = 0) {
  _m.makeTranslation(at[0], at[1], at[2]);
  _m.multiply(_r.makeRotationY(yaw));
  _m.multiply(_r.makeRotationX(pitch));
  _m.multiply(_r.makeRotationY(roll));
  g.applyMatrix4(_m);
  return g;
}

const lanceolate = (t: number) => Math.sin(Math.PI * Math.pow(t, 0.7));
const frond = (t: number) => Math.sin(Math.PI * Math.pow(t, 0.55)) * (1 - 0.25 * t);

/** Terracotta pot: tapered body, rolled rim, inner wall down to the soil. */
export function getPotGeometry() {
  return cached('geo:pot', () =>
    lathe(
      [
        [0, 0],
        [0.1, 0],
        [0.112, 0.008],
        [0.148, 0.232],
        [0.166, 0.236],
        [POT_RIM_R, 0.25],
        [POT_RIM_R, 0.294],
        [0.163, 0.303],
        [0.152, 0.3],
        [0.146, 0.28],
        [0.14, 0.24],
        [0, 0.24],
      ],
      28,
    ),
  );
}

export function getSoilGeometry() {
  return cached('geo:pot-soil', () => {
    const g = new THREE.CircleGeometry(0.142, 22);
    g.rotateX(-Math.PI / 2);
    g.translate(0, POT_SOIL_Y, 0);
    return g;
  });
}

/** Mango sapling: slim stem, whorl of lanceolate leaves, bronze young flush on top. */
export function getMangoGeometry() {
  return cached('geo:mango', () => {
    const parts: THREE.BufferGeometry[] = [];
    const stemH = 0.33;
    const stem = new THREE.CylinderGeometry(0.0065, 0.011, stemH, 6, 1);
    stem.translate(0, POT_SOIL_Y + stemH / 2, 0);
    parts.push(withColor(stem, '#6a5636'));
    const leaves = 8;
    for (let k = 0; k < leaves; k++) {
      const young = k >= leaves - 2;
      const len = young ? 0.11 : 0.15 + hash01(k, 3) * 0.04;
      const g = blade(len, len * 0.3, 0.55, 0.035 + hash01(k, 4) * 0.02, lanceolate);
      const y = POT_SOIL_Y + stemH - 0.13 + (k / leaves) * 0.13;
      const pitch = young ? 0.35 : 1.0 - (k / leaves) * 0.45;
      placeBlade(g, [0, y, 0], k * 2.4, pitch, 0.2);
      parts.push(withColor(g, young ? '#9a4b2e' : k % 3 === 0 ? '#2f6a2b' : '#3b7a33', 0.08, 7 + k));
    }
    return mergeParts(parts, true);
  });
}

/** Coconut sprout: husked nut half sunk in the soil with three long fronds. */
export function getCoconutGeometry() {
  return cached('geo:coconut', () => {
    const parts: THREE.BufferGeometry[] = [];
    const nut = new THREE.SphereGeometry(0.115, 14, 10);
    nut.scale(1.05, 0.8, 0.88);
    nut.rotateZ(0.35);
    nut.translate(0.01, POT_SOIL_Y + 0.045, 0);
    parts.push(withColor(nut, '#7a5533', 0.14, 3));
    const sprout = new THREE.CylinderGeometry(0.012, 0.022, 0.07, 7);
    sprout.translate(-0.02, POT_SOIL_Y + 0.16, 0);
    parts.push(withColor(sprout, '#5f7a2c'));
    const fronds = 4;
    for (let k = 0; k < fronds; k++) {
      const len = 0.34 + hash01(k, 9) * 0.1;
      const g = blade(len, 0.075, 0.9, 0.1 + hash01(k, 8) * 0.05, frond, 10);
      placeBlade(g, [-0.02, POT_SOIL_Y + 0.17, 0], k * 1.6 + 0.4, 0.28 + hash01(k, 5) * 0.32, 0.15);
      parts.push(withColor(g, k % 2 === 0 ? '#4d8f2f' : '#5c9c35', 0.07, 21 + k));
    }
    return mergeParts(parts, true);
  });
}

export type SeedlingKind = 'mango' | 'coconut';

/** Instanced potted seedlings (pot + soil + plant), optionally ghosted. */
export const PottedSeedlings: React.FC<{ kind: SeedlingKind; items: InstanceSpec[]; dim?: boolean }> = ({
  kind,
  items,
  dim = false,
}) => {
  const potMaps = usePbrSet('terracotta', [2.2, 0.6]);
  const soilMaps = usePbrSet('potting_soil', [0.32, 0.32]);

  const parts = useMemo<InstancePart[]>(() => {
    const ghost = dim ? { transparent: true, opacity: 0.22, depthWrite: false } : {};
    const pot = new THREE.MeshStandardMaterial({ ...potMaps, color: '#f1d2bf', roughness: 1, envMapIntensity: 0.6, ...ghost });
    const soil = new THREE.MeshStandardMaterial({ ...soilMaps, roughness: 1, envMapIntensity: 0.4, ...ghost });
    const plant = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.58,
      side: THREE.DoubleSide,
      envMapIntensity: 0.7,
      ...ghost,
    });
    return [
      { geometry: getPotGeometry(), material: pot },
      { geometry: getSoilGeometry(), material: soil, castShadow: false },
      { geometry: kind === 'mango' ? getMangoGeometry() : getCoconutGeometry(), material: plant },
    ];
  }, [potMaps, soilMaps, kind, dim]);

  useEffect(() => () => parts.forEach((p) => (p.material as THREE.Material).dispose()), [parts]);

  return <InstancedParts parts={parts} items={items} />;
};
