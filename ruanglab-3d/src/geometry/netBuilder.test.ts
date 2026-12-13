import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BaseSides, SolidDims } from '../math/solidEngine';
import { WORLD_PER_CM } from './solidGeometry';
import { evaluateFaceWorldTransform, getNets } from './netBuilder';

const DIMS: SolidDims = { s: 4, p: 6, l: 4, t: 5, a: 4, r: 3 };

function faceWorldCentroid(face: ReturnType<typeof getNets>[0]['faces'][0], all: ReturnType<typeof getNets>[0]['faces'], u: number) {
  const mat = evaluateFaceWorldTransform(face, all, u);
  const c = new THREE.Vector3();
  for (const v of face.poly) {
    c.add(new THREE.Vector3(v.x, 0, v.y).applyMatrix4(mat));
  }
  return c.divideScalar(face.poly.length);
}

describe('netBuilder — Exact 3D Hinge-Tree Fold Closure', () => {
  it('folds all 3 valid Balok nets cleanly into distinct non-overlapping faces at u = 0', () => {
    const patterns = getNets('balok', DIMS, 4);
    const validPatterns = patterns.filter((p) => p.valid);
    expect(validPatterns).toHaveLength(3);

    for (const pat of validPatterns) {
      expect(pat.faces).toHaveLength(6);
      const centroids = pat.faces.map((f) => faceWorldCentroid(f, pat.faces, 0));

      // All 6 face centroids must be distinct in 3D space (dist > 0.2)
      for (let i = 0; i < centroids.length; i++) {
        for (let j = i + 1; j < centroids.length; j++) {
          expect(centroids[i].distanceTo(centroids[j])).toBeGreaterThan(0.2);
        }
      }

      // Tutup face centroid must sit strictly at y = t * WORLD_PER_CM!
      const tutup = pat.faces.find((f) => f.id === 'tutup')!;
      const tutupCenter = faceWorldCentroid(tutup, pat.faces, 0);
      expect(tutupCenter.y).toBeCloseTo(DIMS.t * WORLD_PER_CM, 4);
    }
  });

  it('proves invalid 2x3 pattern causes two side faces to collide onto the exact same wall at u = 0', () => {
    const patterns = getNets('kubus', DIMS, 4);
    const inv = patterns.find((p) => !p.valid)!;
    expect(inv.faces).toHaveLength(6);
    const leftC = faceWorldCentroid(inv.faces.find((f) => f.id === 'kiri')!, inv.faces, 0);
    const overlapLeftC = faceWorldCentroid(inv.faces.find((f) => f.id === 'tumpuk_kiri')!, inv.faces, 0);
    expect(leftC.distanceTo(overlapLeftC)).toBeLessThan(1e-4);
  });

  it('folds Prisma (bunga & pita) and Limas nets cleanly for n = 3..6', () => {
    for (const n of [3, 4, 5, 6] as BaseSides[]) {
      const prismaPatterns = getNets('prisma', DIMS, n);
      for (const pat of prismaPatterns) {
        expect(pat.faces).toHaveLength(n + 2);
        const tutup = pat.faces.find((f) => f.id === 'tutup')!;
        const c = faceWorldCentroid(tutup, pat.faces, 0);
        expect(c.y).toBeCloseTo(DIMS.t * WORLD_PER_CM, 3);
      }

      const limasPatterns = getNets('limas', DIMS, n);
      expect(limasPatterns[0].faces).toHaveLength(n + 1);
      // Every lateral triangle's apex (vertex index 2) must meet at (0, t*WORLD_PER_CM, 0) at u=0!
      const tris = limasPatterns[0].faces.filter((f) => f.role === 'tegak');
      for (const tri of tris) {
        const mat = evaluateFaceWorldTransform(tri, limasPatterns[0].faces, 0);
        const apexFlat = tri.poly[2];
        const apexWorld = new THREE.Vector3(apexFlat.x, 0, apexFlat.y).applyMatrix4(mat);
        expect(apexWorld.x).toBeCloseTo(0, 3);
        expect(apexWorld.y).toBeCloseTo(DIMS.t * WORLD_PER_CM, 3);
        expect(apexWorld.z).toBeCloseTo(0, 3);
      }
    }
  });
});
