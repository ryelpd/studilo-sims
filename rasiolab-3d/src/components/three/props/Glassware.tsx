import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { cached, repeatClone, repeatMaps } from '../pbr/canvas';
import {
  DECAL_RENDER_ORDER,
  GLASS_RENDER_ORDER,
  LIQUID_RENDER_ORDER,
  getGlassMaterial,
  makeLiquidMaterial,
  syncLiquidColor,
} from '../pbr/materials';
import { getBeakerScaleTexture, getSyrupLabelTexture } from '../pbr/printed';
import { getCoinMaps, getCorkMaps } from '../pbr/surfaces';
import { useHighQuality } from '../quality';
import { lathe } from './geometry';

type V3 = [number, number, number];

/* ------------------------------------------------------------ beaker */

export const BEAKER = { R: 0.92, H: 2.55, wall: 0.035, bottom: 0.09 } as const;
/** Height of one "takar" (measure) of liquid in the beaker. */
export const TAKAR_H = 0.12;
export const MAX_TAKAR = 18;
const COASTER_H = 0.07;

function getBeakerGeometry() {
  return cached('geo:beaker', () => {
    const { R, H, wall, bottom } = BEAKER;
    const lip = 0.03;
    return lathe(
      [
        [0, 0],
        [R - 0.05, 0],
        [R - 0.012, 0.012],
        [R, 0.05],
        [R, H - 0.07],
        [R + lip * 0.6, H - 0.03],
        [R + lip, H - 0.008],
        [R + lip - 0.01, H],
        [R - wall + 0.006, H],
        [R - wall, H - 0.02],
        [R - wall, bottom + 0.035],
        [R - wall - 0.03, bottom + 0.004],
        [R - wall - 0.07, bottom],
        [0, bottom],
      ],
      72,
    );
  });
}

/** Unit-height cylinder with its base at y = 0 (scaled in y to the fill level). */
function getUnitColumn(r: number) {
  return cached(`geo:column:${r}`, () => {
    const g = new THREE.CylinderGeometry(r, r, 1, 72, 1);
    g.translate(0, 0.5, 0);
    return g;
  });
}

/** Liquid column that eases its fill height and colour towards the targets. */
const LiquidColumn: React.FC<{
  radius: number;
  baseY: number;
  height: number;
  color: string;
  turbidity: number;
}> = ({ radius, baseY, height, color, turbidity }) => {
  const high = useHighQuality();
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useMemo(() => makeLiquidMaterial({ color, transmissive: high, turbidity }), [high, turbidity]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => mat.dispose(), [mat]);
  const target = useMemo(() => new THREE.Color(), []);
  const current = useRef<{ h: number; c: THREE.Color } | null>(null);
  if (!current.current) current.current = { h: height, c: new THREE.Color(color) };

  useFrame((_, dt) => {
    const m = mesh.current;
    const cur = current.current;
    if (!m || !cur) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 4.5);
    target.set(color);
    cur.h += (height - cur.h) * k;
    cur.c.lerp(target, k);
    m.scale.y = Math.max(0.002, cur.h);
    syncLiquidColor(mat, cur.c);
  });

  return (
    <mesh
      ref={mesh}
      geometry={getUnitColumn(radius)}
      material={mat}
      position={[0, baseY, 0]}
      scale={[1, current.current.h, 1]}
      renderOrder={LIQUID_RENDER_ORDER}
      castShadow
      receiveShadow
    />
  );
};

/** Agglomerated-cork coaster. */
export const CorkCoaster: React.FC<{ radius?: number }> = ({ radius = 1.12 }) => {
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ ...repeatMaps(getCorkMaps(), 2.6, 2.6), roughness: 1, envMapIntensity: 0.4 }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh position={[0, COASTER_H / 2, 0]} material={mat} receiveShadow castShadow>
      <cylinderGeometry args={[radius, radius, COASTER_H, 64]} />
    </mesh>
  );
};

/**
 * Borosilicate measuring beaker on a cork coaster. The drink is `takar` measures
 * tall (one tick per measure) and its colour is supplied by the scene.
 */
