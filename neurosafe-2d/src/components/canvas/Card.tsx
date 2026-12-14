import React from 'react';

/** White rounded card on the stage with a title row (world units). */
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
}) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={28} fill="#ffffff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
    {title && (
      <g>
        <rect x={x + 26} y={y + 30} width={10} height={30} rx={5} fill={accent} />
        <text x={x + 48} y={y + 46} dominantBaseline="middle" fontSize={28} fontWeight={800} fill="#0f172a">
          {title}
        </text>
        {subtitle && (
          <text x={x + 48} y={y + 80} dominantBaseline="middle" fontSize={19} fontWeight={600} fill="#64748b">
            {subtitle}
          </text>
        )}
      </g>
    )}
    {right}
    {children}
  </g>
);
