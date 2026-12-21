import React, { useEffect, useRef, useState } from 'react';
import { PLACE, formatNumber, wordParts, type Op, type PlaceId } from '../../../math/bilangan';
import { tweenWindow } from '../../../math/banding';
import { sayNumber, sayText } from '../../../math/speech';
import { useFrame, useStage } from '../../canvas/Stage';
import { INK } from '../../kit/cards';
import { useUi } from '../../../store/uiStore';

/* ============================================================================
 * Modul 4 scene helpers: world-unit drag with tap detection, a 0–100 axis that
 * shows its ones when there is room (fading in while it zooms), a smooth
 * magnifying-glass window tween, the "mulut buaya" comparison badge, number
 * words coloured by place, a speaker sticker and the A / B letter tabs.
 * ========================================================================== */

export const WORLD = { w: 1400, h: 1000 };

/** Place tint (neutral paper grey when the colour code is off). */
export function usePlaceTint(): (p: PlaceId) => string {
  const on = useUi((s) => s.colorCode);
  return (p) => (on ? PLACE[p].tint : '#efede8');
}

type Pt = { x: number; y: number };

/**
 * Pointer drag in world units: onStart / onMove get the pointer position, onEnd
 * says whether the pointer really moved (else it was a tap).
 */
export function useDrag(cb: { onStart?: (p: Pt) => void; onMove?: (p: Pt, start: Pt) => void; onEnd?: (p: Pt, moved: boolean) => void }) {
  const map = useStage();
  const st = useRef<{ id: number; start: Pt; last: Pt; moved: boolean } | null>(null);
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
        if (!s.moved && Math.hypot(p.x - s.start.x, p.y - s.start.y) > 8) s.moved = true;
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

export type Win = { from: number; to: number };
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** The shown window, tweened towards `target` like a magnifying glass. */
export function useTweenWindow(target: Win): { win: Win; animating: boolean } {
  const [win, setWin] = useState<Win>(target);
  const cur = useRef<Win>(target);
  const anim = useRef<{ w0: Win; w1: Win; t: number } | null>(null);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    const c = cur.current;
    if (Math.abs(c.from - target.from) < 1e-6 && Math.abs(c.to - target.to) < 1e-6) return;
    anim.current = { w0: { ...c }, w1: target, t: 0 };
    setRunning(true);
  }, [target.from, target.to]);
  useFrame((dt) => {
    const a = anim.current;
    if (!a) return;
    a.t = Math.min(1, a.t + dt / 0.7);
    const w = a.t >= 1 ? a.w1 : tweenWindow(a.w0, a.w1, ease(a.t));
    cur.current = w;
    setWin(w);
    if (a.t >= 1) {
      anim.current = null;
      setRunning(false);
    }
  }, running);
  return { win, animating: running };
}

/** x of value v on an axis. */
export const axisX = (v: number, from: number, to: number, x0: number, x1: number) => x0 + ((v - from) / (to - from)) * (x1 - x0);

/**
 * Axis of a 0–100 number line between x0 and x1 for the window [from, to]
 * (floats allowed while zooming). Tens are always labelled; the ones get
 * their labels when there is room for them.
 */
