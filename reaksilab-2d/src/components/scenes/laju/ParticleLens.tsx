import React, { useMemo, useRef } from 'react';
import { useFrame } from '../../canvas/Stage';
import { BEAKER_COLOR, getLaju, setupOf, type BeakerId, type LajuState } from '../../../store/lajuStore';
import {
  acidParticles,
  beakerResult,
  progress,
  reactionOf,
  sampleEnergy,
  visualEa,
  visualMeanEnergy,
  type ReactionId,
  type Setup,
} from '../../../science/laju';
import { rigGeom } from './geom';
import { lensLines } from './InfoCard';

/* ============================================================================
 * Lensa Molekul for one flask: a particle collision view (≤ ~200 particles,
 * PRD §5) drawn as SVG circles updated imperatively each frame (no React
 * re-render, still exported by the PNG snapshot).
 *  - CaCO3 + HCl: acid particles (density ∝ [HCl]) hit the CaCO3 solid; only
 *    exposed surface particles can be hit (powder exposes almost all). A hit
 *    is effective when the particle's energy ≥ Ea (flash); energetic particles
 *    are drawn orange. Speeds/energies follow Maxwell–Boltzmann with a scale
 *    that grows with T (exaggerated so it is visible).
 *  - H2O2: molecules collide with catalyst particles (MnO2 grains / I⁻ ions);
 *    with a catalyst the threshold is lower. Catalyst particles never vanish.
 * Particle removal is synced to the macroscopic progress 1 − e^(−kt).
 * ========================================================================== */

const MAX_MOVERS = 130;
const MAX_SOLIDS = 36;
const MAX_FLASH = 14;
const MAX_BUB = 16;
const RA = 4.6; // mover radius
const RS = 6.6; // solid radius
const SP = 13.6; // solid spacing
const V0 = 62; // speed scale (world units / s) at 25 °C

interface Mover {
  x: number;
  y: number;
  vx: number;
  vy: number;
  e: number;
  alive: boolean;
}
interface Solid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
  mobile: boolean;
}
interface Fx {
  x: number;
  y: number;
  life: number;
}
interface Sim {
  sig: string;
  reaction: ReactionId;
  setup: Setup;
  movers: Mover[];
  solids: Solid[];
  flashes: Fx[];
  bubbles: Fx[];
  n0: number;
  removed: number;
  hits: number;
  eff: number;
  hitRate: number;
  effRate: number;
  acc: number;
}

/** deterministic pseudo-random for layouts */
const prand = (k: number) => {
  const v = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function solidLayout(form: Setup['form']): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  if (form === 'bongkahan') {
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) out.push([(c - 3) * SP, 108 - r * SP]);
    out.push([0, 108 - 5 * SP]);
  } else if (form === 'kepingan') {
    const centres: Array<[number, number]> = [
      [-74, 100],
      [-25, 106],
      [25, 102],
      [74, 98],
    ];
    for (const [cx, by] of centres) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out.push([cx + (c - 1) * SP, by - r * SP]);
  } else {
    for (let i = 0; i < 18; i++) {
      const x = -92 + prand(i) * 170;
      const y = -10 + prand(i + 40) * 112;
      out.push([x, y], [x + SP, y + (prand(i + 80) - 0.5) * 4]);
    }
  }
  return out.slice(0, MAX_SOLIDS);
}

function catalystLayout(c: Setup['catalyst']): Array<[number, number]> {
  if (c === 'tanpa') return [];
  if (c === 'MnO2')
    return Array.from({ length: 10 }, (_, i) => [-80 + i * 17.5 + (prand(i) - 0.5) * 6, 110 - (i % 2) * 9 - prand(i + 9) * 6] as [number, number]);
  return Array.from({ length: 10 }, (_, i) => [-90 + prand(i + 3) * 180, -40 + prand(i + 21) * 130] as [number, number]);
}

function speedFor(e: number) {
  return Math.min(260, V0 * Math.sqrt(e / visualMeanEnergy(25)));
}

