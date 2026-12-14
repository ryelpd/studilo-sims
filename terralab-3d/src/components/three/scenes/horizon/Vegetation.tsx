import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SoilMaterial } from '../../textures';
import { Rock } from '../../soil/Organic';
import { mulberry32 } from '../../soil/noise';
import { leafCard } from './geo';
import { Scatter, type ScatterItem } from './Scatter';

/* Small tree with a leaf-card crown, grass tufts and instanced leaf litter. */

export const Tree: React.FC<{ position: [number, number, number]; height?: number; seed?: number }> = ({ position, height = 2.3, seed = 4 }) => {
  const sway = useRef<THREE.Group>(null);
  const trunkH = height * 0.62;
  const leaf = useMemo(() => leafCard(0.2, 0.11, 0.12, 5), []);
  useEffect(() => () => leaf.dispose(), [leaf]);
  const { branches, clusters, leaves } = useMemo(() => {
    const r = mulberry32(seed);
    const br = Array.from({ length: 5 }, (_, i) => {
      const a = i * 2.4 + r() * 0.5;
      const tilt = 0.55 + r() * 0.35;
      const len = height * (0.26 + r() * 0.1);
      const y0 = trunkH * (0.62 + i * 0.08);
      const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(a), Math.cos(tilt), Math.sin(tilt) * Math.sin(a));
      return { y0, len, dir, tip: new THREE.Vector3(0, y0, 0).addScaledVector(dir, len) };
    });
    const cl = [...br.map((b) => b.tip), new THREE.Vector3(0, trunkH + height * 0.22, 0)];
    const lv: ScatterItem[] = [];
    const tints = ['#a6cf6e', '#8dbd57', '#b9d982', '#7fae4c'];
    cl.forEach((c, ci) => {
      const n = ci === cl.length - 1 ? 70 : 52;
      for (let i = 0; i < n; i++) {
        const u = r() * 2 - 1;
        const th = r() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        const rad = 0.32 + r() * 0.22;
        lv.push({
          p: [c.x + s * Math.cos(th) * rad, c.y + u * rad * 0.8, c.z + s * Math.sin(th) * rad],
          r: [r() * Math.PI, r() * Math.PI * 2, r() * Math.PI],
          s: 0.8 + r() * 0.6,
          c: tints[Math.floor(r() * tints.length)],
        });
      }
    });
    return { branches: br, clusters: cl, leaves: lv };
  }, [seed, height, trunkH]);
  useFrame(({ clock }) => {
    if (sway.current) sway.current.rotation.z = Math.sin(clock.elapsedTime * 0.9 + seed) * 0.012;
  });
  const q = (d: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  return (
    <group position={position}>
      {/* root flare */}
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.12, 0.22, 0.16, 14]} />
        <SoilMaterial tex="root_bark" repeat={[1.5, 0.4]} color="#8d6e52" />
      </mesh>
      <group ref={sway}>
        <mesh position={[0, trunkH / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.065, 0.12, trunkH, 14]} />
          <SoilMaterial tex="root_bark" repeat={[1, 2.5]} color="#8a6a4e" />
        </mesh>
        {branches.map((b, i) => (
          <mesh key={i} position={new THREE.Vector3(0, b.y0, 0).addScaledVector(b.dir, b.len / 2)} quaternion={q(b.dir)} castShadow>
            <cylinderGeometry args={[0.025, 0.05, b.len, 8]} />
            <SoilMaterial tex="root_bark" repeat={[0.5, 1]} color="#86684c" />
          </mesh>
        ))}
        {clusters.map((c, i) => (
          <Rock key={i} position={[c.x, c.y, c.z]} radius={0.3} seed={i + seed * 3} tex="leaf" color="#3f6a26" lumpy={0.4} squash={0.8} repeat={1.5} />
        ))}
        <Scatter geometry={leaf} items={leaves}>
          <SoilMaterial tex="leaf" side={THREE.DoubleSide} roughness={0.65} />
        </Scatter>
      </group>
    </group>
  );
};

