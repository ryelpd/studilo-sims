import React, { useState } from 'react';
import { Hammer } from 'lucide-react';
import { useFrame } from '../../canvas/Stage';
import { higher, lower } from '../../../math/nilai';
import type { PlaceId } from '../../../math/bilangan';
import { useFx, type FxAnim } from '../../../store/nilaiStore';
import { HandTitle, PaperSlip, TAPES } from '../../kit/paper';
import { clampInArea, formation, layoutColumn, size } from './layout';
import { BlockSprite, Star } from './parts';

/* ============================================================================
 * Gabung / Pecah flights, drawn above the mats from the animation's
 * `before` → `after` blocks (requestAnimationFrame via useFrame):
 *  Gabung: 10 blocks slide together into the shape of the bigger block, flash,
 *          become one block and fly (in an arc) to their slot one column left.
 *  Pecah:  the hammer taps the front block, it flies to the column on the
 *          right, cracks into 10 smaller blocks that spread to their slots.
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
  o: number;
  s?: number;
}

interface Flash {
  cx: number;
  cy: number;
  k: number;
  gold?: boolean;
}

function center(kind: PlaceId, [x, y]: [number, number]): [number, number] {
  const s = size(kind);
  return [x + s.w / 2, y + s.h / 2];
}

function centroid(kind: PlaceId, pts: Array<[number, number]>): [number, number] {
  const c = pts.map((p) => center(kind, p));
  return [c.reduce((a, p) => a + p[0], 0) / c.length, c.reduce((a, p) => a + p[1], 0) / c.length];
}

function frameGabung(a: FxAnim, tau: number): { sprites: Sprite[]; flashes: Flash[] } {
  const p = a.place;
  const q = higher(p)!;
  const oldPos = layoutColumn(p, a.before[p]);
  const newQ = layoutColumn(q, a.after[q]);
  const m = size(q);
  const sprites: Sprite[] = [];
  const flashes: Flash[] = [];
  for (let g = 0; g < a.groups; g++) {
    const hi = a.before[p] - 10 * g;
    const starts = oldPos.slice(hi - 10, hi);
    const [cx, cy] = centroid(p, starts);
    const [fx, fy] = clampInArea(p, cx - m.w / 2, cy - m.h / 2, m.w, m.h);
    const form = formation(p, fx, fy);
    const target = newQ[a.before[q] + g] ?? newQ[newQ.length - 1];
    const k = ease(tau / 0.38);
    if (tau < 0.52) {
      starts.forEach((s, j) => {
        const lift = Math.sin(Math.PI * clamp01(tau / 0.38)) * 16;
        sprites.push({ kind: p, x: lerp(s[0], form[j][0], k), y: lerp(s[1], form[j][1], k) - lift, o: tau < 0.38 ? 1 : 1 - (tau - 0.38) / 0.14 });
      });
    }
    if (tau >= 0.36 && tau < 0.66) flashes.push({ cx: fx + m.w / 2, cy: fy + m.h / 2, k: (tau - 0.36) / 0.3, gold: a.born1000 });
    if (tau >= 0.38) {
      const f = ease((tau - 0.52) / 0.4);
      const arc = Math.sin(Math.PI * f) * (a.born1000 ? 40 : 56);
      sprites.push({ kind: q, x: lerp(fx, target[0], f), y: lerp(fy, target[1], f) - arc, o: clamp01((tau - 0.38) / 0.12), s: tau < 0.52 ? 1.14 - 0.14 * ease((tau - 0.38) / 0.14) : 1 + Math.sin(Math.PI * f) * 0.06 });
    }
    if (a.born1000 && tau > 0.88) flashes.push({ cx: target[0] + m.w / 2, cy: target[1] + m.h / 2, k: (tau - 0.88) / 0.12, gold: true });
  }
  return { sprites, flashes };
}

function framePecah(a: FxAnim, tau: number): { sprites: Sprite[]; flashes: Flash[]; hammer: { x: number; y: number; rot: number } | null } {
  const p = a.place;
  const r = lower(p)!;
  const S = layoutColumn(p, a.before[p])[a.before[p] - 1];
  const newR = layoutColumn(r, a.after[r]);
  const targets = newR.slice(a.before[r], a.before[r] + 10);
  const m = size(p);
  const [cx, cy] = centroid(r, targets);
  const [fx, fy] = clampInArea(r, cx - m.w / 2, cy - m.h / 2, m.w, m.h);
  const form = formation(r, fx, fy);
  const sprites: Sprite[] = [];
  const flashes: Flash[] = [];
  let hammer: { x: number; y: number; rot: number } | null = null;
  if (tau < 0.2) {
    const shake = tau > 0.1 ? Math.sin(tau * 160) * 3 : 0;
    sprites.push({ kind: p, x: S[0] + shake, y: S[1], o: 1 });
    const hit = tau / 0.2;
    hammer = { x: S[0] + m.w - 10, y: S[1] - 26, rot: hit < 0.5 ? -50 + hit * 2 * 70 : 20 - (hit - 0.5) * 2 * 20 };
  } else if (tau < 0.62) {
    const f = ease((tau - 0.2) / 0.3);
    const arc = Math.sin(Math.PI * f) * 56;
    sprites.push({ kind: p, x: lerp(S[0], fx, f), y: lerp(S[1], fy, f) - arc, o: tau < 0.5 ? 1 : 1 - (tau - 0.5) / 0.12 });
  }
  if (tau >= 0.48 && tau < 0.72) flashes.push({ cx: fx + m.w / 2, cy: fy + m.h / 2, k: (tau - 0.48) / 0.24 });
  if (tau >= 0.5) {
    form.forEach((f0, j) => {
      const t = ease((tau - 0.62 - j * 0.012) / 0.3);
      sprites.push({ kind: r, x: lerp(f0[0], targets[j][0], t), y: lerp(f0[1], targets[j][1], t) - Math.sin(Math.PI * t) * 26, o: clamp01((tau - 0.5) / 0.12) });
    });
  }
  return { sprites, flashes, hammer };
}

const FlashRing: React.FC<Flash> = ({ cx, cy, k, gold }) => (
  <g pointerEvents="none">
    <circle cx={cx} cy={cy} r={30 + k * (gold ? 190 : 120)} fill="url(#nl-burst)" opacity={(1 - k) * (gold ? 1 : 0.85)} />
    <circle cx={cx} cy={cy} r={20 + k * (gold ? 160 : 100)} fill="none" stroke={gold ? '#f59e0b' : '#ffffff'} strokeWidth={5 * (1 - k) + 1} opacity={1 - k} />
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const ang = (i / 6) * Math.PI * 2 + 0.4;
      const d = 40 + k * (gold ? 150 : 90);
      return <Star key={i} cx={cx + Math.cos(ang) * d} cy={cy + Math.sin(ang) * d} r={(gold ? 16 : 11) * (1 - k * 0.6)} fill={gold ? '#f59e0b' : '#fde68a'} opacity={1 - k} />;
    })}
  </g>
);

export const FxLayer: React.FC = () => {
  const anim = useFx((s) => s.anim);
  const [, setT] = useState(0);
  useFrame(() => setT((v) => v + 1), !!anim);
  if (!anim) return null;
  const tau = clamp01((performance.now() - anim.t0) / anim.dur);
  if (anim.kind === 'gabung') {
    const { sprites, flashes } = frameGabung(anim, tau);
    return (
      <g pointerEvents="none">
        {sprites.map((s, i) => (
          <BlockSprite key={i} kind={s.kind} x={s.x} y={s.y} opacity={s.o} scale={s.s} />
        ))}
        {flashes.map((f, i) => (
          <FlashRing key={`f${i}`} {...f} />
        ))}
      </g>
    );
  }
  const { sprites, flashes, hammer } = framePecah(anim, tau);
  return (
    <g pointerEvents="none">
      {sprites.map((s, i) => (
        <BlockSprite key={i} kind={s.kind} x={s.x} y={s.y} opacity={s.o} />
      ))}
      {flashes.map((f, i) => (
        <FlashRing key={`f${i}`} {...f} />
      ))}
      {hammer && (
        <g transform={`rotate(${hammer.rot} ${hammer.x + 30} ${hammer.y + 44})`}>
          <circle cx={hammer.x + 18} cy={hammer.y + 18} r={30} fill="#ffffff" opacity={0.9} filter="url(#soft-shadow)" />
          <Hammer x={hammer.x} y={hammer.y} width={36} height={36} color="#31302d" strokeWidth={2.4} />
        </g>
      )}
    </g>
  );
};

/** Golden light behind the newborn 1.000 cube (drawn between the tray and the blocks). */
export const BirthGlow: React.FC<{ cx: number; cy: number }> = ({ cx, cy }) => (
  <g pointerEvents="none" className="pop-in">
    <circle cx={cx} cy={cy} r={190} fill="url(#nl-burst)" />
    <g style={{ transformOrigin: `${cx}px ${cy}px`, animation: 'nl-spin 9s linear infinite' }}>
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        const a2 = a + 0.09;
        const R = 200;
        return <path key={i} d={`M ${cx} ${cy} L ${cx + Math.cos(a) * R} ${cy + Math.sin(a) * R} L ${cx + Math.cos(a2) * R} ${cy + Math.sin(a2) * R} Z`} fill="#fde68a" opacity={0.45} />;
      })}
    </g>
    <style>{'@keyframes nl-spin { to { transform: rotate(360deg) } }'}</style>
  </g>
);

/** Sparkles + a taped slip "1.000 = seribu!" over the newborn cube. */
export const BirthSlip: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g className="pop-in" pointerEvents="none">
    <PaperSlip x={x} y={y} w={232} h={62} tape={TAPES.kuning} tilt={-3} seed={21}>
      <HandTitle x={x + 116} y={y + 33} text="1.000 = seribu!" anchor="middle" size={32} color="#f59e0b" />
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