function newMover(r: number, ySurf: number, m: number, yMax: number): Mover {
  let x = 0;
  let y = 0;
  for (let k = 0; k < 20; k++) {
    x = (Math.random() * 2 - 1) * (r - 10);
    y = ySurf + 8 + Math.random() * (yMax - ySurf - 8);
    if (x * x + y * y < (r - 10) * (r - 10)) break;
  }
  const e = sampleEnergy(m);
  const a = Math.random() * Math.PI * 2;
  const v = speedFor(e);
  return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, e, alive: true };
}

function signature(s: LajuState, id: BeakerId) {
  const st = setupOf(s, id);
  return `${s.independent_variable}|${st.form}|${st.hclM}|${st.tempC}|${st.catalyst}`;
}

function init(s: LajuState, id: BeakerId, r: number, ySurf: number): Sim {
  const reaction = reactionOf(s.independent_variable);
  const setup = setupOf(s, id);
  const m = visualMeanEnergy(setup.tempC);
  const movers: Mover[] = [];
  const solids: Solid[] = [];
  if (reaction === 'caco3_hcl') {
    const n = acidParticles(setup.hclM);
    for (let i = 0; i < n; i++) movers.push(newMover(r, ySurf, m, setup.form === 'serbuk_halus' ? 120 : 50));
    for (const [x, y] of solidLayout(setup.form)) solids.push({ x, y, vx: 0, vy: 0, alive: true, mobile: false });
  } else {
    for (let i = 0; i < 90; i++) movers.push(newMover(r, ySurf, m, 120));
    for (const [x, y] of catalystLayout(setup.catalyst)) {
      const mobile = setup.catalyst === 'KI';
      const a = Math.random() * Math.PI * 2;
      solids.push({ x, y, vx: mobile ? Math.cos(a) * 40 : 0, vy: mobile ? Math.sin(a) * 40 : 0, alive: true, mobile });
    }
  }
  return {
    sig: signature(s, id),
    reaction,
    setup,
    movers,
    solids,
    flashes: [],
    bubbles: [],
    n0: reaction === 'caco3_hcl' ? solids.length : movers.length,
    removed: 0,
    hits: 0,
    eff: 0,
    hitRate: 0,
    effRate: 0,
    acc: 0,
  };
}

const COLORS = {
  hcl: '#0ea5e9',
  h2o2: '#38bdf8',
  hot: '#f97316',
  solid: '#f1f5f9',
  mno2: '#1f2937',
  ki: '#6d28d9',
};

