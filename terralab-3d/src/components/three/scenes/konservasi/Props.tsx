import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SoilMaterial, useSoilMaps } from '../../textures';
import { rockGeometry, Plant } from '../../soil/Organic';
import { Earthworm } from '../../soil/Fauna';
import { fbm, mulberry32 } from '../../soil/noise';
import { Label3D } from '../../Label3D';
import { DRAIN_X, HALF_D, HALF_W, PLOT_D, PUDDLES, benchAt, surfaceY, type Puddle, type Shape } from './heightmap';
import type { PlaceTool, ScenarioId } from '../../../../science/conservation';

/* ============================================================================
 * PBR props on the Modul 4 plot. Everything that comes in numbers is
 * instanced; easing happens inside useFrame so the scene re-renders rarely.
 * ========================================================================== */

const noRaycast = () => null;
const ease = (cur: number, target: number, dt: number, speed = 3) => cur + (target - cur) * (1 - Math.exp(-dt * speed));

/* ------------------------------------------------------------ water ---- */

function blobGeometry(r: number, seed: number) {
  const seg = 48;
  const shape = new THREE.Shape();
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const rr = r * (1 + 0.22 * fbm(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3, seed));
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const g = new THREE.ShapeGeometry(shape, 1);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Glossy puddles that grow with ponding and during rain. */
export const Puddles: React.FC<{ shape: Shape; extent: number; raining: boolean; muddy?: string }> = ({ shape, extent, raining, muddy = '#8fa3a8' }) => {
  const list = PUDDLES[shape.scenario];
  return (
    <group>
      {list.map((p, i) => (
        <PuddleMesh key={i} p={p} seed={i * 5 + 3} shape={shape} target={extent * (raining ? 1 : 0.82)} color={muddy} raining={raining} />
      ))}
    </group>
  );
};

const PuddleMesh: React.FC<{ p: Puddle; seed: number; shape: Shape; target: number; color: string; raining: boolean }> = ({ p, seed, shape, target, color, raining }) => {
  const geom = useMemo(() => blobGeometry(1, seed), [seed]);
  useEffect(() => () => geom.dispose(), [geom]);
  const ref = useRef<THREE.Mesh>(null);
  const e = useRef(0);
  const cy = surfaceY(shape, p.x, p.z);
  useFrame(({ clock }, dt) => {
    e.current = ease(e.current, target, dt, 1.6);
    const m = ref.current;
    if (!m) return;
    const v = e.current;
    m.visible = v > 0.03;
    const r = p.r * (0.3 + 0.95 * v);
    m.scale.set(r, 1, r * 0.85);
    m.position.y = cy + 0.012 + 0.052 * v;
    m.rotation.y = seed;
    const mat = m.material as THREE.MeshPhysicalMaterial;
    mat.clearcoatRoughness = raining ? 0.25 + 0.1 * Math.sin(clock.elapsedTime * 20 + seed) : 0.04;
  });
  return (
    <mesh ref={ref} geometry={geom} position={[p.x, cy, p.z]} raycast={noRaycast} receiveShadow renderOrder={8}>
      <meshPhysicalMaterial color={color} roughness={0.03} metalness={0.1} ior={1.33} reflectivity={0.6} clearcoat={1} transparent opacity={0.9} envMapIntensity={1.8} />
    </mesh>
  );
};

/* ---------------------------------------------------------- plastic ---- */

interface LitterItem {
  kind: 'botol' | 'kantong' | 'saset' | 'gelas';
  x: number;
  z: number;
  yaw: number;
  color: string;
  seed: number;
}

const LITTER: LitterItem[] = (() => {
  const r = mulberry32(77);
  const kinds: LitterItem['kind'][] = ['botol', 'kantong', 'saset', 'gelas', 'kantong', 'saset', 'botol', 'kantong', 'saset', 'gelas', 'kantong', 'saset', 'kantong', 'saset'];
  const colors = { botol: ['#d9f1ff', '#bfe8d0'], kantong: ['#f4f4f2', '#d23b3b', '#1f2937', '#2f7bd8'], saset: ['#f59e0b', '#16a34a', '#db2777', '#0ea5e9'], gelas: ['#f8fafc'] };
  return kinds.map((kind, i) => {
    const c = colors[kind];
    return { kind, x: -3.9 + r() * 7.2, z: -1.8 + r() * 3.6, yaw: r() * Math.PI * 2, color: c[Math.floor(r() * c.length)], seed: i + 3 };
  });
})();

export const PlasticLitter: React.FC<{ shape: Shape; present: boolean }> = ({ shape, present }) => {
  const g = useRef<THREE.Group>(null);
  const k = useRef(present ? 1 : 0);
  useFrame((_, dt) => {
    k.current = ease(k.current, present ? 1 : 0, dt, 3);
    if (!g.current) return;
    g.current.visible = k.current > 0.02;
    g.current.children.forEach((c, i) => {
      const s = THREE.MathUtils.clamp(k.current * 1.4 - (i % 5) * 0.08, 0, 1);
      c.scale.setScalar(Math.max(0.001, s));
    });
  });
  return (
    <group ref={g}>
      {LITTER.map((it, i) => (
        <group key={i} position={[it.x, surfaceY(shape, it.x, it.z) + 0.02, it.z]} rotation={[0, it.yaw, 0]}>
          <LitterPiece it={it} />
        </group>
      ))}
    </group>
  );
};

const LitterPiece: React.FC<{ it: LitterItem }> = ({ it }) => {
  const bag = useMemo(() => (it.kind === 'kantong' ? rockGeometry(0.16, it.seed, 0.7, 2, 0.35) : null), [it.kind, it.seed]);
  useEffect(() => () => bag?.dispose(), [bag]);
  if (it.kind === 'botol')
    return (
      <group rotation={[0, 0, Math.PI / 2]} position={[0, 0.05, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.24, 20]} />
          <meshPhysicalMaterial color={it.color} roughness={0.08} transmission={0.85} thickness={0.04} ior={1.5} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, 0.15, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.05, 0.07, 16]} />
          <meshPhysicalMaterial color={it.color} roughness={0.08} transmission={0.85} thickness={0.04} ior={1.5} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, 0.2, 0]} castShadow>
          <cylinderGeometry args={[0.026, 0.026, 0.03, 14]} />
          <meshStandardMaterial color="#1d4ed8" roughness={0.45} />
        </mesh>
      </group>
    );
  if (it.kind === 'kantong')
    return (
      <mesh geometry={bag!} castShadow position={[0, 0.03, 0]}>
        <meshPhysicalMaterial color={it.color} roughness={0.38} sheen={0.6} sheenRoughness={0.4} transmission={it.color === '#f4f4f2' ? 0.25 : 0} thickness={0.02} side={THREE.DoubleSide} />
      </mesh>
    );
  if (it.kind === 'saset')
    return (
      <mesh castShadow rotation={[0.05, 0, 0.08]} position={[0, 0.006, 0]}>
        <boxGeometry args={[0.2, 0.008, 0.13]} />
        <meshStandardMaterial color={it.color} roughness={0.25} metalness={0.55} />
      </mesh>
    );
  return (
    <mesh castShadow rotation={[0, 0, Math.PI / 2 - 0.15]} position={[0, 0.045, 0]}>
      <cylinderGeometry args={[0.06, 0.042, 0.12, 18, 1, true]} />
      <meshPhysicalMaterial color={it.color} roughness={0.3} transmission={0.4} thickness={0.01} side={THREE.DoubleSide} />
    </mesh>
  );
};

