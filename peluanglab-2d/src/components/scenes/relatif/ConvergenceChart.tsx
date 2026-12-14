import React, { useState } from 'react';
import { useStage } from '../../canvas/Stage';
import { fmtFixed, fmtNum, type ProbFormat } from '../../../math/fraction';
import { linearTicks, logMax, logTicks, niceMax, type SeriesPoint } from '../../../math/relatif';
import { tickText } from './model';

/* ============================================================================
 * Grafik konvergensi: fᵣ(A) (y, 0–1) against n (x). Linear axis that rescales
 * to the current n (10, 20, 50, 100, …) or a log axis; dashed P(A) with a
 * ±0,05 "stabil" band when P is known; crosshair tooltip on hover.
 * ========================================================================== */

const BLUE = '#2563eb';
const GREEN = '#16a34a';
const TOL = 0.05;

export const ConvergenceChart: React.FC<{
  series: SeriesPoint[];
  p: number | null;
  pText: string;
  logScale: boolean;
  fmt: ProbFormat;
  x: number;
  y: number;
  w: number;
  h: number;
}> = ({ series, p, pText, logScale, fmt, x, y, w, h }) => {
  const map = useStage();
  const [hover, setHover] = useState<SeriesPoint | null>(null);
  const n = series.length ? series[series.length - 1][0] : 0;
  const px0 = x + 78;
  const px1 = x + w - 24;
  const py0 = y + 8;
  const py1 = y + h - 58;
  const pw = px1 - px0;
  const ph = py1 - py0;
  const xMax = logScale ? logMax(n) : niceMax(n);
  const X = (k: number) => (logScale ? px0 + (Math.log10(Math.max(1, k)) / Math.log10(xMax)) * pw : px0 + (k / xMax) * pw);
  const Y = (v: number) => py1 - v * ph;
  const invX = (wx: number) => {
    const u = Math.min(1, Math.max(0, (wx - px0) / pw));
    return logScale ? 10 ** (u * Math.log10(xMax)) : u * xMax;
  };

  let d = '';
  for (let i = 0; i < series.length; i++) {
    const [k, hh] = series[i];
    d += `${i ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(hh / k).toFixed(1)}`;
  }

  const xt = logScale ? logTicks(xMax) : { major: linearTicks(xMax), minor: [] as number[] };
  const last = series[series.length - 1];

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    if (!series.length) return;
    const svg = e.currentTarget.ownerSVGElement;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const [wx] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    const target = invX(wx);
    // binary search nearest n
    let lo = 0;
    let hi = series.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (series[mid][0] < target) lo = mid + 1;
      else hi = mid;
    }
    const cand = [series[Math.max(0, lo - 1)], series[lo]];
    const best = cand.reduce((a, b) => (Math.abs(X(b[0]) - wx) < Math.abs(X(a[0]) - wx) ? b : a));
    setHover(best);
  };

  const hv = hover && hover[0] <= n ? hover : null;

  return (
    <g>
      {/* plot frame + gridlines */}
      <rect x={px0} y={py0} width={pw} height={ph} fill="#ffffff" stroke="#cbd5e1" strokeWidth={1.5} />
      {[0, 0.25, 0.5, 0.75, 1].map((v) => (
        <g key={v}>
          <line x1={px0} y1={Y(v)} x2={px1} y2={Y(v)} stroke="#e2e8f0" strokeWidth={1.2} />
          <text x={px0 - 12} y={Y(v)} textAnchor="end" dominantBaseline="middle" fontSize={18} fontWeight={700} fill="#475569">
            {tickText(v, fmt)}
          </text>
        </g>
      ))}
      {xt.minor.map((k) => (
        <line key={`m${k}`} x1={X(k)} y1={py0} x2={X(k)} y2={py1} stroke="#f1f5f9" strokeWidth={1.2} />
      ))}
      {xt.major.map((k) => (
        <g key={k}>
          <line x1={X(k)} y1={py0} x2={X(k)} y2={py1} stroke="#e2e8f0" strokeWidth={1.2} />
          <line x1={X(k)} y1={py1} x2={X(k)} y2={py1 + 7} stroke="#94a3b8" strokeWidth={2} />
          <text x={X(k)} y={py1 + 26} textAnchor="middle" fontSize={18} fontWeight={700} fill="#475569">
            {fmtNum(k, 0)}
          </text>
        </g>
      ))}
      <text x={(px0 + px1) / 2} y={py1 + 52} textAnchor="middle" fontSize={18} fontWeight={700} fill="#334155">
        Banyak percobaan (n){logScale ? ' · skala logaritma' : ''}
      </text>
      <text x={x + 14} y={(py0 + py1) / 2} textAnchor="middle" fontSize={20} fontWeight={800} fill={BLUE} transform={`rotate(-90 ${x + 14} ${(py0 + py1) / 2})`}>
        fᵣ(A)
      </text>

      {/* theoretical P with the ±0,05 band */}
      {p !== null && (
        <g>
          <rect x={px0} y={Y(Math.min(1, p + TOL))} width={pw} height={Y(Math.max(0, p - TOL)) - Y(Math.min(1, p + TOL))} fill={GREEN} opacity={0.12} />
          <line x1={px0} y1={Y(p)} x2={px1} y2={Y(p)} stroke={GREEN} strokeWidth={2.5} strokeDasharray="10 7" />
          <g>
            <rect x={px1 - 214} y={Y(p) + (p > 0.85 ? 10 : -44)} width={206} height={34} rx={10} fill="#ffffff" stroke={GREEN} strokeWidth={1.5} />
            <text x={px1 - 111} y={Y(p) + (p > 0.85 ? 28 : -26)} textAnchor="middle" dominantBaseline="middle" fontSize={18} fontWeight={800} fill="#15803d">
              P(A) = {pText}
            </text>
          </g>
        </g>
      )}

      {/* f_r line */}
      <clipPath id="relatif-plot-clip">
        <rect x={px0 - 4} y={py0 - 4} width={pw + 8} height={ph + 8} />
      </clipPath>
      <g clipPath="url(#relatif-plot-clip)">
        {d && <path d={d} fill="none" stroke={BLUE} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />}
        {last && <circle cx={X(last[0])} cy={Y(last[1] / last[0])} r={6} fill={BLUE} stroke="#ffffff" strokeWidth={2} />}
      </g>

      {n === 0 && (
        <text x={(px0 + px1) / 2} y={Y(p !== null && p > 0.6 ? 0.3 : 0.82)} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={700} fill="#94a3b8">
          Grafik muncul setelah percobaan pertama.
        </text>
      )}
      {p === null && n > 0 && (
        <text x={px0 + 14} y={py0 + 24} fontSize={17} fontWeight={700} fill="#94a3b8">
          Peluang sebenarnya belum diketahui — garis P(A) disembunyikan.
        </text>
      )}

      {/* hover crosshair */}
      {hv && (
        <g pointerEvents="none">
          <line x1={X(hv[0])} y1={py0} x2={X(hv[0])} y2={py1} stroke="#0f172a" strokeWidth={1.2} strokeDasharray="4 4" />
          <circle cx={X(hv[0])} cy={Y(hv[1] / hv[0])} r={7} fill="#ffffff" stroke={BLUE} strokeWidth={3} />
          {(() => {
            const bw = 236;
            const bx = Math.min(px1 - bw - 6, Math.max(px0 + 6, X(hv[0]) + 14));
            const by = Math.min(py1 - 74, Math.max(py0 + 6, Y(hv[1] / hv[0]) - 84));
            return (
              <g>
                <rect x={bx} y={by} width={bw} height={68} rx={12} fill="#0f172a" opacity={0.92} />
                <text x={bx + 14} y={by + 24} fontSize={17} fontWeight={700} fill="#cbd5e1">
                  n = {fmtNum(hv[0], 0)} · f(A) = {fmtNum(hv[1], 0)}
                </text>
                <text x={bx + 14} y={by + 51} fontSize={19} fontWeight={800} fill="#ffffff">
                  fᵣ = {fmtFixed(hv[1] / hv[0], 4)}
                </text>
              </g>
            );
          })()}
        </g>
      )}
      <rect
        x={px0}
        y={py0}
        width={pw}
        height={ph}
        fill="transparent"
        style={{ cursor: 'crosshair' }}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        onPointerDown={onMove}
      />
    </g>
  );
};

/** Two-option switch drawn on the canvas (e.g. Linear | Log). */
export const CanvasToggle: React.FC<{ x: number; y: number; options: string[]; value: number; onChange: (i: number) => void }> = ({ x, y, options, value, onChange }) => {
  const bw = 96;
  return (
    <g>
      <rect x={x} y={y} width={bw * options.length + 8} height={44} rx={14} fill="#f1f5f9" />
      {options.map((o, i) => (
        <g key={o} style={{ cursor: 'pointer' }} onClick={() => onChange(i)}>
          <rect x={x + 4 + i * bw} y={y + 4} width={bw} height={36} rx={11} fill={value === i ? '#ffffff' : 'transparent'} stroke={value === i ? '#c7d2fe' : 'none'} />
          <text x={x + 4 + i * bw + bw / 2} y={y + 23} textAnchor="middle" dominantBaseline="middle" fontSize={17} fontWeight={800} fill={value === i ? '#4338ca' : '#64748b'}>
            {o}
          </text>
        </g>
      ))}
    </g>
  );
};
