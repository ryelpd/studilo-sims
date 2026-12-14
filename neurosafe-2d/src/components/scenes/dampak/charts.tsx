import React from 'react';

/* Small vector chart helpers for Modul 3 (axes, grid, polylines). World units. */

export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
  /** data domain */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export const fx = (f: Frame, v: number) => f.x + ((v - f.x0) / (f.x1 - f.x0)) * f.w;
export const fy = (f: Frame, v: number) => f.y + f.h - ((v - f.y0) / (f.y1 - f.y0)) * f.h;

export function pathOf(f: Frame, pts: Array<[number, number]>): string {
  return pts.map(([a, b], i) => `${i ? 'L' : 'M'}${fx(f, a).toFixed(1)} ${fy(f, Math.min(f.y1, Math.max(f.y0, b))).toFixed(1)}`).join(' ');
}

/** Horizontal grid lines + y labels. */
export const YGrid: React.FC<{ f: Frame; ticks: number[]; fmt: (v: number) => string }> = ({ f, ticks, fmt }) => (
  <g>
    {ticks.map((v) => (
      <g key={v}>
        <line x1={f.x} x2={f.x + f.w} y1={fy(f, v)} y2={fy(f, v)} stroke="#e2e8f0" strokeWidth={1.5} strokeDasharray={v === f.y0 ? undefined : '4 6'} />
        <text x={f.x - 10} y={fy(f, v)} textAnchor="end" dominantBaseline="middle" fontSize={16} fontWeight={600} fill="#94a3b8">
          {fmt(v)}
        </text>
      </g>
    ))}
  </g>
);

/** X tick labels under the frame. */
export const XTicks: React.FC<{ f: Frame; ticks: Array<{ v: number; label: string; anchor?: 'start' | 'middle' | 'end' }>; color?: string }> = ({ f, ticks, color = '#64748b' }) => (
  <g>
    {ticks.map((t) => (
      <g key={t.v}>
        <line x1={fx(f, t.v)} x2={fx(f, t.v)} y1={f.y + f.h} y2={f.y + f.h + 7} stroke="#cbd5e1" strokeWidth={2} />
        <text x={fx(f, t.v)} y={f.y + f.h + 26} textAnchor={t.anchor ?? 'middle'} fontSize={17} fontWeight={700} fill={color}>
          {t.label}
        </text>
      </g>
    ))}
  </g>
);

/** Vertical cursor with a small value label on top. */
export const Cursor: React.FC<{ f: Frame; v: number; label?: string; color?: string }> = ({ f, v, label, color = '#0f172a' }) => {
  const x = fx(f, v);
  return (
    <g pointerEvents="none">
      <line x1={x} x2={x} y1={f.y - 6} y2={f.y + f.h} stroke={color} strokeWidth={2.5} strokeDasharray="6 5" opacity={0.7} />
      {label && (
        <g>
          <rect x={x - 52} y={f.y - 34} width={104} height={26} rx={13} fill={color} />
          <text x={x} y={f.y - 20} textAnchor="middle" dominantBaseline="middle" fontSize={15} fontWeight={800} fill="#fff">
            {label}
          </text>
        </g>
      )}
    </g>
  );
};

/** Level bar (0…1) with label and percent, for on-stage cards. */
export const LevelBar: React.FC<{ x: number; y: number; w: number; label: string; v: number; color: string; size?: number }> = ({ x, y, w, label, v, color, size = 18 }) => (
  <g>
    <text x={x} y={y} fontSize={size} fontWeight={700} fill="#334155">
      {label}
    </text>
    <text x={x + w} y={y} textAnchor="end" fontSize={size} fontWeight={800} fill={color}>
      {Math.round(v * 100)}%
    </text>
    <rect x={x} y={y + 9} width={w} height={11} rx={5.5} fill="#f1f5f9" />
    <rect x={x} y={y + 9} width={Math.max(11, w * v)} height={11} rx={5.5} fill={color} opacity={0.25 + 0.75 * Math.min(1, v * 1.4)} />
  </g>
);

/** Colour from green (0) through amber to red (1). */
export function levelColor(v: number): string {
  if (v < 0.2) return '#16a34a';
  if (v < 0.5) return '#d97706';
  if (v < 0.75) return '#dc2626';
  return '#991b1b';
}