/* -------------------------------------------------------- detergent ---- */

const PIPE_X = 3.0;

/** Grey-water pipe through a low wall at the back + foam around puddles. */
export const Greywater: React.FC<{ shape: Shape; foam: number; filtered: boolean; flowing: boolean }> = ({ shape, foam, filtered, flowing }) => {
  const y = surfaceY(shape, PIPE_X, -HALF_D + 0.1);
  return (
    <group>
      {/* low brick/concrete wall at the back edge */}
      <mesh position={[PIPE_X, y + 0.3, -HALF_D - 0.16]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.75, 0.3]} />
        <SoilMaterial tex="bedrock_r" color="#c9c3b8" repeat={[0.6, 0.6]} />
      </mesh>
      <mesh position={[PIPE_X, y + 0.25, -HALF_D + 0.12]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.62, 20]} />
        <meshStandardMaterial color="#9ca3af" roughness={0.35} metalness={0.05} />
      </mesh>
      <mesh position={[PIPE_X, y + 0.25, -HALF_D + 0.44]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.07, 0.012, 8, 20]} />
        <meshStandardMaterial color="#6b7280" roughness={0.4} />
      </mesh>
      {flowing && <PipeStream x={PIPE_X} y={y + 0.25} z={-HALF_D + 0.45} bottom={y + 0.02} />}
      {filtered && (
        <group position={[PIPE_X, y, -HALF_D + 0.55]}>
          {/* gravel biofilter box under the outlet */}
          <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.5, 0.12, 0.4]} />
            <meshStandardMaterial color="#a8a29e" roughness={0.9} />
          </mesh>
          <GravelHeap n={18} r={0.2} seed={4} y={0.13} />
        </group>
      )}
      <Foam shape={shape} amount={foam} />
    </group>
  );
};

