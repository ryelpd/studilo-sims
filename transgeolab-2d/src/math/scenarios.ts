/* ============================================================================
 * Math behind the four real-world scenarios of Modul 3:
 *   robot navigation (translations + 90° turns on a grid map with crates),
 *   batik / tessellation (a motif tile repeated by reflections, rotations and
 *   translations), photo & floor-plan scaling (dilation, area × k²) and the
 *   billiard shot (reflect the pocket across cushions to find the aim point).
 * ========================================================================== */

import { Pt, Refleksi, Transform, apply, reflectPoint } from './transform';

const clean = (v: number) => {
  const r = Math.round(v * 1e9) / 1e9;
  return Object.is(r, -0) ? 0 : r;
};

/* =================================================================== robot */

export interface RobotLevel {
  name: string;
  /** cells are centred on integer points 1..w × 1..h */
  w: number;
  h: number;
  start: Pt;
  /** 0 = right (+x), 90 = up, 180 = left, 270 = down */
  startHeading: number;
  target: Pt;
  targetHeading: number;
  obstacles: Pt[];
  hint: string;
}

const col = (x: number, y0: number, y1: number): Pt[] => Array.from({ length: y1 - y0 + 1 }, (_, i) => ({ x, y: y0 + i }));
const row = (y: number, x0: number, x1: number): Pt[] => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));

export const ROBOT_LEVELS: RobotLevel[] = [
  {
    name: 'Gudang 1',
    w: 9,
    h: 6,
    start: { x: 1, y: 1 },
    startHeading: 0,
    target: { x: 8, y: 5 },
    targetHeading: 90,
    obstacles: [...col(4, 1, 4), ...col(7, 1, 3)],
    hint: 'Jalan pintas diagonal T(7, 4) menabrak peti. Coba naik dulu, baru ke kanan.',
  },
  {
    name: 'Gudang 2',
    w: 10,
    h: 7,
    start: { x: 1, y: 7 },
    startHeading: 0,
    target: { x: 9, y: 1 },
    targetHeading: 270,
    obstacles: [...col(3, 1, 5), ...col(6, 3, 7), { x: 9, y: 3 }, { x: 9, y: 4 }, { x: 10, y: 4 }],
    hint: 'Robot harus menghadap ke bawah (270°) saat tiba. Putaran −90° = searah jarum jam.',
  },
  {
    name: 'Gudang 3',
    w: 10,
    h: 7,
    start: { x: 2, y: 2 },
    startHeading: 90,
    target: { x: 8, y: 6 },
    targetHeading: 180,
    obstacles: [...col(5, 1, 5), ...row(5, 7, 9), { x: 2, y: 4 }, { x: 9, y: 2 }],
    hint: 'Peti di (2, 4) menghalangi jalan lurus ke atas. Geser ke samping dulu.',
  },
];

export type RobotMove = { kind: 'translasi'; a: number; b: number } | { kind: 'rotasi'; deg: number };

export interface RobotPose {
  x: number;
  y: number;
  heading: number;
}

export interface RobotSegment {
  from: RobotPose;
  to: RobotPose;
}

export interface RobotSim {
  /** pose after each executed move (index 0 = start) */
  poses: RobotPose[];
  /** one animation segment per executed move (the colliding one stops early) */
  segments: RobotSegment[];
  collision: { move: number; at: Pt; reason: 'rintangan' | 'dinding' } | null;
  reached: boolean;
  headingOk: boolean;
  success: boolean;
}

export const normHeading = (h: number) => ((Math.round(h) % 360) + 360) % 360;

/** Half the size of a crate plus the robot radius (centre distances below this collide). */
const HIT = 0.8;

export function robotHits(level: RobotLevel, p: Pt): 'rintangan' | 'dinding' | null {
  if (p.x < 1 - 1e-9 || p.x > level.w + 1e-9 || p.y < 1 - 1e-9 || p.y > level.h + 1e-9) return 'dinding';
  for (const o of level.obstacles) if (Math.abs(o.x - p.x) < HIT - 1e-9 && Math.abs(o.y - p.y) < HIT - 1e-9) return 'rintangan';
  return null;
}

