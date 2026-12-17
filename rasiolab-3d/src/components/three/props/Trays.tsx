import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { repeatClone, repeatMaps } from '../pbr/canvas';
import { useWoodTexture } from '../pbr/pbrSets';
import { getBananaLeafMaps, getWeaveMaps } from '../pbr/surfaces';
import { flatExtrude, roundedRectShape, roundedRingShape } from './geometry';

type V3 = [number, number, number];

/** Height of a wooden tray's floor: items rest at this y (local). */
export const TRAY_FLOOR_Y = 0.07;
/** Height of a woven basket's floor. */
export const BASKET_FLOOR_Y = 0.06;
/** Height of the banana-leaf liner on a tampah. */
export const TAMPAH_FLOOR_Y = 0.046;

function useDisposeAll(...items: { dispose: () => void }[]) {
  useEffect(() => () => items.forEach((i) => i.dispose()), items); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Lacquered walnut serving tray with a low rounded rim. */
export const WoodTray: React.FC<{
  width: number;
  depth: number;
  position?: V3;
  rimHeight?: number;
  tone?: string;
}> = ({ width, depth, position = [0, 0, 0], rimHeight = 0.17, tone = '#b9825a' }) => {
  const wood = useWoodTexture([0.27, 0.27]);
  const base = useMemo(() => flatExtrude(roundedRectShape(width, depth, 0.26), TRAY_FLOOR_Y, 0.015), [width, depth]);
  const rim = useMemo(() => flatExtrude(roundedRingShape(width, depth, 0.26, 0.075), rimHeight, 0.026), [width, depth, rimHeight]);
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: wood,
        color: tone,
        roughness: 0.52,
        clearcoat: 0.45,
        clearcoatRoughness: 0.34,
        envMapIntensity: 0.7,
      }),
    [wood, tone],
  );
  useDisposeAll(base, rim, mat);
  return (
    <group position={position}>
      <mesh geometry={base} material={mat} castShadow receiveShadow />
      <mesh geometry={rim} material={mat} castShadow receiveShadow />
    </group>
  );
};

/** Hand-woven rattan basket with a rolled rim and two loop handles. */
export const WovenBasket: React.FC<{ width: number; depth: number; height?: number; position?: V3 }> = ({
  width,
  depth,
  height = 0.3,
  position = [0, 0, 0],
}) => {
  const geo = useMemo(() => {
    const r = Math.min(0.18, Math.min(width, depth) * 0.25);
    const floor = flatExtrude(roundedRectShape(width - 0.02, depth - 0.02, r), BASKET_FLOOR_Y, 0.012);
    const wall = flatExtrude(roundedRingShape(width, depth, r, 0.045), height, 0.012);
    const rim = flatExtrude(roundedRingShape(width + 0.035, depth + 0.035, r + 0.017, 0.08), 0.075, 0.03);
    rim.translate(0, height - 0.055, 0);
    const handle = new THREE.TorusGeometry(Math.min(0.13, depth * 0.18), 0.022, 8, 22, Math.PI);
    handle.rotateY(Math.PI / 2);
    return { floor, wall, rim, handle };
  }, [width, depth, height]);

  const mats = useMemo(() => {
    const weave = repeatMaps(getWeaveMaps('rattan'), 1.9, 1.9);
    const body = new THREE.MeshStandardMaterial({ ...weave, roughness: 1, envMapIntensity: 0.6 });
    const band = new THREE.MeshStandardMaterial({
      color: '#a8743f',
      roughness: 0.55,
      normalMap: repeatClone(getWeaveMaps('rattan').normalMap, 5, 5),
      envMapIntensity: 0.6,
    });
    return { body, band };
  }, []);

  useDisposeAll(geo.floor, geo.wall, geo.rim, geo.handle, mats.body, mats.band);

  const hx = width / 2 - 0.02;
  return (
    <group position={position}>
      <mesh geometry={geo.floor} material={mats.body} receiveShadow castShadow />
      <mesh geometry={geo.wall} material={mats.body} receiveShadow castShadow />
      <mesh geometry={geo.rim} material={mats.band} receiveShadow castShadow />
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={geo.handle} material={mats.band} position={[s * hx, height + 0.01, 0]} castShadow />
      ))}
    </group>
  );
};

/** Round woven-bamboo tampah lined with a banana leaf (traditional klepon tray). */
export const Tampah: React.FC<{ radius: number; position?: V3 }> = ({ radius, position = [0, 0, 0] }) => {
  const geo = useMemo(() => {
    const disc = new THREE.CylinderGeometry(radius, radius - 0.03, 0.04, 96, 1);
    disc.translate(0, 0.02, 0);
    const hoop = new THREE.TorusGeometry(radius - 0.025, 0.045, 12, 128);
    hoop.rotateX(Math.PI / 2);
    hoop.translate(0, 0.05, 0);
    // banana leaf liner with a slightly ragged edge
    const leaf = new THREE.CircleGeometry(radius - 0.1, 96);
    const pos = leaf.attributes.position;
    for (let i = 1; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const a = Math.atan2(y, x);
      const k = 1 + 0.025 * Math.sin(a * 7 + 1.3) + 0.018 * Math.sin(a * 13 + 0.4);
      pos.setXY(i, x * k, y * k);
    }
    leaf.rotateX(-Math.PI / 2);
    leaf.translate(0, TAMPAH_FLOOR_Y - 0.004, 0);
    return { disc, hoop, leaf };
  }, [radius]);

  const mats = useMemo(() => {
    const tiles = (radius * 2) / 0.42;
    const weave = repeatMaps(getWeaveMaps('bamboo'), tiles, tiles, Math.PI / 4);
    const top = new THREE.MeshStandardMaterial({ ...weave, roughness: 1, envMapIntensity: 0.6 });
    const side = new THREE.MeshStandardMaterial({ color: '#c9a466', roughness: 0.5, envMapIntensity: 0.6 });
    const hoop = new THREE.MeshStandardMaterial({
      color: '#d3ad6c',
      roughness: 0.45,
      normalMap: repeatClone(getWeaveMaps('bamboo').normalMap, 60, 1),
      envMapIntensity: 0.7,
    });
    const leaf = new THREE.MeshStandardMaterial({
      ...getBananaLeafMaps(),
      roughness: 1,
      side: THREE.DoubleSide,
      envMapIntensity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    return { top, side, hoop, leaf };
  }, [radius]);

  useDisposeAll(geo.disc, geo.hoop, geo.leaf, mats.top, mats.side, mats.hoop, mats.leaf);

  return (
    <group position={position}>
      <mesh geometry={geo.disc} material={[mats.side, mats.top, mats.top]} receiveShadow castShadow />
      <mesh geometry={geo.hoop} material={mats.hoop} receiveShadow castShadow />
      <mesh geometry={geo.leaf} material={mats.leaf} receiveShadow />
    </group>
  );
};