const PipeStream: React.FC<{ x: number; y: number; z: number; bottom: number }> = ({ x, y, z, bottom }) => {
  const h = Math.max(0.05, y - bottom);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.scale.x = 1 + 0.15 * Math.sin(clock.elapsedTime * 14);
  });
  return (
    <mesh ref={ref} position={[x, bottom + h / 2, z + 0.05]} raycast={noRaycast}>
      <cylinderGeometry args={[0.035, 0.05, h, 12, 1, true]} />
      <meshPhysicalMaterial color="#e8eef2" roughness={0.1} transmission={0.6} thickness={0.05} transparent opacity={0.7} />
    </mesh>
  );
};

const GravelHeap: React.FC<{ n: number; r: number; seed: number; y: number }> = ({ n, r, seed, y }) => {
  const geom = useMemo(() => rockGeometry(0.045, seed, 0.4, 1, 0.8), [seed]);
  const maps = useSoilMaps('bedrock_r', [0.3, 0.3]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const rr = mulberry32(seed);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const a = rr() * Math.PI * 2;
      const d = Math.sqrt(rr()) * r;
      m.compose(new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d * 0.8), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr() * 3, rr() * 3, 0)), new THREE.Vector3(1, 1, 1).multiplyScalar(0.7 + rr() * 0.6));
      ref.current?.setMatrixAt(i, m);
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [n, r, seed, y]);
  useEffect(() => () => geom.dispose(), [geom]);
  return (
    <instancedMesh ref={ref} args={[geom, undefined, n]} castShadow receiveShadow>
      <meshStandardMaterial {...maps} roughness={0.9} />
    </instancedMesh>
  );
};

/** Detergent foam: clusters of bubbles around puddles and along the grey-water trail. */
const Foam: React.FC<{ shape: Shape; amount: number }> = ({ shape, amount }) => {
  const N = 150;
  const ref = useRef<THREE.InstancedMesh>(null);
  const pts = useMemo(() => {
    const r = mulberry32(31);
    const out: Array<{ x: number; z: number; s: number; w: number }> = [];
    const puddles = PUDDLES[shape.scenario];
    for (let i = 0; i < N; i++) {
      if (i < 50) {
        // trail from the pipe to the nearest puddle
        const t = r();
        const p = puddles[1] ?? { x: PIPE_X, z: 0, r: 0.5 };
        out.push({ x: THREE.MathUtils.lerp(PIPE_X, p.x, t) + (r() - 0.5) * 0.25, z: THREE.MathUtils.lerp(-HALF_D + 0.5, p.z, t) + (r() - 0.5) * 0.25, s: 0.03 + r() * 0.05, w: r() });
      } else {
        const p = puddles[Math.floor(r() * puddles.length)] ?? { x: 0, z: 0, r: 1 };
        const a = r() * Math.PI * 2;
        const d = p.r * (0.55 + r() * 0.45);
        out.push({ x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d * 0.85, s: 0.025 + r() * 0.055, w: r() });
      }
    }
    return out;
  }, [shape.scenario]);
  const ys = useMemo(() => pts.map((p) => surfaceY(shape, p.x, p.z)), [pts, shape]);
  const k = useRef(amount);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame(({ clock }, dt) => {
    k.current = ease(k.current, amount, dt, 1.5);
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = k.current > 0.02;
    if (!mesh.visible) return;
    pts.forEach((p, i) => {
      const on = THREE.MathUtils.clamp((k.current - p.w * 0.9) * 4, 0, 1);
      const s = p.s * on * (1 + 0.06 * Math.sin(clock.elapsedTime * 2 + i));
      m.makeScale(s, s * 0.7, s).setPosition(p.x, ys[i] + 0.06 + s * 0.3, p.z);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} raycast={noRaycast} castShadow frustumCulled={false}>
      <sphereGeometry args={[1, 14, 10]} />
      <meshPhysicalMaterial color="#ffffff" roughness={0.15} transmission={0.35} thickness={0.2} iridescence={0.6} iridescenceIOR={1.3} clearcoat={1} />
    </instancedMesh>
  );
};

/* -------------------------------------------------------- pH meter ----- */

export const PhMeter: React.FC<{ position: [number, number, number]; pH: number; label: string }> = ({ position, pH, label }) => {
  const col = pH < 5.5 ? '#dc2626' : pH < 6.0 ? '#ea580c' : pH <= 7.3 ? '#16a34a' : '#7c3aed';
  return (
    <group position={position}>
      <mesh position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.012, 0.5, 12]} />
        <meshStandardMaterial color="#d1d5db" metalness={1} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[0.2, 0.34, 0.08]} />
        <meshPhysicalMaterial color="#facc15" roughness={0.4} clearcoat={0.5} />
      </mesh>
      <mesh position={[0, 0.47, 0.041]}>
        <boxGeometry args={[0.15, 0.1, 0.005]} />
        <meshStandardMaterial color="#0f172a" emissive={col} emissiveIntensity={0.35} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.34, 0.041]}>
        <cylinderGeometry args={[0.025, 0.025, 0.01, 16]} />
        <meshStandardMaterial color="#334155" roughness={0.5} />
      </mesh>
      <Label3D position={[0, 0.72, 0]} side="center" title={label} sub="pH meter tanah" color={col} />
    </group>
  );
};

