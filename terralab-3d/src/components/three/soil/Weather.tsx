import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mulberry32, vnoise } from './noise';

/* ============================================================================
 * Rain system for the soil dioramas:
 *  - RainCloud: billboard cloud puffs (soft generated sprite) + wind-slanted
 *    rain streaks falling to a surface, with ring splashes where they land.
 *  - WetFront: infiltration front on a cut face (darker, glossy wet band that
 *    sinks while it rains and dries afterwards) with trickling droplets.
 *  - GroundWater: saturated zone (akuifer) band whose level follows the rain.
 * All animation is time-based and instanced (one draw call per kind).
 * ========================================================================== */

let puffTex: THREE.Texture | null = null;
function cloudPuffTexture() {
  if (puffTex) return puffTex;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const dx = (x - s / 2) / (s / 2);
      const dy = (y - s / 2) / (s / 2);
      const r = Math.hypot(dx, dy);
      const n = vnoise(x / 14, y / 14, 3) * 0.5 + vnoise(x / 6, y / 6, 9) * 0.25;
      const a = Math.max(0, 1 - r * (1.05 - n * 0.35));
      const i = (y * s + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(Math.pow(a, 1.6) * 255);
    }
  ctx.putImageData(img, 0, 0);
  puffTex = new THREE.CanvasTexture(c);
  puffTex.colorSpace = THREE.SRGBColorSpace;
  return puffTex;
}

export interface RainCloudProps {
  /** x/z centre of the rain area */
  center?: [number, number];
  /** rain area (x, z) */
  area: [number, number];
  /** cloud base height */
  cloudY: number;
  /** surface height under the rain (function for slopes/waves) */
  surface: number | ((x: number, z: number) => number);
  /** 0 → off (cloud & rain fade), 1 → normal, up to 2 → heavy */
  intensity: number;
  wind?: number;
}

const MAX_DROPS = 700;
const MAX_SPLASH = 120;