export const ParticleLens: React.FC<{ id: BeakerId }> = React.memo(({ id }) => {
  const L = useMemo(() => rigGeom(id).lens, [id]);
  const rig = useMemo(() => rigGeom(id), [id]);
  const r = L.r;
  const ySurf = -0.62 * r;
  const sim = useRef<Sim | null>(null);
  const moverEls = useRef<Array<SVGCircleElement | null>>([]);
  const solidEls = useRef<Array<SVGCircleElement | null>>([]);
  const flashEls = useRef<Array<SVGGElement | null>>([]);
  const bubEls = useRef<Array<SVGCircleElement | null>>([]);
  const statEl = useRef<SVGTextElement | null>(null);
  const noteEl = useRef<SVGTextElement | null>(null);
  const clipId = `lens-clip-${id}`;

  useFrame((dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30);
    const s = getLaju();
    const sig = signature(s, id);
    if (!sim.current || sim.current.sig !== sig || (s.phase === 'staging' && sim.current.removed > 0)) sim.current = init(s, id, r, ySurf);
    const S = sim.current;
    const m = visualMeanEnergy(S.setup.tempC);
    const ea = visualEa(S.reaction, S.setup);
    const res = beakerResult(S.reaction, S.setup);
    const live = s.phase === 'running' || s.phase === 'done';
    const p = live ? progress(s.t, res.k) : 0;
    const target = Math.round(S.n0 * p);
    // solids / catalyst fall in when the vial tips
    const fall = s.phase === 'staging' ? 0 : s.phase === 'dropping' ? Math.min(1, Math.max(0, (s.drop - 0.3) / 0.7)) : 1;
    const fallOff = (1 - fall * fall) * -2.4 * r;
    const contact = fall >= 1;
    const reacting = contact && s.phase === 'running';

    const kill = (x: number, y: number) => {
      const f = S.flashes.length < MAX_FLASH ? S.flashes : null;
      if (f) f.push({ x, y, life: 0.42 });
      if (S.bubbles.length < MAX_BUB) S.bubbles.push({ x, y, life: 1 });
    };

    // movers
    const rr = r - RA - 2;
    for (const mv of S.movers) {
      if (!mv.alive) continue;
      mv.x += mv.vx * dt;
      mv.y += mv.vy * dt;
      const d = Math.hypot(mv.x, mv.y);
      if (d > rr) {
        const nx = mv.x / d;
        const ny = mv.y / d;
        const dot = mv.vx * nx + mv.vy * ny;
        if (dot > 0) {
          mv.vx -= 2 * dot * nx;
          mv.vy -= 2 * dot * ny;
        }
        mv.x = nx * rr;
        mv.y = ny * rr;
        if (Math.random() < 0.2) rethermalize(mv, m);
      }
      if (mv.y < ySurf + RA) {
        mv.y = ySurf + RA;
        mv.vy = Math.abs(mv.vy);
      }
    }
    // mobile catalyst ions
    for (const so of S.solids) {
      if (!so.mobile || !so.alive) continue;
      so.x += so.vx * dt;
      so.y += so.vy * dt;
      const d = Math.hypot(so.x, so.y);
      if (d > r - RS - 2) {
        const nx = so.x / d;
        const ny = so.y / d;
        const dot = so.vx * nx + so.vy * ny;
        if (dot > 0) {
          so.vx -= 2 * dot * nx;
          so.vy -= 2 * dot * ny;
        }
      }
      if (so.y < ySurf + RS) so.vy = Math.abs(so.vy);
    }

    // collisions with the solid / catalyst particles
    if (contact) {
      const rsum = RA + RS;
      for (const mv of S.movers) {
        if (!mv.alive) continue;
        for (const so of S.solids) {
          if (!so.alive) continue;
          const dx = mv.x - so.x;
          const dy = mv.y - so.y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= rsum * rsum) continue;
          const d = Math.sqrt(d2) || 1;
          const nx = dx / d;
          const ny = dy / d;
          const dot = mv.vx * nx + mv.vy * ny;
          if (dot >= 0) continue; // already separating
          mv.vx -= 2 * dot * nx;
          mv.vy -= 2 * dot * ny;
          mv.x = so.x + nx * rsum;
          mv.y = so.y + ny * rsum;
          S.hits++;
          if (reacting && mv.e >= ea) {
            S.eff++;
            const cx = so.x + nx * RS;
            const cy = so.y + ny * RS;
            if (S.reaction === 'caco3_hcl') {
              if (S.removed < target) {
                so.alive = false;
                S.removed++;
                kill(so.x, so.y);
              } else if (S.flashes.length < MAX_FLASH) S.flashes.push({ x: cx, y: cy, life: 0.3 });
            } else if (S.removed < target) {
              mv.alive = false;
              S.removed++;
              kill(cx, cy);
            } else if (S.flashes.length < MAX_FLASH) S.flashes.push({ x: cx, y: cy, life: 0.3 });
          }
          rethermalize(mv, m);
          break;
        }
      }
      // H2O2 without catalyst: molecule–molecule collisions (practically never effective)
      if (S.reaction === 'h2o2' && S.solids.length === 0) {
        const mv = S.movers;
        for (let i = 0; i < mv.length; i++) {
          const a = mv[i];
          if (!a.alive) continue;
          for (let j = i + 1; j < mv.length; j++) {
            const b = mv[j];
            if (!b.alive) continue;
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            if (dx * dx + dy * dy >= 4 * RA * RA) continue;
            if ((a.vx - b.vx) * dx + (a.vy - b.vy) * dy >= 0) continue; // separating
            const t = a.vx;
            a.vx = b.vx;
            b.vx = t;
            const u = a.vy;
            a.vy = b.vy;
            b.vy = u;
            S.hits++;
            if (reacting && a.e >= ea && S.removed < target) {
              S.eff++;
              a.alive = false;
              S.removed++;
              kill(a.x, a.y);
            }
          }
        }
      }
      // keep pace with the macroscopic curve
      if (reacting && target - S.removed > 2) {
        if (S.reaction === 'caco3_hcl') {
          const ex = exposed(S.solids).filter((i) => S.solids[i].alive);
          const i = ex.length ? ex[Math.floor(Math.random() * ex.length)] : S.solids.findIndex((q) => q.alive);
          if (i >= 0) {
            S.solids[i].alive = false;
            S.removed++;
            S.eff++;
            kill(S.solids[i].x, S.solids[i].y);
          }
        } else {
          const i = S.movers.findIndex((q) => q.alive);
          if (i >= 0) {
            S.movers[i].alive = false;
            S.removed++;
            S.eff++;
            kill(S.movers[i].x, S.movers[i].y);
          }
        }
      }
    }

    // effects
    for (const f of S.flashes) f.life -= dt;
    S.flashes = S.flashes.filter((f) => f.life > 0);
    for (const b of S.bubbles) {
      b.y -= 55 * dt;
      b.life -= dt * 0.35;
    }
    S.bubbles = S.bubbles.filter((b) => b.y > -r - 10 && b.life > 0);

    // rates (1 s window)
    S.acc += dt;
    if (S.acc >= 1) {
      S.hitRate = S.hits / S.acc;
      S.effRate = S.eff / S.acc;
      S.hits = 0;
      S.eff = 0;
      S.acc = 0;
    }

    // ---- draw
    const ex = new Set(S.reaction === 'caco3_hcl' ? exposed(S.solids) : []);
    const highlightSurface = s.independent_variable === 'luas_permukaan';
    S.movers.forEach((mv, i) => {
      const el = moverEls.current[i];
      if (!el) return;
      if (!mv.alive) return void el.setAttribute('r', '0');
      el.setAttribute('cx', (L.cx + mv.x).toFixed(1));
      el.setAttribute('cy', (L.cy + mv.y).toFixed(1));
      el.setAttribute('r', String(RA));
      el.setAttribute('fill', mv.e >= ea ? COLORS.hot : S.reaction === 'h2o2' ? COLORS.h2o2 : COLORS.hcl);
    });
    for (let i = S.movers.length; i < MAX_MOVERS; i++) moverEls.current[i]?.setAttribute('r', '0');
    S.solids.forEach((so, i) => {
      const el = solidEls.current[i];
      if (!el) return;
      if (!so.alive || s.phase === 'staging') return void el.setAttribute('r', '0');
      el.setAttribute('cx', (L.cx + so.x).toFixed(1));
      el.setAttribute('cy', (L.cy + so.y + (so.mobile ? 0 : fallOff)).toFixed(1));
      el.setAttribute('r', String(RS));
      const fill = S.reaction === 'h2o2' ? (so.mobile ? COLORS.ki : COLORS.mno2) : COLORS.solid;
      el.setAttribute('fill', fill);
      const isEx = ex.has(i);
      el.setAttribute('stroke', S.reaction === 'h2o2' ? '#0f172a' : isEx && highlightSurface ? '#0d9488' : '#64748b');
      el.setAttribute('stroke-width', isEx && highlightSurface ? '2.6' : '1.4');
    });
    for (let i = S.solids.length; i < MAX_SOLIDS; i++) solidEls.current[i]?.setAttribute('r', '0');
    for (let i = 0; i < MAX_FLASH; i++) {
      const el = flashEls.current[i];
      const f = S.flashes[i];
      if (!el) continue;
      if (!f) {
        el.setAttribute('opacity', '0');
        continue;
      }
      const k = 1 - f.life / 0.42;
      el.setAttribute('opacity', String(Math.max(0, 1 - k)));
      el.setAttribute('transform', `translate(${(L.cx + f.x).toFixed(1)} ${(L.cy + f.y).toFixed(1)}) scale(${(0.6 + k * 0.9).toFixed(2)})`);
    }
    for (let i = 0; i < MAX_BUB; i++) {
      const el = bubEls.current[i];
      const b = S.bubbles[i];
      if (!el) continue;
      if (!b) {
        el.setAttribute('r', '0');
        continue;
      }
      el.setAttribute('cx', (L.cx + b.x + Math.sin(b.y * 0.15) * 3).toFixed(1));
      el.setAttribute('cy', (L.cy + b.y).toFixed(1));
      el.setAttribute('r', '5.5');
    }
    if (statEl.current) statEl.current.textContent = contact ? `tumbukan ≈ ${Math.round(S.hitRate)}/s · efektif ≈ ${S.effRate.toFixed(1).replace('.', ',')}/s` : 'pereaksi belum bercampur';
    if (noteEl.current) {
      const cats = S.solids.filter((q) => q.alive).length;
      noteEl.current.textContent =
        S.reaction === 'h2o2'
          ? S.setup.catalyst === 'tanpa'
            ? `tanpa katalis · H₂O₂ terurai: ${S.removed}/${S.n0}`
            : `partikel katalis: ${cats} awal → ${cats} akhir (tetap utuh)`
          : `partikel CaCO₃: ${S.n0 - S.removed}/${S.n0} · massa sama di A & B`;
    }
  });

  const name = id.toUpperCase();
  const k = L.k;
  const ringTop = L.cy - (r + 7) * k;
  const ll = lensLines(id);
  return (
    <g pointerEvents="none">
      <defs>
        <clipPath id={clipId}>
          <circle cx={L.cx} cy={L.cy} r={r} />
        </clipPath>
      </defs>
      {/* marker on the flask's liquid: the lens shows this flask */}
      <circle cx={rig.neckX} cy={rig.surface + 14} r={10} fill="none" stroke={BEAKER_COLOR[id]} strokeWidth={2.5} strokeDasharray="4 3" />
      <g transform={`translate(${L.cx} ${L.cy}) scale(${k}) translate(${-L.cx} ${-L.cy})`}>
        <circle cx={L.cx} cy={L.cy} r={r + 7} fill="#ffffff" stroke="#7c3aed" strokeWidth={6} filter="url(#card-shadow)" />
        <circle cx={L.cx} cy={L.cy} r={r + 1} fill="none" stroke={BEAKER_COLOR[id]} strokeWidth={3} />
        <g clipPath={`url(#${clipId})`}>
          <rect x={L.cx - r} y={L.cy - r} width={2 * r} height={2 * r} fill="#eff6ff" />
          <rect x={L.cx - r} y={L.cy - r} width={2 * r} height={r + ySurf} fill="#f8fafc" />
          <line x1={L.cx - r} x2={L.cx + r} y1={L.cy + ySurf} y2={L.cy + ySurf} stroke="#93c5fd" strokeWidth={2} />
          <text x={L.cx} y={L.cy + ySurf - 10} textAnchor="middle" fontSize={16} fontWeight={700} fill="#94a3b8">
            ruang gas
          </text>
          {Array.from({ length: MAX_SOLIDS }, (_, i) => (
            <circle key={`s${i}`} ref={(el) => void (solidEls.current[i] = el)} r={0} />
          ))}
          {Array.from({ length: MAX_MOVERS }, (_, i) => (
            <circle key={`m${i}`} ref={(el) => void (moverEls.current[i] = el)} r={0} stroke="#0f172a" strokeWidth={0.8} />
          ))}
          {Array.from({ length: MAX_BUB }, (_, i) => (
            <circle key={`b${i}`} ref={(el) => void (bubEls.current[i] = el)} r={0} fill="#ffffff" fillOpacity={0.5} stroke="#64748b" strokeWidth={1.2} />
          ))}
          {Array.from({ length: MAX_FLASH }, (_, i) => (
            <g key={`f${i}`} ref={(el) => void (flashEls.current[i] = el)} opacity={0}>
              <path d="M0 -14 L3.5 -3.5 L14 0 L3.5 3.5 L0 14 L-3.5 3.5 L-14 0 L-3.5 -3.5 Z" fill="#facc15" stroke="#b45309" strokeWidth={1.2} />
              <circle r={9} fill="none" stroke="#f59e0b" strokeWidth={2} />
            </g>
          ))}
        </g>
      </g>
      <g transform={`translate(${L.cx} ${ringTop + 4})`}>
        <rect x={-104} y={-14} width={208} height={27} rx={13.5} fill="#7c3aed" />
        <text y={0} textAnchor="middle" dominantBaseline="middle" fontSize={15} fontWeight={800} fill="#fff">
          Lensa Molekul · Wadah {name}
        </text>
      </g>
      {/* particle counters, written on the bench read-out plate */}
      <text ref={statEl} x={ll.x} y={ll.y1} dominantBaseline="middle" fontSize={15} fontWeight={800} fill="#6d28d9" />
      <text ref={noteEl} x={ll.x} y={ll.y2} dominantBaseline="middle" fontSize={14} fontWeight={600} fill="#475569" />
    </g>
  );
});

