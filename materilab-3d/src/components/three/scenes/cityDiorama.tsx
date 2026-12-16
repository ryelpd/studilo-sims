import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { Glass, GLASS_RENDER_ORDER, LIQUID_RENDER_ORDER, LiquidMaterial, puffTexture, Puffs } from '../labGlassware';

/* ============================================================================
 * Miniature city under a glass dome: traffic, towers, industry, homes and a park.
 * Emission drives traffic + smoke; mitigation adds trees and clears the haze.
 * ========================================================================== */

const T = TABLE_TOP_Y;
const PLINTH_H = 0.2;
const G = T + PLINTH_H; // ground level inside the dome
const DOME_R = 2.15;
const ROAD_X_Z = 0.55; // east-west avenue (along x) at this z
const ROAD_Z_X = -0.3; // north-south street (along z) at this x
const ROAD_W = 0.38;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

type FacadeStyle = 'glass' | 'concrete' | 'brick';

/** Facade with mullions and a sprinkling of lit windows; returns colour + emissive maps. */
function makeFacade(style: FacadeStyle, seed: number) {
  const r = rng(seed);
  const lit: [number, number][] = [];
  const W = 128;
  const H = 256;
  const map = canvasTex(W, H, (ctx) => {
    const base = style === 'glass' ? '#2c3e50' : style === 'brick' ? '#8a4b36' : '#b9b4aa';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    const cols = style === 'glass' ? 8 : 6;
    const rows = style === 'glass' ? 20 : 14;
    const cw = W / cols;
    const rh = H / rows;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const on = r() < 0.18;
        if (style === 'glass') {
          const g = ctx.createLinearGradient(x * cw, y * rh, x * cw + cw, y * rh + rh);
          g.addColorStop(0, on ? '#f3d98b' : '#4e6f8c');
          g.addColorStop(1, on ? '#e9c46a' : '#2a4258');
          ctx.fillStyle = g;
          ctx.fillRect(x * cw + 1, y * rh + 1, cw - 2, rh - 2);
        } else {
          ctx.fillStyle = on ? '#f1d48a' : '#3a4651';
          ctx.fillRect(x * cw + cw * 0.22, y * rh + rh * 0.2, cw * 0.56, rh * 0.55);
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.fillRect(x * cw + cw * 0.2, y * rh + rh * 0.76, cw * 0.6, 1.5);
        }
        if (on) lit.push([x, y]);
      }
    }
    if (style === 'brick') {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
    }
  });
  const emissive = canvasTex(W, H, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const cols = style === 'glass' ? 8 : 6;
    const rows = style === 'glass' ? 20 : 14;
    const cw = W / cols;
    const rh = H / rows;
    ctx.fillStyle = '#ffd27a';
    lit.forEach(([x, y]) => {
      if (style === 'glass') ctx.fillRect(x * cw + 1, y * rh + 1, cw - 2, rh - 2);
      else ctx.fillRect(x * cw + cw * 0.22, y * rh + rh * 0.2, cw * 0.56, rh * 0.55);
    });
  });
  return { map, emissive };
}

/* ---------------------------------------------------------------------------
 * Buildings
 * ------------------------------------------------------------------------- */

interface TowerSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  style: FacadeStyle;
  seed: number;
  antenna?: boolean;
  setback?: boolean;
}

const TOWERS: TowerSpec[] = [
  { x: -1.2, z: -0.75, w: 0.42, d: 0.42, h: 1.42, style: 'glass', seed: 3, antenna: true, setback: true },
  { x: -0.72, z: -1.22, w: 0.36, d: 0.36, h: 1.15, style: 'glass', seed: 5 },
  { x: -1.58, z: -0.12, w: 0.34, d: 0.34, h: 0.92, style: 'concrete', seed: 7 },
  { x: -0.82, z: -0.3, w: 0.4, d: 0.3, h: 1.02, style: 'concrete', seed: 9 },
  { x: -1.3, z: -1.38, w: 0.3, d: 0.3, h: 0.72, style: 'brick', seed: 11 },
  { x: -1.72, z: -0.68, w: 0.28, d: 0.36, h: 0.62, style: 'brick', seed: 13 },
];