export const RainCloud: React.FC<RainCloudProps> = ({ center = [0, 0], area, cloudY, surface, intensity, wind = 0.16 }) => {
  const drops = useRef<THREE.InstancedMesh>(null);
  const rings = useRef<THREE.InstancedMesh>(null);
  const cloud = useRef<THREE.Group>(null);
  const level = useRef(0);
  const surf = useMemo(() => (typeof surface === 'function' ? surface : () => surface), [surface]);
  const state = useMemo(() => {
    const r = mulberry32(11);
    return {
      drops: Array.from({ length: MAX_DROPS }, () => ({ x: (r() - 0.5) * area[0], z: (r() - 0.5) * area[1], y: r(), v: 8.5 + r() * 2.5 })),
      splash: Array.from({ length: MAX_SPLASH }, () => ({ x: 0, y: -99, z: 0, t: 1 })),
      next: 0,
    };
  }, [area]);
  const puffs = useMemo(() => {
    const r = mulberry32(5);
    return Array.from({ length: 34 }, (_, i) => {
      const lower = i < 14;
      return {
        p: [center[0] + (r() - 0.5) * area[0] * 1.05, cloudY + (lower ? r() * 0.35 : 0.3 + r() * 0.9), center[1] + (r() - 0.5) * area[1] * 0.9] as [number, number, number],
        s: (lower ? 1.6 : 1.9) + r() * 1.3,
        tone: lower ? 0.5 + r() * 0.08 : 0.66 + r() * 0.12,
      };
    });
  }, [area, cloudY, center]);
  const tex = useMemo(() => cloudPuffTexture(), []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -wind), [wind]);
  const flat = useMemo(() => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const hidden = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);


  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    level.current += (Math.min(intensity, 2) - level.current) * (1 - Math.exp(-dt * 1.6));
    const L = level.current;
    // cloud fades / darkens with intensity
    if (cloud.current) {
      cloud.current.visible = L > 0.02;
      cloud.current.children.forEach((c, i) => {
        const mat = (c as THREE.Sprite).material as THREE.SpriteMaterial;
        mat.opacity = Math.min(1, L * 1.4) * 0.92;
        const tone = puffs[i].tone - Math.max(0, L - 1) * 0.15;
        mat.color.setRGB(tone, tone * 1.01, tone * 1.06);
      });
    }
    const dm = drops.current;
    const rm = rings.current;
    if (!dm || !rm) return;
    const active = Math.round(MAX_DROPS * Math.min(1, L / 1.6));
    const top = cloudY - 0.1;
    for (let i = 0; i < MAX_DROPS; i++) {
      const d = state.drops[i];
      if (i >= active) {
        dm.setMatrixAt(i, hidden);
        continue;
      }
      const x = center[0] + d.x;
      const z = center[1] + d.z;
      const ground = surf(x, z);
      const yy = ground + d.y * (top - ground);
      d.y -= (d.v * dt) / Math.max(0.5, top - ground);
      if (d.y <= 0) {
        // landed → splash, respawn at the top
        const s = state.splash[state.next];
        s.x = x - wind * (top - ground) * 0.08;
        s.z = z;
        s.y = ground + 0.03;
        s.t = 0;
        state.next = (state.next + 1) % MAX_SPLASH;
        d.y = 1;
      }
      pos.set(x + (1 - d.y) * wind * 0.5, yy, z);
      sc.set(1, 1, 1);
      m.compose(pos, q, sc);
      dm.setMatrixAt(i, m);
    }
    dm.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < MAX_SPLASH; i++) {
      const s = state.splash[i];
      if (s.t >= 1) {
        rm.setMatrixAt(i, hidden);
        continue;
      }
      s.t += dt / 0.32;
      const k = Math.min(1, s.t);
      const r = 0.02 + k * 0.11;
      pos.set(s.x, s.y, s.z);
      sc.set(r, r, r * (1 - k) + 0.001);
      m.compose(pos, flat, sc);
      rm.setMatrixAt(i, m);
    }
    rm.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <group ref={cloud}>
        {puffs.map((p, i) => (
          <sprite key={i} position={p.p} scale={[p.s * 1.5, p.s, 1]}>
            <spriteMaterial map={tex} transparent depthWrite={false} opacity={0} color={new THREE.Color(p.tone, p.tone, p.tone)} />
          </sprite>
        ))}
      </group>
      <instancedMesh ref={drops} args={[undefined, undefined, MAX_DROPS]} frustumCulled={false}>
        <boxGeometry args={[0.009, 0.38, 0.009]} />
        <meshStandardMaterial color="#cfe3fb" transparent opacity={0.62} roughness={0.05} metalness={0} emissive="#9cc4f0" emissiveIntensity={0.25} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={rings} args={[undefined, undefined, MAX_SPLASH]} frustumCulled={false}>
        <torusGeometry args={[1, 0.12, 4, 20]} />
        <meshStandardMaterial color="#e6f2ff" transparent opacity={0.55} roughness={0.05} emissive="#bcd8f5" emissiveIntensity={0.2} depthWrite={false} />
      </instancedMesh>
    </group>
  );
};

/** Smoothly follows `target` (0..1) — for wetness / infiltration levels. */
export function useLevel(target: number, rate = 0.25) {
  const v = useRef(target);
  useFrame((_, dt) => {
    v.current += Math.sign(target - v.current) * Math.min(Math.abs(target - v.current), rate * Math.min(dt, 0.05));
  });
  return v;
}

export interface WetFrontProps {
  /** x range of the cut face */
  width: number;
  /** z of the cut face (slightly in front of it) */
  z: number;
  /** soil surface height */
  top: number;
  /** maximum infiltration depth */
  maxDepth: number;
  raining: boolean;
  x?: number;
}

