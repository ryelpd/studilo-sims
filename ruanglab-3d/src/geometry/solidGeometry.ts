import * as THREE from 'three';
import { BaseSides, SolidDims, SolidType, polyCircumR } from '../math/solidEngine';

export const WORLD_PER_CM = 0.32;

export type FaceRole = 'alas' | 'tutup' | 'tegak';

export interface PolyFace {
  indices: number[];
  role: FaceRole;
  label: string;
}

export interface PolyhedronData {
  vertices: THREE.Vector3[];
  labels: string[];
  faces: PolyFace[];
  edges: [number, number][];
}

const VERTEX_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWX';

/**
 * Builds clean 3D world-space vertices, faces, and unique edges for Kubus, Balok, Prisma, and Limas.
 * Base rests flush on y = 0, centered around x = 0, z = 0.
 */
export function buildPolyhedron(
  solid: Extract<SolidType, 'kubus' | 'balok' | 'prisma' | 'limas'>,
  dims: SolidDims,
  n: BaseSides,
  scale = WORLD_PER_CM,
): PolyhedronData {
  const vertices: THREE.Vector3[] = [];
  const labels: string[] = [];
  const faces: PolyFace[] = [];

  if (solid === 'kubus' || solid === 'balok') {
    const p = (solid === 'kubus' ? dims.s : dims.p) * scale;
    const l = (solid === 'kubus' ? dims.s : dims.l) * scale;
    const t = (solid === 'kubus' ? dims.s : dims.t) * scale;

    // Bottom: A(-,-z?) wait: A(-p/2, 0, +l/2) front-left, B(+p/2, 0, +l/2) front-right,
    // C(+p/2, 0, -l/2) back-right, D(-p/2, 0, -l/2) back-left
    vertices.push(
      new THREE.Vector3(-p / 2, 0, l / 2), // 0 A
      new THREE.Vector3(p / 2, 0, l / 2), // 1 B
      new THREE.Vector3(p / 2, 0, -l / 2), // 2 C
      new THREE.Vector3(-p / 2, 0, -l / 2), // 3 D
      new THREE.Vector3(-p / 2, t, l / 2), // 4 E
      new THREE.Vector3(p / 2, t, l / 2), // 5 F
      new THREE.Vector3(p / 2, t, -l / 2), // 6 G
      new THREE.Vector3(-p / 2, t, -l / 2), // 7 H
    );
    labels.push('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H');

    faces.push(
      { indices: [0, 3, 2, 1], role: 'alas', label: 'Alas ABCD' },
      { indices: [4, 5, 6, 7], role: 'tutup', label: 'Tutup EFGH' },
      { indices: [0, 1, 5, 4], role: 'tegak', label: 'Depan ABFE' },
      { indices: [2, 3, 7, 6], role: 'tegak', label: 'Belakang CDHG' },
      { indices: [1, 2, 6, 5], role: 'tegak', label: 'Kanan BCGF' },
      { indices: [3, 0, 4, 7], role: 'tegak', label: 'Kiri ADHE' },
    );
  } else {
    const a = dims.a * scale;
    const t = dims.t * scale;
    const R = polyCircumR(n, a);

    // Base vertices arranged so edge (0 -> 1) sits squarely at the front (+z)
    for (let i = 0; i < n; i++) {
      const theta = -Math.PI / 2 - Math.PI / n + (i * Math.PI * 2) / n;
      vertices.push(new THREE.Vector3(R * Math.cos(theta), 0, -R * Math.sin(theta)));
      labels.push(VERTEX_LETTERS[i]);
    }

    if (solid === 'prisma') {
      for (let i = 0; i < n; i++) {
        const b = vertices[i];
        vertices.push(new THREE.Vector3(b.x, t, b.z));
        labels.push(VERTEX_LETTERS[n + i]);
      }

      const baseIdx = Array.from({ length: n }, (_, i) => i).reverse();
      const topIdx = Array.from({ length: n }, (_, i) => n + i);
      faces.push({ indices: baseIdx, role: 'alas', label: 'Alas' });
      faces.push({ indices: topIdx, role: 'tutup', label: 'Tutup' });

      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        faces.push({
          indices: [i, next, n + next, n + i],
          role: 'tegak',
          label: `Tegak ${i + 1}`,
        });
      }
    } else {
      // Limas
      vertices.push(new THREE.Vector3(0, t, 0));
      labels.push('T');
      const apexIdx = n;
      const baseIdx = Array.from({ length: n }, (_, i) => i).reverse();
      faces.push({ indices: baseIdx, role: 'alas', label: 'Alas' });

      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        faces.push({
          indices: [i, next, apexIdx],
          role: 'tegak',
          label: `Tegak ${i + 1}`,
        });
      }
    }
  }

  // Extract unique edges from all faces
  const edgeSet = new Set<string>();
  const edges: [number, number][] = [];
  for (const f of faces) {
    const m = f.indices.length;
    for (let i = 0; i < m; i++) {
      const u = f.indices[i];
      const v = f.indices[(i + 1) % m];
      const a = Math.min(u, v);
      const b = Math.max(u, v);
      const key = `${a}-${b}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edges.push([a, b]);
      }
    }
  }

  return { vertices, labels, faces, edges };
}
