import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { atmosphereAt, fmt } from '../../../physics/fluidEngine';
import { useBaro } from '../../../store/baroStore';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { BrassMaterial, Glass, GLASS_RENDER_ORDER, LIQUID_RENDER_ORDER, puffTexture, thickLathe } from '../labGlassware';
import {
  BrushedSteel,
  canvasTexture,
  DialGauge,
  DialSpec,
  FONT,
  fmtSigned,
  rng,
  smooth,
  useCanvasTexture,
  useDisposable,
  V3,
  WoodMaterial,
} from './airPressureKit';

/* ============================================================================
 * Altitude Explorer: mountain diorama with a climber flag, mercury barometer,
 * aneroid barometer. All readings from atmosphereAt(altitudeM).
 * ========================================================================== */

const T = TABLE_TOP_Y;
const MAX_ALT = 5000;

/* ---------------------------------------------------------------------------
 * Terrain
 * ------------------------------------------------------------------------- */

const DX = -3.75; // diorama centre
const W = 4.8;
const D = 3.8;
const PLINTH_H = 0.3;
const BOTTOM = T + PLINTH_H;
const SEA_Y = BOTTOM + 0.22;
const K = 3.0 / MAX_ALT; // world units per metre of altitude
const NX = 161;
const NZ = 129;

function hash2(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, z: number) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, z: number, oct = 5) {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * (vnoise(x * f, z * f) * 2 - 1);
    a *= 0.5;
    f *= 2.03;
  }
  return s;
}
const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function rawHeight(x: number, z: number) {
  const r = Math.hypot(x + 0.35, (z + 0.45) * 1.12);
  let h = 3.2 * Math.exp(-Math.pow(r / 1.2, 1.55));
  h += 1.05 * Math.exp(-Math.pow(Math.hypot(x + 1.55, z - 0.5) / 0.6, 2));
  h += 0.7 * Math.exp(-Math.pow(Math.hypot(x - 1.5, z + 1.1) / 0.7, 2));
  const ridge = 1 - Math.abs(fbm(x * 1.4 + 3.1, z * 1.4 - 1.7, 4));
  h += (ridge - 0.55) * 0.42 * Math.min(1, h / 1.1);
  h += fbm(x * 4 + 9, z * 4 + 2, 3) * 0.06;
  const coast = sstep(0.75, 1.8, z) * sstep(-1.8, -0.2, x);
  h = h * (1 - 0.9 * coast) + 0.06 - 0.24 * coast;
  // keep the edges low so the block reads as a diorama
  const edge = Math.max(Math.abs(x) / (W / 2), Math.abs(z) / (D / 2));
  h *= 1 - sstep(0.88, 1.0, edge) * 0.55;
  return h;
}

interface Terrain {
  heights: Float32Array;
  heightAt: (x: number, z: number) => number;
  peak: [number, number];
}

function buildTerrain(): Terrain {
  const raw = new Float32Array(NX * NZ);
  let max = -Infinity;
  let peak: [number, number] = [0, 0];
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const x = -W / 2 + (i / (NX - 1)) * W;
      const z = -D / 2 + (j / (NZ - 1)) * D;
      const h = rawHeight(x, z);
      raw[j * NX + i] = h;
      if (h > max) {
        max = h;
        peak = [x, z];
      }
    }
  }
  // Normalise so the summit stands at 5 150 m
  const s = (5150 * K) / max;
  for (let k = 0; k < raw.length; k++) raw[k] = raw[k] > 0 ? raw[k] * s : raw[k];
  const heightAt = (x: number, z: number) => {
    const fi = Math.min(NX - 1.001, Math.max(0, ((x + W / 2) / W) * (NX - 1)));
    const fj = Math.min(NZ - 1.001, Math.max(0, ((z + D / 2) / D) * (NZ - 1)));
    const i = Math.floor(fi);
    const j = Math.floor(fj);
    const u = fi - i;
    const v = fj - j;
    const a = raw[j * NX + i];
    const b = raw[j * NX + i + 1];
    const c = raw[(j + 1) * NX + i];
    const d = raw[(j + 1) * NX + i + 1];
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  };
  return { heights: raw, heightAt, peak };
}

