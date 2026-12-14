import React from 'react';

/* Small SVG helpers for Modul 2 scenes (world units). */

export const INK = '#0f172a';

export type P = [number, number];

/** Catmull-Rom spline through points → cubic Bézier path (open). */
export function smooth(points: P[], tension = 1): string {
  if (points.length < 2) return '';
  let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + ((p2[0] - p0[0]) / 6) * tension;
    const c1y = p1[1] + ((p2[1] - p0[1]) / 6) * tension;
    const c2x = p2[0] - ((p3[0] - p1[0]) / 6) * tension;
    const c2y = p2[1] - ((p3[1] - p1[1]) / 6) * tension;
    d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Polyline path string. */
export function poly(points: P[]): string {
  let d = '';
  for (let i = 0; i < points.length; i++) d += `${i ? 'L' : 'M'}${points[i][0].toFixed(1)} ${points[i][1].toFixed(1)}`;
  return d;
}

/** Limb with a bold outline: ink stroke underneath, colour on top. */
export const Limb: React.FC<{ d: string; color: string; w: number; outline?: number }> = ({ d, color, w, outline = 4 }) => (
  <>
    <path d={d} fill="none" stroke={INK} strokeWidth={w + outline * 2} strokeLinecap="round" strokeLinejoin="round" />
    <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  </>
);

/** Text with a white halo for readability over drawings. */
export const HaloText: React.FC<{
  x: number;
  y: number;
  size?: number;
  weight?: number;
  color?: string;
  anchor?: 'start' | 'middle' | 'end';
  children: React.ReactNode;
}> = ({ x, y, size = 20, weight = 700, color = INK, anchor = 'start', children }) => (
  <text x={x} y={y} fontSize={size} fontWeight={weight} fill={color} textAnchor={anchor} stroke="#ffffff" strokeWidth={size * 0.28} strokeLinejoin="round" paintOrder="stroke" pointerEvents="none">
    {children}
  </text>
);

/** White rounded card with a soft shadow. */
export const Card: React.FC<{ x: number; y: number; w: number; h: number; r?: number; stroke?: string; fill?: string; shadow?: boolean }> = ({
  x,
  y,
  w,
  h,
  r = 26,
  stroke = '#e2e8f0',
  fill = '#ffffff',
  shadow = true,
}) => <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={stroke} strokeWidth={2.5} filter={shadow ? 'url(#card-shadow)' : undefined} />;

/** Vertical double-headed bracket arrow with a label. */
export const VBracket: React.FC<{ x: number; y1: number; y2: number; color: string; label?: string; side?: 'left' | 'right'; size?: number }> = ({
  x,
  y1,
  y2,
  color,
  label,
  side = 'right',
  size = 18,
}) => {
  const top = Math.min(y1, y2);
  const bot = Math.max(y1, y2);
  const h = 9;
  return (
    <g pointerEvents="none">
      <line x1={x} y1={top + 2} x2={x} y2={bot - 2} stroke={color} strokeWidth={3.5} />
      {bot - top > 22 && (
        <>
          <path d={`M${x - h * 0.7} ${top + h}L${x} ${top}L${x + h * 0.7} ${top + h}`} fill="none" stroke={color} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
          <path d={`M${x - h * 0.7} ${bot - h}L${x} ${bot}L${x + h * 0.7} ${bot - h}`} fill="none" stroke={color} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
        </>
      )}
      {label && (
        <HaloText x={side === 'right' ? x + 10 : x - 10} y={(top + bot) / 2 + size * 0.35} size={size} color={color} anchor={side === 'right' ? 'start' : 'end'}>
          {label}
        </HaloText>
      )}
    </g>
  );
};
