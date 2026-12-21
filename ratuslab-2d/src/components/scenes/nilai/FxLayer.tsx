import React, { useState } from 'react';
import { ArrowLeftRight, Hammer, Scissors } from 'lucide-react';
import { useFrame } from '../../canvas/Stage';
import { higher, lower } from '../../../math/nilai';
import type { PlaceId } from '../../../math/bilangan';
import { useFx, type FxAnim } from '../../../store/nilaiStore';
import { HandTitle, PaperSlip, TAPES } from '../../kit/paper';
import { PILL_Y, formation, type Geom } from './layout';
import { Item, Star } from './parts';

/* ============================================================================
 * Gabung / Pecah / Tukar flights, drawn above the mats from the animation's
 * `before` → `after` items (requestAnimationFrame via useFrame):
 *  Gabung: 10 items slide together into the shape of the bundle (sticks under
 *          the band, buttons onto the card, cubes into a rod …), flash, become
 *          one bundle and fly (in an arc) to their slot one column left.
 *  Pecah:  scissors / hammer tap the last bundle, it flies to the column on
 *          the right and opens into 10 items that spread to their slots.
 *  Tukar:  the old items lift away, the new ones drop in, column by column.
 * ========================================================================== */

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => {
  v = clamp01(v);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

interface Sprite {
  kind: PlaceId;
  x: number;
  y: number;
  u: number;
  o: number;
  seed?: number;
}

interface Flash {
  cx: number;
  cy: number;
  k: number;
  gold?: boolean;
}

function centroid(g: Geom, kind: PlaceId, pts: Array<[number, number]>): [number, number] {
  const f = g.foot(kind);
  const c = pts.map(([x, y]) => [x + f.w / 2, y + f.h / 2]);
  return [c.reduce((a, p) => a + p[0], 0) / c.length, c.reduce((a, p) => a + p[1], 0) / c.length];
}

/** Sprite of kind at top-left (x, y) unit u, scaled by s about its centre. */
function scaled(g: Geom, kind: PlaceId, x: number, y: number, u: number, s: number): { x: number; y: number; u: number } {
  const f = g.foot(kind, u);
  return { x: x + (f.w * (1 - s)) / 2, y: y + (f.h * (1 - s)) / 2, u: u * s };
}

function frameGabung(g: Geom, a: FxAnim, tau: number): { sprites: Sprite[]; flashes: Flash[] } {
  const p = a.place;
  const q = higher(p)!;
  const u = g.u;
  const oldPos = g.slots(p, a.before[p]);
  const newQ = g.slots(q, a.after[q]);
  const m = g.foot(q, u);
  const sprites: Sprite[] = [];
  const flashes: Flash[] = [];
  for (let k = 0; k < a.groups; k++) {
    const hi = a.before[p] - 10 * k;
    const starts = oldPos.slice(hi - 10, hi);
    const [cx, cy] = centroid(g, p, starts);
    const [fx, fy] = g.clamp(p, cx - m.w / 2, cy - m.h / 2, m.w, m.h);
    const form = formation(g.benda, p, fx, fy, u);
    const target = newQ[a.before[q] + k] ?? newQ[newQ.length - 1];
    const tu = g.unitOf(q);
    const kk = ease(tau / 0.38);
    if (tau < 0.54) {
      starts.forEach((s, j) => {
        const lift = Math.sin(Math.PI * clamp01(tau / 0.38)) * 18;
        sprites.push({ kind: p, x: lerp(s[0], form[j].x, kk), y: lerp(s[1], form[j].y, kk) - lift, u: lerp(g.unitOf(p), form[j].u, kk), o: tau < 0.42 ? 1 : 1 - (tau - 0.42) / 0.12, seed: j * 3 + 17 });
      });
    }
    if (tau >= 0.36 && tau < 0.66) flashes.push({ cx: fx + m.w / 2, cy: fy + m.h / 2, k: (tau - 0.36) / 0.3, gold: a.born100 });
    if (tau >= 0.36) {
      const f = ease((tau - 0.54) / 0.38);
      const arc = Math.sin(Math.PI * f) * 64;
      const pop = tau < 0.54 ? 1.1 - 0.1 * ease((tau - 0.36) / 0.18) : 1 + Math.sin(Math.PI * f) * 0.06;
      const base = { x: lerp(fx, target[0], f), y: lerp(fy, target[1], f) - arc, u: lerp(u, tu, f) };
      const sp = scaled(g, q, base.x, base.y, base.u, pop);
      sprites.push({ kind: q, ...sp, o: clamp01((tau - 0.36) / 0.12), seed: 11 + (a.before[q] + k) * 3 });
    }
    if (a.born100 && tau > 0.88) flashes.push({ cx: target[0] + g.foot(q).w / 2, cy: target[1] + g.foot(q).h / 2, k: (tau - 0.88) / 0.12, gold: true });
  }
  return { sprites, flashes };
}

function framePecah(g: Geom, a: FxAnim, tau: number): { sprites: Sprite[]; flashes: Flash[]; tool: { x: number; y: number; rot: number } | null } {
  const p = a.place;
  const r = lower(p)!;
  const u = g.u;
  const up = g.unitOf(p);
  const S = g.slots(p, a.before[p])[a.before[p] - 1];
  const newR = g.slots(r, a.after[r]);
  const targets = newR.slice(a.before[r], a.before[r] + 10);
  const m = g.foot(p, u);
  const mp = g.foot(p, up);
  const [cx, cy] = centroid(g, r, targets);
  const [fx, fy] = g.clamp(r, cx - m.w / 2, cy - m.h / 2, m.w, m.h);
  const form = formation(g.benda, r, fx, fy, u);
  const sprites: Sprite[] = [];
  const flashes: Flash[] = [];
  let tool: { x: number; y: number; rot: number } | null = null;
  if (tau < 0.2) {
    const shake = tau > 0.1 ? Math.sin(tau * 160) * 3 : 0;
    sprites.push({ kind: p, x: S[0] + shake, y: S[1], u: up, o: 1, seed: 11 + (a.before[p] - 1) * 3 });
    const hit = tau / 0.2;
    tool = { x: S[0] + mp.w - 20, y: S[1] - 30, rot: hit < 0.5 ? -50 + hit * 2 * 70 : 20 - (hit - 0.5) * 2 * 20 };
  } else if (tau < 0.62) {
    const f = ease((tau - 0.2) / 0.3);
    const arc = Math.sin(Math.PI * f) * 60;
    sprites.push({ kind: p, x: lerp(S[0], fx, f), y: lerp(S[1], fy, f) - arc, u: lerp(up, u, f), o: tau < 0.5 ? 1 : 1 - (tau - 0.5) / 0.12, seed: 11 });
  }
  if (tau >= 0.48 && tau < 0.72) flashes.push({ cx: fx + m.w / 2, cy: fy + m.h / 2, k: (tau - 0.48) / 0.24 });
  if (tau >= 0.5) {
    form.forEach((f0, j) => {
      const t = ease((tau - 0.62 - j * 0.012) / 0.3);
      sprites.push({ kind: r, x: lerp(f0.x, targets[j][0], t), y: lerp(f0.y, targets[j][1], t) - Math.sin(Math.PI * t) * 28, u: lerp(f0.u, g.unitOf(r), t), o: clamp01((tau - 0.5) / 0.12), seed: (a.before[r] + j) * 3 + (r === 'satuan' ? 17 : 11) });
    });
  }
  return { sprites, flashes, tool };
}

function frameTukar(g: Geom, a: FxAnim, tau: number): Sprite[] {
  const out: Sprite[] = [];
  (['puluhan', 'satuan'] as PlaceId[]).forEach((p, ci) => {
    const seedBase = p === 'satuan' ? 17 : 11;
    const old = g.slots(p, a.before[p]);
    const n0 = old.length;
    old.forEach(([x, y], i) => {
      const t = ease((tau - 0.03 * ci - ((n0 - 1 - i) / Math.max(1, n0)) * 0.14) / 0.2);
      if (t >= 1) return;
      out.push({ kind: p, x, y: y - t * 70, u: g.unitOf(p), o: 1 - t, seed: i * 3 + seedBase });
    });
    const neu = g.slots(p, a.after[p]);
    const n1 = neu.length;
    neu.forEach(([x, y], i) => {
      const t = ease((tau - 0.44 - 0.05 * ci - (i / Math.max(1, n1)) * 0.24) / 0.22);
      if (t <= 0) return;
      out.push({ kind: p, x, y: y - (1 - t) * 90, u: g.unitOf(p), o: t, seed: i * 3 + seedBase });
    });
  });
  return out;
}

const FlashRing: React.FC<Flash> = ({ cx, cy, k, gold }) => (
  <g pointerEvents="none">
    <circle cx={cx} cy={cy} r={30 + k * (gold ? 190 : 120)} fill="url(#nl-burst)" opacity={(1 - k) * (gold ? 1 : 0.85)} />
    <circle cx={cx} cy={cy} r={20 + k * (gold ? 160 : 100)} fill="none" stroke={gold ? '#a78bfa' : '#ffffff'} strokeWidth={5 * (1 - k) + 1} opacity={1 - k} />
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const ang = (i / 6) * Math.PI * 2 + 0.4;
      const d = 40 + k * (gold ? 150 : 90);
      return <Star key={i} cx={cx + Math.cos(ang) * d} cy={cy + Math.sin(ang) * d} r={(gold ? 16 : 11) * (1 - k * 0.6)} fill={gold ? '#f59e0b' : '#fde68a'} opacity={1 - k} />;
    })}
  </g>
);

