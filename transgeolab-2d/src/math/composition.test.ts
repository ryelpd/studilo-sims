import { describe, expect, it } from 'vitest';
import { Pt, SHAPE_PRESETS, Transform, apply, applyAll } from './transform';
import {
  affineTex,
  applyAffine,
  chainImages,
  classify,
  composeChain,
  equivalentSingle,
  lineText,
  orderAnalysis,
  stepRuleTex,
  toAffine,
} from './composition';

const T = (a: number, b: number): Transform => ({ kind: 'translasi', a, b });
const Mx = (h: number): Transform => ({ kind: 'refleksi', mirror: 'x=h', h, k: 0 });
const My = (k: number): Transform => ({ kind: 'refleksi', mirror: 'y=k', h: 0, k });
const Mm = (mirror: 'sumbu-x' | 'sumbu-y' | 'y=x' | 'y=-x' | 'O'): Transform => ({ kind: 'refleksi', mirror, h: 0, k: 0 });
const R = (deg: number, cx = 0, cy = 0): Transform => ({ kind: 'rotasi', center: cx || cy ? 'P' : 'O', cx, cy, deg });
const D = (k: number, cx = 0, cy = 0): Transform => ({ kind: 'dilatasi', center: cx || cy ? 'P' : 'O', cx, cy, k });

const SAMPLE: Pt[] = [
  { x: 2, y: 1 },
  { x: -3, y: 4 },
  { x: 0.5, y: -2.5 },
  { x: 7, y: 7 },
];

/** chain applied step by step equals the equivalent transformation */
function expectEquivalent(ts: Transform[]) {
  const eq = equivalentSingle(ts);
  expect(eq.transform).not.toBeNull();
  const chained = chainImages(SAMPLE, ts)[ts.length];
  const single = applyAll(eq.transform!, SAMPLE);
  single.forEach((p, i) => {
    expect(p.x).toBeCloseTo(chained[i].x, 9);
    expect(p.y).toBeCloseTo(chained[i].y, 9);
  });
  return eq;
}

describe('affine composition', () => {
  it('toAffine reproduces apply for every kind', () => {
    const ts = [T(3, -2), Mx(2), My(-1), Mm('y=x'), Mm('y=-x'), Mm('O'), R(90, 1, 2), R(-45), D(2, -1, 1), D(-0.5)];
    for (const t of ts) {
      const m = toAffine(t);
      for (const p of SAMPLE) {
        const q = apply(t, p), r = applyAffine(m, p);
        expect(r.x).toBeCloseTo(q.x, 8);
        expect(r.y).toBeCloseTo(q.y, 8);
      }
    }
  });

  it('composeChain applies the first step first', () => {
    const ts = [Mm('sumbu-y'), R(90)];
    const m = composeChain(ts);
    const p = { x: 2, y: 1 };
    expect(applyAffine(m, p)).toEqual(apply(ts[1], apply(ts[0], p)));
  });

  it('chainImages lists A, A\', A\'\'', () => {
    const imgs = chainImages(SHAPE_PRESETS.segitiga, [Mm('sumbu-y'), R(90)]);
    expect(imgs).toHaveLength(3);
    expect(imgs[1][0]).toEqual({ x: -2, y: 1 });
    expect(imgs[2][0]).toEqual({ x: -1, y: -2 });
  });
});