function terrainColorTexture(t: Terrain) {
  const S = 512;
  return canvasTexture(S, S, (ctx) => {
    const img = ctx.createImageData(S, S);
    const col = new THREE.Color();
    const tmp = new THREE.Color();
    const e = W / S;
    for (let py = 0; py < S; py++) {
      for (let px = 0; px < S; px++) {
        const x = -W / 2 + (px / (S - 1)) * W;
        const z = -D / 2 + (py / (S - 1)) * D;
        const h = t.heightAt(x, z);
        const alt = h / K;
        const slope = Math.hypot(t.heightAt(x + e, z) - t.heightAt(x - e, z), t.heightAt(x, z + e) - t.heightAt(x, z - e)) / (2 * e);
        const n = fbm(x * 9, z * 9, 3);
        const jitter = n * 260;
        if (alt < 25) col.set('#cdb88f');
        else if (alt + jitter < 1400) col.set('#3f6b2c').lerp(tmp.set('#2e5622'), 0.5 + n);
        else if (alt + jitter < 2600) col.set('#6c7f3a').lerp(tmp.set('#8a8a4f'), 0.5 + n);
        else if (alt + jitter < 4100) col.set('#7b736a').lerp(tmp.set('#5d5852'), 0.5 + n);
        else col.set('#f4f7fa').lerp(tmp.set('#d9e1ea'), 0.5 + n);
        const rock = sstep(0.9, 1.6, slope) * (alt > 300 ? 1 : 0);
        if (rock > 0 && alt + jitter < 4100) col.lerp(tmp.set('#6b645c'), rock * 0.85);
        if (alt + jitter >= 4100) col.lerp(tmp.set('#8d8780'), sstep(2.4, 3.6, slope) * 0.45);
        // contour lines every 500 m, stronger every 1 000 m
        const f = alt / 500;
        const frac = f - Math.floor(f);
        const dist = Math.min(frac, 1 - frac) * 500;
        const thick = Math.round(f) % 2 === 0 ? 26 : 15;
        if (alt > 30 && dist < thick) col.multiplyScalar(Math.round(f) % 2 === 0 ? 0.62 : 0.8);
        col.convertLinearToSRGB();
        const k = (py * S + px) * 4;
        img.data[k] = Math.min(255, col.r * 255);
        img.data[k + 1] = Math.min(255, col.g * 255);
        img.data[k + 2] = Math.min(255, col.b * 255);
        img.data[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

function strataTexture() {
  return canvasTexture(64, 512, (ctx, w, h) => {
    const r = rng(91);
    const bands = ['#5a3f2b', '#6d4c33', '#7a5a3c', '#5c4636', '#83654a', '#6a5240', '#4f3b2c'];
    let y = 0;
    let k = 0;
    while (y < h) {
      const bh = 18 + r() * 46;
      ctx.fillStyle = bands[k % bands.length];
      ctx.fillRect(0, h - y - bh, w, bh);
      y += bh;
      k++;
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(${r() < 0.5 ? '255,240,220' : '20,12,6'},${0.08 + r() * 0.12})`;
      ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
    }
  });
}

function skirtGeometry(t: Terrain) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const edges: [number, number, number, number][] = [
    [-W / 2, D / 2, W / 2, D / 2],
    [W / 2, D / 2, W / 2, -D / 2],
    [W / 2, -D / 2, -W / 2, -D / 2],
    [-W / 2, -D / 2, -W / 2, D / 2],
  ];
  const segs = 128;
  edges.forEach(([x0, z0, x1, z1]) => {
    const base = pos.length / 3;
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const x = x0 + (x1 - x0) * f;
      const z = z0 + (z1 - z0) * f;
      const h = t.heightAt(x, z);
      pos.push(x, 0, z, x, SEA_Y - BOTTOM + h, z);
      uv.push((f * len) / 2, 0, (f * len) / 2, (SEA_Y - BOTTOM + h) / 3.6);
    }
    for (let i = 0; i < segs; i++) {
      const a = base + i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Hiking route from the shoreline to the summit, with monotonic altitude for lookups. */
function buildTrail(t: Terrain) {
  const [sx, sz] = t.peak;
  // find the shoreline along the ray from the summit towards the front-right
  const dir = new THREE.Vector2(1.6 - sx, 1.7 - sz).normalize();
  let start = new THREE.Vector2(sx, sz);
  for (let s = 0; s < 4; s += 0.01) {
    const x = sx + dir.x * s;
    const z = sz + dir.y * s;
    if (Math.abs(x) > W / 2 - 0.05 || Math.abs(z) > D / 2 - 0.05) break;
    start = new THREE.Vector2(x, z);
    if (t.heightAt(x, z) <= 0) break;
  }
  const n = 260;
  const pts: THREE.Vector3[] = [];
  const alts: number[] = [];
  const perp = new THREE.Vector2(-dir.y, dir.x);
  let best = -Infinity;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const x0 = start.x + (sx - start.x) * f;
    const z0 = start.y + (sz - start.y) * f;
    const zig = Math.sin(f * Math.PI * 7) * 0.16 * Math.sin(f * Math.PI) * (1 - f * 0.6);
    const x = x0 + perp.x * zig;
    const z = z0 + perp.y * zig;
    const h = t.heightAt(x, z);
    best = Math.max(best, h);
    alts.push(best / K);
    pts.push(new THREE.Vector3(x, h, z));
  }
  alts[alts.length - 1] = Math.max(alts[alts.length - 1], MAX_ALT + 1);
  const at = (altM: number, out: THREE.Vector3) => {
    const a = Math.max(0, Math.min(MAX_ALT, altM));
    for (let i = 1; i < alts.length; i++) {
      if (alts[i] >= a) {
        const f = (a - alts[i - 1]) / Math.max(1e-6, alts[i] - alts[i - 1]);
        out.lerpVectors(pts[i - 1], pts[i], Math.min(1, Math.max(0, f)));
        out.y = Math.max(out.y, 0);
        return out;
      }
    }
    return out.copy(pts[pts.length - 1]);
  };
  return { pts, at };
}

function drawRuler(ctx: CanvasRenderingContext2D, w: number, h: number, pad: number, span: number) {
  ctx.fillStyle = '#f2eee3';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#1a1a1a';
  ctx.fillStyle = '#1a1a1a';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let a = 0; a <= MAX_ALT; a += 250) {
    const y = h - ((pad + a * K) / span) * h;
    const major = a % 1000 === 0;
    ctx.lineWidth = major ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(major ? w * 0.42 : a % 500 === 0 ? w * 0.3 : w * 0.18, y);
    ctx.stroke();
    if (major) {
      ctx.font = `700 ${Math.round(w * 0.24)}px ${FONT}`;
      ctx.fillText(a === 0 ? '0' : `${a / 1000}000`, w * 0.46, y);
    }
  }
  ctx.save();
  ctx.translate(w * 0.75, h * 0.62);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.round(w * 0.2)}px ${FONT}`;
  ctx.fillText('meter dpl', 0, 0);
  ctx.restore();
}

const MountainDiorama: React.FC<{ altitudeM: number; label: string }> = ({ altitudeM, label }) => {
  const terrain = useMemo(() => buildTerrain(), []);
  const geo = useDisposable(() => {
    const g = new THREE.PlaneGeometry(W, D, NX - 1, NZ - 1);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const i = k % NX;
      const j = Math.floor(k / NX);
      p.setY(k, terrain.heights[j * NX + i]);
    }
    g.computeVertexNormals();
    return g;
  }, [terrain]);
  const colorTex = useDisposable(() => terrainColorTexture(terrain), [terrain]);
  const strata = useDisposable(() => {
    const t = strataTexture();
    t.wrapS = THREE.RepeatWrapping;
    return t;
  }, []);
  const skirt = useDisposable(() => skirtGeometry(terrain), [terrain]);
  const trail = useMemo(() => buildTrail(terrain), [terrain]);
  const trailGeo = useDisposable(() => {
    const curve = new THREE.CatmullRomCurve3(trail.pts.filter((p) => p.y > 0.005).map((p) => new THREE.Vector3(p.x, p.y + 0.012, p.z)));
    return new THREE.TubeGeometry(curve, 400, 0.012, 5, false);
  }, [trail]);
  const puff = useMemo(() => puffTexture(), []);
  const rulerSpan = MAX_ALT * K + 0.3;
  const rulerTex = useCanvasTexture(128, 1024, (ctx, w, h) => drawRuler(ctx, w, h, 0.15, rulerSpan), []);

  const flagRef = useRef<THREE.Group>(null);
  const pointerRef = useRef<THREE.Group>(null);
  const flagCloth = useRef<THREE.Mesh>(null);
  const cloudRefs = useRef<THREE.Sprite[]>([]);
  const shown = useRef(altitudeM);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const clothGeo = useDisposable(() => new THREE.PlaneGeometry(0.26, 0.17, 12, 4).translate(0.13, 0, 0), []);
  const clothBase = useMemo(() => Float32Array.from(clothGeo.attributes.position.array as Float32Array), [clothGeo]);
  const flagTex = useCanvasTexture(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#d7262e';
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = '#f7f7f5';
    ctx.fillRect(0, h / 2, w, h / 2);
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    shown.current += (altitudeM - shown.current) * smooth(dt, 4);
    trail.at(shown.current, tmp);
    flagRef.current?.position.set(DX + tmp.x, SEA_Y + tmp.y, tmp.z);
    pointerRef.current?.position.setY(SEA_Y + shown.current * K);
    const t = clock.getElapsedTime();
    const cloth = flagCloth.current;
    if (cloth) {
      const p = cloth.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = clothBase[i * 3];
        p.setZ(i, Math.sin(x * 26 - t * 7) * 0.02 * (x / 0.26));
      }
      p.needsUpdate = true;
    }
    cloudRefs.current.forEach((s, i) => {
      if (!s) return;
      const x = ((t * 0.05 + i * 0.27) % 1.2) - 0.6;
      s.position.x = DX + x * W;
    });
  });

  const clouds = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: 6 }, () => ({ y: SEA_Y + (1900 + r() * 900) * K, z: -1.2 + r() * 2.0, s: 0.7 + r() * 0.6 }));
  }, []);

  return (
    <group>
      {/* Plinth */}
      <RoundedBox args={[W + 0.3, PLINTH_H, D + 0.3]} radius={0.05} smoothness={4} position={[DX, T + PLINTH_H / 2, 0]} castShadow receiveShadow>
        <WoodMaterial repeat={[2, 1]} color="#8a6a4a" />
      </RoundedBox>
      <mesh position={[DX, T + PLINTH_H / 2, D / 2 + 0.153]}>
        <planeGeometry args={[1.6, 0.16]} />
        <meshPhysicalMaterial color="#c9a54d" metalness={1} roughness={0.25} />
      </mesh>
      {/* Terrain + strata skirt */}
      <mesh geometry={geo} position={[DX, SEA_Y, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={colorTex} roughness={0.88} metalness={0} />
      </mesh>
      <mesh geometry={skirt} position={[DX, BOTTOM, 0]} receiveShadow>
        <meshStandardMaterial map={strata} roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      {/* Sea */}
      <mesh position={[DX, (BOTTOM + SEA_Y) / 2, 0]} renderOrder={LIQUID_RENDER_ORDER}>
        <boxGeometry args={[W - 0.01, SEA_Y - BOTTOM, D - 0.01]} />
        <meshPhysicalMaterial color="#2a7f9e" transparent opacity={0.72} roughness={0.06} clearcoat={1} clearcoatRoughness={0.04} depthWrite={false} />
      </mesh>
      {/* Trail */}
      <mesh geometry={trailGeo} position={[DX, SEA_Y, 0]}>
        <meshStandardMaterial color="#e8d3a2" roughness={0.8} />
      </mesh>
      {/* Climber flag */}
      <group ref={flagRef}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <cylinderGeometry args={[0.008, 0.01, 0.4, 8]} />
          <BrushedSteel />
        </mesh>
        <mesh position={[0, 0.41, 0]}>
          <sphereGeometry args={[0.02, 12, 8]} />
          <BrassMaterial />
        </mesh>
        <mesh ref={flagCloth} geometry={clothGeo} position={[0.008, 0.31, 0]} castShadow>
          <meshStandardMaterial map={flagTex} roughness={0.75} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.05, 0.08, 32]} />
          <meshBasicMaterial color={[2.2, 0.9, 0.3]} toneMapped={false} transparent opacity={0.85} />
        </mesh>
        <LabLabel position={[0, 0.72, 0]} text={label} color="#b91c1c" fontSize={0.26} />
      </group>
      {/* Clouds */}
      {clouds.map((c, i) => (
        <sprite
          key={i}
          ref={(el) => {
            if (el) cloudRefs.current[i] = el;
          }}
          position={[DX, c.y, c.z]}
          scale={[c.s * 1.5, c.s * 0.7, 1]}
        >
          <spriteMaterial map={puff} color="#ffffff" transparent opacity={0.6} depthWrite={false} />
        </sprite>
      ))}
      {/* Altitude ruler post with sliding pointer */}
      <group position={[DX + W / 2 - 0.12, 0, -D / 2 + 0.12]}>
        <mesh position={[0, BOTTOM + (rulerSpan + 0.1) / 2, 0]} castShadow>
          <boxGeometry args={[0.08, rulerSpan + 0.1, 0.08]} />
          <BrushedSteel />
        </mesh>
        <mesh position={[0.11, SEA_Y + rulerSpan / 2 - 0.15, 0.045]}>
          <planeGeometry args={[0.18, rulerSpan]} />
          <meshStandardMaterial map={rulerTex} roughness={0.6} />
        </mesh>
        <group ref={pointerRef} position={[0, SEA_Y + altitudeM * K, 0]}>
          <mesh position={[0.02, 0, 0.07]} castShadow>
            <boxGeometry args={[0.2, 0.05, 0.05]} />
            <BrassMaterial />
          </mesh>
          <mesh position={[-0.1, 0, 0.07]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.035, 0.06, 4]} />
            <BrassMaterial />
          </mesh>
        </group>
      </group>
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Mercury (Torricelli) barometer
 * ------------------------------------------------------------------------- */

const MB_X = -0.05;
const MB_Z = -0.45;
const POOL_Y = T + 0.4;
const CM = 0.05; // world units per cm of mercury
const TUBE_LEN = 90 * CM;
const TUBE_X = MB_X - 0.08;
const TUBE_Z = MB_Z + 0.2;

function drawHgScale(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#efe7d2';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#1b1712';
  ctx.fillStyle = '#1b1712';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const yOf = (cm: number) => h - ((cm + 1) / 92) * h;
  for (let cm = 0; cm <= 90; cm++) {
    const y = yOf(cm);
    const major = cm % 5 === 0;
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(major ? w * 0.4 : w * 0.22, y);
    ctx.stroke();
    if (major && cm % 10 === 0) {
      ctx.font = `700 ${Math.round(w * 0.24)}px ${FONT}`;
      ctx.fillText(String(cm), w * 0.46, y);
    }
  }
  ctx.fillStyle = '#9b1c1c';
  ctx.fillRect(0, yOf(76) - 3, w, 6);
  ctx.font = `700 ${Math.round(w * 0.16)}px ${FONT}`;
  ctx.fillText('76 = 1 atm', w * 0.42, yOf(76) - h * 0.012);
  ctx.fillStyle = '#1b1712';
  ctx.font = `700 ${Math.round(w * 0.2)}px ${FONT}`;
  ctx.fillText('cmHg', w * 0.3, yOf(89));
}

const MercuryBarometer: React.FC<{ cmHg: number }> = ({ cmHg }) => {
  const colRef = useRef<THREE.Mesh>(null);
  const capRef = useRef<THREE.Mesh>(null);
  const vernRef = useRef<THREE.Group>(null);
  const shown = useRef(cmHg);
  const scaleTex = useCanvasTexture(128, 2048, drawHgScale, []);
  const tubeGeo = useDisposable(() => {
    const prof: [number, number][] = [[0.078, 0]];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * (Math.PI / 2);
      prof.push([0.078 * Math.cos(a), TUBE_LEN + 0.078 * Math.sin(a)]);
    }
    return thickLathe(prof.map(([r, y]) => [Math.max(0.0005, r), y]) as [number, number][], 0.022, 28, null, false);
  }, []);
  const dishGeo = useDisposable(
    () =>
      thickLathe(
        [
          [0, 0],
          [0.28, 0],
          [0.33, 0.03],
          [0.34, 0.24],
        ],
        0.025,
        48,
      ),
    [],
  );
  const colGeo = useDisposable(() => new THREE.CylinderGeometry(0.052, 0.052, 1, 20).translate(0, 0.5, 0), []);
  const hgMat = useDisposable(
    () => new THREE.MeshPhysicalMaterial({ color: '#dde2e8', metalness: 1, roughness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.03, envMapIntensity: 1.4 }),
    [],
  );

  useFrame((_, delta) => {
    shown.current += (cmHg - shown.current) * smooth(Math.min(delta, 0.05), 3);
    const top = shown.current * CM;
    if (colRef.current) colRef.current.scale.y = top + 0.14;
    capRef.current?.position.setY(POOL_Y + top);
    vernRef.current?.position.setY(POOL_Y + top);
  });

  const boardH = 4.95;
  return (
    <group>
      <RoundedBox args={[1.05, 0.1, 0.8]} radius={0.03} smoothness={3} position={[MB_X, T + 0.05, MB_Z + 0.25]} castShadow receiveShadow>
        <WoodMaterial color="#6b4a2f" />
      </RoundedBox>
      <RoundedBox args={[0.95, boardH, 0.1]} radius={0.03} smoothness={3} position={[MB_X, T + 0.1 + boardH / 2, MB_Z]} castShadow receiveShadow>
        <WoodMaterial repeat={[1, 3]} color="#9a6d45" rotate />
      </RoundedBox>
      {/* Milk-glass backing strip so the mercury reads against it */}
      <mesh position={[TUBE_X, POOL_Y + (90 * CM) / 2, MB_Z + 0.052]}>
        <planeGeometry args={[0.24, 92 * CM]} />
        <meshPhysicalMaterial color="#f4f1ea" roughness={0.3} clearcoat={0.8} clearcoatRoughness={0.1} />
      </mesh>
      {/* Ivory scale plate */}
      <mesh position={[MB_X + 0.25, POOL_Y + (90 * CM) / 2 - 0.5 * CM, MB_Z + 0.052]}>
        <planeGeometry args={[0.3, 92 * CM]} />
        <meshPhysicalMaterial map={scaleTex} roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.2} />
      </mesh>
      {/* Brass tube clips */}
      {[POOL_Y + 1.2, POOL_Y + 3.4].map((y) => (
        <group key={y} position={[TUBE_X, y, 0]}>
          <mesh position={[0, 0, TUBE_Z]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.09, 0.014, 8, 24]} />
            <BrassMaterial />
          </mesh>
          <mesh position={[0, 0, (MB_Z + 0.05 + TUBE_Z - 0.08) / 2]} castShadow>
            <boxGeometry args={[0.05, 0.04, TUBE_Z - 0.08 - MB_Z - 0.05]} />
            <BrassMaterial />
          </mesh>
        </group>
      ))}
      {/* Shelf + cistern dish with mercury */}
      <RoundedBox args={[0.85, 0.08, 0.62]} radius={0.02} smoothness={2} position={[TUBE_X, T + 0.14, TUBE_Z]} castShadow receiveShadow>
        <WoodMaterial color="#6b4a2f" />
      </RoundedBox>
      <mesh position={[TUBE_X, POOL_Y - 0.06, TUBE_Z]} material={hgMat}>
        <cylinderGeometry args={[0.31, 0.29, 0.12, 48]} />
      </mesh>
      <mesh geometry={dishGeo} position={[TUBE_X, T + 0.18, TUBE_Z]} renderOrder={GLASS_RENDER_ORDER}>
        <Glass opacity={0.1} edge={0.55} />
      </mesh>
      {/* Mercury column + convex meniscus */}
      <mesh ref={colRef} geometry={colGeo} position={[TUBE_X, POOL_Y - 0.14, TUBE_Z]} material={hgMat} scale={[1, cmHg * CM + 0.14, 1]} />
      <mesh ref={capRef} position={[TUBE_X, POOL_Y + cmHg * CM, TUBE_Z]} material={hgMat} scale={[1, 0.55, 1]}>
        <sphereGeometry args={[0.052, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      {/* (Geometry is positioned so the open end dips 0.14 below the pool surface) */}
      <mesh geometry={tubeGeo} position={[TUBE_X, POOL_Y - 0.14, TUBE_Z]} renderOrder={GLASS_RENDER_ORDER}>
        <Glass opacity={0.08} edge={0.55} />
      </mesh>
      {/* Vernier index */}
      <group ref={vernRef} position={[0, POOL_Y + cmHg * CM, 0]}>
        <mesh position={[MB_X + 0.12, 0, MB_Z + 0.08]} castShadow>
          <boxGeometry args={[0.14, 0.05, 0.04]} />
          <BrassMaterial />
        </mesh>
        <mesh position={[MB_X + 0.03, 0, MB_Z + 0.08]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.025, 0.05, 4]} />
          <BrassMaterial />
        </mesh>
      </group>
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Aneroid barometer on a walnut plaque
 * ------------------------------------------------------------------------- */

const ANEROID_SPEC: DialSpec = {
  min: 50,
  max: 110,
  major: 10,
  minor: 2,
  unit: 'kPa',
  title: 'BAROMETER ANEROID',
  subtitle: 'cmHg',
  face: 'cream',
  inner: { factor: 76 / 101.325, major: 5, minor: 1, unit: 'cmHg' },
};
const AN_POS: V3 = [2.45, T + 1.3, -0.2];

const AneroidBarometer: React.FC<{ kPa: number }> = ({ kPa }) => (
  <group>
    <group position={AN_POS} rotation={[0, 0.22, 0]}>
      <mesh position={[0, 0, -0.17]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.98, 0.98, 0.1, 64]} />
        <WoodMaterial color="#5a3a22" />
      </mesh>
      <DialGauge radius={0.74} spec={ANEROID_SPEC} value={kPa} bezel="brass" />
      {/* Easel leg */}
      <mesh position={[0, -0.55, -0.55]} rotation={[0.42, 0, 0]} castShadow>
        <boxGeometry args={[0.1, 1.15, 0.05]} />
        <WoodMaterial color="#5a3a22" />
      </mesh>
    </group>
    <RoundedBox args={[1.3, 0.08, 0.7]} radius={0.025} smoothness={2} position={[AN_POS[0], T + 0.04, AN_POS[2] - 0.15]} castShadow receiveShadow>
      <WoodMaterial color="#5a3a22" />
    </RoundedBox>
    <mesh position={[AN_POS[0], T + 0.21, AN_POS[2] - 0.05]} castShadow>
      <boxGeometry args={[0.3, 0.26, 0.12]} />
      <WoodMaterial color="#5a3a22" />
    </mesh>
  </group>
);

/* ---------------------------------------------------------------------------
 * View
 * ------------------------------------------------------------------------- */

export const AltitudeView: React.FC = () => {
  const altitudeM = useBaro((s) => s.altitudeM);
  const atm = atmosphereAt(altitudeM);
  const kPa = atm.pressurePa / 1000;
  return (
    <group>
      <MountainDiorama altitudeM={altitudeM} label={`${fmt(altitudeM)} m dpl`} />
      <MercuryBarometer cmHg={atm.pressureCmHg} />
      <AneroidBarometer kPa={kPa} />

      <LabLabel position={[DX, T + 0.6, D / 2 + 0.6]} text="Diorama Gunung: makin tinggi, udara makin renggang" fontSize={0.19} />
      <LabLabel position={[TUBE_X, POOL_Y + TUBE_LEN + 0.3, TUBE_Z]} text="Barometer Raksa" fontSize={0.2} />
      <LabLabel position={[TUBE_X - 0.75, POOL_Y + atm.pressureCmHg * CM, TUBE_Z + 0.1]} text={`h = ${fmt(atm.pressureCmHg, 1)} cmHg`} color="#475569" fontSize={0.19} />
      <LabLabel position={[TUBE_X - 0.62, POOL_Y + TUBE_LEN - 0.2, TUBE_Z + 0.1]} text="ruang hampa" color="#64748b" fontSize={0.14} />

      <LabLabel position={[AN_POS[0], T + 4.0, 0]} text={`Ketinggian: ${fmt(altitudeM)} m`} fontSize={0.22} />
      <LabLabel position={[AN_POS[0], T + 3.62, 0]} text={`P udara = ${fmt(kPa, 1)} kPa = ${fmt(atm.pressureCmHg, 1)} cmHg`} color="#b91c1c" fontSize={0.2} />
      <LabLabel position={[AN_POS[0], T + 3.26, 0]} text={`Titik didih air: ${fmt(atm.boilingPointC, 1)} deg C`} color="#0369a1" fontSize={0.19} />
      <LabLabel position={[AN_POS[0], T + 2.92, 0]} text={`Suhu udara: ${fmtSigned(atm.temperatureC, 1)} deg C`} color="#334155" fontSize={0.17} />
      <LabLabel position={[AN_POS[0], T + 2.62, 0]} text={`Massa jenis udara: ${fmt(atm.densityKgM3, 2)} kg/m3`} color="#334155" fontSize={0.17} />
    </group>
  );
};