const Sprites: React.FC<{ g: Geom; sprites: Sprite[] }> = ({ g, sprites }) => (
  <>
    {sprites.map((s, i) => (
      <Item key={i} benda={g.benda} kind={s.kind} x={s.x} y={s.y} u={s.u} opacity={s.o} seed={s.seed} />
    ))}
  </>
);

export const FxLayer: React.FC<{ g: Geom }> = ({ g }) => {
  const anim = useFx((s) => s.anim);
  const [, setT] = useState(0);
  useFrame(() => setT((v) => v + 1), !!anim);
  if (!anim) return null;
  const tau = clamp01((performance.now() - anim.t0) / anim.dur);
  if (anim.kind === 'gabung') {
    const { sprites, flashes } = frameGabung(g, anim, tau);
    return (
      <g pointerEvents="none">
        <Sprites g={g} sprites={sprites} />
        {flashes.map((f, i) => (
          <FlashRing key={`f${i}`} {...f} />
        ))}
      </g>
    );
  }
  if (anim.kind === 'tukar') {
    const k = Math.sin(Math.PI * clamp01((tau - 0.15) / 0.7));
    const cx = g.col.satuan.x - 9;
    return (
      <g pointerEvents="none">
        <Sprites g={g} sprites={frameTukar(g, anim, tau)} />
        <g opacity={k} transform={`translate(${cx} ${PILL_Y - 230}) scale(${0.8 + 0.25 * k})`}>
          <circle r={50} fill="#ffffff" stroke="#2563eb" strokeWidth={4} filter="url(#soft-shadow)" />
          <ArrowLeftRight x={-30} y={-30} width={60} height={60} color="#2563eb" strokeWidth={2.8} />
        </g>
      </g>
    );
  }
  const { sprites, flashes, tool } = framePecah(g, anim, tau);
  const Tool = g.benda === 'blok' ? Hammer : Scissors;
  return (
    <g pointerEvents="none">
      <Sprites g={g} sprites={sprites} />
      {flashes.map((f, i) => (
        <FlashRing key={`f${i}`} {...f} />
      ))}
      {tool && (
        <g transform={`rotate(${tool.rot} ${tool.x + 30} ${tool.y + 44})`}>
          <circle cx={tool.x + 20} cy={tool.y + 20} r={32} fill="#ffffff" opacity={0.92} filter="url(#soft-shadow)" />
          <Tool x={tool.x} y={tool.y} width={40} height={40} color="#31302d" strokeWidth={2.4} />
        </g>
      )}
    </g>
  );
};

