import React, { useRef, useState } from 'react';
import { useFrame, useStage } from '../../canvas/Stage';
import { TEMA, type TemaId } from '../../kit/sticker';
import type { Part, PartRole } from '../../../math/kurang';
import { sayText } from '../../../math/speech';

/* ============================================================================
 * Modul 3 shared stage helpers: sentence colours, the big colour-coded
 * sentence on paper, pointer → world, and smooth "flights" for objects that
 * move between the tray, the basket and the rows (rAF, no framer-motion).
 * ========================================================================== */

/** Colours of Modul 3: what is taken (−) is rose, what is left is blue, the selisih amber. */
export const WARNA = {
  awal: '#222120',
  ambil: '#e11d48',
  sisa: '#2563eb',
  op: '#5b5854',
  selisih: '#c2410c',
} as const;

export function roleColor(role: PartRole, tema: TemaId) {
  if (role === 'a') return TEMA[tema].colorA;
  if (role === 'b') return TEMA[tema].colorB;
  return WARNA[role];
}

const charW = (t: string) => (/^\d+$/.test(t) ? t.length * 0.6 : 0.62);

/**
 * Big sentence "8 − 3 = 5" centred at (cx, y) in world units, each part in its
 * colour, with an optional small word under each number ("awal", "diambil",
 * "sisa"). Tapping it reads `spoken` aloud.
 */
export const SentenceSvg: React.FC<{ parts: Part[]; cx: number; y: number; size?: number; tema: TemaId; labels?: Partial<Record<number, string>>; spoken?: string; dim?: boolean }> = ({ parts, cx, y, size = 110, tema, labels, spoken, dim }) => {
  const gap = 0.36 * size;
  const ws = parts.map((p) => charW(p.text) * size);
  const total = ws.reduce((a, b) => a + b, 0) + gap * (parts.length - 1);
  let x = cx - total / 2;
  const xs = ws.map((w) => {
    const c = x + w / 2;
    x += w + gap;
    return c;
  });
  return (
    <g onClick={spoken ? () => sayText(spoken) : undefined} style={{ cursor: spoken ? 'pointer' : undefined }} opacity={dim ? 0.5 : 1}>
      {spoken && <rect x={cx - total / 2 - 30} y={y - size * 0.75} width={total + 60} height={size * 1.5 + (labels ? 34 : 0)} fill="transparent" />}
      {parts.map((p, i) => (
        <text key={i} x={xs[i]} y={y} textAnchor="middle" dominantBaseline="central" fontSize={p.role === 'op' ? size * 0.92 : size} fontWeight={800} fill={roleColor(p.role, tema)} style={{ fontVariantNumeric: 'tabular-nums' }} pointerEvents="none">
          {p.text}
        </text>
      ))}
      {labels &&
        Object.entries(labels).map(([i, t]) => (
          <text key={`l${i}`} x={xs[Number(i)]} y={y + size * 0.72} textAnchor="middle" dominantBaseline="central" fontSize={30} fontWeight={700} fill={roleColor(parts[Number(i)].role, tema)} style={{ fontFamily: 'var(--font-hand)' }} pointerEvents="none">
            {t}
          </text>
        ))}
    </g>
  );
};

/** Pointer position in world units (works for events on any element of the stage SVG). */
export function usePointerWorld() {
  const map = useStage();
  return (e: { clientX: number; clientY: number }) => {
    const svg = document.querySelector('[data-stage] > svg');
    const r = svg?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const [x, y] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    return { x, y };
  };
}

export interface Pose {
  x: number;
  y: number;
  r?: number;
  s?: number;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Smoothly fly objects to new targets along a little arc. `instant` ids
 * (e.g. the one being dragged) follow their target directly.
 */
export function useFlights(targets: Record<string, Pose>, instant: Set<string> | null = null, dur = 0.55, lift = 120): Record<string, Pose> {
  const shown = useRef<Record<string, Pose>>({});
  const last = useRef<Record<string, Pose>>({});
  const flights = useRef(new Map<string, { from: Pose; to: Pose; t: number; delay: number }>());
  const [, setTick] = useState(0);

  let order = 0;
  for (const [id, to] of Object.entries(targets)) {
    const prev = last.current[id];
    if (!prev || instant?.has(id)) {
      shown.current[id] = to;
      flights.current.delete(id);
    } else if (prev.x !== to.x || prev.y !== to.y || prev.r !== to.r || prev.s !== to.s) {
      const f = flights.current.get(id);
      const from = shown.current[id] ?? prev;
      // several objects moving at once leave one after another
      flights.current.set(id, { from, to, t: 0, delay: f ? 0 : Math.min(order++ * 0.07, 0.6) });
    }
    last.current[id] = to;
  }
  for (const id of Object.keys(last.current)) if (!(id in targets)) {
    delete last.current[id];
    delete shown.current[id];
    flights.current.delete(id);
  }

  useFrame((dt) => {
    for (const [id, f] of flights.current) {
      if (f.delay > 0) {
        f.delay -= dt;
        continue;
      }
      f.t = Math.min(1, f.t + dt / dur);
      const k = ease(f.t);
      const dist = Math.hypot(f.to.x - f.from.x, f.to.y - f.from.y);
      const arc = Math.min(lift, dist * 0.35) * 4 * k * (1 - k);
      shown.current[id] = {
        x: f.from.x + (f.to.x - f.from.x) * k,
        y: f.from.y + (f.to.y - f.from.y) * k - arc,
        r: (f.from.r ?? 0) + ((f.to.r ?? 0) - (f.from.r ?? 0)) * k,
        s: (f.from.s ?? 1) + ((f.to.s ?? 1) - (f.from.s ?? 1)) * k,
      };
      if (f.t >= 1) {
        shown.current[id] = f.to;
        flights.current.delete(id);
      }
    }
    setTick((t) => t + 1);
  }, flights.current.size > 0);

  const out: Record<string, Pose> = {};
  for (const id of Object.keys(targets)) out[id] = shown.current[id] ?? targets[id];
  return out;
}

/** Small white paper tag lying on the table with a word and a big number. */
export const Tag: React.FC<{ cx: number; cy: number; w?: number; label: string; value?: number | string; color: string; tilt?: number }> = ({ cx, cy, w = 230, label, value, color, tilt = -2 }) => (
  <g transform={`rotate(${tilt} ${cx} ${cy})`} pointerEvents="none">
    <rect x={cx - w / 2} y={cy - 40} width={w} height={80} rx={10} fill="#fff" stroke={color} strokeOpacity={0.35} strokeWidth={3} filter="url(#card-shadow)" />
    <text x={value !== undefined ? cx - w / 2 + 22 : cx} y={cy + 2} textAnchor={value !== undefined ? 'start' : 'middle'} dominantBaseline="central" fontSize={34} fontWeight={700} fill={color} style={{ fontFamily: 'var(--font-hand)' }}>
      {label}
    </text>
    {value !== undefined && (
      <text x={cx + w / 2 - 22} y={cy + 2} textAnchor="end" dominantBaseline="central" fontSize={54} fontWeight={800} fill={color}>
        {value}
      </text>
    )}
  </g>
);
