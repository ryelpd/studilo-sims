import { describe, expect, it } from 'vitest';
import { P, compareCorresponding, dist, heading, rigidFit, rigidPose } from './geom';
import {
  PRESETS,
  PresetId,
  anchorFit,
  closingIndex,
  constrainRef,
  defaultRef,
  elemEqual,
  elemName,
  expOriginX,
  expTriangle,
  framePoints,
  measure,
  projectTrack,
  solutions,
  ssaCase,
  sweepRange,
  trackRange,
  triangleType,
  uniqueness,
} from './syarat';

const ALL: PresetId[] = ['sss', 'sas', 'asa', 'aas', 'hl', 'aaa', 'ssa'];

describe('reference triangles', () => {
  it('have the intended values', () => {
    const sss = measure(defaultRef('sss'));
    expect(sss.c).toBeCloseTo(7);
    expect(sss.b).toBeCloseTo(5);
    expect(sss.a).toBeCloseTo(6);
    const sas = measure(defaultRef('sas'));
    expect(sas.alpha).toBeCloseTo(50);
    const aas = measure(defaultRef('aas'));
    expect(aas.a).toBeCloseTo(5.5);
    expect(aas.gamma).toBeCloseTo(70);
    const hl = measure(defaultRef('hl'));
    expect(hl.alpha).toBeCloseTo(90);
    expect(hl.a).toBeCloseTo(8);
    const ssa = measure(defaultRef('ssa'));
    expect(ssa.c).toBeCloseTo(6);
    expect(ssa.alpha).toBeCloseTo(40);
    expect(ssa.a).toBeCloseTo(4.5);
  });

  it('keeps A at the origin and the base on the x-axis', () => {
    for (const id of ALL) {
      const r = defaultRef(id);
      expect(r[0]).toEqual(P(0, 0));
      expect(r[PRESETS[id].baseVertex].y).toBeCloseTo(0);
      expect(r[PRESETS[id].apexVertex].y).toBeGreaterThan(0);
    }
  });

  it('constrains dragged vertices', () => {
    const r = defaultRef('hl');
    const moved = constrainRef('hl', r, 2, P(3, 4.44));
    expect(moved[2]).toEqual(P(0, 4.4));
    const base = constrainRef('sss', defaultRef('sss'), 1, P(9.04, 2));
    expect(base[1]).toEqual(P(9, 0));
    // A is never moved
    expect(constrainRef('sss', defaultRef('sss'), 0, P(5, 5))[0]).toEqual(P(0, 0));
  });

  it('names corresponding elements', () => {
    expect(elemName('a')).toBe('BC');
    expect(elemName('b')).toBe('AC');
    expect(elemName('b', true)).toBe('DF');
    expect(elemName('beta', true)).toBe('∠E');
  });
});