function rethermalize(mv: Mover, m: number) {
  mv.e = sampleEnergy(m);
  const v = speedFor(mv.e);
  const cur = Math.hypot(mv.vx, mv.vy) || 1;
  mv.vx = (mv.vx / cur) * v;
  mv.vy = (mv.vy / cur) * v;
}

/** indices of solid particles with a free side (surface particles) */
function exposed(solids: Solid[]): number[] {
  const out: number[] = [];
  const lim = (SP * 1.15) ** 2;
  for (let i = 0; i < solids.length; i++) {
    const a = solids[i];
    if (!a.alive || a.mobile) continue;
    let n = 0;
    for (let j = 0; j < solids.length; j++) {
      if (i === j || !solids[j].alive) continue;
      const dx = a.x - solids[j].x;
      const dy = a.y - solids[j].y;
      if (dx * dx + dy * dy <= lim) n++;
    }
    if (n < 4) out.push(i);
  }
  return out;
}

/** legend for both lenses (two columns, on the bench front between the plates) */
export const LensLegend: React.FC<{ x: number; y: number; reaction: ReactionId }> = ({ x, y, reaction }) => {
  const items =
    reaction === 'h2o2'
      ? [
          { c: COLORS.h2o2, t: 'H₂O₂' },
          { c: COLORS.hot, t: 'berenergi ≥ Ea' },
          { c: COLORS.mno2, t: 'MnO₂' },
          { c: COLORS.ki, t: 'I⁻ (dari KI)' },
        ]
      : [
          { c: COLORS.hcl, t: 'HCl (H⁺)' },
          { c: COLORS.hot, t: 'berenergi ≥ Ea' },
          { c: COLORS.solid, t: 'CaCO₃' },
        ];
  const all = [...items, { c: '', t: 'tumbukan efektif' }];
  const rows = Math.ceil(all.length / 2);
  const W = 404;
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={W} height={rows * 24 + 16} rx={14} fill="#ffffff" fillOpacity={0.95} stroke="#cbd5e1" strokeWidth={1.5} filter="url(#soft-shadow)" />
      {all.map((it, i) => {
        const ix = x + 20 + (i % 2) * (W / 2);
        const iy = y + 20 + Math.floor(i / 2) * 24;
        return (
          <g key={it.t}>
            {it.c ? (
              <circle cx={ix + 7} cy={iy} r={7} fill={it.c} stroke="#0f172a" strokeWidth={1} />
            ) : (
              <path transform={`translate(${ix + 7} ${iy}) scale(0.6)`} d="M0 -14 L3.5 -3.5 L14 0 L3.5 3.5 L0 14 L-3.5 3.5 L-14 0 L-3.5 -3.5 Z" fill="#facc15" stroke="#b45309" strokeWidth={1.5} />
            )}
            <text x={ix + 22} y={iy + 1} dominantBaseline="middle" fontSize={15} fontWeight={700} fill="#334155">
              {it.t}
            </text>
          </g>
        );
      })}
    </g>
  );
};
