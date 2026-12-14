import { describe, expect, it } from 'vitest';
import {
  P,
  angleAt,
  apexASA,
  apexHL,
  apexSAS,
  apexSSS,
  apexesSSA,
  bestCorrespondence,
  circleCircle,
  compareCorresponding,
  dist,
  quadProperties,
  reflect,
  rigidFit,
  rigidPose,
  rotate,
} from './geom';

const D = P(0, 0);
const E = P(6, 0);

describe('triangle constructions', () => {
  it('SSS apex matches the given sides on the chosen side', () => {
    const F = apexSSS(D, E, 5, 4, 1)!;
    expect(dist(D, F)).toBeCloseTo(5);
    expect(dist(E, F)).toBeCloseTo(4);
    expect(F.y).toBeGreaterThan(0);
    expect(apexSSS(D, E, 5, 4, -1)!.y).toBeLessThan(0);
    expect(apexSSS(D, E, 1, 1)).toBeNull();
  });

  it('SAS and ASA reproduce angles', () => {
    const F = apexSAS(D, E, 50, 4);
    expect(angleAt(E, D, F)).toBeCloseTo(50);
    expect(dist(D, F)).toBeCloseTo(4);
    const G = apexASA(D, E, 40, 70)!;
    expect(angleAt(E, D, G)).toBeCloseTo(40);
    expect(angleAt(D, E, G)).toBeCloseTo(70);
    expect(apexASA(D, E, 100, 90)).toBeNull();
  });

  it('SSA gives the ambiguous two triangles', () => {
    const two = apexesSSA(D, E, 30, 4);
    expect(two).toHaveLength(2);
    two.forEach((F) => expect(dist(E, F)).toBeCloseTo(4));
    expect(apexesSSA(D, E, 30, 3)).toHaveLength(1); // tangent: a = c·sin α
    expect(apexesSSA(D, E, 30, 2)).toHaveLength(0);
    expect(apexesSSA(D, E, 30, 7)).toHaveLength(1); // a > c: one solution
  });

  it('HL builds a right triangle', () => {
    const F = apexHL(D, E, 10)!;
    expect(angleAt(E, D, F)).toBeCloseTo(90);
    expect(dist(E, F)).toBeCloseTo(10);
  });

  it('circle intersections are symmetric', () => {
    expect(circleCircle(P(0, 0), 5, P(8, 0), 5)).toHaveLength(2);
    expect(circleCircle(P(0, 0), 4, P(8, 0), 4)).toHaveLength(1);
  });
});

describe('congruence & rigid motion', () => {
  const ABC = [P(0, 0), P(6, 0), P(2, 4)];
  const moved = ABC.map((p) => rotate(p, 73, P(1, 1))).map((p) => ({ x: p.x + 9, y: p.y - 2 }));
  const mirrored = ABC.map((p) => reflect(p, P(10, 0), P(10, 1)));

  it('fits a rotation + translation', () => {
    const fit = rigidFit(moved, ABC);
    expect(fit.flip).toBe(false);
    expect(fit.residual).toBeLessThan(1e-9);
    rigidPose(moved, fit, 1).pts.forEach((p, i) => {
      expect(p.x).toBeCloseTo(ABC[i].x);
      expect(p.y).toBeCloseTo(ABC[i].y);
    });
  });

  it('fits a mirror image with a flip', () => {
    const fit = rigidFit(mirrored, ABC);
    expect(fit.flip).toBe(true);
    rigidPose(mirrored, fit, 1).pts.forEach((p, i) => {
      expect(p.x).toBeCloseTo(ABC[i].x);
      expect(p.y).toBeCloseTo(ABC[i].y);
    });
    expect(compareCorresponding(ABC, mirrored).congruent).toBe(true);
    expect(compareCorresponding(ABC, mirrored).mirrored).toBe(true);
  });

  it('finds the vertex correspondence of a relabelled copy', () => {
    const shuffled = [moved[2], moved[0], moved[1]];
    const { order } = bestCorrespondence(ABC, shuffled);
    expect(order).toEqual([1, 2, 0]);
  });
});

describe('quadrilateral properties (PRD JSON)', () => {
  it('classifies the special quadrilaterals', () => {
    const k = (pts: Array<[number, number]>) => quadProperties(pts.map(([x, y]) => P(x, y))).kind;
    expect(k([[0, 0], [4, 0], [4, 4], [0, 4]])).toBe('persegi');
    expect(k([[0, 0], [6, 0], [6, 3], [0, 3]])).toBe('persegi-panjang');
    expect(k([[0, 0], [5, 0], [8, 4], [3, 4]])).toBe('belah-ketupat');
    expect(k([[0, 0], [6, 0], [8, 3], [2, 3]])).toBe('jajar-genjang');
    expect(k([[0, 0], [3, -2], [6, 0], [3, 5]])).toBe('layang-layang');
    expect(k([[0, 0], [8, 0], [6, 3], [2, 3]])).toBe('trapesium-sama-kaki');
    expect(k([[0, 0], [8, 0], [5, 3], [0, 3]])).toBe('trapesium-siku-siku');
    expect(k([[0, 0], [8, 0], [6, 3], [1, 3]])).toBe('trapesium');
    expect(k([[0, 0], [7, 1], [5, 4], [1, 3]])).toBe('segi-empat');
  });

  it('matches the belah ketupat JSON properties', () => {
    const r = quadProperties([P(0, 0), P(5, 0), P(8, 4), P(3, 4)]);
    expect(r.equalSides).toEqual([[0, 1, 2, 3]]);
    expect(r.parallelPairs).toEqual([true, true]);
    expect(r.rightAngles.every(Boolean)).toBe(false);
    expect(r.diagonals.equal).toBe(false);
    expect(r.diagonals.perpendicular).toBe(true);
    expect(r.diagonals.bisectEachOther).toBe(true);
    expect(r.foldSymmetry).toBe(2);
    expect(r.rotationalSymmetry).toBe(2);
  });

  it('counts symmetries of a square and a kite', () => {
    const sq = quadProperties([P(0, 0), P(4, 0), P(4, 4), P(0, 4)]);
    expect(sq.foldSymmetry).toBe(4);
    expect(sq.rotationalSymmetry).toBe(4);
    const kite = quadProperties([P(0, 0), P(3, -2), P(6, 0), P(3, 5)]);
    expect(kite.foldSymmetry).toBe(1);
    expect(kite.rotationalSymmetry).toBe(1);
    expect(kite.diagonals.perpendicular).toBe(true);
  });
});
