import React, { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { getBrushedMetalMaps, getGranularMaps } from '../pbr/textures';

/* ============================================================================
 * Lab KM 4B — Bidang Miring: textures, materials and sub-assemblies for the
 * quantitative inclined-plane apparatus (anodised ramp on a levelled base,
 * piano hinge + protractor, screw-jack roller support, Hall's carriage).
 * Units: scene units; ramp-local frame has its origin on the hinge axis,
 * +x up the slope, board centred on y = 0 (top surface y = BOARD_TOP).
 * ========================================================================== */

export type V3 = [number, number, number];

export const DECK_BOTTOM = 0.085; // underside of base deck above the table
export const DECK_H = 0.11;
export const DECK_TOP = DECK_BOTTOM + DECK_H;
export const AXIS_UP = 0.05; // hinge axis above the deck top
export const AXIS_Y = DECK_TOP + AXIS_UP;
export const DECK_HALF_W = 0.72;

export const BOARD_HALF_T = 0.04;
export const BOARD_TOP = BOARD_HALF_T;
export const BOARD_START = 0.042;
export const BOARD_OVERHANG = 0.3;
export const LIP_Z = 0.5;
export const LIP_W = 0.05;
export const LIP_TOP = 0.075;
/** Wide front rail carrying the engraved length scale. */
export const SCALE_RAIL_Z = 0.49;
export const SCALE_RAIL_W = 0.1;
export const ROLLER_R = 0.035;
export const STRING_Y = 0.25;
export const MAT_T = 0.012;
export const DIM_Z = -0.64;

/* ------------------------------------------------------------------ */
/* Canvas helpers                                                       */
/* ------------------------------------------------------------------ */

const FONT = '"Google Sans", system-ui, sans-serif';
const texCache = new Map<string, THREE.Texture>();

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return { canvas, ctx };
}

function toTex(canvas: HTMLCanvasElement, srgb: boolean, wrap: boolean) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function heightToNormal(h: Float32Array, w: number, hh: number, strength: number) {
  const { canvas, ctx } = makeCanvas(w, hh);
  const img = ctx.createImageData(w, hh);
  const at = (x: number, y: number) => h[((y + hh) % hh) * w + ((x + w) % w)];
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const nx = -(at(x + 1, y) - at(x - 1, y)) * strength;
      const ny = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * w + x) * 4;
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const tri = (x: number) => Math.abs(x - Math.floor(x) - 0.5);

/** Diamond knurl normal map (tiles). */
function knurlNormal() {
  const key = 'kmi-knurl';
  const hit = texCache.get(key);
  if (hit) return hit;
  const N = 128;
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      h[y * N + x] = Math.min(tri((u + v) * 4), tri((u - v) * 4));
    }
  const t = toTex(heightToNormal(h, N, N, 6), false, true);
  texCache.set(key, t);
  return t;
}

/** One thread pitch per V tile (sawtooth flank). */
function threadNormal() {
  const key = 'kmi-thread';
  const hit = texCache.get(key);
  if (hit) return hit;
  const W = 8;
  const H = 64;
  const h = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) h[y * W + x] = tri(y / H + x / (W * 12));
  const t = toTex(heightToNormal(h, W, H, 9), false, true);
  texCache.set(key, t);
  return t;
}

/**
 * Laser-engraved length scale for the ramp board: 0 m at the hinge axis,
 * `kPerM` scene units per metre, strip covering ramp-local x in [x0, x0 + len].
 */
