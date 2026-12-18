import React, { useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useCursor } from '@react-three/drei';
import * as THREE from 'three';
import { DECAL_RENDER_ORDER } from '../pbr/materials';
import { roundedRingShape } from './geometry';

/**
 * Direct manipulation on the table: everything the pupil can click (the gacha
 * knob, the prize wheel, the dice, the stands …) shares this pointer behaviour
 * and "click me" look.
 */

/** Warm amber that reads on white enamel, red lacquer and the oak table alike. */
export const HINT_COLOR = '#ffae1a';

/** Invisible material for hit areas: not drawn, but still hit by the pointer ray. */
export const HIT_MATERIAL = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });

/**
 * Hover + click handlers for a mesh. Passing no action turns the hotspot off.
 * Drags (orbiting the camera) never count as clicks.
 */
export function useHotspot(onActivate: (() => void) | undefined) {
  const [hovered, setHovered] = useState(false);
  const enabled = !!onActivate;
  useCursor(hovered && enabled);
  const handlers = {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      if (!enabled) return;
      e.stopPropagation();
      setHovered(true);
    },
    onPointerOut: () => setHovered(false),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (!enabled || e.delta > 3) return;
      e.stopPropagation();
      onActivate?.();
    },
  };
  return { hovered: hovered && enabled, handlers };
}

interface HaloProps {
  /** outer radius of the ring (world units of the parent) */
  radius: number;
  hovered: boolean;
  /** pulse softly until the pupil has tried it */
  hint?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
  color?: string;
}

/** Fades a halo in on hover, pulses it while `hint` is set, and breathes its scale. */
function useHaloPulse(size: number, hovered: boolean, hint: boolean) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const m = mesh.current;
    const mt = mat.current;
    if (!m || !mt) return;
    const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 3.4);
    const target = hovered ? 0.95 : hint ? 0.2 + 0.55 * pulse : 0;
    mt.opacity += (target - mt.opacity) * 0.22;
    m.visible = mt.opacity > 0.01;
    m.scale.setScalar(size * (hovered ? 1.03 : hint ? 1 + 0.045 * pulse : 1));
  });
  return { mesh, mat };
}

/** A thin ring that glows on hover and pulses while the object has not been used yet. Lies in the XY plane. */
export const Halo: React.FC<HaloProps> = ({ radius, hovered, hint = false, position, rotation, color = HINT_COLOR }) => {
  const geo = useMemo(() => new THREE.RingGeometry(0.93, 1, 80), []);
  const { mesh, mat } = useHaloPulse(radius, hovered, hint);
  return (
    <mesh ref={mesh} geometry={geo} position={position} rotation={rotation} renderOrder={DECAL_RENDER_ORDER + 1} visible={false}>
      <meshBasicMaterial ref={mat} color={color} transparent opacity={0} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
  );
};

/** The same glow as a rounded-square outline for flat cards. Lies flat (XZ plane), `size` is its side. */
export const SquareHalo: React.FC<{
  size: number;
  hovered: boolean;
  hint?: boolean;
  position?: [number, number, number];
  color?: string;
}> = ({ size, hovered, hint = false, position, color = HINT_COLOR }) => {
  const geo = useMemo(() => new THREE.ShapeGeometry(roundedRingShape(1, 1, 0.16, 0.05), 10).rotateX(-Math.PI / 2), []);
  const { mesh, mat } = useHaloPulse(size, hovered, hint);
  return (
    <mesh ref={mesh} geometry={geo} position={position} renderOrder={DECAL_RENDER_ORDER + 1} visible={false}>
      <meshBasicMaterial ref={mat} color={color} transparent opacity={0} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
  );
};
