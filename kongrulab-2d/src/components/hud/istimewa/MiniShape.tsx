import React, { useMemo } from 'react';
import { QuadKind } from '../../../math/geom';
import { canonicalPoints } from '../../../math/istimewa';

/** Generic irregular quadrilateral for the "segi empat" root. */
const GENERIC = [
  { x: 0, y: 0 },
  { x: 6, y: 0.8 },
  { x: 5, y: 4 },
  { x: 1.2, y: 3 },
];

/** SVG `points` of a family icon fitted in a w × h box (origin top-left). */
export function miniPoints(kind: QuadKind, w: number, h: number, x = 0, y = 0): string {
  const pts = kind === 'segi-empat' ? GENERIC : canonicalPoints(kind);
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min((w - 4) / (x1 - x0 || 1), (h - 4) / (y1 - y0 || 1));
  const ox = (w - (x1 - x0) * k) / 2, oy = (h - (y1 - y0) * k) / 2;
  return pts.map((p) => `${(x + ox + (p.x - x0) * k).toFixed(1)},${(y + h - oy - (p.y - y0) * k).toFixed(1)}`).join(' ');
}

/** Tiny icon of a family's canonical member (screen y down). */
export const MiniShape: React.FC<{ kind: QuadKind; w?: number; h?: number; color?: string; fill?: string }> = ({
  kind,
  w = 34,
  h = 24,
  color = 'currentColor',
  fill = 'none',
}) => {
  const d = useMemo(() => miniPoints(kind, w, h), [kind, w, h]);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0" aria-hidden>
      <polygon points={d} fill={fill} stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </svg>
  );
};
