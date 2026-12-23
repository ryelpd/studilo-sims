import React, { useRef, useState } from 'react';
import { Eraser, Hash, PencilLine } from 'lucide-react';
import { PAD_RATIO, clearPad, pad, strokeD, type PadId } from '../../store/padStore';
import { numberWord } from '../../math/belasan';
import { sayText } from '../../math/speech';
import { N } from './ui';

/** Papan Tulis Jari 0–20: write with a finger over a dotted guide, or pick a big number card. */
export const PadCard: React.FC<{ id: PadId; guide: number | null; title?: string; onPick?: (n: number) => void; picked?: number | null }> = ({ id, guide, title = 'Papan Tulis Jari', onPick, picked }) => {
  const strokes = pad.use((s) => s[id]);
  const [mode, setMode] = useState<'tulis' | 'kartu'>('tulis');
  const [local, setLocal] = useState<number | null>(null);
  const box = useRef<SVGSVGElement>(null);
  const pid = useRef<number | null>(null);
  const VW = 280;
  const VH = VW * PAD_RATIO;
  const at = (e: React.PointerEvent): [number, number] => {
    const r = box.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  const end = (e: React.PointerEvent) => {
    if (pid.current === e.pointerId) pid.current = null;
  };
  const chosen = picked !== undefined ? picked : local;
  const pick = (n: number) => {
    setLocal(n);
    if (onPick) onPick(n);
    else sayText(numberWord(n));
  };
  return (
    <section className="border-t border-slate-200 pt-1">
      <header className="flex items-center justify-between">
        <h3 className="font-hand text-[21px] font-bold leading-none text-slate-900">{title}</h3>
        <div className="-mr-2 flex">
          {mode === 'tulis' && (
            <button type="button" title="Hapus tulisan" aria-label="Hapus tulisan" disabled={!strokes.length} onClick={() => clearPad(id)} className="flex h-16 w-14 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 disabled:opacity-30">
              <Eraser className="h-5 w-5" />
            </button>
          )}
          <button type="button" title={mode === 'tulis' ? 'Pilih kartu angka' : 'Tulis dengan jari'} aria-label={mode === 'tulis' ? 'Pilih kartu angka' : 'Tulis dengan jari'} onClick={() => setMode(mode === 'tulis' ? 'kartu' : 'tulis')} className="flex h-16 w-14 items-center justify-center rounded-full text-[var(--mod)] hover:bg-slate-100">
            {mode === 'tulis' ? <Hash className="h-5 w-5" /> : <PencilLine className="h-5 w-5" />}
          </button>
        </div>
      </header>
      {mode === 'tulis' ? (
        <svg
          ref={box}
          viewBox={`0 0 ${VW} ${VH}`}
          aria-label="Papan Tulis Jari: tulis angkanya dengan jarimu"
          className="block w-full cursor-crosshair touch-none select-none rounded-[8px] bg-[#fbfbfa] ring-1 ring-inset ring-slate-200"
          onPointerDown={(e) => {
            if (pid.current !== null) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            pid.current = e.pointerId;
            pad.set({ [id]: [...strokes, [at(e)]] });
          }}
          onPointerMove={(e) => {
            if (pid.current !== e.pointerId) return;
            const all = pad.get()[id];
            pad.set({ [id]: [...all.slice(0, -1), [...all[all.length - 1], at(e)]] });
          }}
          onPointerUp={end}
          onPointerCancel={end}
        >
          <path d={`M 12 ${VH * 0.17} H ${VW - 12} M 12 ${VH * 0.83} H ${VW - 12}`} stroke="#8fadd9" strokeOpacity={0.55} strokeWidth={1.2} />
          <path d={`M 12 ${VH * 0.5} H ${VW - 12}`} stroke="#8fadd9" strokeOpacity={0.45} strokeWidth={1.2} strokeDasharray="6 6" />
          {guide !== null && (
            <text x={VW / 2} y={VH * 0.83} textAnchor="middle" fontSize={(VH * 0.66) / 0.715} fontWeight={600} letterSpacing={8} fill="#efeeec" stroke="#a3a09a" strokeWidth={2} strokeDasharray="0.1 6" strokeLinecap="round">
              {guide}
            </text>
          )}
          {strokes.map((s, i) => (
            <path key={i} d={strokeD(s, VW, VH)} fill="none" stroke="#26477d" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </svg>
      ) : (
        <div className="grid grid-cols-4 gap-1">
          {Array.from({ length: 21 }, (_, n) => (
            <button key={n} type="button" onClick={() => pick(n)} className={`flex h-16 items-center justify-center rounded-[8px] text-[26px] ring-1 ring-inset transition ${chosen === n ? 'bg-[var(--mod-tint)] ring-2 ring-[var(--mod)]' : 'bg-white ring-slate-200 hover:bg-slate-50'}`}>
              <N n={n} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
