import React from 'react';
import { Teks } from './lembar';
import { ACC, AWAL } from './token';

/* Measuring lines: the green Garis Awal and dashed end lines. */

/** Garis Awal: vertical at x (mendatar) or horizontal at y (tegak). */
export const GarisAwal: React.FC<{ x0: number; y0: number; x1: number; y1: number }> = ({ x0, y0, x1, y1 }) => {
  const tegak = y0 === y1;
  return (
    <g pointerEvents="none">
      <path d={`M ${x0} ${y0} L ${x1} ${y1}`} stroke={AWAL} strokeWidth={7} strokeLinecap="round" />
      <Teks x={tegak ? x1 - 4 : x0} y={tegak ? y0 + 30 : y0 - 28} size={24} weight={700} color={AWAL} anchor={tegak ? 'end' : 'middle'}>
        Garis Awal
      </Teks>
    </g>
  );
};

export const GarisUjung: React.FC<{ x0: number; y0: number; x1: number; y1: number; className?: string }> = ({ x0, y0, x1, y1, className }) => (
  <path d={`M ${x0} ${y0} L ${x1} ${y1}`} stroke={ACC} strokeWidth={3.5} strokeDasharray="3 11" strokeLinecap="round" fill="none" pointerEvents="none" className={className} />
);
