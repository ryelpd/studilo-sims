import { describe, expect, it } from 'vitest';
import {
  BOARD,
  PAIRS,
  boardBottomX,
  boardHeight,
  boxEdgeGroups,
  compareRows,
  coneSweep,
  distAt,
  fitDistance,
  isSolid,
  motionPlan,
  pairKind,
  pairMode,
  topLook,
  pairSentence,
  poseAt,
  rampOutcome,
  stackOutcome,
  towerTop,
} from './banding';

describe('2A pairs', () => {
  it('has the PRD pairs', () => {
    expect(PAIRS.map((p) => `${p.left}-${p.right}`)).toEqual([
      'persegi-kubus',
      'persegi_panjang-balok',
      'lingkaran-bola',
      'segitiga-kerucut',
      'persegi-limas_segiempat',
      'segitiga-limas_segitiga',
      'kubus-balok',
      'tabung-kerucut',
      'limas_segiempat-kerucut',
    ]);
    expect(pairMode('limas_segiempat', 'kerucut')).toBe('apex');
    expect(pairMode('kubus', 'balok')).toBe('edges');
    expect(pairMode('persegi', 'kubus')).toBe('plain');
    expect(topLook('limas_segiempat')).toContain('silang');
    expect(pairKind('persegi', 'kubus')).toBe('2d3d');
    expect(pairKind('kubus', 'balok')).toBe('3d3d');
    expect(pairKind('bola', 'persegi')).toBe('bebas');
  });
  it('compares 2D and 3D', () => {
    const rows = compareRows('persegi', 'kubus');
    expect(rows[0].left.text).toContain('2D');
    expect(rows[0].right.text).toContain('3D');
    expect(rows[1].left.text).toContain('tipis');
    expect(rows[1].right.text).toContain('tebal');
    expect(rows.find((r) => r.label.startsWith('Sudut'))!.right.text).toBe('12 rusuk');
    expect(rows.every((r) => r.differ)).toBe(true);
  });
  it('tabung vs kerucut differs in flat faces and apex', () => {
    const rows = compareRows('tabung', 'kerucut');
    expect(rows[2].left.text).toBe('2 datar + 1 lengkung');
    expect(rows[2].right.text).toBe('1 datar + 1 lengkung');
    expect(rows[4].right.text).toBe('1 titik puncak');
    expect(rows[0].differ).toBe(false);
  });
  it('box edges', () => {
    expect(boxEdgeGroups(1, 1, 1)).toEqual([{ len: 1, count: 12 }]);
    expect(boxEdgeGroups(1.7, 0.85, 1).map((g) => g.count)).toEqual([4, 4, 4]);
  });
  it('sentences', () => {
    expect(pairSentence('kubus', 'kubus')).toContain('sama');
    expect(pairSentence('bola', 'persegi')).toContain('bangun datar');
    expect(isSolid('bola')).toBe(true);
    expect(isSolid('lingkaran')).toBe(false);
  });
  it('fits the camera', () => {
    expect(fitDistance(1, 1, 90, 1)).toBeCloseTo(1);
    expect(fitDistance(2, 1, 90, 1)).toBeCloseTo(2);
  });
});