const Tower: React.FC<{ s: TowerSpec; blinkRef?: React.RefObject<THREE.MeshBasicMaterial | null> }> = ({ s, blinkRef }) => {
  const tex = useMemo(() => {
    const f = makeFacade(s.style, s.seed);
    const rep = new THREE.Vector2(Math.max(1, Math.round(s.w * 4)) / 2, Math.max(1, s.h * 1.4));
    f.map.repeat.copy(rep);
    f.emissive.repeat.copy(rep);
    return f;
  }, [s]);
  useEffect(
    () => () => {
      tex.map.dispose();
      tex.emissive.dispose();
    },
    [tex],
  );
  const glass = s.style === 'glass';
  const facade = (
    <meshPhysicalMaterial
      map={tex.map}
      emissiveMap={tex.emissive}
      emissive="#ffcf7a"
      emissiveIntensity={0.55}
      metalness={glass ? 0.55 : 0.05}
      roughness={glass ? 0.12 : 0.7}
      clearcoat={glass ? 1 : 0}
      clearcoatRoughness={0.05}
      envMapIntensity={glass ? 1.4 : 0.8}
    />
  );
  const roof = <meshStandardMaterial color="#6d7176" roughness={0.9} />;
  const bodyH = s.setback ? s.h * 0.78 : s.h;
  return (
    <group position={[s.x, G, s.z]}>
      <mesh position={[0, bodyH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[s.w, bodyH, s.d]} />
        {[0, 1, 3, 4, 5].map((i) => React.cloneElement(facade, { key: i, attach: `material-${i}` }))}
        {React.cloneElement(roof, { attach: 'material-2' })}
      </mesh>
      {s.setback && (
        <mesh position={[0, bodyH + (s.h - bodyH) / 2, 0]} castShadow>
          <boxGeometry args={[s.w * 0.7, s.h - bodyH, s.d * 0.7]} />
          {[0, 1, 3, 4, 5].map((i) => React.cloneElement(facade, { key: i, attach: `material-${i}` }))}
          {React.cloneElement(roof, { attach: 'material-2' })}
        </mesh>
      )}
      {/* Parapet + rooftop plant */}
      <mesh position={[0, bodyH + 0.012, 0]}>
        <boxGeometry args={[s.w + 0.012, 0.024, s.d + 0.012]} />
        <meshStandardMaterial color="#8b9096" roughness={0.6} metalness={0.3} />
      </mesh>
      {!s.setback && (
        <group position={[0, s.h, 0]}>
          <mesh position={[-s.w * 0.2, 0.035, -s.d * 0.15]} castShadow>
            <boxGeometry args={[s.w * 0.3, 0.07, s.d * 0.25]} />
            <meshStandardMaterial color="#c9ccd0" roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[s.w * 0.22, 0.06, s.d * 0.18]} castShadow>
            <cylinderGeometry args={[0.04, 0.04, 0.1, 12]} />
            <meshStandardMaterial color="#9a7b5a" roughness={0.8} />
          </mesh>
        </group>
      )}
      {s.antenna && (
        <group position={[0, s.h, 0]}>
          <mesh position={[0, 0.17, 0]}>
            <cylinderGeometry args={[0.006, 0.012, 0.34, 6]} />
            <meshStandardMaterial color="#d0d4d8" metalness={0.9} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.35, 0]}>
            <sphereGeometry args={[0.018, 10, 8]} />
            <meshBasicMaterial ref={blinkRef} color={[3, 0.2, 0.15]} toneMapped={false} />
          </mesh>
        </group>
      )}
    </group>
  );
};

/** Triangular prism (gable roof) extruded along z, apex up; base at y = 0. */
function useGableGeometry() {
  const geo = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.5, 0);
    sh.lineTo(0.5, 0);
    sh.lineTo(0, 0.55);
    sh.lineTo(-0.5, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false });
    g.translate(0, 0, -0.5);
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return geo;
}

const HOUSES: { x: number; z: number; rot: number; wall: string; roof: string }[] = [
  { x: -1.55, z: 1.0, rot: 0.1, wall: '#efe3cf', roof: '#a5492e' },
  { x: -1.05, z: 1.02, rot: -0.05, wall: '#dfe8ee', roof: '#7a3b2a' },
  { x: -0.72, z: 1.42, rot: 0.2, wall: '#f2d9b6', roof: '#9c4a2b' },
  { x: -1.25, z: 1.45, rot: -0.15, wall: '#e9eadf', roof: '#5b4a44' },
  { x: -1.85, z: 0.95, rot: 0.3, wall: '#f4e9d5', roof: '#b0583a' },
  { x: -0.95, z: 1.82, rot: 0.05, wall: '#e2d4c0', roof: '#8a3f2c' },
];

