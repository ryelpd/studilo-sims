import React, { useEffect, useRef } from 'react';
import { useStage } from '../../canvas/Stage';
import { MAT_IDS, PROPS, behaviour, coarseG, gramsOf, profile, type Cfg, type MatId, type Profile, type Sim } from '../../../math/campuran';
import { getCampuran, getSim, isStirring, cfgOf } from '../../../store/campuranStore';
import { LENS } from './layout';
import { css, layerFill, mainFill } from './look';

/* ============================================================================
 * Lensa Partikel for the mixing bench — a Canvas 2D view of a vertical slice
 * of the beaker (surface at the top, bottom at the bottom). Draws medium
 * molecules, dissolved ions / molecules (< 1 nm), colloid particles
 * (1–100 nm) and coarse grains / droplets (> 100 nm) that settle exactly as
 * the macro view does (same suspended fractions). Not to scale.
 * ========================================================================== */

const rand = (k: number) => {
  const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const tri = (v: number) => {
  const m = ((v % 2) + 2) % 2;
  return m < 1 ? m : 2 - m;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** piecewise map column fraction → lens fraction with minimum band sizes */
function lensBands(pf: Profile) {
  const sed = pf.sediment.y1;
  const bot = pf.bottomLayer.y1 - pf.bottomLayer.y0;
  const top = 1 - pf.topLayer.y0;
  const MIN = 0.13;
  let sL = sed > 0.002 ? Math.max(sed, MIN) : 0;
  let bL = bot > 0.002 ? Math.max(bot, MIN) : 0;
  let tL = top > 0.002 ? Math.max(top, MIN) : 0;
  const rest = sL + bL + tL;
  if (rest > 0.7) {
    const k = 0.7 / rest;
    sL *= k;
    bL *= k;
    tL *= k;
  }
  const src = [0, sed, sed + bot, 1 - top, 1];
  const dst = [0, sL, sL + bL, 1 - tL, 1];
  return (f: number) => {
    for (let i = 0; i < 4; i++) {
      if (f <= src[i + 1] || i === 3) {
        const d = src[i + 1] - src[i];
        const u = d > 1e-6 ? (f - src[i]) / d : 0;
        return dst[i] + clamp(u, 0, 1) * (dst[i + 1] - dst[i]);
      }
    }
    return f;
  };
}

type Ctx = CanvasRenderingContext2D;

function circle(ctx: Ctx, x: number, y: number, r: number, fill: string, stroke?: string, lw = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function water(ctx: Ctx, x: number, y: number, a: number, ang: number) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const h = (dx: number, dy: number) => [x + (dx * c - dy * s) * a, y + (dx * s + dy * c) * a];
  const [h1x, h1y] = h(-0.95, 0.62);
  const [h2x, h2y] = h(0.95, 0.62);
  circle(ctx, h1x, h1y, a * 0.66, '#ffffff', '#475569', 1.1);
  circle(ctx, h2x, h2y, a * 0.66, '#ffffff', '#475569', 1.1);
  circle(ctx, x, y, a, '#ef4444', '#991b1b', 0.8);
}

function oilMol(ctx: Ctx, x: number, y: number, a: number, ang: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const px = (i - 3) * a * 0.9;
    const py = i % 2 ? -a * 0.45 : a * 0.45;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.lineWidth = a * 0.55;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#b45309';
  ctx.stroke();
  ctx.restore();
  circle(ctx, x - Math.cos(ang) * a * 2.9, y - Math.sin(ang) * a * 2.9, a * 0.7, '#fde047', '#a16207', 0.8);
}

function ion(ctx: Ctx, x: number, y: number, r: number, plus: boolean) {
  circle(ctx, x, y, r, plus ? '#a855f7' : '#22c55e', plus ? '#581c87' : '#14532d', 1);
  ctx.fillStyle = '#fff';
  ctx.font = `800 ${Math.round(r * 1.3)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plus ? '+' : '−', x, y + r * 0.05);
}

function hexagon(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function sucrose(ctx: Ctx, x: number, y: number, r: number, ang: number) {
  const dx = Math.cos(ang) * r * 1.05;
  const dy = Math.sin(ang) * r * 1.05;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0e7490';
  ctx.lineWidth = 1.4;
  hexagon(ctx, x - dx, y - dy, r);
  ctx.fill();
  ctx.stroke();
  hexagon(ctx, x + dx, y + dy, r * 0.85);
  ctx.fill();
  ctx.stroke();
}

function blob(ctx: Ctx, x: number, y: number, r: number, seed: number, fill: string, stroke: string) {
  ctx.beginPath();
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2 + seed;
    const rr = r * (0.72 + rand(seed * 10 + (i % n)) * 0.42);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr * 0.82;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function starch(ctx: Ctx, x: number, y: number, r: number, ang: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.75, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f5efdc';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#a8916a';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(r * 0.1, 0, r * 0.5, r * 0.36, 0, 0, Math.PI * 2);
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();
}

function crystal(ctx: Ctx, x: number, y: number, r: number, ang: number, salt: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  if (salt) {
    const q = r / 2;
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#22c55e' : '#a855f7';
        ctx.fillRect(-r + i * q, -r + j * q, q, q);
      }
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0e7490';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-r, -r * 0.8, r * 2, r * 1.6, r * 0.25);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.8);
    ctx.lineTo(-r * 0.5, r * 0.8);
    ctx.moveTo(r * 0.3, -r * 0.8);
    ctx.lineTo(r * 0.3, r * 0.8);
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  ctx.restore();
}

function fatGlobule(ctx: Ctx, x: number, y: number, r: number) {
  circle(ctx, x, y, r, '#fffbeb', '#c8b27a', 1.3);
  circle(ctx, x - r * 0.3, y - r * 0.3, r * 0.3, 'rgba(255,255,255,0.9)');
}

function casein(ctx: Ctx, x: number, y: number, r: number) {
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    circle(ctx, x + Math.cos(a) * r * 0.6 * (i ? 1 : 0), y + Math.sin(a) * r * 0.6 * (i ? 1 : 0), r * 0.42, '#e2e8f0', '#64748b', 0.7);
  }
}

function coarseGlyph(ctx: Ctx, id: MatId, x: number, y: number, R: number, seed: number, cairan: boolean) {
  if (cairan) {
    const f = layerFill([id]);
    circle(ctx, x, y, R * 0.075, css({ c: f.c, a: 0.92 }), id === 'minyak' ? '#a16207' : id === 'sirup' ? '#991b1b' : '#94a3b8', 1.4);
    circle(ctx, x - R * 0.025, y - R * 0.025, R * 0.02, 'rgba(255,255,255,0.8)');
    return;
  }
  switch (id) {
    case 'pasir':
      blob(ctx, x, y, R * 0.12, seed, '#d9bd8b', '#8a6a3a');
      break;
    case 'kopi':
      blob(ctx, x, y, R * 0.075, seed, '#5b3416', '#2b1608');
      break;
    case 'tepung':
      starch(ctx, x, y, R * 0.07, seed);
      break;
    case 'garam':
      crystal(ctx, x, y, R * 0.06, seed, true);
      break;
    case 'gula':
      crystal(ctx, x, y, R * 0.065, seed, false);
      break;
    default:
      blob(ctx, x, y, R * 0.06, seed, '#e2e8f0', '#64748b');
  }
}

/* --------------------------------------------------------------- draw */

interface Pos {
  x: number;
  y: number;
}

function draw(ctx: Ctx, D: number, t: number, dt: number, cfg: Cfg, sim: Sim, stirring: boolean, pos: Map<string, Pos>) {
  const R = D / 2;
  const cx = R;
  const cy = R;
  const pf = profile(cfg, sim);
  const map = lensBands(pf);
  const top = cy - R * 0.84;
  const bot = cy + R * 0.9;
  const Y = (f: number) => bot - map(f) * (bot - top);
  const hw = (py: number) => Math.sqrt(Math.max(0, R * R - (py - cy) * (py - cy)));
  const sp = stirring ? 3.2 : 1;
  const tt = t * sp;
  const a = R * 0.032; // O radius of a water molecule

  ctx.clearRect(0, 0, D, D);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  // air above the surface
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, D, D);
  // bands
  const band = (f0: number, f1: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, Y(f1), D, Y(f0) - Y(f1) + 0.5);
  };
  const mf = mainFill(cfg.medium, pf);
  band(pf.main.y0, pf.main.y1, css({ c: mf.c, a: Math.min(0.75, mf.a * 0.8) }));
  if (pf.topLayer.ids.length) band(pf.topLayer.y0, 1, css({ ...layerFill(pf.topLayer.ids), a: 0.55 }));
  if (pf.bottomLayer.ids.length) band(pf.bottomLayer.y0, pf.bottomLayer.y1, css({ ...layerFill(pf.bottomLayer.ids), a: 0.5 }));
  if (pf.sediment.y1 > 0.002) band(0, pf.sediment.y1, 'rgba(203,213,225,0.55)');
  // surface line
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, Y(1));
  ctx.lineTo(D, Y(1));
  ctx.stroke();

  /** free particle bouncing inside the band [f0, f1] */
  const free = (seed: number, f0: number, f1: number, v: number) => {
    const y0 = Y(f1) + a * 1.6;
    const y1 = Y(f0) - a * 1.6;
    const py = y0 + Math.max(0, y1 - y0) * tri(rand(seed) * 2 + tt * v * (0.5 + rand(seed + 1)) * 0.05);
    const w = hw(py) * 0.9;
    const px = cx - w + 2 * w * tri(rand(seed + 2) * 2 + tt * v * (0.5 + rand(seed + 3)) * 0.04);
    return [px, py] as const;
  };

  // medium molecules
  const nMain = Math.round(30 * Math.max(0.25, map(pf.main.y1) - map(pf.main.y0)));
  for (let k = 0; k < nMain; k++) {
    const [px, py] = free(k * 1.7 + 1, pf.main.y0, pf.main.y1, 1.2);
    ctx.globalAlpha = 0.7;
    if (cfg.medium === 'air') water(ctx, px, py, a, rand(k) * 6 + tt * 0.6);
    else oilMol(ctx, px, py, a * 0.9, rand(k) * 6 + tt * 0.2);
  }
  ctx.globalAlpha = 1;
  if (pf.topLayer.ids.length) {
    const n = Math.round(26 * (map(1) - map(pf.topLayer.y0)));
    for (let k = 0; k < n; k++) {
      const [px, py] = free(k * 2.3 + 500, pf.topLayer.y0, 1, 0.5);
      oilMol(ctx, px, py, a * 0.9, rand(k + 9) * 6 + tt * 0.2);
    }
  }
  if (pf.bottomLayer.ids.length) {
    const n = Math.round(24 * (map(pf.bottomLayer.y1) - map(pf.bottomLayer.y0)));
    const milk = pf.bottomLayer.ids.includes('susu');
    for (let k = 0; k < n; k++) {
      const [px, py] = free(k * 2.9 + 700, pf.bottomLayer.y0, pf.bottomLayer.y1, 0.8);
      ctx.globalAlpha = 0.6;
      water(ctx, px, py, a * 0.9, rand(k) * 6);
      ctx.globalAlpha = 1;
      if (milk && k % 2 === 0) fatGlobule(ctx, px + a * 3, py, R * 0.045);
      if (!milk && k % 3 === 0) sucrose(ctx, px + a * 3, py, R * 0.022, rand(k) * 6);
    }
  }

  // dissolved particles (< 1 nm) — fast, everywhere in the main phase
  for (const s of pf.solutes) {
    const g = sim.dissolved[s.id];
    const base = s.id.length * 1000;
    if (s.id === 'garam') {
      const n = Math.max(2, Math.round(16 * (g / 72) ** 0.6));
      for (let k = 0; k < n * 2; k++) {
        const [px, py] = free(base + k * 3.1, pf.main.y0, pf.main.y1, 2.2);
        ion(ctx, px, py, R * (k % 2 ? 0.036 : 0.03), k % 2 === 0);
      }
    } else if (s.id === 'gula' || s.id === 'sirup') {
      const n = s.id === 'gula' ? Math.max(2, Math.round(14 * (g / 400) ** 0.5)) : Math.min(14, Math.max(2, Math.round(2 + cfg.sdm.sirup * 1.5)));
      for (let k = 0; k < n; k++) {
        const [px, py] = free(base + k * 3.7, pf.main.y0, pf.main.y1, 1.5);
        sucrose(ctx, px, py, R * 0.024, rand(k + base) * 6 + tt * 0.3);
      }
      if (s.id === 'sirup')
        for (let k = 0; k < n; k++) {
          const [px, py] = free(base + 300 + k * 2.1, pf.main.y0, pf.main.y1, 1.8);
          circle(ctx, px, py, R * 0.016, '#dc2626', '#7f1d1d', 0.8);
        }
    } else if (s.id === 'kopi') {
      const n = Math.min(26, Math.round(5 + g * 3));
      for (let k = 0; k < n; k++) {
        const [px, py] = free(base + k * 2.7, pf.main.y0, pf.main.y1, 2);
        circle(ctx, px, py, R * 0.015, '#92400e', '#451a03', 0.8);
      }
    } else if (s.id === 'minyak') {
      const n = Math.min(14, Math.round(cfg.sdm.minyak * 2));
      for (let k = 0; k < n; k++) {
        const [px, py] = free(base + k * 4.3, pf.main.y0, pf.main.y1, 1.2);
        oilMol(ctx, px, py, a * 0.9, rand(k) * 6);
      }
    }
  }

  // colloid particles (1–100 nm) — slower, evenly spread, never settle
  for (const c of pf.colloid) {
    const base = c.id.length * 2000;
    if (c.id === 'susu') {
      const n = Math.min(22, Math.round(4 + c.conc * 1.4));
      for (let k = 0; k < n; k++) {
        const [px, py] = free(base + k * 5.3, pf.main.y0, pf.main.y1, 0.55);
        if (k % 3 === 2) casein(ctx, px, py, R * 0.04);
        else fatGlobule(ctx, px, py, R * (0.04 + rand(k) * 0.025));
      }
    } else if (c.id === 'tepung') {
      const n = Math.min(18, Math.round(3 + c.conc * 3));
      for (let k = 0; k < n; k++) {
        const [px, py] = free(base + k * 4.9, pf.main.y0, pf.main.y1, 0.45);
        starch(ctx, px, py, R * 0.035, rand(k) * 6);
      }
    }
  }

  // coarse particles (> 100 nm): suspended in their cloud, else in the sediment / layer
  const k6 = 1 - Math.exp(-dt * 5);
  let sedAcc = 0;
  const sedOrder = [...pf.sediment.parts].sort((p, q) => PROPS[p.id][cfg.medium].tau - PROPS[q.id][cfg.medium].tau);
  const sedBand: Partial<Record<MatId, [number, number]>> = {};
  for (const p of sedOrder) {
    const f0 = sedAcc / pf.columnMl;
    sedAcc += p.ml;
    sedBand[p.id] = [f0, sedAcc / pf.columnMl];
  }
  for (const id of MAT_IDS) {
    const n = cfg.sdm[id];
    if (n <= 0) continue;
    const b = behaviour(id, cfg.medium);
    const cg = coarseG(id, cfg, sim);
    if (cg <= 0.05) continue;
    const share = cg / gramsOf(id, n);
    const N = Math.max(1, Math.round(Math.min(14, 3 + n * 2.2) * share));
    const nSusp = Math.round(N * sim.susp[id]);
    const cl = pf.clouds.find((q) => q.id === id);
    for (let i = 0; i < N; i++) {
      const seed = id.length * 3000 + i * 7.13;
      let tx: number;
      let ty: number;
      let alpha = 1;
      if (i < nSusp && cl) {
        const y0 = Y(cl.y1) + R * 0.06;
        const y1 = Math.max(y0, Y(cl.y0) - R * 0.06);
        ty = y0 + (y1 - y0) * (rand(seed) * 0.85 + 0.075) + Math.sin(tt * 0.7 + seed) * R * 0.02;
        const w = hw(ty) * 0.8;
        tx = cx + (rand(seed + 1) * 2 - 1) * w + Math.sin(tt * 0.5 + seed * 2) * R * (stirring ? 0.2 : 0.03);
      } else if (b.cairan) {
        const f = b.arah === 'apung' ? pf.topLayer.y0 + (1 - pf.topLayer.y0) * 0.5 : (pf.bottomLayer.y0 + pf.bottomLayer.y1) / 2;
        ty = Y(f);
        tx = cx + (rand(seed + 1) * 2 - 1) * hw(ty) * 0.7;
        alpha = 0;
      } else {
        const bandF = sedBand[id] ?? [0, pf.sediment.y1];
        const y0 = Y(bandF[1]) + R * 0.05;
        const y1 = Math.max(y0, Y(bandF[0]) - R * 0.05);
        ty = y0 + (y1 - y0) * rand(seed + 4);
        tx = cx + (rand(seed + 1) * 2 - 1) * hw(ty) * 0.75;
      }
      const key = `${id}-${i}`;
      let p = pos.get(key);
      if (!p) {
        p = { x: tx, y: b.arah === 'endap' ? Math.min(ty, Y(1) + R * 0.08) : ty };
        pos.set(key, p);
      }
      p.x += (tx - p.x) * k6;
      p.y += (ty - p.y) * k6;
      const near = alpha === 0 ? clamp(Math.abs(ty - p.y) / (R * 0.2), 0, 1) : 1;
      if (near <= 0.02) continue;
      ctx.globalAlpha = near;
      coarseGlyph(ctx, id, p.x, p.y, R, seed, b.cairan);
      ctx.globalAlpha = 1;
    }
  }

  // glass glare
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx - R * 0.42, cy - R * 0.55, R * 0.3, R * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Canvas overlay (screen px) that follows the stage pan / zoom. */
export const LensCanvas: React.FC = () => {
  const map = useStage();
  const ref = useRef<HTMLCanvasElement>(null);
  const [sx, sy] = map.toScreen(LENS.x - LENS.r, LENS.y - LENS.r);
  const D = Math.max(20, 2 * LENS.r * map.s);
  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const pos = useRef(new Map<string, Pos>());

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    const t0 = last;
    let sig = '';
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = getCampuran();
      const s2 = `${st.medium}|${MAT_IDS.map((id) => st.sdm[id]).join(',')}`;
      if (s2 !== sig) {
        // keep positions of what was already there; drop the rest
        if (sig && s2.split('|')[0] !== sig.split('|')[0]) pos.current.clear();
        sig = s2;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(ctx, D, (now - t0) / 1000, dt, cfgOf(st), getSim(), isStirring(st), pos.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [D, dpr]);

  return (
    <canvas
      ref={ref}
      width={Math.round(D * dpr)}
      height={Math.round(D * dpr)}
      style={{ position: 'absolute', left: sx, top: sy, width: D, height: D, pointerEvents: 'none' }}
    />
  );
};

const LEGEND: Array<{ c: string; s: string; t: string }> = [
  { c: '#a855f7', s: '#581c87', t: 'terlarut < 1 nm' },
  { c: '#fffbeb', s: '#c8b27a', t: 'koloid 1–100 nm' },
  { c: '#d9bd8b', s: '#8a6a3a', t: 'kasar > 100 nm' },
];

/** Ring, title and size legend around the lens (SVG, world units). */
export const LensFrame: React.FC<{ title: string }> = ({ title }) => {
  const { x, y, r } = LENS;
  const tw = title.length * 20 * 0.56 + 40;
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y} r={r + 12} fill="#fff" filter="url(#card-shadow)" />
      <circle cx={x} cy={y} r={r + 1} fill="none" stroke="#0f766e" strokeWidth={7} />
      <circle cx={x} cy={y} r={r + 9} fill="none" stroke="#e2e8f0" strokeWidth={3} />
      <rect x={x - tw / 2} y={y - r - 34} width={tw} height={38} rx={19} fill="#0f766e" />
      <text x={x} y={y - r - 8} fontSize={20} fontWeight={800} fill="#fff" textAnchor="middle">
        {title}
      </text>
      {LEGEND.map((l, i) => {
        const lx = x - r - 6 + i * 178;
        const ly = y + r + 34;
        return (
          <g key={i}>
            <circle cx={lx + 9} cy={ly - 6} r={i === 0 ? 6 : i === 1 ? 8 : 10} fill={l.c} stroke={l.s} strokeWidth={1.5} />
            <text x={lx + 24} y={ly} fontSize={18} fontWeight={700} fill="#334155">
              {l.t}
            </text>
          </g>
        );
      })}
    </g>
  );
};
