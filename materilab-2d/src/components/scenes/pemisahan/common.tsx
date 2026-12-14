import React, { useMemo } from 'react';
import { ArtMask, artMap, getManifest, type ArtMap } from '../../canvas/art';

/* Shared helpers for the Modul 4 scenes (world units, 1600 × 1000 artboard). */

export const W = 1600;
export const H = 1000;

/** deterministic pseudo-random in [0, 1) */
export function rnd(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Art set placed with its canvas top-left at (x0, y0) spanning `w` world units (null if not generated). */
export function useArt(set: string, x0: number, y0: number, w: number): ArtMap | null {
  return useMemo(() => {
    const m = getManifest(set);
    return m ? artMap(m, x0, y0, w) : null;
  }, [set, x0, y0, w]);
}

/** Fit a set into a box (contain), returning the map. */
export function useArtFit(set: string, x: number, y: number, w: number, h: number): ArtMap | null {
  return useMemo(() => {
    const m = getManifest(set);
    if (!m) return null;
    const s = Math.min(w / m.width, h / m.height);
    const ww = m.width * s;
    const hh = m.height * s;
    return artMap(m, x + (w - ww) / 2, y + (h - hh) / 2, ww);
  }, [set, x, y, w, h]);
}

export const MissingArt: React.FC<{ x: number; y: number; w: number; h: number; set: string }> = ({ x, y, w, h, set }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={24} fill="#f1f5f9" stroke="#cbd5e1" strokeDasharray="10 8" strokeWidth={2} />
    <text x={x + w / 2} y={y + h / 2} fontSize={22} fontWeight={700} fill="#64748b" textAnchor="middle">
      Ilustrasi {set} belum dibuat
    </text>
  </g>
);

/** Rectangle of liquid from `level` (0…1 of the layer bbox height, from the bottom) masked by an art layer. */
export const MaskedLiquid: React.FC<{
  a: ArtMap;
  layer: string;
  maskId: string;
  /** fraction of the bbox height that is filled (from the bottom) */
  level: number;
  color: string;
  /** limit the fillable band (fractions of the bbox height from the top) */
  band?: [number, number];
  surface?: boolean;
  children?: React.ReactNode;
}> = ({ a, layer, maskId, level, color, band = [0, 1], surface = true, children }) => {
  const b = a.box(a.layer(layer));
  const top = b.y + b.height * band[0];
  const bot = b.y + b.height * band[1];
  const y = bot - (bot - top) * clamp01(level);
  return (
    <g>
      <defs>
        <ArtMask a={a} id={layer} maskId={maskId} />
      </defs>
      <g mask={`url(#${maskId})`}>
        {level > 0.001 && <rect x={b.x} y={y} width={b.width} height={bot - y} fill={color} />}
        {level > 0.001 && surface && <rect x={b.x} y={y - 1.5} width={b.width} height={4} fill="#ffffff" opacity={0.55} />}
        {children}
      </g>
    </g>
  );
};

/** Word-wrap into tspans (approximate width by characters). */
export function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

export const WrapText: React.FC<{
  x: number;
  y: number;
  text: string;
  size?: number;
  width: number;
  color?: string;
  weight?: number;
  lineHeight?: number;
  anchor?: 'start' | 'middle';
  maxLines?: number;
}> = ({ x, y, text, size = 19, width, color = '#334155', weight = 500, lineHeight = 1.32, anchor = 'start', maxLines = 8 }) => {
  const lines = wrapLines(text, Math.floor(width / (size * 0.52))).slice(0, maxLines);
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} fill={color} textAnchor={anchor} pointerEvents="none">
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 0 : size * lineHeight}>
          {l}
        </tspan>
      ))}
    </text>
  );
};

/** Rounded white card (world units). */
export const Card: React.FC<{ x: number; y: number; w: number; h: number; r?: number; stroke?: string; fill?: string; children?: React.ReactNode }> = ({
  x,
  y,
  w,
  h,
  r = 22,
  stroke = '#e2e8f0',
  fill = '#ffffff',
  children,
}) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={stroke} strokeWidth={2} filter="url(#card-shadow)" />
    {children}
  </g>
);

export const VERDICT_STYLE: Record<string, { color: string; bg: string; icon: string }> = {
  Efektif: { color: '#15803d', bg: '#dcfce7', icon: '✓' },
  'Tidak efektif': { color: '#b91c1c', bg: '#fee2e2', icon: '✕' },
  Sebagian: { color: '#b45309', bg: '#fef3c7', icon: '◐' },
};

/** Horizontal meter bar with label + value (world units). */
export const Meter: React.FC<{ x: number; y: number; w: number; label: string; value: number; text: string; color: string; size?: number }> = ({
  x,
  y,
  w,
  label,
  value,
  text,
  color,
  size = 19,
}) => (
  <g pointerEvents="none">
    <text x={x} y={y} fontSize={size} fontWeight={700} fill="#334155">
      {label}
    </text>
    <text x={x + w} y={y} fontSize={size} fontWeight={800} fill={color} textAnchor="end">
      {text}
    </text>
    <rect x={x} y={y + 10} width={w} height={16} rx={8} fill="#e2e8f0" />
    <rect x={x} y={y + 10} width={Math.max(0, w * clamp01(value))} height={16} rx={8} fill={color} />
  </g>
);

/** Irregular grain polygon (sand / iron / clay) centred at (x, y). */
export function grainPath(x: number, y: number, r: number, seed: number, n = 7) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(seed + i) * 0.5;
    const rr = r * (0.72 + rnd(seed * 3 + i) * 0.5);
    d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`;
  }
  return d + 'Z';
}

/** Small pill tag that wraps text width (world units). */
export const Tag: React.FC<{ x: number; y: number; text: string; color: string; size?: number; anchor?: 'start' | 'middle' | 'end'; filled?: boolean }> = ({
  x,
  y,
  text,
  color,
  size = 18,
  anchor = 'middle',
  filled = true,
}) => {
  const w = text.length * size * 0.56 + size * 1.2;
  const h = size * 1.7;
  const left = anchor === 'middle' ? x - w / 2 : anchor === 'start' ? x : x - w;
  return (
    <g pointerEvents="none">
      <rect x={left} y={y - h / 2} width={w} height={h} rx={h / 2} fill={filled ? color : '#fff'} stroke={color} strokeWidth={filled ? 0 : 2} filter="url(#soft-shadow)" />
      <text x={left + w / 2} y={y + size * 0.36} fontSize={size} fontWeight={800} fill={filled ? '#fff' : color} textAnchor="middle">
        {text}
      </text>
    </g>
  );
};
