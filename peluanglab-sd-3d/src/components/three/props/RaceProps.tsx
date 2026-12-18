import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { cached } from '../pbr/canvas';
import { getFeltMaps } from '../pbr/diceTextures';
import { getEnamelMaterial, useMetals, usePaintedWood } from '../pbr/materials';
import {
  BAR_BASE_H,
  BAR_MAX_H,
  BAR_STEP,
  BAR_X0,
  BAR_Z,
  BOARD_D,
  BOARD_W,
  CHART_PANEL_H,
  LANE_X0,
  LANE_X1,
  getChartPanelTexture,
} from '../pbr/raceBoard';
import { flatExtrude, lathe, roundedRectShape, roundedRingShape, sheetGeometry, smoothProfile } from './geometry';
import { Halo, useHotspot } from './Hotspot';

/**
 * Props of the race module: the laminated race board with board-game pawns, the
 * felt dice tray and the acrylic bars of the two-dice chart. The board is
 * centred on its group's origin; its printed surface is at y = BOARD_TOP.
 */

const TAU = Math.PI * 2;
const SLAB_H = 0.16;
export const BOARD_TOP = SLAB_H + 0.004;

/* ------------------------------------------------------------------ board */

/** Walnut board with a raised rim and a printed laminate sheet on top. */
export const BoardBase: React.FC<{ texture: THREE.Texture }> = ({ texture }) => {
  const wood = usePaintedWood('#3b2a22', [1, 1]);
  const geos = cached('race:board-geos', () => ({
    slab: flatExtrude(roundedRectShape(BOARD_W + 0.3, BOARD_D + 0.3, 0.3), SLAB_H, 0.04),
    rim: flatExtrude(roundedRingShape(BOARD_W + 0.3, BOARD_D + 0.3, 0.3, 0.15), 0.27, 0.04),
    sheet: sheetGeometry(BOARD_W, BOARD_D, 0.2),
  }));
  const sheet = useMemo(
    () => new THREE.MeshPhysicalMaterial({ map: texture, roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.6 }),
    [texture],
  );
  return (
    <group>
      <mesh geometry={geos.slab} material={wood} castShadow receiveShadow />
      <mesh geometry={geos.rim} material={wood} castShadow receiveShadow />
      <mesh geometry={geos.sheet} material={sheet} position={[0, BOARD_TOP, 0]} receiveShadow />
    </group>
  );
};

/* ------------------------------------------------------------------ pawns */

function starGeometry() {
  const s = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / 5;
    const r = k % 2 === 0 ? 1 : 0.45;
    if (k === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3 });
  g.center();
  return g;
}

function pawnGeos() {
  return cached('race:pawn-geos', () => ({
    body: lathe(
      [
        [0.001, 0],
        [0.29, 0],
        [0.3, 0.03],
        ...smoothProfile(
          [
            [0.3, 0.03],
            [0.285, 0.08],
            [0.2, 0.17],
            [0.13, 0.29],
            [0.105, 0.42],
            [0.14, 0.51],
          ],
          28,
        ).slice(1),
        [0.12, 0.54],
        [0.001, 0.54],
      ],
      56,
    ),
    head: new THREE.SphereGeometry(0.19, 36, 24),
    collar: new THREE.TorusGeometry(0.15, 0.032, 14, 48).rotateX(Math.PI / 2),
    star: starGeometry(),
  }));
}

/** Board-game pawn that hops to its new step; a spinning gold star marks a finished lane. */
export const Pawn: React.FC<{ progress: number; steps: number; z: number; color: string }> = ({ progress, steps, z, color }) => {
  const geos = pawnGeos();
  const metals = useMetals();
  const mat = getEnamelMaterial(color, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, peel: [6, 6], peelStrength: 0.05 });
  const targetX = LANE_X0 + (steps > 0 ? Math.min(1, progress / steps) : 0) * (LANE_X1 - LANE_X0);
  const group = useRef<THREE.Group>(null);
  const star = useRef<THREE.Mesh>(null);
  const run = useRef({ x: targetX, from: targetX, to: targetX, t: 1, dur: 0.4 });
  const finished = steps > 0 && progress >= steps;

  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const r = run.current;
    if (r.to !== targetX) {
      r.from = r.x;
      r.to = targetX;
      r.t = 0;
      r.dur = 0.3 + Math.min(1, Math.abs(r.to - r.from) / 6) * 0.7;
    }
    if (r.t < 1) {
      r.t = Math.min(1, r.t + dt / r.dur);
      const e = r.t * r.t * (3 - 2 * r.t);
      r.x = r.from + (r.to - r.from) * e;
      const dist = Math.abs(r.to - r.from);
      g.position.set(r.x, BOARD_TOP + Math.sin(Math.PI * r.t) * Math.min(0.5, 0.18 + dist * 0.3), z);
      g.rotation.z = -Math.sin(Math.PI * r.t) * 0.22 * Math.sign(r.to - r.from);
    } else {
      g.position.set(r.x, BOARD_TOP, z);
      g.rotation.z = 0;
    }
    if (star.current) {
      star.current.rotation.y += dt * 2.2;
      star.current.position.y = 1.32 + Math.sin(clock.elapsedTime * 3) * 0.06;
    }
  });

  return (
    <group ref={group} position={[targetX, BOARD_TOP, z]}>
      <mesh geometry={geos.body} material={mat} castShadow receiveShadow />
      <mesh geometry={geos.collar} material={mat} position={[0, 0.5, 0]} castShadow />
      <mesh geometry={geos.head} material={mat} position={[0, 0.66, 0]} castShadow receiveShadow />
      {finished && <mesh ref={star} geometry={geos.star} material={metals.brass} position={[0, 1.32, 0]} scale={0.26} castShadow />}
    </group>
  );
};

