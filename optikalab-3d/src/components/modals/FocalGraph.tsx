import React, { useMemo, useState } from 'react';
import { fitFocalLength, inversePoints } from '../../physics/lensSystem';
import type { LensMeasurement, ObservationLogEntry } from '../../store/OpticsContext';

const fmt = (v: number, d = 2) => v.toFixed(d).replace('.', ',');

/** Mirrors/lenses that diverge light have a negative focal length in 1/s + 1/s' = 1/f. */
const NEGATIVE_F = new Set(['Cermin Cembung', 'Lensa Cekung']);
const signedNominalF = (m: LensMeasurement) => (NEGATIVE_F.has(m.optic) ? -m.focalCm : m.focalCm);

interface Group {
  key: string;
  label: string;
  nominalF: number;
  points: LensMeasurement[];
}

const W = 560;
const H = 320;
const PAD = { l: 58, r: 18, t: 16, b: 46 };

/** Rounds a span to a 1–2–5 tick step. */
function niceStep(span: number, target = 5) {
  const raw = span / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * mag;
}

/**
 * Graph 1/s' against 1/s from the logged measurements of one optic (same focal length).
 * For a thin lens or mirror the points lie on 1/s' = 1/f − 1/s: slope −1, y-intercept 1/f.
 */
export const FocalGraph: React.FC<{ logs: ObservationLogEntry[] }> = ({ logs }) => {
  const groups = useMemo(() => {
    const map = new Map<string, Group>();
    for (const l of logs) {
      if (!l.data) continue;
      const key = `${l.data.optic}|${l.data.focalCm}`;
      const g = map.get(key) ?? {
        key,
        label: `${l.data.optic}, f = ${signedNominalF(l.data)} cm`,
        nominalF: signedNominalF(l.data),
        points: [],
      };
      g.points.push(l.data);
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => b.points.length - a.points.length);
  }, [logs]);

  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const group = groups.find((g) => g.key === selected) ?? groups[0];

  if (!group) {
    return (
      <div className="text-center py-12 text-xs text-slate-500 space-y-1">
        <p>Belum ada data cermin/lensa untuk grafik.</p>
        <p>
          Di modul <strong>Cermin & Lensa</strong>, pakai satu lensa/cermin dengan f tetap, ubah jarak benda (s), lalu klik{' '}
          <strong>Catat ke Tabel</strong> beberapa kali.
        </p>
      </div>
    );
  }

  const valid = group.points.filter((p) => inversePoints([p]).length === 1);
  const pts = inversePoints(valid).map((p, i) => ({ ...p, fromScreen: valid[i].fromScreen }));
  const fit = fitFocalLength(valid);
  const distinctS = new Set(valid.map((p) => p.sCm)).size;

  // Axis ranges include the origin and the line's intercepts, so students can read 1/f off the y-axis.
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  if (fit) {
    ys.push(fit.intercept);
    if (Math.abs(fit.slope) > 1e-9) xs.push(-fit.intercept / fit.slope);
  }
  const xMax = Math.max(0.05, ...xs.filter((v) => v > 0)) * 1.12;
  const yMinRaw = Math.min(0, ...ys);
  const yMaxRaw = Math.max(0, ...ys);
  const yPad = (yMaxRaw - yMinRaw || 0.05) * 0.1;
  const yMin = yMinRaw - (yMinRaw < 0 ? yPad : 0);
  const yMax = yMaxRaw + yPad;

  const sx = (x: number) => PAD.l + (x / xMax) * (W - PAD.l - PAD.r);
  const sy = (y: number) => PAD.t + ((yMax - y) / (yMax - yMin)) * (H - PAD.t - PAD.b);

  const xStep = niceStep(xMax);
  const yStep = niceStep(yMax - yMin);
  const xTicks: number[] = [];
  for (let v = 0; v <= xMax + 1e-9; v += xStep) xTicks.push(v);
  const yTicks: number[] = [];
  for (let v = Math.ceil(yMin / yStep) * yStep; v <= yMax + 1e-9; v += yStep) yTicks.push(Math.abs(v) < 1e-12 ? 0 : v);
  const tickLabel = (v: number, step: number) => fmt(v, step < 0.01 ? 3 : 2);

  const errPct = fit ? ((fit.focalFromInterceptCm - group.nominalF) / group.nominalF) * 100 : NaN;
  const hovered = hover !== null ? valid[hover] : null;

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-slate-600">Data:</span>
        <select
          value={group.key}
          onChange={(e) => setSelected(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold"
        >
          {groups.map((g) => (
            <option key={g.key} value={g.key}>
              {g.label} ({g.points.length} data)
            </option>
          ))}
        </select>
        <span className="ml-auto flex items-center gap-3 text-[11px] text-slate-600">
          <span className="flex items-center gap-1">
            <svg width="10" height="10" aria-hidden>
              <circle cx="5" cy="5" r="4" fill="#0369a1" />
            </svg>
            s' dari layar
          </span>
          <span className="flex items-center gap-1">
            <svg width="10" height="10" aria-hidden>
              <circle cx="5" cy="5" r="3.5" fill="#fff" stroke="#0369a1" strokeWidth="1.5" />
            </svg>
            s' dari perhitungan
          </span>
          <span className="flex items-center gap-1">
            <svg width="16" height="4" aria-hidden>
              <line x1="0" y1="2" x2="16" y2="2" stroke="#0f172a" strokeWidth="2" />
            </svg>
            garis regresi
          </span>
        </span>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto rounded-xl bg-white border border-slate-200"
          role="img"
          aria-label={`Grafik 1/s' terhadap 1/s untuk ${group.label}`}
        >
          {/* Grid */}
          {yTicks.map((v) => (
            <g key={`y${v}`}>
              <line x1={PAD.l} x2={W - PAD.r} y1={sy(v)} y2={sy(v)} stroke={v === 0 ? '#94a3b8' : '#e2e8f0'} strokeWidth={1} />
              <text x={PAD.l - 6} y={sy(v) + 3.5} textAnchor="end" fontSize="10" fill="#64748b">
                {tickLabel(v, yStep)}
              </text>
            </g>
          ))}
          {xTicks.map((v) => (
            <g key={`x${v}`}>
              <line x1={sx(v)} x2={sx(v)} y1={PAD.t} y2={H - PAD.b} stroke={v === 0 ? '#94a3b8' : '#f1f5f9'} strokeWidth={1} />
              <text x={sx(v)} y={H - PAD.b + 14} textAnchor="middle" fontSize="10" fill="#64748b">
                {tickLabel(v, xStep)}
              </text>
            </g>
          ))}
          <text x={(PAD.l + W - PAD.r) / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#334155" fontWeight="600">
            1/s (cm⁻¹)
          </text>
          <text
            x={14}
            y={(PAD.t + H - PAD.b) / 2}
            textAnchor="middle"
            fontSize="11"
            fill="#334155"
            fontWeight="600"
            transform={`rotate(-90 14 ${(PAD.t + H - PAD.b) / 2})`}
          >
            1/s' (cm⁻¹)
          </text>

          <defs>
            <clipPath id="focal-plot-area">
              <rect x={PAD.l} y={PAD.t} width={W - PAD.l - PAD.r} height={H - PAD.t - PAD.b} />
            </clipPath>
          </defs>

          {/* Regression line and its y-intercept 1/f */}
          {fit && (
            <g>
              <line
                clipPath="url(#focal-plot-area)"
                x1={sx(0)}
                y1={sy(fit.intercept)}
                x2={sx(xMax)}
                y2={sy(fit.intercept + fit.slope * xMax)}
                stroke="#0f172a"
                strokeWidth={2}
              />
              <circle cx={sx(0)} cy={sy(fit.intercept)} r={4.5} fill="#f59e0b" stroke="#fff" strokeWidth={2} />
              <text x={sx(0) + 8} y={sy(fit.intercept) - 6} fontSize="10.5" fill="#0f172a" fontWeight="700">
                1/f = {fmt(fit.intercept, 4)}
              </text>
            </g>
          )}

          {/* Points (hit area larger than the mark) */}
          {pts.map((p, i) => (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className="cursor-default">
              <circle cx={sx(p.x)} cy={sy(p.y)} r={11} fill="transparent" />
              <circle
                cx={sx(p.x)}
                cy={sy(p.y)}
                r={hover === i ? 6 : 4.5}
                fill={p.fromScreen ? '#0369a1' : '#ffffff'}
                stroke={p.fromScreen ? '#ffffff' : '#0369a1'}
                strokeWidth={p.fromScreen ? 2 : 1.8}
              />
            </g>
          ))}
        </svg>

        {hovered && hover !== null && (
          <div
            className="pointer-events-none absolute rounded-lg bg-slate-900 text-white px-2.5 py-1.5 text-[11px] font-mono-tech shadow-lg"
            style={{
              left: `${(sx(pts[hover].x) / W) * 100}%`,
              top: `${(sy(pts[hover].y) / H) * 100}%`,
              transform: 'translate(-50%, calc(-100% - 12px))',
            }}
          >
            <div>
              s = {hovered.sCm} cm, s' = {hovered.sPrimeCm === null ? '∞' : `${fmt(hovered.sPrimeCm, 1)} cm`}
            </div>
            <div className="text-slate-300">
              1/s = {fmt(pts[hover].x, 4)} · 1/s' = {fmt(pts[hover].y, 4)}
            </div>
          </div>
        )}
      </div>

      {fit && distinctS >= 2 ? (
        <div className="grid sm:grid-cols-2 gap-2">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1">
            <div className="font-bold text-amber-900">Jarak fokus dari grafik</div>
            <div className="font-mono-tech">
              f = 1 / (titik potong sumbu-y) = 1 / {fmt(fit.intercept, 4)} ={' '}
              <strong>{fmt(fit.focalFromInterceptCm, 1)} cm</strong>
            </div>
            <div className="font-mono-tech text-slate-600">
              f rata-rata dari 1/s + 1/s' = {fmt(fit.focalFromMeanCm, 1)} cm
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 font-mono-tech">
            <div>
              Kemiringan = {fmt(fit.slope, 3)} <span className="text-slate-500">(teori: −1)</span>
            </div>
            <div>R² = {fmt(fit.r2, 4)}</div>
            <div>
              f alat = {group.nominalF} cm → selisih {Number.isFinite(errPct) ? `${fmt(Math.abs(errPct), 1)}%` : '—'}
            </div>
          </div>
        </div>
      ) : (
        <p className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-slate-600">
          Catat minimal <strong>2 data dengan jarak benda (s) berbeda</strong> untuk {group.label} agar garis grafik dan
          nilai f dapat dihitung.
        </p>
      )}
    </div>
  );
};
