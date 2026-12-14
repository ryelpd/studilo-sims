import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSoilMaps } from '../textures';

/* ============================================================================
 * Soil fauna shared by modules: segmented earthworm crawling along a path.
 * ========================================================================== */

export interface EarthwormProps {
  /** path the worm follows (looped back and forth) */
  path: THREE.Vector3[];
  length?: number;
  radius?: number;
  speed?: number;
  segments?: number;
  /** 0 → hidden/dead, 1 → active */
  activity?: number;
  phase?: number;
}

export const Earthworm: React.FC<EarthwormProps> = ({ path, length = 0.9, radius = 0.045, speed = 0.12, segments = 26, activity = 1, phase = 0 }) => {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const curve = useMemo(() => new THREE.CatmullRomCurve3(path), [path]);
  const total = useMemo(() => curve.getLength(), [curve]);
  const maps = useSoilMaps('earthworm', [1, 1]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const s = useRef(phase * total);
  const dir = useRef(1);
  useFrame(({ clock }, dt) => {
    if (!mesh.current) return;
    if (activity > 0.05) {
      s.current += dir.current * speed * activity * dt;
      if (s.current > total - 0.01) dir.current = -1;
      if (s.current < length + 0.01) dir.current = 1;
    }
    const head = THREE.MathUtils.clamp(s.current, length, total);
    for (let i = 0; i < segments; i++) {
      const d = head - (i / (segments - 1)) * length;
      const u = THREE.MathUtils.clamp(d / total, 0, 1);
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const wig = Math.sin(clock.elapsedTime * 6 * activity - i * 0.6) * 0.012 * activity;
      p.x += wig;
      q.setFromUnitVectors(up, t);
      const taper = 0.55 + 0.45 * Math.sin(Math.PI * (0.08 + 0.84 * (i / (segments - 1))));
      const clitellum = i > 5 && i < 9 ? 1.18 : 1;
      const r = radius * taper * clitellum;
      m.compose(p, q, new THREE.Vector3(r, (length / segments) * 0.95, r));
      mesh.current.setMatrixAt(i, m);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, segments]} castShadow frustumCulled={false}>
      <capsuleGeometry args={[1, 1, 6, 12]} />
      <meshPhysicalMaterial {...maps} color="#f2b8b0" roughness={0.42} clearcoat={0.6} clearcoatRoughness={0.35} />
    </instancedMesh>
  );
};
