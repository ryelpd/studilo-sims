import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { Glass, GLASS_RENDER_ORDER, Hose, LIQUID_RENDER_ORDER } from '../labGlassware';
import { getGranularMaps } from '../pbr/textures';

/* ============================================================================
 * River ecosystem aquarium: riverbed, rocks, driftwood, plants and fish under an
 * effluent pipe. Waste volume spreads an oil slick, detergent foam and emulsion;
 * the oil skimmer (mitigation) rings the slick with a boom and clears the water.
 * ========================================================================== */

const T = TABLE_TOP_Y;
const W = 5.4;
const D = 2.3;
const H = 2.0;
const BASE = 0.16; // walnut plinth
const Y0 = T + BASE + 0.04; // inner tank floor
const WY = Y0 + H - 0.16; // water surface
const IW = W - 0.08;
const ID = D - 0.08;

type V3 = [number, number, number];

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Riverbed height: deeper at the front glass, rising toward the back. */
function bedY(x: number, z: number) {
  const back = 0.5 - z / ID; // 0 front … 1 back
  return (
    Y0 +
    0.12 +
    back * back * 0.38 +
    0.035 * Math.sin(x * 2.1 + z * 1.3) +
    0.022 * Math.sin(x * 4.7 - z * 3.1) +
    0.05 * Math.exp(-((x - 1.4) ** 2) * 1.5)
  );
}

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ----------------------------- textures ----------------------------- */

let rippleNormal: THREE.CanvasTexture | null = null;
function getRippleNormal() {
  if (rippleNormal) return rippleNormal;
  const N = 256;
  const hgt = new Float32Array(N * N);
  const r = rng(7);
  const waves = Array.from({ length: 9 }, () => ({
    kx: Math.round((r() - 0.5) * 10),
    ky: Math.round((r() - 0.5) * 10),
    p: r() * Math.PI * 2,
    a: 0.4 + r() * 0.6,
  }));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let v = 0;
      for (const w of waves) v += w.a * Math.sin(((w.kx * x + w.ky * y) / N) * Math.PI * 2 + w.p);
      hgt[y * N + x] = v;
    }
  rippleNormal = canvasTex(
    N,
    N,
    (ctx) => {
      const img = ctx.createImageData(N, N);
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const dx = hgt[y * N + ((x + 1) % N)] - hgt[y * N + ((x - 1 + N) % N)];
          const dy = hgt[((y + 1) % N) * N + x] - hgt[((y - 1 + N) % N) * N + x];
          const nx = -dx * 0.6;
          const ny = -dy * 0.6;
          const l = Math.hypot(nx, ny, 1);
          const i = (y * N + x) * 4;
          img.data[i] = ((nx / l) * 0.5 + 0.5) * 255;
          img.data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255;
          img.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
          img.data[i + 3] = 255;
        }
      ctx.putImageData(img, 0, 0);
    },
    false,
  );
  rippleNormal.wrapS = rippleNormal.wrapT = THREE.RepeatWrapping;
  rippleNormal.repeat.set(3, 1.3);
  return rippleNormal;
}

function makeBackdrop() {
  const r = rng(11);
  return canvasTex(1024, 384, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 384);
    g.addColorStop(0, '#3f8c96');
    g.addColorStop(0.55, '#1d5560');
    g.addColorStop(1, '#0d2a2f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 384);
    // distant rock silhouettes
    ctx.fillStyle = 'rgba(8,32,36,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, 384);
    for (let x = 0; x <= 1024; x += 16) ctx.lineTo(x, 270 - Math.sin(x * 0.011) * 40 - Math.sin(x * 0.037) * 18 - r() * 6);
    ctx.lineTo(1024, 384);
    ctx.fill();
    // distant plant fronds
    for (let i = 0; i < 70; i++) {
      const x = r() * 1024;
      const h = 90 + r() * 170;
      ctx.strokeStyle = `rgba(${20 + r() * 20},${70 + r() * 40},${50 + r() * 20},${0.25 + r() * 0.3})`;
      ctx.lineWidth = 3 + r() * 4;
      ctx.beginPath();
      ctx.moveTo(x, 384);
      ctx.quadraticCurveTo(x + (r() - 0.5) * 60, 384 - h * 0.6, x + (r() - 0.5) * 90, 384 - h);
      ctx.stroke();
    }
    // light falloff from the surface
    const l = ctx.createLinearGradient(0, 0, 0, 120);
    l.addColorStop(0, 'rgba(210,245,240,0.35)');
    l.addColorStop(1, 'rgba(210,245,240,0)');
    ctx.fillStyle = l;
    ctx.fillRect(0, 0, 1024, 120);
  });
}

/** Cut face of the riverbed seen through the glass: sand, gravel, silt. */
function makeStrata() {
  const r = rng(23);
  const t = canvasTex(1024, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#b49a6e');
    g.addColorStop(0.35, '#8f7650');
    g.addColorStop(0.7, '#5e4a34');
    g.addColorStop(1, '#3a2d21');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 2600; i++) {
      const y = r() * 128;
      const s = 1 + r() * (y > 40 ? 5 : 2.2);
      const v = 70 + r() * 110;
      ctx.fillStyle = `rgba(${v + 25},${v + 10},${v - 15},${0.5 + r() * 0.5})`;
      ctx.beginPath();
      ctx.ellipse(r() * 1024, y, s, s * (0.6 + r() * 0.4), r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function makeSlickAlpha(seed: number) {
  const r = rng(seed);
  return canvasTex(
    512,
    512,
    (ctx) => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 46; i++) {
        const a = r() * Math.PI * 2;
        const d = Math.pow(r(), 0.7) * 170;
        const x = 256 + Math.cos(a) * d;
        const y = 256 + Math.sin(a) * d * 0.8;
        const rad = 40 + r() * 70;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, 'rgba(255,255,255,0.85)');
        g.addColorStop(0.6, 'rgba(255,255,255,0.45)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    },
    false,
  );
}

/** Thin-film oil colours: dark crude with swirling rainbow interference bands. */
function makeSlickColor() {
  const r = rng(13);
  return canvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#6a4a1c';
    ctx.fillRect(0, 0, 512, 512);
    const img = ctx.getImageData(0, 0, 512, 512);
    const k1 = r() * 6;
    const k2 = r() * 6;
    for (let y = 0; y < 512; y++)
      for (let x = 0; x < 512; x++) {
        const u = x / 512 - 0.5;
        const v = y / 512 - 0.5;
        const d = Math.hypot(u, v * 1.2);
        const swirl = d * 26 + Math.sin(u * 9 + k1) * 1.6 + Math.sin(v * 11 + k2) * 1.3 + Math.sin((u + v) * 23) * 0.4;
        const band = 0.5 + 0.5 * Math.sin(swirl);
        const hue = (swirl * 0.16) % 1;
        const c = new THREE.Color().setHSL(hue, 0.85, 0.5);
        const w = Math.pow(band, 2) * (0.45 + 0.5 * Math.min(1, d * 2.4)); // thick dark centre, thin bright rim
        const i = (y * 512 + x) * 4;
        img.data[i] = img.data[i] * (1 - w) + c.r * 255 * w;
        img.data[i + 1] = img.data[i + 1] * (1 - w) + c.g * 255 * w;
        img.data[i + 2] = img.data[i + 2] * (1 - w) + c.b * 255 * w;
      }
    ctx.putImageData(img, 0, 0);
  });
}

function makeRayTex() {
  return canvasTex(64, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    const s = ctx.createLinearGradient(0, 0, 64, 0);
    s.addColorStop(0, 'rgba(0,0,0,1)');
    s.addColorStop(0.5, 'rgba(0,0,0,0)');
    s.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, 64, 256);
  });
}