export function getRampScaleTexture(sM: number, kPerM: number, x0: number, len: number): THREE.Texture {
  const key = `kmi-scale:${sM}:${kPerM.toFixed(4)}:${x0}:${len.toFixed(3)}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const W = 4096;
  const pxPer = W / len;
  const H = Math.max(56, Math.round(0.08 * pxPer));
  const { canvas, ctx } = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#d9dfe5');
  g.addColorStop(1, '#c4ccd4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // fine brushing streaks
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '90,100,112'},${0.05 + Math.random() * 0.06})`;
    ctx.fillRect(0, Math.random() * H, W, 1);
  }
  ctx.fillStyle = '#5b6672';
  ctx.fillRect(0, 0, W, 2);
  ctx.fillRect(0, H - 2, W, 2);

  const toPx = (m: number) => (m * kPerM - x0) * pxPer;
  const maxM = (x0 + len) / kPerM;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 1; i * 0.05 <= maxM + 1e-6; i++) {
    const m = i * 0.05;
    const px = toPx(m);
    if (px < 6 || px > W - 6) continue;
    const major = i % 10 === 0;
    const mid = i % 2 === 0;
    ctx.strokeStyle = '#1b2129';
    ctx.lineWidth = major ? 4 : mid ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.moveTo(px, 2);
    ctx.lineTo(px, H * (major ? 0.46 : mid ? 0.32 : 0.2));
    ctx.stroke();
    if (major) {
      ctx.fillStyle = '#1b2129';
      ctx.font = `bold ${Math.round(H * 0.36)}px ${FONT}`;
      ctx.fillText(`${m.toFixed(1)}`, px, H * 0.5);
    }
  }
  // red index at s
  const sp = toPx(sM);
  ctx.strokeStyle = '#c81e1e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(sp, 2);
  ctx.lineTo(sp, H - 2);
  ctx.stroke();
  ctx.fillStyle = '#c81e1e';
  ctx.font = `bold ${Math.round(H * 0.36)}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('s', sp + 8, H * 0.5);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = `bold ${Math.round(H * 0.3)}px ${FONT}`;
  ctx.fillText('m', 10, H * 0.56);

  const t = toTex(canvas, true, false);
  texCache.set(key, t);
  return t;
}

/** Enamel quadrant protractor face, canvas spans [-R, R]^2 around the hinge axis. */
export function getDialTexture(R: number, rIn: number, rOut: number): THREE.Texture {
  const key = `kmi-dial:${R}:${rIn}:${rOut}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const S = 1024;
  const { canvas, ctx } = makeCanvas(S, S);
  const c = S / 2;
  const k = c / R;
  ctx.fillStyle = '#3c4652';
  ctx.fillRect(0, 0, S, S);
  ctx.beginPath();
  ctx.arc(c, c, rOut * k, 0, Math.PI * 2);
  ctx.arc(c, c, rIn * k, 0, Math.PI * 2, true);
  ctx.fillStyle = '#f6f4ee';
  ctx.fill();
  // coloured reference band
  ctx.beginPath();
  ctx.arc(c, c, (rIn + 0.012) * k, 0, -Math.PI / 2, true);
  ctx.arc(c, c, rIn * k, -Math.PI / 2, 0, false);
  ctx.fillStyle = '#0369a1';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(c, c, rOut * k - 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let d = 0; d <= 90; d++) {
    const a = (d * Math.PI) / 180;
    const major = d % 10 === 0;
    const mid = d % 5 === 0;
    const l = major ? 0.042 : mid ? 0.03 : 0.018;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = major ? 4 : mid ? 2.6 : 1.4;
    const r0 = rOut - 0.004;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r0 * k, c - Math.sin(a) * r0 * k);
    ctx.lineTo(c + Math.cos(a) * (r0 - l) * k, c - Math.sin(a) * (r0 - l) * k);
    ctx.stroke();
    if (major) {
      const rt = rOut - 0.072;
      ctx.fillStyle = d === 0 || d === 90 ? '#b91c1c' : '#111827';
      ctx.font = `bold ${Math.round(0.034 * k)}px ${FONT}`;
      ctx.fillText(`${d}°`, c + Math.cos(a) * rt * k, c - Math.sin(a) * rt * k);
    }
  }
  const t = toTex(canvas, true, false);
  t.repeat.set(1 / (2 * R), 1 / (2 * R));
  t.offset.set(0.5, 0.5);
  texCache.set(key, t);
  return t;
}

