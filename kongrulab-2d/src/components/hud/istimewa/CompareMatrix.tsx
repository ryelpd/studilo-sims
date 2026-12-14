import React, { useMemo } from 'react';
import { Check, Columns3, Minus, NotebookPen, X } from 'lucide-react';
import { QUAD_LABEL } from '../../../math/geom';
import { DEF_KEYS, DefKey, PROP_ROWS, PropGroup, RowValue, canonicalProps } from '../../../math/istimewa';
import { setIstimewa, toggleCompare, useIstimewa } from '../../../store/istimewaStore';
import { MiniShape } from './MiniShape';

/* ============================================================================
 * Modul 4 — "Matriks Perbandingan Ciri": choose 2–3 families and compare
 * their side / angle / diagonal / symmetry properties (computed from each
 * family's generic member), plus the student's notes (localStorage).
 * ========================================================================== */

const GROUPS: PropGroup[] = ['Sisi', 'Sudut', 'Diagonal', 'Simetri'];

export const ValueCell: React.FC<{ v: RowValue; compact?: boolean }> = ({ v, compact }) => {
  const icon =
    v.v === 'ya' ? (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-green-100 text-green-700">
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
      </span>
    ) : v.v === 'sebagian' ? (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-amber-700">
        <Minus className="h-3.5 w-3.5" strokeWidth={3} />
      </span>
    ) : (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-50 text-rose-500">
        <X className="h-3.5 w-3.5" strokeWidth={3} />
      </span>
    );
  return (
    <span className={`inline-flex items-center gap-1.5 ${compact ? '' : 'justify-center'}`}>
      {icon}
      {v.text && <span className="text-[11px] font-semibold text-slate-600">{v.text}</span>}
    </span>
  );
};

export const CompareMatrix: React.FC<{ freeW: number; h: number }> = ({ freeW, h }) => {
  const compare = useIstimewa((s) => s.compare);
  const notes = useIstimewa((s) => s.notes);
  const props = useMemo(() => compare.map((k) => canonicalProps(k)), [compare]);
  const width = Math.min(freeW - 48, 820);
  return (
    <div
      data-hud
      className="frosted-hud pointer-events-auto absolute left-6 top-[128px] flex flex-col overflow-hidden rounded-3xl"
      style={{ width, maxHeight: h - 128 - 160 }}
    >
      <header className="flex items-start gap-3 border-b border-slate-200/70 px-5 py-3">
        <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
          <Columns3 className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-900">Matriks Perbandingan Ciri</h2>
          <p className="text-xs leading-snug text-slate-600">Pilih 2–3 bangun untuk dibandingkan berdampingan.</p>
        </div>
        <button
          type="button"
          title="Tutup matriks"
          onClick={() => setIstimewa({ overlay: null })}
          className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </header>
      <div className="lab-scroll min-h-0 flex-1 overflow-auto px-5 pb-4 pt-3">
        <div className="flex flex-wrap gap-1.5">
          {DEF_KEYS.map((k) => {
            const on = compare.includes(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() => toggleCompare(k)}
                className={`inline-flex items-center gap-1.5 rounded-full py-1 pl-1.5 pr-3 text-xs font-semibold transition ${
                  on ? 'bg-violet-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <MiniShape kind={k} w={24} h={16} />
                {QUAD_LABEL[k]}
              </button>
            );
          })}
        </div>
        <table className="mt-3 w-full border-separate border-spacing-0 text-xs">
          <thead>
            <tr>
              <th className="sticky top-0 z-10 bg-white/95 px-2 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">Ciri</th>
              {compare.map((k: DefKey) => (
                <th key={k} className="sticky top-0 z-10 bg-white/95 px-2 py-2 text-center">
                  <span className="flex flex-col items-center gap-1 text-[12px] font-bold text-slate-800">
                    <MiniShape kind={k} w={40} h={26} color="#7c3aed" fill="rgba(124,58,237,0.10)" />
                    {QUAD_LABEL[k]}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {GROUPS.map((g) => (
              <React.Fragment key={g}>
                <tr>
                  <td colSpan={compare.length + 1} className="px-2 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-violet-700">
                    {g}
                  </td>
                </tr>
                {PROP_ROWS.filter((r) => r.group === g).map((r) => {
                  const vals = props.map((p) => r.eval(p));
                  const differ = vals.some((v) => v.v !== vals[0].v || v.text !== vals[0].text);
                  return (
                    <tr key={r.id} className={differ ? 'bg-amber-50/70' : ''}>
                      <td className="border-t border-slate-100 px-2 py-1.5 font-medium text-slate-700">{r.label}</td>
                      {vals.map((v, i) => (
                        <td key={compare[i]} className="border-t border-slate-100 px-2 py-1.5 text-center">
                          <ValueCell v={v} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[11px] text-slate-500">Baris berlatar kuning = ciri yang membedakan bangun-bangun terpilih.</p>
        <label className="mt-3 block">
          <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <NotebookPen className="h-3.5 w-3.5" /> Catatan perbandingan (tersimpan otomatis)
          </span>
          <textarea
            value={notes}
            onChange={(e) => setIstimewa({ notes: e.target.value })}
            rows={3}
            placeholder="Contoh: Persegi adalah belah ketupat yang sudutnya 90°, sehingga diagonalnya juga sama panjang…"
            className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
          />
        </label>
      </div>
    </div>
  );
};
