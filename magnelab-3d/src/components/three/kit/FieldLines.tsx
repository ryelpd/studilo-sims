import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { traceLine, type FieldFn, type TraceOptions, type Vec3 } from '../../../science/field';
import { OKABE } from './colors';

/* ============================================================================
 * Unlit field-line overlay (PRD §2): each line is a thin emissive tube with a
 * dark rim, plus small arrowheads that flow along B so direction is readable
 * without colour. Lines are re-traced only when `version` changes (dirty
 * flag) — pass e.g. a rounded magnet position.
 * ========================================================================== */

export interface FieldLinesProps {
  field: FieldFn;
  seeds: Vec3[];
  version: string | number;
  trace?: TraceOptions;
  /** also trace backwards (−B) from every seed */
  both?: boolean;
  color?: string;
  radius?: number;
  dashed?: boolean;
  opacity?: number;
  /** moving arrowheads per line */
  arrows?: number;
  flow?: number;
}

const UP = new THREE.Vector3(0, 1, 0);

export const FieldLines: React.FC<FieldLinesProps> = ({ field, seeds, version, trace, both, color = OKABE.B, radius = 0.012, dashed, opacity = 0.95, arrows = 2, flow = 0.12 }) => {
  const lines = useMemo(() => {
    const out: THREE.Vector3[][] = [];
    for (const s of seeds) {
      const fwd = traceLine(field, s, trace);
      if (both) {
        const back = traceLine(field, s, { ...trace, sign: (trace?.sign ?? 1) === 1 ? -1 : 1 }).reverse();
        out.push([...back.slice(0, -1), ...fwd]);
      } else out.push(fwd);
    }
    return out.filter((l) => l.length > 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, seeds.length]);
  const geoms = useMemo(
    () =>
      lines.map((pts) => {
        const curve = new THREE.CatmullRomCurve3(pts);
        return { curve, tube: new THREE.TubeGeometry(curve, Math.min(400, pts.length * 2), radius, 6, false), rim: new THREE.TubeGeometry(curve, Math.min(400, pts.length * 2), radius * 1.6, 6, false) };
      }),
    [lines, radius],
  );
  // free the previous tubes when the lines are re-traced (dragging a magnet re-traces often)
  useEffect(
    () => () =>
      geoms.forEach((g) => {
        g.tube.dispose();
        g.rim.dispose();
      }),
    [geoms],
  );
  const heads = useRef<THREE.InstancedMesh>(null);
  const t = useRef(0);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  const tan = useMemo(() => new THREE.Vector3(), []);
  const one = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const sign = (trace?.sign ?? 1) as number;
  useFrame((_, dt) => {
    t.current = (t.current + dt * flow) % 1;
    const im = heads.current;
    if (!im) return;
    let k = 0;
    geoms.forEach((g) => {
      for (let a = 0; a < arrows; a++) {
        let u = (t.current + a / arrows) % 1;
        if (sign < 0) u = 1 - u;
        g.curve.getPointAt(u, p);
        g.curve.getTangentAt(u, tan);
        if (sign < 0) tan.negate();
        q.setFromUnitVectors(UP, tan.normalize());
        m.compose(p, q, one);
        im.setMatrixAt(k++, m);
      }
    });
    im.count = k;
    im.instanceMatrix.needsUpdate = true;
  });
  const dashTex = useMemo(() => {
    if (!dashed) return null;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 4;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 36, 4);
    const tx = new THREE.CanvasTexture(c);
    tx.wrapS = THREE.RepeatWrapping;
    tx.repeat.set(40, 1);
    return tx;
  }, [dashed]);
  return (
    <group renderOrder={8}>
      {geoms.map((g, i) => (
        <group key={i}>
          <mesh geometry={g.rim} renderOrder={8}>
            <meshBasicMaterial color="#0b1220" transparent opacity={opacity * 0.55} depthWrite={false} toneMapped={false} alphaMap={dashTex ?? undefined} />
          </mesh>
          <mesh geometry={g.tube} renderOrder={9}>
            <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} toneMapped={false} alphaMap={dashTex ?? undefined} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={heads} args={[undefined, undefined, Math.max(1, geoms.length * arrows)]} renderOrder={10} frustumCulled={false}>
        <coneGeometry args={[radius * 3.4, radius * 9, 10]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </instancedMesh>
    </group>
  );
};
