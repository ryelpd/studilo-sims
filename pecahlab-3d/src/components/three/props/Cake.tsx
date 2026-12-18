import React, { useMemo } from 'react';
import * as THREE from 'three';
import { cached, repeatClone } from '../pbr/canvas';
import { getEnamelMaterial } from '../pbr/materials';
import { getIcingMaps, getSpongeMaps } from '../pbr/surfaces';
import { Boing } from './Boing';
import { lathe } from './geometry';
import { LabelPlate } from './LabelPlate';

export const CAKE_R = 0.9;
const WALL = 0.05;
const TIN_H = 0.13;
const FLOOR = 0.04;

/** Round baking tin with a rolled rim; the cake stands on its floor. */
function getTinGeometry(radius: number) {
  return cached(`geo:tin:${radius}`, () => {
    const inner = radius + 0.04;
    const outer = inner + WALL;
    return lathe(
      [
        [0, 0],
        [outer - 0.03, 0],
        [outer, 0.03],
        [outer, TIN_H - 0.04],
        [outer + 0.026, TIN_H - 0.022],
        [outer + 0.026, TIN_H + 0.002],
        [outer - 0.012, TIN_H + 0.006],
        [inner + 0.012, TIN_H - 0.02],
        [inner, TIN_H - 0.05],
        [inner, FLOOR + 0.02],
        [inner - 0.02, FLOOR],
        [0, FLOOR],
      ],
      72,
    );
  });
}

/** A slice of the round cake: a wedge of the given angle, lying on y = 0, `depth` tall. */
function getWedge(radius: number, theta: number, gap: number, depth: number, bevel: number) {
  return cached(`geo:wedge:${radius}:${theta.toFixed(4)}:${gap}:${depth}:${bevel}`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.absarc(0, 0, radius, gap, theta - gap, false);
    s.lineTo(0, 0);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: Math.max(0.001, depth - bevel * 2),
      curveSegments: 20,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 3,
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, bevel, 0);
    return g;
  });
}

const SPONGE_H = 0.085;
const CREAM_H = 0.032;
const ICING_H = 0.06;

export function useCakeMaterials(color: string) {
  return useMemo(() => {
    const sponge = getSpongeMaps();
    const spongeMat = cached('mat:sponge', () =>
      new THREE.MeshPhysicalMaterial({
        map: repeatClone(sponge.map, 2.4, 2.4),
        normalMap: repeatClone(sponge.normalMap, 2.4, 2.4),
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.9,
        sheen: 0.5,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color('#fff0c8'),
        envMapIntensity: 0.55,
      }),
    );
    const cream = getEnamelMaterial('#fffaf0', { roughness: 0.55, clearcoat: 0.25, peelStrength: 0.02 });
    const icingMat = (c: string, sprinkles: boolean) => {
      const maps = getIcingMaps(c, sprinkles);
      return cached(`mat:icing:${c}:${sprinkles}`, () =>
        new THREE.MeshPhysicalMaterial({
          map: maps.map,
          normalMap: maps.normalMap,
          normalScale: new THREE.Vector2(0.8, 0.8),
          roughness: 0.34,
          clearcoat: 0.8,
          clearcoatRoughness: 0.14,
          envMapIntensity: 1.0,
        }),
      );
    };
    return { spongeMat, cream, picked: icingMat(color, true), vanilla: icingMat('#fff1d6', false), taken: icingMat('#b4c3e3', false) };
  }, [color]);
}

const cherryGeo = () => cached('geo:cherry', () => new THREE.SphereGeometry(0.075, 24, 16));
const stemGeo = () =>
  cached('geo:cherry-stem', () => {
    const g = new THREE.CylinderGeometry(0.006, 0.008, 0.11, 6);
    g.translate(0, 0.055, 0);
    return g;
  });

/** What a slice stands for: part of the fraction, taken away (faded, no cherry) or just the rest of the cake. */
type SliceKind = 'picked' | 'taken' | 'plain';

