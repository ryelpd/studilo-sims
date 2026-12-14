import React from 'react';

/* Simple word wrap for SVG text (approximate glyph width ≈ 0.53 em). */

export function wrapText(text: string, maxWidth: number, fontSize: number, maxLines = 99): string[] {
  const perLine = Math.max(4, Math.floor(maxWidth / (fontSize * 0.53)));
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > perLine && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = cut[maxLines - 1].replace(/\s*\S*$/, '') + '…';
    return cut;
  }
  return lines;
}

export const WrapText: React.FC<{
  x: number;
  y: number;
  text: string;
  width: number;
  size: number;
  lineHeight?: number;
  maxLines?: number;
  fill?: string;
  weight?: number;
  anchor?: 'start' | 'middle' | 'end';
  italic?: boolean;
}> = ({ x, y, text, width, size, lineHeight = 1.3, maxLines, fill = '#334155', weight = 500, anchor = 'start', italic }) => {
  const lines = wrapText(text, width, size, maxLines);
  return (
    <text x={x} y={y} fontSize={size} fill={fill} fontWeight={weight} textAnchor={anchor} fontStyle={italic ? 'italic' : undefined} dominantBaseline="hanging">
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 0 : size * lineHeight}>
          {l}
        </tspan>
      ))}
    </text>
  );
};

export const wrappedHeight = (text: string, width: number, size: number, lineHeight = 1.3, maxLines?: number) => wrapText(text, width, size, maxLines).length * size * lineHeight;