const House: React.FC<{ h: (typeof HOUSES)[number]; gable: THREE.BufferGeometry }> = ({ h, gable }) => (
  <group position={[h.x, G, h.z]} rotation={[0, h.rot, 0]}>
    <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.3, 0.18, 0.24]} />
      <meshStandardMaterial color={h.wall} roughness={0.85} />
    </mesh>
    <mesh geometry={gable} position={[0, 0.18, 0]} scale={[0.36, 0.26, 0.29]} castShadow>
      <meshStandardMaterial color={h.roof} roughness={0.7} />
    </mesh>
    {/* door + windows on the front (+z) */}
    <mesh position={[0.06, 0.05, 0.121]}>
      <planeGeometry args={[0.05, 0.09]} />
      <meshStandardMaterial color="#5b3a24" roughness={0.6} />
    </mesh>
    {[-0.08, 0.13].map((x) => (
      <mesh key={x} position={[x, 0.11, 0.121]}>
        <planeGeometry args={[0.055, 0.045]} />
        <meshPhysicalMaterial color="#9cc3dc" roughness={0.1} clearcoat={1} />
      </mesh>
    ))}
    {/* Small yard fence */}
    <mesh position={[0, 0.015, 0.2]}>
      <boxGeometry args={[0.36, 0.03, 0.008]} />
      <meshStandardMaterial color="#f4f1ea" roughness={0.8} />
    </mesh>
  </group>
);

/* ---------------------------------------------------------------------------
 * Industry
 * ------------------------------------------------------------------------- */

const Chimney: React.FC<{ x: number; z: number; h: number; smoke: number; dark: number }> = ({ x, z, h, smoke, dark }) => {
  const bands = 5;
  return (
    <group position={[x, G, z]}>
      {Array.from({ length: bands }).map((_, i) => (
        <mesh key={i} position={[0, (h / bands) * (i + 0.5), 0]} castShadow>
          <cylinderGeometry args={[0.055 - (i / bands) * 0.012, 0.055 - ((i + 1) / bands) * 0.012 + 0.012, h / bands, 18]} />
          <meshStandardMaterial color={i % 2 ? '#f2f2ee' : '#c0392b'} roughness={0.75} />
        </mesh>
      ))}
      <mesh position={[0, h + 0.01, 0]}>
        <torusGeometry args={[0.046, 0.01, 6, 18]} />
        <meshStandardMaterial color="#3a3a3a" roughness={0.6} metalness={0.5} />
      </mesh>
      {smoke > 0.02 && (
        <group position={[0, h + 0.02, 0]}>
          <Puffs
            active
            count={12}
            height={0.42}
            spread={0.3}
            size={0.3 + smoke * 0.25}
            color={new THREE.Color('#e8e8e4').lerp(new THREE.Color('#3b3632'), dark).getStyle()}
            opacity={0.25 + smoke * 0.55}
          />
        </group>
      )}
    </group>
  );
};

const CoolingTower: React.FC<{ x: number; z: number; steam: number }> = ({ x, z, steam }) => {
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const y = u * 0.72;
      const r = 0.2 + 0.11 * Math.pow((u - 0.68) / 0.68, 2) * (u < 0.68 ? 1 : 0.6);
      pts.push(new THREE.Vector2(r, y));
    }
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group position={[x, G, z]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial color="#c9c5bd" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      <group position={[0, 0.74, 0]}>
        <Puffs active={steam > 0.02} count={10} height={0.55} spread={0.25} size={0.42} color="#ffffff" opacity={0.45} />
      </group>
    </group>
  );
};

