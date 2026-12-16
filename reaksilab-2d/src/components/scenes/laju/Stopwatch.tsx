import React from 'react';
import { select, useLaju } from '../../../store/lajuStore';
import { getSheet } from '../../canvas/art';
import { BenchShadow } from '../../kit/LabBench';
import { WATCH } from './geom';

/* One stopwatch for both flasks, standing on the worktop between the rigs
 * (generated dial m4-alat/stopwatch, vector hand + digital read-out on the
 * bench edge). One revolution = 60 s. */

export function clock(t: number): string {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0').replace('.', ',')}`;
}

export const Stopwatch: React.FC = () => {
  const t = useLaju((s) => (s.phase === 'running' || s.phase === 'done' ? s.t : 0));
  const phase = useLaju((s) => s.phase);
  const speed = useLaju((s) => s.speed);
  const it = getSheet('m4-alat')?.items.stopwatch;
  const sel = useLaju((s) => s.selected?.kind === 'stopwatch');
  if (!it) return null;
  const k = WATCH.size / it.w;
  const w = it.w * k;
  const h = it.h * k;
  const x = WATCH.cx - w / 2;
  const y = WATCH.bottom - h;
  const dcx = x + 195.5 * k;
  const dcy = y + 316 * k;
  const R = 146 * k;
  const ang = ((t % 60) / 60) * 360 - 90;
  const rad = (ang * Math.PI) / 180;
  return (
    <g onClick={() => select({ kind: 'stopwatch' })} style={{ cursor: 'pointer' }}>
      <BenchShadow cx={WATCH.cx} y={WATCH.bottom} w={w * 0.9} />
      <image href={`${import.meta.env.BASE_URL}assets/layers/m4-alat/${it.file}`} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />
      {[0, 15, 30, 45].map((n) => {
        const a = ((n / 60) * 360 - 90) * (Math.PI / 180);
        return (
          <text key={n} x={dcx + Math.cos(a) * R * 0.64} y={dcy + Math.sin(a) * R * 0.64 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={12} fontWeight={800} fill="#475569">
            {n === 0 ? 60 : n}
          </text>
        );
      })}
      <line x1={dcx - Math.cos(rad) * R * 0.18} y1={dcy - Math.sin(rad) * R * 0.18} x2={dcx + Math.cos(rad) * R * 0.86} y2={dcy + Math.sin(rad) * R * 0.86} stroke="#dc2626" strokeWidth={3.2} strokeLinecap="round" />
      <circle cx={dcx} cy={dcy} r={5} fill="#0f172a" />
      <rect x={WATCH.cx - 62} y={y + h + 8} width={124} height={34} rx={9} fill="#0f172a" />
      <text x={WATCH.cx} y={y + h + 26} textAnchor="middle" dominantBaseline="middle" fontSize={21} fontWeight={800} fill={phase === 'running' ? '#86efac' : '#e2e8f0'} className="font-mono-tech">
        {clock(t)}
      </text>
      <text x={WATCH.cx} y={y + h + 62} textAnchor="middle" fontSize={15} fontWeight={700} fill="#475569">
        {phase === 'running' ? `berjalan · ${speed}× cepat` : phase === 'done' ? 'selesai' : phase === 'dropping' ? 'mulai…' : '1 stopwatch untuk A & B'}
      </text>
      {sel && <rect x={x - 30} y={y - 6} width={w + 60} height={h + 76} rx={16} fill="none" stroke="#7c3aed" strokeWidth={3} strokeDasharray="8 6" />}
    </g>
  );
};
