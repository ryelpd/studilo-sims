import { describe, expect, it } from 'vitest';
import { P, angleAt, compareCorresponding, dist, interiorAngles, sideLengths } from './geom';
import {
  IDENTITY_POSE,
  SCENARIOS,
  applyPose,
  consistent,
  diagonalCheck,
  equalityMarks,
  flipPose,
  imageSideName,
  landing,
  rectPts,
  rhombusPts,
  rotatePose,
  scenarioById,
  sideImage,
  snapPose,
  squarePts,
  syaratVerdict,
  validCorrespondences,
  vertexPairOk,
} from './segiEmpat';

const IDENT = [0, 1, 2, 3];

describe('Sub-Lab 3A — syarat ganda', () => {
  const sq = squarePts(6, P(-8, -3));

  it('rhombus with s = 6: sides equal, angles not (90° → 60°)', () => {
    const at90 = syaratVerdict(sq, rhombusPts(6, 90, P(3, -3)));
    expect(at90.verdict).toBe('kongruen');
    const at60 = syaratVerdict(sq, rhombusPts(6, 60, P(3, -3)));
    expect(at60.report.allSides).toBe(true);
    expect(at60.report.allAngles).toBe(false);
    expect(at60.verdict).toBe('hanya-sisi');
    sideLengths(rhombusPts(6, 60, P(0, 0))).forEach((s) => expect(s).toBeCloseTo(6));
  });

  it('rectangle: all angles 90°, sides differ', () => {
    const v = syaratVerdict(sq, rectPts(9, 4, P(3, -3)));
    expect(v.report.allAngles).toBe(true);
    expect(v.report.allSides).toBe(false);
    expect(v.verdict).toBe('hanya-sudut');
    expect(syaratVerdict(sq, rectPts(6, 6, P(3, -3))).verdict).toBe('kongruen');
  });
});

describe('Sub-Lab 3B — scenarios', () => {
  it('every PQRS is congruent to ABCD with A↔P, B↔Q, C↔R, D↔S', () => {
    for (const s of SCENARIOS) {
      const r = compareCorresponding(s.abcd, s.pqrs);
      expect(r.congruent, s.id).toBe(true);
      expect(r.mirrored, s.id).toBe(s.mirrored);
      expect(s.rot % 15, s.id).toBe(0);
      expect(validCorrespondences(s.abcd, s.pqrs).some((c) => c.join() === IDENT.join()), s.id).toBe(true);
    }
  });

  it('the jajar genjang matches the PRD JSON (8/5/8/5, 70/110/70/110)', () => {
    const s = scenarioById('jajar');
    sideLengths(s.pqrs).forEach((v, i) => expect(v).toBeCloseTo([8, 5, 8, 5][i]));
    interiorAngles(s.pqrs).forEach((v, i) => expect(v).toBeCloseTo([70, 110, 70, 110][i]));
    // a parallelogram has a 180° symmetry: A↔R is also a valid correspondence
    expect(validCorrespondences(s.abcd, s.pqrs).map((c) => c.join(''))).toEqual(['0123', '2301']);
  });

  it('a general quadrilateral has exactly one correspondence', () => {
    expect(validCorrespondences(scenarioById('trapesium').abcd, scenarioById('trapesium').pqrs)).toEqual([IDENT]);
    expect(validCorrespondences(scenarioById('cermin').abcd, scenarioById('cermin').pqrs)).toEqual([IDENT]);
  });
});

