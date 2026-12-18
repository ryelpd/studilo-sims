import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useHotspot } from './Hotspot';

/**
 * Toy-like life for every piece: pieces spring up when they appear, grow a little
 * under the pointer and wobble when tapped. The group origin is the piece's base,
 * so everything grows out of the table.
 */

const easeOutBack = (t: number) => {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

interface BoingProps {
  position?: [number, number, number];
  rotationY?: number;
  /** seconds to wait before springing up (stagger a row of pieces) */
  delay?: number;
  /** tap handler; also turns on the hover growth and the pointer cursor */
  onActivate?: () => void;
  /** spring up on mount (default) */
  pop?: boolean;
  hoverScale?: number;
  children?: React.ReactNode;
}

export const Boing: React.FC<BoingProps> = ({
  position,
  rotationY = 0,
  delay = 0,
  onActivate,
  pop = true,
  hoverScale = 1.045,
  children,
}) => {
  const group = useRef<THREE.Group>(null);
  const { hovered, handlers } = useHotspot(onActivate);
  const start = useRef<number | null>(null);
  const kick = useRef(0);
  const kickT = useRef(0);
  const scale = useRef(1);

  useFrame(({ clock }, rawDt) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(rawDt, 0.05);
    const now = clock.elapsedTime;
    if (start.current === null) start.current = now + delay;
    let s = 1;
    if (pop) {
      const t = (now - start.current) / 0.5;
      s = t <= 0 ? 0.0001 : t >= 1 ? 1 : Math.max(0.0001, easeOutBack(t));
    }
    scale.current += ((hovered ? hoverScale : 1) - scale.current) * Math.min(1, dt * 14);
    const k = s < 1 ? s : scale.current;
    // tap wobble: squash and a quick side-to-side rock
    kickT.current += dt;
    kick.current *= Math.exp(-dt * 4.2);
    const w = Math.sin(kickT.current * 24) * kick.current;
    g.scale.set(k * (1 + w * 0.05), k * (1 - w * 0.07), k * (1 + w * 0.05));
    g.rotation.z = w * 0.05;
  });

  return (
    <group
      ref={group}
      position={position}
      rotation-y={rotationY}
      scale={pop ? 0.0001 : 1}
      onPointerOver={handlers.onPointerOver}
      onPointerOut={handlers.onPointerOut}
      onClick={(e) => {
        if (!onActivate || e.delta > 3) return;
        kick.current = 1;
        kickT.current = 0;
        handlers.onClick(e);
      }}
    >
      {children}
    </group>
  );
};