describe('closing positions reproduce ABC (valid criteria)', () => {
  for (const id of ['sss', 'sas', 'asa', 'aas', 'hl'] as PresetId[]) {
    it(`${PRESETS[id].code}${id === 'hl' ? ' (HL)' : ''} closes at a unique triangle congruent to ABC`, () => {
      const ref = defaultRef(id);
      const v = measure(ref);
      const sols = solutions(id, v)!;
      expect(sols.length).toBeGreaterThan(0);
      for (const s of sols) {
        const tri = expTriangle(id, v, s, P(20, 0));
        const m = measure(tri);
        for (const k of PRESETS[id].locked) expect(elemEqual(k, m[k], v[k])).toBe(true);
        expect(compareCorresponding(ref, tri).congruent).toBe(true);
        expect(rigidFit(tri, ref).residual).toBeLessThan(1e-6);
      }
      expect(uniqueness(id, v).kind).toBe('unik');
    });
  }

  it('S-S-S and S-Sd-S give a mirror pair (same triangle, flipped)', () => {
    for (const id of ['sss', 'sas'] as PresetId[]) {
      const v = measure(defaultRef(id));
      const [s0, s1] = solutions(id, v)!;
      expect(s1).toBeCloseTo(-s0);
      const fit = rigidFit(expTriangle(id, v, s1), defaultRef(id));
      expect(fit.flip).toBe(true);
      expect(uniqueness(id, v).mirrorPair).toBe(true);
    }
  });

  it('Sd-Sd-S derives the third angle', () => {
    const v = measure(defaultRef('aas'));
    const [s] = solutions('aas', v)!;
    const m = measure(expTriangle('aas', v, s));
    expect(m.gamma).toBeCloseTo(180 - v.alpha - v.beta);
  });

  it('a non-closing position violates the target element', () => {
    for (const id of ['sss', 'sas', 'asa', 'aas', 'hl'] as PresetId[]) {
      const v = measure(defaultRef(id));
      const def = PRESETS[id];
      const s = solutions(id, v)![0];
      const off = def.track === 'circle' ? s + 30 : s * 0.7;
      const m = measure(expTriangle(id, v, off));
      expect(elemEqual(def.target!, m[def.target!], v[def.target!])).toBe(false);
      expect(closingIndex(id, v, off)).toBe(-1);
      expect(closingIndex(id, v, s)).toBe(0);
    }
  });

  it('reports impossible locks', () => {
    expect(uniqueness('sss', { ...measure(defaultRef('sss')), a: 20 }).kind).toBe('tidak-ada');
    expect(uniqueness('asa', { ...measure(defaultRef('asa')), alpha: 100, beta: 85 }).kind).toBe('tidak-ada');
    expect(uniqueness('hl', { ...measure(defaultRef('hl')), a: 5 }).kind).toBe('tidak-ada');
  });
});

describe('counterexamples', () => {
  it('Sd-Sd-Sd: every scale closes with identical angles, only k = 1 is congruent', () => {
    const ref = defaultRef('aaa');
    const v = measure(ref);
    expect(solutions('aaa', v)).toBeNull();
    expect(uniqueness('aaa', v).kind).toBe('tak-hingga');
    for (const k of [0.5, 1, 1.5]) {
      const tri = expTriangle('aaa', v, v.c * k);
      const m = measure(tri);
      expect(m.alpha).toBeCloseTo(v.alpha);
      expect(m.beta).toBeCloseTo(v.beta);
      expect(m.gamma).toBeCloseTo(v.gamma);
      expect(m.c).toBeCloseTo(v.c * k);
      expect(compareCorresponding(ref, tri).congruent).toBe(k === 1);
    }
  });

  it('S-S-Sd: two different triangles (tumpul vs lancip), one matches ABC', () => {
    const ref = defaultRef('ssa');
    const v = measure(ref);
    const sols = solutions('ssa', v)!;
    expect(sols).toHaveLength(2);
    expect(uniqueness('ssa', v).kind).toBe('ganda');
    const [t1, t2] = sols.map((s) => expTriangle('ssa', v, s));
    for (const t of [t1, t2]) {
      const m = measure(t);
      expect(m.c).toBeCloseTo(v.c);
      expect(m.alpha).toBeCloseTo(v.alpha);
      expect(m.a).toBeCloseTo(v.a);
    }
    expect(triangleType(t1)).toBe('tumpul');
    expect(triangleType(t2)).toBe('lancip');
    expect(compareCorresponding(ref, t2).congruent).toBe(true);
    expect(compareCorresponding(ref, t1).congruent).toBe(false);
    expect(ssaCase(v).kind).toBe('dua');
  });

  it('S-S-Sd: 0, 1 (tangent) and 1 (a ≥ c) solution cases', () => {
    const v = measure(defaultRef('ssa'));
    const h = v.c * Math.sin((v.alpha * Math.PI) / 180);
    expect(solutions('ssa', { ...v, a: h - 0.3 })).toHaveLength(0);
    expect(ssaCase({ ...v, a: h - 0.3 }).kind).toBe('nol');
    expect(solutions('ssa', { ...v, a: h })).toHaveLength(1);
    expect(ssaCase({ ...v, a: h }).kind).toBe('siku');
    expect(solutions('ssa', { ...v, a: v.c + 1 })).toHaveLength(1);
    expect(uniqueness('ssa', { ...v, a: v.c + 1 }).kind).toBe('unik');
  });
});

