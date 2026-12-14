import React, { useState } from 'react';
import { OKABE } from '../../three/kit/colors';
import { FARADAY, coilFlux, fmt } from '../../../science/induksi';
import { useInduksi, useLive } from '../../../store/induksiStore';

/* ============================================================================
 * Real-time Φ and ε (PRD 3A): two stacked small line charts sharing one time
 * axis (never a dual axis). Fixed y-ranges per setup — Φ from the coil's
 * maximum flux, ε from the galvanometer range — so growth is visible.
 * Hover: shared crosshair + values of both series.
 * ========================================================================== */

const WIN = 6; // seconds shown
const VW = 290;
const PH = 70;
const PAD_L = 34;
const PAD_R = 6;

interface Series {
  name: string;
  unit: string;
  color: string;
  values: number[];
  max: number;
  digits: number;
}

const Plot: React.FC<{ s: Series; t: number[]; tNow: number; hover: number | null; onHover: (i: number | null) => void; xAxis?: boolean }> = ({ s, t, tNow, hover, onHover, xAxis }) => {
  const H = PH + (xAxis ? 18 : 9);
  const x = (ti: number) => PAD_L + ((ti - (tNow - WIN)) / WIN) * (VW - PAD_L - PAD_R);
  const y = (v: number) => 4 + (PH / 2) * (1 - Math.max(-1.05, Math.min(1.05, v / s.max)));
  let d = '';
  for (let i = 0; i < t.length; i++) {
    if (t[i] < tNow - WIN) continue;
    d += `${d ? 'L' : 'M'}${x(t[i]).toFixed(1)},${y(s.values[i]).toFixed(1)}`;
  }
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * VW;
    const tt = tNow - WIN + ((px - PAD_L) / (VW - PAD_L - PAD_R)) * WIN;
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < t.length; i++) {
      const dd = Math.abs(t[i] - tt);
      if (dd < bd) {
        bd = dd;
        best = i;
      }
    }
    onHover(best >= 0 && px >= PAD_L ? best : null);
  };
  const ticks = [s.max, 0, -s.max];
  return (
    <svg viewBox={`0 0 ${VW} ${H}`} className="block w-full touch-none" onPointerMove={move} onPointerLeave={() => onHover(null)} role="img" aria-label={`Grafik ${s.name}`}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={PAD_L} x2={VW - PAD_R} y1={y(v)} y2={y(v)} stroke={v === 0 ? '#94a3b8' : '#e2e8f0'} strokeWidth={1} />
          <text x={PAD_L - 4} y={y(v) + 3} textAnchor="end" fontSize={8.5} fill="#64748b" className="tabular-nums">
            {fmt(v, s.digits)}
          </text>
        </g>
      ))}
      <path d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {hover !== null && t[hover] !== undefined && (
        <>
          <line x1={x(t[hover])} x2={x(t[hover])} y1={2} y2={PH + 6} stroke="#0f172a" strokeOpacity={0.35} strokeWidth={1} />
          <circle cx={x(t[hover])} cy={y(s.values[hover])} r={4} fill={s.color} stroke="#fff" strokeWidth={2} />
        </>
      )}
      {xAxis &&
        [-6, -4, -2, 0].map((v) => (
          <text key={v} x={x(tNow + v)} y={H - 1} textAnchor={v === 0 ? 'end' : 'middle'} fontSize={8.5} fill="#64748b">
            {v === 0 ? 'sekarang' : `${v} s`}
          </text>
        ))}
    </svg>
  );
};

export const FluxEmfChart: React.FC = () => {
  const hist = useLive((s) => s.hist);
  const core = useInduksi((s) => s.soft_iron_core);
  const range = useInduksi((s) => s.range);
  const [hover, setHover] = useState<number | null>(null);
  const t = hist.t;
  const tNow = t.length ? t[t.length - 1] : 0;
  const phiMax = Math.ceil(coilFlux(0, 0, true, false) * (core ? FARADAY.coreGain * 0.6 : 1) * 1e6 / 5) * 5; // µWb
  const emfMax = (range * 1e-6 * FARADAY.rCircuit * 1000); // mV at full galvanometer scale
  const phi: Series = { name: 'Fluks per lilitan Φ', unit: 'µWb', color: OKABE.B, values: hist.phi.map((v) => v * 1e6), max: phiMax, digits: 0 };
  const emf: Series = { name: 'GGL induksi ε', unit: 'mV', color: OKABE.emf, values: hist.emf.map((v) => v * 1000), max: emfMax, digits: emfMax < 10 ? 1 : 0 };
  const hv = hover !== null && hover < t.length ? hover : null;
  const head = (s: Series) => (
    <div className="flex items-baseline justify-between text-[11px] font-semibold text-slate-700">
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-[3px] w-3.5 rounded-full" style={{ background: s.color }} />
        {s.name} <span className="font-normal text-slate-500">({s.unit})</span>
      </span>
      {hv !== null && <span className="tabular-nums text-slate-900">{fmt(s.values[hv], s.digits + 1)}</span>}
    </div>
  );
  return (
    <div className="space-y-1">
      {head(phi)}
      <Plot s={phi} t={t} tNow={tNow} hover={hv} onHover={setHover} />
      {head(emf)}
      <Plot s={emf} t={t} tNow={tNow} hover={hv} onHover={setHover} xAxis />
      <p className="text-[11px] leading-snug text-slate-500">
        ε muncul hanya saat Φ <b>berubah</b>: ε = −N·ΔΦ/Δt. Puncak ε terjadi saat grafik Φ paling curam.
      </p>
    </div>
  );
};