/* ----------------------------- riverbed ----------------------------- */

const Riverbed: React.FC<{ sludge: number }> = ({ sludge }) => {
  const sand = useMemo(() => getGranularMaps('#b8a27c', 0.34, [6, 3]), []);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(IW, ID, 140, 60);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, bedY(p.getX(i), p.getZ(i)));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
    g.computeVertexNormals();
    return g;
  }, []);
  const strata = useMemo(() => makeStrata(), []);
  const sides = useMemo(() => {
    const make = (len: number, along: 'x' | 'z', fixed: number) => {
      const n = 120;
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= n; i++) {
        const s = -len / 2 + (len * i) / n;
        const x = along === 'x' ? s : fixed;
        const z = along === 'x' ? fixed : s;
        const top = bedY(x, z);
        pos.push(x, top, z, x, Y0, z);
        uv.push((i / n) * (len / 2.4), 1, (i / n) * (len / 2.4), 1 - (top - Y0) / 0.75);
        if (i < n) {
          const a = i * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    return [make(IW, 'x', ID / 2 - 0.001), make(ID, 'z', -IW / 2 + 0.001), make(ID, 'z', IW / 2 - 0.001)];
  }, []);
  useEffect(() => () => [geo, ...sides].forEach((g) => g.dispose()), [geo, sides]);

  // Vertex tint: clean sand with algae patches → black oily sludge
  useEffect(() => {
    const p = geo.attributes.position;
    const c = geo.attributes.color as THREE.BufferAttribute;
    const clean = new THREE.Color();
    const dirty = new THREE.Color('#3b352a');
    const tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const n = 0.5 + 0.5 * Math.sin(x * 3.3 + z * 5.1) * Math.sin(x * 1.7 - z * 2.3);
      clean.setRGB(1, 1, 1).lerp(new THREE.Color('#9fb07a'), n * 0.35);
      const nearPipe = Math.max(0, 1 - Math.hypot(x + 1.9, z) / 2.8);
      tmp.copy(clean).lerp(dirty, Math.min(1, sludge * (0.45 + nearPipe * 0.8)));
      c.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    c.needsUpdate = true;
  }, [geo, sludge]);

  return (
    <group>
      <mesh geometry={geo} receiveShadow castShadow>
        <meshStandardMaterial vertexColors map={sand.map} normalMap={sand.normalMap} roughnessMap={sand.roughnessMap} roughness={1} />
      </mesh>
      {sides.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial map={strata} roughness={0.95} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
};

const Pebbles: React.FC<{ count?: number }> = ({ count = 260 }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 2));
    const p = g.attributes.position;
    const r = rng(3);
    for (let i = 0; i < p.count; i++) {
      const k = 0.85 + r() * 0.3;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.62, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const r = rng(5);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    const tones = ['#8c8478', '#a89a86', '#6d6a62', '#b8ab95', '#5b5248', '#9a8a70'];
    for (let i = 0; i < count; i++) {
      const x = (r() - 0.5) * (IW - 0.2);
      const z = (r() - 0.5) * (ID - 0.2);
      const s = 0.025 + Math.pow(r(), 2.2) * 0.075;
      o.position.set(x, bedY(x, z) + s * 0.25, z);
      o.rotation.set(r() * 0.4, r() * 6.28, r() * 0.4);
      o.scale.set(s * (0.8 + r() * 0.5), s, s * (0.8 + r() * 0.4));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(tones[Math.floor(r() * tones.length)]).multiplyScalar(0.85 + r() * 0.3));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [count, geo]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, count]} castShadow receiveShadow>
      <meshPhysicalMaterial roughness={0.55} clearcoat={0.5} clearcoatRoughness={0.4} />
    </instancedMesh>
  );
};

const ROCKS: { p: [number, number]; s: V3; seed: number }[] = [
  { p: [-0.9, -0.55], s: [0.42, 0.34, 0.36], seed: 1 },
  { p: [-0.45, -0.75], s: [0.26, 0.22, 0.24], seed: 2 },
  { p: [1.25, -0.5], s: [0.5, 0.42, 0.4], seed: 3 },
  { p: [1.75, -0.2], s: [0.24, 0.18, 0.22], seed: 4 },
  { p: [2.2, 0.55], s: [0.2, 0.14, 0.18], seed: 5 },
  { p: [-2.25, 0.4], s: [0.22, 0.16, 0.2], seed: 6 },
];

const Rock: React.FC<{ x: number; z: number; s: V3; seed: number; algae: THREE.Color }> = ({ x, z, s, seed, algae }) => {
  const maps = useMemo(() => getGranularMaps('#7a776f', 0.5, [2, 2]), []);
  const geo = useMemo(() => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 4));
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    const ph = seed * 1.37;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n =
        1 +
        0.18 * Math.sin(v.x * 3.1 + ph) * Math.sin(v.y * 2.7 - ph) +
        0.08 * Math.sin(v.z * 7.3 + v.x * 5.1 + ph) +
        0.05 * Math.sin(v.y * 11 + ph * 2);
      v.multiplyScalar(n);
      if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.2; // flat-ish base
      p.setXYZ(i, v.x, v.y, v.z);
      const moss = THREE.MathUtils.smoothstep(v.y, 0.15, 0.75);
      col[i * 3] = 1 - moss;
      col[i * 3 + 1] = moss;
      col[i * 3 + 2] = 0;
    }
    g.setAttribute('mossW', new THREE.BufferAttribute(col, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
    g.computeVertexNormals();
    return g;
  }, [seed]);
  useEffect(() => {
    const w = geo.attributes.mossW as THREE.BufferAttribute;
    const c = geo.attributes.color as THREE.BufferAttribute;
    const stone = new THREE.Color('#ffffff');
    const tmp = new THREE.Color();
    for (let i = 0; i < c.count; i++) {
      tmp.copy(stone).lerp(algae, w.getY(i) * 0.85);
      c.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    c.needsUpdate = true;
  }, [geo, algae]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} position={[x, bedY(x, z) + s[1] * 0.3, z]} scale={s} rotation={[0, seed, 0]} castShadow receiveShadow>
      <meshStandardMaterial vertexColors map={maps.map} normalMap={maps.normalMap} roughnessMap={maps.roughnessMap} roughness={0.95} />
    </mesh>
  );
};

