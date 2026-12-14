import React from 'react';
import type { Activity, FreqRecord } from '../../../store/recordsStore';
import { fmtId } from '../../../math/spiro';

/* Bar chart of saved breathing-rate results grouped by activity (napas/menit). */

const GROUPS: Array<{ k: Activity; label: string; color: string }> = [
  { k: 'istirahat', label: 'Istirahat', color: '#0ea5e9' },
  { k: 'bergerak', label: 'Berjalan', color: '#14b8a6' },
  { k: 'olahraga', label: 'Pasca lari', color: '#f97316' },
];

export const FreqChart: React.FC<{ records: FreqRecord[] }> = ({ records }) => {
  const W = 300;
  const H = 190;
  const x0 = 34;
  const y0 = 14;
  const y1 = 150;
  const maxV = Math.max(40, ...records.map((r) => r.bpm));
  const top = Math.ceil(maxV / 10) * 10;
  const yOf = (v: number) => y1 - (v / top) * (y1 - y0);
  const slot = (W - x0 - 6) / GROUPS.length;
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += 10) ticks.push(v);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Grafik batang frekuensi napas per aktivitas">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={x0} x2={W - 4} y1={yOf(v)} y2={yOf(v)} stroke="#e2e8f0" strokeWidth={1} />
          <text x={x0 - 5} y={yOf(v) + 3.5} fontSize={10} fill="#64748b" textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      {GROUPS.map((g, i) => {
        const rs = records.filter((r) => r.activity === g.k);
        const cx = x0 + slot * i + slot / 2;
        const mean = rs.length ? rs.reduce((s, r) => s + r.bpm, 0) / rs.length : 0;
        return (
          <g key={g.k}>
            {rs.length > 0 && (
              <>
                <rect x={cx - slot * 0.3} y={yOf(mean)} width={slot * 0.6} height={y1 - yOf(mean)} rx={5} fill={g.color} opacity={0.85} />
                {rs.map((r, j) => (
                  <circle key={r.id} cx={cx - slot * 0.18 + ((j * 7) % (slot * 0.36))} cy={yOf(r.bpm)} r={3} fill="#fff" stroke="#0f172a" strokeWidth={1.2} />
                ))}
                <text x={cx} y={yOf(mean) - 5} fontSize={12} fontWeight={700} fill="#0f172a" textAnchor="middle">
                  {fmtId(mean, rs.length > 1 ? 1 : 0)}
                </text>
              </>
            )}
            <text x={cx} y={y1 + 15} fontSize={11} fontWeight={700} fill="#334155" textAnchor="middle">
              {g.label}
            </text>
            <text x={cx} y={y1 + 28} fontSize={10} fill="#64748b" textAnchor="middle">
              n = {rs.length}
            </text>
          </g>
        );
      })}
      <line x1={x0} x2={x0} y1={y0 - 4} y2={y1} stroke="#0f172a" strokeWidth={1.5} />
      <line x1={x0} x2={W - 4} y1={y1} y2={y1} stroke="#0f172a" strokeWidth={1.5} />
    </svg>
  );
};
