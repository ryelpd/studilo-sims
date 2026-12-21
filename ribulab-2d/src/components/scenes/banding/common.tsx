import React, { useRef, useState } from 'react';
import { PLACE, formatNumber, wordParts, type Op, type PlaceId } from '../../../math/bilangan';
import { sayNumber } from '../../../math/speech';
import { useStage } from '../../canvas/Stage';
import { INK } from '../../kit/cards';
import { useUi } from '../../../store/uiStore';

/* ============================================================================
 * Modul 3 scene helpers: world-unit drag with tap detection, a number-line
 * axis that adapts its ticks to the zoom (100-an → 10-an → 1-an, fading in
 * smoothly while it animates), the "mulut buaya" comparison badge, coloured
 * number words and a small speaker sticker.
 * ========================================================================== */

export const WORLD = { w: 1280, h: 1000 };

/** Place tint (neutral paper grey when the colour code is off). */
export function usePlaceTint(): (p: PlaceId) => string {
  const on = useUi((s) => s.colorCode);
  return (p) => (on ? PLACE[p].tint : '#efede8');
}

/**
 * Pointer drag in world units: onStart / onMove get the pointer position, onEnd
 * says whether the pointer really moved (else it was a tap).
 */
export function useDrag(cb: { onStart?: (p: { x: number; y: number }) => void; onMove?: (p: { x: number; y: number }, start: { x: number; y: number }) => void; onEnd?: (p: { x: number; y: number }, moved: boolean) => void }) {
  const map = useStage();
  const st = useRef<{ id: number; start: { x: number; y: number }; last: { x: number; y: number }; moved: boolean } | null>(null);
  const [active, setActive] = useState(false);
  const cbRef = useRef(cb);
  cbRef.current = cb;
  const toWorld = (e: React.PointerEvent) => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement ?? (e.currentTarget as unknown as SVGSVGElement);
    const r = svg.getBoundingClientRect();
    const [x, y] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    return { x, y };
  };
  const end = (e: React.PointerEvent) => {
    const s = st.current;
    if (!s || s.id !== e.pointerId) return;
    st.current = null;
    setActive(false);
    cbRef.current.onEnd?.(s.last, s.moved);
  };
  return {
    active,
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        e.stopPropagation();
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
        const p = toWorld(e);
        st.current = { id: e.pointerId, start: p, last: p, moved: false };
        setActive(true);
        cbRef.current.onStart?.(p);
      },
      onPointerMove: (e: React.PointerEvent) => {
        const s = st.current;
        if (!s || s.id !== e.pointerId) return;
        const p = toWorld(e);
        s.last = p;
        if (!s.moved && Math.hypot(p.x - s.start.x, p.y - s.start.y) > 7) s.moved = true;
        if (s.moved) cbRef.current.onMove?.(p, s.start);
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  };
}

const smooth = (v: number, a: number, b: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Axis of a number line between x0 and x1 for the window [from, to] (floats
 * allowed while zooming). Hundreds are always labelled; tens and ones fade in
 * when there is room for them.
 */
export const Axis: React.FC<{ x0: number; x1: number; y: number; from: number; to: number; size?: number; arrow?: boolean; labels?: boolean }> = ({ x0, x1, y, from, to, size = 1, arrow = true, labels = true }) => {
  const ppu = (x1 - x0) / (to - from);
  const X = (v: number) => x0 + (v - from) * ppu;
  const unit = [1, 5, 10, 50, 100].find((u) => u * ppu >= 7) ?? 100;
  const tens = smooth(10 * ppu, 5, 12);
  const ones = smooth(ppu, 6, 12);
  const tenLabels = smooth(10 * ppu, 46, 66);
  const oneLabels = smooth(ppu, 36, 50);
  const lo = Math.ceil(from / unit) * unit;
  const items: React.ReactNode[] = [];
  for (let v = Math.max(0, lo); v <= Math.min(1000, to + 1e-6); v += unit) {
    const x = X(v);
    if (x < x0 - 1 || x > x1 + 1) continue;
    const h100 = v % 100 === 0;
    const h50 = v % 50 === 0;
    const h10 = v % 10 === 0;
    const h5 = v % 5 === 0;
    let th: number;
    let sw: number;
    let op = 1;
    if (h100) {
      th = 24;
      sw = 3.4;
    } else if (h50) {
      th = 17;
      sw = 2.6;
    } else if (h10) {
      th = 10 + 6 * oneLabels;
      sw = 2 + 0.8 * oneLabels;
      op = tens;
    } else if (h5) {
      th = 9;
      sw = 1.8;
      op = ones;
    } else {
      th = 7;
      sw = 1.5;
      op = ones;
    }
    th *= size;
    items.push(<line key={`t${v}`} x1={x} y1={y - th} x2={x} y2={y + th} stroke={INK} strokeOpacity={op} strokeWidth={sw * size} />);
    if (labels) {
      const lop = h100 ? 1 : h10 ? tenLabels : oneLabels;
      if (lop > 0.02) {
        const fs = (h100 ? 25 : h10 ? 22 : 19) * size;
        items.push(
          <text key={`l${v}`} x={x} y={y + 30 * size + fs * 0.5} textAnchor="middle" dominantBaseline="middle" fontSize={fs} fontWeight={h100 ? 800 : h10 ? 700 : 600} fill={h100 ? INK : h10 ? '#3c3a36' : '#5b5854'} opacity={lop} style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(v)}
          </text>,
        );
      }
    }
  }
  return (
    <g pointerEvents="none">
      <line x1={x0 - 18} y1={y} x2={x1 + 18} y2={y} stroke={INK} strokeWidth={4 * size} strokeLinecap="round" />
      {arrow && from > 0.5 && <path d={`M ${x0 - 30} ${y} l 13 -8 v 16 Z`} fill={INK} />}
      {arrow && <path d={`M ${x1 + 32} ${y} l -14 -8.5 v 17 Z`} fill={INK} />}
      {items}
    </g>
  );
};