const Factory: React.FC<{ gable: THREE.BufferGeometry }> = ({ gable }) => (
  <group position={[0.6, G, -0.55]}>
    <mesh position={[0, 0.17, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.95, 0.34, 0.58]} />
      <meshStandardMaterial color="#9a8f84" roughness={0.85} />
    </mesh>
    {/* Sawtooth roof */}
    {[-0.32, 0, 0.32].map((x) => (
      <mesh key={x} geometry={gable} position={[x, 0.34, 0]} rotation={[0, 0, 0]} scale={[0.3, 0.2, 0.58]} castShadow>
        <meshStandardMaterial color="#5f6b75" roughness={0.6} metalness={0.4} />
      </mesh>
    ))}
    {/* Loading doors */}
    {[-0.25, 0.05, 0.35].map((x) => (
      <mesh key={x} position={[x, 0.08, 0.291]}>
        <planeGeometry args={[0.16, 0.15]} />
        <meshStandardMaterial color="#4a5560" roughness={0.6} metalness={0.5} />
      </mesh>
    ))}
    {/* Pipe rack to the chimneys */}
    <mesh position={[0.6, 0.28, 0.05]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.018, 0.018, 0.5, 8]} />
      <meshStandardMaterial color="#b0b4b8" metalness={0.8} roughness={0.35} />
    </mesh>
  </group>
);

const Tank: React.FC<{ x: number; z: number; r: number; h: number }> = ({ x, z, r, h }) => (
  <group position={[x, G, z]}>
    <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[r, r, h, 28]} />
      <meshStandardMaterial color="#e9ebec" roughness={0.45} metalness={0.3} />
    </mesh>
    <mesh position={[0, h, 0]} scale={[1, 0.3, 1]} castShadow>
      <sphereGeometry args={[r, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color="#e9ebec" roughness={0.45} metalness={0.3} />
    </mesh>
    <mesh position={[0, h * 0.55, 0]}>
      <torusGeometry args={[r + 0.003, 0.006, 6, 28]} />
      <meshStandardMaterial color="#d97706" roughness={0.6} />
    </mesh>
  </group>
);

/* ---------------------------------------------------------------------------
 * Vegetation
 * ------------------------------------------------------------------------- */

const Tree: React.FC<{ x: number; z: number; s: number; kind: 'broad' | 'conifer'; health: number }> = ({ x, z, s, kind, health }) => {
  const leaf = new THREE.Color(kind === 'conifer' ? '#2d6a3e' : '#3f8a3a').lerp(new THREE.Color('#8b8a55'), 1 - health);
  return (
    <group position={[x, G, z]} scale={s}>
      <mesh position={[0, 0.09, 0]} castShadow>
        <cylinderGeometry args={[0.015, 0.022, 0.18, 8]} />
        <meshStandardMaterial color="#5b4030" roughness={0.9} />
      </mesh>
      {kind === 'conifer' ? (
        [0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 0.17 + i * 0.09, 0]} castShadow>
            <coneGeometry args={[0.11 - i * 0.025, 0.16, 9]} />
            <meshStandardMaterial color={leaf} roughness={0.85} flatShading />
          </mesh>
        ))
      ) : (
        <>
          <mesh position={[0, 0.27, 0]} castShadow>
            <icosahedronGeometry args={[0.12, 1]} />
            <meshStandardMaterial color={leaf} roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0.07, 0.22, 0.03]} castShadow>
            <icosahedronGeometry args={[0.08, 1]} />
            <meshStandardMaterial color={leaf.clone().offsetHSL(0, 0, -0.04)} roughness={0.85} flatShading />
          </mesh>
          <mesh position={[-0.06, 0.23, -0.04]} castShadow>
            <icosahedronGeometry args={[0.075, 1]} />
            <meshStandardMaterial color={leaf.clone().offsetHSL(0.01, 0, 0.03)} roughness={0.85} flatShading />
          </mesh>
        </>
      )}
    </group>
  );
};

const BASE_TREES: [number, number, 'broad' | 'conifer', number][] = [
  [0.35, 1.05, 'broad', 1.1],
  [1.3, 1.1, 'broad', 1.2],
  [0.55, 1.65, 'conifer', 1.1],
  [1.55, 0.95, 'conifer', 1.0],
  [-0.55, 1.05, 'broad', 0.9],
  [-1.55, 1.45, 'broad', 0.85],
  [-0.05, -0.15, 'broad', 0.8],
  [-1.95, 0.4, 'conifer', 0.9],
];
// Extra trees planted as mitigation rises (green open space)
const EXTRA_TREES: [number, number, 'broad' | 'conifer', number][] = [
  [1.0, 1.75, 'broad', 1.0],
  [0.15, 1.45, 'conifer', 0.9],
  [1.75, 0.5 + 0.35, 'broad', 0.85],
  [0.05, 0.25, 'broad', 0.7],
  [0.6, 0.25, 'broad', 0.7],
  [1.15, 0.25, 'broad', 0.7],
  [-0.62, 0.25, 'broad', 0.7],
  [-1.15, 0.25, 'broad', 0.7],
  [-0.05, 0.9, 'conifer', 0.8],
  [-0.05, 1.6, 'broad', 0.8],
  [1.75, -0.95, 'conifer', 0.8],
  [-0.05, -0.75, 'conifer', 0.8],
  [-1.95, -0.25, 'broad', 0.8],
  [1.4, 1.5, 'conifer', 0.9],
];

