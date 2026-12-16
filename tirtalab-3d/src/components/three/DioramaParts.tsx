import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PbrMaterial } from './textures';
import { useUi } from '../../store/uiStore';
import { SHARED_UNIFORMS } from './materials';
import { cloudPuffTexture, rng, sunGlowTexture, sunRaysTexture } from './proceduralTextures';

/* ============================================================================
 * Shared PBR diorama props: museum display plinth, sculpted trees, soft
 * billboard clouds, rain streaks, rising vapour, glowing sun, grass tufts and
 * lichen rocks. Geometries are generated once and shared between instances.
 * ========================================================================== */

/* ------------------------------------------------------------------ plinth */

function plateTexture(title: string) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, '#e9d49a');
  grd.addColorStop(0.5, '#c9a65a');
  grd.addColorStop(1, '#a8843c');
  g.fillStyle = grd;
  g.fillRect(0, 0, 1024, 128);
  g.strokeStyle = 'rgba(90,60,20,0.55)';
  g.lineWidth = 5;
  g.strokeRect(10, 10, 1004, 108);
  g.fillStyle = 'rgba(70,45,12,0.92)';
  g.font = '600 58px Georgia, "Times New Roman", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(title.toUpperCase(), 512, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export const DioramaPlinth: React.FC<{ width: number; depth: number; height?: number; title?: string }> = ({
  width,
  depth,
  height = 0.24,
  title,
}) => {
  const w = width + 0.36;
  const d = depth + 0.36;
  const plate = useMemo(() => (title ? plateTexture(title) : null), [title]);
  useEffect(() => () => plate?.dispose(), [plate]);
  const plateW = Math.min(2.6, w * 0.32);
  return (
    <group>
      {/* dark walnut foot, slightly inset → floating shadow gap */}
      <RoundedBox args={[w - 0.16, 0.06, d - 0.16]} radius={0.02} smoothness={2} position={[0, 0.03, 0]} receiveShadow>
        <PbrMaterial tex="rough_wood" repeat={[3, 2]} color="#4a3322" roughness={0.7} />
      </RoundedBox>
      {/* main oak base */}
      <mesh position={[0, 0.05 + (height - 0.05) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, height - 0.05, d]} />
        <PbrMaterial tex="rough_wood" repeat={[2.2, 1.4]} color="#e3c7a4" roughness={0.6} envMapIntensity={0.9} />
      </mesh>
      {/* bevelled top moulding */}
      <mesh position={[0, height - 0.012, d / 2 - 0.004]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.014, 0.014, w, 6]} />
        <PbrMaterial tex="rough_wood" color="#b8946c" roughness={0.55} />
      </mesh>
      {plate && (
        <mesh position={[0, 0.05 + (height - 0.05) / 2, d / 2 + 0.004]}>
          <planeGeometry args={[plateW, plateW / 8]} />
          <meshStandardMaterial map={plate} metalness={0.85} roughness={0.32} envMapIntensity={1.2} />
        </mesh>
      )}
    </group>
  );
};

/* ------------------------------------------------------------------- trees */