const Driftwood: React.FC = () => {
  const geos = useMemo(() => {
    const main = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.95, bedY(-1.95, -0.2) + 0.05, -0.2),
      new THREE.Vector3(-1.4, bedY(-1.4, -0.35) + 0.12, -0.35),
      new THREE.Vector3(-0.8, bedY(-0.8, -0.25) + 0.3, -0.25),
      new THREE.Vector3(-0.35, bedY(-0.35, -0.05) + 0.62, -0.05),
    ]);
    const branch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.2, bedY(-1.2, -0.32) + 0.16, -0.32),
      new THREE.Vector3(-1.05, bedY(-1.0, -0.6) + 0.42, -0.6),
      new THREE.Vector3(-1.15, bedY(-1.1, -0.75) + 0.78, -0.75),
    ]);
    const tube = (c: THREE.Curve<THREE.Vector3>, r: number) => {
      const g = new THREE.TubeGeometry(c, 48, r, 10, false);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = 1 + 0.012 * Math.sin(i * 1.7);
        p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i));
      }
      g.computeVertexNormals();
      return g;
    };
    return [tube(main, 0.075), tube(branch, 0.04)];
  }, []);
  const bark = useMemo(() => getGranularMaps('#5a4330', 0.6, [8, 1]), []);
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  return (
    <group>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} castShadow receiveShadow>
          <meshStandardMaterial map={bark.map} normalMap={bark.normalMap} roughness={0.9} color="#a88a6a" />
        </mesh>
      ))}
    </group>
  );
};

/* ----------------------------- plants ----------------------------- */

function bladeGeometry(len: number, bend: number, seed: number) {
  const g = new THREE.PlaneGeometry(0.05, len, 1, 12);
  g.translate(0, len / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const t = y / len;
    const x = p.getX(i) * (1 - 0.7 * t);
    p.setXYZ(i, x + bend * t * t * 0.35, y, Math.sin(t * 3 + seed) * 0.035 * t);
  }
  g.computeVertexNormals();
  return g;
}

const CLUMPS: { x: number; z: number; n: number; tall: number }[] = [
  { x: -2.3, z: -0.75, n: 9, tall: 1.35 },
  { x: -1.6, z: -0.85, n: 7, tall: 1.1 },
  { x: 0.4, z: -0.8, n: 10, tall: 1.4 },
  { x: 0.95, z: -0.85, n: 6, tall: 0.95 },
  { x: 2.25, z: -0.7, n: 9, tall: 1.3 },
  { x: 2.45, z: 0.15, n: 5, tall: 0.7 },
  { x: -0.2, z: 0.45, n: 4, tall: 0.45 },
];

const SeagrassField: React.FC<{ health: number }> = ({ health }) => {
  const blades = useMemo(() => {
    const r = rng(41);
    const out: { geo: THREE.BufferGeometry; pos: V3; yaw: number; phase: number }[] = [];
    for (const c of CLUMPS)
      for (let i = 0; i < c.n; i++) {
        const len = c.tall * (0.55 + r() * 0.5);
        const x = c.x + (r() - 0.5) * 0.28;
        const z = c.z + (r() - 0.5) * 0.22;
        out.push({ geo: bladeGeometry(len, (r() - 0.5) * 1.2, r() * 6), pos: [x, bedY(x, z) - 0.02, z], yaw: r() * Math.PI * 2, phase: r() * 6 });
      }
    return out;
  }, []);
  useEffect(() => () => blades.forEach((b) => b.geo.dispose()), [blades]);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const mat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.5, sheen: 0.4, sheenRoughness: 0.5, clearcoat: 0.3 }),
    [],
  );
  useEffect(() => {
    mat.color.set('#3f8a3a').lerp(new THREE.Color('#7d7343'), 1 - health);
    mat.sheenColor.set('#b8e08a').lerp(new THREE.Color('#6b6440'), 1 - health);
  }, [mat, health]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    refs.current.forEach((m, i) => {
      if (!m) return;
      const b = blades[i];
      m.rotation.set(Math.sin(t * 0.8 + b.phase) * 0.09, b.yaw, Math.sin(t * 0.65 + b.phase * 1.3) * 0.07 + (1 - health) * 0.35);
    });
  });
  const droop = 0.55 + 0.45 * health;
  return (
    <group>
      {blades.map((b, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          geometry={b.geo}
          material={mat}
          position={b.pos}
          scale={[1, droop, 1]}
          castShadow
        />
      ))}
    </group>
  );
};

