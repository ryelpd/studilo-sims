import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { FieldFn } from '../../../science/field';
import { useUi } from '../../../store/uiStore';

/* ============================================================================
 * 3D iron filings sprinkled on a horizontal plate: thousands of tiny metallic
 * slivers (one instanced mesh) that align with B in the plane. Where the
 * field is strong they line up and gather (longer, darker, denser chains);
 * where it is weak they stay random. 4 000 instances in High PBR, 1 500 in
 * Balanced; recomputed only when `version` changes (dirty flag, PRD §5).
 * ========================================================================== */

export interface IronFilingsProps {
  field: FieldFn;
  version: string | number;
  /** plate size (x, z) and its centre */
  size: [number, number];
  center?: [number, number, number];
  /** |B| that counts as "strong" (fully aligned) */
  ref0?: number;
  /** 0..1 — sprinkle animation (filings fall in) */
  amount?: number;
  /** exclude rects in plate-local coords (under magnets) */
  holes?: Array<[number, number, number, number]>;
  seed?: number;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const IronFilings: React.FC<IronFilingsProps> = ({ field, version, size, center = [0, 0, 0], ref0 = 0.6, amount = 1, holes = [], seed = 3 }) => {
  const quality = useUi((s) => s.quality);
  const count = quality === 'high' ? 4000 : 1500;
  const mesh = useRef<THREE.InstancedMesh>(null);
  const pts = useMemo(() => {
    const r = rng(seed);
    const out: Array<[number, number, number]> = [];
    let guard = 0;
    while (out.length < count && guard++ < count * 4) {
      const x = (r() - 0.5) * size[0];
      const z = (r() - 0.5) * size[1];
      if (holes.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) continue;
      out.push([x, z, r()]);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, size[0], size[1], seed, JSON.stringify(holes)]);
  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    const p = new THREE.Vector3();
    const b = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    const show = Math.round(pts.length * Math.min(1, Math.max(0, amount)));
    pts.forEach(([x, z, r], i) => {
      p.set(center[0] + x, center[1], center[2] + z);
      field(p, b);
      const bh = Math.hypot(b.x, b.z);
      const k = Math.min(1, bh / ref0); // alignment strength
      const ang = Math.atan2(-b.z, b.x);
      const rand = (r - 0.5) * Math.PI * 2;
      const a = k > 0.05 ? ang + (1 - k) * (r - 0.5) * 2.4 : rand;
      e.set(0, a, Math.PI / 2);
      q.setFromEuler(e);
      const len = 0.035 + 0.06 * k + r * 0.02;
      s.set(1, i < show ? len : 0, 1);
      m.compose(p.set(center[0] + x, center[1] + 0.006, center[2] + z), q, s);
      im.setMatrixAt(i, m);
      col.setRGB(0.36 - 0.18 * k, 0.37 - 0.18 * k, 0.4 - 0.18 * k);
      im.setColorAt(i, col);
    });
    im.count = pts.length;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, pts, amount]);
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false} castShadow={false} receiveShadow>
      <cylinderGeometry args={[0.0045, 0.0045, 1, 4]} />
      <meshStandardMaterial color="#ffffff" metalness={0.85} roughness={0.38} />
    </instancedMesh>
  );
};
