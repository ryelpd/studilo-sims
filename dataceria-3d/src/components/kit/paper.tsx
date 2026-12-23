import React from 'react';

/* ============================================================================
 * Paper pieces lying on the lab table (world units, SVG): white slips of
 * paper held down with washi tape, grid / lined paper, and a handwritten
 * title over a highlighter stroke. The soft lift comes from the stage's
 * `card-shadow` filter (white sheet + contact shadow + fibre).
 * ========================================================================== */

/** Deterministic 0..1 noise so tape ends always tear the same way. */
export function rnd(seed: number): number {
  const v = Math.sin(seed * 12.9898) * 43758.5453;
  return v - Math.floor(v);
}

export const TAPES = {
  kuning: 'rgba(241, 214, 120, 0.78)',
  oranye: 'rgba(251, 146, 60, 0.72)',
  biru: 'rgba(96, 165, 250, 0.68)',
  hijau: 'rgba(74, 222, 128, 0.66)',
  ungu: 'rgba(167, 139, 250, 0.68)',
  merah: 'rgba(248, 113, 113, 0.66)',
} as const;

/**
 * A strip of washi tape centred at (cx, cy), `w` long, rotated by `rot` degrees:
 * translucent colour with paper stripes and torn zig-zag ends.
 */
export const Washi: React.FC<{ cx: number; cy: number; w?: number; h?: number; rot?: number; color?: string; seed?: number }> = ({ cx, cy, w = 96, h = 24, rot = -3, color = TAPES.kuning, seed = 1 }) => {
  const x0 = -w / 2;
  const y0 = -h / 2;
  const teeth = 5;
  let d = `M ${x0} ${y0}`;
  d += ` H ${-x0}`;
  for (let i = 1; i <= teeth; i++) d += ` L ${-x0 - (i % 2 ? 3 + rnd(seed + i) * 3 : 0)} ${y0 + (h * i) / teeth}`;
  d += ` H ${x0}`;
  for (let i = teeth - 1; i >= 0; i--) d += ` L ${x0 + (i % 2 ? 3 + rnd(seed * 3 + i) * 3 : 0)} ${y0 + (h * i) / teeth}`;
  d += ' Z';
  const id = `washi-${Math.round(cx)}-${Math.round(cy)}-${seed}`;
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rot})`} pointerEvents="none">
      <defs>
        <pattern id={id} width={12} height={h} patternUnits="userSpaceOnUse" x={x0}>
          <rect width={6} height={h} fill="#ffffff" opacity={0.22} />
        </pattern>
      </defs>
      <path d={d} fill={color} style={{ filter: 'drop-shadow(0 1px 1px rgba(74,52,20,0.22))' }} />
      <path d={d} fill={`url(#${id})`} />
    </g>
  );
};

export type PaperKind = 'plain' | 'grid' | 'lined' | 'dots';

/**
 * A slip of paper (x, y, w, h) with washi tape at the top (or at two
 * corners). `tilt` rotates it a little so the table looks lived-in.
 */
export const PaperSlip: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: PaperKind;
  tape?: string | null;
  tapeAt?: 'top' | 'corners' | 'sides';
  tilt?: number;
  fill?: string;
  seed?: number;
  children?: React.ReactNode;
}> = ({ x, y, w, h, kind = 'plain', tape = TAPES.kuning, tapeAt = 'top', tilt = 0, fill = '#ffffff', seed = 1, children }) => {
  const id = `paper-${kind}-${Math.round(x)}-${Math.round(y)}`;
  const cx = x + w / 2;
  const cy = y + h / 2;
  return (
    <g transform={tilt ? `rotate(${tilt} ${cx} ${cy})` : undefined}>
      {kind !== 'plain' && (
        <defs>
          {kind === 'grid' && (
            <pattern id={id} width={24} height={24} patternUnits="userSpaceOnUse" x={x} y={y}>
              <rect width={24} height={24} fill={fill} />
              <path d="M 24 0 V 24 M 0 24 H 24" stroke="#466ea0" strokeOpacity={0.14} strokeWidth={1} />
            </pattern>
          )}
          {kind === 'lined' && (
            <pattern id={id} width={w} height={30} patternUnits="userSpaceOnUse" x={x} y={y + 8}>
              <rect width={w} height={30} fill={fill} />
              <path d={`M 0 29.5 H ${w}`} stroke="#466ea0" strokeOpacity={0.2} strokeWidth={1.2} />
            </pattern>
          )}
          {kind === 'dots' && (
            <pattern id={id} width={22} height={22} patternUnits="userSpaceOnUse" x={x} y={y}>
              <rect width={22} height={22} fill={fill} />
              <circle cx={11} cy={11} r={1.2} fill="#466ea0" fillOpacity={0.25} />
            </pattern>
          )}
        </defs>
      )}
      <rect x={x} y={y} width={w} height={h} rx={3} fill={kind === 'plain' ? fill : `url(#${id})`} stroke="#141413" strokeOpacity={0.07} strokeWidth={1.2} filter="url(#card-shadow)" />
      {kind === 'lined' && <path d={`M ${x + 46} ${y + 4} V ${y + h - 4}`} stroke="#e46a6a" strokeOpacity={0.35} strokeWidth={1.4} />}
      {children}
      {tape && tapeAt === 'top' && <Washi cx={cx + (rnd(seed) - 0.5) * w * 0.2} cy={y + 2} w={Math.min(130, w * 0.42)} rot={-3 + rnd(seed + 2) * 6} color={tape} seed={seed} />}
      {tape && tapeAt === 'corners' && (
        <>
          <Washi cx={x + 18} cy={y + 10} w={78} rot={-38} color={tape} seed={seed} />
          <Washi cx={x + w - 18} cy={y + 10} w={78} rot={38} color={tape} seed={seed + 5} />
        </>
      )}
      {tape && tapeAt === 'sides' && (
        <>
          <Washi cx={x + 4} cy={cy} w={64} h={22} rot={-84} color={tape} seed={seed} />
          <Washi cx={x + w - 4} cy={cy} w={64} h={22} rot={86} color={tape} seed={seed + 3} />
        </>
      )}
    </g>
  );
};

/** Handwritten title over a highlighter stroke (Kalam). */
export const HandTitle: React.FC<{ x: number; y: number; text: string; color?: string; size?: number; anchor?: 'start' | 'middle' }> = ({ x, y, text, color = '#f1d678', size = 30, anchor = 'start' }) => {
  const tw = text.length * size * 0.5 + 12;
  const x0 = anchor === 'middle' ? x - tw / 2 : x - 6;
  return (
    <g pointerEvents="none">
      <path d={`M ${x0} ${y + size * 0.3} q ${tw / 2} -5 ${tw} 1`} fill="none" stroke={color} strokeOpacity={0.45} strokeWidth={size * 0.48} strokeLinecap="round" />
      <text x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize={size} fontWeight={700} fill="#222120" style={{ fontFamily: 'var(--font-hand)' }}>
        {text}
      </text>
    </g>
  );
};

/** Small handwritten note text (pencil). */
export const Pencil: React.FC<{ x: number; y: number; children: React.ReactNode; size?: number; color?: string; anchor?: 'start' | 'middle' | 'end'; weight?: number }> = ({ x, y, children, size = 20, color = '#45433f', anchor = 'start', weight = 400 }) => (
  <text x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize={size} fontWeight={weight} fill={color} style={{ fontFamily: 'var(--font-hand)' }} pointerEvents="none">
    {children}
  </text>
);
