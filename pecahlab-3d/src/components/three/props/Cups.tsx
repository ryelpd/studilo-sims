import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { cached } from '../pbr/canvas';
import {
  DECAL_RENDER_ORDER,
  GLASS_RENDER_ORDER,
  LIQUID_RENDER_ORDER,
  getEnamelMaterial,
  getGlassMaterial,
  makeLiquidMaterial,
  syncLiquidColor,
} from '../pbr/materials';
import { getCupScaleTexture, getStrawTexture } from '../pbr/printed';
import { useHighQuality } from '../quality';
import { Boing } from './Boing';
import { lathe } from './geometry';
import { LabelPlate } from './LabelPlate';

const WALL = 0.045;
const BOTTOM = 0.1;
const FOOT = 0.07;

/** Clear moulded-plastic cup: thick wall, rolled lip, thick floor. Base at y = FOOT. */
function getCupGeometry(r: number, h: number) {
  return cached(`geo:cup:${r}:${h}`, () =>
    lathe(
      [
        [0, FOOT],
        [r - 0.07, FOOT],
        [r - 0.02, FOOT + 0.02],
        [r, FOOT + 0.07],
        [r, h - 0.08],
        [r + 0.02, h - 0.03],
        [r + 0.034, h - 0.01],
        [r + 0.026, h],
        [r - WALL + 0.01, h],
        [r - WALL, h - 0.02],
        [r - WALL, FOOT + BOTTOM + 0.04],
        [r - WALL - 0.04, FOOT + BOTTOM + 0.004],
        [r - WALL - 0.09, FOOT + BOTTOM],
        [0, FOOT + BOTTOM],
      ],
      72,
    ),
  );
}

function getUnitColumn(r: number) {
  return cached(`geo:cup-column:${r}`, () => {
    const g = new THREE.CylinderGeometry(r, r, 1, 56, 1);
    g.translate(0, 0.5, 0);
    return g;
  });
}

/** Liquid column that eases its height, base and colour towards the targets. */
const LiquidColumn: React.FC<{ radius: number; baseY: number; height: number; color: string; turbidity?: number }> = ({
  radius,
  baseY,
  height,
  color,
  turbidity = 0.42,
}) => {
  const high = useHighQuality();
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useMemo(() => makeLiquidMaterial({ color, transmissive: high, turbidity }), [high, turbidity]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => mat.dispose(), [mat]);
  const target = useMemo(() => new THREE.Color(), []);
  const current = useRef<{ h: number; y: number; c: THREE.Color } | null>(null);
  if (!current.current) current.current = { h: height, y: baseY, c: new THREE.Color(color) };

  useFrame((_, dt) => {
    const m = mesh.current;
    const cur = current.current;
    if (!m || !cur) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 6);
    target.set(color);
    cur.h += (height - cur.h) * k;
    cur.y += (baseY - cur.y) * k;
    cur.c.lerp(target, k);
    m.position.y = cur.y;
    m.scale.y = Math.max(0.0015, cur.h);
    m.visible = cur.h > 0.004;
    syncLiquidColor(mat, cur.c);
  });

  return (
    <mesh
      ref={mesh}
      geometry={getUnitColumn(radius)}
      material={mat}
      position={[0, current.current.y, 0]}
      scale={[1, Math.max(0.0015, current.current.h), 1]}
      renderOrder={LIQUID_RENDER_ORDER}
      castShadow
      receiveShadow
    />
  );
};

/** The pale blue-grey of everything that is "taken away". */
const TAKEN_DRINK = '#a3b8de';

const darker = (c: string, k = 0.55) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;

export interface MeasuringCupProps {
  position: [number, number, number];
  /** 0..1 of the marked volume */
  fillRatio: number;
  color?: string;
  radius?: number;
  height?: number;
  /** equal graduation steps printed on the cup */
  ticks?: number;
  /** what the printed marks read: fractions of one (default) or whole litres */
  scaleMode?: 'fraction' | 'liter';
  label?: string;
  showLabel?: boolean;
  /** small second line on the name plate, and the colour of its top band */
  labelSub?: string;
  labelAccent?: string;
  /** a pale ghost of this much of the marked volume stacked on the drink: what was taken away */
  takenRatio?: number;
  /** a striped paper straw leaning in the drink */
  straw?: boolean;
  delay?: number;
  onActivate?: () => void;
}