function smooth01(e0: number, e1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

const canopyCache = new Map<number, THREE.BufferGeometry>();
function canopyGeometry(variant: number) {
  const hit = canopyCache.get(variant);
  if (hit) return hit;
  const r = rng(101 + variant * 37);
  const blobs: [number, number, number, number][] = [[0, 1.08, 0, 0.42]];
  const n = 5 + (variant % 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.6;
    const rad = 0.26 + r() * 0.08;
    blobs.push([Math.cos(a) * rad, 0.9 + r() * 0.34, Math.sin(a) * rad, 0.23 + r() * 0.09]);
  }
  blobs.push([0.04, 1.4, -0.02, 0.27]);
  const parts = blobs.map(([bx, by, bz, s], bi) => {
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 3);
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g = mergeVertices(g);
    const p = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    const uv = new Float32Array(p.count * 2);
    const tint = 0.86 + r() * 0.24;
    const warm = r();
    const ph = r() * 10;
    const hx = Math.hypot(bx, bz) > 0.01 ? bx / Math.hypot(bx, bz) : 0;
    const hz = Math.hypot(bx, bz) > 0.01 ? bz / Math.hypot(bx, bz) : 0;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const dsp =
        1 +
        0.17 * Math.sin(vx * 5.1 + ph) * Math.sin(vy * 4.3 + ph * 0.7) * Math.sin(vz * 5.7 - ph * 0.4) +
        0.08 * Math.sin(vx * 11.3 + vy * 9.1 + vz * 10.7 + ph);
      const fy = vy < -0.2 ? vy * 0.78 : vy;
      const px = bx + vx * s * dsp;
      const py = by + fy * s * dsp * 0.9;
      const pz = bz + vz * s * dsp;
      p.setXYZ(i, px, py, pz);
      // baked AO: darker underneath and towards the core of the crown
      const outward = vx * hx + vz * hz;
      const ao = (0.42 + 0.58 * smooth01(-0.9, 0.8, vy * 0.85 + 0.15)) * (0.82 + 0.18 * smooth01(-0.6, 0.6, outward + (bi === 0 ? 0.6 : 0)));
      col[i * 3] = ao * tint * (0.92 + warm * 0.14);
      col[i * 3 + 1] = ao * tint;
      col[i * 3 + 2] = ao * tint * (0.86 + (1 - warm) * 0.1);
      uv[i * 2] = px * 1.7 + pz * 0.5;
      uv[i * 2 + 1] = py * 1.7 - pz * 0.4;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  });
  const merged = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  canopyCache.set(variant, merged);
  return merged;
}

let trunkGeo: THREE.BufferGeometry | null = null;
function trunkGeometry() {
  if (trunkGeo) return trunkGeo;
  const main = new THREE.CylinderGeometry(0.055, 0.1, 1.0, 10, 6);
  const p = main.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const flare = 1 + Math.max(0, -0.28 - y) * 1.6;
    const bend = Math.sin((y + 0.5) * 2.2) * 0.025;
    p.setXYZ(i, p.getX(i) * flare + bend, y, p.getZ(i) * flare);
  }
  main.translate(0, 0.5, 0);
  main.computeVertexNormals();
  const b1 = new THREE.CylinderGeometry(0.02, 0.035, 0.42, 6);
  b1.translate(0, 0.21, 0);
  b1.rotateZ(-0.75);
  b1.translate(0.02, 0.62, 0);
  const b2 = new THREE.CylinderGeometry(0.018, 0.03, 0.36, 6);
  b2.translate(0, 0.18, 0);
  b2.rotateX(0.7);
  b2.rotateY(2.1);
  b2.translate(-0.01, 0.7, 0);
  trunkGeo = mergeGeometries([main, b1, b2])!;
  main.dispose();
  b1.dispose();
  b2.dispose();
  return trunkGeo;
}

export const TreePbr: React.FC<{
  position: [number, number, number];
  scale?: number;
  stump?: boolean;
  health?: number; // 0..1 (1 = lush green, 0.2 = dry yellow-brown)
  variant?: number;
}> = ({ position, scale = 1, stump = false, health = 1, variant }) => {
  const v = variant ?? Math.abs(Math.round(position[0] * 7 + position[2] * 13)) % 4;
  const leafColor = useMemo(() => {
    const c = new THREE.Color('#7fb24f');
    const dry = new THREE.Color('#c4a052');
    return '#' + c.lerp(dry, Math.max(0, Math.min(1, 1 - health))).getHexString();
  }, [health]);
  const crown = useRef<THREE.Group>(null);
  const phase = (v * 1.37 + position[0]) % 6.28;
  useFrame(({ clock }) => {
    const g = crown.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.rotation.z = Math.sin(t * 1.1 + phase) * 0.022;
    g.rotation.x = Math.sin(t * 0.83 + phase * 1.3) * 0.016;
  });

  if (stump) {
    return (
      <group position={position} scale={scale}>
        <mesh position={[0, 0.13, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.1, 0.15, 0.26, 12]} />
          <PbrMaterial tex="root_bark" color="#8c6848" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.262, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.1, 14]} />
          <PbrMaterial tex="rough_wood" color="#e2c597" roughness={0.8} />
        </mesh>
      </group>
    );
  }

  const fullness = 0.8 + 0.2 * Math.max(0, Math.min(1, health));
  return (
    <group position={position} scale={scale}>
      <mesh geometry={trunkGeometry()} castShadow receiveShadow>
        <PbrMaterial tex="root_bark" repeat={[1, 2]} color="#9a7656" roughness={0.92} normalScale={1.4} />
      </mesh>
      <group ref={crown} position={[0, 0.55, 0]}>
        <mesh geometry={canopyGeometry(v)} position={[0, -0.55, 0]} scale={fullness} castShadow receiveShadow>
          <PbrMaterial tex="leaf" repeat={[2, 2]} color={leafColor} roughness={0.72} normalScale={1.5} vertexColors envMapIntensity={0.7} />
        </mesh>
      </group>
    </group>
  );
};