describe('tracks, sweep and layout', () => {
  it('projects the pointer onto the track', () => {
    const v = measure(defaultRef('sss'));
    expect(projectTrack('sss', v, P(0, 3), 0)).toBeCloseTo(90);
    expect(projectTrack('sss', v, P(-2, -0.0001), 0)).toBeCloseTo(-180, 1);
    const vh = measure(defaultRef('hl'));
    expect(projectTrack('hl', vh, P(5, 3), 1)).toBeCloseTo(3);
    const [lo, hi] = trackRange('hl', vh);
    expect(projectTrack('hl', vh, P(0, -5), 1)).toBe(lo);
    expect(projectTrack('hl', vh, P(0, 500), 1)).toBe(hi);
  });

  it('compass sweep covers both solutions the short way', () => {
    const c = P(0, 0);
    const r = sweepRange(c, [P(-1, 1), P(-1, -1)], [0, 10], 10);
    expect(r[1] - r[0]).toBeCloseTo(90 + 20);
    const pts = [P(-1, 1), P(-1, -1)];
    const hs = pts.map((p) => heading(c, p));
    const inRange = (h: number) => {
      const x = ((((h - r[0]) % 360) + 360) % 360);
      return x <= r[1] - r[0];
    };
    hs.forEach((h) => expect(inRange(h)).toBe(true));
  });

  it('places the experiment right of ABC without overlap', () => {
    for (const id of ALL) {
      const ref = defaultRef(id);
      const v = measure(ref);
      const ox = expOriginX(id, ref, v);
      const refMax = Math.max(...ref.map((p) => p.x));
      const pts = framePoints(id, ref, v);
      expect(ox).toBeGreaterThan(refMax);
      expect(pts.length).toBeGreaterThan(5);
      // experiment's leftmost drawing stays right of ABC
      const sols = solutions(id, v) ?? [v.c];
      for (const s of sols) {
        const tri = expTriangle(id, v, s, P(ox, 0));
        expect(Math.min(...tri.map((p) => p.x))).toBeGreaterThan(refMax);
        expect(dist(tri[0], P(ox, 0))).toBe(0);
      }
    }
  });
});

describe('Uji Impit (anchor fit)', () => {
  it('lands a congruent DEF exactly on ABC, flipping a mirror image', () => {
    for (const id of ['sss', 'sas', 'asa', 'aas', 'hl'] as PresetId[]) {
      const ref = defaultRef(id);
      const v = measure(ref);
      for (const s of solutions(id, v)!) {
        const tri = expTriangle(id, v, s, P(15, 0));
        const fit = anchorFit(tri, ref);
        expect(fit.residual).toBeLessThan(1e-9);
        const end = rigidPose(tri, fit, 1).pts;
        end.forEach((p, i) => expect(dist(p, ref[i])).toBeLessThan(1e-9));
        expect(fit.flip).toBe(s < 0);
      }
    }
  });

  it('keeps the shared corner for a non-congruent S-S-Sd / Sd-Sd-Sd triangle', () => {
    const ref = defaultRef('ssa');
    const v = measure(ref);
    const [s1] = solutions('ssa', v)!;
    const tri = expTriangle('ssa', v, s1, P(15, 0));
    const fit = anchorFit(tri, ref);
    const end = rigidPose(tri, fit, 1).pts;
    expect(dist(end[0], ref[0])).toBeLessThan(1e-9); // D on A
    expect(dist(end[1], ref[1])).toBeLessThan(1e-9); // E on B (DE = AB, ∠D = ∠A)
    expect(dist(end[2], ref[2])).toBeGreaterThan(1); // F misses C
    const big = expTriangle('aaa', measure(defaultRef('aaa')), 9, P(15, 0));
    const f2 = anchorFit(big, defaultRef('aaa'));
    expect(f2.residual).toBeGreaterThan(0.5);
    expect(dist(rigidPose(big, f2, 1).pts[0], P(0, 0))).toBeLessThan(1e-9);
  });
});
