import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SoilMaterial } from '../../textures';
import { mulberry32 } from '../../soil/noise';

/* Disturbance props for the what-if experiments: pesticide spray wand with
 * mist, and a heavy machine tyre that compacts the soil. */

/** Hand spray wand (pointing down-left) with an instanced pesticide mist. */
export const Sprayer: React.FC<{ on: boolean; nozzle: [number, number, number]; area: [number, number]; surface: number }> = ({ on, nozzle, area, surface }) => {
  const g = useRef<THREE.Group>(null);
  const mist = useRef<THREE.InstancedMesh>(null);
  const k = useRef(on ? 1 : 0);
  const drops = useMemo(() => {
    const r = mulberry32(77);
    return Array.from({ length: 160 }, () => ({ tx: area[0] + (r() - 0.5) * area[1], tz: (r() - 0.5) * 1.2, ph: r(), s: 0.006 + r() * 0.009 }));
  }, [area]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame(({ clock }, dt) => {
    k.current += ((on ? 1 : 0) - k.current) * (1 - Math.exp(-dt * 4));
    if (g.current) {
      g.current.visible = k.current > 0.02;
      g.current.position.set(nozzle[0] + (1 - k.current) * 1.5, nozzle[1] + (1 - k.current) * 1.5, nozzle[2]);
    }
    const mesh = mist.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    drops.forEach((d, i) => {
      const u = (t * 0.55 + d.ph) % 1;
      const x = THREE.MathUtils.lerp(nozzle[0], d.tx, u);
      const y = THREE.MathUtils.lerp(nozzle[1], surface + 0.05, u * u * 0.4 + u * 0.6);
      const z = THREE.MathUtils.lerp(nozzle[2], d.tz, u);
      const s = d.s * (0.7 + u * 0.8) * (on ? 1 : 0);
      m.makeScale(s, s, s).setPosition(x, y, z);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <group ref={g}>
        {/* wand tilted toward the soil */}
        <group rotation={[0, 0, -0.75]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 0.8, 12]} />
            <meshStandardMaterial color="#c7ccd1" metalness={1} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.02, 0]} rotation={[Math.PI, 0, 0]} castShadow>
            <coneGeometry args={[0.055, 0.16, 14]} />
            <meshStandardMaterial color="#b8860b" metalness={1} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.98, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.05, 0.3, 12]} />
            <meshStandardMaterial color="#1f2937" roughness={0.6} />
          </mesh>
          <mesh position={[0.06, 0.88, 0]} rotation={[0, 0, 0.3]} castShadow>
            <boxGeometry args={[0.04, 0.13, 0.035]} />
            <meshStandardMaterial color="#8f2a22" roughness={0.45} />
          </mesh>
          <mesh position={[0, 1.13, 0]} castShadow>
            <torusGeometry args={[0.03, 0.012, 8, 20]} />
            <meshStandardMaterial color="#111827" roughness={0.7} />
          </mesh>
        </group>
      </group>
      <instancedMesh ref={mist} args={[undefined, undefined, drops.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshPhysicalMaterial color="#eef3e2" roughness={0.1} clearcoat={1} transparent opacity={0.55} depthWrite={false} />
      </instancedMesh>
    </>
  );
};

/** Heavy machine tyre (axis along z) that rolls down onto the surface. */
export const Tyre: React.FC<{ on: boolean; x: number; surface: () => number; radius?: number; width?: number }> = ({ on, x, surface, radius = 0.72, width = 0.9 }) => {
  const g = useRef<THREE.Group>(null);
  const wheel = useRef<THREE.Group>(null);
  const lift = useRef(on ? 0 : 3);
  const treads = useMemo(() => Array.from({ length: 22 }, (_, i) => (i / 22) * Math.PI * 2), []);
  useFrame((_, dt) => {
    lift.current += ((on ? 0 : 3) - lift.current) * (1 - Math.exp(-dt * 3));
    if (g.current) {
      g.current.visible = lift.current < 2.9;
      g.current.position.set(x, surface() + radius + 0.06 + lift.current, 0);
    }
    if (wheel.current && on) wheel.current.rotation.z += dt * 0.15 * Math.max(0, lift.current - 0.05);
  });
  return (
    <group ref={g}>
      <group ref={wheel}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[radius - 0.06, radius - 0.06, width, 48]} />
          <meshStandardMaterial color="#1b1c1f" roughness={0.92} />
        </mesh>
        {treads.map((a, i) => (
          <mesh key={i} position={[Math.cos(a) * (radius - 0.04), Math.sin(a) * (radius - 0.04), 0]} rotation={[0, 0, a]} castShadow>
            <boxGeometry args={[0.1, 0.14, width * 0.48]} />
            <meshStandardMaterial color="#232428" roughness={0.9} />
          </mesh>
        ))}
        {treads.map((a, i) => (
          <mesh key={`b${i}`} position={[Math.cos(a + 0.12) * (radius - 0.04), Math.sin(a + 0.12) * (radius - 0.04), (i % 2 ? 1 : -1) * width * 0.26]} rotation={[0, 0, a + 0.12]}>
            <boxGeometry args={[0.09, 0.12, width * 0.44]} />
            <meshStandardMaterial color="#232428" roughness={0.9} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[radius * 0.56, radius * 0.56, width + 0.04, 32]} />
          <meshPhysicalMaterial color="#b8962f" metalness={0.55} roughness={0.42} clearcoat={0.5} clearcoatRoughness={0.3} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[radius * 0.18, radius * 0.18, width + 0.14, 16]} />
          <meshStandardMaterial color="#9ca3af" metalness={1} roughness={0.3} />
        </mesh>
      </group>
      {/* pressure arrows */}
      {[-1.4, -2.6].map((dx) => (
        <group key={dx} position={[dx, -radius + 0.32, 0.6]}>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.3, 10]} />
            <meshStandardMaterial color="#a3302a" roughness={0.45} transparent opacity={0.85} />
          </mesh>
          <mesh rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.065, 0.13, 14]} />
            <meshStandardMaterial color="#a3302a" roughness={0.45} transparent opacity={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** Hand magnifier: polished brass bezel, clear convex glass showing `view`, turned wooden handle. */
export const MagnifierModel: React.FC<{ radius: number; glow?: boolean; view?: THREE.Texture }> = ({ radius, glow, view }) => (
  <group>
    {/* bezel */}
    <mesh castShadow>
      <torusGeometry args={[radius, radius * 0.075, 20, 72]} />
      <meshPhysicalMaterial color="#c9a45c" metalness={1} roughness={0.24} clearcoat={0.4} clearcoatRoughness={0.15} emissive={glow ? '#7a4a10' : '#000000'} emissiveIntensity={glow ? 0.12 : 0} />
    </mesh>
    <mesh position={[0, 0, -radius * 0.02]}>
      <torusGeometry args={[radius * 0.955, radius * 0.03, 10, 72]} />
      <meshStandardMaterial color="#8a6a32" metalness={1} roughness={0.35} />
    </mesh>
    {/* magnified image seen through the lens */}
    {view && (
      <mesh position={[0, 0, -0.005]}>
        <circleGeometry args={[radius * 0.95, 64]} />
        <meshBasicMaterial map={view} toneMapped={false} />
      </mesh>
    )}
    {/* clear convex glass: reflections & rim only, no frosting */}
    <mesh scale={[radius * 0.95, radius * 0.95, radius * 0.1]}>
      <sphereGeometry args={[1, 48, 24]} />
      <meshPhysicalMaterial color="#ffffff" roughness={0.015} metalness={0} transmission={1} thickness={0.04} ior={1.5} clearcoat={1} clearcoatRoughness={0.02} specularIntensity={1} envMapIntensity={1.2} />
    </mesh>
    {/* ferrule + turned handle */}
    <group rotation={[0, 0, Math.PI * 0.78]}>
      <mesh position={[0, radius * 1.1, 0]} castShadow>
        <cylinderGeometry args={[radius * 0.055, radius * 0.07, radius * 0.22, 16]} />
        <meshPhysicalMaterial color="#c9a45c" metalness={1} roughness={0.25} />
      </mesh>
      <mesh position={[0, radius * 1.3, 0]} castShadow>
        <cylinderGeometry args={[radius * 0.1, radius * 0.1, radius * 0.2, 20]} />
        <meshPhysicalMaterial color="#c9a45c" metalness={1} roughness={0.22} />
      </mesh>
      <mesh position={[0, radius * 1.42, 0]} castShadow>
        <torusGeometry args={[radius * 0.1, radius * 0.018, 8, 24]} />
        <meshPhysicalMaterial color="#b08c48" metalness={1} roughness={0.3} />
      </mesh>
      <mesh position={[0, radius * 2.0, 0]} castShadow>
        <latheGeometry args={[HANDLE_PROFILE.map(([x, y]) => new THREE.Vector2(x * radius, y * radius)), 28]} />
        <SoilMaterial tex="bench_wood" repeat={[0.6, 1.2]} color="#5a3820" roughness={0.42} />
      </mesh>
    </group>
  </group>
);

/** Turned handle profile (x = radius, y = along the handle), centred on y = 0. */
const HANDLE_PROFILE: Array<[number, number]> = [
  [0.0, -0.62],
  [0.1, -0.62],
  [0.115, -0.5],
  [0.1, -0.38],
  [0.125, -0.15],
  [0.14, 0.15],
  [0.135, 0.4],
  [0.12, 0.52],
  [0.13, 0.58],
  [0.08, 0.66],
  [0.0, 0.67],
];