/** Grass tufts (instanced blades) on a surface. */
export const GrassTufts: React.FC<{ spots: Array<[number, number, number]>; seed?: number }> = ({ spots, seed = 9 }) => {
  const blade = useMemo(() => leafCard(0.3, 0.035, 0.25, 6), []);
  useEffect(() => () => blade.dispose(), [blade]);
  const items = useMemo(() => {
    const r = mulberry32(seed);
    const tints = ['#9ccc65', '#86b552', '#b2d47a'];
    const out: ScatterItem[] = [];
    spots.forEach(([x, y, z]) => {
      for (let i = 0; i < 9; i++) {
        out.push({ p: [x + (r() - 0.5) * 0.12, y, z + (r() - 0.5) * 0.12], r: [-0.25 + (r() - 0.5) * 0.4, r() * Math.PI * 2, (r() - 0.5) * 0.5], s: 0.6 + r() * 0.8, c: tints[Math.floor(r() * 3)] });
      }
    });
    return out;
  }, [spots, seed]);
  return (
    <Scatter geometry={blade} items={items} receiveShadow={false}>
      <SoilMaterial tex="leaf" side={THREE.DoubleSide} roughness={0.7} />
    </Scatter>
  );
};

export const LITTER_TINTS = ['#d8a24a', '#b9772f', '#8f5a2a', '#c9b25a', '#6e4a2a'];

/** Instanced fallen leaves lying on a surface or stuck on a cut face. */
export const LitterLeaves: React.FC<{ items: ScatterItem[]; size?: number }> = ({ items, size = 0.2 }) => {
  const g = useMemo(() => leafCard(size, size * 0.55, 0.08, 5), [size]);
  useEffect(() => () => g.dispose(), [g]);
  return (
    <Scatter geometry={g} items={items}>
      <SoilMaterial tex="leaf" side={THREE.DoubleSide} roughness={0.85} />
    </Scatter>
  );
};

/** Legume seedling (kacang): curved stem with trifoliate leaves on petioles. */
export const LegumePlant: React.FC<{ position: [number, number, number]; height?: number; vigor?: number; stress?: number; seed?: number }> = ({ position, height = 1.2, vigor = 1, stress = 0, seed = 6 }) => {
  const sway = useRef<THREE.Group>(null);
  const leaflet = useMemo(() => leafCard(0.2, 0.13, 0.04, 6), []);
  useEffect(() => () => leaflet.dispose(), [leaflet]);
  const h = height * (0.6 + 0.4 * vigor);
  const stem = useMemo(() => new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.03, h * 0.35, 0), new THREE.Vector3(-0.02, h * 0.7, 0.02), new THREE.Vector3(0.02, h, 0)]), [h]);
  const nodes = useMemo(() => {
    const r = mulberry32(seed);
    return [0.42, 0.6, 0.78, 0.96].map((u, i) => {
      const p = stem.getPoint(u);
      const yaw = i * 2.3 + r() * 0.4;
      const pet = 0.16 + (1 - u) * 0.1;
      return { p, yaw, pet, droop: 0.5 + r() * 0.2 };
    });
  }, [stem, seed]);
  useFrame(({ clock }) => {
    if (sway.current) sway.current.rotation.z = Math.sin(clock.elapsedTime * 1.1 + seed) * 0.02;
  });
  const green = new THREE.Color('#b8d98c').lerp(new THREE.Color('#d9c27a'), Math.min(1, stress)).getStyle();
  return (
    <group position={position} ref={sway}>
      <mesh castShadow>
        <tubeGeometry args={[stem, 24, 0.018, 8, false]} />
        <meshPhysicalMaterial color="#7e9a52" roughness={0.55} sheen={0.5} sheenColor="#e6f2d0" />
      </mesh>
      {nodes.map((n, i) => (
        <group key={i} position={n.p} rotation={[0, n.yaw, 0]}>
          <group rotation={[0, 0, -n.droop]}>
            <mesh position={[0, n.pet / 2, 0]} castShadow>
              <cylinderGeometry args={[0.007, 0.009, n.pet, 6]} />
              <meshStandardMaterial color="#7e9a52" roughness={0.6} />
            </mesh>
            <group position={[0, n.pet, 0]}>
              {[-0.9, 0, 0.9].map((a, k) => (
                <mesh key={k} geometry={leaflet} rotation={[-0.5 + (k === 1 ? -0.2 : 0), 0, a]} scale={k === 1 ? 1.15 : 1} castShadow>
                  <SoilMaterial tex="leaf" color={green} side={THREE.DoubleSide} roughness={0.6} />
                </mesh>
              ))}
            </group>
          </group>
        </group>
      ))}
    </group>
  );
};