/** Wetting front on the cut face + trickling droplets inside it. */
export const WetFront: React.FC<WetFrontProps> = ({ width, z, top, maxDepth, raining, x = 0 }) => {
  const band = useRef<THREE.Mesh>(null);
  const edge = useRef<THREE.Mesh>(null);
  const beads = useRef<THREE.InstancedMesh>(null);
  const depth = useRef(0);
  const N = 46;
  const beadState = useMemo(() => {
    const r = mulberry32(23);
    return Array.from({ length: N }, () => ({ x: (r() - 0.5) * (width - 0.3), u: r(), v: 0.05 + r() * 0.08, s: 0.012 + r() * 0.014, ph: r() * 6 }));
  }, [width]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const hidden = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);
  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    depth.current = raining ? Math.min(maxDepth, depth.current + dt * 0.28) : Math.max(0, depth.current - dt * 0.12);
    const d = depth.current;
    if (band.current) {
      band.current.visible = d > 0.01;
      band.current.scale.y = Math.max(0.001, d);
      band.current.position.y = top - d / 2;
    }
    if (edge.current) {
      edge.current.visible = d > 0.01;
      edge.current.position.y = top - d;
    }
    const bm = beads.current;
    if (!bm) return;
    beadState.forEach((b, i) => {
      if (d < 0.05) {
        bm.setMatrixAt(i, hidden);
        return;
      }
      b.u = (b.u + b.v * dt * (raining ? 1 : 0.4)) % 1;
      const y = top - 0.04 - b.u * d;
      const wob = Math.sin(clock.elapsedTime * 1.3 + b.ph + b.u * 9) * 0.03;
      m.makeScale(b.s, b.s * 1.35, b.s).setPosition(x + b.x + wob, y, z + 0.004);
      bm.setMatrixAt(i, m);
    });
    bm.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <mesh ref={band} position={[x, top, z]} visible={false}>
        <planeGeometry args={[width, 1]} />
        <meshPhysicalMaterial color="#0f0803" transparent opacity={0.3} roughness={0.18} clearcoat={0.8} clearcoatRoughness={0.2} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <mesh ref={edge} position={[x, top, z + 0.001]} visible={false}>
        <planeGeometry args={[width, 0.05]} />
        <meshStandardMaterial color="#0a0603" transparent opacity={0.22} depthWrite={false} polygonOffset polygonOffsetFactor={-3} />
      </mesh>
      <instancedMesh ref={beads} args={[undefined, undefined, N]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshPhysicalMaterial color="#9cc9f5" roughness={0.02} metalness={0} clearcoat={1} transmission={0.35} thickness={0.2} ior={1.33} emissive="#2a5a90" emissiveIntensity={0.15} />
      </instancedMesh>
    </group>
  );
};

/** Saturated zone on the cut face; level rises a little while it rains. */
export const GroundWater: React.FC<{ width: number; z: number; bottom: number; level: number; rise?: number; raining: boolean; x?: number }> = ({ width, z, bottom, level, rise = 0.35, raining, x = 0 }) => {
  const mesh = useRef<THREE.Mesh>(null);
  const surfaceLine = useRef<THREE.Mesh>(null);
  const h = useRef(level);
  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const target = level + (raining ? rise : 0);
    h.current += (target - h.current) * (1 - Math.exp(-dt * 0.35));
    const H = h.current - bottom;
    if (mesh.current) {
      mesh.current.scale.y = Math.max(0.001, H);
      mesh.current.position.y = bottom + H / 2;
      const mat = mesh.current.material as THREE.MeshPhysicalMaterial;
      mat.emissiveIntensity = 0.12 + Math.sin(clock.elapsedTime * 1.4) * 0.03;
    }
    if (surfaceLine.current) surfaceLine.current.position.y = h.current;
  });
  return (
    <group>
      <mesh ref={mesh} position={[x, bottom, z]}>
        <planeGeometry args={[width, 1]} />
        <meshPhysicalMaterial color="#1d4f7a" transparent opacity={0.34} roughness={0.06} clearcoat={1} clearcoatRoughness={0.05} emissive="#1e3a8a" emissiveIntensity={0.12} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <mesh ref={surfaceLine} position={[x, level, z + 0.002]}>
        <planeGeometry args={[width, 0.025]} />
        <meshStandardMaterial color="#7fb7ef" emissive="#3b82f6" emissiveIntensity={0.5} transparent opacity={0.85} depthWrite={false} />
      </mesh>
    </group>
  );
};