/* -------------------------------------------------------- biopori ------ */

export const BioporiHole: React.FC<{ x: number; z: number; shape: Shape; onClick?: () => void; showSection: boolean; label?: boolean }> = ({ x, z, shape, onClick, showSection, label }) => {
  const y = surfaceY(shape, x, z);
  const yf = surfaceY(shape, x, HALF_D);
  const depth = Math.min(1.0, yf - 0.12);
  return (
    <group>
      <group position={[x, y, z]} onClick={onClick ? (e) => (e.stopPropagation(), onClick()) : undefined}>
        <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.11, 0.115, 0.08, 24, 1, true]} />
          <meshStandardMaterial color="#e5e7eb" roughness={0.45} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <torusGeometry args={[0.11, 0.012, 8, 24]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.1, 20]} />
          <SoilMaterial tex="compost" repeat={[0.15, 0.15]} />
        </mesh>
        {/* hit area for removal */}
        {onClick && (
          <mesh position={[0, 0.08, 0]} visible={false}>
            <cylinderGeometry args={[0.22, 0.22, 0.3, 10]} />
          </mesh>
        )}
      </group>
      {showSection && (
        <group position={[x, yf, HALF_D + 0.004]}>
          <mesh position={[0, -depth / 2, 0]} raycast={noRaycast}>
            <planeGeometry args={[0.13, depth]} />
            <SoilMaterial tex="compost" repeat={[0.1, 0.6]} />
          </mesh>
          <mesh position={[0, -depth, 0]} raycast={noRaycast}>
            <circleGeometry args={[0.065, 16, Math.PI, Math.PI]} />
            <SoilMaterial tex="compost" repeat={[0.1, 0.1]} />
          </mesh>
          {label && <Label3D position={[0.08, -depth * 0.55, 0]} side="right" title="Penampang lubang biopori" sub="± 100 cm, berisi sampah organik" color="#78350f" small />}
        </group>
      )}
    </group>
  );
};

/* ------------------------------------------------------- cover crop ---- */

function bladeGeometry() {
  const g = new THREE.PlaneGeometry(0.55, 1, 2, 5);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + 0.5;
    const x = p.getX(i);
    const taper = Math.sin(Math.PI * Math.min(1, y * 1.02)) * 0.95 + 0.05;
    p.setXYZ(i, x * taper, y, 0.25 * y * y - Math.abs(x) * 0.3);
  }
  g.computeVertexNormals();
  return g;
}

