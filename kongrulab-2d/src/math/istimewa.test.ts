import { describe, expect, it } from 'vitest';
import { P, QuadKind, angleAt, dist, quadProperties, sideLengths } from './geom';
import {
  DEFS,
  DEF_KEYS,
  DefKey,
  PROP_ROWS,
  axisName,
  canonicalProps,
  clipHalfPlane,
  defKeyOf,
  equalAngleGroups,
  foldPoint,
  foldTests,
  foldTimeline,
  initialTheta,
  isSpecialOf,
  propertyRecord,
  rotTimeline,
  rotationMatches,
  rulePath,
  sepihakPairs,
  shapeOfKey,
  solveDrag,
  solveLinear,
  transitionMessage,
  vertices,
} from './istimewa';

/** Kinds a family may legitimately take while being dragged. */
const ALLOWED: Record<DefKey, QuadKind[]> = {
  'jajar-genjang': ['jajar-genjang', 'persegi-panjang', 'belah-ketupat', 'persegi'],
  'persegi-panjang': ['persegi-panjang', 'persegi'],
  'belah-ketupat': ['belah-ketupat', 'persegi'],
  persegi: ['persegi'],
  'trapesium-sama-kaki': ['trapesium-sama-kaki'],
  'trapesium-siku-siku': ['trapesium-siku-siku'],
  trapesium: ['trapesium', 'trapesium-sama-kaki', 'trapesium-siku-siku'],
  'layang-layang': ['layang-layang', 'belah-ketupat', 'persegi'],
};