/** Violet light behind the newborn 100 (drawn between the tray and the items). */
export const BirthGlow: React.FC<{ cx: number; cy: number }> = ({ cx, cy }) => (
  <g pointerEvents="none" className="pop-in">
    <circle cx={cx} cy={cy} r={150} fill="url(#nl-burst)" />
    <g style={{ transformOrigin: `${cx}px ${cy}px`, animation: 'nl-spin 9s linear infinite' }}>
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        const a2 = a + 0.09;
        const R = 160;
        return <path key={i} d={`M ${cx} ${cy} L ${cx + Math.cos(a) * R} ${cy + Math.sin(a) * R} L ${cx + Math.cos(a2) * R} ${cy + Math.sin(a2) * R} Z`} fill="#fde68a" opacity={0.45} />;
      })}
    </g>
    <style>{'@keyframes nl-spin { to { transform: rotate(360deg) } }'}</style>
  </g>
);

/** Sparkles + a taped slip "100 = seratus!" over the newborn hundred. */
export const BirthSlip: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g className="pop-in" pointerEvents="none">
    <PaperSlip x={x} y={y} w={232} h={62} tape={TAPES.ungu} tilt={-3} seed={21}>
      <HandTitle x={x + 116} y={y + 33} text="100 = seratus!" anchor="middle" size={32} color="#7C3AED" />
    </PaperSlip>
    {[
      [x - 6, y - 14, 15],
      [x + 236, y + 6, 12],
      [x + 210, y - 26, 9],
      [x + 18, y + 74, 10],
    ].map(([sx, sy, r], i) => (
      <Star key={i} cx={sx} cy={sy} r={r} fill="#f59e0b" className="nl-twinkle" />
    ))}
  </g>
);
