import React, { useId, useRef, useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import type { PresetId } from '../../../science/netral';
import { Particle, type Kind } from './common';

/* ============================================================================
 * Lensa Molekul for the titration flask (3A): a round particle view where
 * each base unit dropped in seeks an H⁺ and turns into H₂O (CO₃²⁻ takes two
 * H⁺ and releases CO₂). Spectator ions (Na⁺/Mg²⁺/Ca²⁺ and Cl⁻/SO₄²⁻/laktat)
 * just keep wandering. Past the equivalence point free OH⁻ stays (lab) or the
 * sparingly soluble base stays as undissolved solid (presets).
 * ========================================================================== */

interface P {
  k: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  /** H⁺ still needed by a base particle */
  need?: number;
  /** fade (CO₂ leaving, fresh water) */
  life?: number;
}

const SPEC: Record<PresetId, { anion: Kind; base: 'OH' | 'CO3'; cation: Kind[]; cationEvery: number }> = {
  lab: { anion: 'Cl', base: 'OH', cation: ['Na'], cationEvery: 1 },
  antasida: { anion: 'Cl', base: 'OH', cation: ['Mg'], cationEvery: 2 },
  dolomit: { anion: 'SO4', base: 'CO3', cation: ['Ca', 'Mg'], cationEvery: 1 },
  pasta: { anion: 'LAKTAT', base: 'CO3', cation: ['Ca'], cationEvery: 1 },
};

export const LENS_N = 10;

export const IonLens: React.FC<{ preset: PresetId; f: number; cx: number; cy: number; R: number; r?: number }> = ({ preset, f, cx, cy, R, r = 10 }) => {
  const uid = useId().replace(/:/g, '');
  const st = useRef<{ ps: P[]; injected: number; preset: PresetId | null; cat: number }>({ ps: [], injected: 0, preset: null, cat: 0 });
  const [, force] = useState(0);
  const spec = SPEC[preset];
  const hPer = spec.base === 'OH' ? 1 : 2;

  const rand = () => {
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * (R - r * 1.6);
    return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d };
  };
  const mk = (k: Kind, at?: { x: number; y: number }): P => {
    const p = at ?? rand();
    return { k, x: p.x, y: p.y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, rot: Math.random() * 360 };
  };

  const rebuild = (desired: number) => {
    const ps: P[] = [];
    const N = LENS_N;
    for (let i = 0; i < N; i++) ps.push(mk(spec.anion));
    const reactedBase = Math.min(desired, Math.floor(N / hPer));
    const hLeft = N - reactedBase * hPer;
    for (let i = 0; i < hLeft; i++) ps.push(mk('H'));
    for (let i = 0; i < reactedBase; i++) ps.push(mk('H2O'));
    let cat = 0;
    for (let i = 0; i < reactedBase; i++) {
      if (i % spec.cationEvery === 0) ps.push(mk(spec.cation[cat++ % spec.cation.length]));
    }
    const extra = desired - reactedBase;
    for (let i = 0; i < extra; i++) {
      if (preset === 'lab') {
        ps.push(mk('OH'));
        ps.push(mk('Na'));
      } else {
        const p = mk('solid');
        p.y = cy + R * 0.55 + Math.random() * R * 0.2;
        ps.push(p);
      }
    }
    st.current = { ps, injected: desired, preset, cat };
  };

  useFrame((dt, t) => {
    const s = st.current;
    const desired = Math.round((Math.min(2.2, Math.max(0, f)) * LENS_N) / hPer);
    if (s.preset !== preset || desired < s.injected) rebuild(desired);
    const S = st.current;
    // inject new base units from the top (a drop / a grain arriving)
    let budget = 3;
    while (S.injected < desired && budget-- > 0) {
      const hFree = S.ps.filter((p) => p.k === 'H').length - S.ps.filter((p) => p.need).reduce((n, p) => n + (p.need ?? 0), 0);
      const at = { x: cx + (Math.random() - 0.5) * R * 0.8, y: cy - R * 0.8 };
      if (hFree > 0 || preset === 'lab') {
        const b = mk(spec.base, at);
        b.vy = 60;
        b.need = hFree > 0 ? Math.min(hPer, hFree) : 0;
        S.ps.push(b);
        if (S.injected % spec.cationEvery === 0) S.ps.push(mk(spec.cation[S.cat++ % spec.cation.length], { x: at.x + 22, y: at.y + 6 }));
      } else {
        const p = mk('solid', at);
        p.vy = 40;
        S.ps.push(p);
      }
      S.injected++;
    }
    const remove = new Set<P>();
    const born: P[] = [];
    for (const p of S.ps) {
      if (remove.has(p)) continue;
      // reactive base: steer toward the nearest H⁺
      if (p.need && p.need > 0) {
        let best: P | null = null;
        let bd = 1e9;
        for (const q of S.ps) {
          if (q.k !== 'H' || remove.has(q)) continue;
          const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
          if (d < bd) {
            bd = d;
            best = q;
          }
        }
        if (best) {
          const d = Math.sqrt(bd) || 1;
          p.vx += ((best.x - p.x) / d) * 260 * dt;
          p.vy += ((best.y - p.y) / d) * 260 * dt;
          best.vx += ((p.x - best.x) / d) * 120 * dt;
          best.vy += ((p.y - best.y) / d) * 120 * dt;
          if (d < r * 1.9) {
            remove.add(best);
            p.need -= 1;
            if (p.need <= 0) {
              if (p.k === 'OH') {
                p.k = 'H2O';
                p.life = 1;
              } else {
                // CO₃²⁻ + 2H⁺ → H₂O + CO₂
                p.k = 'H2O';
                p.life = 1;
                born.push({ k: 'CO2', x: p.x + 8, y: p.y - 6, vx: 0, vy: -50, rot: 0, life: 1 });
              }
            }
          }
        } else p.need = 0;
      }
      // brownian wander
      const sp = p.k === 'solid' ? 6 : 34;
      p.vx += (Math.random() - 0.5) * sp * 6 * dt;
      p.vy += (Math.random() - 0.5) * sp * 6 * dt;
      if (p.k === 'solid') p.vy += 30 * dt;
      if (p.k === 'CO2') {
        p.vy -= 40 * dt;
        p.life = (p.life ?? 1) - dt * 0.45;
        if (p.life <= 0) remove.add(p);
      } else if (p.life !== undefined && p.life > 0) p.life = Math.max(0, p.life - dt * 0.8);
      const damp = Math.exp(-dt * (p.need ? 1.5 : 2.2));
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 20 * Math.sin(t + p.x);
      const dx = p.x - cx;
      const dy = p.y - cy;
      const lim = R - r * 1.5;
      const d = Math.hypot(dx, dy);
      if (d > lim) {
        if (p.k === 'CO2') remove.add(p);
        p.x = cx + (dx / d) * lim;
        p.y = cy + (dy / d) * lim;
        const nx = dx / d;
        const ny = dy / d;
        const vn = p.vx * nx + p.vy * ny;
        if (vn > 0) {
          p.vx -= 1.6 * vn * nx;
          p.vy -= 1.6 * vn * ny;
        }
      }
    }
    if (remove.size || born.length) S.ps = [...S.ps.filter((p) => !remove.has(p)), ...born];
    force((n) => (n + 1) % 1e6);
  });

  const order: Kind[] = ['solid', spec.anion, ...spec.cation, 'H2O', 'H', 'OH', 'CO3', 'CO2'];
  const ps = [...st.current.ps].sort((p, q) => order.indexOf(p.k) - order.indexOf(q.k));
  return (
    <g>
      <defs>
        <clipPath id={`lens-${uid}`}>
          <circle cx={cx} cy={cy} r={R} />
        </clipPath>
        <radialGradient id={`lensbg-${uid}`}>
          <stop offset="0%" stopColor="#f0f9ff" />
          <stop offset="100%" stopColor="#dbeafe" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={R + 7} fill="#0f172a" />
      <circle cx={cx} cy={cy} r={R} fill={`url(#lensbg-${uid})`} />
      <g clipPath={`url(#lens-${uid})`}>
        {ps.map((p, i) => (
          <g key={i}>
            {p.k === 'H2O' && (p.life ?? 0) > 0 && <circle cx={p.x} cy={p.y} r={r * 2.2} fill="#22c55e" opacity={0.35 * (p.life ?? 0)} />}
            <Particle kind={p.k} x={p.x} y={p.y} r={r} rot={p.rot} opacity={p.k === 'CO2' ? Math.max(0, p.life ?? 1) : 1} />
          </g>
        ))}
      </g>
      <circle cx={cx} cy={cy} r={R} fill="none" stroke="#ffffff" strokeWidth={3} opacity={0.6} />
    </g>
  );
};

/** Legend of the particles shown for a preset. */
export function lensKinds(preset: PresetId): Array<{ k: Kind; note: string }> {
  const s = SPEC[preset];
  const out: Array<{ k: Kind; note: string }> = [
    { k: 'H', note: 'dari asam' },
    { k: s.base, note: 'dari basa' },
    { k: 'H2O', note: 'air terbentuk' },
    ...s.cation.map((k) => ({ k, note: 'penonton' })),
    { k: s.anion, note: 'penonton' },
  ];
  if (s.base === 'CO3') out.push({ k: 'CO2', note: 'gas lepas' });
  if (preset !== 'lab') out.push({ k: 'solid', note: 'sisa tak larut' });
  return out;
}