export const GraduatedBeaker: React.FC<{ position: V3; takar: number; color: string }> = ({ position, takar, color }) => {
  const { R, wall, bottom } = BEAKER;
  const glass = getGlassMaterial({ opacity: 0.09, edge: 0.5 });
  const arc = Math.PI / 3;
  const decalR = R + 0.004;
  const spanUnits = MAX_TAKAR + 1.6;
  const decalH = spanUnits * TAKAR_H;
  const scaleTex = getBeakerScaleTexture(MAX_TAKAR, spanUnits, (decalR * arc) / decalH);
  const decalGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(decalR, decalR, decalH, 32, 1, true, -arc / 2, arc);
    g.translate(0, COASTER_H + bottom + decalH / 2, 0);
    return g;
  }, [decalR, decalH, arc, bottom]);
  const decalMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: scaleTex, transparent: true, depthWrite: false, roughness: 0.5 }),
    [scaleTex],
  );
  useEffect(() => () => {
    decalGeo.dispose();
    decalMat.dispose();
  }, [decalGeo, decalMat]);

  const fill = Math.min(MAX_TAKAR + 0.4, Math.max(1, takar)) * TAKAR_H;

  return (
    <group position={position}>
      <CorkCoaster />
      <LiquidColumn radius={R - wall - 0.006} baseY={COASTER_H + bottom} height={fill} color={color} turbidity={0.38} />
      <mesh geometry={getBeakerGeometry()} material={glass} position={[0, COASTER_H, 0]} renderOrder={GLASS_RENDER_ORDER} />
      <mesh geometry={decalGeo} material={decalMat} renderOrder={DECAL_RENDER_ORDER} />
    </group>
  );
};

/* ------------------------------------------------------------ syrup bottle */

function getBottleGeometry() {
  return cached('geo:bottle', () =>
    lathe(
      [
        [0, 0],
        [0.27, 0],
        [0.295, 0.02],
        [0.3, 0.07],
        [0.3, 0.76],
        [0.285, 0.86],
        [0.22, 0.98],
        [0.14, 1.08],
        [0.108, 1.15],
        [0.105, 1.3],
        [0.085, 1.3],
        [0.086, 1.15],
        [0.12, 1.07],
        [0.2, 0.97],
        [0.265, 0.86],
        [0.278, 0.76],
        [0.278, 0.07],
        [0.25, 0.045],
        [0, 0.045],
      ],
      56,
    ),
  );
}

function getSyrupGeometry() {
  return cached('geo:bottle-syrup', () =>
    lathe(
      [
        [0, 0.048],
        [0.248, 0.048],
        [0.274, 0.07],
        [0.274, 0.74],
        [0, 0.74],
      ],
      48,
    ),
  );
}

/** Glass bottle of strawberry syrup with a wrap label and a red screw cap. */
export const SyrupBottle: React.FC<{ position: V3 }> = ({ position }) => {
  const high = useHighQuality();
  const syrup = useMemo(() => {
    const m = makeLiquidMaterial({ color: '#b3122b', transmissive: high, turbidity: 0.42, ior: 1.42 });
    if (high) {
      m.attenuationDistance = 0.22;
      m.attenuationColor.set('#6a0614');
    }
    return m;
  }, [high]);
  const label = useMemo(
    () => new THREE.MeshPhysicalMaterial({ map: getSyrupLabelTexture(), roughness: 0.48, clearcoat: 0.3, envMapIntensity: 0.6 }),
    [],
  );
  const cap = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#c8102e',
        metalness: 0.35,
        roughness: 0.34,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2,
        normalMap: repeatClone(getCoinMaps('1000').edge.normalMap, 0.75, 1),
        envMapIntensity: 0.9,
      }),
    [],
  );
  useEffect(() => () => syrup.dispose(), [syrup]);
  useEffect(() => () => {
    label.dispose();
    cap.dispose();
  }, [label, cap]);

  return (
    <group position={position}>
      <mesh geometry={getSyrupGeometry()} material={syrup} renderOrder={LIQUID_RENDER_ORDER} castShadow />
      <mesh geometry={getBottleGeometry()} material={getGlassMaterial({ tint: '#f2fbf6', opacity: 0.1, edge: 0.55 })} renderOrder={GLASS_RENDER_ORDER} />
      <mesh position={[0, 0.42, 0]} material={label} castShadow receiveShadow>
        <cylinderGeometry args={[0.304, 0.304, 0.4, 56, 1, true, Math.PI, Math.PI * 2]} />
      </mesh>
      <mesh position={[0, 1.31, 0]} material={cap} castShadow receiveShadow>
        <cylinderGeometry args={[0.125, 0.125, 0.15, 40]} />
      </mesh>
    </group>
  );
};

