import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Line } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { FACE_COLOR, SOLID, faceTypes, isLimas, limasN, type SolidId } from '../../math/solids';
import { useUi } from '../../store/uiStore';

/* ============================================================================
 * The five solids as light procedural meshes (PRD §5): kubus, balok, tabung,
 * kerucut, bola. Matte-satin colour, dark crisp edges (rusuk), optional
 * corner dots (titik sudut / puncak), face highlighting (sisi datar = blue,
 * sisi lengkung = orange), single face / edge / corner lighting for counting,
 * and an X-Ray mode that shows the back edges through the solid.
 *
 * Geometry helpers (solidDims, solidEdges, solidVertices) give the same
 * numbers to modules that animate counting or unfold nets.
 * ========================================================================== */

export const INK3 = '#2a2724';
export const LIT = '#facc15';

export interface Dims {
  /** width (x), height (y), depth (z) of the bounding box */
  w: number;
  h: number;
  d: number;
  /** radius for round solids */
  r: number;
}

/** Size of each solid at scale `size` (1 ≈ a 10 cm toy). */
export function solidDims(kind: SolidId, size = 1): Dims {
  switch (kind) {
    case 'kubus':
      return { w: size, h: size, d: size, r: 0 };
    case 'balok':
      return { w: 1.7 * size, h: 0.85 * size, d: size, r: 0 };
    case 'tabung':
      return { w: size, h: 1.2 * size, d: size, r: 0.5 * size };
    case 'kerucut':
      return { w: 1.1 * size, h: 1.25 * size, d: 1.1 * size, r: 0.55 * size };
    case 'limas_segitiga':
    case 'limas_segiempat':
    case 'limas_segilima':
    case 'limas_segienam':
      return { w: 1.2 * size, h: 1.15 * size, d: 1.2 * size, r: 0.62 * size };
    default:
      return { w: 1.1 * size, h: 1.1 * size, d: 1.1 * size, r: 0.55 * size };
  }
}

type V3 = [number, number, number];

/** Angle offset of a limas base so a side faces the viewer (+z) or a corner points to the back. */
const LIMAS_OFFSET: Record<number, number> = { 3: -Math.PI / 2, 4: Math.PI / 4, 5: -Math.PI / 2, 6: 0 };

/** Base corners of a limas (on y = -h/2), then the apex. */
export function limasPoints(kind: SolidId, size = 1): { base: V3[]; apex: V3 } {
  const n = isLimas(kind) ? limasN(kind) : 4;
  const { h, r } = solidDims(kind, size);
  const off = LIMAS_OFFSET[n] ?? 0;
  const base: V3[] = Array.from({ length: n }, (_, i) => {
    const a = off + (i / n) * Math.PI * 2;
    return [Math.cos(a) * r, -h / 2, Math.sin(a) * r];
  });
  return { base, apex: [0, h / 2, 0] };
}

