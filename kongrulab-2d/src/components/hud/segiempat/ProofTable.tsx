import React from 'react';
import { Check, X } from 'lucide-react';
import { KatexMath } from '../KatexMath';

/* Shared inspector pieces for Modul 3: proof table & checklist rows. */

export interface TableRow {
  tex: string;
  reason: string;
  final?: boolean;
  bad?: boolean;
}

export const ProofTable: React.FC<{ rows: TableRow[]; empty?: string }> = ({ rows, empty = 'Belum ada pernyataan.' }) => (
  <div className="overflow-hidden rounded-xl border border-slate-200">
    <table className="w-full table-fixed text-[12px]">
      <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
        <tr>
          <th className="w-[50%] px-2 py-1.5 text-left font-bold">Pernyataan</th>
          <th className="px-2 py-1.5 text-left font-bold">Alasan</th>
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && (
          <tr>
            <td colSpan={2} className="px-2 py-3 text-center text-[12px] italic text-slate-400">
              {empty}
            </td>
          </tr>
        )}
        {rows.map((r, i) =>
          r.final ? (
            <tr key={i} className="border-t border-green-200 bg-green-50 align-top">
              <td colSpan={2} className="px-2 py-1.5 text-green-800">
                <div className="lab-scroll overflow-x-auto overflow-y-hidden whitespace-nowrap py-0.5 text-[13px] font-bold">
                  <KatexMath tex={`\\therefore\\ ${r.tex}`} />
                </div>
                <p className="mt-0.5 leading-snug font-semibold">{r.reason}</p>
              </td>
            </tr>
          ) : (
            <tr key={i} className={`border-t border-slate-100 align-top ${r.bad ? 'bg-red-50' : ''}`}>
              <td className={`px-2 py-1.5 ${r.bad ? 'text-red-700' : 'text-slate-800'}`}>
                <div className="lab-scroll overflow-x-auto overflow-y-hidden whitespace-nowrap py-0.5">
                  <KatexMath tex={r.tex} />
                </div>
              </td>
              <td className={`px-2 py-1.5 leading-snug ${r.bad ? 'text-red-700' : 'text-slate-600'}`}>{r.reason}</td>
            </tr>
          ),
        )}
      </tbody>
    </table>
  </div>
);

export const CheckRow: React.FC<{ ok: boolean | null; children: React.ReactNode; note?: string }> = ({ ok, children, note }) => (
  <div className="flex items-start gap-2 py-1">
    <span
      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
        ok === null ? 'bg-slate-100 text-slate-400' : ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
      }`}
    >
      {ok === null ? (
        <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
      ) : ok ? (
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
      ) : (
        <X className="h-3.5 w-3.5" strokeWidth={3} />
      )}
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-[13px] font-semibold text-slate-800">{children}</p>
      {note && <p className="text-[11px] leading-snug text-slate-500">{note}</p>}
    </div>
  </div>
);
