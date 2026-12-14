import React from 'react';
import { X } from 'lucide-react';
import { PARTICLES } from '../../theme';
import { setUi } from '../../store/uiStore';

/* Particle legend: O₂, CO₂, CO, Tar, Hb, debu — same glyphs as the canvas. */

const Glyph: React.FC<{ kind: keyof typeof PARTICLES }> = ({ kind }) => {
  const c = PARTICLES[kind].color;
  return (
    <svg viewBox="-14 -10 28 20" className="h-6 w-9 shrink-0">
      {kind === 'o2' && (
        <>
          <circle cx={-4} cy={0} r={5.5} fill={c} stroke="#fff" strokeWidth={1.2} />
          <circle cx={4} cy={0} r={5.5} fill={c} stroke="#fff" strokeWidth={1.2} />
        </>
      )}
      {kind === 'co2' && (
        <>
          <circle cx={-7} cy={0} r={4.3} fill="#e11d48" stroke="#fff" strokeWidth={1} />
          <circle cx={7} cy={0} r={4.3} fill="#e11d48" stroke="#fff" strokeWidth={1} />
          <circle cx={0} cy={0} r={5.2} fill="#334155" stroke="#fff" strokeWidth={1} />
        </>
      )}
      {kind === 'co' && (
        <>
          <circle cx={-4} cy={0} r={5.3} fill="#334155" stroke="#fff" strokeWidth={1} />
          <circle cx={4} cy={0} r={5.1} fill={c} stroke="#fff" strokeWidth={1} />
        </>
      )}
      {kind === 'tar' && <path d="M-7 0q2-7 7-6q7 1 7 7q-2 7-7 5q-6 0-7-6z" fill={c} />}
      {kind === 'hb' && (
        <>
          <ellipse cx={0} cy={0} rx={10} ry={7} fill={c} stroke="#991b1b" strokeWidth={1} />
          <ellipse cx={0} cy={0} rx={5} ry={3} fill="#b91c1c" opacity={0.55} />
        </>
      )}
      {kind === 'dust' && (
        <>
          <circle cx={-5} cy={-2} r={2.6} fill={c} />
          <circle cx={3} cy={2} r={3.2} fill={c} />
          <circle cx={7} cy={-4} r={1.8} fill={c} />
        </>
      )}
    </svg>
  );
};

const NOTES: Record<keyof typeof PARTICLES, string> = {
  o2: 'Diperlukan sel untuk respirasi seluler. Berdifusi dari alveolus ke darah.',
  co2: 'Sisa metabolisme sel. Berdifusi dari darah ke alveolus lalu diembuskan.',
  co: 'Gas beracun dari asap rokok/kendaraan; mengikat Hb ±200× lebih kuat dari O₂.',
  tar: 'Zat lengket cokelat-hitam dari asap rokok; menempel di saluran & jaringan paru.',
  hb: 'Protein pengangkut di sel darah merah: Hb + O₂ → HbO₂ (oksihemoglobin).',
  dust: 'Partikel halus polusi udara (PM₂.₅) yang bisa masuk sampai alveolus.',
};

export const LegendCard: React.FC = () => (
  <div className="flex min-h-0 flex-col">
    <header className="flex items-center justify-between px-4 py-3">
      <h2 className="text-sm font-bold text-slate-900">Legenda Partikel</h2>
      <button type="button" title="Tutup" onClick={() => setUi({ legendOpen: false })} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
        <X className="h-4 w-4" />
      </button>
    </header>
    <ul className="lab-scroll space-y-2 overflow-y-auto px-3 pb-3">
      {(Object.keys(PARTICLES) as Array<keyof typeof PARTICLES>).map((k) => (
        <li key={k} className="flex items-start gap-2 rounded-2xl border border-slate-200/80 bg-white/70 p-2.5">
          <Glyph kind={k} />
          <div>
            <div className="text-sm font-bold text-slate-900">
              {PARTICLES[k].label} <span className="font-medium text-slate-500">· {PARTICLES[k].name}</span>
            </div>
            <p className="text-xs leading-snug text-slate-600">{NOTES[k]}</p>
          </div>
        </li>
      ))}
    </ul>
  </div>
);
