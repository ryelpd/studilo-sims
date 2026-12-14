import { describe, expect, it } from 'vitest';
import {
  MirrorKind,
  Pt,
  SHAPE_PRESETS,
  apply,
  applyAll,
  applyPartial,
  area,
  compareProperties,
  fmtCoord,
  interiorAngles,
  orientation,
  ruleTex,
} from './transform';

const TRI = SHAPE_PRESETS.segitiga; // A(2,1) B(5,1) C(2,4)
const A: Pt = { x: 2, y: 1 };

describe('apply', () => {
  it('translates', () => {
    expect(apply({ kind: 'translasi', a: 4, b: -2 }, A)).toEqual({ x: 6, y: -1 });
  });

  it('reflects across every mirror', () => {
    const r = (mirror: MirrorKind, h = 0, k = 0) => apply({ kind: 'refleksi', mirror, h, k }, A);
    expect(r('sumbu-x')).toEqual({ x: 2, y: -1 });
    expect(r('sumbu-y')).toEqual({ x: -2, y: 1 });
    expect(r('O')).toEqual({ x: -2, y: -1 });
    expect(r('y=x')).toEqual({ x: 1, y: 2 });
    expect(r('y=-x')).toEqual({ x: -1, y: -2 });
    expect(r('x=h', 3)).toEqual({ x: 4, y: 1 });
    expect(r('y=k', 0, -1)).toEqual({ x: 2, y: -3 });
  });

  it('rotates exactly by special angles about O and P', () => {
    const rot = (deg: number, center: 'O' | 'P' = 'O', cx = 0, cy = 0) => apply({ kind: 'rotasi', center, cx, cy, deg }, A);
    expect(rot(90)).toEqual({ x: -1, y: 2 });
    expect(rot(180)).toEqual({ x: -2, y: -1 });
    expect(rot(270)).toEqual({ x: 1, y: -2 });
    expect(rot(-90)).toEqual({ x: 1, y: -2 });
    expect(rot(90, 'P', 1, 1)).toEqual({ x: 1, y: 2 });
  });

  it('dilates, including fractional and negative k (PRD example)', () => {
    const img = applyAll({ kind: 'dilatasi', center: 'O', cx: 0, cy: 0, k: 2 }, TRI);
    expect(img).toEqual([
      { x: 4, y: 2 },
      { x: 10, y: 2 },
      { x: 4, y: 8 },
    ]);
    expect(apply({ kind: 'dilatasi', center: 'O', cx: 0, cy: 0, k: 0.5 }, A)).toEqual({ x: 1, y: 0.5 });
    expect(apply({ kind: 'dilatasi', center: 'P', cx: 1, cy: 1, k: -1 }, A)).toEqual({ x: 0, y: 1 });
  });

  it('animates along the right path', () => {
    const half = applyPartial({ kind: 'rotasi', center: 'O', cx: 0, cy: 0, deg: 180 }, { x: 2, y: 0 }, 0.5);
    expect(half.x).toBeCloseTo(0);
    expect(half.y).toBeCloseTo(2);
    expect(applyPartial({ kind: 'refleksi', mirror: 'sumbu-y', h: 0, k: 0 }, A, 0.5)).toEqual({ x: 0, y: 1 });
  });
});

describe('properties', () => {
  it('measures the PRD triangle', () => {
    expect(area(TRI)).toBe(4.5);
    expect(orientation(TRI)).toBe('berlawanan');
    const ang = interiorAngles(TRI);
    expect(ang[0]).toBeCloseTo(90);
    expect(ang[1]).toBeCloseTo(45);
  });

  it('handles a reflex vertex', () => {
    const arrow = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 4 },
      { x: 2, y: 1 },
      { x: 0, y: 4 },
    ];
    const sum = interiorAngles(arrow).reduce((s, v) => s + v, 0);
    expect(sum).toBeCloseTo(540);
  });

  it('classifies isometries as kongruen and reflections as flipped', () => {
    const refl = compareProperties(TRI, applyAll({ kind: 'refleksi', mirror: 'sumbu-x', h: 0, k: 0 }, TRI));
    expect(refl.relation).toBe('kongruen');
    expect(refl.orientation.preserved).toBe(false);
    const rot = compareProperties(TRI, applyAll({ kind: 'rotasi', center: 'O', cx: 0, cy: 0, deg: -90 }, TRI));
    expect(rot.relation).toBe('kongruen');
    expect(rot.orientation.preserved).toBe(true);
  });

  it('classifies dilations: sebangun, area × k², |k| = 1 kongruen', () => {
    const d = compareProperties(TRI, applyAll({ kind: 'dilatasi', center: 'O', cx: 0, cy: 0, k: -3 }, TRI));
    expect(d.relation).toBe('sebangun');
    expect(d.sides.ratio).toBeCloseTo(3);
    expect(d.area.ratio).toBeCloseTo(9);
    expect(d.orientation.preserved).toBe(true);
    expect(compareProperties(TRI, applyAll({ kind: 'dilatasi', center: 'O', cx: 0, cy: 0, k: -1 }, TRI)).relation).toBe('kongruen');
  });
});

describe('formatting', () => {
  it('prints simple fractions and decimals', () => {
    expect(fmtCoord(2)).toBe('2');
    expect(fmtCoord(-2.5)).toBe('−2,5');
    expect(fmtCoord(1 / 3)).toBe('1/3');
    expect(fmtCoord(Math.SQRT2)).toBe('≈1,41');
  });

  it('builds rule formulas', () => {
    expect(ruleTex({ kind: 'translasi', a: 4, b: -2 })).toContain("A'(x + 4,\\; y - 2)");
    expect(ruleTex({ kind: 'rotasi', center: 'O', cx: 0, cy: 0, deg: 90 })).toContain("A'(-y,\\; x)");
    expect(ruleTex({ kind: 'dilatasi', center: 'O', cx: 0, cy: 0, k: 2 })).toContain("A'(2x,\\; 2y)");
  });
});