/** Instanced ground-cover patch; radius and leaf size grow with `growth`. */
export const CoverPatch: React.FC<{ x: number; z: number; shape: Shape; growth: number; seed: number; tint?: string; count?: number; onClick?: () => void }> = ({ x, z, shape, growth, seed, tint = '#ffffff', count = 150, onClick }) => {
  const geom = useMemo(bladeGeometry, []);
  useEffect(() => () => geom.dispose(), [geom]);
  const maps = useSoilMaps('leaf', [1, 1]);
  const ref = useRef<THREE.InstancedMesh>(null);
  const leaves = useMemo(() => {
    const r = mulberry32(seed);
    return Array.from({ length: count }, () => ({ a: r() * Math.PI * 2, d: Math.sqrt(r()), yaw: r() * Math.PI * 2, tilt: 0.5 + r() * 0.7, s: 0.7 + r() * 0.5, w: r() }));
  }, [count, seed]);
  const g = useRef(0);
  const dirty = useRef(true);
  const key = `${shape.terr.toFixed(3)}|${shape.drain.toFixed(3)}`;
  useEffect(() => {
    dirty.current = true;
  }, [key, x, z]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const eu = useMemo(() => new THREE.Euler(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const prev = g.current;
    g.current = ease(g.current, growth, dt, 1.4);
    const mesh = ref.current;
    if (!mesh) return;
    if (Math.abs(prev - g.current) < 1e-4 && !dirty.current) return;
    dirty.current = false;
    const R = 0.35 + 0.75 * g.current;
    leaves.forEach((l, i) => {
      const on = THREE.MathUtils.clamp((g.current + 0.15 - l.w * 0.7) * 3, 0, 1);
      const px = x + Math.cos(l.a) * l.d * R;
      const pz = THREE.MathUtils.clamp(z + Math.sin(l.a) * l.d * R, -HALF_D + 0.05, HALF_D - 0.05);
      const cx = THREE.MathUtils.clamp(px, -HALF_W + 0.05, HALF_W - 0.05);
      v.set(cx, surfaceY(shape, cx, pz) - 0.01, pz);
      eu.set(-l.tilt, l.yaw, 0, 'YXZ');
      q.setFromEuler(eu);
      const s = (0.1 + 0.14 * g.current) * l.s * on;
      sc.set(s, s, s);
      m.compose(v, q, sc);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <group onClick={onClick ? (e) => (e.stopPropagation(), onClick()) : undefined}>
      <instancedMesh ref={ref} args={[geom, undefined, count]} castShadow receiveShadow frustumCulled={false}>
        <meshStandardMaterial {...maps} color={tint} side={THREE.DoubleSide} roughness={0.65} />
      </instancedMesh>
      {onClick && (
        <mesh position={[x, surfaceY(shape, x, z) + 0.1, z]} visible={false}>
          <cylinderGeometry args={[0.6, 0.6, 0.3, 12]} />
        </mesh>
      )}
    </group>
  );
};

/* ------------------------------------------------------------ legume --- */

export const LegumeRow: React.FC<{ x: number; z: number; shape: Shape; vigor: number; growth: number; seed: number; onClick?: () => void }> = ({ x, z, shape, vigor, growth, seed, onClick }) => {
  const near = z > HALF_D - 0.75;
  const offsets = [-0.32, 0, 0.32];
  return (
    <group onClick={onClick ? (e) => (e.stopPropagation(), onClick()) : undefined}>
      {offsets.map((dx, i) => {
        const px = THREE.MathUtils.clamp(x + dx, -HALF_W + 0.1, HALF_W - 0.1);
        const pz = z + (i - 1) * 0.08;
        const y = surfaceY(shape, px, pz);
        const front = near && i === 1;
        return (
          <Plant
            key={i}
            position={[px, y, pz]}
            height={0.25 + 0.4 * growth}
            vigor={Math.round(vigor * 20) / 20}
            leaves={9}
            seed={seed + i}
            nodules
            showRoots={front}
            rootZ={front ? HALF_D + 0.03 - pz : 0}
            rootDepth={0.45}
            rootSpread={0.35}
          />
        );
      })}
      {onClick && (
        <mesh position={[x, surfaceY(shape, x, z) + 0.25, z]} visible={false}>
          <boxGeometry args={[1, 0.6, 0.5]} />
        </mesh>
      )}
    </group>
  );
};

/* ---------------------------------------------------------- worms ------ */

export const WormSpot: React.FC<{ x: number; z: number; shape: Shape; activity: number; seed: number; onClick?: () => void }> = ({ x, z, shape, activity, seed, onClick }) => {
  const paths = useMemo(() => {
    const r = mulberry32(seed);
    return [0, 1].map((k) => {
      const a0 = r() * Math.PI * 2;
      return Array.from({ length: 5 }, (_, i) => {
        const a = a0 + i * 0.5 * (k ? 1 : -1);
        const d = 0.12 + i * 0.07;
        const px = x + Math.cos(a) * d;
        const pz = z + Math.sin(a) * d;
        return new THREE.Vector3(px, surfaceY(shape, px, pz) + 0.035, pz);
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [x, z, seed, shape.terr.toFixed(2), shape.drain.toFixed(2)]);
  const castGeom = useMemo(() => rockGeometry(0.035, seed, 0.6, 1, 0.6), [seed]);
  const maps = useSoilMaps('horizon_o', [0.3, 0.3]);
  const casts = useMemo(() => {
    const r = mulberry32(seed + 9);
    return Array.from({ length: 10 }, () => [x + (r() - 0.5) * 0.3, z + (r() - 0.5) * 0.3, 0.7 + r() * 0.7] as const);
  }, [x, z, seed]);
  return (
    <group onClick={onClick ? (e) => (e.stopPropagation(), onClick()) : undefined}>
      {casts.map(([cx, cz, s], i) => (
        <mesh key={i} geometry={castGeom} position={[cx, surfaceY(shape, cx, cz) + 0.01, cz]} scale={s * (0.4 + 0.6 * activity)} castShadow receiveShadow>
          <meshStandardMaterial {...maps} roughness={0.9} />
        </mesh>
      ))}
      {activity > 0.08 && paths.map((p, i) => <Earthworm key={i} path={p} length={0.32} radius={0.022} speed={0.07} activity={activity} phase={i * 0.4} />)}
      {onClick && (
        <mesh position={[x, surfaceY(shape, x, z) + 0.1, z]} visible={false}>
          <cylinderGeometry args={[0.4, 0.4, 0.3, 10]} />
        </mesh>
      )}
    </group>
  );
};

/** Worms in the topsoil of the front cut face (appear as organisms recover). */
export const FaceWorms: React.FC<{ shape: Shape; count: number; activity: number }> = ({ shape, count, activity }) => {
  const xs = [-3.3, -1.2, 1.0, 2.6];
  const paths = useMemo(
    () =>
      xs.map((x0, i) =>
        Array.from({ length: 5 }, (_, k) => {
          const x = x0 + k * 0.22;
          const top = surfaceY(shape, x, HALF_D);
          return new THREE.Vector3(x, top - 0.12 - shape.aThick * (0.25 + 0.3 * Math.sin(k * 1.3 + i)), HALF_D + 0.025);
        }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shape.scenario, shape.terr.toFixed(2), shape.drain.toFixed(2), shape.aThick.toFixed(2)],
  );
  return (
    <group>
      {paths.slice(0, count).map((p, i) => (
        <Earthworm key={i} path={p} length={0.45} radius={0.028} speed={0.06} activity={activity} phase={i * 0.3} />
      ))}
    </group>
  );
};

/* ------------------------------------------------------------ mulch ---- */

export const MulchStraws: React.FC<{ shape: Shape; on: boolean }> = ({ shape, on }) => {
  const N = 520;
  const maps = useSoilMaps('mulch', [0.2, 1]);
  const ref = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => {
    const r = mulberry32(12);
    return Array.from({ length: N }, () => ({ x: (r() - 0.5) * (2 * HALF_W - 0.2), z: (r() - 0.5) * (PLOT_D - 0.2), yaw: r() * Math.PI, len: 0.12 + r() * 0.16, w: r() }));
  }, []);
  const ys = useMemo(() => items.map((it) => surfaceY(shape, it.x, it.z)), [items, shape]);
  const k = useRef(0);
  const dirty = useRef(true);
  useEffect(() => {
    dirty.current = true;
  }, [ys]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const eu = useMemo(() => new THREE.Euler(), []);
  useFrame((_, dt) => {
    const prev = k.current;
    k.current = ease(k.current, on ? 1 : 0, dt, 3);
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = k.current > 0.01;
    if (Math.abs(prev - k.current) < 1e-4 && !dirty.current) return;
    dirty.current = false;
    items.forEach((it, i) => {
      const s = THREE.MathUtils.clamp((k.current - it.w * 0.6) * 2.5, 0, 1);
      eu.set(Math.PI / 2, 0, it.yaw);
      q.setFromEuler(eu);
      m.compose(new THREE.Vector3(it.x, ys[i] + 0.025, it.z), q, new THREE.Vector3(s, it.len * s, s));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} raycast={noRaycast} castShadow receiveShadow frustumCulled={false}>
      <cylinderGeometry args={[0.009, 0.009, 1, 5]} />
      <meshStandardMaterial {...maps} color="#f5e3b5" roughness={0.85} />
    </instancedMesh>
  );
};

/* -------------------------------------------------------- sediment ----- */

/** Soil particles washed downhill by runoff; trapped by terrace lips. */
export const SedimentFlow: React.FC<{ shape: Shape; amount: number; active: boolean }> = ({ shape, amount, active }) => {
  const N = 180;
  const geom = useMemo(() => rockGeometry(0.06, 5, 0.5, 1, 0.7), []);
  useEffect(() => () => geom.dispose(), [geom]);
  const maps = useSoilMaps('horizon_a', [0.2, 0.2]);
  const ref = useRef<THREE.InstancedMesh>(null);
  const shapeRef = useRef(shape);
  shapeRef.current = shape;
  const parts = useMemo(() => {
    const r = mulberry32(8);
    return Array.from({ length: N }, () => ({ x: -HALF_W + r() * 2 * HALF_W, z: (r() - 0.5) * (PLOT_D - 0.4), y: 0, vy: 0, fall: false, v: 0.5 + r() * 0.7, rnd: r }));
  }, []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const live = useRef(0);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    live.current = ease(live.current, active ? amount : 0, dt, 2);
    const n = Math.round(N * live.current);
    mesh.count = n;
    mesh.visible = n > 0;
    if (!n) return;
    const s = shapeRef.current;
    const step = Math.min(dt, 0.05);
    for (let i = 0; i < n; i++) {
      const p = parts[i];
      if (!p.fall) {
        const bench = benchAt(p.x);
        const v = p.v * (s.terr > 0.5 ? 0.35 : 1);
        p.x += v * step;
        const nb = benchAt(p.x);
        if (s.terr > 0.5 && (nb.i !== bench.i || nb.f > 0.76)) {
          // trapped behind the bund: settles, then a new grain starts
          p.x = -HALF_W + p.rnd() * 2 * HALF_W;
        }
        p.y = surfaceY(s, Math.min(p.x, HALF_W - 0.01), p.z) + 0.03;
        if (p.x > HALF_W) {
          p.fall = true;
          p.vy = 0;
        }
      } else {
        p.vy -= 9.8 * step;
        p.y += p.vy * step;
        p.x += 0.4 * step;
        if (p.y < 0.12) {
          p.fall = false;
          p.x = -HALF_W + p.rnd() * 2 * HALF_W;
          p.z = (p.rnd() - 0.5) * (PLOT_D - 0.4);
        }
      }
      m.makeTranslation(p.x, p.y, p.z);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geom, undefined, N]} raycast={noRaycast} castShadow frustumCulled={false}>
      <meshStandardMaterial {...maps} color="#e6c29a" roughness={0.95} />
    </instancedMesh>
  );
};

/** Pile of eroded topsoil at the toe of the slope. */
export const SedimentFan: React.FC<{ size: number; label?: string; sub?: string }> = ({ size, label, sub }) => {
  const geom = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      p.setY(i, p.getY(i) * (1 + 0.15 * fbm(x * 2, z * 2, 3)));
      p.setXYZ(i, x, p.getY(i), z);
    }
    g.computeVertexNormals();
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 1.2, p.getZ(i) * 1.2);
    return g;
  }, []);
  useEffect(() => () => geom.dispose(), [geom]);
  const ref = useRef<THREE.Mesh>(null);
  const k = useRef(size);
  useFrame((_, dt) => {
    k.current = ease(k.current, size, dt, 2);
    if (ref.current) ref.current.scale.set(0.55 + 0.45 * k.current, 0.22 + 0.35 * k.current, 0.8 + 0.5 * k.current);
  });
  return (
    <group position={[HALF_W + 0.5, 0, 1.0]}>
      <mesh ref={ref} geometry={geom} castShadow receiveShadow raycast={noRaycast}>
        <SoilMaterial tex="silt" color="#c9a17a" repeat={[0.8, 0.8]} />
      </mesh>
      {label && <Label3D position={[0.1, 0.95, 0.2]} side="center" title={label} sub={sub} color="#92400e" small />}
    </group>
  );
};

/* ---------------------------------------------------------- drainage --- */

export const DrainChannel: React.FC<{ shape: Shape; flowing: number }> = ({ shape, flowing }) => {
  const stoneGeom = useMemo(() => rockGeometry(0.07, 11, 0.45, 1, 0.6), []);
  useEffect(() => () => stoneGeom.dispose(), [stoneGeom]);
  const maps = useSoilMaps('bedrock_r', [0.4, 0.4]);
  const N = 36;
  const ref = useRef<THREE.InstancedMesh>(null);
  const k = useRef(0);
  const w = useRef<THREE.Mesh>(null);
  const stones = useMemo(() => {
    const r = mulberry32(19);
    return Array.from({ length: N }, (_, i) => ({ side: i % 2 ? 1 : -1, z: -HALF_D + 0.1 + (Math.floor(i / 2) / (N / 2 - 1)) * (PLOT_D - 0.2) + (r() - 0.5) * 0.08, s: 0.7 + r() * 0.6, rot: r() * 3 }));
  }, []);
  useFrame((_, dt) => {
    k.current = ease(k.current, flowing, dt, 2);
    const mesh = ref.current;
    if (mesh) {
      const m = new THREE.Matrix4();
      stones.forEach((st, i) => {
        const x = DRAIN_X + st.side * 0.2;
        const s = st.s * shape.drain;
        m.compose(new THREE.Vector3(x, surfaceY(shape, x, st.z) + 0.01, st.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, st.rot, 0)), new THREE.Vector3(s, s, s));
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = shape.drain > 0.02;
    }
    if (w.current) {
      w.current.visible = shape.drain > 0.6 && k.current > 0.02;
      (w.current.material as THREE.MeshPhysicalMaterial).opacity = 0.85 * k.current;
    }
  });
  const yb = surfaceY(shape, DRAIN_X, 0);
  return (
    <group>
      <instancedMesh ref={ref} args={[stoneGeom, undefined, N]} castShadow receiveShadow raycast={noRaycast}>
        <meshStandardMaterial {...maps} roughness={0.85} />
      </instancedMesh>
      <mesh ref={w} position={[DRAIN_X, yb + 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast} renderOrder={9}>
        <planeGeometry args={[0.26, PLOT_D - 0.02]} />
        <meshPhysicalMaterial color="#7ea0b0" roughness={0.04} clearcoat={1} transmission={0.3} transparent opacity={0} />
      </mesh>
      {shape.drain > 0.5 && (
        <>
          <CoverPatch x={DRAIN_X - 0.45} z={-1.2} shape={shape} growth={0.6} seed={71} count={50} tint="#dfe8b0" />
          <CoverPatch x={DRAIN_X + 0.42} z={0.6} shape={shape} growth={0.6} seed={72} count={50} tint="#dfe8b0" />
          <CoverPatch x={DRAIN_X - 0.42} z={1.6} shape={shape} growth={0.5} seed={73} count={40} tint="#dfe8b0" />
        </>
      )}
    </group>
  );
};

/* ----------------------------------------------------------- ghost ----- */

export const GhostCursor: React.FC<{ p: THREE.Vector3; color: string; radius: number }> = ({ p, color, radius }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.scale.setScalar(1 + 0.06 * Math.sin(clock.elapsedTime * 5));
  });
  return (
    <group ref={ref} position={[p.x, p.y + 0.03, p.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast} renderOrder={20}>
        <ringGeometry args={[radius * 0.86, radius, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} depthTest={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast} renderOrder={19}>
        <circleGeometry args={[radius * 0.86, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.18} depthTest={false} />
      </mesh>
      <mesh position={[0, 0.25, 0]} raycast={noRaycast}>
        <coneGeometry args={[0.06, 0.18, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
};

export const TOOL_RADIUS: Record<PlaceTool | 'hapus', number> = { biopori: 0.18, cover: 0.6, legum: 0.5, cacing: 0.35, hapus: 0.3 };

/* ------------------------------------------------------- scenery ------- */

export const SceneryRocks: React.FC<{ scenario: ScenarioId; shape: Shape }> = ({ scenario, shape }) => {
  const list = useMemo(() => {
    const r = mulberry32(scenario.length * 13);
    const n = scenario === 'lereng' ? 7 : scenario === 'tandus' ? 9 : 6;
    return Array.from({ length: n }, (_, i) => {
      const x = -HALF_W + 0.4 + r() * (2 * HALF_W - 0.8);
      const z = (r() - 0.5) * (PLOT_D - 0.6);
      return { x, z, s: scenario === 'tandus' ? 0.08 + r() * 0.08 : 0.08 + r() * 0.12, seed: i + 40 };
    }).filter((p) => !PUDDLES[scenario].some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r * 1.1) && Math.abs(p.x - DRAIN_X) > 0.4);
  }, [scenario]);
  const tex = scenario === 'tandus' ? 'clay' : scenario === 'halaman' ? 'bedrock_r' : 'horizon_c';
  return (
    <group>
      {list.map((p, i) => (
        <RockAt key={i} x={p.x} z={p.z} y={surfaceY(shape, p.x, p.z)} s={p.s} seed={p.seed} tex={tex} />
      ))}
    </group>
  );
};

const RockAt: React.FC<{ x: number; z: number; y: number; s: number; seed: number; tex: 'clay' | 'bedrock_r' | 'horizon_c' }> = ({ x, z, y, s, seed, tex }) => {
  const g = useMemo(() => rockGeometry(s, seed, 0.35, 3, 0.7), [s, seed]);
  useEffect(() => () => g.dispose(), [g]);
  return (
    <mesh geometry={g} position={[x, y + s * 0.3, z]} castShadow receiveShadow raycast={noRaycast}>
      <SoilMaterial tex={tex} repeat={[0.4, 0.4]} color={tex === 'clay' ? '#e0b18a' : '#ffffff'} />
    </mesh>
  );
};