/** Broad-leaf plant (Anubias-like) on a rock or the bed. */
const BroadLeafPlant: React.FC<{ x: number; z: number; health: number; seed: number }> = ({ x, z, health, seed }) => {
  const leaf = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.09, 0.05, 0.1, 0.2, 0, 0.3);
    s.bezierCurveTo(-0.1, 0.2, -0.09, 0.05, 0, 0);
    const g = new THREE.ShapeGeometry(s, 10);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * 0.6 + p.getY(i) * p.getY(i) * 0.4);
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => leaf.dispose(), [leaf]);
  const r = useMemo(() => rng(seed), [seed]);
  const leaves = useMemo(
    () => Array.from({ length: 8 }, (_, i) => ({ yaw: (i / 8) * Math.PI * 2 + r() * 0.4, tilt: 0.5 + r() * 0.5, len: 0.12 + r() * 0.12 })),
    [r],
  );
  const color = new THREE.Color('#2f6b2a').lerp(new THREE.Color('#6f6a3a'), 1 - health);
  return (
    <group position={[x, bedY(x, z), z]}>
      {leaves.map((l, i) => (
        <group key={i} rotation={[0, l.yaw, 0]}>
          <mesh position={[0, 0, 0]} rotation={[0, 0, -l.tilt * 0.5]}>
            <cylinderGeometry args={[0.008, 0.01, l.len * 2, 5]} />
            <meshStandardMaterial color="#56703a" roughness={0.7} />
          </mesh>
          <mesh geometry={leaf} position={[l.len * 0.5, l.len, 0]} rotation={[0, Math.PI / 2, -l.tilt - 0.4 * (1 - health)]} castShadow>
            <meshPhysicalMaterial color={color} roughness={0.35} clearcoat={0.8} clearcoatRoughness={0.3} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** Cattails rising above the water at the back corners. */
const Reeds: React.FC<{ health: number }> = ({ health }) => {
  const r = useMemo(() => rng(77), []);
  const stems = useMemo(
    () =>
      [...Array.from({ length: 7 }, () => [-2.45 + r() * 0.5, -0.95 + r() * 0.2] as [number, number]), ...Array.from({ length: 6 }, () => [1.95 + r() * 0.55, -0.98 + r() * 0.18] as [number, number])].map(
        ([x, z]) => ({ x, z, h: 2.1 + r() * 0.6, lean: (r() - 0.5) * 0.12, head: r() < 0.55 }),
      ),
    [r],
  );
  const green = new THREE.Color('#5d8a3a').lerp(new THREE.Color('#8a7d4a'), 1 - health);
  return (
    <group>
      {stems.map((s, i) => {
        const y0 = bedY(s.x, s.z);
        return (
          <group key={i} position={[s.x, y0, s.z]} rotation={[0, 0, s.lean]}>
            <mesh position={[0, s.h / 2, 0]} castShadow>
              <cylinderGeometry args={[0.008, 0.016, s.h, 6]} />
              <meshStandardMaterial color={green} roughness={0.6} />
            </mesh>
            {/* strap leaf */}
            <mesh position={[0.03, s.h * 0.42, 0]} rotation={[0, i, 0.08]} castShadow>
              <boxGeometry args={[0.035, s.h * 0.8, 0.004]} />
              <meshStandardMaterial color={green} roughness={0.6} />
            </mesh>
            {s.head && (
              <mesh position={[0, s.h - 0.22, 0]} castShadow>
                <capsuleGeometry args={[0.035, 0.22, 6, 10]} />
                <meshStandardMaterial color="#5b3a22" roughness={0.95} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
};

/* ----------------------------- fish ----------------------------- */

function useFishGeometry() {
  return useMemo(() => {
    const pts = [
      [0, -0.15],
      [0.022, -0.13],
      [0.048, -0.07],
      [0.062, 0],
      [0.058, 0.05],
      [0.04, 0.1],
      [0.016, 0.135],
      [0, 0.15],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const body = new THREE.LatheGeometry(pts, 24);
    body.rotateZ(-Math.PI / 2);
    body.scale(1, 1, 0.5);
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.quadraticCurveTo(-0.08, 0.05, -0.12, 0.085);
    tailShape.quadraticCurveTo(-0.09, 0, -0.12, -0.085);
    tailShape.quadraticCurveTo(-0.08, -0.05, 0, 0);
    const tail = new THREE.ShapeGeometry(tailShape, 8);
    const finShape = new THREE.Shape();
    finShape.moveTo(-0.06, 0);
    finShape.quadraticCurveTo(-0.02, 0.07, 0.04, 0.0);
    const dorsal = new THREE.ShapeGeometry(finShape, 6);
    return { body, tail, dorsal };
  }, []);
}

const FISH_SKINS = [
  { body: '#f08a24', fin: '#f5b06a', iri: 0.4 },
  { body: '#d9dee3', fin: '#e8ecef', iri: 1 },
  { body: '#e5533d', fin: '#f2a090', iri: 0.3 },
  { body: '#c7c2a8', fin: '#ddd8c0', iri: 0.8 },
  { body: '#f2c14a', fin: '#f7dc8a', iri: 0.5 },
  { body: '#9fb3bf', fin: '#c8d4db', iri: 1 },
  { body: '#f08a24', fin: '#ffffff', iri: 0.4 },
];

const Fish: React.FC<{ skin: (typeof FISH_SKINS)[number]; geo: ReturnType<typeof useFishGeometry>; tailRef: (el: THREE.Group | null) => void }> = ({ skin, geo, tailRef }) => (
  <>
    <mesh geometry={geo.body} castShadow>
      <meshPhysicalMaterial color={skin.body} roughness={0.28} metalness={0.15} clearcoat={1} clearcoatRoughness={0.15} iridescence={skin.iri} iridescenceIOR={1.4} />
    </mesh>
    <group ref={tailRef} position={[-0.14, 0, 0]}>
      <mesh geometry={geo.tail}>
        <meshPhysicalMaterial color={skin.fin} transparent opacity={0.8} roughness={0.4} side={THREE.DoubleSide} />
      </mesh>
    </group>
    <mesh geometry={geo.dorsal} position={[0, 0.05, 0]}>
      <meshPhysicalMaterial color={skin.fin} transparent opacity={0.8} roughness={0.4} side={THREE.DoubleSide} />
    </mesh>
    {[1, -1].map((s) => (
      <mesh key={s} position={[0.1, 0.012, s * 0.026]}>
        <sphereGeometry args={[0.011, 10, 8]} />
        <meshPhysicalMaterial color="#0b0b0b" roughness={0.05} clearcoat={1} />
      </mesh>
    ))}
  </>
);

const School: React.FC<{ health: number; count: number; dead: number }> = ({ health, count, dead }) => {
  const geo = useFishGeometry();
  const fishRefs = useRef<(THREE.Group | null)[]>([]);
  const tailRefs = useRef<(THREE.Group | null)[]>([]);
  const deadRefs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const sluggish = 0.45 + health * 0.55;
    fishRefs.current.forEach((f, i) => {
      if (!f) return;
      const w = (0.28 + (i % 4) * 0.05) * sluggish * (i % 2 ? 1 : -1);
      const a = t * w + i * 1.9;
      const rx = 1.9 - (i % 3) * 0.35;
      const rz = 0.55 - (i % 2) * 0.15;
      const cx = (i % 3) * 0.25 - 0.2;
      // Low oxygen: fish crowd up toward the surface to gasp
      const yBase = THREE.MathUtils.lerp(WY - 0.18, Y0 + 0.75 + (i % 4) * 0.22, health);
      f.position.set(cx + Math.sin(a) * rx, yBase + Math.sin(t * 1.3 + i) * 0.05, Math.cos(a) * rz + 0.05);
      const dx = Math.cos(a) * rx * w;
      const dz = -Math.sin(a) * rz * w;
      f.rotation.set(0, Math.atan2(-dz, dx), Math.sin(t * 2 + i) * 0.06);
      const tail = tailRefs.current[i];
      if (tail) tail.rotation.y = Math.sin(t * (6 + i) * sluggish) * 0.45;
    });
    deadRefs.current.forEach((f, i) => {
      if (!f) return;
      f.position.set(-0.4 + i * 0.75, WY + 0.01 + Math.sin(t * 1.1 + i) * 0.012, 0.35 - i * 0.3);
      f.rotation.set(Math.PI * 0.92, i * 1.3 + Math.sin(t * 0.3 + i) * 0.1, 0.1);
    });
  });
  useEffect(() => () => [geo.body, geo.tail, geo.dorsal].forEach((g) => g.dispose()), [geo]);
  return (
    <group>
      {Array.from({ length: count }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            fishRefs.current[i] = el;
          }}
          scale={0.95 + (i % 3) * 0.12}
        >
          <Fish
            skin={FISH_SKINS[i % FISH_SKINS.length]}
            geo={geo}
            tailRef={(el) => {
              tailRefs.current[i] = el;
            }}
          />
        </group>
      ))}
      {Array.from({ length: dead }).map((_, i) => (
        <group
          key={`d${i}`}
          ref={(el) => {
            deadRefs.current[i] = el;
          }}
        >
          <Fish skin={{ body: '#cfc9b4', fin: '#d8d3c2', iri: 0 }} geo={geo} tailRef={() => undefined} />
        </group>
      ))}
    </group>
  );
};

/* ----------------------------- particles ----------------------------- */

/** Instances start as identity matrices (unit spheres at the origin) — hide them until the first frame. */
function useHiddenInstances(ref: React.RefObject<THREE.InstancedMesh | null>, n: number) {
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) m.setMatrixAt(i, zero);
    m.instanceMatrix.needsUpdate = true;
  }, [ref, n]);
}

/** Oxygen bubbles from photosynthesis (health) — rise from the plant clumps. */
const OxygenBubbles: React.FC<{ count: number }> = ({ count }) => {
  const MAX = 60;
  const ref = useRef<THREE.InstancedMesh>(null);
  useHiddenInstances(ref, MAX);
  const seeds = useMemo(() => {
    const r = rng(91);
    return Array.from({ length: MAX }, (_, i) => {
      const c = CLUMPS[i % CLUMPS.length];
      return { x: c.x + (r() - 0.5) * 0.3, z: c.z + (r() - 0.5) * 0.2, speed: 0.25 + r() * 0.25, off: r(), s: 0.012 + r() * 0.014 };
    });
  }, []);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < MAX; i++) {
      const b = seeds[i];
      const yb = bedY(b.x, b.z) + 0.6;
      const span = WY - yb;
      const p = (t * b.speed + b.off) % 1;
      o.position.set(b.x + Math.sin(t * 3 + i) * 0.02, yb + p * span, b.z);
      o.scale.setScalar(i < count ? b.s * (0.7 + p * 0.6) : 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, MAX]} frustumCulled={false} renderOrder={LIQUID_RENDER_ORDER + 1}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshPhysicalMaterial color="#eafcff" transparent opacity={0.55} roughness={0} clearcoat={1} ior={1.1} depthWrite={false} />
    </instancedMesh>
  );
};

/** Oil emulsion droplets suspended in the water column. */
const Emulsion: React.FC<{ count: number }> = ({ count }) => {
  const MAX = 140;
  const ref = useRef<THREE.InstancedMesh>(null);
  useHiddenInstances(ref, MAX);
  const seeds = useMemo(() => {
    const r = rng(17);
    return Array.from({ length: MAX }, () => ({
      x: -IW / 2 + 0.2 + Math.pow(r(), 1.4) * (IW - 0.4),
      z: (r() - 0.5) * (ID - 0.3),
      y: r(),
      s: 0.008 + r() * 0.02,
      ph: r() * 6,
    }));
  }, []);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < MAX; i++) {
      const d = seeds[i];
      const yb = bedY(d.x, d.z) + 0.1;
      o.position.set(d.x + Math.sin(t * 0.3 + d.ph) * 0.08, yb + (WY - 0.05 - yb) * (0.35 + d.y * 0.65) + Math.sin(t * 0.5 + d.ph) * 0.04, d.z);
      o.scale.setScalar(i < count ? d.s : 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, MAX]} frustumCulled={false} renderOrder={LIQUID_RENDER_ORDER + 1}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshPhysicalMaterial color="#6b5420" transparent opacity={0.75} roughness={0.1} clearcoat={1} depthWrite={false} />
    </instancedMesh>
  );
};