export function simulateRobot(level: RobotLevel, moves: RobotMove[]): RobotSim {
  let pose: RobotPose = { x: level.start.x, y: level.start.y, heading: normHeading(level.startHeading) };
  const poses = [pose];
  const segments: RobotSegment[] = [];
  let collision: RobotSim['collision'] = null;
  for (let i = 0; i < moves.length && !collision; i++) {
    const m = moves[i];
    if (m.kind === 'rotasi') {
      const next = { ...pose, heading: pose.heading + m.deg };
      segments.push({ from: pose, to: next });
      pose = { ...next, heading: normHeading(next.heading) };
      poses.push(pose);
      continue;
    }
    const L = Math.hypot(m.a, m.b);
    const n = Math.max(1, Math.ceil(L / 0.04));
    let free = { x: pose.x, y: pose.y };
    for (let s = 1; s <= n; s++) {
      const q = { x: pose.x + (m.a * s) / n, y: pose.y + (m.b * s) / n };
      const hit = robotHits(level, q);
      if (hit) {
        collision = { move: i, at: { x: clean(q.x), y: clean(q.y) }, reason: hit };
        break;
      }
      free = q;
    }
    const next = collision ? { x: clean(free.x), y: clean(free.y), heading: pose.heading } : { x: clean(pose.x + m.a), y: clean(pose.y + m.b), heading: pose.heading };
    segments.push({ from: pose, to: next });
    pose = next;
    poses.push(pose);
  }
  const reached = !collision && Math.abs(pose.x - level.target.x) < 1e-9 && Math.abs(pose.y - level.target.y) < 1e-9;
  const headingOk = normHeading(pose.heading) === normHeading(level.targetHeading);
  return { poses, segments, collision, reached, headingOk, success: reached && headingOk };
}

/** Pose along the plan; progress 0..1 spans all moves (the robot waits after a collision). */
export function robotPoseAt(sim: RobotSim, moveCount: number, progress: number): RobotPose {
  const n = Math.max(1, moveCount);
  const s = Math.min(n, Math.max(0, progress * n));
  const i = Math.floor(s);
  if (i >= sim.segments.length) return sim.poses[sim.poses.length - 1];
  const seg = sim.segments[i];
  const u = s - i;
  const k = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
  return {
    x: seg.from.x + (seg.to.x - seg.from.x) * k,
    y: seg.from.y + (seg.to.y - seg.from.y) * k,
    heading: seg.from.heading + (seg.to.heading - seg.from.heading) * k,
  };
}

/* =================================================================== batik */

export type BatikGen = 'translasi' | 'refleksi' | 'rotasi90' | 'rotasi180';

/** Side of the square motif tile [0, TILE]². */
export const BATIK_TILE = 2;
export const BATIK_FABRIC = { w: 12, h: 8 };

export interface BatikBlock {
  /** transformation chain per tile of the block (first = the motif itself) */
  chains: Transform[][];
  w: number;
  h: number;
}

const M = (mirror: 'x=h' | 'y=k', v: number): Refleksi => ({ kind: 'refleksi', mirror, h: mirror === 'x=h' ? v : 0, k: mirror === 'y=k' ? v : 0 });
const R = (cx: number, cy: number, deg: number): Transform => ({ kind: 'rotasi', center: 'P', cx, cy, deg });

export function batikBlock(gen: BatikGen): BatikBlock {
  const s = BATIK_TILE;
  switch (gen) {
    case 'translasi':
      return { chains: [[]], w: s, h: s };
    case 'refleksi':
      return { chains: [[], [M('x=h', s)], [M('y=k', s)], [M('x=h', s), M('y=k', s)]], w: 2 * s, h: 2 * s };
    case 'rotasi90':
      return { chains: [[], [R(s, s, 90)], [R(s, s, 180)], [R(s, s, 270)]], w: 2 * s, h: 2 * s };
    case 'rotasi180':
      return { chains: [[], [R(s, s / 2, 180)]], w: 2 * s, h: s };
  }
}

export interface BatikCopy {
  chain: Transform[];
  shift: Pt;
  tile: number;
  block: number;
}

export const BATIK_MAX_REPEAT = 8;

export function batikRepeats(a: number, b: number) {
  return {
    nx: Math.min(BATIK_MAX_REPEAT, Math.max(1, Math.ceil((BATIK_FABRIC.w - 1e-9) / Math.max(0.5, a)))),
    ny: Math.min(BATIK_MAX_REPEAT, Math.max(1, Math.ceil((BATIK_FABRIC.h - 1e-9) / Math.max(0.5, b)))),
  };
}

