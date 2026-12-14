import * as THREE from 'three';
import { TILE } from '../../textures';
import { fbm } from '../../soil/noise';
import type { ScenarioId } from '../../../../science/conservation';

/* ============================================================================
 * Heightmap of the Modul 4 land plot (a cut-away diorama block).
 *  - lereng: a 18° slope (left high → right low) that morphs into 4 bench
 *    terraces with a bund (guludan) at each downhill lip; rills when eroding
 *  - tandus / halaman: nearly flat ground with shallow hollows where puddles form
 *  - drainase carves a grassed swale along z near the lower edge
 * ========================================================================== */

export const PLOT_W = 9;
export const PLOT_D = 4.6;
export const HALF_W = PLOT_W / 2;
export const HALF_D = PLOT_D / 2;
export const SLOPE_TAN = 0.32;
const LERENG_Y0 = 2.45;
export const FLAT_Y = 1.45;
export const DRAIN_X = 3.7;
export const BENCHES = 4;
const BW = PLOT_W / BENCHES;

export interface Shape {
  scenario: ScenarioId;
  /** 0 slope → 1 terraces */
  terr: number;
  /** 0 → 1 drainage channel depth */
  drain: number;
  /** rill depth (world units) */
  rill: number;
  /** topsoil (A) thickness, world units */
  aThick: number;
  /** 0–1 how much thinner the topsoil is at the top of the slope (erosion) */
  erodeUp: number;
}

export interface Puddle {
  x: number;
  z: number;
  r: number;
}

export const PUDDLES: Record<ScenarioId, Puddle[]> = {
  lereng: [],
  tandus: [
    { x: -1.4, z: 0.5, r: 0.85 },
    { x: 1.5, z: -0.8, r: 0.65 },
    { x: 0.4, z: 1.25, r: 0.5 },
  ],
  halaman: [
    { x: -0.5, z: 0.35, r: 1.0 },
    { x: 2.0, z: -0.65, r: 0.72 },
    { x: -2.7, z: -0.95, r: 0.55 },
    { x: 1.15, z: 1.35, r: 0.45 },
  ],
};

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

export const slopeY = (x: number) => LERENG_Y0 - x * SLOPE_TAN;
const benchY = (k: number) => slopeY(-HALF_W + (k + 0.5) * BW);

/** bench index and fraction along it (0 uphill edge → 1 downhill edge) */
export function benchAt(x: number) {
  const u = Math.min(BENCHES - 1e-6, Math.max(0, (x + HALF_W) / BW));
  const i = Math.floor(u);
  return { i, f: u - i };
}

export function terraceY(x: number) {
  const { i, f } = benchAt(x);
  const lip = 0.075 * Math.exp(-(((f - 0.79) / 0.035) ** 2));
  const inward = -0.04 * (1 - f); // benches lean slightly into the hill
  if (f < 0.84) return benchY(i) + lip + inward;
  return THREE.MathUtils.lerp(benchY(i), benchY(i + 1), smooth((f - 0.84) / 0.16)) + lip;
}

function rills(x: number, z: number) {
  const along = Math.cos(z * 6.5 + fbm(x * 0.45, 3.3, 21) * 1.6);
  const edge = smooth((HALF_D - Math.abs(z)) / 0.4) * smooth((HALF_W - Math.abs(x)) / 0.6);
  return Math.pow(Math.max(0, along), 10) * edge;
}

/** Land surface height at (x, z). */
export function surfaceY(s: Shape, x: number, z: number) {
  let y: number;
  if (s.scenario === 'lereng') {
    const base = THREE.MathUtils.lerp(slopeY(x), terraceY(x), s.terr);
    y = base + 0.05 * fbm(x * 0.7, z * 0.7, 4) * (1 - 0.6 * s.terr) - s.rill * (1 - s.terr) * rills(x, z);
  } else {
    y = FLAT_Y + 0.035 * fbm(x * 0.6, z * 0.6, 11);
    for (const p of PUDDLES[s.scenario]) {
      const d2 = ((x - p.x) ** 2 + (z - p.z) ** 2) / (p.r * p.r);
      y -= 0.075 * Math.exp(-d2 * 1.6);
    }
  }
  y += 0.015 * fbm(x * 2.3, z * 2.3, 5);
  if (s.drain > 0) y -= 0.17 * s.drain * Math.exp(-(((x - DRAIN_X) / 0.2) ** 2));
  return y;
}

/** Bottom of the topsoil (A horizon). */
export function aBottomY(s: Shape, x: number, z: number) {
  const top = surfaceY(s, x, z);
  const upFrac = s.scenario === 'lereng' ? (HALF_W - x) / PLOT_W : 0; // 1 at top of slope
  const t = s.aThick * (1 - s.erodeUp * 0.6 * upFrac) + 0.04 * fbm(x * 0.9, z * 0.9, 17);
  return top - Math.max(0.06, t);
}

export function bBottomY(s: Shape, x: number, z: number) {
  const a = aBottomY(s, x, z);
  return Math.max(0.12, a - 0.7 - 0.08 * fbm(x * 0.6 + 4, z * 0.6, 23));
}

/** Key that changes only when the geometry needs a rebuild. */
export function shapeKey(s: Shape) {
  return `${s.scenario}|${s.terr.toFixed(3)}|${s.drain.toFixed(3)}|${s.rill.toFixed(3)}|${s.aThick.toFixed(2)}|${s.erodeUp.toFixed(2)}`;
}

/** Top-surface grid (shared by all overlay skins) with world-space UVs. */
export function surfaceGeometry(s: Shape, segX = 120, segZ = 46, lift = 0) {
  const g = new THREE.PlaneGeometry(PLOT_W, PLOT_D, segX, segZ);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, surfaceY(s, x, z) + lift);
    uv.setXY(i, (x + 100) / TILE, (z + 100) / TILE);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}
