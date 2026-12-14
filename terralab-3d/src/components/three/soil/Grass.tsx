import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mulberry32 } from './noise';

/* ============================================================================
 * GrassField — thousands of instanced curved grass blades on a rectangle,
 * swaying in the wind (vertex shader), darker & glossier when wet.
 * ========================================================================== */

function bladeGeometry() {
  const g = new THREE.PlaneGeometry(0.022, 1, 1, 4);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i);
    p.setX(i, p.getX(i) * (1 - t * 0.85));
    p.setZ(i, t * t * 0.18);
  }
  g.computeVertexNormals();
  return g;
}

export interface GrassFieldProps {
  width: number;
  depth: number;
  /** surface height at (x, z) */
  y: number | ((x: number, z: number) => number);
  density?: number;
  height?: number;
  center?: [number, number];
  /** 0 dry … 1 soaked */
  wet?: number;
  /** skip blades inside these rects [x0, z0, x1, z1] */
  exclude?: Array<[number, number, number, number]>;
  seed?: number;
}

export const GrassField: React.FC<GrassFieldProps> = ({ width, depth, y, density = 900, height = 0.11, center = [0, 0], wet = 0, exclude = [], seed = 7 }) => {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geom = useMemo(() => bladeGeometry(), []);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float h = position.y;
           vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           float sw = sin(uTime * 1.7 + wp.x * 1.3 + wp.z * 0.9) * 0.06 + sin(uTime * 3.1 + wp.x * 4.0) * 0.015;
           transformed.x += sw * h * h;`,
        );
    };
    return m;
  }, [uniforms]);
  const count = Math.round(width * depth * density);
  const yf = useMemo(() => (typeof y === 'function' ? y : () => y), [y]);
  const exKey = JSON.stringify(exclude);
  const layout = useRef<Array<{ m: THREE.Matrix4; c: THREE.Color }>>([]);
  useMemo(() => {
    // fill matrices + colours once per layout
    const r = mulberry32(seed);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const col = new THREE.Color();
    const greens = ['#4f8f2f', '#5fa236', '#3f7a27', '#6fae3f', '#86b84b'];
    const arr: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
    for (let i = 0; i < count; i++) {
      const x = center[0] + (r() - 0.5) * width;
      const z = center[1] + (r() - 0.5) * depth;
      if (exclude.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) continue;
      const h = height * (0.55 + r() * 0.8);
      e.set((r() - 0.5) * 0.5, r() * Math.PI * 2, (r() - 0.5) * 0.4);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, yf(x, z) - 0.01, z), q, new THREE.Vector3(0.8 + r() * 0.5, h, 1));
      col.set(greens[Math.floor(r() * greens.length)]).multiplyScalar(0.85 + r() * 0.3);
      if (r() < 0.06) col.set('#b8a45a');
      arr.push({ m: m.clone(), c: col.clone() });
    }
    layout.current = arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, width, depth, height, center[0], center[1], yf, exKey, seed]);
  const applied = useRef<unknown>(null);
  const dry = useMemo(() => new THREE.Color('#ffffff'), []);
  const soaked = useMemo(() => new THREE.Color('#9fb59a'), []);
  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime;
    mat.color.copy(dry).lerp(soaked, wet);
    mat.roughness = 0.62 - wet * 0.42;
    const im = mesh.current;
    if (!im || applied.current === layout.current) return;
    layout.current.forEach((b, i) => {
      im.setMatrixAt(i, b.m);
      im.setColorAt(i, b.c);
    });
    im.count = layout.current.length;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    applied.current = layout.current;
  });
  return <instancedMesh ref={mesh} args={[geom, mat, Math.max(1, count)]} receiveShadow frustumCulled={false} />;
};