/* ------------------------------------------------------------------- tray */

export const TRAY_W = 3.9;
export const TRAY_D = 2.1;
export const FELT_TOP = 0.1;

/**
 * Felt-lined walnut dice tray. The tray and whatever is thrown in it (events bubble
 * up to the group, no invisible hit volume that could shadow things behind it) are
 * the click target; `children` receives the hover state so the thrown objects can react.
 */
export const DiceTray: React.FC<{
  position: [number, number, number];
  onRoll: () => void;
  hint: boolean;
  children: (hovered: boolean) => React.ReactNode;
}> = ({ position, onRoll, hint, children }) => {
  const wood = usePaintedWood('#3b2a22', [1, 1]);
  const { hovered, handlers } = useHotspot(onRoll);
  const geos = cached('race:tray-geos', () => ({
    frame: flatExtrude(roundedRingShape(TRAY_W, TRAY_D, 0.25, 0.26), 0.34, 0.04),
    floor: flatExtrude(roundedRectShape(TRAY_W - 0.3, TRAY_D - 0.3, 0.18), FELT_TOP, 0.01),
  }));
  const felt = useMemo(() => {
    const f = getFeltMaps();
    return new THREE.MeshStandardMaterial({ map: f.map, normalMap: f.normal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 1, metalness: 0, envMapIntensity: 0.3 });
  }, []);
  return (
    <group position={position} {...handlers}>
      <mesh geometry={geos.frame} material={wood} castShadow receiveShadow />
      <mesh geometry={geos.floor} material={felt} receiveShadow />
      <Halo radius={1.18} hovered={hovered} hint={hint} position={[0, FELT_TOP + 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      {children(hovered)}
    </group>
  );
};

/* ---------------------------------------------------------------- bar chart */

const BAR_R = 0.28;

function barGeos() {
  return cached('race:bar-geos', () => ({
    body: new THREE.CylinderGeometry(BAR_R, BAR_R, 1, 40).translate(0, 0.5, 0),
    cap: new THREE.SphereGeometry(BAR_R, 40, 24, 0, TAU, 0, Math.PI / 2),
  }));
}

/** One glossy column of the sums chart; it eases to its new height whenever the count changes. */
export const Bar: React.FC<{ index: number; freq: number; maxFreq: number }> = ({ index, freq, maxFreq }) => {
  const geos = barGeos();
  const sum = index + 2;
  const seven = sum === 7;
  const mat = getEnamelMaterial(seven ? '#e08a10' : '#2e5797', { roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, peel: [6, 6], peelStrength: 0.05 });
  const total = BAR_BASE_H + (maxFreq > 0 ? freq / maxFreq : 0) * BAR_MAX_H;
  const body = useRef<THREE.Mesh>(null);
  const cap = useRef<THREE.Mesh>(null);
  const h = useRef(total);

  useFrame((_, dt) => {
    h.current += (total - h.current) * (1 - Math.exp(-7 * dt));
    if (Math.abs(total - h.current) < 1e-3) h.current = total;
    const bodyH = Math.max(0.001, h.current - BAR_R);
    if (body.current) body.current.scale.y = bodyH;
    if (cap.current) cap.current.position.y = bodyH;
  });

  return (
    <group position={[BAR_X0 + index * BAR_STEP, BOARD_TOP, BAR_Z]}>
      <mesh ref={body} geometry={geos.body} material={mat} castShadow receiveShadow />
      <mesh ref={cap} geometry={geos.cap} material={mat} castShadow receiveShadow />
    </group>
  );
};

/** Printed grid standing behind the bars. */
export const ChartPanel: React.FC = () => {
  const wood = usePaintedWood('#3b2a22', [1, 1]);
  const tex = getChartPanelTexture();
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0, envMapIntensity: 0.5 }), [tex]);
  const panelW = BOARD_W - 0.6;
  return (
    <group position={[0, BOARD_TOP, -BOARD_D / 2 + 0.3]}>
      <mesh position={[0, CHART_PANEL_H / 2 + 0.1, -0.06]} material={wood} castShadow receiveShadow>
        <boxGeometry args={[panelW + 0.3, CHART_PANEL_H + 0.3, 0.1]} />
      </mesh>
      <mesh position={[0, CHART_PANEL_H / 2, 0]} material={mat} receiveShadow>
        <planeGeometry args={[panelW, CHART_PANEL_H]} />
      </mesh>
    </group>
  );
};
