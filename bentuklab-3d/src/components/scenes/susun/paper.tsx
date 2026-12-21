import React from 'react';
import type { Pt } from '../../../math/shapes';
import { INK } from '../../kit/flat';

/* Paper cut-out of any polygon: soft table shadow, thick white sticker edge,
 * colour, thin ink line and a sheen (same look as the kit's FlatCutout). */

export const polyPath = (pts: Pt[]) => (pts.length ? `M ${pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(' L ')} Z` : '');

export const PaperPoly: React.FC<{
  pts: Pt[];
  color: string;
  lift?: number;
  edge?: number;
  opacity?: number;
  selected?: boolean;
}> = ({ pts, color, lift = 1, edge = 9, opacity, selected }) => {
  const d = polyPath(pts);
  return (
    <g opacity={opacity}>
      <path d={d} fill="#3b2a14" opacity={0.1 + 0.1 * lift} transform={`translate(${3 + 5 * lift} ${5 + 8 * lift})`} style={{ filter: `blur(${3 + 4 * lift}px)` }} pointerEvents="none" />
      <path d={d} fill="#fff" stroke="#fff" strokeWidth={edge} strokeLinejoin="round" />
      <path d={d} fill={color} stroke={INK} strokeOpacity={0.55} strokeWidth={2} strokeLinejoin="round" />
      <path d={d} fill="url(#paper-sheen)" opacity={0.35} pointerEvents="none" />
      {selected && <path d={d} fill="none" stroke="#16a34a" strokeWidth={5} strokeDasharray="12 8" strokeLinejoin="round" pointerEvents="none" transform="" />}
    </g>
  );
};