/** One slice: two sponge layers, cream between, glossy icing on top (and a cherry when it's part of the fraction). */
const Slice: React.FC<{ i: number; count: number; kind: SliceKind; radius: number; delay: number; mats: ReturnType<typeof useCakeMaterials>; onActivate?: () => void }> = ({
  i,
  count,
  kind,
  radius,
  delay,
  mats,
  onActivate,
}) => {
  const theta = (Math.PI * 2) / count;
  const gap = Math.min(0.03, theta * 0.08);
  const rot = Math.PI / 2 - (i + 1) * theta;
  const mid = Math.PI / 2 - (i + 0.5) * theta;
  const base = FLOOR + 0.004;
  const top = base + SPONGE_H * 2 + CREAM_H + ICING_H;
  const cherry = getEnamelMaterial('#d8213b', { roughness: 0.22, clearcoat: 1 });
  const stem = getEnamelMaterial('#5d7a2e', { roughness: 0.5, clearcoat: 0.3 });
  return (
    <Boing delay={delay} onActivate={onActivate}>
      <group rotation-y={rot}>
        <mesh geometry={getWedge(radius, theta, gap, SPONGE_H, 0.012)} position={[0, base, 0]} material={mats.spongeMat} castShadow receiveShadow />
        <mesh geometry={getWedge(radius - 0.012, theta, gap + 0.004, CREAM_H, 0.01)} position={[0, base + SPONGE_H, 0]} material={mats.cream} castShadow receiveShadow />
        <mesh geometry={getWedge(radius, theta, gap, SPONGE_H, 0.012)} position={[0, base + SPONGE_H + CREAM_H, 0]} material={mats.spongeMat} castShadow receiveShadow />
        <mesh
          geometry={getWedge(radius + 0.012, theta, gap, ICING_H, 0.022)}
          position={[0, base + SPONGE_H * 2 + CREAM_H, 0]}
          material={kind === 'picked' ? mats.picked : kind === 'taken' ? mats.taken : mats.vanilla}
          castShadow
          receiveShadow
        />
      </group>
      {kind === 'picked' && (
        <group position={[Math.cos(mid) * radius * 0.62, top, -Math.sin(mid) * radius * 0.62]}>
          <mesh geometry={cherryGeo()} material={cherry} position={[0, 0.06, 0]} scale={[1, 0.92, 1]} castShadow />
          <mesh geometry={stemGeo()} material={stem} position={[0, 0.1, 0]} rotation={[0.25, 0, 0.35]} castShadow />
        </group>
      )}
    </Boing>
  );
};

export interface RoundCakeProps {
  position: [number, number, number];
  num: number;
  den: number;
  slicerDen: number;
  color: string;
  label: string;
  showLabel: boolean;
  radius?: number;
  /** slices right after the coloured ones that were taken away: faded icing, no cherry */
  takenNum?: number;
  /** show the coloured slices as taken away too (the cake being subtracted) */
  ghost?: boolean;
  /** small second line on the name plate, and the colour of its top band */
  labelSub?: string;
  labelAccent?: string;
  onActivate?: () => void;
}

/** A round cake in its tin, cut into `slicerDen` slices; num/den of the cake wears coloured, sprinkled icing. */
export const RoundCake: React.FC<RoundCakeProps> = ({
  position,
  num,
  den,
  slicerDen,
  color,
  label,
  showLabel,
  radius = CAKE_R,
  takenNum = 0,
  ghost = false,
  labelSub,
  labelAccent,
  onActivate,
}) => {
  const mats = useCakeMaterials(color);
  const count = Math.max(2, slicerDen);
  const picked = Math.round((num / den) * count);
  const taken = Math.max(0, Math.min(takenNum, count - picked));
  const kindOf = (i: number): SliceKind => (i < picked ? (ghost ? 'taken' : 'picked') : i < picked + taken ? 'taken' : 'plain');
  const tin = getEnamelMaterial('#ffd966', { roughness: 0.38, clearcoat: 0.7 });
  const handle = getEnamelMaterial('#ffd966', { roughness: 0.38, clearcoat: 0.7 });
  return (
    <group position={position}>
      <mesh geometry={getTinGeometry(radius)} material={tin} castShadow receiveShadow />
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (radius + 0.04 + WALL + 0.11), 0.07, 0]} material={handle} castShadow>
          <boxGeometry args={[0.22, 0.03, 0.2]} />
        </mesh>
      ))}
      {Array.from({ length: count }, (_, i) => (
        <Slice key={`${count}-${i}`} i={i} count={count} kind={kindOf(i)} radius={radius} delay={i * 0.04} mats={mats} onActivate={onActivate} />
      ))}
      {showLabel && <LabelPlate text={label} sub={labelSub} accent={labelAccent ?? color} position={[0, 0, radius + 0.55]} />}
    </group>
  );
};
