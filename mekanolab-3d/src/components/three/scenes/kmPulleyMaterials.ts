import * as THREE from 'three';
import { getBrushedMetalMaps, getGranularMaps, getMachinedBrassMaps } from '../pbr/textures';
import { CORD_PITCH, CORD_R, ROPE_PITCH, ROPE_R } from './kmPulleyLayout';

/* ============================================================================
 * Lab KM 4C — shared PBR materials and the braided-rope kit (no JSX, so the
 * component module stays Fast-Refresh friendly).
 * ========================================================================== */

/* ----------------------------------------------------------- materials -- */

type MatKey =
  | 'alu'
  | 'aluDark'
  | 'turned'
  | 'zinc'
  | 'bright'
  | 'oxide'
  | 'rubber'
  | 'blue'
  | 'graphite'
  | 'yellow'
  | 'brass'
  | 'plate'
  | 'plastic'
  | 'anodRed'
  | 'ferrule'
  | 'enamel';
let MATS: Record<MatKey, THREE.MeshPhysicalMaterial> | null = null;

export function kmMats() {
  if (MATS) return MATS;
  const brushed = getBrushedMetalMaps([1, 6]);
  const turned = getBrushedMetalMaps([2, 1]);
  const brass = getMachinedBrassMaps([1, 3]);
  const powder = getGranularMaps('#808080', 0.14, [3, 3]);
  const P = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
  MATS = {
    // satin clear-anodised extrusion: brushed streaks along the profile
    alu: P({
      color: '#c2c8cf',
      metalness: 0.85,
      roughness: 0.36,
      roughnessMap: brushed.roughnessMap,
      normalMap: brushed.normalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      clearcoat: 0.12,
      clearcoatRoughness: 0.3,
      envMapIntensity: 1.4,
    }),
    aluDark: P({ color: '#8d959f', metalness: 0.8, roughness: 0.42, clearcoat: 0.1, clearcoatRoughness: 0.4 }),
    turned: P({
      color: '#dde1e6',
      metalness: 0.9,
      roughness: 0.27,
      normalMap: turned.normalMap,
      normalScale: new THREE.Vector2(0.1, 0.1),
      clearcoat: 0.25,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.7,
    }),
    zinc: P({ color: '#c6ccd3', metalness: 0.88, roughness: 0.3, clearcoat: 0.15, clearcoatRoughness: 0.3, envMapIntensity: 1.5 }),
    bright: P({ color: '#e6e9ee', metalness: 0.95, roughness: 0.16, envMapIntensity: 1.7 }),
    oxide: P({ color: '#2a2e34', metalness: 0.7, roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
    rubber: P({ color: '#141619', metalness: 0, roughness: 0.78 }),
    // textured powder coat on cheek plates
    blue: P({
      color: '#1e4c86',
      metalness: 0.15,
      roughness: 0.46,
      normalMap: powder.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      clearcoat: 0.45,
      clearcoatRoughness: 0.3,
    }),
    graphite: P({
      color: '#363c44',
      metalness: 0.2,
      roughness: 0.55,
      normalMap: powder.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
      clearcoat: 0.3,
      clearcoatRoughness: 0.4,
    }),
    // yellow-passivated zinc plating (hooks)
    yellow: P({ color: '#d6a62c', metalness: 0.75, roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 1.4 }),
    brass: P({
      map: brass.map,
      roughnessMap: brass.roughnessMap,
      normalMap: brass.normalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      color: '#e6c07a',
      metalness: 0.95,
      roughness: 0.32,
      clearcoat: 0.2,
      clearcoatRoughness: 0.25,
      envMapIntensity: 1.5,
    }),
    // brushed brass nameplate
    plate: P({
      color: '#cfa654',
      metalness: 0.92,
      roughness: 0.3,
      roughnessMap: brushed.roughnessMap,
      normalMap: brushed.normalMap,
      normalScale: new THREE.Vector2(0.08, 0.08),
      clearcoat: 0.5,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.4,
    }),
    plastic: P({ color: '#1a1c1f', metalness: 0, roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.5 }),
    anodRed: P({ color: '#b3261e', metalness: 0.55, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    ferrule: P({ color: '#b9bec5', metalness: 0.85, roughness: 0.4, envMapIntensity: 1.3 }),
    enamel: P({ color: '#f4f2ea', metalness: 0, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
  };
  return MATS;
}

/* ------------------------------------------------------- braided rope -- */

function heightToNormalCanvas(height: Float32Array, size: number, strength: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const h = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
      const dy = h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
      const nx = -dx * strength;
      const ny = dy * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * Diamond-braided polyester: 2 x 4 carriers interlaced 1-over-1, multi-yarn carriers,
 * one blue tracer. Tile = full circumference (u) x one braid pitch (v), seamless.
 */
let BRAID: { map: THREE.CanvasTexture; normal: THREE.CanvasTexture; rough: THREE.CanvasTexture } | null = null;
function braidMaps() {
  if (BRAID) return BRAID;
  const size = 256;
  const N = 4;
  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const height = new Float32Array(size * size);
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  };
  const c = mk();
  const r = mk();
  const ctx = c.getContext('2d')!;
  const rctx = r.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const rimg = rctx.createImageData(size, size);
  const base = [240, 236, 224];
  const tracer = [32, 86, 168];
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = (px + 0.5) / size;
      const v = (py + 0.5) / size;
      const a = (u - v) * N;
      const b = (u + v) * N;
      const ca = Math.floor(a);
      const cb = Math.floor(b);
      const fa = a - ca;
      const fb = b - cb;
      const topA = ((ca + cb) & 1) === 0;
      const across = topA ? fa : fb;
      const along = topA ? fb : fa;
      const bulge = Math.pow(Math.sin(Math.PI * across), 0.55);
      const dive = 0.5 + 0.5 * Math.sin(Math.PI * along);
      const yarn = 0.84 + 0.16 * Math.abs(Math.sin(Math.PI * across * 3));
      const hgt = bulge * dive * yarn;
      height[py * size + px] = hgt;
      const isTracer = topA && ((ca % N) + N) % N === 0;
      const col = isTracer ? tracer : base;
      const shade = 0.45 + 0.55 * hgt + (rand() - 0.5) * 0.07;
      const i = (py * size + px) * 4;
      img.data[i] = Math.min(255, col[0] * shade);
      img.data[i + 1] = Math.min(255, col[1] * shade);
      img.data[i + 2] = Math.min(255, col[2] * shade);
      img.data[i + 3] = 255;
      // valleys between carriers are duller than the crowns
      const rv = Math.round(255 * (0.95 - 0.22 * hgt));
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = rv;
      rimg.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const normal = new THREE.CanvasTexture(heightToNormalCanvas(height, size, 2.4));
  const rough = new THREE.CanvasTexture(r);
  for (const t of [map, normal, rough]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
  }
  BRAID = { map, normal, rough };
  return BRAID;
}

/** Per-piece rope material with its own texture transform, so the braid travels with the rope. */
export class RopeMat {
  readonly material: THREE.MeshPhysicalMaterial;
  private readonly maps: THREE.Texture[];
  private readonly pitch: number;
  constructor(pitch: number) {
    this.pitch = pitch;
    const src = braidMaps();
    const map = src.map.clone();
    const normal = src.normal.clone();
    const rough = src.rough.clone();
    this.maps = [map, normal, rough];
    this.material = new THREE.MeshPhysicalMaterial({
      map,
      normalMap: normal,
      roughnessMap: rough,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.85,
      metalness: 0,
      sheen: 0.6,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color('#fff8ec'),
      envMapIntensity: 0.85,
    });
  }
  /** Map rope coordinate u0 (uv.y = 0) .. u1 (uv.y = 1) onto the piece. */
  span(u0: number, u1: number) {
    for (const t of this.maps) {
      t.offset.y = u0 / this.pitch;
      t.repeat.y = (u1 - u0) / this.pitch;
    }
  }
  dispose() {
    this.maps.forEach((t) => t.dispose());
    this.material.dispose();
  }
}

/** Swap torus uvs so v runs along the rope and u around it (like a cylinder). */
export function swapUV<T extends THREE.BufferGeometry>(g: T) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    uv.setXY(i, uv.getY(i), u);
  }
  uv.needsUpdate = true;
  return g;
}

export interface RopePiece {
  mesh: THREE.Mesh;
  mat: RopeMat;
}

/** Rope kit: unit-length vertical strands (scaled per frame), half-turn arcs per sheave, one tie-off cord. */
export function makeRopeKit(nStrands: number, arcs: { R: number; half: 'top' | 'bottom' }[]) {
  const strandGeo = new THREE.CylinderGeometry(ROPE_R, ROPE_R, 1, 14, 1, true);
  const cordGeo = new THREE.CylinderGeometry(CORD_R, CORD_R, 1, 10, 1, true);
  const geos: THREE.BufferGeometry[] = [strandGeo, cordGeo];
  const make = (geo: THREE.BufferGeometry, pitch: number): RopePiece => {
    const mat = new RopeMat(pitch);
    const mesh = new THREE.Mesh(geo, mat.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return { mesh, mat };
  };
  const strands = Array.from({ length: nStrands }, () => make(strandGeo, ROPE_PITCH));
  const arcPieces = arcs.map((a) => {
    const g = swapUV(new THREE.TorusGeometry(a.R, ROPE_R, 10, 48, Math.PI));
    geos.push(g);
    const p = make(g, ROPE_PITCH);
    if (a.half === 'bottom') p.mesh.rotation.z = Math.PI;
    return p;
  });
  const cord = make(cordGeo, CORD_PITCH);
  return {
    strands,
    arcs: arcPieces,
    cord,
    dispose() {
      [...strands, ...arcPieces, cord].forEach((p) => p.mat.dispose());
      geos.forEach((g) => g.dispose());
    },
  };
}
export type RopeKit = ReturnType<typeof makeRopeKit>;

/** Vertical run between yBot and yTop with rope coordinate uBot..uTop. */
export function setStrand(p: RopePiece, x: number, yBot: number, yTop: number, uBot: number, uTop: number) {
  const len = Math.max(0.01, yTop - yBot);
  p.mesh.position.set(x, (yBot + yTop) / 2, 0);
  p.mesh.scale.set(1, len, 1);
  p.mat.span(uBot, uTop);
}
