import React from 'react';
import { Download, X } from 'lucide-react';
import { setUi, useUi } from '../../store/uiStore';
import { CATEGORY, EFFECT, SUBSTANCES, hasEffect, type Category } from '../../science/substances';
import { downloadCsv } from '../../store/exportData';

/* "Ringkasan Tabel Klasifikasi" — every substance with category, golongan,
 * nervous effect, sources & legal status; follows the global effect filter. */

const ORDER: Category[] = ['narkotika', 'psikotropika', 'lainnya'];

export const ClassificationModal: React.FC = () => {
  const open = useUi((s) => s.tableOpen);
  const effect = useUi((s) => s.effect);
  if (!open) return null;
  const rows = ORDER.flatMap((c) => SUBSTANCES.filter((s) => s.category === c));
  const exportCsv = () =>
    downloadCsv(
      'neurosafe-tabel-klasifikasi.csv',
      ['Zat', 'Kelompok', 'Golongan', 'Efek saraf', 'Sumber/contoh', 'Status & pemanfaatan'],
      rows.map((s) => [s.name, CATEGORY[s.category].label, s.golongan ?? '—', [s.effect, ...(s.also ?? [])].map((e) => EFFECT[e].label).join(' + '), s.sources.join(', '), [s.legal, s.medical].filter(Boolean).join(' ')]),
    );
  return (
    <div data-hud className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[2px]" onClick={() => setUi({ tableOpen: false })}>
      <div className="frosted-hud flex max-h-[86vh] w-[980px] max-w-full flex-col rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <header className="flex items-center justify-between gap-3 border-b border-slate-200/70 px-5 py-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Ringkasan Tabel Klasifikasi Zat Adiktif</h2>
            <p className="text-xs text-slate-500">
              {effect ? (
                <>
                  Filter efek saraf aktif: <b style={{ color: EFFECT[effect].color }}>{EFFECT[effect].label}</b> — baris lain diredupkan.
                </>
              ) : (
                'Kelompok, golongan, pengaruh pada saraf pusat, contoh sumber, dan status regulasi.'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white">
              <Download className="h-3.5 w-3.5" /> Ekspor CSV
            </button>
            <button type="button" title="Tutup" onClick={() => setUi({ tableOpen: false })} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>
        <div className="lab-scroll overflow-auto px-5 py-3">
          <table className="w-full border-separate border-spacing-0 text-left text-xs">
            <thead className="sticky top-0 bg-white/95 text-[10px] uppercase tracking-wider text-slate-500">
              <tr>
                {['Zat', 'Kelompok · Golongan', 'Efek saraf', 'Contoh / sumber', 'Status & pemanfaatan'].map((h) => (
                  <th key={h} className="border-b border-slate-200 px-2 py-2 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const dim = effect && !hasEffect(s, effect);
                return (
                  <tr key={s.id} className={`align-top transition ${dim ? 'opacity-30' : ''}`}>
                    <td className="border-b border-slate-100 px-2 py-2 font-bold text-slate-900">{s.name}</td>
                    <td className="border-b border-slate-100 px-2 py-2">
                      <span className="font-semibold" style={{ color: CATEGORY[s.category].color }}>
                        {CATEGORY[s.category].label}
                      </span>
                      {s.golongan && <span className="block text-slate-500">{s.golongan}</span>}
                    </td>
                    <td className="border-b border-slate-100 px-2 py-2">
                      {[s.effect, ...(s.also ?? [])].map((e, i) => (
                        <span key={e} className="mr-1 inline-flex items-center gap-1 font-semibold" style={{ color: EFFECT[e].color, opacity: i ? 0.75 : 1 }}>
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: EFFECT[e].color }} />
                          {EFFECT[e].label}
                        </span>
                      ))}
                    </td>
                    <td className="border-b border-slate-100 px-2 py-2 text-slate-600">{s.sources.join(', ')}</td>
                    <td className="border-b border-slate-100 px-2 py-2 text-slate-600">
                      {s.legal}
                      {s.medical && <span className="mt-1 block text-emerald-700">Medis: {s.medical}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-3 text-[11px] text-slate-500">
            * Sejak UU No. 35 Tahun 2009, psikotropika Golongan I dan II (mis. ekstasi, sabu, LSD) dipindahkan menjadi Narkotika Golongan I. Pengelompokan di sini mengikuti buku IPA SMP.
          </p>
        </div>
      </div>
    </div>
  );
};