/** Deterministic pseudo-random sequence. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('shape families', () => {
  it('canonical members have the expected kind and are counter-clockwise', () => {
    for (const k of DEF_KEYS) {
      const q = vertices(DEFS[k], initialTheta(DEFS[k]));
      expect(quadProperties(q).kind).toBe(k);
      const area = q.reduce((s, p, i) => s + p.x * q[(i + 1) % 4].y - q[(i + 1) % 4].x * p.y, 0);
      expect(area).toBeGreaterThan(0);
    }
  });

  it('initialTheta centres the shape', () => {
    const q = vertices(DEFS.persegi, initialTheta(DEFS.persegi, P(1, 2)));
    const c = { x: q.reduce((s, p) => s + p.x, 0) / 4, y: q.reduce((s, p) => s + p.y, 0) / 4 };
    expect(c.x).toBeCloseTo(1);
    expect(c.y).toBeCloseTo(2);
  });

  it('pose rotation keeps the side lengths', () => {
    const t = initialTheta(DEFS['jajar-genjang']);
    const t2 = t.slice();
    t2[t2.length - 1] = 37;
    const a = sideLengths(vertices(DEFS['jajar-genjang'], t));
    const b = sideLengths(vertices(DEFS['jajar-genjang'], t2));
    a.forEach((v, i) => expect(b[i]).toBeCloseTo(v));
  });

  it('maps nav shape + trapezium type to a family key and back', () => {
    expect(defKeyOf('trapesium', 'siku-siku')).toBe('trapesium-siku-siku');
    expect(defKeyOf('trapesium', 'sembarang')).toBe('trapesium');
    expect(defKeyOf('persegi', 'sama-kaki')).toBe('persegi');
    expect(shapeOfKey('trapesium-sama-kaki')).toEqual({ shape: 'trapesium', trap: 'sama-kaki' });
    expect(shapeOfKey('layang-layang')).toEqual({ shape: 'layang-layang', trap: null });
  });
});

describe('constraint solver', () => {
  it('solves small linear systems', () => {
    const x = solveLinear(
      [
        [2, 1],
        [1, 3],
      ],
      [3, 5],
    )!;
    expect(x[0]).toBeCloseTo(0.8);
    expect(x[1]).toBeCloseTo(1.4);
    expect(solveLinear([[0, 0], [0, 0]], [1, 1])).toBeNull();
  });

  it('rectangle: dragging C resizes, keeps A fixed and all angles 90°', () => {
    const def = DEFS['persegi-panjang'];
    const th = initialTheta(def, P(0, 0));
    const q = vertices(def, th);
    const T = P(q[0].x + 9, q[0].y + 5);
    const t2 = solveDrag(def, th, 2, T, { fixed: q[0] });
    const q2 = vertices(def, t2);
    expect(dist(q2[2], T)).toBeLessThan(0.05);
    expect(dist(q2[0], q[0])).toBeLessThan(1e-9);
    quadProperties(q2).rightAngles.forEach((r) => expect(r).toBe(true));
  });

  it('square: dragging C anywhere rotates + scales about the fixed A', () => {
    const def = DEFS.persegi;
    const th = initialTheta(def, P(0, 0));
    const A = vertices(def, th)[0];
    const T = P(A.x + 2, A.y + 7);
    const q2 = vertices(def, solveDrag(def, th, 2, T, { fixed: A }));
    expect(dist(q2[2], T)).toBeLessThan(0.05);
    expect(dist(q2[0], A)).toBeLessThan(1e-9);
    expect(quadProperties(q2).kind).toBe('persegi');
  });

  it('rhombus: dragging D changes the angle, sides stay equal', () => {
    const def = DEFS['belah-ketupat'];
    const th = initialTheta(def, P(0, 0));
    const q = vertices(def, th);
    const T = P(q[3].x + 1.2, q[3].y - 0.6);
    const q2 = vertices(def, solveDrag(def, th, 3, T, { fixed: q[1] }));
    const s = sideLengths(q2);
    s.forEach((v) => expect(v).toBeCloseTo(s[0], 6));
    expect(dist(q2[1], q[1])).toBeLessThan(1e-9);
    expect(dist(q2[3], T)).toBeLessThan(0.1);
  });

  it('kite: dragging B keeps the symmetry axis AC', () => {
    const def = DEFS['layang-layang'];
    const th = initialTheta(def, P(0, 0));
    const q = vertices(def, th);
    const T = P(q[1].x + 1.5, q[1].y + 0.7);
    const q2 = vertices(def, solveDrag(def, th, 1, T, { fixed: q[3] }));
    const p = quadProperties(q2);
    expect(p.kind).toBe('layang-layang');
    expect(p.foldSymmetry).toBe(1);
    expect(axisName(q2, p.foldAxes[0][0], p.foldAxes[0][1])).toBe('diagonal AC');
  });

  it('kite: dragging C along the axis only changes the upper sides (B, D stay put)', () => {
    const def = DEFS['layang-layang'];
    const th = initialTheta(def, P(0, 0));
    const q = vertices(def, th);
    const q2 = vertices(def, solveDrag(def, th, 2, P(q[2].x, q[2].y - 3), { fixed: q[0] }));
    expect(dist(q2[1], q[1])).toBeLessThan(0.02);
    expect(dist(q2[3], q[3])).toBeLessThan(0.02);
    expect(dist(q2[2], P(q[2].x, q[2].y - 3))).toBeLessThan(0.05);
    expect(quadProperties(q2).kind).toBe('belah-ketupat'); // p = q = 2 → all sides equal
  });

  it('parallelogram: dragging D keeps the base AB in place', () => {
    const def = DEFS['jajar-genjang'];
    const th = initialTheta(def, P(0, 0));
    const q = vertices(def, th);
    const q2 = vertices(def, solveDrag(def, th, 3, P(q[3].x + 1, q[3].y + 0.5), { fixed: q[1] }));
    expect(dist(q2[0], q[0])).toBeLessThan(0.02);
  });

  it('isosceles trapezium keeps equal legs and its top base shorter', () => {
    const def = DEFS['trapesium-sama-kaki'];
    const th = initialTheta(def, P(0, 0));
    const q = vertices(def, th);
    // try to pull D far to the left so the top would exceed the base
    const t2 = solveDrag(def, th, 3, P(q[3].x - 6, q[3].y + 1), { fixed: q[1] });
    const q2 = vertices(def, t2);
    const s = sideLengths(q2);
    expect(s[1]).toBeCloseTo(s[3], 6);
    expect(s[2]).toBeLessThanOrEqual(s[0] - 0.5 + 1e-9);
    expect(quadProperties(q2).kind).toBe('trapesium-sama-kaki');
  });

  it('snap rounds the shape parameters and re-anchors the fixed vertex', () => {
    const def = DEFS['persegi-panjang'];
    const th = initialTheta(def, P(0, 0));
    const q = vertices(def, th);
    const t2 = solveDrag(def, th, 2, P(q[0].x + 6.37, q[0].y + 3.12), { fixed: q[0], snap: true });
    expect(t2[0]).toBeCloseTo(6.5, 9);
    expect(t2[1]).toBeCloseTo(3, 9);
    expect(dist(vertices(def, t2)[0], q[0])).toBeLessThan(1e-9);
  });

  it('parallelogram angle near 90° snaps and becomes a persegi panjang', () => {
    const def = DEFS['jajar-genjang'];
    const th = initialTheta(def, P(0, 0));
    const q = vertices(def, th);
    // D straight above A, 1.5° off
    const b = th[1];
    const T = P(q[0].x + b * Math.cos((91.5 * Math.PI) / 180), q[0].y + b * Math.sin((91.5 * Math.PI) / 180));
    const t2 = solveDrag(def, th, 3, T, { fixed: q[1] });
    expect(t2[2]).toBe(90);
    expect(quadProperties(vertices(def, t2)).kind).toBe('persegi-panjang');
  });

  it('random drags on every vertex never break a family identity', () => {
    const r = rng(42);
    for (const k of DEF_KEYS) {
      const def = DEFS[k];
      let th = initialTheta(def, P(0, 0));
      for (let step = 0; step < 60; step++) {
        const q = vertices(def, th);
        const i = Math.floor(r() * 4);
        const T = P(q[i].x + (r() - 0.5) * 3, q[i].y + (r() - 0.5) * 3);
        th = solveDrag(def, th, i, T, { fixed: q[(i + 2) % 4], snap: r() < 0.5 });
        const q2 = vertices(def, th);
        expect(dist(q2[(i + 2) % 4], q[(i + 2) % 4])).toBeLessThan(1e-6);
        const kind = quadProperties(q2).kind;
        expect(ALLOWED[k]).toContain(kind);
      }
    }
  });

  it('a reachable target is met closely by every vertex of the parallelogram', () => {
    const def = DEFS['jajar-genjang'];
    for (let i = 0; i < 4; i++) {
      const th = initialTheta(def, P(0, 0));
      const q = vertices(def, th);
      const T = P(q[i].x + 0.7, q[i].y + 0.4);
      const q2 = vertices(def, solveDrag(def, th, i, T, { fixed: q[(i + 2) % 4] }));
      expect(dist(q2[i], T)).toBeLessThan(0.05);
    }
  });
});

describe('properties', () => {
  it('belah ketupat record matches the PRD example', () => {
    expect(propertyRecord('belah_ketupat', canonicalProps('belah-ketupat'))).toEqual({
      id: 'belah_ketupat',
      all_sides_equal: true,
      opposite_sides_parallel: true,
      all_angles_90: false,
      diagonals_equal_length: false,
      diagonals_perpendicular: true,
      diagonals_bisect_each_other: true,
      fold_symmetry: 2,
      rotational_symmetry: 2,
    });
  });

  it('matrix rows give the textbook properties', () => {
    const row = (id: string, k: DefKey) => PROP_ROWS.find((r) => r.id === id)!.eval(canonicalProps(k)).v;
    expect(row('diag-sama', 'persegi-panjang')).toBe('ya');
    expect(row('diag-sama', 'jajar-genjang')).toBe('tidak');
    expect(row('diag-sama', 'trapesium-sama-kaki')).toBe('ya');
    expect(row('diag-tegak', 'layang-layang')).toBe('ya');
    expect(row('diag-bagi', 'layang-layang')).toBe('sebagian');
    expect(row('diag-sudut', 'belah-ketupat')).toBe('ya');
    expect(row('diag-sudut', 'layang-layang')).toBe('sebagian');
    expect(row('sejajar', 'trapesium')).toBe('sebagian');
    expect(row('siku', 'trapesium-siku-siku')).toBe('sebagian');
    expect(row('berhadapan-sudut', 'layang-layang')).toBe('sebagian');
    expect(row('lipat', 'persegi')).toBe('ya');
    expect(canonicalProps('persegi').foldSymmetry).toBe(4);
    expect(canonicalProps('trapesium-sama-kaki').foldSymmetry).toBe(1);
    expect(canonicalProps('jajar-genjang').foldSymmetry).toBe(0);
    expect(row('putar', 'jajar-genjang')).toBe('ya');
    expect(row('putar', 'layang-layang')).toBe('tidak');
  });

  it('sepihak pairs sum to 180° and equal angles are grouped', () => {
    const p = canonicalProps('trapesium');
    const pairs = sepihakPairs(p);
    expect(pairs).toHaveLength(2);
    pairs.forEach((x) => expect(x.sum).toBeCloseTo(180, 6));
    expect(sepihakPairs(canonicalProps('jajar-genjang'))).toHaveLength(4);
    expect(equalAngleGroups(canonicalProps('jajar-genjang').angles)).toEqual([
      [0, 2],
      [1, 3],
    ]);
    expect(equalAngleGroups(canonicalProps('trapesium-sama-kaki').angles)).toEqual([
      [0, 1],
      [2, 3],
    ]);
  });
});

describe('symmetry helpers', () => {
  const sq = [P(0, 0), P(4, 0), P(4, 4), P(0, 4)];

  it('clips a polygon by a half-plane', () => {
    const left = clipHalfPlane(sq, P(2, -1), P(2, 5), 1);
    expect(left).toHaveLength(4);
    left.forEach((p) => expect(p.x).toBeLessThanOrEqual(2 + 1e-9));
    const right = clipHalfPlane(sq, P(2, -1), P(2, 5), -1);
    right.forEach((p) => expect(p.x).toBeGreaterThanOrEqual(2 - 1e-9));
    // along a diagonal: a triangle
    expect(clipHalfPlane(sq, P(0, 0), P(4, 4), 1)).toHaveLength(3);
  });

  it('fold point squashes through the axis and lands on the mirror image', () => {
    const a = P(0, 0), b = P(0, 1);
    expect(foldPoint(P(3, 2), a, b, 0)).toEqual(P(3, 2));
    expect(foldPoint(P(3, 2), a, b, 0.5).x).toBeCloseTo(0);
    expect(foldPoint(P(3, 2), a, b, 1).x).toBeCloseTo(-3);
  });

  it('fold tests: real axes for symmetric shapes, failing ones otherwise', () => {
    const sqT = foldTests(sq);
    expect(sqT).toHaveLength(4);
    expect(sqT.every((t) => t.ok)).toBe(true);
    const names = sqT.map((t) => t.name).sort();
    expect(names).toContain('diagonal AC');
    expect(names).toContain('garis tengah AB–CD');
    const pg = [P(0, 0), P(6, 0), P(8, 3), P(2, 3)];
    const pgT = foldTests(pg);
    expect(pgT.length).toBeGreaterThan(0);
    expect(pgT.every((t) => !t.ok)).toBe(true);
  });

  it('rotation matches: square 4, parallelogram 2, kite 1', () => {
    expect(rotationMatches(sq)).toEqual([90, 180, 270, 360]);
    expect(rotationMatches([P(0, 0), P(6, 0), P(8, 3), P(2, 3)])).toEqual([180, 360]);
    expect(rotationMatches(vertices(DEFS['layang-layang'], initialTheta(DEFS['layang-layang'])))).toEqual([360]);
  });

  it('fold timeline: fold, hold, unfold per axis, then done', () => {
    expect(foldTimeline(0, 2)).toMatchObject({ index: 0, u: 0, phase: 'lipat' });
    expect(foldTimeline(1.8, 2)).toMatchObject({ index: 0, u: 1, phase: 'tahan' });
    expect(foldTimeline(2.9, 2).phase).toBe('buka');
    expect(foldTimeline(3.5, 2).index).toBe(1);
    expect(foldTimeline(99, 2).phase).toBe('selesai');
  });

  it('rotation timeline counts each fit and pauses there', () => {
    const m = [180, 360];
    expect(rotTimeline(0, m)).toMatchObject({ angle: 0, count: 0, pause: false });
    expect(rotTimeline(1.5, m).angle).toBeCloseTo(90);
    const atHalf = rotTimeline(3.2, m);
    expect(atHalf).toMatchObject({ angle: 180, count: 1, pause: true });
    expect(rotTimeline(5, m).count).toBe(1);
    expect(rotTimeline(100, m)).toMatchObject({ angle: 360, count: 2, done: true });
  });
});

describe('hierarchy', () => {
  it('finds rule paths down the family tree', () => {
    expect(rulePath('jajar-genjang', 'persegi-panjang')).toEqual(['sudut jadi 90°']);
    expect(rulePath('persegi-panjang', 'persegi')).toEqual(['keempat sisi sama']);
    expect(rulePath('jajar-genjang', 'persegi')).toHaveLength(2);
    expect(rulePath('persegi', 'jajar-genjang')).toBeNull();
    expect(isSpecialOf('persegi', 'layang-layang')).toBe(true);
    expect(isSpecialOf('persegi', 'trapesium')).toBe(false);
    expect(isSpecialOf('belah-ketupat', 'segi-empat')).toBe(true);
  });

  it('announces transitions in both directions', () => {
    expect(transitionMessage('jajar-genjang', 'persegi-panjang')).toBe('Sudut jadi 90° → Jajar Genjang kini menjadi Persegi Panjang!');
    expect(transitionMessage('persegi', 'persegi-panjang')).toContain('kembali menjadi Persegi Panjang');
    expect(transitionMessage('trapesium', 'layang-layang')).toContain('Layang-Layang');
  });

  it('rhombus diagonal bisects its angles (sanity on geom)', () => {
    const q = vertices(DEFS['belah-ketupat'], initialTheta(DEFS['belah-ketupat']));
    expect(angleAt(q[1], q[0], q[2])).toBeCloseTo(angleAt(q[2], q[0], q[3]));
  });
});
