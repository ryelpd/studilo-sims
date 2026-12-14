import React from 'react';
import { CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react';
import { SpO2Status, fmt } from '../../../math/difusi';

/* Semicircular SpO₂ gauge (70–100 %) with colour bands + icon & word label. */

const MIN = 70;
const MAX = 100;
const CX = 120;
const CY = 112;
const RAD = 92;

const ang = (v: number) => Math.PI * (1 - (Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN));
const pt = (v: number, r = RAD): [number, number] => [CX + Math.cos(ang(v)) * r, CY - Math.sin(ang(v)) * r];
const arc = (a: number, b: number) => {
  const [x0, y0] = pt(a);
  const [x1, y1] = pt(b);
  return `M${x0} ${y0} A${RAD} ${RAD} 0 0 1 ${x1} ${y1}`;
};

export const STATUS_META: Record<SpO2Status, { label: string; color: string; bg: string; Icon: typeof CircleCheck; hint: string }> = {
  normal: { label: 'Normal', color: '#15803d', bg: 'bg-green-50 ring-green-200 text-green-700', Icon: CircleCheck, hint: '≥ 95 %' },
  waspada: { label: 'Waspada', color: '#b45309', bg: 'bg-amber-50 ring-amber-200 text-amber-700', Icon: TriangleAlert, hint: '90–94 %' },
  rendah: { label: 'Rendah (hipoksemia)', color: '#b91c1c', bg: 'bg-red-50 ring-red-200 text-red-700', Icon: OctagonAlert, hint: '< 90 %' },
};

export const SpO2Gauge: React.FC<{ value: number; status: SpO2Status }> = ({ value, status }) => {
  const meta = STATUS_META[status];
  const [nx, ny] = pt(value, RAD - 20);
  const ticks = [70, 80, 90, 95, 100];
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="-16 -6 272 138" className="w-full max-w-[260px]" role="img" aria-label={`SpO₂ ${fmt(value, 1)} persen, ${meta.label}`}>
        <path d={arc(70, 100)} stroke="#e2e8f0" strokeWidth={22} fill="none" />
        <path d={arc(70, 90)} stroke="#fca5a5" strokeWidth={18} fill="none" />
        <path d={arc(90, 95)} stroke="#fcd34d" strokeWidth={18} fill="none" />
        <path d={arc(95, 100)} stroke="#86efac" strokeWidth={18} fill="none" />
        {ticks.map((t) => {
          const [x0, y0] = pt(t, RAD + 11);
          const [x1, y1] = pt(t, RAD + 20);
          const [tx, ty] = pt(t, RAD + 30);
          return (
            <g key={t}>
              <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="#64748b" strokeWidth={1.5} />
              <text x={tx} y={ty + 4} fontSize={11} fontWeight={700} fill="#64748b" textAnchor="middle">
                {t}
              </text>
            </g>
          );
        })}
        <line x1={CX} y1={CY} x2={nx} y2={ny} stroke="#0f172a" strokeWidth={4} strokeLinecap="round" style={{ transition: 'all 300ms ease' }} />
        <circle cx={CX} cy={CY} r={8} fill="#0f172a" />
      </svg>
      <div className="-mt-2 text-[34px] font-extrabold leading-none tabular-nums" style={{ color: meta.color }}>
        {fmt(value, 1)} <span className="text-xl">%</span>
      </div>
      <div className="mb-1.5 mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Saturasi O₂ darah (SpO₂)</div>
      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ${meta.bg}`}>
        <meta.Icon className="h-4 w-4" /> {meta.label} <span className="font-semibold opacity-70">({meta.hint})</span>
      </span>
    </div>
  );
};

/** Horizontal bar with a "normal = 100 %" marker. */
export const MeterBar: React.FC<{ label: React.ReactNode; value: number; max?: number; color: string; unit?: string }> = ({ label, value, max = 150, color, unit = '%' }) => {
  const w = Math.min(100, (Math.max(0, value) / max) * 100);
  const normal = (100 / max) * 100;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-[12px]">
        <span className="font-semibold text-slate-600">{label}</span>
        <span className="text-[15px] font-extrabold tabular-nums" style={{ color }}>
          {fmt(value, 0)} {unit}
        </span>
      </div>
      <div className="relative h-3 rounded-full bg-slate-100">
        <div className="h-3 rounded-full transition-all duration-300" style={{ width: `${w}%`, background: color }} />
        <div className="absolute -top-1 h-5 w-0.5 rounded bg-slate-500" style={{ left: `${normal}%` }} title="Normal = 100 %" />
      </div>
      <div className="mt-0.5 text-[10.5px] text-slate-400" style={{ paddingLeft: `calc(${normal}% - 18px)` }}>
        normal
      </div>
    </div>
  );
};
