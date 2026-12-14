import { describe, expect, it } from 'vitest';
import { area, applyAll } from './transform';
import {
  BATIK_TILE,
  DENAH_PLAN,
  FOTO_RECT,
  POCKETS,
  ROBOT_LEVELS,
  RobotMove,
  alongPolyline,
  applyChain,
  batikBlock,
  batikCopies,
  batikFit,
  billiardShot,
  robotPoseAt,
  simulateRobot,
} from './scenarios';

describe('robot navigation', () => {
  const L1 = ROBOT_LEVELS[0];

  it('reaches the target with the right heading', () => {
    const moves: RobotMove[] = [
      { kind: 'translasi', a: 0, b: 4 },
      { kind: 'translasi', a: 7, b: 0 },
      { kind: 'rotasi', deg: 90 },
    ];
    const sim = simulateRobot(L1, moves);
    expect(sim.collision).toBeNull();
    expect(sim.reached).toBe(true);
    expect(sim.success).toBe(true);
    expect(sim.poses.map((p) => [p.x, p.y, p.heading])).toEqual([
      [1, 1, 0],
      [1, 5, 0],
      [8, 5, 0],
      [8, 5, 90],
    ]);
  });

  it('reaching the cell with the wrong heading is not yet a success', () => {
    const sim = simulateRobot(L1, [
      { kind: 'translasi', a: 0, b: 4 },
      { kind: 'translasi', a: 7, b: 0 },
    ]);
    expect(sim.reached).toBe(true);
    expect(sim.headingOk).toBe(false);
    expect(sim.success).toBe(false);
  });

  it('the diagonal shortcut collides with a crate and stops in front of it', () => {
    const sim = simulateRobot(L1, [{ kind: 'translasi', a: 7, b: 4 }, { kind: 'rotasi', deg: 90 }]);
    expect(sim.collision?.reason).toBe('rintangan');
    expect(sim.collision?.move).toBe(0);
    expect(sim.segments).toHaveLength(1);
    const stop = sim.poses[1];
    expect(stop.x).toBeGreaterThan(1);
    expect(stop.x).toBeLessThan(4);
  });

  it('leaving the map hits the wall', () => {
    const sim = simulateRobot(L1, [{ kind: 'translasi', a: -2, b: 0 }]);
    expect(sim.collision?.reason).toBe('dinding');
  });

  it('every level has a collision-free solution', () => {
    const solutions: RobotMove[][] = [
      [
        { kind: 'translasi', a: 0, b: 4 },
        { kind: 'translasi', a: 7, b: 0 },
        { kind: 'rotasi', deg: 90 },
      ],
      [
        { kind: 'translasi', a: 4, b: 0 },
        { kind: 'translasi', a: 0, b: -5 },
        { kind: 'translasi', a: 4, b: 0 },
        { kind: 'translasi', a: 0, b: -1 },
        { kind: 'rotasi', deg: -90 },
      ],
      [
        { kind: 'translasi', a: 1, b: 0 },
        { kind: 'translasi', a: 0, b: 4 },
        { kind: 'translasi', a: 5, b: 0 },
        { kind: 'rotasi', deg: 90 },
      ],
    ];
    ROBOT_LEVELS.forEach((lv, i) => expect(simulateRobot(lv, solutions[i]).success).toBe(true));
  });

  it('robotPoseAt interpolates along the plan', () => {
    const moves: RobotMove[] = [
      { kind: 'translasi', a: 0, b: 4 },
      { kind: 'rotasi', deg: 90 },
    ];
    const sim = simulateRobot(L1, moves);
    expect(robotPoseAt(sim, 2, 0)).toEqual({ x: 1, y: 1, heading: 0 });
    expect(robotPoseAt(sim, 2, 0.25)).toEqual({ x: 1, y: 3, heading: 0 });
    expect(robotPoseAt(sim, 2, 1)).toEqual({ x: 1, y: 5, heading: 90 });
  });
});