/** Every copy of the motif, in build order (block by block, row by row). */
export function batikCopies(gen: BatikGen, a: number, b: number): BatikCopy[] {
  const block = batikBlock(gen);
  const { nx, ny } = batikRepeats(a, b);
  const out: BatikCopy[] = [];
  let bi = 0;
  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      block.chains.forEach((chain, tile) => out.push({ chain, shift: { x: ix * a, y: iy * b }, tile, block: bi }));
      bi++;
    }
  }
  return out;
}

export const applyChain = (chain: Transform[], p: Pt) => chain.reduce((q, t) => apply(t, q), p);

export type BatikFitAxis = 'pas' | 'celah' | 'tumpang';

export function batikFit(gen: BatikGen, a: number, b: number): { x: BatikFitAxis; y: BatikFitAxis; perfect: boolean } {
  const block = batikBlock(gen);
  const f = (v: number, size: number): BatikFitAxis => (Math.abs(v - size) < 1e-9 ? 'pas' : v > size ? 'celah' : 'tumpang');
  const x = f(a, block.w), y = f(b, block.h);
  return { x, y, perfect: x === 'pas' && y === 'pas' };
}

/* ============================================================ denah & foto */

export type DenahMode = 'denah' | 'foto';

/** L-shaped floor plan A..F (area 24). */
export const DENAH_PLAN: Pt[] = [
  { x: 1, y: 1 },
  { x: 7, y: 1 },
  { x: 7, y: 4 },
  { x: 4, y: 4 },
  { x: 4, y: 6 },
  { x: 1, y: 6 },
];

/** 4 × 3 photo A..D (area 12). */
export const FOTO_RECT: Pt[] = [
  { x: 1, y: 1 },
  { x: 5, y: 1 },
  { x: 5, y: 4 },
  { x: 1, y: 4 },
];

export const DENAH_K_CHOICES = [0.5, 2, 3];

/* ================================================================== biliar */

export type Cushion = 'bawah' | 'atas' | 'kiri' | 'kanan';

export const CUSHIONS: Cushion[] = ['bawah', 'atas', 'kiri', 'kanan'];

export const TABLE = { w: 12, h: 6 };

export const POCKETS: Pt[] = [
  { x: 0, y: 0 },
  { x: TABLE.w / 2, y: 0 },
  { x: TABLE.w, y: 0 },
  { x: 0, y: TABLE.h },
  { x: TABLE.w / 2, y: TABLE.h },
  { x: TABLE.w, y: TABLE.h },
];

export const POCKET_LABEL = ['kiri bawah', 'tengah bawah', 'kanan bawah', 'kiri atas', 'tengah atas', 'kanan atas'];

/** Radius (graph units) within which the ball drops into a pocket. */
export const POCKET_R = 0.42;

export function cushionMirror(c: Cushion): Refleksi {
  switch (c) {
    case 'bawah':
      return { kind: 'refleksi', mirror: 'sumbu-x', h: 0, k: 0 };
    case 'kiri':
      return { kind: 'refleksi', mirror: 'sumbu-y', h: 0, k: 0 };
    case 'atas':
      return { kind: 'refleksi', mirror: 'y=k', h: 0, k: TABLE.h };
    case 'kanan':
      return { kind: 'refleksi', mirror: 'x=h', h: TABLE.w, k: 0 };
  }
}

export const CUSHION_LINE: Record<Cushion, string> = {
  bawah: 'y = 0',
  atas: `y = ${TABLE.h}`,
  kiri: 'x = 0',
  kanan: `x = ${TABLE.w}`,
};

export const onCushion = (p: Pt, c: Cushion) =>
  c === 'bawah' ? Math.abs(p.y) < 1e-9 : c === 'atas' ? Math.abs(p.y - TABLE.h) < 1e-9 : c === 'kiri' ? Math.abs(p.x) < 1e-9 : Math.abs(p.x - TABLE.w) < 1e-9;

export type ShotProblem = 'tepi-sama' | 'sasaran-di-tepi' | 'di-luar-tepi' | 'lubang-lain';

export interface BilliardShot {
  cushions: Cushion[];
  /** reflected targets: virtuals[0] is the aim point, the last one is the target itself */
  virtuals: Pt[];
  /** ball, bounce points…, target (truncated where the shot fails) */
  points: Pt[];
  /** angle (°) between the path and each cushion at the bounce */
  angles: number[];
  valid: boolean;
  problem: ShotProblem | null;
}

