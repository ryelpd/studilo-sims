import React from 'react';
import { textWidth } from '../../canvas/parts';

/* Small SVG helpers shared by the Modul 4 scenes (world units). */

export const INK = '#0f172a';
export const MUTED = '#475569';
export const HEALTHY_COLOR = '#15803d';
export const FONT = 18;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** deterministic pseudo-random in [0, 1) */
export function hash(i: number, salt = 0): number {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

/** Mix two #rrggbb colours. */
export function mixColor(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const k = clamp01(t);
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}

/** Piecewise colour ramp over stops at evenly spaced t. */
export function rampColor(stops: string[], t: number): string {
  const k = clamp01(t) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(k));
  return mixColor(stops[i], stops[i + 1], k - i);
}

/** Pill label with an explicit anchor (Pill from parts.tsx is anchored by default). */
export const Label: React.FC<{
  x: number;
  y: number;
  text: string;
  color?: string;
  filled?: boolean;
  size?: number;
  anchor?: 'start' | 'middle' | 'end';
}> = ({ x, y, text, color = INK, filled = false, size = FONT, anchor = 'middle' }) => {
  const w = textWidth(text, size) + size * 1.3;
  const h = size * 1.75;
  const left = anchor === 'middle' ? x - w / 2 : anchor === 'start' ? x : x - w;
  return (
    <g pointerEvents="none">
      <rect x={left} y={y - h / 2} width={w} height={h} rx={h / 2} fill={filled ? color : '#ffffff'} stroke={color} strokeWidth={filled ? 0 : 2} filter="url(#soft-shadow)" />
      <text x={left + w / 2} y={y + size * 0.36} fontSize={size} fontWeight={700} fill={filled ? '#ffffff' : color} textAnchor="middle">
        {text}
      </text>
    </g>
  );
};

/** Leader line from a feature point to a centred pill. */
export const Tag: React.FC<{ from: [number, number]; to: [number, number]; text: string; color: string; size?: number }> = ({ from, to, text, color, size = FONT }) => (
  <g pointerEvents="none">
    <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="#ffffff" strokeWidth={5} strokeLinecap="round" opacity={0.9} />
    <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <circle cx={from[0]} cy={from[1]} r={6.5} fill={color} stroke="#ffffff" strokeWidth={2.5} />
    <Label x={to[0]} y={to[1]} text={text} color={color} size={size} />
  </g>
);

/** Pulsing dashed highlight ring. */
export const PulseRing: React.FC<{ x: number; y: number; r: number; color: string; t: number; phase?: number }> = ({ x, y, r, color, t, phase = 0 }) => {
  const k = 0.5 + 0.5 * Math.sin((t + phase) * Math.PI * 1.6);
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y} r={r * (1 + 0.08 * k)} fill={color} fillOpacity={0.06 + 0.06 * k} stroke={color} strokeWidth={3} strokeDasharray="10 7" opacity={0.55 + 0.4 * k} />
    </g>
  );
};

/** White rounded card with a small uppercase title and an optional readout pill. */
export const Card: React.FC<{
  box: Box;
  title?: string;
  readout?: string;
  readoutColor?: string;
  children?: React.ReactNode;
}> = ({ box, title, readout, readoutColor = INK, children }) => (
  <g>
    <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={20} fill="#ffffff" filter="url(#card-shadow)" />
    <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={20} fill="none" stroke="#e2e8f0" strokeWidth={2} />
    {title && (
      <text x={box.x + 22} y={box.y + 36} fontSize={FONT} fontWeight={800} fill={MUTED} letterSpacing={0.6} pointerEvents="none">
        {title.toUpperCase()}
      </text>
    )}
    {readout && <Label x={box.x + box.w - 18} y={box.y + 30} text={readout} color={readoutColor} filled anchor="end" />}
    {children}
  </g>
);

/** Small horizontal meter bar with a label and value. */
export const MeterBar: React.FC<{
  x: number;
  y: number;
  w: number;
  label: string;
  value: number;
  max?: number;
  color: string;
  valueText: string;
  ghost?: number;
}> = ({ x, y, w, label, value, max = 100, color, valueText, ghost }) => {
  const k = clamp01(value / max);
  return (
    <g pointerEvents="none">
      <text x={x} y={y} fontSize={FONT} fontWeight={700} fill={INK}>
        {label}
      </text>
      <text x={x + w} y={y} fontSize={FONT} fontWeight={800} fill={color} textAnchor="end">
        {valueText}
      </text>
      <rect x={x} y={y + 10} width={w} height={16} rx={8} fill="#e2e8f0" />
      <rect x={x} y={y + 10} width={Math.max(16, w * k)} height={16} rx={8} fill={color} />
      {ghost !== undefined && <line x1={x + w * clamp01(ghost / max)} x2={x + w * clamp01(ghost / max)} y1={y + 5} y2={y + 31} stroke={INK} strokeWidth={3} strokeDasharray="4 3" />}
    </g>
  );
};