/** A limas with one geometry group per face: the n triangles (group 0..n-1), then the base (group n). */
function limasGeometry(kind: SolidId, size: number): THREE.BufferGeometry {
  const { base, apex } = limasPoints(kind, size);
  const n = base.length;
  const pos: number[] = [];
  const g = new THREE.BufferGeometry();
  const v = (p: V3) => new THREE.Vector3(...p);
  const tri = (a: V3, b: V3, c: V3, outward: THREE.Vector3) => {
    const nrm = v(b).sub(v(a)).cross(v(c).sub(v(a)));
    const [p, q, r] = nrm.dot(outward) >= 0 ? [a, b, c] : [a, c, b];
    pos.push(...p, ...q, ...r);
  };
  for (let i = 0; i < n; i++) {
    const a = base[i];
    const b = base[(i + 1) % n];
    const mid = v(a).add(v(b)).multiplyScalar(0.5).setY(0);
    tri(a, b, apex, mid.normalize().add(new THREE.Vector3(0, 0.3, 0)));
    g.addGroup(i * 3, 3, i);
  }
  for (let i = 1; i < n - 1; i++) tri(base[0], base[i], base[i + 1], new THREE.Vector3(0, -1, 0));
  g.addGroup(n * 3, (n - 2) * 3, n);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Corner points (titik sudut) and apex (titik puncak), centred on the solid's middle. */
export function solidVertices(kind: SolidId, size = 1): V3[] {
  if (isLimas(kind)) {
    const { base, apex } = limasPoints(kind, size);
    return [...base, apex];
  }
  const { w, h, d } = solidDims(kind, size);
  if (kind === 'kubus' || kind === 'balok') {
    const out: V3[] = [];
    for (const y of [-h / 2, h / 2]) for (const [x, z] of [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]) out.push([x, y, z]);
    return out;
  }
  if (kind === 'kerucut') return [[0, h / 2, 0]];
  return [];
}

/** Edges (rusuk) as point lists: straight edges are 2 points, round edges are closed circles. A limas lists its base edges first, then the edges up to the apex. */
export function solidEdges(kind: SolidId, size = 1): V3[][] {
  if (isLimas(kind)) {
    const { base, apex } = limasPoints(kind, size);
    return [...base.map((p, i) => [p, base[(i + 1) % base.length]]), ...base.map((p) => [p, apex])];
  }
  const { h, r } = solidDims(kind, size);
  const circle = (y: number, rr: number): V3[] => Array.from({ length: 65 }, (_, i) => [Math.cos((i / 64) * Math.PI * 2) * rr, y, Math.sin((i / 64) * Math.PI * 2) * rr]);
  if (kind === 'kubus' || kind === 'balok') {
    const v = solidVertices(kind, size);
    const pairs = [
      [0, 1], [1, 2], [2, 3], [3, 0], // bottom
      [4, 5], [5, 6], [6, 7], [7, 4], // top
      [0, 4], [1, 5], [2, 6], [3, 7], // uprights
    ];
    return pairs.map(([a, b]) => [v[a], v[b]]);
  }
  if (kind === 'tabung') return [circle(-h / 2, r), circle(h / 2, r)];
  if (kind === 'kerucut') return [circle(-h / 2, r)];
  return [];
}

function geometryOf(kind: SolidId, size: number): THREE.BufferGeometry {
  if (isLimas(kind)) return limasGeometry(kind, size);
  const { w, h, d, r } = solidDims(kind, size);
  switch (kind) {
    case 'kubus':
    case 'balok':
      return new THREE.BoxGeometry(w, h, d);
    case 'tabung':
      return new THREE.CylinderGeometry(r, r, h, 64, 1);
    case 'kerucut':
      return new THREE.ConeGeometry(r, h, 64, 1);
    default:
      return new THREE.SphereGeometry(r, 64, 32);
  }
}

export interface SolidModelProps {
  kind: SolidId;
  size?: number;
  /** body colour (default: the solid's colour) */
  color?: string;
  /** colour flat faces blue and curved faces orange */
  showFaces?: boolean;
  /** light one face group (index in faceTypes order) */
  litFace?: number | null;
  /** per-face colour overrides (null keeps the body colour) */
  faceColors?: Array<string | null>;
  /** draw the edges (rusuk) */
  edges?: boolean;
  litEdge?: number | null;
  /** draw corner / apex dots */
  vertices?: boolean;
  litVertex?: number | null;
  /** see-through (default: the global X-Ray switch) */
  xray?: boolean;
  /** 'base': the solid stands on y = 0 at its origin; 'center': origin is its middle */
  anchor?: 'base' | 'center';
  position?: V3;
  rotation?: V3;
  opacity?: number;
  castShadow?: boolean;
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
}

export const SolidModel: React.FC<SolidModelProps> = ({
  kind,
  size = 1,
  color,
  showFaces = false,
  litFace = null,
  faceColors,
  edges = true,
  litEdge = null,
  vertices = false,
  litVertex = null,
  xray,
  anchor = 'base',
  position,
  rotation,
  opacity = 1,
  castShadow = true,
  onPointerDown,
  onClick,
}) => {
  const globalXray = useUi((s) => s.xray);
  const see = xray ?? globalXray;
  const geo = useMemo(() => geometryOf(kind, size), [kind, size]);
  const dims = solidDims(kind, size);
  const types = faceTypes(kind);
  const base = color ?? SOLID[kind].color;

  const mats = useMemo(
    () =>
      types.map((t, i) => {
        let c = base;
        if (showFaces) c = FACE_COLOR[t];
        if (faceColors?.[i]) c = faceColors[i]!;
        if (litFace === i) c = LIT;
        const transparent = see || opacity < 1;
        return new THREE.MeshStandardMaterial({
          color: c,
          roughness: 0.55,
          metalness: 0,
          transparent,
          opacity: see ? 0.3 * opacity : opacity,
          depthWrite: !transparent,
          side: see ? THREE.DoubleSide : THREE.FrontSide,
          emissive: litFace === i ? new THREE.Color(LIT).multiplyScalar(0.25) : new THREE.Color(0),
        });
      }),
    [types.join(), base, showFaces, faceColors?.join(), litFace, see, opacity], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const edgeList = useMemo(() => solidEdges(kind, size), [kind, size]);
  const vertList = useMemo(() => solidVertices(kind, size), [kind, size]);
  const lift = anchor === 'base' ? dims.h / 2 : 0;
  const lw = Math.max(1.5, 3 * Math.min(1.4, size));

  return (
    <group position={position} rotation={rotation}>
      <group position={[0, lift, 0]}>
        {/* three's ConeGeometry puts its base cap in material group 2 (no top cap), so kerucut maps group 2 to the base material */}
        <mesh geometry={geo} material={mats.length === 1 ? mats[0] : kind === 'kerucut' ? [mats[0], mats[1], mats[1]] : mats} castShadow={castShadow && !see} receiveShadow onPointerDown={onPointerDown} onClick={onClick} />
        {edges &&
          edgeList.map((pts, i) => (
            <Line
              key={i}
              points={pts}
              color={litEdge === i ? LIT : INK3}
              lineWidth={litEdge === i ? lw * 2.6 : lw}
              transparent
              opacity={opacity}
              depthTest={!see}
              dashed={false}
            />
          ))}
        {vertices &&
          vertList.map((p, i) => (
            <mesh key={i} position={p}>
              <sphereGeometry args={[litVertex === i ? 0.085 * Math.max(1, size) : 0.05 * Math.max(1, size), 20, 12]} />
              <meshStandardMaterial color={litVertex === i ? '#e11d48' : '#ffffff'} emissive={litVertex === i ? '#e11d48' : '#000000'} emissiveIntensity={0.4} depthTest={!see} transparent />
            </mesh>
          ))}
      </group>
    </group>
  );
};

/** A flat shape as a thin paper card lying in 3D (for 2D vs 3D comparisons). */
export const FlatCard3D: React.FC<{ shape: 'persegi' | 'persegi_panjang' | 'lingkaran' | 'segitiga'; size?: number; color?: string; position?: V3; rotation?: V3; thickness?: number }> = ({ shape, size = 1, color = '#ffffff', position, rotation, thickness = 0.01 }) => {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    if (shape === 'lingkaran') s.absarc(0, 0, 0.55 * size, 0, Math.PI * 2, false);
    else if (shape === 'segitiga') {
      s.moveTo(-0.55 * size, -0.62 * size);
      s.lineTo(0.55 * size, -0.62 * size);
      s.lineTo(0, 0.62 * size);
      s.closePath();
    } else {
      const w = shape === 'persegi' ? size : 1.7 * size;
      const h = shape === 'persegi' ? size : 0.85 * size;
      s.moveTo(-w / 2, -h / 2);
      s.lineTo(w / 2, -h / 2);
      s.lineTo(w / 2, h / 2);
      s.lineTo(-w / 2, h / 2);
      s.closePath();
    }
    return new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false, curveSegments: 64 });
  }, [shape, size, thickness]);
  const edge = useMemo(() => new THREE.EdgesGeometry(geo, 30), [geo]);
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      <lineSegments geometry={edge}>
        <lineBasicMaterial color={INK3} />
      </lineSegments>
    </group>
  );
};