/** Engraved brass nameplate. */
export function getNameplateTexture(): THREE.Texture {
  const key = 'kmi-nameplate';
  const hit = texCache.get(key);
  if (hit) return hit;
  const W = 2048;
  const H = 104;
  const { canvas, ctx } = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#e9c97a');
  g.addColorStop(0.5, '#d2a64e');
  g.addColorStop(1, '#b98d3a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '255,240,200' : '120,80,20'},0.08)`;
    ctx.fillRect(0, Math.random() * H, W, 1);
  }
  ctx.strokeStyle = '#5a3f12';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.fillStyle = '#3a2808';
  ctx.font = `bold 58px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BIDANG MIRING  ·  KEUNTUNGAN MEKANIK', W / 2, H / 2 + 3);
  const t = toTex(canvas, true, false);
  texCache.set(key, t);
  return t;
}

/** Bubble-level face (green liquid, bubble, target rings). */
function getBubbleTexture() {
  const key = 'kmi-bubble';
  const hit = texCache.get(key);
  if (hit) return hit;
  const S = 256;
  const { canvas, ctx } = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2);
  g.addColorStop(0, '#d9f99d');
  g.addColorStop(1, '#65a30d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(S / 2 + 4, S / 2 - 3, 30, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
  const t = toTex(canvas, true, false);
  texCache.set(key, t);
  return t;
}

/* ------------------------------------------------------------------ */
/* Materials                                                            */
/* ------------------------------------------------------------------ */

export interface InclineMats {
  aluBoard: THREE.MeshPhysicalMaterial;
  aluDark: THREE.MeshPhysicalMaterial;
  aluSatin: THREE.MeshPhysicalMaterial;
  slot: THREE.MeshPhysicalMaterial;
  steel: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshPhysicalMaterial;
  brassKnurl: THREE.MeshPhysicalMaterial;
  steelKnurl: THREE.MeshPhysicalMaterial;
  thread: THREE.MeshPhysicalMaterial;
  rubber: THREE.MeshPhysicalMaterial;
  tyre: THREE.MeshPhysicalMaterial;
  acetal: THREE.MeshPhysicalMaterial;
  plastic: THREE.MeshPhysicalMaterial;
  paint: THREE.MeshPhysicalMaterial;
  needle: THREE.MeshPhysicalMaterial;
  cord: THREE.MeshPhysicalMaterial;
  screw: THREE.MeshPhysicalMaterial;
  sand: THREE.MeshPhysicalMaterial;
  dialFace: THREE.MeshPhysicalMaterial;
  nameplate: THREE.MeshPhysicalMaterial;
  bubble: THREE.MeshPhysicalMaterial;
  dimS: THREE.MeshPhysicalMaterial;
  dimH: THREE.MeshPhysicalMaterial;
}

export const DIAL_R = 0.48;
export const DIAL_IN = 0.34;
export const DIAL_OUT = 0.465;

export function useInclineMaterials(): InclineMats {
  const mats = useMemo<InclineMats>(() => {
    const brushedLong = getBrushedMetalMaps([5, 1]);
    const brushed = getBrushedMetalMaps([1, 1]);
    const gran = getGranularMaps('#808080', 0.16, [3, 3]);
    const sand = getGranularMaps('#857b6f', 0.9, [18, 3]);
    const knurl = knurlNormal();
    const P = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
    const n = (v: number) => new THREE.Vector2(v, v);
    return {
      aluBoard: P({
        color: '#b4bdc7',
        metalness: 0.85,
        roughness: 0.36,
        normalMap: brushedLong.normalMap,
        normalScale: n(0.1),
        clearcoat: 0.35,
        clearcoatRoughness: 0.28,
      }),
      aluDark: P({
        color: '#4d5763',
        metalness: 0.7,
        roughness: 0.5,
        roughnessMap: brushedLong.roughnessMap,
        normalMap: brushedLong.normalMap,
        normalScale: n(0.18),
        clearcoat: 0.4,
        clearcoatRoughness: 0.3,
      }),
      aluSatin: P({
        color: '#b3bcc6',
        metalness: 0.85,
        roughness: 0.42,
        roughnessMap: brushed.roughnessMap,
        normalMap: brushed.normalMap,
        normalScale: n(0.2),
        clearcoat: 0.3,
        clearcoatRoughness: 0.3,
      }),
      slot: P({ color: '#1a2027', metalness: 0.4, roughness: 0.62 }),
      steel: P({
        color: '#d3d9df',
        metalness: 1,
        roughness: 0.3,
        normalMap: brushed.normalMap,
        normalScale: n(0.2),
        clearcoat: 0.2,
        clearcoatRoughness: 0.2,
      }),
      chrome: P({ color: '#eef2f6', metalness: 1, roughness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.08 }),
      brass: P({
        color: '#d4a24a',
        metalness: 1,
        roughness: 0.27,
        normalMap: brushed.normalMap,
        normalScale: n(0.25),
        clearcoat: 0.3,
        clearcoatRoughness: 0.18,
      }),
      brassKnurl: P({ color: '#cf9c45', metalness: 1, roughness: 0.32, normalMap: knurl, normalScale: n(0.9) }),
      steelKnurl: P({ color: '#c9cfd6', metalness: 1, roughness: 0.3, normalMap: knurl, normalScale: n(0.9) }),
      thread: P({ color: '#cdd3da', metalness: 1, roughness: 0.3, normalMap: threadNormal(), normalScale: n(1.1) }),
      rubber: P({
        color: '#1f2328',
        metalness: 0.02,
        roughness: 0.86,
        normalMap: gran.normalMap,
        normalScale: n(0.2),
      }),
      tyre: P({ color: '#25282d', metalness: 0, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
      acetal: P({ color: '#22252a', metalness: 0, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.25 }),
      plastic: P({ color: '#15181c', metalness: 0, roughness: 0.48, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
      paint: P({ color: '#1f4e8c', metalness: 0.35, roughness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.12 }),
      needle: P({
        color: '#dc2626',
        metalness: 0.2,
        roughness: 0.3,
        clearcoat: 0.8,
        clearcoatRoughness: 0.1,
        emissive: '#b91c1c',
        emissiveIntensity: 0.15,
      }),
      cord: P({ color: '#efe9dc', metalness: 0, roughness: 0.85, sheen: 0.5, sheenColor: '#ffffff' }),
      screw: P({ color: '#3b4148', metalness: 0.9, roughness: 0.35 }),
      sand: P({
        color: '#ffffff',
        map: sand.map,
        roughnessMap: sand.roughnessMap,
        normalMap: sand.normalMap,
        normalScale: n(1.1),
        metalness: 0,
        roughness: 1,
      }),
      dialFace: P({
        map: getDialTexture(DIAL_R, DIAL_IN, DIAL_OUT),
        metalness: 0.05,
        roughness: 0.38,
        clearcoat: 0.7,
        clearcoatRoughness: 0.1,
      }),
      nameplate: P({ map: getNameplateTexture(), metalness: 0.8, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.2 }),
      bubble: P({ map: getBubbleTexture(), color: '#d8dcd0', metalness: 0, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
      dimS: P({ color: '#d97706', metalness: 0.1, roughness: 0.4, emissive: '#b45309', emissiveIntensity: 0.3 }),
      dimH: P({ color: '#7c3aed', metalness: 0.1, roughness: 0.4, emissive: '#6d28d9', emissiveIntensity: 0.3 }),
    };
  }, []);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return mats;
}

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                     */
/* ------------------------------------------------------------------ */

function useGeo<T extends THREE.BufferGeometry>(make: () => T, deps: React.DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const g = useMemo(make, deps);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

/** Point-to-point cylinder. */
export const Bar: React.FC<{ a: V3; b: V3; r: number; material: THREE.Material; seg?: number; shadow?: boolean }> = ({
  a,
  b,
  r,
  material,
  seg = 12,
  shadow = true,
}) => {
  const { mid, len, quat } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(va);
    const l = Math.max(1e-4, d.length());
    return {
      mid: va.clone().addScaledVector(d, 0.5),
      len: l,
      quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a[0], a[1], a[2], b[0], b[1], b[2]]);
  return (
    <mesh position={mid} quaternion={quat} material={material} castShadow={shadow}>
      <cylinderGeometry args={[r, r, len, seg]} />
    </mesh>
  );
};

/** Threaded rod (constant pitch independent of length). */
export const ThreadedRod: React.FC<{ x: number; z: number; y0: number; y1: number; r: number; material: THREE.Material }> = ({
  x,
  z,
  y0,
  y1,
  r,
  material,
}) => {
  const len = Math.max(0.01, y1 - y0);
  const geo = useGeo(() => {
    const g = new THREE.CylinderGeometry(r, r, len, 20, 1, true);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (len / 0.022));
    return g;
  }, [len, r]);
  return <mesh geometry={geo} material={material} position={[x, (y0 + y1) / 2, z]} castShadow />;
};

/** Dimension line with cone arrowheads at both ends. */
export const DimensionLine: React.FC<{ a: V3; b: V3; material: THREE.Material }> = ({ a, b, material }) => {
  const { qa, qb } = useMemo(() => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    return {
      qb: new THREE.Quaternion().setFromUnitVectors(up, d),
      qa: new THREE.Quaternion().setFromUnitVectors(up, d.clone().negate()),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a[0], a[1], a[2], b[0], b[1], b[2]]);
  const AH = 0.075;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  if (len < 0.2) return null;
  const t = AH / len;
  const a2: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const b2: V3 = [b[0] - (b[0] - a[0]) * t, b[1] - (b[1] - a[1]) * t, b[2] - (b[2] - a[2]) * t];
  const ma: V3 = [(a[0] + a2[0]) / 2, (a[1] + a2[1]) / 2, (a[2] + a2[2]) / 2];
  const mb: V3 = [(b[0] + b2[0]) / 2, (b[1] + b2[1]) / 2, (b[2] + b2[2]) / 2];
  return (
    <group>
      <Bar a={a2} b={b2} r={0.008} material={material} shadow={false} />
      <mesh position={ma} quaternion={qa} material={material}>
        <coneGeometry args={[0.026, AH, 14]} />
      </mesh>
      <mesh position={mb} quaternion={qb} material={material}>
        <coneGeometry args={[0.026, AH, 14]} />
      </mesh>
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Base: levelling feet, spirit level                                   */
/* ------------------------------------------------------------------ */

export const LevelingFoot: React.FC<{ position: V3; m: InclineMats }> = ({ position, m }) => (
  <group position={position}>
    <mesh position={[0, 0.0125, 0]} material={m.rubber} castShadow receiveShadow>
      <cylinderGeometry args={[0.07, 0.078, 0.025, 24]} />
    </mesh>
    <mesh position={[0, 0.032, 0]} material={m.steel} castShadow>
      <sphereGeometry args={[0.028, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
    </mesh>
    <mesh position={[0, 0.06, 0]} material={m.thread} castShadow>
      <cylinderGeometry args={[0.018, 0.018, 0.06, 14]} />
    </mesh>
    <mesh position={[0, 0.066, 0]} material={m.brassKnurl} castShadow>
      <cylinderGeometry args={[0.05, 0.05, 0.03, 28]} />
    </mesh>
  </group>
);

export const SpiritLevel: React.FC<{ position: V3; m: InclineMats }> = ({ position, m }) => (
  <group position={position}>
    <mesh position={[0, 0.016, 0]} material={m.steel} castShadow>
      <cylinderGeometry args={[0.075, 0.08, 0.032, 32]} />
    </mesh>
    <mesh position={[0, 0.033, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.bubble}>
      <circleGeometry args={[0.058, 32]} />
    </mesh>
    <mesh position={[0, 0.034, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.chrome}>
      <torusGeometry args={[0.064, 0.008, 8, 36]} />
    </mesh>
  </group>
);

/* ------------------------------------------------------------------ */
/* Piano hinge + quadrant protractor (static part, base frame)          */
/* ------------------------------------------------------------------ */

const KNUCKLES = 9;
const KNUCKLE_R = 0.034;

export const HingeAndDial: React.FC<{ m: InclineMats }> = ({ m }) => {
  const dialGeo = useGeo(() => {
    const a0 = (-4 * Math.PI) / 180;
    const a1 = (100 * Math.PI) / 180;
    const s = new THREE.Shape();
    s.absarc(0, 0, DIAL_OUT, a0, a1, false);
    s.absarc(0, 0, DIAL_IN, a1, a0, true);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 96 });
  }, []);
  const seg = 0.98 / KNUCKLES;
  return (
    <group>
      {/* hinge mounting block + base leaf with countersunk screws */}
      <RoundedBox
        args={[0.3, AXIS_UP + 0.004, 1.0]}
        radius={0.012}
        smoothness={2}
        position={[-0.19, -AXIS_UP / 2 - 0.004 / 2 + 0.002, 0]}
        material={m.aluDark}
        castShadow
        receiveShadow
      />
      <mesh position={[-0.165, 0.004, 0]} material={m.steel} castShadow receiveShadow>
        <boxGeometry args={[0.27, 0.006, 0.97]} />
      </mesh>
      {[-0.36, -0.12, 0.12, 0.36].map((z) => (
        <mesh key={z} position={[-0.2, 0.008, z]} material={m.screw}>
          <cylinderGeometry args={[0.014, 0.014, 0.004, 14]} />
        </mesh>
      ))}
      {/* knuckles */}
      {Array.from({ length: KNUCKLES }, (_, i) => (
        <mesh
          key={i}
          position={[0, 0, -0.49 + seg * (i + 0.5)]}
          rotation={[Math.PI / 2, 0, 0]}
          material={i % 2 === 0 ? m.steel : m.aluSatin}
          castShadow
        >
          <cylinderGeometry args={[KNUCKLE_R, KNUCKLE_R, seg - 0.005, 24]} />
        </mesh>
      ))}
      <mesh position={[0, 0, -0.495]} rotation={[Math.PI / 2, 0, 0]} material={m.chrome}>
        <cylinderGeometry args={[0.016, 0.016, 0.012, 14]} />
      </mesh>

      {/* quadrant protractor dial on a strut + standoff, in front of the ramp */}
      <group position={[0, 0, 0.6]}>
        <mesh geometry={dialGeo} position={[0, 0, 0.012]} material={[m.dialFace, m.aluDark]} castShadow receiveShadow />
        <mesh position={[-0.08, (DIAL_OUT + 0.02 - AXIS_UP) / 2, 0.006]} material={m.aluDark} castShadow>
          <boxGeometry args={[0.04, DIAL_OUT + 0.02 + AXIS_UP, 0.012]} />
        </mesh>
        <mesh position={[0.405, (-AXIS_UP - 0.025) / 2, 0.006]} material={m.aluDark} castShadow>
          <boxGeometry args={[0.07, AXIS_UP - 0.025, 0.012]} />
        </mesh>
        {[0.2, 0.36].map((y) => (
          <mesh key={y} position={[-0.08, y, 0.015]} rotation={[Math.PI / 2, 0, 0]} material={m.screw}>
            <cylinderGeometry args={[0.011, 0.011, 0.006, 6]} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/** Parts of the hinge that turn with the ramp: leaf under the board, pin extension, needle. */
export const HingeMovingParts: React.FC<{ m: InclineMats }> = ({ m }) => (
  <group>
    <mesh position={[0.11, -BOARD_HALF_T - 0.003, 0]} material={m.steel} castShadow>
      <boxGeometry args={[0.2, 0.005, 0.97]} />
    </mesh>
    {/* pin through the dial centre */}
    <mesh position={[0, 0, 0.575]} rotation={[Math.PI / 2, 0, 0]} material={m.chrome}>
      <cylinderGeometry args={[0.012, 0.012, 0.17, 14]} />
    </mesh>
    {/* needle hub, tapered pointer and counterweight */}
    <mesh position={[0, 0, 0.636]} rotation={[Math.PI / 2, 0, 0]} material={m.brass} castShadow>
      <cylinderGeometry args={[0.028, 0.028, 0.02, 20]} />
    </mesh>
    <mesh position={[0, 0, 0.653]} rotation={[Math.PI / 2, 0, 0]} material={m.brassKnurl} castShadow>
      <cylinderGeometry args={[0.02, 0.02, 0.014, 18]} />
    </mesh>
    <mesh position={[0.245, 0, 0.637]} rotation={[0, 0, -Math.PI / 2]} material={m.needle} castShadow>
      <cylinderGeometry args={[0.003, 0.009, 0.44, 4]} />
    </mesh>
    <mesh position={[-0.055, 0, 0.637]} material={m.needle} castShadow>
      <boxGeometry args={[0.06, 0.022, 0.006]} />
    </mesh>
  </group>
);

/* ------------------------------------------------------------------ */
/* Screw-jack roller support (base frame)                               */
/* ------------------------------------------------------------------ */

export const JackSupport: React.FC<{ x: number; rollerY: number; m: InclineMats }> = ({ x, rollerY, m }) => {
  const footTop = DECK_TOP + 0.07;
  const yokeBase = rollerY - 0.1;
  const collarBot = yokeBase - 0.04;
  const tubeTop = Math.max(DECK_TOP + 0.27, collarBot - 0.045 - 0.44);
  const nutTop = tubeTop + 0.045;
  return (
    <group position={[x, 0, 0]}>
      {/* sliding foot in the centre T-slot with twin thumbscrews */}
      <RoundedBox args={[0.28, 0.07, 0.4]} radius={0.014} smoothness={2} position={[0, DECK_TOP + 0.035, 0]} material={m.aluDark} castShadow receiveShadow />
      {[-0.08, 0.08].map((dx) => (
        <group key={dx} position={[dx, DECK_TOP + 0.035, 0.2]}>
          <mesh position={[0, 0, 0.025]} rotation={[Math.PI / 2, 0, 0]} material={m.steel}>
            <cylinderGeometry args={[0.009, 0.009, 0.05, 10]} />
          </mesh>
          <mesh position={[0, 0, 0.06]} rotation={[Math.PI / 2, 0, 0]} material={m.brassKnurl} castShadow>
            <cylinderGeometry args={[0.028, 0.028, 0.03, 20]} />
          </mesh>
        </group>
      ))}
      {/* column tube with base flange and clamp collar */}
      <mesh position={[0, footTop + 0.012, 0]} material={m.aluDark} castShadow>
        <cylinderGeometry args={[0.075, 0.08, 0.024, 28]} />
      </mesh>
      <mesh position={[0, (footTop + tubeTop) / 2, 0]} material={m.aluDark} castShadow receiveShadow>
        <cylinderGeometry args={[0.05, 0.05, tubeTop - footTop, 28]} />
      </mesh>
      {/* knurled brass adjusting hand-wheel */}
      <mesh position={[0, tubeTop + 0.0225, 0]} material={m.brassKnurl} castShadow>
        <cylinderGeometry args={[0.085, 0.085, 0.045, 36]} />
      </mesh>
      <mesh position={[0, nutTop + 0.004, 0]} material={m.brass}>
        <cylinderGeometry args={[0.06, 0.07, 0.008, 28]} />
      </mesh>
      <ThreadedRod x={0} z={0} y0={nutTop} y1={collarBot + 0.01} r={0.026} material={m.thread} />
      {/* yoke */}
      <mesh position={[0, collarBot + 0.025, 0]} material={m.steel} castShadow>
        <cylinderGeometry args={[0.042, 0.042, 0.05, 20]} />
      </mesh>
      <RoundedBox args={[0.06, 0.04, 0.95]} radius={0.01} smoothness={2} position={[0, yokeBase + 0.02, 0]} material={m.steel} castShadow />
      {[-1, 1].map((s) => (
        <group key={s} position={[0, 0, s * 0.455]}>
          <mesh position={[0, (yokeBase + 0.04 + rollerY) / 2, 0]} material={m.steel} castShadow>
            <boxGeometry args={[0.044, rollerY - yokeBase - 0.04, 0.03]} />
          </mesh>
          <mesh position={[0, rollerY, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.steel} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 0.03, 18]} />
          </mesh>
          <mesh position={[0, rollerY, s * 0.024]} rotation={[Math.PI / 2, 0, 0]} material={m.chrome}>
            <cylinderGeometry args={[0.014, 0.014, 0.018, 6]} />
          </mesh>
        </group>
      ))}
      {/* acetal roller the ramp rests on */}
      <mesh position={[0, rollerY, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.acetal} castShadow receiveShadow>
        <cylinderGeometry args={[ROLLER_R, ROLLER_R, 0.86, 28]} />
      </mesh>
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Slotted masses                                                        */
/* ------------------------------------------------------------------ */

const DISC_R = 0.155;
export const DISC_T = 0.036;

function slottedDisc(t: number) {
  const R = DISC_R;
  const w = 0.022;
  const rh = 0.026;
  const p0 = Math.asin(w / R);
  const ps = Math.asin(w / rh);
  const s = new THREE.Shape();
  s.absarc(0, 0, R, p0, Math.PI * 2 - p0, false);
  s.lineTo(rh * Math.cos(ps), -w);
  s.absarc(0, 0, rh, Math.PI * 2 - ps, ps, true);
  s.lineTo(R * Math.cos(p0), w);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: t - 0.006,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 40,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.003, 0);
  return g;
}

/** Stack of 10 N slotted masses (+ one 5 N half disc) on a chrome hanger stem; base at y = 0. */
export const SlottedMassStack: React.FC<{ weightN: number; m: InclineMats }> = ({ weightN, m }) => {
  const full = useGeo(() => slottedDisc(DISC_T), []);
  const half = useGeo(() => slottedDisc(DISC_T / 2), []);
  const n10 = Math.floor(weightN / 10);
  const n5 = weightN - n10 * 10 >= 5 ? 1 : 0;
  const discs: { y: number; g: THREE.BufferGeometry; rot: number }[] = [];
  let y = 0.012;
  for (let i = 0; i < n10; i++) {
    discs.push({ y, g: full, rot: i % 2 === 0 ? 0.35 : 0.35 + Math.PI });
    y += DISC_T + 0.001;
  }
  if (n5) {
    discs.push({ y, g: half, rot: 0.35 + (n10 % 2) * Math.PI });
    y += DISC_T / 2 + 0.001;
  }
  const top = y;
  return (
    <group>
      {/* hanger base plate */}
      <mesh position={[0, 0.006, 0]} material={m.steel} castShadow receiveShadow>
        <cylinderGeometry args={[0.15, 0.155, 0.012, 40]} />
      </mesh>
      <mesh position={[0, (top + 0.07) / 2, 0]} material={m.chrome} castShadow>
        <cylinderGeometry args={[0.016, 0.016, top + 0.07, 14]} />
      </mesh>
      <mesh position={[0, top + 0.075, 0]} material={m.brassKnurl} castShadow>
        <cylinderGeometry args={[0.026, 0.026, 0.024, 18]} />
      </mesh>
      {discs.map((d, i) => (
        <mesh key={i} geometry={d.g} position={[0, d.y, 0]} rotation={[0, d.rot, 0]} material={m.brass} castShadow receiveShadow />
      ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Hall's carriage & friction sled (ramp frame, base at y = 0)           */
/* ------------------------------------------------------------------ */

function wheelTyreGeo() {
  const pts = [
    [0.036, -0.015],
    [0.049, -0.015],
    [0.054, -0.011],
    [0.056, 0],
    [0.054, 0.011],
    [0.049, 0.015],
    [0.036, 0.015],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 36);
  g.rotateX(Math.PI / 2);
  return g;
}

export const WHEEL_R = 0.056;

/** Front tow eye-bolt (ring in the yz plane) at height `eyeY` relative to the body base. */
const TowEye: React.FC<{ x: number; eyeY: number; dir: 1 | -1; baseY: number; m: InclineMats }> = ({ x, eyeY, dir, baseY, m }) => (
  <group>
    <mesh position={[x + dir * 0.008, (baseY + eyeY + 0.03) / 2, 0]} material={m.steel} castShadow>
      <boxGeometry args={[0.016, eyeY + 0.03 - baseY, 0.07]} />
    </mesh>
    <mesh position={[x + dir * 0.035, eyeY, 0]} rotation={[0, 0, Math.PI / 2]} material={m.chrome}>
      <cylinderGeometry args={[0.008, 0.008, 0.04, 10]} />
    </mesh>
    <mesh position={[x + dir * 0.07, eyeY, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.chrome} castShadow>
      <torusGeometry args={[0.02, 0.0065, 10, 22]} />
    </mesh>
  </group>
);

/** x offset (from carriage centre) of the tow-eye centre. */
export const TOW_EYE_X = 0.37;

export const HallsCarriage: React.FC<{ eyeY: number; weightN: number; m: InclineMats }> = ({ eyeY, weightN, m }) => {
  const tyre = useGeo(wheelTyreGeo, []);
  const bodyBot = 0.045;
  const bodyTop = 0.13;
  return (
    <group>
      {[-0.2, 0.2].map((wx) => (
        <group key={wx}>
          <mesh position={[wx, WHEEL_R, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.steel} castShadow>
            <cylinderGeometry args={[0.008, 0.008, 0.6, 10]} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s} position={[wx, WHEEL_R, s * 0.255]}>
              <mesh geometry={tyre} material={m.tyre} castShadow receiveShadow />
              <mesh rotation={[Math.PI / 2, 0, 0]} material={m.aluSatin} castShadow>
                <cylinderGeometry args={[0.037, 0.037, 0.026, 28]} />
              </mesh>
              {/* ball-bearing: outer race, ball ring, inner race */}
              <mesh position={[0, 0, s * 0.0135]} rotation={[Math.PI / 2, 0, 0]} material={m.chrome}>
                <torusGeometry args={[0.019, 0.004, 8, 24]} />
              </mesh>
              <mesh position={[0, 0, s * 0.014]} rotation={[Math.PI / 2, 0, 0]} material={m.plastic}>
                <cylinderGeometry args={[0.015, 0.015, 0.002, 18]} />
              </mesh>
              <mesh position={[0, 0, s * 0.017]} rotation={[Math.PI / 2, 0, 0]} material={m.chrome}>
                <cylinderGeometry args={[0.009, 0.009, 0.008, 6]} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      <RoundedBox
        args={[0.6, bodyTop - bodyBot, 0.42]}
        radius={0.02}
        smoothness={3}
        position={[0, (bodyTop + bodyBot) / 2, 0]}
        material={m.paint}
        castShadow
        receiveShadow
      />
      {/* brass tray with rim */}
      <mesh position={[0, bodyTop + 0.006, 0]} material={m.brass} castShadow receiveShadow>
        <boxGeometry args={[0.54, 0.012, 0.36]} />
      </mesh>
      {/* rubber buffers */}
      {[-1, 1].map((s) =>
        [-0.13, 0.13].map((z) => (
          <mesh key={`${s}${z}`} position={[s * 0.31, 0.09, z]} rotation={[0, 0, Math.PI / 2]} material={m.rubber} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 0.025, 14]} />
          </mesh>
        )),
      )}
      <TowEye x={0.3} eyeY={eyeY} dir={1} baseY={0.07} m={m} />
      <TowEye x={-0.3} eyeY={eyeY} dir={-1} baseY={0.07} m={m} />
      <group position={[0, bodyTop + 0.012, 0]}>
        <SlottedMassStack weightN={weightN} m={m} />
      </group>
    </group>
  );
};

export const FrictionSled: React.FC<{ eyeY: number; weightN: number; m: InclineMats }> = ({ eyeY, weightN, m }) => {
  const padT = 0.016;
  const bodyTop = 0.12;
  return (
    <group>
      {[-0.13, 0.13].map((z) => (
        <mesh key={z} position={[0, padT / 2, z]} material={m.rubber} castShadow receiveShadow>
          <boxGeometry args={[0.56, padT, 0.12]} />
        </mesh>
      ))}
      <RoundedBox
        args={[0.6, bodyTop - padT, 0.42]}
        radius={0.018}
        smoothness={3}
        position={[0, (bodyTop + padT) / 2 + 0.001, 0]}
        material={m.aluSatin}
        castShadow
        receiveShadow
      />
      {[-0.22, 0.22].map((x) =>
        [-0.15, 0.15].map((z) => (
          <mesh key={`${x}${z}`} position={[x, bodyTop + 0.003, z]} material={m.screw}>
            <cylinderGeometry args={[0.013, 0.013, 0.006, 6]} />
          </mesh>
        )),
      )}
      <TowEye x={0.3} eyeY={eyeY} dir={1} baseY={0.04} m={m} />
      <TowEye x={-0.3} eyeY={eyeY} dir={-1} baseY={0.04} m={m} />
      <group position={[0, bodyTop + 0.006, 0]}>
        <SlottedMassStack weightN={weightN} m={m} />
      </group>
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Clevis anchor post at the top of the ramp (ramp frame, board top)    */
/* ------------------------------------------------------------------ */

export const ClevisAnchor: React.FC<{ x: number; pinY: number; m: InclineMats }> = ({ x, pinY, m }) => {
  const base = BOARD_TOP;
  const plateTop = base + 0.016;
  return (
    <group position={[x, 0, 0]}>
      <RoundedBox args={[0.2, 0.016, 0.18]} radius={0.005} smoothness={2} position={[0, base + 0.008, 0]} material={m.steel} castShadow receiveShadow />
      {[-0.07, 0.07].map((dx) =>
        [-0.06, 0.06].map((dz) => (
          <mesh key={`${dx}${dz}`} position={[dx, plateTop + 0.002, dz]} material={m.screw}>
            <cylinderGeometry args={[0.011, 0.011, 0.004, 6]} />
          </mesh>
        )),
      )}
      {[-1, 1].map((s) => (
        <group key={s} position={[0, 0, s * 0.037]}>
          <mesh position={[0, (plateTop + pinY) / 2, 0]} material={m.steel} castShadow>
            <boxGeometry args={[0.07, pinY - plateTop, 0.02]} />
          </mesh>
          <mesh position={[0, pinY, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.steel} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 0.02, 24]} />
          </mesh>
          <mesh position={[0, pinY, s * 0.02]} rotation={[Math.PI / 2, 0, 0]} material={m.brassKnurl} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.016, 16]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, pinY, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.chrome}>
        <cylinderGeometry args={[0.013, 0.013, 0.09, 12]} />
      </mesh>
    </group>
  );
};
