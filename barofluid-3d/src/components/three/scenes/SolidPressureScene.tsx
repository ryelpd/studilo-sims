import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { ScaledFrame } from '../scaledFrame';
import { BrassMaterial, SteelMaterial } from '../labGlassware';
import { useBaro } from '../../../store/baroStore';
import { fmt, fmtPa, SOLID_OBJECTS, solidPressure, SolidObjectId } from '../../../physics/fluidEngine';

/* ============================================================================
 * Modul 1 — Tekanan zat padat. A slab of modelling clay on a steel tray dents
 * under a block, a nail or a shoe. The dent is a displaced vertex grid driven
 * by signed-distance footprints; an optional heatmap colours it by pressure.
 * ========================================================================== */

const T = TABLE_TOP_Y;
const SLAB_W = 6;
const SLAB_D = 3.2;
const SLAB_H = 0.8;
const SLAB_Z = 0.25;
const SURF = T + 0.12 + SLAB_H; // clay top surface (tray base is 0.12 thick)
const SEG_X = 280;
const SEG_Z = 144;

type Shape =
  | { kind: 'rect'; cx: number; cz: number; hx: number; hz: number }
  | { kind: 'circle'; cx: number; cz: number; r: number }
  | { kind: 'ellipse'; cx: number; cz: number; a: number; b: number };

/** Signed distance (negative inside) to a footprint shape. */
function sdf(s: Shape, x: number, z: number) {
  if (s.kind === 'circle') return Math.hypot(x - s.cx, z - s.cz) - s.r;
  if (s.kind === 'ellipse') {
    const k = Math.hypot((x - s.cx) / s.a, (z - s.cz) / s.b);
    return (k - 1) * Math.min(s.a, s.b);
  }
  const dx = Math.abs(x - s.cx) - s.hx;
  const dz = Math.abs(z - s.cz) - s.hz;
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0);
}

interface Setup {
  shapes: Shape[];
  maxDepth: number; // clay units at sinkage 1
  edge: number; // softness of the dent wall
  rim: number; // height of the displaced-clay rim relative to dent depth
  rimW: number; // rim width at full depth
}

/* --- object geometry (scene units) ------------------------------------- */

// Block 20 × 10 × 5 cm at 1 cm = 0.1
const BLOCK: Record<string, { size: [number, number, number] }> = {
  tidur: { size: [2, 0.5, 1] },
  miring: { size: [2, 1, 0.5] },
  berdiri: { size: [1, 2, 0.5] },
};
// Nail at 1 cm = 0.25 (7 cm long)
const NAIL_LEN = 1.75;
const NAIL_R = 0.07;
// Shoes at 1 cm = 0.05
const SHOE_X = 0;

function setupFor(obj: SolidObjectId, contactId: string): Setup {
  if (obj === 'balok') {
    const [w, , d] = BLOCK[contactId].size;
    return { shapes: [{ kind: 'rect', cx: 0, cz: 0, hx: w / 2, hz: d / 2 }], maxDepth: 0.5, edge: 0.025, rim: 0.32, rimW: 0.5 };
  }
  if (obj === 'paku') {
    return { shapes: [{ kind: 'circle', cx: 0, cz: 0, r: contactId === 'runcing' ? 0.03 : NAIL_R }], maxDepth: 0.95, edge: 0.015, rim: 0.05, rimW: 0.12 };
  }
  if (contactId === 'hak')
    return {
      shapes: [
        { kind: 'circle', cx: SHOE_X - 0.55, cz: 0, r: 0.035 },
        { kind: 'ellipse', cx: SHOE_X + 0.38, cz: 0, a: 0.2, b: 0.15 },
      ],
      maxDepth: 0.3,
      edge: 0.02,
      rim: 0.22,
      rimW: 0.3,
    };
  if (contactId === 'biasa') return { shapes: [{ kind: 'ellipse', cx: SHOE_X, cz: 0, a: 0.66, b: 0.24 }], maxDepth: 0.45, edge: 0.03, rim: 0.25, rimW: 0.4 };
  return { shapes: [{ kind: 'ellipse', cx: SHOE_X, cz: 0, a: 1.65, b: 0.72 }], maxDepth: 0.45, edge: 0.04, rim: 0.25, rimW: 0.45 };
}

