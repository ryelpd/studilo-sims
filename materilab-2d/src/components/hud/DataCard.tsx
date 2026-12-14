import React, { useState } from 'react';
import { Download, Printer, Trash2, X } from 'lucide-react';
import { MODULES, setUi, type ModuleId } from '../../store/uiStore';
import { clearObservations, downloadCsv, printObservations, removeObservation, useRecords } from '../../store/recordsStore';
import { STATUS } from '../../theme';

/* "Tabel Data Pengamatan": every observation logged by any module. */

const verdictColor = (v?: string) => (!v ? '#64748b' : /tidak|gagal/i.test(v) ? STATUS.bad : /sebagian|kurang/i.test(v) ? STATUS.warn : STATUS.good);

export const DataCard: React.FC = () => {
  const all = useRecords((s) => s.rows);
  const [tab, setTab] = useState<ModuleId | 'semua'>('semua');
  const rows = all.filter((r) => tab === 'semua' || r.module === tab);
  const mod = tab === 'semua' ? undefined : tab;

  return (
    <div className="flex min-h-0 flex-col">
      <header className="flex items-center justify-between px-4 py-3">
        <h2 className="text-sm font-bold text-slate-900">Tabel Data Pengamatan</h2>
        <button type="button" title="Tutup" onClick={() => setUi({ dataOpen: false })} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
          <X className="h-4 w-4" />
        </button>
      </header>
      <div className="flex flex-wrap gap-1 px-3">
        {([['semua', `Semua (${all.length})`], ...MODULES.map((m) => [m.id, `M${m.no} (${all.filter((r) => r.module === m.id).length})`])] as Array<[ModuleId | 'semua', string]>).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold ${tab === k ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="lab-scroll mt-2 min-h-0 flex-1 overflow-y-auto px-3">
        {rows.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 p-3 text-xs text-slate-500">
            Belum ada data. Lakukan uji di salah satu modul, lalu tekan <b>Catat ke Tabel</b> pada dock bawah.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {rows.map((r, i) => (
              <li key={r.id} className="rounded-2xl border border-slate-200/80 bg-white/80 p-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900">
                      <span className="mr-1 text-slate-400">{i + 1}.</span>
                      {r.sample}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {r.kind} · {r.test}
                    </div>
                  </div>
                  <button type="button" title="Hapus baris" onClick={() => removeObservation(r.id)} className="rounded p-0.5 text-slate-400 hover:text-red-600">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1 leading-snug text-slate-700">{r.result}</p>
                {r.verdict && (
                  <span className="mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: verdictColor(r.verdict) }}>
                    {r.verdict}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <footer className="flex gap-1.5 p-3">
        <button
          type="button"
          disabled={rows.length === 0}
          onClick={() => downloadCsv(mod)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-2 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" /> CSV
        </button>
        <button
          type="button"
          disabled={rows.length === 0}
          onClick={() => printObservations(mod)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-2 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200 disabled:opacity-40"
        >
          <Printer className="h-3.5 w-3.5" /> Cetak / PDF
        </button>
        <button
          type="button"
          disabled={rows.length === 0}
          onClick={() => clearObservations(mod)}
          className="flex items-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </footer>
    </div>
  );
};