describe('2B board', () => {
  it('outcomes follow the faces', () => {
    expect(rampOutcome('bola', 'landai')).toBe('menggelinding');
    expect(rampOutcome('tabung', 'curam')).toBe('menggelinding');
    expect(rampOutcome('kerucut', 'curam')).toBe('melingkar');
    expect(rampOutcome('kubus', 'landai')).toBe('diam');
    expect(rampOutcome('kubus', 'curam')).toBe('meluncur');
    expect(rampOutcome('balok', 'landai')).toBe('diam');
    expect(rampOutcome('balok', 'curam')).toBe('meluncur');
  });
  it('rollers reach the table and stop inside the run-out', () => {
    for (const id of ['bola', 'tabung'] as const) {
      for (const ang of ['landai', 'curam'] as const) {
        const p = motionPlan(id, ang);
        expect(p.duration).toBeGreaterThan(2);
        expect(p.duration).toBeLessThan(9);
        const end = distAt(p, p.duration);
        expect(end).toBeCloseTo(p.dist, 5);
        const pose = poseAt(id, p.deg, end, 0.385);
        expect(pose.x).toBeGreaterThan(boardBottomX());
        expect(pose.x).toBeLessThan(boardBottomX() + BOARD.runOut + 0.5);
        expect(pose.y).toBeCloseTo(0.385);
        // monotonic
        expect(distAt(p, p.duration / 2)).toBeLessThan(end);
      }
    }
  });
  it('steeper board is faster', () => {
    expect(motionPlan('bola', 'curam').tSlope).toBeLessThan(motionPlan('bola', 'landai').tSlope);
  });
  it('a cube stays on a gentle board', () => {
    const p = motionPlan('kubus', 'landai');
    expect(distAt(p, 3)).toBe(0);
    const start = poseAt('kubus', p.deg, 0, 0.35, 0.35);
    expect(start.y).toBeGreaterThan(0.3);
    expect(start.y).toBeLessThan(boardHeight(p.deg) + 0.5);
  });
  it('pose is continuous round the bottom edge', () => {
    const deg = 22;
    let prev = poseAt('bola', deg, 0, 0.385);
    for (let s = 0.02; s < 6; s += 0.02) {
      const p = poseAt('bola', deg, s, 0.385);
      expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(0.05);
      prev = p;
    }
    let pb = poseAt('balok', deg, 0, 0.3, 0.6);
    for (let s = 0.02; s < 6; s += 0.02) {
      const p = poseAt('balok', deg, s, 0.3, 0.6);
      expect(Math.hypot(p.x - pb.x, p.y - pb.y)).toBeLessThan(0.06);
      pb = p;
    }
  });
  it('cone sweeps and rests', () => {
    const p = motionPlan('kerucut', 'curam');
    const a = coneSweep(p, 0, 1);
    const b = coneSweep(p, p.duration, 1);
    expect(b.psi - a.psi).toBeGreaterThan(1.5);
    expect(coneSweep(p, p.duration * 2, 1)).toEqual(b);
  });
});

describe('limas', () => {
  it('compares and tests a limas', () => {
    const rows = compareRows('persegi', 'limas_segiempat');
    expect(rows[2].right.text).toBe('5 sisi datar');
    expect(rows[3].right.text).toBe('8 rusuk');
    expect(rows[4].right.text).toBe('5 titik sudut (1 puncak)');
    expect(rampOutcome('limas_segiempat', 'curam')).toBe('meluncur');
    expect(rampOutcome('limas_segitiga', 'landai')).toBe('diam');
    expect(stackOutcome(['kubus'], 'limas_segiempat')).toBe('puncak');
    expect(stackOutcome(['kubus', 'limas_segitiga'], 'balok')).toBe('jatuh');
  });
});

describe('2B stacking', () => {
  it('flat faces stack, round ones roll off', () => {
    expect(stackOutcome([], 'kubus')).toBe('tumpuk');
    expect(stackOutcome(['kubus'], 'balok')).toBe('tumpuk');
    expect(stackOutcome(['kubus'], 'tabung')).toBe('tumpuk');
    expect(stackOutcome(['kubus'], 'bola')).toBe('menggelinding');
    expect(stackOutcome(['kubus'], 'kerucut')).toBe('puncak');
    expect(stackOutcome(['kubus', 'kerucut'], 'kubus')).toBe('jatuh');
    expect(stackOutcome(['kubus', 'kubus', 'kubus', 'kubus', 'kubus'], 'kubus')).toBe('penuh');
    expect(towerTop(['kubus', 'balok'], 1)).toBeCloseTo(1.85);
  });
});