/* --- colour ramp for the heatmap (sequential, dark → hot) --------------- */
const RAMP = ['#2b1055', '#6a1b7a', '#b12a5b', '#e4572e', '#f39c34', '#f7d56a', '#fff7c2'].map((c) => new THREE.Color(c));
function rampColor(t: number, out: THREE.Color) {
  const x = THREE.MathUtils.clamp(t, 0, 1) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(x));
  return out.copy(RAMP[i]).lerp(RAMP[i + 1], x - i);
}
const LOG_MIN = 3; // 1 kPa
const LOG_MAX = 7.5; // ≈ 30 MPa
const pressureT = (pa: number) => (Math.log10(Math.max(1, pa)) - LOG_MIN) / (LOG_MAX - LOG_MIN);

/* --- clay surface textures --------------------------------------------- */
function useClayBump() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2600; i++) {
      const v = 110 + rnd() * 40;
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.beginPath();
      ctx.arc(rnd() * 256, rnd() * 256, 0.6 + rnd() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // a few smear strokes from kneading
    ctx.strokeStyle = 'rgba(150,150,150,0.25)';
    for (let i = 0; i < 40; i++) {
      ctx.lineWidth = 1 + rnd() * 3;
      ctx.beginPath();
      const x = rnd() * 256;
      const y = rnd() * 256;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 20 * rnd(), y + 10 * rnd(), x + 40 * rnd(), y - 10 * rnd());
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1.6);
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/* ============================================================================
 * Deformable clay slab
 * ========================================================================== */

const ClaySlab: React.FC<{ setup: Setup; depthRef: React.MutableRefObject<number>; pressurePa: number; heatmap: boolean }> = ({
  setup,
  depthRef,
  pressurePa,
  heatmap,
}) => {
  const bump = useClayBump();
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(SLAB_W, SLAB_D, SEG_X, SEG_Z);
    g.rotateX(-Math.PI / 2);
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    (g.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const base = useMemo(() => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const xs = new Float32Array(p.count);
    const zs = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      xs[i] = p.getX(i);
      zs[i] = p.getZ(i);
    }
    return { xs, zs };
  }, [geo]);

  const applied = useRef({ depth: -1, setup: null as Setup | null, heat: false, p: 0 });
  // Low-frequency tone variation so the clay does not read as flat plastic
  const noise = useMemo(() => {
    const n = new Float32Array(base.xs.length);
    for (let i = 0; i < n.length; i++) {
      const x = base.xs[i];
      const z = base.zs[i];
      n[i] = 0.93 + 0.035 * Math.sin(x * 2.3 + Math.sin(z * 1.7) * 1.4) + 0.03 * Math.sin(z * 3.1 + x * 0.8) + 0.015 * Math.sin(x * 9 + z * 7);
    }
    return n;
  }, [base]);
  const tmp = useMemo(() => new THREE.Color(), []);
  const clay = useMemo(() => new THREE.Color('#ffffff'), []);

  const rebuild = (D: number) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;
    const { shapes, edge } = setup;
    const rimW = 0.08 + Math.min(1, D / setup.maxDepth) * setup.rimW;
    const rimH = D * setup.rim;
    const tHeat = pressureT(pressurePa);
    for (let i = 0; i < pos.count; i++) {
      const x = base.xs[i];
      const z = base.zs[i];
      let d = Infinity;
      for (const s of shapes) d = Math.min(d, sdf(s, x, z));
      const inside = 1 - THREE.MathUtils.smoothstep(d, -edge, edge);
      // Displaced clay piles up as a soft rim just outside the footprint
      const r = d > 0 ? (d / rimW) : 0;
      const rim = d > 0 ? rimH * Math.exp(-Math.pow((r - 0.35) / 0.4, 2)) : 0;
      pos.setY(i, -D * inside + rim * (1 - inside));
      if (heatmap) {
        // Stress spreads out and fades with distance from the contact patch
        const spread = d > 0 ? 1 / (1 + Math.pow(d / 0.22, 2)) : 1;
        rampColor(tHeat * spread, tmp);
        col.setXYZ(i, tmp.r, tmp.g, tmp.b);
      } else {
        const n = noise[i];
        col.setXYZ(i, clay.r * n, clay.g * n, clay.b * n);
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    geo.computeVertexNormals();
  };

  useFrame(() => {
    const a = applied.current;
    const D = depthRef.current;
    if (Math.abs(a.depth - D) < 1e-4 && a.setup === setup && a.heat === heatmap && a.p === pressurePa) return;
    rebuild(D);
    a.depth = D;
    a.setup = setup;
    a.heat = heatmap;
    a.p = pressurePa;
  });

  return (
    <group position={[0, SURF, SLAB_Z]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={heatmap ? '#ffffff' : '#b87452'}
          vertexColors
          emissive={heatmap ? '#ffffff' : '#000000'}
          emissiveIntensity={heatmap ? 0.08 : 0}
          roughness={0.62}
          bumpMap={bump}
          bumpScale={0.6}
          sheen={0.35}
          sheenColor="#ffd7c2"
          sheenRoughness={0.6}
          clearcoat={0.08}
          envMapIntensity={0.6}
        />
      </mesh>
      {/* Slab sides and bottom (top face hidden so the dent is visible) */}
      <mesh position={[0, -SLAB_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[SLAB_W, SLAB_H, SLAB_D]} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <meshPhysicalMaterial key={i} attach={`material-${i}`} color="#a8654a" roughness={0.65} bumpMap={bump} bumpScale={0.6} sheen={0.3} visible={i !== 2} />
        ))}
      </mesh>
    </group>
  );
};

