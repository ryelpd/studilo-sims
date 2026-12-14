import React from 'react';
import { formulaTokens, wrapText } from '../../../math/senyawa';

/* SVG text helpers for Modul 2 (world units). */

/** Chemical formula with real subscripts / superscripts, e.g. "C12H22O11", "Na+". */
export const FormulaText: React.FC<{
  f: string;
  x: number;
  y: number;
  size: number;
  fill?: string;
  anchor?: 'start' | 'middle' | 'end';
  weight?: number;
}> = ({ f, x, y, size, fill = '#0f172a', anchor = 'start', weight = 800 }) => {
  const toks = formulaTokens(f);
  let shift = 0;
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} fill={fill} textAnchor={anchor} pointerEvents="none">
      {toks.map((t, i) => {
        const want = t.sub ? size * 0.3 : t.sup ? -size * 0.38 : 0;
        const dy = want - shift;
        shift = want;
        return (
          <tspan key={i} dy={dy || undefined} fontSize={t.sub || t.sup ? size * 0.66 : undefined}>
            {t.t}
          </tspan>
        );
      })}
    </text>
  );
};

/** Wrapped multi-line text block; returns the lines it drew through `onLines` if needed. */
export const WrapText: React.FC<{
  text: string;
  x: number;
  y: number;
  width: number;
  size: number;
  lineH?: number;
  fill?: string;
  weight?: number;
  anchor?: 'start' | 'middle' | 'end';
  maxLines?: number;
}> = ({ text, x, y, width, size, lineH = size * 1.32, fill = '#334155', weight = 500, anchor = 'start', maxLines }) => {
  let lines = wrapText(text, width, size);
  if (maxLines && lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:]?$/, '')}…`;
  }
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} fill={fill} textAnchor={anchor} pointerEvents="none">
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 0 : lineH}>
          {l}
        </tspan>
      ))}
    </text>
  );
};

export const linesOf = (text: string, width: number, size: number) => wrapText(text, width, size).length;

/** Card background in world units. */
export const Card: React.FC<{ x: number; y: number; w: number; h: number; r?: number; fill?: string; stroke?: string }> = ({ x, y, w, h, r = 24, fill = '#ffffff', stroke = '#e2e8f0' }) => (
  <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={stroke} strokeWidth={2} filter="url(#card-shadow)" />
);

/** Small uppercase section heading. */
export const Heading: React.FC<{ x: number; y: number; text: string; color?: string; dot?: string; size?: number }> = ({ x, y, text, color = '#64748b', dot, size = 20 }) => (
  <g pointerEvents="none">
    {dot && <circle cx={x + 7} cy={y - size * 0.34} r={7} fill={dot} />}
    <text x={x + (dot ? 22 : 0)} y={y} fontSize={size} fontWeight={800} fill={color} letterSpacing={1.2}>
      {text}
    </text>
  </g>
);
