import React from 'react';
import { X } from 'lucide-react';
import { ELEMENTS, type El } from '../../chem/elements';
import { Atom, ChemDefs } from '../../chem/Molecule';
import { KIND_COLOR } from '../../theme';
import { setUi } from '../../store/uiStore';

/* Legend: the atom colours used in every Lensa Partikel, plus classification colours. */

const KINDS: Array<[keyof typeof KIND_COLOR, string, string]> = [
  ['unsur', 'Unsur', 'Zat tunggal: hanya satu jenis atom.'],
  ['senyawa', 'Senyawa', 'Dua/lebih unsur terikat kimia dengan perbandingan tetap.'],
  ['campuran', 'Campuran', 'Dua/lebih zat bergabung tanpa ikatan kimia; perbandingan bebas.'],
  ['homogen', 'Homogen (larutan)', 'Tercampur merata; komponen tak dapat dibedakan.'],
  ['koloid', 'Koloid', 'Tampak merata, tetapi menghamburkan berkas cahaya (efek Tyndall).'],
  ['heterogen', 'Heterogen (suspensi)', 'Komponen masih terlihat; bisa mengendap atau memisah.'],
];

export const LegendCard: React.FC = () => (
  <div className="flex min-h-0 flex-col">
    <header className="flex items-center justify-between px-4 py-3">
      <h2 className="text-sm font-bold text-slate-900">Legenda Atom & Klasifikasi</h2>
      <button type="button" title="Tutup" onClick={() => setUi({ legendOpen: false })} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
        <X className="h-4 w-4" />
      </button>
    </header>
    <div className="lab-scroll space-y-3 overflow-y-auto px-3 pb-3">
      <ul className="grid grid-cols-3 gap-1.5">
        {(Object.keys(ELEMENTS) as El[]).map((el) => (
          <li key={el} className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white/70 p-2">
            <svg viewBox="-16 -16 32 32" className="h-9 w-9">
              <defs>
                <ChemDefs />
              </defs>
              <Atom el={el} x={0} y={0} r={12 * Math.min(1.15, ELEMENTS[el].r)} label />
            </svg>
            <span className="text-[11px] font-semibold text-slate-700">{ELEMENTS[el].name}</span>
          </li>
        ))}
      </ul>
      <ul className="space-y-1.5">
        {KINDS.map(([k, label, note]) => (
          <li key={k} className="flex items-start gap-2 rounded-2xl border border-slate-200/80 bg-white/70 p-2.5">
            <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: KIND_COLOR[k] }} />
            <div>
              <div className="text-sm font-bold text-slate-900">{label}</div>
              <p className="text-xs leading-snug text-slate-600">{note}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  </div>
);