export const Axis: React.FC<{ x0: number; x1: number; y: number; from: number; to: number; size?: number }> = ({ x0, x1, y, from, to, size = 1 }) => {
  const ppu = (x1 - x0) / (to - from);
  const X = (v: number) => x0 + (v - from) * ppu;
  const oneLabels = smooth(ppu, 34, 60);
  const items: React.ReactNode[] = [];
  for (let v = Math.max(0, Math.ceil(from - 1e-6)); v <= Math.min(100, to + 1e-6); v++) {
    const x = X(v);
    if (x < x0 - 1 || x > x1 + 1) continue;
    const h10 = v % 10 === 0;
    const h5 = v % 5 === 0;
    const th = (h10 ? 22 : h5 ? 15 : 9 + 5 * oneLabels) * size;
    const sw = (h10 ? 3.4 : h5 ? 2.4 : 1.6 + 0.6 * oneLabels) * size;
    items.push(<line key={`t${v}`} x1={x} y1={y - th} x2={x} y2={y + th} stroke={h10 ? INK : '#5b5854'} strokeWidth={sw} />);
    const lop = h10 ? 1 : oneLabels;
    if (lop > 0.02) {
      const fs = (h10 ? 30 : 28) * size;
      items.push(
        <text key={`l${v}`} x={x} y={y + 30 * size + fs * 0.45} textAnchor="middle" dominantBaseline="middle" fontSize={fs} fontWeight={h10 ? 800 : 600} fill={h10 ? INK : '#4a4844'} opacity={lop} style={{ fontVariantNumeric: 'tabular-nums' }}>
          {formatNumber(v)}
        </text>,
      );
    }
  }
  return (
    <g pointerEvents="none">
      <line x1={x0 - 20} y1={y} x2={x1 + 20} y2={y} stroke={INK} strokeWidth={4 * size} strokeLinecap="round" />
      {from > 0.5 && <path d={`M ${x0 - 34} ${y} l 14 -9 v 18 Z`} fill={INK} />}
      <path d={`M ${x1 + 34} ${y} l -14 -9 v 18 Z`} fill={INK} />
      {items}
    </g>
  );
};

/**
 * The comparison badge: a round paper sticker with a friendly crocodile mouth
 * that always opens towards the larger number (< opens right, > opens left);
 * for = the jaws close into two parallel bars; null shows a question mark.
 */
export const MouthBadge: React.FC<{ cx: number; cy: number; op: Op | null; r?: number; pulse?: number }> = ({ cx, cy, op, r = 92, pulse = 0 }) => {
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
    <g transform={`translate(${cx} ${cy})`} pointerEvents="none">
      <circle r={r} fill="#fffdf6" stroke="#141413" strokeOpacity={0.08} strokeWidth={1.5} filter="url(#card-shadow)" />
      <circle r={r - 9} fill="none" stroke="var(--mod)" strokeOpacity={0.5} strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
      {op === null ? (
        <g key="q" className="banding-pop">
          <text y={4} textAnchor="middle" dominantBaseline="central" fontSize={r * 1.05} fontWeight={700} fill="#a8a29e" style={{ fontFamily: 'var(--font-hand)' }}>
            ?
          </text>
        </g>
      ) : (
        <g key={pulse} className="banding-pop">
          <g style={{ transform: `scale(${flip}, 1)`, transition: 'transform 420ms cubic-bezier(.3,1.4,.5,1)' }}>
            {jaw(true)}
            {jaw(false)}
          </g>
        </g>
      )}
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

/** Round speaker sticker that reads a number (or a text) aloud. Generous invisible hit area. */
export const SpeakDot: React.FC<{ x: number; y: number; n?: number; text?: string; r?: number }> = ({ x, y, n, text, r = 26 }) => (
  <g
    transform={`translate(${x} ${y})`}
    style={{ cursor: 'pointer' }}
    onClick={() => (text ? sayText(text) : n !== undefined && sayNumber(n))}
    onPointerDown={(e) => e.stopPropagation()}
  >
    <title>Dengarkan</title>
    <circle r={Math.max(50, r * 1.9)} fill="transparent" />
    <circle r={r} fill="#fff" stroke="var(--mod)" strokeWidth={3} filter="url(#soft-shadow)" />
    <g transform={`scale(${r / 24})`} fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
      <path d="M -10 -5 h 5 l 7 -6 v 22 l -7 -6 h -5 Z" fill={INK} />
      <path d="M 6 -6 q 5 6 0 12" />
      <path d="M 10 -10 q 9 10 0 20" />
    </g>
  </g>
);

/** Little letter tab "A" / "B". */
export const LetterTab: React.FC<{ x: number; y: number; letter: string; color: string; r?: number }> = ({ x, y, letter, color, r = 24 }) => (
  <g pointerEvents="none">
    <circle cx={x} cy={y} r={r} fill={color} />
    <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={r * 1.25} fontWeight={800} fill="#fff">
      {letter}
    </text>
  </g>
);

/** Solid colours matching the A (yellow) and B (red) washi tapes. */
export const A_COLOR = '#b45309';
export const B_COLOR = '#be185d';
