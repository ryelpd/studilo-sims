import React, { useMemo } from 'react';
import { Download, Printer, Trash2, X } from 'lucide-react';
import { ExperimentTrial, useMekano } from '../../store/MekanoContext';

const TrialSvgChart: React.FC<{ trials: ExperimentTrial[] }> = ({ trials }) => {
  // Group latest compatible numeric series (most recent experimentType)
  const { title, xLabel, yLabel, pts } = useMemo(() => {
    if (trials.length === 0) return { title: '', xLabel: '', yLabel: '', pts: [] as ExperimentTrial[] };
    const latestType = trials[0].experimentType;
    const filtered = trials
      .filter((t) => t.experimentType === latestType && Number.isFinite(t.xValue) && Number.isFinite(t.yValue))
      .slice()
      .reverse();
    return {
      title: `Grafik ${trials[0].yLabel} vs ${trials[0].xLabel} (${trials[0].label})`,
      xLabel: trials[0].xLabel,
      yLabel: trials[0].yLabel,
      pts: filtered,
    };
  }, [trials]);

  if (pts.length === 0) return null;

  const w = 540;
  const h = 190;
  const padL = 56;
  const padR = 24;
  const padT = 28;
  const padB = 34;

  const xs = pts.map((p) => p.xValue);
  const ys = pts.map((p) => p.yValue);
  const minX = Math.min(0, ...xs);
  const maxX = Math.max(minX + 1, ...xs) * 1.08;
  const minY = Math.min(0, ...ys);
  const maxY = Math.max(minY + 1, ...ys) * 1.12;

  const sx = (x: number) => padL + ((x - minX) / (maxX - minX)) * (w - padL - padR);
  const sy = (y: number) => h - padB - ((y - minY) / (maxY - minY)) * (h - padT - padB);

  const sortedPts = [...pts].sort((a, b) => a.xValue - b.xValue);
  const poly = sortedPts.map((p) => `${sx(p.xValue).toFixed(1)},${sy(p.yValue).toFixed(1)}`).join(' ');

  return (
    <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <div className="mb-1 text-xs font-bold text-slate-800">{title}</div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-[540px]">
        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="#94a3b8" strokeWidth="1.5" />
        <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="#94a3b8" strokeWidth="1.5" />
        {/* Grid ticks */}
        {[0.25, 0.5, 0.75, 1].map((f) => {
          const yy = h - padB - f * (h - padT - padB);
          const val = (minY + f * (maxY - minY)).toFixed(0);
          return (
            <g key={f}>
              <line x1={padL} y1={yy} x2={w - padR} y2={yy} stroke="#e2e8f0" strokeDasharray="3 3" />
              <text x={padL - 6} y={yy + 3} fontSize="10" textAnchor="end" fill="#64748b">
                {val}
              </text>
            </g>
          );
        })}
        {sortedPts.length > 1 && (
          <polyline fill="none" stroke="#0284c7" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" points={poly} />
        )}
        {sortedPts.map((p) => (
          <g key={p.id}>
            <circle cx={sx(p.xValue)} cy={sy(p.yValue)} r="4.5" fill="#0284c7" stroke="#ffffff" strokeWidth="1.5" />
            <text x={sx(p.xValue)} y={sy(p.yValue) - 8} fontSize="9.5" textAnchor="middle" fill="#0f172a" fontWeight="600">
              {p.yValue}
            </text>
          </g>
        ))}
        <text x={(padL + w - padR) / 2} y={h - 6} fontSize="10.5" fontWeight="700" textAnchor="middle" fill="#334155">
          {xLabel}
        </text>
        <text x="14" y={(padT + h - padB) / 2} fontSize="10.5" fontWeight="700" textAnchor="middle" fill="#334155" transform={`rotate(-90 14 ${(padT + h - padB) / 2})`}>
          {yLabel}
        </text>
      </svg>
    </div>
  );
};

export const DataLogModal: React.FC = () => {
  const { showLogModal, setShowLogModal, trials, deleteTrial, clearTrials } = useMekano();
  if (!showLogModal) return null;

  const handleExportCsv = () => {
    const header = ['No', 'Waktu', 'Modul', 'Eksperimen', 'Variabel', 'Hasil Pengukuran', 'Rumus / Analisis'];
    const escapeCell = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = trials.map((r) =>
      [r.trialNo, r.timestamp, r.module, r.label, r.variables, r.measurement, r.formulaSummary].map(escapeCell).join(','),
    );
    const csv = '\uFEFF' + [header.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mekanolab-percobaan-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="print-only-report frosted-hud flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Tabel & Grafik Percobaan MekanoLab 3D</h2>
            <p className="text-xs text-slate-500">
              Tersimpan otomatis di browser ({trials.length} percobaan). Plot grafik otomatis, ekspor CSV, atau cetak laporan.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={trials.length === 0}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={trials.length === 0}
              className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-40"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak / PDF
            </button>
            {trials.length > 0 && (
              <button
                type="button"
                onClick={clearTrials}
                className="flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Bersihkan
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowLogModal(false)}
              className="ml-1 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Tutup Tabel Data"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="hidden px-6 pt-4 pb-2 print:block">
          <h1 className="text-xl font-bold text-slate-900">Laporan Praktikum MekanoLab 3D</h1>
          <p className="text-xs text-slate-600">IPA SMP Kelas VIII — Usaha, Energi & Pesawat Sederhana</p>
        </div>

        <div className="lab-scroll flex-1 overflow-auto p-6">
          <TrialSvgChart trials={trials} />

          {trials.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-14 text-center">
              <p className="text-sm font-semibold text-slate-700">Belum ada data percobaan tercatat.</p>
              <p className="mt-1 text-xs text-slate-500">
                Ubah parameter eksperimen lalu klik <strong>Rekam ke Tabel</strong> untuk melihat grafik pola otomatis.
              </p>
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">Waktu</th>
                  <th className="px-3 py-2.5">Eksperimen</th>
                  <th className="px-3 py-2.5">Variabel</th>
                  <th className="px-3 py-2.5">Hasil</th>
                  <th className="px-3 py-2.5">Analisis Rumus</th>
                  <th className="no-print px-2 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trials.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-mono-tech font-bold text-slate-500">{row.trialNo}</td>
                    <td className="px-3 py-2.5 font-mono-tech text-[11px] text-slate-500">{row.timestamp}</td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{row.label}</td>
                    <td className="px-3 py-2.5 font-mono-tech text-[11px] text-slate-700">{row.variables}</td>
                    <td className="px-3 py-2.5 font-mono-tech text-[11px] font-semibold text-sky-700">{row.measurement}</td>
                    <td className="px-3 py-2.5 text-slate-600">{row.formulaSummary}</td>
                    <td className="no-print px-2 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteTrial(row.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