/* ============================================================================
 * Props: tray, arrows, weights, objects
 * ========================================================================== */

const Tray: React.FC = () => (
  <group position={[0, T, SLAB_Z]}>
    <RoundedBox args={[SLAB_W + 0.5, 0.12, SLAB_D + 0.5]} radius={0.04} smoothness={4} position={[0, 0.06, 0]} castShadow receiveShadow>
      <SteelMaterial roughness={0.3} />
    </RoundedBox>
    {[-1, 1].map((s) => (
      <RoundedBox key={`x${s}`} args={[SLAB_W + 0.5, 0.35, 0.06]} radius={0.025} smoothness={3} position={[0, 0.27, s * (SLAB_D / 2 + 0.22)]} castShadow receiveShadow>
        <SteelMaterial roughness={0.3} />
      </RoundedBox>
    ))}
    {[-1, 1].map((s) => (
      <RoundedBox key={`z${s}`} args={[0.06, 0.35, SLAB_D + 0.5]} radius={0.025} smoothness={3} position={[s * (SLAB_W / 2 + 0.22), 0.27, 0]} castShadow receiveShadow>
        <SteelMaterial roughness={0.3} />
      </RoundedBox>
    ))}
    {/* Engraved name plate */}
    <group position={[0, 0.27, SLAB_D / 2 + 0.255]}>
      <mesh>
        <planeGeometry args={[2.4, 0.2]} />
        <meshStandardMaterial color="#1f2937" roughness={0.4} metalness={0.6} />
      </mesh>
      <Text position={[0, 0, 0.002]} fontSize={0.1} color="#e5e7eb" anchorX="center" anchorY="middle">
        UJI DEFORMASI PLASTISIN
      </Text>
    </group>
  </group>
);

/** Force arrow (shaft + cone) pointing along −y, tip at `tip`. */
const Arrow: React.FC<{ tip: [number, number, number]; length: number; color: string; label?: string }> = ({ tip, length, color, label }) => (
  <group position={tip}>
    <mesh position={[0, 0.18, 0]}>
      <coneGeometry args={[0.1, 0.36, 20]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.36 + (length - 0.36) / 2, 0]} rotation={[0, 0, 0]}>
      <cylinderGeometry args={[0.035, 0.035, Math.max(0.01, length - 0.36), 14]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.35} />
    </mesh>
    {label && <LabLabel position={[0.55, length * 0.6, 0]} text={label} color={color} fontSize={0.17} />}
  </group>
);