/** Detergent foam clusters floating on the surface near the outfall. */
const Foam: React.FC<{ count: number }> = ({ count }) => {
  const MAX = 120;
  const ref = useRef<THREE.InstancedMesh>(null);
  useHiddenInstances(ref, MAX);
  const seeds = useMemo(() => {
    const r = rng(29);
    return Array.from({ length: MAX }, () => {
      const a = r() * Math.PI * 2;
      const d = Math.pow(r(), 0.8) * 1.4;
      return { x: Math.max(-IW / 2 + 0.1, -IW / 2 + 0.55 + Math.cos(a) * d * 0.9), z: Math.sin(a) * d * 0.55, s: 0.025 + r() * 0.045, ph: r() * 6 };
    });
  }, []);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < MAX; i++) {
      const f = seeds[i];
      o.position.set(THREE.MathUtils.clamp(f.x + Math.sin(t * 0.2 + f.ph) * 0.05, -IW / 2 + 0.08, IW / 2 - 0.1), WY + 0.005 + Math.sin(t * 1.4 + f.ph) * 0.006, f.z);
      o.scale.set(f.s, f.s * 0.55, f.s);
      if (i >= count) o.scale.setScalar(0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, MAX]} frustumCulled={false} renderOrder={LIQUID_RENDER_ORDER + 2}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshPhysicalMaterial color="#f6f4ea" roughness={0.35} sheen={1} sheenColor="#ffffff" transparent opacity={0.92} iridescence={0.5} />
    </instancedMesh>
  );
};

