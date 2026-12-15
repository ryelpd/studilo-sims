import React, { useState } from 'react';
import { Download, ImageDown, Trash2, X } from 'lucide-react';
import { downloadStagePng } from '../../store/exportData';
import { clearData, exportRows, useDataLog } from '../../store/dataLog';
import { MODULES, setUi, type ModuleId } from '../../store/uiStore';

/** "Tabel Laporan Praktikum" — rows logged by every module, CSV export. */
export const DataModal: React.FC = () => {
  const rows = useDataLog((s) => s.rows);
  const [mod, setMod] = useState<ModuleId | 'all'>('all');
  const list = mod === 'all' ? rows : rows.filter((r) => r.module === mod);
  const groups = Array.from(new Set(list.map((r) => r.experiment)));
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[2px]" onClick={() => setUi({ dataOpen: false })}>
      <div className="frosted-hud flex max-h-[86vh] w-[min(980px,96vw)] flex-col rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <header className="flex flex-wrap items-center gap-2 border-b border-slate-200/70 px-5 py-3">
          <h2 className="mr-auto text-base font-bold text-slate-900">Tabel Laporan Praktikum</h2>
          <select value={mod} onChange={(e) => setMod(e.target.value as ModuleId | 'all')} className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold">
            <option value="all">Semua modul</option>
            {MODULES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.no}. {m.label}
              </option>
            ))}
          </select>
          <button type="button" disabled={!list.length} onClick={() => exportRows(list)} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">
            <Download className="h-4 w-4" /> Ekspor CSV
          </button>
          <button type="button" title="Simpan tampilan meja praktikum saat ini sebagai PNG" onClick={() => downloadStagePng('reaksilab-meja-praktikum.png')} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
            <ImageDown className="h-4 w-4" /> PNG
          </button>
          <button type="button" disabled={!list.length} onClick={() => clearData(mod === 'all' ? undefined : mod)} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40">
            <Trash2 className="h-4 w-4" /> Hapus
          </button>
          <button type="button" title="Tutup" onClick={() => setUi({ dataOpen: false })} className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="lab-scroll min-h-0 flex-1 space-y-4 overflow-auto p-5">
          {!list.length && <p className="py-10 text-center text-sm text-slate-500">Belum ada data. Gunakan tombol “Catat” di setiap praktikum untuk menyimpan hasil pengamatan.</p>}
          {groups.map((g) => {
            const gr = list.filter((r) => r.experiment === g);
            const cols = Array.from(new Set(gr.flatMap((r) => Object.keys(r.values))));
            return (
              <section key={g}>
                <h3 className="mb-1.5 text-sm font-bold text-violet-800">{g}</h3>
                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white/80">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-2 py-1.5 font-semibold">No</th>
                        {cols.map((c) => (
                          <th key={c} className="whitespace-nowrap px-2 py-1.5 font-semibold">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {gr.map((r, i) => (
                        <tr key={r.id} className="border-t border-slate-100">
                          <td className="px-2 py-1.5 tabular-nums text-slate-400">{i + 1}</td>
                          {cols.map((c) => (
                            <td key={c} className="whitespace-nowrap px-2 py-1.5 tabular-nums text-slate-800">
                              {typeof r.values[c] === 'number' ? (r.values[c] as number).toLocaleString('id-ID') : r.values[c] ?? '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