/** Stack of slotted brass weights; returns its total height via the group. */
const WeightStack: React.FC<{ massKg: number; radius: number; position: [number, number, number]; maxDiscs?: number }> = ({
  massKg,
  radius,
  position,
  maxDiscs = 8,
}) => {
  const n = Math.max(1, Math.min(maxDiscs, Math.round(massKg / 2.5)));
  const h = 0.13;
  return (
    <group position={position}>
      <mesh position={[0, (n * h) / 2 + 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, n * h + 0.2, 14]} />
        <SteelMaterial roughness={0.2} />
      </mesh>
      {Array.from({ length: n }).map((_, i) => (
        <group key={i} position={[0, h / 2 + i * h, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[radius, radius, h - 0.012, 40]} />
            <BrassMaterial />
          </mesh>
          {/* slot */}
          <mesh position={[radius * 0.55, 0, 0]}>
            <boxGeometry args={[radius * 0.95, h - 0.008, 0.07]} />
            <meshStandardMaterial color="#3a2a12" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const SteelBlock: React.FC<{ contactId: string; mass: number; bottomRef: React.MutableRefObject<number> }> = ({ contactId, mass, bottomRef }) => {
  const g = useRef<THREE.Group>(null);
  const [w, h, d] = BLOCK[contactId].size;
  useFrame(() => {
    if (g.current) g.current.position.y = bottomRef.current;
  });
  const extra = Math.max(0, mass - 7.85); // block itself is 7.85 kg of steel
  return (
    <group ref={g}>
      <RoundedBox args={[w, h, d]} radius={0.03} smoothness={4} position={[0, h / 2, 0]} castShadow receiveShadow>
        <SteelMaterial roughness={0.28} />
      </RoundedBox>
      {/* Stamped size marking on the front face */}
      <Text position={[0, h / 2, d / 2 + 0.002]} fontSize={Math.min(0.12, h * 0.18)} color="#3b4148" anchorX="center" anchorY="middle">
        20 x 10 x 5 cm
      </Text>
      {extra > 0.25 && <WeightStack massKg={extra} radius={Math.min(0.42, Math.min(w, d) * 0.45)} position={[0, h, 0]} />}
    </group>
  );
};

const Nail: React.FC<{ contactId: string; mass: number; bottomRef: React.MutableRefObject<number> }> = ({ contactId, mass, bottomRef }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.position.y = bottomRef.current;
  });
  const sharp = contactId === 'runcing';
  const tipLen = sharp ? 0.32 : 0;
  const shaft = NAIL_LEN - tipLen - 0.06;
  return (
    <group ref={g}>
      {sharp ? (
        <mesh position={[0, tipLen / 2, 0]} rotation={[Math.PI, 0, 0]} castShadow>
          <coneGeometry args={[NAIL_R, tipLen, 24]} />
          <SteelMaterial roughness={0.22} />
        </mesh>
      ) : (
        <mesh position={[0, 0.01, 0]} castShadow>
          <cylinderGeometry args={[NAIL_R, NAIL_R * 0.96, 0.02, 24]} />
          <SteelMaterial roughness={0.4} />
        </mesh>
      )}
      <mesh position={[0, tipLen + shaft / 2, 0]} castShadow>
        <cylinderGeometry args={[NAIL_R, NAIL_R, shaft, 24]} />
        <SteelMaterial roughness={0.22} />
      </mesh>
      {/* grip rings under the head */}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0, tipLen + shaft - 0.08 - i * 0.05, 0]}>
          <torusGeometry args={[NAIL_R, 0.008, 6, 24]} />
          <SteelMaterial roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, NAIL_LEN - 0.03, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.2, 0.06, 40]} />
        <SteelMaterial roughness={0.25} />
      </mesh>
      <WeightStack massKg={mass} radius={0.32} position={[0, NAIL_LEN, 0]} maxDiscs={6} />
    </group>
  );
};

/* --- shoes ------------------------------------------------------------- */

function soleShape(len: number, wid: number) {
  const s = new THREE.Shape();
  const L = len / 2;
  const W = wid / 2;
  s.moveTo(-L, 0);
  s.bezierCurveTo(-L, W * 0.85, -L * 0.45, W * 0.9, -L * 0.1, W * 0.78);
  s.bezierCurveTo(L * 0.35, W * 0.7, L * 0.6, W * 1.08, L * 0.85, W * 0.85);
  s.bezierCurveTo(L * 1.03, W * 0.55, L * 1.03, -W * 0.4, L * 0.85, -W * 0.7);
  s.bezierCurveTo(L * 0.55, -W * 1.0, L * 0.2, -W * 0.8, -L * 0.1, -W * 0.72);
  s.bezierCurveTo(-L * 0.45, -W * 0.8, -L, -W * 0.85, -L, 0);
  return s;
}