/* ------------------------------------------------------------ water pitcher */

const PITCHER_SPOUT_PHI = -Math.PI / 2; // spout faces −x, handle on +x

function addSpout(g: THREE.LatheGeometry) {
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4 || y < 1.0) continue;
    const phi = Math.atan2(x, z);
    const w = Math.pow(Math.max(0, Math.cos(phi - PITCHER_SPOUT_PHI)), 10) * THREE.MathUtils.smoothstep(y, 1.0, 1.34);
    const k = (r + 0.15 * w) / r;
    pos.setXYZ(i, x * k, y + 0.035 * w, z * k);
  }
  g.computeVertexNormals();
  return g;
}

function getPitcherGeometry() {
  return cached('geo:pitcher', () =>
    addSpout(
      lathe(
        [
          [0, 0],
          [0.4, 0],
          [0.43, 0.02],
          [0.45, 0.08],
          [0.47, 0.45],
          [0.46, 0.85],
          [0.42, 1.16],
          [0.44, 1.3],
          [0.455, 1.34],
          [0.43, 1.34],
          [0.415, 1.3],
          [0.395, 1.17],
          [0.435, 0.85],
          [0.445, 0.45],
          [0.425, 0.09],
          [0.4, 0.06],
          [0, 0.06],
        ],
        72,
      ),
    ),
  );
}

function getPitcherWaterGeometry() {
  return cached('geo:pitcher-water', () =>
    lathe(
      [
        [0, 0.063],
        [0.398, 0.063],
        [0.422, 0.09],
        [0.441, 0.45],
        [0.432, 0.85],
        [0.414, 0.98],
        [0, 0.98],
      ],
      56,
    ),
  );
}

function getHandleGeometry() {
  return cached('geo:pitcher-handle', () => {
    const g = new THREE.TorusGeometry(0.34, 0.048, 14, 40, Math.PI);
    g.rotateZ(-Math.PI / 2);
    g.translate(0.45, 0.72, 0);
    return g;
  });
}

/** Clear glass water jug with a pulled spout and loop handle. */
export const WaterPitcher: React.FC<{ position: V3; rotationY?: number }> = ({ position, rotationY = 0 }) => {
  const high = useHighQuality();
  const water = useMemo(() => {
    if (high) {
      const m = makeLiquidMaterial({ color: '#e3f5ff', transmissive: true, turbidity: 0.04, ior: 1.333 });
      m.attenuationColor.set('#8fd0f5');
      m.attenuationDistance = 1.4;
      return m;
    }
    return new THREE.MeshPhysicalMaterial({
      color: '#b9e3f7',
      roughness: 0.05,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      clearcoat: 1,
      envMapIntensity: 1.2,
    });
  }, [high]);
  useEffect(() => () => water.dispose(), [water]);
  const glass = getGlassMaterial({ tint: '#f0f8ff', opacity: 0.09, edge: 0.55 });
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh geometry={getPitcherWaterGeometry()} material={water} renderOrder={LIQUID_RENDER_ORDER} receiveShadow />
      <mesh geometry={getPitcherGeometry()} material={glass} renderOrder={GLASS_RENDER_ORDER} />
      <mesh geometry={getHandleGeometry()} material={glass} renderOrder={GLASS_RENDER_ORDER} />
    </group>
  );
};
