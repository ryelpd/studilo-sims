import React from 'react';

/** the grey desk the paper lies on (shows through the spiral holes) */
const DESK = '#d8d5d0';
/** spacing and size of the spiral-binding holes along the top edge */
const HOLE_GAP = 36;
const HOLE_R = 6.5;
/** depth of the torn bottom edge */
const TEAR = 10;

/** Deterministic 0..1 noise so a card always tears the same way. */
function rnd(seed: number): number {
  const v = Math.sin(seed * 12.9898) * 43758.5453;
  return v - Math.floor(v);
}

/** Outline of a sheet torn from a notebook: straight top and sides, ragged bottom. */
function sheetPath(x: number, y: number, w: number, h: number): string {
  const r = 6;
  const yb = y + h - TEAR;
  let d = `M ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${yb}`;
  const steps = Math.max(8, Math.round(w / 14));
  for (let i = 1; i <= steps; i++) {
    const px = x + w - (w * i) / steps;
    const k = rnd(x * 0.37 + y * 0.11 + i * 1.7);
    d += ` L ${px.toFixed(1)} ${(yb + (i === steps ? 0.5 : k) * TEAR).toFixed(1)}`;
  }
  return `${d} V ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
}

/**
 * A notebook sheet on the stage (world units): white paper with spiral-binding
 * holes along the top, a torn bottom edge and a handwritten title over a
 * highlighter stroke in the card's accent colour. The soft shadow and faint
 * fibre come from the stage's `card-shadow` filter.
 */
export const Card: React.FC<{ x: number; y: number; w: number; h: number; title?: string; subtitle?: string; accent?: string; right?: React.ReactNode; children?: React.ReactNode }> = ({
  x,
  y,
  w,
  h,
  title,
  subtitle,
  accent = '#4f46e5',
  right,
  children,
}) => {
  const titleW = title ? Math.min(w - 90, title.length * 15.5 + 14) : 0;
  const holes = Math.max(0, Math.floor((w - 60) / HOLE_GAP));
  const hx0 = x + (w - (holes - 1) * HOLE_GAP) / 2;
  return (
    <g>
      <path d={sheetPath(x, y, w, h)} fill="#ffffff" stroke="#141413" strokeOpacity={0.06} strokeWidth={1.5} filter="url(#card-shadow)" />
      {/* spiral-binding holes */}
      <g pointerEvents="none">
        {Array.from({ length: holes }, (_, i) => (
          <g key={i}>
            <circle cx={hx0 + i * HOLE_GAP} cy={y + 15} r={HOLE_R} fill={DESK} />
            <path d={`M ${hx0 + i * HOLE_GAP - HOLE_R} ${y + 15} a ${HOLE_R} ${HOLE_R} 0 0 1 ${2 * HOLE_R} 0`} fill="none" stroke="#141413" strokeOpacity={0.22} strokeWidth={1.4} />
          </g>
        ))}
      </g>
      {title && (
        <g>
          {/* highlighter stroke in the card's accent colour */}
          <path d={`M ${x + 40} ${y + 60} q ${titleW / 2} -5 ${titleW} 1`} fill="none" stroke={accent} strokeOpacity={0.28} strokeWidth={14} strokeLinecap="round" />
          <text x={x + 44} y={y + 50} dominantBaseline="middle" fontSize={31} fontWeight={700} fill="#222120" style={{ fontFamily: 'var(--font-hand)' }}>
            {title}
          </text>
          {subtitle && (
            <text x={x + 44} y={y + 86} dominantBaseline="middle" fontSize={19} fontWeight={600} fill="#78756f">
              {subtitle}
            </text>
          )}
        </g>
      )}
      {right}
      {children}
    </g>
  );
};
