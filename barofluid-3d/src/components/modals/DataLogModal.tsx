import React from 'react';
import { Download, Printer, Trash2, X } from 'lucide-react';
import { actions, setBaro, useBaro } from '../../store/baroStore';

export const DataLogModal: React.FC = () => {
  const showLogModal = useBaro((s) => s.showLogModal);
  const logs = useBaro((s) => s.logs);
  const setShowLogModal = (v: boolean) => setBaro({ showLogModal: v });
  const { deleteLog, clearLogs } = actions;
  if (!showLogModal) return null;

  const handleExportCsv = () => {
    const header = ['Waktu', 'Modul', 'Eksperimen / Sampel', 'Parameter', 'Hasil Pengukuran', 'Kesimpulan Ilmiah'];
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = logs.map((row) =>
      [row.timestamp, row.module, row.subLab, row.parameters, row.measurement, row.conclusion]
        .map(escapeCell)
        .join(','),
    );
    const csvContent = '\uFEFF' + [header.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `barofluid-pengamatan-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="print-only-report frosted-hud flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Tabel Data Pengamatan Praktikum</h2>
            <p className="text-xs text-slate-500">
              Tersimpan otomatis di browser ({logs.length} catatan). Ekspor CSV atau cetak laporan praktikum.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={logs.length === 0}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={logs.length === 0}
              className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-40"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak / PDF
            </button>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={clearLogs}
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

        <div className="hidden print:block px-6 pt-4 pb-2">
          <h1 className="text-xl font-bold text-slate-900">Laporan Pengamatan BaroFluid 3D</h1>
          <p className="text-xs text-slate-600">IPA SMP Kelas VIII — Tekanan Zat, Fluida &amp; Bio-Fluida</p>
        </div>

        <div className="lab-scroll flex-1 overflow-auto p-6">
          {logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-14 text-center">
              <p className="text-sm font-semibold text-slate-700">Belum ada catatan pengamatan.</p>
              <p className="mt-1 text-xs text-slate-500">
                Ubah parameter percobaan lalu klik tombol <strong>Catat ke Tabel</strong> di dock bawah.
              </p>
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">Waktu</th>
                  <th className="px-3 py-2.5">Modul</th>
                  <th className="px-3 py-2.5">Eksperimen</th>
                  <th className="px-3 py-2.5">Parameter</th>
                  <th className="px-3 py-2.5">Hasil</th>
                  <th className="px-3 py-2.5">Kesimpulan</th>
                  <th className="no-print px-2 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-mono-tech text-[11px] text-slate-500">{row.timestamp}</td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{row.module}</td>
                    <td className="px-3 py-2.5 text-slate-700">{row.subLab}</td>
                    <td className="px-3 py-2.5 font-mono-tech text-[11px] text-slate-700">{row.parameters}</td>
                    <td className="px-3 py-2.5 font-mono-tech text-[11px] font-semibold text-sky-700">
                      {row.measurement}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{row.conclusion}</td>
                    <td className="no-print px-2 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteLog(row.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Hapus baris"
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