/* ------------------------------------------------------------ grass tufts */

let tuftGeo: THREE.BufferGeometry | null = null;
function tuftGeometry() {
  if (tuftGeo) return tuftGeo;
  const r = rng(5);
  const pos: number[] = [];
  const col: number[] = [];
  const nrm: number[] = [];
  const base = new THREE.Color('#2d5219');
  const tip = new THREE.Color('#a9c95d');
  for (let b = 0; b < 9; b++) {
    const a = (b / 9) * Math.PI * 2 + r() * 0.5;
    const h = 0.07 + r() * 0.08;
    const lean = 0.02 + r() * 0.04;
    const cx = Math.cos(a) * 0.015;
    const cz = Math.sin(a) * 0.015;
    const px = -Math.sin(a) * 0.01;
    const pz = Math.cos(a) * 0.01;
    pos.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, cx + Math.cos(a) * lean, h, cz + Math.sin(a) * lean);
    col.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
    for (let k = 0; k < 3; k++) nrm.push(Math.cos(a) * 0.3, 0.95, Math.sin(a) * 0.3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  tuftGeo = g;
  return g;
}

/** Instanced grass tufts (one draw call). points: [x, y, z] on the surface. */
export const GrassTufts: React.FC<{ points: [number, number, number][]; color?: string; scale?: number }> = ({
  points,
  color = '#ffffff',
  scale = 1,
}) => {
  const quality = useUi((s) => s.quality);
  const pts = useMemo(() => (quality === 'high' ? points : points.filter((_, i) => i % 2 === 0)), [points, quality]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const r = rng(77);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    pts.forEach(([x, y, z], i) => {
      o.position.set(x, y - 0.005, z);
      o.rotation.set((r() - 0.5) * 0.2, r() * Math.PI * 2, (r() - 0.5) * 0.2);
      const s = scale * (0.7 + r() * 0.7);
      o.scale.set(s, s * (0.8 + r() * 0.5), s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      c.setHSL(0.24 + r() * 0.06, 0.45, 0.42 + r() * 0.18);
      m.setColorAt(i, c);
    });
    m.count = pts.length;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [pts, scale]);
  if (!points.length) return null;
  return (
    <instancedMesh ref={ref} args={[tuftGeometry(), undefined, Math.max(1, points.length)]} receiveShadow frustumCulled={false}>
      <meshStandardMaterial vertexColors color={color} roughness={0.82} side={THREE.DoubleSide} envMapIntensity={0.6} />
    </instancedMesh>
  );
};

/* ------------------------------------------------------------------ rocks */

let rockGeo: THREE.BufferGeometry | null = null;
function rockGeometry() {
  if (rockGeo) return rockGeo;
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const d = 1 + 0.22 * Math.sin(x * 3.1 + 1.3) * Math.sin(y * 2.7 + 0.4) + 0.12 * Math.sin(z * 4.3 + x * 2.1);
    p.setXYZ(i, x * d, Math.max(-0.35, y * d * 0.62), z * d * 0.9);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 0.6 + p.getZ(i) * 0.3, p.getY(i) * 0.6);
  rockGeo = g;
  return g;
}

export const RockScatter: React.FC<{ rocks: [number, number, number, number][]; color?: string }> = ({ rocks, color = '#b9b4a6' }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const r = rng(13);
    const o = new THREE.Object3D();
    rocks.forEach(([x, y, z, s], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0, r() * Math.PI * 2, (r() - 0.5) * 0.3);
      o.scale.set(s * (0.8 + r() * 0.5), s, s * (0.8 + r() * 0.4));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.count = rocks.length;
    m.instanceMatrix.needsUpdate = true;
  }, [rocks]);
  if (!rocks.length) return null;
  return (
    <instancedMesh ref={ref} args={[rockGeometry(), undefined, rocks.length]} castShadow receiveShadow frustumCulled={false}>
      <PbrMaterial tex="lichen_rock" color={color} roughness={0.9} normalScale={1.3} flatShading />
    </instancedMesh>
  );
};

