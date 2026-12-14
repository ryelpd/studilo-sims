import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SoilMaterial, TILE, type TexId } from '../textures';
import { fbm } from './noise';
import { slabGeometry } from './slabGeometry';

/* ============================================================================
 * SoilColumn — a 3D soil monolith (penampang tanah) made of textured horizon
 * slabs with wavy interfaces. Used by every module.
 *  - layers are listed top → bottom with a thickness (world units)
 *  - `tilt` tilts the land surface (relief); the base stays flat
 *  - `explode` pulls the slabs apart vertically (exploded view)
 *  - pointer: hover glow + onPick(layer id)
 * Layer thickness changes are eased so the profile "grows" smoothly.
 * ========================================================================== */

export interface SoilLayer {
  id: string;
  tex: TexId;
  thickness: number;
  /** texture tint multiplier */
  color?: string;
  /** interface waviness below this layer */
  wave?: number;
  roughness?: number;
  /** top face texture (only used for the top-most layer) */
  topTex?: TexId;
}

export interface SoilColumnProps {
  layers: SoilLayer[];
  width?: number;
  depth?: number;
  position?: [number, number, number];
  /** surface slope, radians (positive → higher on the left) */
  tilt?: number;
  explode?: number;
  highlight?: string | null;
  dimOthers?: boolean;
  onPick?: (id: string) => void;
  onHover?: (id: string | null) => void;
  seed?: number;
  /** eased thickness transitions */
  animate?: boolean;
  segX?: number;
}

function useEased(values: number[], animate: boolean) {
  const cur = useRef<number[]>(values.slice());
  const [, force] = useState(0);
  const target = useRef(values);
  target.current = values;
  if (cur.current.length !== values.length) cur.current = values.slice();
  useFrame((_, dt) => {
    if (!animate) {
      if (cur.current.some((v, i) => v !== values[i])) {
        cur.current = values.slice();
        force((n) => n + 1);
      }
      return;
    }
    const k = 1 - Math.exp(-dt * 5);
    let moved = false;
    cur.current = cur.current.map((v, i) => {
      const t = target.current[i];
      if (Math.abs(t - v) < 1e-3) return t;
      moved = true;
      return v + (t - v) * k;
    });
    if (moved) force((n) => (n + 1) % 1e6);
  });
  return cur.current;
}

export const SoilColumn: React.FC<SoilColumnProps> = ({
  layers,
  width = 6,
  depth = 3,
  position = [0, 0, 0],
  tilt = 0,
  explode = 0,
  highlight = null,
  dimOthers = false,
  onPick,
  onHover,
  seed = 3,
  animate = true,
  segX = 56,
}) => {
  const thick = useEased(
    layers.map((l) => l.thickness),
    animate,
  );
  const ex = useEased([explode], animate)[0];
  const total = thick.reduce((a, b) => a + b, 0);
  const slope = Math.tan(tilt);
  const [hover, setHover] = useState<string | null>(null);

  // interface i sits below layer i (i = 0 → bottom of the top layer)
  const geoms = useMemo(() => {
    const out: Array<{ geom: THREE.BufferGeometry; y0: number }> = [];
    let acc = total;
    const iface = (i: number, base: number, amp: number) => (x: number, z: number) => {
      if (i === layers.length - 1 && base <= 1e-4) return 0; // flat base
      const surf = -slope * x * Math.min(1, base / Math.max(total, 1e-3) + 0.15);
      return base + surf + amp * fbm(x * 0.55 + i * 3.1, z * 0.55, seed + i * 11);
    };
    for (let i = 0; i < layers.length; i++) {
      const t = Math.max(thick[i], 0.0005);
      const topBase = acc;
      const botBase = Math.max(0, acc - t);
      const ampTop = i === 0 ? 0.05 : (layers[i - 1].wave ?? 0.09) * Math.min(1, thick[i - 1] * 3, t * 3);
      const ampBot = i === layers.length - 1 ? 0 : (layers[i].wave ?? 0.09) * Math.min(1, t * 3, thick[i + 1] * 3);
      const top = iface(i - 1, topBase, ampTop);
      const bot = iface(i, botBase, ampBot);
      const geom = slabGeometry(width, depth, (x, z) => top(x, z), (x, z) => Math.min(bot(x, z), top(x, z) - 0.0005), segX, 16);
      out.push({ geom, y0: 0 });
      acc = botBase;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thick.map((v) => v.toFixed(3)).join(','), width, depth, slope, seed, layers.map((l) => l.id + l.tex).join(',')]);

  useEffect(() => () => geoms.forEach((g) => g.geom.dispose()), [geoms]);
  const firstVisible = thick.findIndex((t) => t >= 0.002);

  return (
    <group position={position}>
      {layers.map((l, i) => {
        const g = geoms[i];
        if (!g || thick[i] < 0.002) return null;
        const lift = ex * (layers.length - 1 - i);
        const isHi = highlight === l.id || hover === l.id;
        const dim = dimOthers && highlight && highlight !== l.id;
        return (
          <mesh
            key={l.id}
            geometry={g.geom}
            position={[0, lift, 0]}
            castShadow
            receiveShadow
            onPointerOver={
              onPick
                ? (e) => {
                    e.stopPropagation();
                    setHover(l.id);
                    onHover?.(l.id);
                    document.body.style.cursor = 'pointer';
                  }
                : undefined
            }
            onPointerOut={
              onPick
                ? () => {
                    setHover((h) => (h === l.id ? null : h));
                    onHover?.(null);
                    document.body.style.cursor = '';
                  }
                : undefined
            }
            onClick={
              onPick
                ? (e) => {
                    e.stopPropagation();
                    onPick(l.id);
                  }
                : undefined
            }
          >
            {/* BoxGeometry groups: 0 +x, 1 -x, 2 +y (top), 3 -y, 4 +z (front), 5 -z */}
            {[0, 1, 2, 3, 4, 5].map((face) => (
              <SoilMaterial
                key={face}
                attach={`material-${face}`}
                tex={face === 2 && i === firstVisible ? layers[0].topTex ?? l.topTex ?? l.tex : l.tex}
                color={dim ? '#8d949c' : l.color ?? '#ffffff'}
                roughness={l.roughness ?? 1}
                normalScale={face === 2 ? 1.1 : 0.9}
                emissive={isHi ? '#fbbf24' : '#000000'}
                emissiveIntensity={isHi ? 0.16 : 0}
              />
            ))}
          </mesh>
        );
      })}
    </group>
  );
};

/** Approximate land-surface height at x for a column of total height `total`. */
export function surfaceY(total: number, tilt: number, x: number) {
  return total - Math.tan(tilt) * x;
}

/** Height of the top of layer `index` at x (for placing labels / plants). */
export function layerTopY(layers: Array<{ thickness: number }>, index: number) {
  let y = layers.reduce((a, l) => a + l.thickness, 0);
  for (let i = 0; i < index; i++) y -= layers[i].thickness;
  return y;
}

export { TILE };