/**
 * Measuring cup in clear plastic with a chunky coloured foot and handle and
 * a printed scale. Its drink is coloured like the fraction it stands for.
 */
export const MeasuringCup: React.FC<MeasuringCupProps> = ({
  position,
  fillRatio,
  color = '#2f6df6',
  radius = 0.52,
  height = 1.45,
  ticks = 10,
  scaleMode = 'fraction',
  label,
  showLabel = true,
  labelSub,
  labelAccent,
  takenRatio = 0,
  straw = false,
  delay = 0,
  onActivate,
}) => {
  const r = radius;
  const baseY = FOOT + BOTTOM;
  const usable = height - baseY - 0.14;
  const fill = THREE.MathUtils.clamp(fillRatio, 0, 1) * usable;
  const takenFill = Math.min(usable - fill, THREE.MathUtils.clamp(takenRatio, 0, 1) * usable);
  const glass = getGlassMaterial({ opacity: 0.1, edge: 0.55 });
  const accent = getEnamelMaterial(color, { roughness: 0.32 });
  // the foot's top face shows through the clear floor, so keep it cream: an empty cup must not look part-filled
  const footTop = getEnamelMaterial('#f3eee4', { roughness: 0.4 });

  const scaleTex = getCupScaleTexture(ticks, darker(color, 0.45), scaleMode);
  const decalH = usable / 0.84;
  const arc = Math.PI * 0.42;
  const decalGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(r + 0.005, r + 0.005, decalH, 32, 1, true, -arc / 2, arc);
    g.translate(0, baseY + (0.93 - 0.5) * decalH, 0);
    return g;
  }, [r, decalH, arc, baseY]);
  const decalMat = useMemo(() => new THREE.MeshStandardMaterial({ map: scaleTex, transparent: true, depthWrite: false, roughness: 0.5 }), [scaleTex]);
  useEffect(() => () => {
    decalGeo.dispose();
    decalMat.dispose();
  }, [decalGeo, decalMat]);

  const handleR = height * 0.2;
  const strawTex = getStrawTexture(color);
  const strawLen = height * 0.95;
  const strawMat = useMemo(() => {
    const t = strawTex.clone();
    t.repeat.set(1, 3);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
  }, [strawTex]);
  useEffect(() => () => strawMat.dispose(), [strawMat]);

  return (
    <Boing position={position} delay={delay} onActivate={onActivate}>
      {/* chunky coloured foot */}
      <mesh position={[0, FOOT / 2, 0]} material={[accent, footTop, accent]} castShadow receiveShadow>
        <cylinderGeometry args={[r * 1.02, r * 1.06, FOOT, 56]} />
      </mesh>
      <LiquidColumn radius={r - WALL - 0.006} baseY={baseY} height={fill} color={color} />
      {takenFill > 0.001 && <LiquidColumn radius={r - WALL - 0.006} baseY={baseY + fill} height={takenFill} color={TAKEN_DRINK} turbidity={0.12} />}
      <mesh geometry={getCupGeometry(r, height)} material={glass} renderOrder={GLASS_RENDER_ORDER} />
      <mesh geometry={decalGeo} material={decalMat} renderOrder={DECAL_RENDER_ORDER} />
      {/* looped handle */}
      <mesh position={[r + 0.012, FOOT + height * 0.52, 0]} rotation-z={-Math.PI / 2} material={accent} castShadow>
        <torusGeometry args={[handleR, 0.05, 14, 32, Math.PI]} />
      </mesh>
      {straw && (
        <mesh position={[-r * 0.3, baseY + strawLen / 2 - 0.02, -r * 0.1]} rotation-z={0.14} material={strawMat} castShadow>
          <cylinderGeometry args={[0.027, 0.027, strawLen, 12]} />
        </mesh>
      )}
      {showLabel && label && <LabelPlate text={label} sub={labelSub} accent={labelAccent ?? color} position={[0, 0, r + 0.5]} height={0.34} />}
    </Boing>
  );
};
