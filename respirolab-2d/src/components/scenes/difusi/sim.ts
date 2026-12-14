import { DifusiResult, boundDots, capillaryPO2, saturation, visualOxy } from '../../../math/difusi';
import { AlvLayout, JarLayout, cellAt } from './layout';
import { C, mix, rbcColor } from './colors';

/* ============================================================================
 * Particle simulation for the two zones (plain TS, no React). Positions are
 * in WORLD units; `draw` paints onto a Canvas 2D overlay with the stage map.
 *
 *  Zona 1  O₂: air → (hits membrane in the contact region, p ∝ 1/T) → cross
 *              → plasma → absorbed by the nearest red blood cell.
 *          CO₂: plasma (enters with venous blood) → cross up → exhaled via
 *              the bronchiole.
 *          Hb dots follow the model's capillary PO₂ profile.
 *  Zona 2  Each Hb dot lost along the capillary releases O₂ → interstitial
 *          fluid → cell → mitochondrion (consumed) → CO₂ → back to plasma.
 * ========================================================================== */

type State =
  | 'air'
  | 'cross'
  | 'plasma'
  | 'co2in'
  | 'co2up'
  | 'exhale'
  | 'release'
  | 'gap'
  | 'cell'
  | 'co2cell'
  | 'co2gap'
  | 'co2cap';

interface Part {
  kind: 'o2' | 'co2';
  st: State;
  x: number;
  y: number;
  th: number;
  age: number;
  /** fade-out timer (≥ 0 while fading) */
  fade: number;
  tgt: number;
  mito: number;
}

interface Rbc {
  zone: 1 | 2;
  x: number;
  dy: number;
  phase: number;
  dots: number;
}

interface Flash {
  x: number;
  y: number;
  t: number;
  color: string;
  r: number;
}

interface Pending {
  x: number;
  y: number;
  t: number;
  cell: number;
}