describe('element matcher', () => {
  const s = scenarioById('jajar');
  const valid = validCorrespondences(s.abcd, s.pqrs);

  it('accepts a vertex pair only when some congruence agrees', () => {
    const none = [null, null, null, null];
    expect(vertexPairOk(valid, none, 0, 0)).toBe(true); // A↔P
    expect(vertexPairOk(valid, none, 0, 2)).toBe(true); // A↔R (half-turn)
    expect(vertexPairOk(valid, none, 0, 1)).toBe(false); // ∠A = 70°, ∠Q = 110°
    const chosen = [0, null, null, null];
    expect(vertexPairOk(valid, chosen, 1, 1)).toBe(true);
    expect(vertexPairOk(valid, chosen, 2, 0)).toBe(false); // P already used
    expect(vertexPairOk(valid, chosen, 1, 3)).toBe(false); // B↔S breaks the order
    expect(consistent(valid, chosen)).toEqual([IDENT]);
  });

  it('maps sides through a mirrored correspondence', () => {
    const corr = [0, 3, 2, 1]; // A↔P, B↔S, C↔R, D↔Q
    expect(sideImage(corr, 0)).toBe(3); // AB ↔ SP (side index 3 = S→P)
    expect(imageSideName(corr, ['P', 'Q', 'R', 'S'], 0)).toBe('PS');
    expect(sideImage(IDENT, 2)).toBe(2);
  });

  it('gives equal tick counts to equal sides', () => {
    expect(equalityMarks([8, 5, 8, 5], 0.05)).toEqual([1, 2, 1, 2]);
    expect(equalityMarks([70, 110, 70, 110], 0.5)).toEqual([1, 2, 1, 2]);
    expect(equalityMarks([7.5, 5, 4.5, 4], 0.05)).toEqual([1, 2, 3, 4]);
  });
});

describe('diagonal split proof', () => {
  const a = scenarioById('jajar').abcd;

  it('pair ABC ≅ PQR needs S-Sd-S (AB, ∠B, BC) from the quadrilateral data', () => {
    const ok = diagonalCheck(a, 0, 'S-Sd-S', false);
    expect(ok.ok).toBe(true);
    expect(ok.lines.map((l) => l.tex)).toEqual(['AB = PQ', '\\angle B = \\angle Q', 'BC = QR']);
    const sss = diagonalCheck(a, 0, 'S-S-S', false);
    expect(sss.ok).toBe(false);
    expect(sss.missing[0]).toContain('AC = PR');
    expect(diagonalCheck(a, 0, 'Sd-S-Sd', false).ok).toBe(false);
    expect(diagonalCheck(a, 0, 'Sd-Sd-S', false).ok).toBe(false);
  });

  it('pair ADC ≅ PSR: S-Sd-S as in the JSON, other criteria once AC = PR is known', () => {
    const sas = diagonalCheck(a, 1, 'S-Sd-S', true);
    expect(sas.ok).toBe(true);
    expect(sas.statement).toBe('\\triangle ADC \\cong \\triangle PSR');
    expect(sas.lines.map((l) => l.tex)).toEqual(['AD = PS', '\\angle D = \\angle S', 'DC = SR']);
    expect(diagonalCheck(a, 1, 'S-S-S', true).ok).toBe(true);
    expect(diagonalCheck(a, 1, 'Sd-S-Sd', true).ok).toBe(true);
    expect(diagonalCheck(a, 1, 'S-S-S', false).ok).toBe(false);
  });

  it('the split angles add up to the quad angle', () => {
    const [A, B, C, D] = a;
    expect(angleAt(B, A, C) + angleAt(C, A, D)).toBeCloseTo(70);
  });
});

describe('manual rigid pose', () => {
  it('rotating 15° steps and flipping brings each PQRS back onto ABCD', () => {
    for (const s of SCENARIOS) {
      let pose = IDENTITY_POSE;
      if (s.mirrored) pose = flipPose(pose);
      const steps = s.mirrored ? s.rot / 15 : -s.rot / 15;
      for (let k = 0; k < Math.abs(steps); k++) pose = rotatePose(pose, Math.sign(steps) * 15);
      // move roughly: off by 0.3 cm, then snap
      pose = { ...pose, dx: -13 + 0.3, dy: 0.2 };
      const snapped = snapPose(s.pqrs, pose, s.abcd)!;
      expect(snapped, s.id).not.toBeNull();
      const moved = applyPose(s.pqrs, snapped);
      moved.forEach((p, i) => expect(dist(p, s.abcd[i]), s.id).toBeLessThan(1e-6));
      expect(landing(moved, s.abcd)).toEqual(IDENT);
    }
  });

  it('does not snap when the orientation is wrong', () => {
    const s = scenarioById('cermin');
    expect(snapPose(s.pqrs, { dx: -13, dy: 0, rot: -30, flip: false }, s.abcd)).toBeNull();
  });

  it('a flip after a rotation reverses the rotation sense', () => {
    const p = flipPose(rotatePose(IDENTITY_POSE, 30));
    expect(p).toEqual({ dx: 0, dy: 0, rot: -30, flip: true });
  });
});