/** Sun shafts through the surface; dimmed by the slick and turbidity. */
const LightShafts: React.FC<{ strength: number }> = ({ strength }) => {
  const tex = useMemo(() => makeRayTex(), []);
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const shafts = useMemo(() => {
    const r = rng(61);
    return Array.from({ length: 7 }, (_, i) => ({ x: -2.1 + i * 0.7 + (r() - 0.5) * 0.3, z: (r() - 0.5) * 0.9, w: 0.3 + r() * 0.35, ph: r() * 6 }));
  }, []);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    mats.current.forEach((m, i) => {
      if (m) m.opacity = strength * (0.13 + 0.07 * Math.sin(t * 0.7 + shafts[i].ph));
    });
  });
  return (
    <group>
      {shafts.map((s, i) => (
        <mesh key={i} position={[s.x + 0.12, WY - (H - 0.5) / 2, s.z]} rotation={[0, 0.3, 0.12]} renderOrder={LIQUID_RENDER_ORDER + 1}>
          <planeGeometry args={[s.w, H - 0.5]} />
          <meshBasicMaterial
            ref={(el) => {
              mats.current[i] = el;
            }}
            map={tex}
            color="#e9fbff"
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
};

/* ----------------------------- surface ----------------------------- */

const WaterBody: React.FC<{ quality: number; slick: number }> = ({ quality, slick }) => {
  const normal = useMemo(() => getRippleNormal(), []);
  const surfRef = useRef<THREE.MeshPhysicalMaterial>(null);
  useFrame((_, dt) => {
    normal.offset.x += dt * 0.012;
    normal.offset.y += dt * 0.006;
    if (surfRef.current) surfRef.current.normalScale.setScalar(0.35);
  });
  const deep = new THREE.Color('#2f7f8c').lerp(new THREE.Color('#4d4a28'), Math.pow(1 - quality, 0.8));
  const turb = 0.2 + Math.pow(1 - quality, 0.9) * 0.62;
  return (
    <group>
      <mesh position={[0, Y0 + (WY - Y0) / 2, 0]} renderOrder={LIQUID_RENDER_ORDER}>
        <boxGeometry args={[IW - 0.01, WY - Y0, ID - 0.01]} />
        <meshPhysicalMaterial color={deep} transparent opacity={turb} roughness={0.05} ior={1.33} depthWrite={false} />
      </mesh>
      <mesh position={[0, WY, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={LIQUID_RENDER_ORDER + 1}>
        <planeGeometry args={[IW - 0.01, ID - 0.01]} />
        <meshPhysicalMaterial
          ref={surfRef}
          color={deep}
          transparent
          opacity={0.42 + slick * 0.1}
          roughness={0.04}
          metalness={0.1}
          clearcoat={1}
          clearcoatRoughness={0.05}
          normalMap={normal}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};

const OilSlick: React.FC<{ size: number; contained: number }> = ({ size, contained }) => {
  const alpha = useMemo(() => makeSlickAlpha(4), []);
  const alpha2 = useMemo(() => makeSlickAlpha(9), []);
  const film = useMemo(() => makeSlickColor(), []);
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = Math.sin(clock.getElapsedTime() * 0.08) * 0.08;
  });
  if (size < 0.03) return null;
  // Spread from the outfall; the boom (mitigation) holds it near the pipe
  const sx = THREE.MathUtils.lerp(0.9 + size * 3.6, 1.6, contained);
  const sz = THREE.MathUtils.lerp(0.6 + size * 1.7, 1.15, contained);
  const cx = -IW / 2 + Math.min(sx / 2, IW / 2) * 0.9;
  return (
    <group position={[cx, WY + 0.004, 0]}>
      <group ref={ref} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh scale={[Math.min(sx, IW), Math.min(sz, ID - 0.05), 1]} renderOrder={LIQUID_RENDER_ORDER + 2}>
          <planeGeometry args={[1, 1]} />
          <meshPhysicalMaterial
            map={film}
            alphaMap={alpha}
            transparent
            opacity={Math.min(1, 0.85 + size * 0.3)}
            roughness={0.18}
            metalness={0}
            envMapIntensity={0.35}
            iridescence={1}
            iridescenceIOR={1.8}
            iridescenceThicknessRange={[250, 700]}
            depthWrite={false}
          />
        </mesh>
        <mesh scale={[Math.min(sx, IW) * 0.7, Math.min(sz, ID) * 0.7, 1]} position={[-0.15, 0.05, 0.002]} renderOrder={LIQUID_RENDER_ORDER + 3}>
          <planeGeometry args={[1, 1]} />
          <meshPhysicalMaterial color="#140f06" alphaMap={alpha2} transparent opacity={0.6 + size * 0.35} roughness={0.12} envMapIntensity={0.3} iridescence={0.8} iridescenceIOR={1.6} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
};

/** Orange containment boom with floats, plus a floating disc skimmer and recovery hose. */
const SkimmerBoom: React.FC<{ level: number }> = ({ level }) => {
  const curve = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = -Math.PI / 2 + (i / 40) * Math.PI;
      pts.push(new THREE.Vector3(-IW / 2 + 0.05 + Math.cos(a) * 1.75, WY + 0.02, Math.sin(a) * (ID / 2 - 0.08)));
    }
    return new THREE.CatmullRomCurve3(pts);
  }, []);
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 80, 0.035, 10, false), [curve]);
  useEffect(() => () => tube.dispose(), [tube]);
  const ref = useRef<THREE.Group>(null);
  const discRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ref.current) ref.current.position.y = Math.sin(t * 1.2) * 0.008;
    if (discRef.current) discRef.current.rotation.y = t * 1.6;
  });
  if (level < 0.12) return null;
  const skimX = -IW / 2 + 0.95;
  return (
    <group ref={ref}>
      <mesh geometry={tube} castShadow>
        <meshPhysicalMaterial color="#f97316" roughness={0.45} clearcoat={0.6} />
      </mesh>
      {Array.from({ length: 11 }).map((_, i) => {
        const p = curve.getPoint(i / 10);
        return (
          <mesh key={i} position={[p.x, p.y + 0.01, p.z]} castShadow>
            <sphereGeometry args={[0.055, 14, 10]} />
            <meshPhysicalMaterial color="#facc15" roughness={0.35} clearcoat={0.8} />
          </mesh>
        );
      })}
      {/* Disc skimmer (oleophilic drum) */}
      <group position={[skimX, WY + 0.04, -0.35]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.2, 0.22, 0.09, 28]} />
          <meshPhysicalMaterial color="#fbbf24" roughness={0.35} clearcoat={0.8} />
        </mesh>
        <mesh ref={discRef} position={[0, 0.07, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.05, 20]} />
          <meshStandardMaterial color="#1f2937" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>
      <Hose
        points={[
          [skimX, WY + 0.1, -0.35],
          [skimX + 0.1, WY + 0.4, -0.75],
          [skimX + 0.2, WY + 0.55, -ID / 2 - 0.05],
          [skimX + 0.3, WY + 0.2, -ID / 2 - 0.3],
          [skimX + 0.4, T + 0.45, -ID / 2 - 0.6],
        ]}
        radius={0.03}
        color="#1f2937"
      />
      {/* Recovery drum behind the tank */}
      <group position={[skimX + 0.45, T, -ID / 2 - 0.75]}>
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.56, 28]} />
          <meshPhysicalMaterial color="#1d4ed8" roughness={0.4} metalness={0.4} clearcoat={0.5} />
        </mesh>
        {[0.12, 0.44].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <torusGeometry args={[0.222, 0.01, 6, 32]} />
            <meshStandardMaterial color="#1e3a8a" metalness={0.6} roughness={0.35} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/** Concrete outfall pipe over the left rim, pouring effluent. */
const Outfall: React.FC<{ flow: number }> = ({ flow }) => {
  const concrete = useMemo(() => getGranularMaps('#8d8a83', 0.45, [3, 1]), []);
  const streamTex = useMemo(() => {
    const t = canvasTex(32, 128, (ctx) => {
      for (let y = 0; y < 128; y++) {
        const v = 40 + Math.random() * 50;
        ctx.fillStyle = `rgb(${v + 30},${v + 22},${v})`;
        ctx.fillRect(0, y, 32, 1);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }, []);
  useFrame((_, dt) => {
    streamTex.offset.y += dt * 1.6;
  });
  const mouthX = -IW / 2 + 0.38;
  const pipeY = WY + 0.42;
  return (
    <group>
      {/* pipe */}
      <mesh position={[mouthX - 0.75, pipeY, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[0.14, 0.14, 1.5, 28, 1, true]} />
        <meshStandardMaterial map={concrete.map} normalMap={concrete.normalMap} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[mouthX, pipeY, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.14, 0.025, 10, 28]} />
        <meshStandardMaterial color="#6f6b63" roughness={0.85} />
      </mesh>
      {/* rust/grime streak at the lip */}
      <mesh position={[mouthX - 0.02, pipeY - 0.13, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, 0.05, 10]} />
        <meshStandardMaterial color="#5b3b1f" roughness={0.9} />
      </mesh>
      {/* brick pier holding the pipe */}
      <group position={[mouthX - 1.25, T, 0]}>
        <RoundedBox args={[0.42, pipeY - T - 0.14, 0.42]} radius={0.02} position={[0, (pipeY - T - 0.14) / 2, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#9a5a3e" roughness={0.9} />
        </RoundedBox>
        <mesh position={[0, pipeY - T - 0.14, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.15, 0.025, 8, 24, Math.PI]} />
          <meshStandardMaterial color="#374151" metalness={0.7} roughness={0.4} />
        </mesh>
      </group>
      {flow > 0.04 && (
        <>
          <mesh position={[mouthX + 0.05, (pipeY - 0.08 + WY) / 2, 0]} scale={[0.6 + flow * 0.6, 1, 0.6 + flow * 0.6]} renderOrder={LIQUID_RENDER_ORDER + 2}>
            <cylinderGeometry args={[0.05, 0.075, pipeY - 0.08 - WY, 14, 1, true]} />
            <meshPhysicalMaterial map={streamTex} color="#a99a6a" transparent opacity={0.85} roughness={0.15} clearcoat={1} depthWrite={false} />
          </mesh>
          <mesh position={[mouthX + 0.05, WY + 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={LIQUID_RENDER_ORDER + 3}>
            <ringGeometry args={[0.07, 0.17 + flow * 0.12, 32]} />
            <meshStandardMaterial color="#f1eee3" transparent opacity={0.8} roughness={0.5} depthWrite={false} />
          </mesh>
        </>
      )}
    </group>
  );
};

/** Dissolved-oxygen meter with probe dipped in the water. */
const DoMeter: React.FC<{ quality: number }> = ({ quality }) => {
  const doMgL = 1.2 + quality * 6.8;
  const ok = doMgL >= 5;
  const led = ok ? '#22c55e' : doMgL >= 3 ? '#f59e0b' : '#ef4444';
  const mx = IW / 2 + 0.75;
  const mz = 0.55;
  const probeX = IW / 2 - 0.25;
  const probeZ = ID / 2 - 0.25;
  return (
    <group>
      <group position={[mx, T, mz]} rotation={[0, -0.5, 0]}>
        <RoundedBox args={[0.42, 0.62, 0.12]} radius={0.04} position={[0, 0.34, 0]} rotation={[-0.25, 0, 0]} castShadow>
          <meshPhysicalMaterial color="#e5e7eb" roughness={0.4} clearcoat={0.5} />
        </RoundedBox>
        <group position={[0, 0.34, 0]} rotation={[-0.25, 0, 0]}>
          <mesh position={[0, 0.1, 0.062]}>
            <planeGeometry args={[0.32, 0.18]} />
            <meshStandardMaterial color="#b9c7a3" emissive="#9fb58a" emissiveIntensity={0.35} roughness={0.3} />
          </mesh>
          <Text position={[0, 0.13, 0.064]} fontSize={0.06} color="#1d2618" anchorX="center" anchorY="middle">
            {`${doMgL.toFixed(1)} mg/L`}
          </Text>
          <Text position={[0, 0.055, 0.064]} fontSize={0.028} color="#2f3b28" anchorX="center" anchorY="middle">
            DO  OKSIGEN TERLARUT
          </Text>
          <mesh position={[0.12, -0.1, 0.062]}>
            <circleGeometry args={[0.022, 16]} />
            <meshBasicMaterial color={led} toneMapped={false} />
          </mesh>
          {[-0.1, -0.02].map((x) => (
            <mesh key={x} position={[x, -0.1, 0.064]}>
              <circleGeometry args={[0.03, 16]} />
              <meshStandardMaterial color="#374151" roughness={0.5} />
            </mesh>
          ))}
          <Text position={[0, -0.22, 0.064]} fontSize={0.03} color="#475569" anchorX="center" anchorY="middle">
            DO-METER
          </Text>
        </group>
      </group>
      {/* probe clipped on the rim */}
      <mesh position={[probeX, WY - 0.15, probeZ]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.55, 14]} />
        <meshStandardMaterial color="#1f2937" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[probeX, WY - 0.44, probeZ]}>
        <cylinderGeometry args={[0.02, 0.025, 0.05, 14]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.9} roughness={0.25} />
      </mesh>
      <Hose
        points={[
          [probeX, WY + 0.12, probeZ],
          [probeX + 0.05, WY + 0.4, probeZ + 0.05],
          [IW / 2 + 0.25, WY + 0.2, probeZ + 0.2],
          [mx - 0.05, T + 0.8, mz],
          [mx, T + 0.62, mz],
        ]}
        radius={0.014}
        color="#111827"
      />
    </group>
  );
};

/* ----------------------------- tank ----------------------------- */

const TankShell: React.FC<{ murk: number }> = ({ murk }) => {
  const backdrop = useMemo(() => makeBackdrop(), []);
  const woodSrc = useTexture(`${import.meta.env.BASE_URL}textures/wood-rough.webp`);
  const wood = useMemo(() => {
    const t = woodSrc.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }, [woodSrc]);
  useEffect(() => () => wood.dispose(), [wood]);
  const railMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1b1e22', metalness: 0.75, roughness: 0.35 }), []);
  useEffect(() => () => railMat.dispose(), [railMat]);
  const tint = new THREE.Color('#ffffff').lerp(new THREE.Color('#8b7d52'), murk);
  const r = 0.035;
  const yb = T + BASE + 0.02;
  const yt = yb + H;
  const edgesX: V3[] = [
    [0, yb, D / 2],
    [0, yb, -D / 2],
    [0, yt, D / 2],
    [0, yt, -D / 2],
  ];
  const edgesZ: V3[] = [
    [W / 2, yb, 0],
    [-W / 2, yb, 0],
    [W / 2, yt, 0],
    [-W / 2, yt, 0],
  ];
  return (
    <group>
      {/* Walnut cabinet top with brass plaque */}
      <RoundedBox args={[W + 0.5, BASE, D + 0.5]} radius={0.03} position={[0, T + BASE / 2, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial map={wood} color="#8a5a3a" roughness={0.45} clearcoat={0.6} clearcoatRoughness={0.25} />
      </RoundedBox>
      <group position={[0, T + BASE / 2, D / 2 + 0.252]}>
        <mesh>
          <boxGeometry args={[1.8, 0.1, 0.01]} />
          <meshStandardMaterial color="#c9a052" metalness={1} roughness={0.3} />
        </mesh>
        <Text position={[0, 0, 0.007]} fontSize={0.05} color="#3b2a12" anchorX="center" anchorY="middle">
          MODEL EKOSISTEM SUNGAI — UJI PENCEMARAN MINYAK &amp; DETERJEN
        </Text>
      </group>
      {/* Black silicone base pad */}
      <mesh position={[0, T + BASE + 0.01, 0]} receiveShadow>
        <boxGeometry args={[W + 0.04, 0.02, D + 0.04]} />
        <meshStandardMaterial color="#111316" roughness={0.6} />
      </mesh>
      {/* Aluminium frame rails */}
      {edgesX.map((p, i) => (
        <mesh key={`x${i}`} position={p} material={railMat} castShadow>
          <boxGeometry args={[W + r, r, r]} />
        </mesh>
      ))}
      {edgesZ.map((p, i) => (
        <mesh key={`z${i}`} position={p} material={railMat} castShadow>
          <boxGeometry args={[r, r, D + r]} />
        </mesh>
      ))}
      {[
        [W / 2, D / 2],
        [-W / 2, D / 2],
        [W / 2, -D / 2],
        [-W / 2, -D / 2],
      ].map(([x, z], i) => (
        <mesh key={`v${i}`} position={[x, yb + H / 2, z]} material={railMat} castShadow>
          <boxGeometry args={[r, H, r]} />
        </mesh>
      ))}
      {/* Printed river backdrop on the back glass */}
      <mesh position={[0, yb + H / 2, -D / 2 + 0.012]}>
        <planeGeometry args={[W - 0.04, H - 0.04]} />
        <meshStandardMaterial map={backdrop} color={tint} roughness={0.8} />
      </mesh>
      {/* Glass */}
      <mesh position={[0, yb + H / 2, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <boxGeometry args={[W, H, D]} />
        <Glass opacity={0.07} edge={0.4} />
      </mesh>
    </group>
  );
};

/* ----------------------------- root ----------------------------- */

export const RiverEcosystemDiorama: React.FC<{
  quality: number;
  intensity: number;
  mitigation: number;
  title: string;
  statusColor: string;
  score: number;
}> = ({ quality, intensity, mitigation, title, statusColor, score }) => {
  const health = THREE.MathUtils.clamp(quality, 0, 1);
  const waste = intensity * (1 - mitigation * 0.85);
  const algae = useMemo(() => new THREE.Color('#4f7a32').lerp(new THREE.Color('#6b5e2e'), 1 - health), [health]);
  const fishCount = Math.round(health * 7);
  const dead = health < 0.45 ? Math.min(3, Math.round(((0.45 - health) / 0.45) * 3) + 1) : 0;
  return (
    <group position={[-0.3, T, 0]} scale={1.35}>
    <group position={[0, -T, 0]}>
      <TankShell murk={1 - health} />
      <Riverbed sludge={waste} />
      <Pebbles />
      {ROCKS.map((k, i) => (
        <Rock key={i} x={k.p[0]} z={k.p[1]} s={k.s} seed={k.seed} algae={algae} />
      ))}
      <Driftwood />
      <SeagrassField health={health} />
      <BroadLeafPlant x={-0.85} z={-0.2} health={health} seed={3} />
      <BroadLeafPlant x={1.6} z={0.2} health={health} seed={8} />
      <BroadLeafPlant x={0.15} z={-0.45} health={health} seed={13} />
      <Reeds health={health} />
      <School health={health} count={fishCount} dead={dead} />
      <OxygenBubbles count={Math.round(health * health * 60)} />
      <Emulsion count={Math.round(waste * 140)} />
      <LightShafts strength={health * (1 - Math.min(1, waste) * 0.6)} />
      <WaterBody quality={health} slick={waste} />
      <OilSlick size={waste} contained={THREE.MathUtils.smoothstep(mitigation, 0.1, 0.6)} />
      <Foam count={Math.round(waste * 120)} />
      <SkimmerBoom level={mitigation} />
      <Outfall flow={intensity * (1 - mitigation * 0.5)} />
      <DoMeter quality={health} />
      <LabLabel position={[0, T + BASE + H + 0.85, 0]} text={`${title} — Kualitas Air & Oksigen: ${score}%`} color={statusColor} fontSize={0.2} />
    </group>
    </group>
  );
};