/** x of value v on an axis. */
export const axisX = (v: number, from: number, to: number, x0: number, x1: number) => x0 + ((v - from) / (to - from)) * (x1 - x0);

/**
 * The comparison badge: a round paper sticker with a friendly crocodile mouth
 * that always opens towards the larger number (< opens right, > opens left);
 * for = the jaws close into two parallel bars.
 */
export const MouthBadge: React.FC<{ cx: number; cy: number; op: Op; r?: number; pulse?: number }> = ({ cx, cy, op, r = 92, pulse = 0 }) => {
  const eq = op === '=';
  const flip = op === '>' ? -1 : 1;
  const L = r * 1.16;
  const ang = 36;
  const tr = 'transform 520ms cubic-bezier(.3,1.5,.5,1), opacity 300ms';
  const jaw = (upper: boolean) => {
    const sign = upper ? -1 : 1;
    const t = eq ? `translate(${-L / 2}px, ${sign * r * 0.2}px) rotate(0deg)` : `translate(${-L * 0.4}px, 0px) rotate(${sign * ang}deg)`;
    const teeth = [0.38, 0.56, 0.74, 0.9].map((f, i) => {
      const x = f * L;
      const d = upper ? `M ${x - 7} 9 L ${x} 21 L ${x + 7} 9 Z` : `M ${x - 7} -9 L ${x} -21 L ${x + 7} -9 Z`;
      return <path key={i} d={d} fill="#fff" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />;
    });
    return (
      <g style={{ transform: t, transition: tr }}>
        <g style={{ opacity: eq ? 0 : 1, transition: 'opacity 260ms' }}>{teeth}</g>
        <rect x={-4} y={-11} width={L + 8} height={22} rx={11} fill={INK} />
        {upper && (
          <g style={{ opacity: eq ? 0 : 1, transition: 'opacity 260ms' }}>
            <circle cx={L * 0.2} cy={-16} r={11} fill="#fff" stroke={INK} strokeWidth={3} />
            <circle cx={L * 0.22} cy={-15} r={5} fill={INK} />
          </g>
        )}
      </g>
    );
  };
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <circle r={r} fill="#fffdf6" stroke="#141413" strokeOpacity={0.08} strokeWidth={1.5} filter="url(#card-shadow)" />
      <circle r={r - 9} fill="none" stroke="var(--mod)" strokeOpacity={0.5} strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
      <g key={pulse} className="banding-pop">
        <g style={{ transform: `scale(${flip}, 1)`, transition: 'transform 420ms cubic-bezier(.3,1.4,.5,1)' }}>
          {jaw(true)}
          {jaw(false)}
        </g>
      </g>
    </g>
  );
};

/** Name of a number with each part tinted by its place. */
export const WordsLine: React.FC<{ n: number; x: number; y: number; size?: number; anchor?: 'start' | 'middle' }> = ({ n, x, y, size = 24, anchor = 'middle' }) => {
  const on = useUi((s) => s.colorCode);
  const parts = wordParts(n);
  return (
    <text x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize={size} fontWeight={700} style={{ fontFamily: 'var(--font-hand)' }} pointerEvents="none">
      {parts.map((p, i) => (
        <tspan key={i} fill={on ? PLACE[p.place].color : INK}>
          {(i ? ' ' : '') + p.text}
        </tspan>
      ))}
    </text>
  );
};

/** Round speaker sticker that reads a number aloud. */
export const SpeakDot: React.FC<{ x: number; y: number; n: number; r?: number }> = ({ x, y, n, r = 24 }) => (
  <g transform={`translate(${x} ${y})`} style={{ cursor: 'pointer' }} onClick={() => sayNumber(n)} onPointerDown={(e) => e.stopPropagation()}>
    <title>Dengarkan</title>
    <circle r={r} fill="#fff" stroke="var(--mod)" strokeWidth={3} filter="url(#soft-shadow)" />
    <g transform={`scale(${r / 24})`} fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
      <path d="M -10 -5 h 5 l 7 -6 v 22 l -7 -6 h -5 Z" fill={INK} />
      <path d="M 6 -6 q 5 6 0 12" />
      <path d="M 10 -10 q 9 10 0 20" />
    </g>
  </g>
);

/** Little letter tab "A" / "B". */
export const LetterTab: React.FC<{ x: number; y: number; letter: string; color: string; r?: number }> = ({ x, y, letter, color, r = 22 }) => (
  <g pointerEvents="none">
    <circle cx={x} cy={y} r={r} fill={color} />
    <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={r * 1.25} fontWeight={800} fill="#fff">
      {letter}
    </text>
  </g>
);

/** Solid colour of a translucent tape (for text / outlines that match it). */
export const A_COLOR = '#b45309';
export const B_COLOR = '#be185d';