describe('equivalent single transformation', () => {
  it('two translations = one translation with the summed vector', () => {
    const eq = expectEquivalent([T(3, 1), T(-1, 4)]);
    expect(eq.cls).toEqual({ type: 'translasi', a: 2, b: 5 });
    expect(eq.reasonTex).toContain('\\binom{2}{5}');
  });

  it('three translations add too', () => {
    const eq = expectEquivalent([T(1, 1), T(2, 0), T(0, -3)]);
    expect(eq.cls).toEqual({ type: 'translasi', a: 3, b: -2 });
  });

  it('two reflections across parallel lines = translation by twice the distance', () => {
    const eq = expectEquivalent([Mx(1), Mx(4)]);
    expect(eq.cls).toEqual({ type: 'translasi', a: 6, b: 0 });
    const eq2 = expectEquivalent([My(3), Mm('sumbu-x')]);
    expect(eq2.cls).toEqual({ type: 'translasi', a: 0, b: -6 });
    expect(eq2.reason).toContain('sejajar');
  });

  it('reflecting twice across the same line is the identity', () => {
    const eq = expectEquivalent([Mx(2), Mx(2)]);
    expect(eq.cls.type).toBe('identitas');
  });

  it('two reflections across lines through O = rotation by twice the angle', () => {
    // sumbu-x then y = x: angle 45° → rotation 90°
    const eq = expectEquivalent([Mm('sumbu-x'), Mm('y=x')]);
    expect(eq.cls).toEqual({ type: 'rotasi', c: { x: 0, y: 0 }, deg: 90 });
    expect(eq.reasonTex).toContain('90^\\circ');
    // sumbu-x then sumbu-y: rotation 180°
    expect(expectEquivalent([Mm('sumbu-x'), Mm('sumbu-y')]).cls).toEqual({ type: 'rotasi', c: { x: 0, y: 0 }, deg: 180 });
  });

  it('intersecting mirrors off the origin rotate about the intersection point', () => {
    const eq = expectEquivalent([Mx(2), My(3)]);
    expect(eq.cls).toEqual({ type: 'rotasi', c: { x: 2, y: 3 }, deg: 180 });
  });

  it('rotations about the same centre add their angles', () => {
    const eq = expectEquivalent([R(90, 1, 1), R(180, 1, 1)]);
    expect(eq.cls).toEqual({ type: 'rotasi', c: { x: 1, y: 1 }, deg: -90 });
    expect(eq.reasonTex).toContain('270^\\circ');
    expect(expectEquivalent([R(90), R(-90)]).cls.type).toBe('identitas');
  });

  it('dilations about the same centre multiply k', () => {
    const eq = expectEquivalent([D(2), D(3)]);
    expect(eq.cls).toEqual({ type: 'dilatasi', c: { x: 0, y: 0 }, k: 6 });
    expect(eq.reasonTex).toContain('= 6');
    expect(expectEquivalent([D(2, 1, 1), D(0.5, 1, 1)]).cls.type).toBe('identitas');
    // k = −1 is a half turn: reported as rotation 180°
    expect(expectEquivalent([D(-2, 1, 0), D(0.5, 1, 0)]).cls).toEqual({ type: 'rotasi', c: { x: 1, y: 0 }, deg: 180 });
    expect(expectEquivalent([D(-2, 1, 0), D(2, 1, 0)]).cls).toEqual({ type: 'dilatasi', c: { x: 1, y: 0 }, k: -4 });
  });

  it('reflection in sumbu-y then rotation 90° = reflection in y = −x', () => {
    const eq = expectEquivalent([Mm('sumbu-y'), R(90)]);
    expect(eq.cls.type).toBe('refleksi');
    expect(eq.transform).toEqual({ kind: 'refleksi', mirror: 'y=-x', h: 0, k: 0 });
  });

  it('rotations about different centres with total 360° give a translation', () => {
    const eq = expectEquivalent([R(180, 0, 0), R(180, 2, 0)]);
    expect(eq.cls).toEqual({ type: 'translasi', a: 4, b: 0 });
  });

  it('translation + rotation = rotation about a new centre', () => {
    const eq = expectEquivalent([T(2, 0), R(90)]);
    expect(eq.cls.type).toBe('rotasi');
  });

  it('detects glide reflections and spiral similarities (no single basic transformation)', () => {
    const glide = equivalentSingle([Mm('sumbu-x'), T(3, 0)]);
    expect(glide.cls.type).toBe('refleksi-geser');
    expect(glide.single).toBe(false);
    const spiral = equivalentSingle([R(90), D(2)]);
    expect(spiral.cls).toEqual({ type: 'rotasi-dilatasi', c: { x: 0, y: 0 }, deg: 90, k: 2 });
    expect(spiral.single).toBe(false);
    expect(equivalentSingle([Mm('sumbu-x'), D(2)]).cls.type).toBe('refleksi-dilatasi');
  });

  it('finds reflections across oblique lines the engine cannot express', () => {
    // M_{y=x} after T(1,-1)… = reflection across y = x − 1? check via classification
    const m = composeChain([T(-1, 1), Mm('y=x'), T(1, -1)]);
    const c = classify(m);
    expect(c.type).toBe('refleksi');
    if (c.type === 'refleksi') expect(lineText(c.line)).toBe('y = x − 2');
  });

  it('prints the combined rule', () => {
    expect(affineTex(composeChain([Mm('sumbu-y'), R(90)]))).toBe('(-y,\\; -x)');
    expect(affineTex(composeChain([T(2, -3)]))).toBe('(x + 2,\\; y - 3)');
    expect(affineTex(composeChain([D(2, 1, 0)]))).toBe('(2x - 1,\\; 2y)');
  });

  it('relabels step rules with primes', () => {
    expect(stepRuleTex(T(1, 2), 1)).toMatch(/^A'\(x, y\).*\} A''\(/);
  });
});

describe('order of the steps', () => {
  it('reflection then rotation differs from rotation then reflection', () => {
    const o = orderAnalysis([Mm('sumbu-y'), R(90)]);
    expect(o.matters).toBe(true);
    const c = classify(o.swappedAffine);
    expect(c.type).toBe('refleksi');
    if (c.type === 'refleksi') expect(lineText(c.line)).toBe('y = x');
  });

  it('translations commute; same-centre rotations and dilations commute', () => {
    expect(orderAnalysis([T(1, 2), T(-3, 5)]).matters).toBe(false);
    expect(orderAnalysis([R(90), R(180)]).matters).toBe(false);
    expect(orderAnalysis([D(2), D(-0.5)]).matters).toBe(false);
  });

  it('translation and dilation do not commute', () => {
    expect(orderAnalysis([T(1, 0), D(2)]).matters).toBe(true);
  });

  it('three steps are reversed', () => {
    const o = orderAnalysis([T(1, 0), Mm('sumbu-x'), R(90)]);
    expect(o.swapped.map((t) => t.kind)).toEqual(['rotasi', 'refleksi', 'translasi']);
  });
});