/* -------------------------------------------------------- soft billboards */

function makePuffMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      map: { value: cloudPuffTexture() },
      uTop: { value: new THREE.Color(1, 1, 1) },
      uBottom: { value: new THREE.Color(0.7, 0.75, 0.82) },
      uSunTint: { value: new THREE.Color(1, 0.93, 0.8) },
      uOpacity: { value: 1 },
      uSunDir: SHARED_UNIFORMS.uSunDir,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset; attribute float aSize; attribute float aRot; attribute float aShade; attribute float aAlpha;
      uniform vec3 uSunDir;
      varying vec2 vUv; varying float vShade; varying float vAlpha; varying float vSun;
      void main() {
        vUv = uv;
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4( aOffset, 1.0 );
        float sc = length( modelMatrix[0].xyz );
        vec2 q = position.xy;
        vShade = clamp( aShade + q.y * 0.55, 0.0, 1.0 );
        float c = cos( aRot ), s = sin( aRot );
        vec2 p = vec2( c * q.x - s * q.y, s * q.x + c * q.y );
        mv.xy += p * aSize * sc;
        vec3 sunV = normalize( ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz );
        vSun = clamp( dot( normalize( vec3( q * 2.0, 0.4 ) ), sunV ), 0.0, 1.0 );
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uSunTint; uniform float uOpacity;
      varying vec2 vUv; varying float vShade; varying float vAlpha; varying float vSun;
      void main() {
        float a = texture2D( map, vUv ).a * vAlpha * uOpacity;
        if ( a < 0.003 ) discard;
        vec3 col = mix( uBottom, uTop, smoothstep( 0.0, 1.0, vShade ) );
        col += uSunTint * vSun * 0.22;
        gl_FragColor = vec4( col, a );
        #include <colorspace_fragment>
      }`,
  });
}

function makePuffGeometry(count: number) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  g.setAttribute('uv', plane.attributes.uv);
  const mk = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(count * n), n);
  g.setAttribute('aOffset', mk(3));
  g.setAttribute('aSize', mk(1));
  g.setAttribute('aRot', mk(1));
  g.setAttribute('aShade', mk(1));
  g.setAttribute('aAlpha', mk(1));
  g.instanceCount = count;
  return g;
}

/** Soft volumetric-looking cumulus made of camera-facing puff billboards. */
export const CloudCluster: React.FC<{
  position: [number, number, number];
  scale?: number;
  saturation?: number; // 0 = white fluffy, 1 = dark storm grey
  seed?: number;
}> = ({ position, scale = 1, saturation = 0.25, seed }) => {
  const quality = useUi((s) => s.quality);
  const count = quality === 'high' ? 22 : 13;
  const sd = seed ?? Math.abs(Math.round(position[0] * 10 + position[2] * 7)) + 3;
  const geo = useMemo(() => {
    const g = makePuffGeometry(count);
    const r = rng(sd * 31 + 9);
    const items: { x: number; y: number; z: number; s: number; rot: number; sh: number }[] = [];
    for (let i = 0; i < count; i++) {
      const u = (r() - 0.5) * 2;
      const x = u * 1.05;
      const edge = 1 - Math.abs(u);
      const y = -0.12 + Math.pow(r(), 1.4) * (0.25 + edge * 0.5);
      const z = (r() - 0.5) * 0.7;
      const s = 0.55 + edge * 0.55 + r() * 0.25;
      items.push({ x, y, z, s, rot: r() * Math.PI * 2, sh: Math.max(0, Math.min(1, (y + 0.2) / 0.75)) });
    }
    items.sort((a, b) => a.z - b.z);
    const off = g.getAttribute('aOffset') as THREE.InstancedBufferAttribute;
    const size = g.getAttribute('aSize') as THREE.InstancedBufferAttribute;
    const rot = g.getAttribute('aRot') as THREE.InstancedBufferAttribute;
    const sh = g.getAttribute('aShade') as THREE.InstancedBufferAttribute;
    const al = g.getAttribute('aAlpha') as THREE.InstancedBufferAttribute;
    items.forEach((it, i) => {
      off.setXYZ(i, it.x, it.y, it.z);
      size.setX(i, it.s);
      rot.setX(i, it.rot);
      sh.setX(i, it.sh);
      al.setX(i, 0.9);
    });
    return g;
  }, [count, sd]);
  const mat = useMemo(() => makePuffMaterial(), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => mat.dispose(), [mat]);

  const k = Math.max(0, Math.min(1, saturation));
  (mat.uniforms.uTop.value as THREE.Color).setRGB(1.18 - k * 0.5, 1.2 - k * 0.48, 1.24 - k * 0.42);
  (mat.uniforms.uBottom.value as THREE.Color).setRGB(0.86 - k * 0.56, 0.9 - k * 0.56, 0.98 - k * 0.54);
  (mat.uniforms.uSunTint.value as THREE.Color).setRGB(1 - k * 0.8, 0.92 - k * 0.75, 0.78 - k * 0.65);
  mat.uniforms.uOpacity.value = 0.92 + k * 0.08;

  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    m.position.y = position[1] + Math.sin(t * 0.4 + sd) * 0.05;
  });

  return (
    <mesh ref={ref} position={position} scale={scale} geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />
  );
};

/* ------------------------------------------------------------------ rain */

export const RainField: React.FC<{
  area: [number, number, number]; // [centerX, topY, centerZ]
  spread: [number, number]; // [widthX, depthZ]
  floorY: number;
  intensity: number; // 0..1
}> = ({ area, spread, floorY, intensity }) => {
  const quality = useUi((s) => s.quality);
  const count = quality === 'high' ? 360 : 160;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: (((i * 73.13) % 100) / 100 - 0.5) * spread[0],
        z: (((i * 41.79) % 100) / 100 - 0.5) * spread[1],
        offset: (i * 0.173) % 1,
        speed: 0.75 + ((i * 29) % 10) * 0.05,
      })),
    [count, spread[0], spread[1]] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const tRef = useRef(0);
  useFrame((_, dt) => {
    const m = meshRef.current;
    if (!m) return;
    tRef.current += Math.min(0.05, dt);
    const activeCount = Math.round(count * Math.max(0, Math.min(1, intensity)));
    const fallH = Math.max(0.5, area[1] - floorY);
    for (let i = 0; i < count; i++) {
      if (i >= activeCount) {
        dummy.scale.set(0, 0, 0);
      } else {
        const s = seeds[i];
        const frac = (s.offset + tRef.current * s.speed) % 1;
        const y = area[1] - frac * fallH;
        dummy.position.set(area[0] + s.x + frac * 0.12, y, area[2] + s.z);
        dummy.rotation.set(0, 0, 0.06);
        dummy.scale.set(1, 0.8 + s.speed * 0.4, 1);
      }
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  if (intensity <= 0.02) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <cylinderGeometry args={[0.006, 0.011, 0.26, 5]} />
      <meshStandardMaterial color="#d4ecff" emissive="#9cc9f0" emissiveIntensity={0.35} transparent opacity={0.62} roughness={0.1} depthWrite={false} />
    </instancedMesh>
  );
};

/* ----------------------------------------------------------------- vapour */

export const VaporField: React.FC<{
  origin: [number, number, number];
  spread: [number, number];
  riseHeight: number;
  intensity: number; // 0..1
  color?: string;
}> = ({ origin, spread, riseHeight, intensity, color = '#e0f2fe' }) => {
  const quality = useUi((s) => s.quality);
  const count = quality === 'high' ? 34 : 18;
  const geo = useMemo(() => makePuffGeometry(count), [count]);
  const mat = useMemo(() => makePuffMaterial(), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => {
    const c = new THREE.Color(color);
    (mat.uniforms.uTop.value as THREE.Color).copy(c);
    (mat.uniforms.uBottom.value as THREE.Color).copy(c).multiplyScalar(0.92);
    mat.uniforms.uOpacity.value = 0.5;
  }, [color, mat]);

  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: (((i * 61.3) % 100) / 100 - 0.5) * spread[0],
        z: (((i * 37.9) % 100) / 100 - 0.5) * spread[1],
        offset: (i * 0.231) % 1,
        speed: 0.22 + ((i * 17) % 10) * 0.025,
        rot: i * 1.7,
      })),
    [count, spread[0], spread[1]] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const tRef = useRef(0);
  useFrame((_, dt) => {
    tRef.current += Math.min(0.05, dt) * (0.6 + intensity * 0.9);
    const activeCount = Math.round(count * Math.max(0, Math.min(1, intensity)));
    const off = geo.getAttribute('aOffset') as THREE.InstancedBufferAttribute;
    const size = geo.getAttribute('aSize') as THREE.InstancedBufferAttribute;
    const al = geo.getAttribute('aAlpha') as THREE.InstancedBufferAttribute;
    const rot = geo.getAttribute('aRot') as THREE.InstancedBufferAttribute;
    const sh = geo.getAttribute('aShade') as THREE.InstancedBufferAttribute;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const frac = (s.offset + tRef.current * s.speed) % 1;
      const sway = Math.sin(tRef.current * 2 + i) * 0.14;
      off.setXYZ(i, origin[0] + s.x + sway, origin[1] + frac * riseHeight, origin[2] + s.z);
      size.setX(i, 0.2 + frac * 0.75);
      al.setX(i, i < activeCount ? Math.sin(frac * Math.PI) * 0.75 : 0);
      rot.setX(i, s.rot + tRef.current * 0.2);
      sh.setX(i, 0.6 + frac * 0.4);
    }
    off.needsUpdate = true;
    size.needsUpdate = true;
    al.needsUpdate = true;
    rot.needsUpdate = true;
    sh.needsUpdate = true;
  });

  if (intensity <= 0.05) return null;
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={4} />;
};

/* -------------------------------------------------------------------- sun */

export const SunOrb: React.FC<{ position: [number, number, number]; scale?: number; strength?: number }> = ({
  position,
  scale = 1,
  strength = 1,
}) => {
  const rays = useRef<THREE.Sprite>(null);
  const coreColor = useMemo(() => new THREE.Color(), []);
  const k = 0.75 + strength * 0.5;
  coreColor.setRGB(5.2 * k, 3.5 * k, 1.2 * k);
  useFrame((_, dt) => {
    if (rays.current) rays.current.material.rotation += Math.min(0.05, dt) * 0.05;
  });
  return (
    <group position={position} scale={scale}>
      <mesh>
        <sphereGeometry args={[0.6, 32, 20]} />
        <meshBasicMaterial color={coreColor} />
      </mesh>
      <sprite scale={[3.6, 3.6, 1]} renderOrder={6}>
        <spriteMaterial map={sunGlowTexture()} color="#ffe2a6" transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <sprite ref={rays} scale={[5.4, 5.4, 1]} renderOrder={6}>
        <spriteMaterial
          map={sunRaysTexture()}
          color="#fff0c8"
          transparent
          opacity={0.32 + strength * 0.2}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
  );
};
