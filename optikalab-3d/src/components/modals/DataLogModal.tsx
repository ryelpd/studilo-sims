import React, { useState } from 'react';
import { Download, LineChart, Printer, Trash2, Table2, X } from 'lucide-react';
import { useOptics } from '../../store/OpticsContext';
import { FocalGraph } from './FocalGraph';

export const DataLogModal: React.FC = () => {
  const { dataTableOpen, setDataTableOpen, logs, clearLogs } = useOptics();
  const [view, setView] = useState<'table' | 'graph'>('table');

  if (!dataTableOpen) return null;

  const handleExportCsv = () => {
    const header = "Waktu,Modul,Percobaan,Hasil Pengukuran,s (cm),s' (cm),1/s (1/cm),1/s' (1/cm)\n";
    const num = (v: number) => v.toFixed(5);
    const rows = logs
      .map((l) =>
        [
          l.timestamp,
          l.module,
          l.summary,
          l.metrics,
          l.data ? String(l.data.sCm) : '',
          l.data ? (l.data.sPrimeCm === null ? '∞' : String(l.data.sPrimeCm)) : '',
          l.data ? num(1 / l.data.sCm) : '',
          l.data ? num(l.data.sPrimeCm === null ? 0 : 1 / l.data.sPrimeCm) : '',
        ]
          .map((v) => `"${v.replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tabel-pengamatan-optikalab-3d.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => setDataTableOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="print-only-report frosted-hud bg-white/95 w-full max-w-3xl max-h-[88vh] rounded-3xl overflow-hidden flex flex-col"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Table2 className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-hand text-xl font-bold text-slate-900 leading-tight">
                Tabel Pengamatan Laboratorium OptikaLab 3D
              </h2>
              <p className="text-xs text-slate-500">
                Data pengukuran real-time tersimpan otomatis di peramban
              </p>
            </div>
          </div>
          <div className="no-print ml-auto mr-2 rounded-full bg-slate-100 p-1 flex items-center gap-0.5">
            {(
              [
                ['table', 'Tabel', <Table2 key="t" className="w-3.5 h-3.5" />],
                ['graph', "Grafik 1/s – 1/s'", <LineChart key="g" className="w-3.5 h-3.5" />],
              ] as const
            ).map(([id, label, icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  view === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setDataTableOpen(false)}
            className="no-print p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto lab-scroll p-5">
          {view === 'graph' ? (
            <FocalGraph logs={logs} />
          ) : logs.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-500">
              Belum ada data tercatat. Atur percobaan di kanvas 3D lalu klik{' '}
              <strong>Catat ke Tabel</strong> di bagian bawah!
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-2 pr-3">Waktu</th>
                  <th className="py-2 pr-3">Modul</th>
                  <th className="py-2 pr-3">Percobaan</th>
                  <th className="py-2">Hasil Pengukuran</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((row) => (
                  <tr key={row.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-mono-tech text-slate-500 whitespace-nowrap">
                      {row.timestamp}
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-slate-800 whitespace-nowrap">
                      {row.module}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{row.summary}</td>
                    <td className="py-2.5 font-mono-tech text-sky-800 font-semibold">
                      {row.metrics}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="no-print px-6 py-3.5 border-t border-slate-200 bg-slate-50/90 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={clearLogs}
            disabled={logs.length === 0}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hapus Log</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={logs.length === 0}
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-xs font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={logs.length === 0}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