/* ---------------------------------------------------------------------------
 * Traffic
 * ------------------------------------------------------------------------- */

const CAR_COLORS = ['#c0392b', '#ecf0f1', '#2c3e50', '#2980b9', '#f1c40f', '#7f8c8d', '#16a085', '#d35400'];

interface Lane {
  axis: 'x' | 'z';
  offset: number;
  dir: 1 | -1;
}
const LANES: Lane[] = [
  { axis: 'x', offset: ROAD_X_Z - 0.09, dir: 1 },
  { axis: 'x', offset: ROAD_X_Z + 0.09, dir: -1 },
  { axis: 'z', offset: ROAD_Z_X + 0.08, dir: 1 },
  { axis: 'z', offset: ROAD_Z_X - 0.08, dir: -1 },
];

const Traffic: React.FC<{ count: number }> = ({ count }) => {
  const refs = useRef<THREE.Group[]>([]);
  const cars = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: 22 }, (_, i) => ({
      lane: LANES[i % 4],
      phase: r(),
      speed: 0.22 + r() * 0.12,
      color: CAR_COLORS[i % CAR_COLORS.length],
      truck: i % 7 === 3,
      bus: i % 9 === 5,
    }));
  }, []);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    refs.current.forEach((g, i) => {
      if (!g) return;
      const c = cars[i];
      const half = Math.sqrt(Math.max(0, (DOME_R - 0.12) ** 2 - c.lane.offset ** 2)) - 0.05;
      const span = half * 2;
      const p = ((c.phase * span + t * c.speed) % span) - half;
      const s = c.lane.dir * p;
      if (c.lane.axis === 'x') {
        g.position.set(s, G + 0.012, c.lane.offset);
        g.rotation.y = c.lane.dir > 0 ? 0 : Math.PI;
      } else {
        g.position.set(c.lane.offset, G + 0.012, s);
        g.rotation.y = c.lane.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
      // Fade at the dome edge
      g.visible = Math.abs(p) < half - 0.04;
    });
  });
  return (
    <group>
      {cars.slice(0, count).map((c, i) => {
        const len = c.bus ? 0.2 : c.truck ? 0.16 : 0.1;
        const hgt = c.bus ? 0.06 : c.truck ? 0.055 : 0.032;
        return (
          <group
            key={i}
            ref={(el) => {
              if (el) refs.current[i] = el;
            }}
          >
            <RoundedBox args={[len, hgt, 0.055]} radius={0.008} smoothness={2} position={[0, hgt / 2 + 0.008, 0]} castShadow>
              <meshPhysicalMaterial color={c.bus ? '#f39c12' : c.color} roughness={0.25} metalness={0.5} clearcoat={1} clearcoatRoughness={0.06} />
            </RoundedBox>
            {!c.bus && !c.truck && (
              <mesh position={[-0.008, hgt + 0.02, 0]} castShadow>
                <boxGeometry args={[0.055, 0.026, 0.048]} />
                <meshPhysicalMaterial color="#1d2a35" roughness={0.08} metalness={0.3} clearcoat={1} />
              </mesh>
            )}
            {c.truck && (
              <mesh position={[len / 2 - 0.02, hgt + 0.012, 0]}>
                <boxGeometry args={[0.035, 0.03, 0.05]} />
                <meshPhysicalMaterial color="#1d2a35" roughness={0.08} clearcoat={1} />
              </mesh>
            )}
            {[-1, 1].map((sz) => (
              <mesh key={sz} position={[len / 2 + 0.001, hgt * 0.55 + 0.008, sz * 0.018]} rotation={[0, Math.PI / 2, 0]}>
                <circleGeometry args={[0.007, 8]} />
                <meshBasicMaterial color={[2.2, 2.1, 1.7]} toneMapped={false} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Ground: grass, roads, sidewalks, park pond
 * ------------------------------------------------------------------------- */

const Ground: React.FC<{ health: number }> = ({ health }) => {
  const grass = useMemo(
    () =>
      canvasTex(256, 256, (ctx) => {
        ctx.fillStyle = '#5e8f45';
        ctx.fillRect(0, 0, 256, 256);
        const r = rng(5);
        for (let i = 0; i < 5000; i++) {
          const l = 30 + r() * 22;
          ctx.fillStyle = `hsla(${95 + r() * 20}, 40%, ${l}%, 0.5)`;
          ctx.fillRect(r() * 256, r() * 256, 2, 2 + r() * 3);
        }
      }),
    [],
  );
  grass.repeat.set(5, 5);
  const asphalt = useMemo(
    () =>
      canvasTex(512, 64, (ctx) => {
        ctx.fillStyle = '#3b3e42';
        ctx.fillRect(0, 0, 512, 64);
        const r = rng(9);
        for (let i = 0; i < 2500; i++) {
          ctx.fillStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},0.05)`;
          ctx.fillRect(r() * 512, r() * 64, 1.5, 1.5);
        }
        ctx.fillStyle = '#e8e6dc';
        ctx.fillRect(0, 3, 512, 2);
        ctx.fillRect(0, 59, 512, 2);
        ctx.fillStyle = '#f2c94c';
        for (let x = 0; x < 512; x += 32) ctx.fillRect(x, 31, 18, 2.5);
      }),
    [],
  );
  const chordX = 2 * Math.sqrt(DOME_R ** 2 - ROAD_X_Z ** 2) - 0.04;
  const chordZ = 2 * Math.sqrt(DOME_R ** 2 - ROAD_Z_X ** 2) - 0.04;
  const roadX = useMemo(() => {
    const t = asphalt.clone();
    t.repeat.set(chordX / 0.8, 1);
    t.needsUpdate = true;
    return t;
  }, [asphalt, chordX]);
  const roadZ = useMemo(() => {
    const t = asphalt.clone();
    t.repeat.set(chordZ / 0.8, 1);
    t.needsUpdate = true;
    return t;
  }, [asphalt, chordZ]);
  const grassColor = new THREE.Color('#ffffff').lerp(new THREE.Color('#c9c29a'), 1 - health);
  return (
    <group>
      <mesh position={[0, G, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[DOME_R - 0.02, 72]} />
        <meshStandardMaterial map={grass} color={grassColor} roughness={0.95} />
      </mesh>
      {/* Sidewalks */}
      <mesh position={[0, G + 0.004, ROAD_X_Z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[chordX, ROAD_W + 0.12]} />
        <meshStandardMaterial color="#b7b3aa" roughness={0.9} />
      </mesh>
      <mesh position={[ROAD_Z_X, G + 0.004, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} receiveShadow>
        <planeGeometry args={[chordZ, ROAD_W + 0.12]} />
        <meshStandardMaterial color="#b7b3aa" roughness={0.9} />
      </mesh>
      {/* Roads */}
      <mesh position={[0, G + 0.008, ROAD_X_Z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[chordX, ROAD_W]} />
        <meshStandardMaterial map={roadX} roughness={0.85} />
      </mesh>
      <mesh position={[ROAD_Z_X, G + 0.009, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} receiveShadow>
        <planeGeometry args={[chordZ, ROAD_W]} />
        <meshStandardMaterial map={roadZ} roughness={0.85} />
      </mesh>
      {/* Junction patch + zebra crossings */}
      <mesh position={[ROAD_Z_X, G + 0.011, ROAD_X_Z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[ROAD_W, ROAD_W]} />
        <meshStandardMaterial color="#3b3e42" roughness={0.85} />
      </mesh>
      {[-1, 1].map((s) =>
        Array.from({ length: 6 }).map((_, i) => (
          <mesh key={`${s}${i}`} position={[ROAD_Z_X + s * (ROAD_W / 2 + 0.06), G + 0.012, ROAD_X_Z - 0.15 + i * 0.06]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.09, 0.03]} />
            <meshStandardMaterial color="#f1efe8" roughness={0.8} />
          </mesh>
        )),
      )}
      {/* Park pond */}
      <mesh position={[0.9, G + 0.006, 1.3]} rotation={[-Math.PI / 2, 0, 0.4]} scale={[1.4, 0.85, 1]} renderOrder={LIQUID_RENDER_ORDER}>
        <circleGeometry args={[0.26, 40]} />
        <LiquidMaterial color={new THREE.Color('#4f9cc4').lerp(new THREE.Color('#6b6a4a'), 1 - health).getStyle()} opacity={0.85} roughness={0.05} />
      </mesh>
      <mesh position={[0.9, G + 0.004, 1.3]} rotation={[-Math.PI / 2, 0, 0.4]} scale={[1.4, 0.85, 1]}>
        <ringGeometry args={[0.25, 0.3, 40]} />
        <meshStandardMaterial color="#a89f8d" roughness={0.9} />
      </mesh>
      {/* Park footpath */}
      <mesh position={[0.95, G + 0.005, 0.95]} rotation={[-Math.PI / 2, 0, 0.9]}>
        <planeGeometry args={[1.2, 0.05]} />
        <meshStandardMaterial color="#d8cdb6" roughness={0.9} />
      </mesh>
      {/* Street lamps */}
      {[-1.5, -0.9, 0.3, 0.9, 1.5].map((x) => (
        <group key={x} position={[x, G, ROAD_X_Z - ROAD_W / 2 - 0.04]}>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.005, 0.007, 0.24, 6]} />
            <meshStandardMaterial color="#4b5258" metalness={0.7} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.24, 0.03]}>
            <boxGeometry args={[0.02, 0.008, 0.06]} />
            <meshStandardMaterial color="#4b5258" metalness={0.7} roughness={0.4} emissive="#fff3c4" emissiveIntensity={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Atmosphere: PM2.5 specks, smog puffs, brown haze
 * ------------------------------------------------------------------------- */

const Atmosphere: React.FC<{ pollution: number }> = ({ pollution }) => {
  const pointsRef = useRef<THREE.Points>(null);
  const smogRefs = useRef<THREE.Sprite[]>([]);
  const tex = useMemo(() => puffTexture(), []);
  const N = 420;
  const geo = useMemo(() => {
    const r = rng(31);
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2;
      const rad = Math.sqrt(r()) * (DOME_R - 0.25);
      const ymax = Math.sqrt(Math.max(0.01, (DOME_R - 0.1) ** 2 - rad * rad));
      pos[i * 3] = Math.cos(a) * rad;
      pos[i * 3 + 1] = 0.1 + r() * (ymax - 0.15);
      pos[i * 3 + 2] = Math.sin(a) * rad;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const visible = Math.round(pollution * N);
  useEffect(() => {
    geo.setDrawRange(0, visible);
  }, [geo, visible]);
  const smogCount = Math.round(pollution * 30);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (pointsRef.current) {
      pointsRef.current.rotation.y = t * 0.04;
      pointsRef.current.position.y = Math.sin(t * 0.3) * 0.02;
    }
    smogRefs.current.forEach((s, i) => {
      if (!s) return;
      const a = (i / 30) * Math.PI * 2 + t * 0.05 * (i % 2 ? 1 : -1);
      const r = 0.35 + (i % 6) * 0.26;
      s.position.set(Math.cos(a) * r, G + 0.55 + (i % 4) * 0.22 + Math.sin(t * 0.4 + i) * 0.04, Math.sin(a) * r * 0.85);
    });
  });
  return (
    <group>
      <points ref={pointsRef} geometry={geo} position={[0, G, 0]} renderOrder={GLASS_RENDER_ORDER - 1}>
        <pointsMaterial color="#2f2a25" size={0.025} sizeAttenuation transparent opacity={0.8} depthWrite={false} />
      </points>
      {Array.from({ length: smogCount }).map((_, i) => (
        <sprite
          key={i}
          ref={(el) => {
            if (el) smogRefs.current[i] = el;
          }}
          scale={[1.2, 0.8, 1]}
          renderOrder={GLASS_RENDER_ORDER - 1}
        >
          <spriteMaterial map={tex} color="#7a6a55" transparent opacity={0.22 + pollution * 0.3} depthWrite={false} />
        </sprite>
      ))}
      {/* Brownish haze filling the dome */}
      {pollution > 0.05 && (
        <mesh position={[0, G, 0]} renderOrder={GLASS_RENDER_ORDER - 1}>
          <sphereGeometry args={[DOME_R - 0.05, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshBasicMaterial color="#8a7458" transparent opacity={pollution * 0.32} depthWrite={false} side={THREE.FrontSide} />
        </mesh>
      )}
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Root
 * ------------------------------------------------------------------------- */

export const CityAirDiorama: React.FC<{
  quality: number;
  intensity: number;
  mitigation: number;
  label: string;
  statusColor: string;
  score: number;
}> = ({ quality, intensity, mitigation, label, statusColor, score }) => {
  const pollution = 1 - quality;
  const gable = useGableGeometry();
  const blinkRef = useRef<THREE.MeshBasicMaterial>(null);
  const woodSrc = useTexture(`${import.meta.env.BASE_URL}textures/wood-rough.webp`);
  const wood = useMemo(() => {
    const t = woodSrc.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }, [woodSrc]);
  useEffect(() => () => wood.dispose(), [wood]);
  const plinth = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          [0, 0],
          [2.48, 0],
          [2.5, 0.02],
          [2.5, 0.12],
          [2.42, PLINTH_H],
          [0, PLINTH_H],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        96,
      ),
    [],
  );
  useEffect(() => () => plinth.dispose(), [plinth]);

  useFrame(({ clock }) => {
    if (blinkRef.current) {
      const on = Math.sin(clock.getElapsedTime() * 3) > 0.3;
      blinkRef.current.color.setRGB(on ? 3 : 0.4, on ? 0.2 : 0.05, on ? 0.15 : 0.04);
    }
  });

  const carCount = Math.round(4 + intensity * 18);
  const extraTrees = Math.round(mitigation * EXTRA_TREES.length);
  const health = Math.min(1, quality + 0.15);

  return (
    <group position={[0, T, 0]} scale={1.32}>
    <group position={[0, -T, 0]}>
      {/* Walnut plinth with a brass seam ring */}
      <mesh geometry={plinth} position={[0, T, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial map={wood} color="#8a5a3a" roughness={0.45} clearcoat={0.6} clearcoatRoughness={0.25} />
      </mesh>
      <mesh position={[0, G + 0.012, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[DOME_R + 0.02, 0.028, 12, 96]} />
        <meshStandardMaterial color="#c9a052" metalness={1} roughness={0.28} />
      </mesh>
      {/* Brass plaque */}
      <group position={[0, T + PLINTH_H * 0.5, 2.5]} rotation={[-0.05, 0, 0]}>
        <mesh>
          <boxGeometry args={[1.3, 0.12, 0.012]} />
          <meshStandardMaterial color="#c9a052" metalness={1} roughness={0.3} />
        </mesh>
        <Text position={[0, 0, 0.008]} fontSize={0.055} color="#3b2a12" anchorX="center" anchorY="middle">
          MINIATUR KOTA — UJI KUALITAS UDARA PM2.5
        </Text>
      </group>

      <Ground health={health} />

      {TOWERS.map((s, i) => (
        <Tower key={i} s={s} blinkRef={s.antenna ? blinkRef : undefined} />
      ))}
      {HOUSES.map((h, i) => (
        <House key={i} h={h} gable={gable} />
      ))}

      <Factory gable={gable} />
      <Chimney x={1.15} z={-0.32} h={0.9} smoke={intensity * (1 - mitigation * 0.6)} dark={pollution} />
      <Chimney x={1.35} z={-0.72} h={0.76} smoke={intensity * (1 - mitigation * 0.6)} dark={pollution} />
      <CoolingTower x={0.45} z={-1.35} steam={0.5 + intensity * 0.5} />
      <Tank x={1.58} z={-0.02} r={0.13} h={0.2} />
      <Tank x={1.72} z={0.25} r={0.1} h={0.16} />
      <Tank x={1.05} z={-1.15} r={0.12} h={0.18} />

      {BASE_TREES.map(([x, z, k, s], i) => (
        <Tree key={`b${i}`} x={x} z={z} kind={k} s={s} health={health} />
      ))}
      {EXTRA_TREES.slice(0, extraTrees).map(([x, z, k, s], i) => (
        <Tree key={`e${i}`} x={x} z={z} kind={k} s={s} health={health} />
      ))}

      <Traffic count={carCount} />
      <Atmosphere pollution={pollution} />

      {/* Glass dome */}
      <mesh position={[0, G, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <sphereGeometry args={[DOME_R, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Glass opacity={0.05} edge={0.5} />
      </mesh>

      <LabLabel position={[0, T + 2.5, 0]} text={`Kualitas Udara: ${score}% (${label})`} color={statusColor} fontSize={0.18} />
    </group>
    </group>
  );
};