function distToSegment(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const L2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2));
  return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
}

/** Intersection parameter of P→Q with a cushion line. */
function hitCushion(P: Pt, Q: Pt, c: Cushion): { t: number; p: Pt } | null {
  const vertical = c === 'kiri' || c === 'kanan';
  const v = c === 'bawah' || c === 'kiri' ? 0 : vertical ? TABLE.w : TABLE.h;
  const from = vertical ? P.x : P.y, to = vertical ? Q.x : Q.y;
  if (Math.abs(to - from) < 1e-12) return null;
  const t = (v - from) / (to - from);
  return { t, p: { x: clean(P.x + (Q.x - P.x) * t), y: clean(P.y + (Q.y - P.y) * t) } };
}

export function billiardShot(ball: Pt, pocket: number, cushions: Cushion[]): BilliardShot {
  const target = POCKETS[pocket];
  // virtual targets: W_n = T, W_k = M_{c_k}(W_{k+1})
  const virtuals: Pt[] = [target];
  for (let k = cushions.length - 1; k >= 0; k--) virtuals.unshift(reflectPoint(cushionMirror(cushions[k]), virtuals[0]));
  const shot: BilliardShot = { cushions, virtuals, points: [ball], angles: [], valid: false, problem: null };
  for (let k = 1; k < cushions.length; k++) if (cushions[k] === cushions[k - 1]) return { ...shot, problem: 'tepi-sama' };
  if (cushions.length && onCushion(target, cushions[cushions.length - 1])) return { ...shot, problem: 'sasaran-di-tepi' };
  let P = ball;
  for (let k = 0; k < cushions.length; k++) {
    const c = cushions[k];
    const hit = hitCushion(P, virtuals[k], c);
    if (!hit || hit.t <= 1e-9 || hit.t >= 1) return { ...shot, problem: 'di-luar-tepi' };
    const q = hit.p;
    const inside = c === 'bawah' || c === 'atas' ? q.x > 1e-9 && q.x < TABLE.w - 1e-9 : q.y > 1e-9 && q.y < TABLE.h - 1e-9;
    if (!inside) return { ...shot, problem: 'di-luar-tepi' };
    const dx = q.x - P.x, dy = q.y - P.y;
    const along = c === 'bawah' || c === 'atas' ? Math.abs(dx) : Math.abs(dy);
    const across = c === 'bawah' || c === 'atas' ? Math.abs(dy) : Math.abs(dx);
    shot.angles.push((Math.atan2(across, along) * 180) / Math.PI);
    shot.points.push(q);
    P = q;
  }
  shot.points.push(target);
  // does the ball fall into another pocket on the way?
  for (let s = 0; s < shot.points.length - 1; s++) {
    const a = shot.points[s], b = shot.points[s + 1];
    for (let i = 0; i < POCKETS.length; i++) {
      if (i === pocket) continue;
      if (distToSegment(POCKETS[i], a, b) < POCKET_R) {
        shot.points = shot.points.slice(0, s + 1).concat(POCKETS[i]);
        return { ...shot, problem: 'lubang-lain' };
      }
    }
  }
  return { ...shot, valid: true };
}

export const SHOT_PROBLEM_TEXT: Record<ShotProblem, string> = {
  'tepi-sama': 'Dua pantulan berturut-turut tidak bisa pada tepi yang sama.',
  'sasaran-di-tepi': 'Lubang sasaran terletak pada tepi pantul terakhir, jadi bayangannya berimpit dengan lubang itu sendiri. Pilih tepi lain.',
  'di-luar-tepi': 'Garis bidik tidak mengenai tepi yang dipilih di dalam meja. Coba urutan tepi lain atau pindahkan bola.',
  'lubang-lain': 'Lintasan melewati lubang lain, bola jatuh lebih dulu. Geser bola sedikit.',
};

/** Point at distance fraction u along a polyline. */
export function alongPolyline(points: Pt[], u: number): Pt {
  if (points.length < 2) return points[0];
  const lens = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  const total = lens.reduce((s, l) => s + l, 0) || 1;
  let d = Math.max(0, Math.min(1, u)) * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const f = lens[i] ? Math.min(1, d / lens[i]) : 1;
      return { x: points[i].x + (points[i + 1].x - points[i].x) * f, y: points[i].y + (points[i + 1].y - points[i].y) * f };
    }
    d -= lens[i];
  }
  return points[points.length - 1];
}