const useExtruded = (shape: THREE.Shape, depth: number, bevel: number) => {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 24 });
    g.rotateX(Math.PI / 2);
    g.translate(0, depth, 0);
    return g;
  }, [shape, depth, bevel]);
  useEffect(() => () => geo.dispose(), [geo]);
  return geo;
};

const Sneaker: React.FC = () => {
  const sole = useMemo(() => soleShape(1.32, 0.5), []);
  const upper = useMemo(() => soleShape(1.2, 0.42), []);
  const soleGeo = useExtruded(sole, 0.1, 0.02);
  const upperGeo = useExtruded(upper, 0.22, 0.08);
  return (
    <group>
      <mesh geometry={soleGeo} castShadow receiveShadow>
        <meshPhysicalMaterial color="#f4f2ec" roughness={0.75} />
      </mesh>
      <mesh geometry={upperGeo} position={[-0.03, 0.12, 0]} castShadow>
        <meshPhysicalMaterial color="#2f5d8a" roughness={0.85} sheen={0.6} sheenColor="#9cc3e6" sheenRoughness={0.5} />
      </mesh>
      {/* Collar opening + laces */}
      <mesh position={[-0.3, 0.44, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.3, 0.75, 1]}>
        <circleGeometry args={[0.16, 28]} />
        <meshStandardMaterial color="#1b1f24" roughness={0.9} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[-0.08 + i * 0.1, 0.43 - i * 0.025, 0]} rotation={[0, 0, -0.2]}>
          <boxGeometry args={[0.02, 0.015, 0.26]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
};

const HighHeel: React.FC = () => {
  const front = useMemo(() => {
    const s = new THREE.Shape();
    s.ellipse(0, 0, 0.24, 0.17, 0, Math.PI * 2, false, 0);
    return s;
  }, []);
  const frontGeo = useExtruded(front, 0.05, 0.015);
  const archGeo = useMemo(() => {
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0.2, 0.06, 0),
      new THREE.Vector3(-0.05, 0.08, 0),
      new THREE.Vector3(-0.3, 0.6, 0),
      new THREE.Vector3(-0.58, 0.72, 0),
    );
    const g = new THREE.TubeGeometry(curve, 32, 0.075, 12, false);
    g.scale(1, 1, 1.9);
    return g;
  }, []);
  useEffect(() => () => archGeo.dispose(), [archGeo]);
  const red = <meshPhysicalMaterial color="#a3122a" roughness={0.18} clearcoat={1} clearcoatRoughness={0.04} />;
  return (
    <group>
      <mesh geometry={frontGeo} position={[0.38, 0, 0]} castShadow receiveShadow>
        {red}
      </mesh>
      <mesh geometry={archGeo} castShadow>
        {red}
      </mesh>
      {/* Stiletto heel */}
      <mesh position={[-0.55, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.035, 0.72, 20]} />
        {red}
      </mesh>
      <mesh position={[-0.55, 0.01, 0]}>
        <cylinderGeometry args={[0.036, 0.036, 0.02, 16]} />
        <meshStandardMaterial color="#111" roughness={0.6} />
      </mesh>
      {/* Toe cap + heel counter */}
      <mesh position={[0.4, 0.1, 0]} scale={[1.15, 0.55, 0.85]} castShadow>
        <sphereGeometry args={[0.2, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        {red}
      </mesh>
      <mesh position={[-0.58, 0.8, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.15, 0.15, 0.1, 24, 1, true, Math.PI, Math.PI]} />
        <meshPhysicalMaterial color="#a3122a" roughness={0.18} clearcoat={1} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

const SnowShoe: React.FC = () => {
  const deck = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 128);
    ctx.strokeStyle = 'rgba(40,40,40,0.9)';
    ctx.lineWidth = 3;
    for (let i = -128; i < 256; i += 18) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.moveTo(i + 128, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => deck.dispose(), [deck]);
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.65, 0.72, 1]} position={[0, 0.04, 0]} castShadow>
        <torusGeometry args={[1, 0.035, 12, 96]} />
        <meshStandardMaterial color="#8f99a4" metalness={1} roughness={0.32} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[1.62, 0.7, 1]} position={[0, 0.03, 0]} castShadow receiveShadow>
        <circleGeometry args={[1, 64]} />
        <meshStandardMaterial color="#2b3440" map={deck} transparent alphaTest={0.3} roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
      {/* Binding plate + straps */}
      <RoundedBox args={[0.7, 0.05, 0.4]} radius={0.02} position={[0, 0.07, 0]} castShadow>
        <meshStandardMaterial color="#1f2937" roughness={0.5} />
      </RoundedBox>
      <group position={[0, 0.1, 0]} scale={0.95}>
        <Sneaker />
      </group>
      {[-0.15, 0.2].map((x) => (
        <mesh key={x} position={[x, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.6, 1.15, 1]}>
          <torusGeometry args={[0.24, 0.025, 8, 32, Math.PI]} />
          <meshStandardMaterial color="#d97706" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
};

const Shoe: React.FC<{ contactId: string; mass: number; bottomRef: React.MutableRefObject<number> }> = ({ contactId, mass, bottomRef }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.position.y = bottomRef.current;
  });
  const top = contactId === 'hak' ? 0.82 : contactId === 'biasa' ? 0.46 : 0.56;
  const wx = contactId === 'hak' ? -0.45 : -0.25;
  return (
    <group ref={g} position={[SHOE_X, 0, 0]}>
      {contactId === 'hak' && <HighHeel />}
      {contactId === 'biasa' && <Sneaker />}
      {contactId === 'salju' && <SnowShoe />}
      {/* Load column standing in for the wearer's weight */}
      <WeightStack massKg={mass / 6} radius={0.26} position={[wx, top, 0]} maxDiscs={9} />
    </group>
  );
};

