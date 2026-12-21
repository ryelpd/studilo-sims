import React, { useState } from 'react';
import { useFrame, useStage } from '../../canvas/Stage';
import { PaperSlip, TAPES } from '../../kit/paper';
import { sayText } from '../../../math/speech';

/* ============================================================================
 * Modul 1 shared scene pieces: a re-render ticker while animations run, big
 * HTML buttons pinned to a world point (always ≥ 64 px on screen), the big
 * colour-coded maths sentence slip, easing helpers.
 * ========================================================================== */

/** Re-render every frame while `active` (animations read performance.now()). */
export function useTicker(active: boolean) {
  const [, force] = useState(0);
  useFrame(() => force((x) => (x + 1) % 1e6), active);
  return performance.now();
}

export const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Point on a lifted arc from (x0, y0) to (x1, y1). */
export function arc(x0: number, y0: number, x1: number, y1: number, t: number, lift = 140): [number, number] {
  const e = ease(t);
  return [lerp(x0, x1, e), lerp(y0, y1, e) - Math.sin(Math.PI * clamp01(t)) * lift];
}

/** A round paper button pinned to a world point of the stage (HTML overlay). */
export const PinButton: React.FC<{
  x: number;
  y: number;
  size?: number;
  title: string;
  color: string;
  filled?: boolean;
  disabled?: boolean;
  bounceKey?: number;
  /** extra horizontal offset in screen px (keeps the button beside a world-scaled tag) */
  dx?: number;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ x, y, size = 76, title, color, filled, disabled, bounceKey, dx = 0, onClick, children }) => {
  const map = useStage();
  const [sx, sy] = map.toScreen(x, y);
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-[3px] shadow-[0_6px_14px_rgba(60,40,10,0.28)] transition active:scale-90 ${disabled ? 'opacity-45' : 'hover:brightness-105'}`}
      style={{ left: sx + dx - size / 2, top: sy - size / 2, width: size, height: size, borderColor: color, background: filled ? color : '#fff', color: filled ? '#fff' : color }}
    >
      <span key={bounceKey ?? 0} className={bounceKey ? 'notice-bounce flex' : 'flex'}>
        {children}
      </span>
    </button>
  );
};

export interface Token {
  t: string;
  color: string;
  /** a dashed empty box instead of the text (the result still to come) */
  blank?: boolean;
}

/**
 * The big maths sentence on a white slip ("4 + 3 = 7"), each number in its
 * group colour, the result dark. Tapping the slip reads it aloud.
 */
export const SentenceSlip: React.FC<{ cx: number; y: number; w: number; h: number; tokens: Token[]; spoken: string; size?: number; tilt?: number; seed?: number; tape?: string; caption?: string }> = ({ cx, y, w, h, tokens, spoken, size = 100, tilt = 0, seed = 3, tape = TAPES.hijau, caption }) => {
  const x = cx - w / 2;
  const gap = size * 0.2;
  const widthOf = (tk: Token) => (tk.blank ? size * 0.78 : tk.t.length * size * 0.6);
  const total = tokens.reduce((s, tk) => s + widthOf(tk), 0) + gap * (tokens.length - 1);
  let at = cx - total / 2;
  const base = y + h / 2 + (caption ? -12 : 0);
  return (
    <g style={{ cursor: 'pointer' }} onPointerDown={(e) => e.stopPropagation()} onClick={() => sayText(spoken)}>
      <PaperSlip x={x} y={y} w={w} h={h} tape={tape} tilt={tilt} seed={seed}>
        {tokens.map((tk, i) => {
          const tw = widthOf(tk);
          const mid = at + tw / 2;
          at += tw + gap;
          if (tk.blank)
            return (
              <g key={i}>
                <rect x={mid - tw / 2} y={base - size * 0.42} width={tw} height={size * 0.84} rx={14} fill="#f8fafc" stroke="#94a3b8" strokeWidth={4} strokeDasharray="12 10" />
                <text x={mid} y={base + size * 0.04} textAnchor="middle" dominantBaseline="middle" fontSize={size * 0.62} fontWeight={800} fill="#94a3b8">
                  ?
                </text>
              </g>
            );
          return (
            <text key={i} x={mid} y={base + size * 0.04} textAnchor="middle" dominantBaseline="middle" fontSize={size} fontWeight={800} fill={tk.color} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {tk.t}
            </text>
          );
        })}
        {caption && (
          <text x={cx} y={y + h - 24} textAnchor="middle" dominantBaseline="middle" fontSize={28} fill="#57534e" style={{ fontFamily: 'var(--font-hand)' }}>
            {caption}
          </text>
        )}
      </PaperSlip>
    </g>
  );
};

/** Paper count tag (big numeral in the group colour). */
export const CountTag: React.FC<{ cx: number; cy: number; n: number; color: string; label?: string; dim?: boolean; onTap?: () => void }> = ({ cx, cy, n, color, label, dim, onTap }) => (
  <g style={{ cursor: onTap ? 'pointer' : undefined }} onClick={onTap} onPointerDown={(e) => e.stopPropagation()}>
    <rect x={cx - 66} y={cy - 64} width={132} height={128} rx={18} fill="#fff" stroke={color} strokeWidth={6} filter="url(#card-shadow)" />
    <text x={cx} y={cy + (label ? -8 : 4)} textAnchor="middle" dominantBaseline="middle" fontSize={label ? 84 : 96} fontWeight={800} fill={color} opacity={dim ? 0.4 : 1}>
      {n}
    </text>
    {label && (
      <text x={cx} y={cy + 46} textAnchor="middle" dominantBaseline="middle" fontSize={24} fontWeight={700} fill="#57534e">
        {label}
      </text>
    )}
  </g>
);