const TAU = Math.PI * 2;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class DifusiSim {
  A: AlvLayout | null = null;
  J: JarLayout | null = null;
  res: DifusiResult | null = null;
  parts: Part[] = [];
  rbcs: Rbc[] = [];
  flashes: Flash[] = [];
  pending: Pending[] = [];
  private spawnO2 = 0;
  private spawnCo2 = 0;
  private sprites = new Map<string, HTMLCanvasElement>();
  warmed = false;

  configure(A: AlvLayout | null, J: JarLayout | null, res: DifusiResult) {
    this.A = A;
    this.J = J;
    this.res = res;
    const hb = res.params.hb;
    const want = (on: boolean) => (on ? Math.max(3, Math.round((10 * hb) / 14)) : 0);
    this.fitRbcs(1, want(!!A));
    this.fitRbcs(2, want(!!J));
    // drop particles that the new geometry no longer allows
    if (A) {
      for (const p of this.parts) {
        if (p.st === 'air' && !A.air(p.x, p.y, 2) && p.fade < 0) p.fade = 0.3;
      }
    }
  }

  private fitRbcs(zone: 1 | 2, n: number) {
    const mine = this.rbcs.filter((r) => r.zone === zone);
    if (mine.length === n) return;
    const others = this.rbcs.filter((r) => r.zone !== zone);
    const L = zone === 1 ? this.A : this.J;
    if (!L || n === 0) {
      this.rbcs = others;
      return;
    }
    const span = L.cx1 - L.cx0 + 80 * L.u;
    const start = mine.length ? mine[0].x : L.cx0;
    const fresh: Rbc[] = [];
    for (let i = 0; i < n; i++) {
      let x = start + (i * span) / n;
      while (x > L.cx1 + 40 * L.u) x -= span;
      fresh.push({ zone, x, dy: rand(-0.18, 0.18), phase: rand(0, TAU), dots: 1 });
    }
    // initial dot state follows the profile
    for (const r of fresh) r.dots = zone === 1 ? boundDots(this.vis1(r.x)) : boundDots(this.vis2(r.x));
    this.rbcs = [...others, ...fresh];
  }

  /* ------------------------------------------------------------- profile */

  private vA(): number {
    return this.res ? visualOxy(this.res.spo2 / 100) : 1;
  }

  /** visual oxygenation of a cell at x in the lung capillary */
  vis1(x: number): number {
    const A = this.A;
    const r = this.res;
    if (!A || !r) return 0;
    const f = (x - A.c0) / Math.max(1, A.c1 - A.c0);
    if (f <= 0) return 0;
    return Math.min(this.vA(), visualOxy(saturation(capillaryPO2(r, f))));
  }

  /** visual oxygenation of a cell at x in the tissue capillary */
  vis2(x: number): number {
    const J = this.J;
    if (!J) return 0;
    const a = J.cx0 + 90 * J.u;
    const b = J.cx1 - 160 * J.u;
    const f = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return this.vA() * (1 - f);
  }

  private flowV(u: number) {
    return 105 * u * ((this.res?.params.aliran ?? 100) / 100);
  }

  /* ---------------------------------------------------------------- init */

  prewarm() {
    if (!this.res) return;
    const A = this.A;
    if (A) {
      const n = this.targetAirO2();
      for (let i = 0; i < n * 4 && this.parts.filter((p) => p.st === 'air').length < n; i++) {
        const x = rand(A.sac.x, A.sac.x + A.sac.w);
        const y = rand(A.sac.y, A.sac.y + A.sac.h);
        if (A.air(x, y, 8 * A.u)) this.parts.push(this.mk('o2', 'air', x, y));
      }
    }
    for (let i = 0; i < 260; i++) this.step(1 / 30);
    this.warmed = true;
  }

  private mk(kind: 'o2' | 'co2', st: State, x: number, y: number, th = rand(0, TAU)): Part {
    return { kind, st, x, y, th, age: 0, fade: -1, tgt: -1, mito: 0 };
  }

  private targetAirO2(): number {
    const A = this.A;
    const r = this.res;
    if (!A || !r) return 0;
    return Math.round((8 + (34 * (r.params.po2 - 40)) / 60) * Math.sqrt(A.u));
  }

  /* ---------------------------------------------------------------- step */

  step(dt: number) {
    if (dt <= 0 || !this.res) return;
    const r = this.res;
    const A = this.A;
    const J = this.J;
    const tebal = r.params.tebal;

    // red blood cells
    for (const c of this.rbcs) {
      const L = c.zone === 1 ? A : J;
      if (!L) continue;
      c.x += this.flowV(L.u) * dt;
      c.phase += dt * 2;
      const span = L.cx1 - L.cx0 + 80 * L.u;
      if (c.x > L.cx1 + 40 * L.u) {
        c.x -= span;
        c.dots = c.zone === 1 ? 1 : boundDots(this.vA());
      }
      const y = this.rbcY(c);
      if (c.zone === 1) {
        const target = boundDots(this.vis1(c.x));
        if (target > c.dots) {
          c.dots++;
          this.absorbNear(c.x, y, 90 * L.u);
        }
      } else {
        const target = boundDots(this.vis2(c.x));
        while (target < c.dots) {
          c.dots--;
          for (let k = 0; k < 2; k++) {
            const p = this.mk('o2', 'release', c.x + rand(-10, 10) * L.u, y + 10 * L.u, Math.PI / 2);
            this.parts.push(p);
          }
        }
      }
    }

    // fresh air keeps the alveolus O₂ level (∝ PO₂)
    if (A) {
      const n = this.parts.reduce((k, p) => k + (p.kind === 'o2' && (p.st === 'air' || p.st === 'cross') ? 1 : 0), 0);
      this.spawnO2 += dt;
      if (n < this.targetAirO2() && this.spawnO2 > 0.1) {
        this.spawnO2 = 0;
        this.parts.push(this.mk('o2', 'air', A.bx + rand(-0.25, 0.25) * A.inletW, A.sac.y + 22 * A.u, Math.PI / 2 + rand(-0.3, 0.3)));
      }
      // venous blood brings CO₂
      this.spawnCo2 += dt * 2.4 * (r.params.aliran / 100) * Math.sqrt(A.u);
      while (this.spawnCo2 > 1) {
        this.spawnCo2 -= 1;
        this.parts.push(this.mk('co2', 'co2in', A.cx0 + rand(0, 40), rand(A.capTop + 12 * A.u, A.capBot - 12 * A.u)));
      }
    }

    // pending CO₂ produced in mitochondria
    if (J) {
      for (const q of this.pending) q.t -= dt;
      const ready = this.pending.filter((q) => q.t <= 0);
      if (ready.length) {
        this.pending = this.pending.filter((q) => q.t > 0);
        for (const q of ready) {
          const p = this.mk('co2', 'co2cell', q.x, q.y, -Math.PI / 2 + rand(-0.8, 0.8));
          p.tgt = q.cell;
          this.parts.push(p);
        }
      }
    }

    const pCrossO2 = 0.55 * (0.5 / tebal);
    const pCrossCo2 = 0.55 * Math.sqrt(0.5 / tebal);
    const keep: Part[] = [];
    for (const p of this.parts) {
      p.age += dt;
      if (p.fade >= 0) {
        p.fade -= dt;
        if (p.fade <= 0) continue;
      }
      const alive = A && (p.st === 'air' || p.st === 'cross' || p.st === 'plasma' || p.st === 'co2in' || p.st === 'co2up' || p.st === 'exhale')
        ? this.stepLung(p, A, dt, pCrossO2, pCrossCo2)
        : J
          ? this.stepTissue(p, J, dt)
          : false;
      if (alive) keep.push(p);
    }
    this.parts = keep;

    for (const f of this.flashes) f.t += dt;
    this.flashes = this.flashes.filter((f) => f.t < 0.6);
  }

  private rbcY(c: Rbc): number {
    const L = c.zone === 1 ? this.A : this.J;
    if (!L) return 0;
    const mid = (L.capTop + L.capBot) / 2;
    return mid + (c.dy + Math.sin(c.phase) * 0.04) * (L.capBot - L.capTop);
  }

  private absorbNear(x: number, y: number, rad: number) {
    let best = -1;
    let bd = rad * rad;
    this.parts.forEach((p, i) => {
      if (p.kind !== 'o2' || p.st !== 'plasma' || p.fade >= 0) return;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    if (best >= 0) this.parts[best].fade = 0.12;
    this.flashes.push({ x, y, t: 0, color: C.o2, r: 16 * (this.A?.u ?? 1) });
  }

  /** is x inside the active exchange region where the sac rests on the capillary? */
  private touches(A: AlvLayout, x: number): boolean {
    if (x < A.c0 + 4 || x > A.c1 - 4) return false;
    const b = A.bottom(x);
    return b !== null && b >= A.capTop - 40 * A.u;
  }

  private wander(p: Part, speed: number, dt: number, turn = 9) {
    p.th += (Math.random() - 0.5) * turn * dt * 2;
    return [p.x + Math.cos(p.th) * speed * dt, p.y + Math.sin(p.th) * speed * dt];
  }

  /** steer heading toward an angle by rate k (rad/s scale) */
  private steer(p: Part, ang: number, k: number, dt: number) {
    let d = ang - p.th;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    p.th += d * Math.min(1, k * dt);
  }

  private stepLung(p: Part, A: AlvLayout, dt: number, pO2: number, pCo2: number): boolean {
    const u = A.u;
    const rP = 7 * u;
    const vFlow = this.flowV(u);
    switch (p.st) {
      case 'air': {
        // freshly inhaled air first streams down the bronchiole
        if (p.age < 1.4) this.steer(p, Math.PI / 2, 5, dt);
        const [nx, ny] = this.wander(p, 62 * u, dt);
        if (A.air(nx, ny, rP)) {
          p.x = nx;
          p.y = ny;
        } else {
          const fl = A.floor(nx);
          if (fl !== null && ny + rP >= fl - 2 && this.touches(A, nx) && Math.random() < pO2) {
            p.st = 'cross';
            p.th = Math.PI / 2;
          } else {
            p.th += Math.PI + rand(-0.9, 0.9);
          }
        }
        return true;
      }
      case 'cross': {
        p.y += 30 * u * dt;
        p.x += rand(-6, 6) * u * dt;
        if (p.y > A.capTop + rP + 2) {
          p.st = 'plasma';
          p.age = 0;
        }
        return true;
      }
      case 'plasma': {
        let best: Rbc | null = null;
        let bd = Infinity;
        for (const c of this.rbcs) {
          if (c.zone !== 1) continue;
          const d = Math.abs(c.x - p.x) + (c.x < p.x - 30 * u ? 400 : 0);
          if (d < bd) {
            bd = d;
            best = c;
          }
        }
        if (best) {
          const by = this.rbcY(best);
          const ang = Math.atan2(by - p.y, best.x - p.x);
          this.steer(p, ang, 6, dt);
          const dist = Math.hypot(best.x - p.x, by - p.y);
          if (dist < 18 * u && p.fade < 0) {
            p.fade = 0.12;
            this.flashes.push({ x: best.x, y: by, t: 0, color: C.o2, r: 14 * u });
          }
        }
        const [nx, ny] = this.wander(p, 70 * u, dt, 4);
        p.x = nx + vFlow * 0.55 * dt;
        p.y = Math.min(A.capBot - rP, Math.max(A.capTop + rP, ny));
        if (p.age > 4 && p.fade < 0) p.fade = 0.5;
        return p.x < A.cx1 + 10;
      }
      case 'co2in': {
        const [nx, ny] = this.wander(p, 52 * u, dt);
        p.x = nx + vFlow * 0.75 * dt;
        if (ny < A.capTop + rP) {
          if (this.touches(A, p.x) && Math.random() < pCo2) {
            p.st = 'co2up';
            p.th = -Math.PI / 2;
          } else p.th = rand(0.2, Math.PI - 0.2);
        } else if (ny > A.capBot - rP) {
          p.th = -rand(0.2, Math.PI - 0.2);
        } else p.y = ny;
        return p.x < A.cx1 + 10;
      }
      case 'co2up': {
        p.y -= 40 * u * dt;
        const fl = A.floor(p.x);
        if (fl === null) return false;
        if (p.y < fl - rP - 2) {
          p.st = 'exhale';
          p.th = -Math.PI / 2 + rand(-0.6, 0.6);
        }
        return true;
      }
      case 'exhale': {
        const target = p.y < A.sac.y + 50 * u && Math.abs(p.x - A.bx) < A.inletW ? -Math.PI / 2 : Math.atan2(A.sac.y - p.y, A.bx - p.x);
        this.steer(p, target, 1.4, dt);
        const [nx, ny] = this.wander(p, 58 * u, dt, 6);
        if (A.air(nx, ny, rP)) {
          p.x = nx;
          p.y = ny;
        } else if (A.air(nx, p.y, rP)) p.x = nx;
        else if (A.air(p.x, ny, rP)) p.y = ny;
        else p.th += Math.PI + rand(-0.8, 0.8);
        if (p.y < A.sac.y + 3 * rP && p.fade < 0) p.fade = 0.3;
        if (p.age > 25 && p.fade < 0) p.fade = 0.5;
        return true;
      }
      default:
        return false;
    }
  }

  private stepTissue(p: Part, J: JarLayout, dt: number): boolean {
    const u = J.u;
    const rP = 7 * u;
    const vFlow = this.flowV(u);
    const floor = J.capBot + J.wallW + rP;
    switch (p.st) {
      case 'release': {
        p.y += 62 * u * dt;
        p.x += (vFlow * 0.45 + rand(-20, 20) * u) * dt;
        if (p.y > J.capBot + J.wallW * 0.5) {
          p.st = 'gap';
          p.th = Math.PI / 2 + rand(-0.7, 0.7);
          p.age = 0;
        }
        return p.x < J.cx1;
      }
      case 'gap': {
        this.steer(p, Math.PI / 2, 0.9, dt);
        const [nx, ny] = this.wander(p, 56 * u, dt);
        p.x = Math.min(J.cx1, Math.max(J.cx0, nx));
        p.y = ny;
        if (p.y < floor) {
          p.y = floor;
          p.th = rand(0.3, Math.PI - 0.3);
        }
        if (p.y > J.cellBot - rP) p.th = -rand(0.3, Math.PI - 0.3);
        const ci = cellAt(J, p.x, p.y, rP);
        if (ci >= 0) {
          p.st = 'cell';
          p.tgt = ci;
          p.mito = Math.floor(Math.random() * J.cells[ci].mitos.length);
        }
        if (p.age > 9 && p.fade < 0) p.fade = 0.5;
        return true;
      }
      case 'cell': {
        const m = J.cells[p.tgt]?.mitos[p.mito];
        if (!m) return false;
        this.steer(p, Math.atan2(m.y - p.y, m.x - p.x), 3, dt);
        const [nx, ny] = this.wander(p, 48 * u, dt, 5);
        p.x = nx;
        p.y = ny;
        if (Math.hypot(m.x - p.x, m.y - p.y) < 14 * u && p.fade < 0) {
          p.fade = 0.1;
          this.flashes.push({ x: m.x, y: m.y, t: 0, color: C.mito, r: 22 * u });
          if (Math.random() < 0.85) this.pending.push({ x: m.x, y: m.y, t: rand(0.3, 1.1), cell: p.tgt });
        }
        return true;
      }
      case 'co2cell': {
        this.steer(p, -Math.PI / 2, 0.8, dt);
        const [nx, ny] = this.wander(p, 50 * u, dt);
        p.x = nx;
        p.y = ny;
        const c = J.cells[p.tgt];
        if (!c || p.y < c.y + rP * 0.5 || p.x < c.x || p.x > c.x + c.w) {
          p.st = 'co2gap';
          p.age = 0;
        } else if (p.y > c.y + c.h - rP) p.th = -Math.PI / 2;
        return true;
      }
      case 'co2gap': {
        this.steer(p, -Math.PI / 2, 2.2, dt);
        const [nx, ny] = this.wander(p, 60 * u, dt);
        p.x = Math.min(J.cx1, Math.max(J.cx0, nx));
        p.y = ny;
        if (p.y < J.capBot - rP) {
          p.st = 'co2cap';
          p.th = rand(-1, 1);
        }
        return true;
      }
      case 'co2cap': {
        const [nx, ny] = this.wander(p, 46 * u, dt);
        p.x = nx + vFlow * 0.75 * dt;
        if (ny < J.capTop + rP) p.th = rand(0.2, Math.PI - 0.2);
        else if (ny > J.capBot - rP) p.th = -rand(0.2, Math.PI - 0.2);
        else p.y = ny;
        return p.x < J.cx1 + 10;
      }
      default:
        return false;
    }
  }

  /* ---------------------------------------------------------------- draw */

  private sprite(kind: 'o2' | 'co2', px: number): HTMLCanvasElement {
    const key = `${kind}-${Math.round(px * 4)}`;
    let c = this.sprites.get(key);
    if (c) return c;
    const r = px;
    const w = Math.ceil(r * 4.2);
    const h = Math.ceil(r * 2.4);
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const cx = w / 2;
    const cy = h / 2;
    const circle = (x: number, y: number, rr: number, fill: string, lw: number) => {
      g.beginPath();
      g.arc(x, y, rr, 0, TAU);
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = lw;
      g.strokeStyle = '#ffffff';
      g.stroke();
    };
    if (kind === 'o2') {
      circle(cx - r * 0.55, cy, r * 0.75, C.o2, r * 0.18);
      circle(cx + r * 0.55, cy, r * 0.75, C.o2, r * 0.18);
    } else {
      circle(cx - r * 0.9, cy, r * 0.6, '#e11d48', r * 0.14);
      circle(cx + r * 0.9, cy, r * 0.6, '#e11d48', r * 0.14);
      circle(cx, cy, r * 0.72, '#334155', r * 0.14);
    }
    if (this.sprites.size > 40) this.sprites.clear();
    this.sprites.set(key, c);
    return c;
  }

  draw(ctx: CanvasRenderingContext2D, s: number, ox: number, oy: number, dpr: number) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!this.res) return;
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
    const hb = this.res.params.hb;

    // red blood cells
    for (const c of this.rbcs) {
      const L = c.zone === 1 ? this.A : this.J;
      if (!L) continue;
      const u = L.u;
      if (c.x < L.cx0 - 30 * u || c.x > L.cx1 + 30 * u) continue;
      const y = this.rbcY(c);
      const v = c.zone === 1 ? this.vis1(c.x) : this.vis2(c.x);
      const fill = rbcColor(v, hb);
      const rx = 23 * u;
      const ry = 13.5 * u;
      ctx.beginPath();
      ctx.ellipse(c.x, y, rx, ry, 0, 0, TAU);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2.2 * u;
      ctx.strokeStyle = mix(fill, '#000000', 0.38);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(c.x, y, rx * 0.52, ry * 0.4, 0, 0, TAU);
      ctx.fillStyle = mix(fill, '#000000', 0.22);
      ctx.fill();
      // bound O₂ on the haemoglobin (1…4)
      const angs = [-2.55, -1.95, -1.19, -0.59];
      for (let k = 0; k < c.dots; k++) {
        const a = angs[k];
        const dx = c.x + Math.cos(a) * (rx + 1 * u);
        const dy = y + Math.sin(a) * (ry + 3 * u);
        const rr = 3.4 * u;
        for (const sx of [-0.6, 0.6]) {
          ctx.beginPath();
          ctx.arc(dx + sx * rr, dy, rr, 0, TAU);
          ctx.fillStyle = C.o2;
          ctx.fill();
          ctx.lineWidth = 0.9 * u;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
      }
    }

    // gas particles (sprites rendered at device resolution)
    for (const p of this.parts) {
      const L = this.A && (p.st === 'air' || p.st === 'cross' || p.st === 'plasma' || p.st === 'co2in' || p.st === 'co2up' || p.st === 'exhale') ? this.A : this.J;
      if (!L) continue;
      const r = 7 * L.u;
      const spr = this.sprite(p.kind, r * s * dpr);
      const w = spr.width / (s * dpr);
      const h = spr.height / (s * dpr);
      const fadeIn = Math.min(1, p.age * 4 + (p.st === 'air' || p.st === 'co2in' ? 1 : 0.3));
      ctx.globalAlpha = (p.fade >= 0 ? Math.max(0, p.fade / 0.5) : 1) * fadeIn;
      ctx.drawImage(spr, p.x - w / 2, p.y - h / 2, w, h);
    }
    ctx.globalAlpha = 1;

    for (const f of this.flashes) {
      const k = f.t / 0.6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * (0.6 + k * 1.4), 0, TAU);
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.strokeStyle = f.color;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}