/* ============================================================================
 * Heatmap colour bar
 * ========================================================================== */

const ColourBar: React.FC<{ pressurePa: number }> = ({ pressurePa }) => {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 8;
    const ctx = c.getContext('2d')!;
    const col = new THREE.Color();
    for (let x = 0; x < 256; x++) {
      rampColor(x / 255, col);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(x, 0, 1, 8);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  const W = 3.6;
  const t = THREE.MathUtils.clamp(pressureT(pressurePa), 0, 1);
  return (
    <group position={[1.35, SURF + 0.25, SLAB_Z - SLAB_D / 2 - 0.45]} rotation={[-0.25, 0, 0]} scale={0.8}>
      <RoundedBox args={[W + 0.5, 0.62, 0.05]} radius={0.03} position={[0, 0.05, -0.03]}>
        <meshStandardMaterial color="#f8fafc" roughness={0.6} />
      </RoundedBox>
      <mesh position={[0, 0.1, 0]}>
        <planeGeometry args={[W, 0.16]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {[
        [3, '1 kPa'],
        [4, '10 kPa'],
        [5, '100 kPa'],
        [6, '1 MPa'],
        [7, '10 MPa'],
      ].map(([lg, label]) => (
        <Text key={label} position={[-W / 2 + ((Number(lg) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * W, -0.08, 0.002]} fontSize={0.075} color="#334155" anchorX="center">
          {label as string}
        </Text>
      ))}
      <mesh position={[-W / 2 + t * W, 0.23, 0.01]} rotation={[0, 0, Math.PI]}>
        <coneGeometry args={[0.06, 0.1, 3]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <Text position={[0, 0.3, 0.002]} fontSize={0.075} color="#0f172a" anchorX="center" fontWeight={700}>
        HEATMAP TEKANAN (skala log)
      </Text>
    </group>
  );
};

/* ============================================================================
 * Scene
 * ========================================================================== */

export const SolidPressureScene: React.FC = () => {
  const obj = useBaro((s) => s.padatObject);
  const mass = useBaro((s) => s.padatMassKg);
  const contactIdx = useBaro((s) => s.padatContact);
  const heatmap = useBaro((s) => s.padatHeatmap);
  const pressed = useBaro((s) => s.padatPressed);
  const showVectors = useBaro((s) => s.showVectors);

  const spec = SOLID_OBJECTS[obj];
  const contact = spec.contacts[Math.min(contactIdx, spec.contacts.length - 1)];
  const r = solidPressure(mass, contact.areaCm2);
  const setup = useMemo(() => setupFor(obj, contact.id), [obj, contact.id]);
  const target = r.sinkage * setup.maxDepth;

  // Animated dent depth and object bottom height
  const depthRef = useRef(0);
  const bottomRef = useRef(SURF + 1.2);
  const lift = useRef(1); // 1 = held above, 0 = resting
  useLayoutEffect(() => {
    // New object/contact: restart from above so the press is visible
    depthRef.current = 0;
    lift.current = 1;
  }, [obj, contact.id]);

  useFrame((_, dt) => {
    const k = Math.min(1, dt * 3.2);
    lift.current = THREE.MathUtils.lerp(lift.current, pressed ? 0 : 1, k);
    // Dent forms once the load rests on the clay; lifting the load leaves the (plastic) dent behind
    if (pressed && lift.current < 0.03) depthRef.current = THREE.MathUtils.lerp(depthRef.current, target, Math.min(1, dt * 2.4));
    bottomRef.current = SURF - depthRef.current + lift.current * 1.4;
  });

  const forceLen = THREE.MathUtils.clamp(0.6 + Math.log10(Math.max(1, r.forceN)) * 0.45, 0.7, 1.9);
  const topY = obj === 'balok' ? BLOCK[contact.id].size[1] + Math.min(8, Math.round(Math.max(0, mass - 7.85) / 2.5)) * 0.13 + 0.15 : obj === 'paku' ? NAIL_LEN + Math.min(6, Math.max(1, Math.round(mass / 2.5))) * 0.13 + 0.2 : 1.9;

  return (
    <ScaledFrame scale={1.5} pivotX={0.6}>
    <group>
      <Tray />
      <ClaySlab setup={setup} depthRef={depthRef} pressurePa={r.pressurePa} heatmap={heatmap} />

      <group position={[0, 0, SLAB_Z]}>
        {obj === 'balok' && <SteelBlock key={contact.id} contactId={contact.id} mass={mass} bottomRef={bottomRef} />}
        {obj === 'paku' && <Nail key={contact.id} contactId={contact.id} mass={mass} bottomRef={bottomRef} />}
        {obj === 'sepatu' && <Shoe key={contact.id} contactId={contact.id} mass={mass} bottomRef={bottomRef} />}
        {showVectors && pressed && <Arrow tip={[0, SURF + topY + 0.05, 0]} length={forceLen} color="#d97706" label={`F = ${fmt(r.forceN, 1)} N`} />}
      </group>

      {heatmap && <ColourBar pressurePa={r.pressurePa} />}

      {/* Steel rule lying on the bench for scale */}
      <group position={[0, T + 0.012, SLAB_Z + SLAB_D / 2 + 0.75]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[3, 0.02, 0.26]} />
          <SteelMaterial roughness={0.3} />
        </mesh>
        {Array.from({ length: 31 }).map((_, i) => (
          <mesh key={i} position={[-1.5 + i * 0.1, 0.011, -0.13 + (i % 5 === 0 ? 0.05 : 0.025)]}>
            <boxGeometry args={[0.008, 0.001, i % 5 === 0 ? 0.1 : 0.05]} />
            <meshBasicMaterial color="#111827" />
          </mesh>
        ))}
        <Text position={[0, 0.012, 0.06]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.07} color="#111827" anchorX="center">
          {obj === 'balok' ? '0 - 30 cm (1 cm = 1 skala)' : obj === 'paku' ? 'perbesaran 2,5x' : 'skala 1 : 2'}
        </Text>
      </group>

      <LabLabel position={[-1.55, T + 2.55, SLAB_Z + 0.4]} text={`${spec.name}  |  ${contact.label}`} color="#334155" fontSize={0.14} />
      <LabLabel
        position={[-1.55, T + 2.3, SLAB_Z + 0.4]}
        text={`P = F / A = ${fmt(r.forceN, 1)} N / ${r.areaM2 < 0.001 ? r.areaM2.toExponential(1) : fmt(r.areaM2, 4)} m2 = ${fmtPa(r.pressurePa)}`}
        color="#b45309"
        fontSize={0.16}
      />
    </group>
    </ScaledFrame>
  );
};