describe('batik tessellation', () => {
  const tileBox = (chain: Parameters<typeof applyChain>[0]) => {
    const corners = [
      { x: 0, y: 0 },
      { x: BATIK_TILE, y: 0 },
      { x: BATIK_TILE, y: BATIK_TILE },
      { x: 0, y: BATIK_TILE },
    ].map((p) => applyChain(chain, p));
    return [Math.min(...corners.map((p) => p.x)), Math.min(...corners.map((p) => p.y))];
  };

  it('reflection and rotation blocks tile a 4 × 4 square without overlap', () => {
    for (const gen of ['refleksi', 'rotasi90'] as const) {
      const b = batikBlock(gen);
      expect([b.w, b.h]).toEqual([4, 4]);
      const boxes = b.chains.map(tileBox).map(([x, y]) => `${Math.round(x)},${Math.round(y)}`);
      expect(new Set(boxes)).toEqual(new Set(['0,0', '2,0', '0,2', '2,2']));
    }
  });

  it('half-turn block is 4 × 2', () => {
    const b = batikBlock('rotasi180');
    expect(b.chains.map(tileBox).map(([x, y]) => `${Math.round(x)},${Math.round(y)}`)).toEqual(['0,0', '2,0']);
  });

  it('copies fill the fabric with the translation vector', () => {
    const copies = batikCopies('refleksi', 4, 4);
    expect(copies).toHaveLength(3 * 2 * 4);
    expect(copies[copies.length - 1].shift).toEqual({ x: 8, y: 4 });
  });

  it('detects gaps and overlaps', () => {
    expect(batikFit('refleksi', 4, 4).perfect).toBe(true);
    expect(batikFit('refleksi', 5, 4)).toEqual({ x: 'celah', y: 'pas', perfect: false });
    expect(batikFit('translasi', 1, 2)).toEqual({ x: 'tumpang', y: 'pas', perfect: false });
  });
});

describe('scaling floor plans and photos', () => {
  it('area scales by k²', () => {
    expect(area(DENAH_PLAN)).toBe(24);
    expect(area(FOTO_RECT)).toBe(12);
    for (const k of [0.5, 2, 3]) {
      const img = applyAll({ kind: 'dilatasi', center: 'O', cx: 0, cy: 0, k }, DENAH_PLAN);
      expect(area(img)).toBeCloseTo(24 * k * k, 9);
    }
  });
});

describe('billiard shot', () => {
  it('one cushion: aim at the reflected pocket', () => {
    const shot = billiardShot({ x: 2, y: 3 }, 4, ['bawah']); // pocket (6, 6)
    expect(shot.valid).toBe(true);
    expect(shot.virtuals[0]).toEqual({ x: 6, y: -6 });
    expect(shot.points[1].y).toBe(0);
    expect(shot.points[1].x).toBeCloseTo(2 + 4 / 3, 9);
    expect(shot.points[2]).toEqual(POCKETS[4]);
  });

  it('angle of incidence equals angle of reflection', () => {
    const shot = billiardShot({ x: 2, y: 3 }, 4, ['bawah']);
    const [b, p, t] = shot.points;
    const inAng = Math.atan2(b.y - p.y, Math.abs(b.x - p.x));
    const outAng = Math.atan2(t.y - p.y, Math.abs(t.x - p.x));
    expect(inAng).toBeCloseTo(outAng, 9);
  });

  it('two cushions reflect twice (last cushion first)', () => {
    const shot = billiardShot({ x: 3, y: 2 }, 2, ['kiri', 'atas']); // pocket (12, 0)
    expect(shot.virtuals).toEqual([
      { x: -12, y: 12 },
      { x: 12, y: 12 },
      { x: 12, y: 0 },
    ]);
    expect(shot.valid).toBe(true);
    expect(shot.points).toEqual([
      { x: 3, y: 2 },
      { x: 0, y: 4 },
      { x: 3, y: 6 },
      { x: 12, y: 0 },
    ]);
    expect(shot.angles[0]).toBeCloseTo(shot.angles[0], 9);
  });

  it('reports a bounce outside the chosen cushion', () => {
    expect(billiardShot({ x: 3, y: 2 }, 2, ['atas', 'kiri']).problem).toBe('di-luar-tepi');
  });

  it('rejects a pocket lying on the last cushion and repeated cushions', () => {
    expect(billiardShot({ x: 2, y: 3 }, 4, ['atas']).problem).toBe('sasaran-di-tepi');
    expect(billiardShot({ x: 2, y: 3 }, 4, ['kiri', 'kiri']).problem).toBe('tepi-sama');
  });

  it('flags a path through another pocket', () => {
    const shot = billiardShot({ x: 9, y: 0.2 }, 0, []);
    expect(shot.problem).toBe('lubang-lain');
    expect(shot.points[shot.points.length - 1]).toEqual(POCKETS[1]);
  });

  it('alongPolyline walks by distance', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 3, y: 1 },
    ];
    expect(alongPolyline(pts, 0.75)).toEqual({ x: 3, y: 0 });
    expect(alongPolyline(pts, 1)).toEqual({ x: 3, y: 1 });
  });
});
