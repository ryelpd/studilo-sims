import React, { useMemo } from 'react';
import { Star } from 'lucide-react';
import { MathStep } from '../../../math/spldv';
import { easiestIsolation, isolationOptions, substitutionWalk } from '../../../math/methodSteps';
import { setMethod, useMethod } from '../../../store/methodStore';
import { Section } from '../ui';
import { KatexMath } from '../KatexMath';

/* 2B inspector: isolation choice + the KaTeX steps revealed so far. */

export const StepList: React.FC<{ steps: MathStep[]; highlightLast?: boolean }> = ({ steps, highlightLast }) => (
  <ol className="space-y-1.5">
    {steps.map((s, i) => {
      const last = highlightLast && i === steps.length - 1;
      return (
        <li key={`${i}-${s.title}`} className={`rounded-xl px-2.5 py-1.5 ring-1 ${last ? 'bg-green-50 ring-green-200' : 'bg-white ring-slate-200'}`}>
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">{s.title}</div>
          <div className="overflow-x-auto overflow-y-hidden text-[14px] text-slate-900">
            <KatexMath tex={s.tex} />
          </div>
          {s.note && <div className="text-[11px] leading-snug text-slate-500">{s.note}</div>}
        </li>
      );
    })}
  </ol>
);

export const SubstitutionInspector: React.FC = () => {
  const system = useMethod((s) => s.system);
  const choice = useMethod((s) => s.subChoice);
  const dropped = useMethod((s) => s.subDropped);
  const shown = useMethod((s) => s.subShown);
  const options = useMemo(() => isolationOptions(system), [system]);
  const easiest = useMemo(() => easiestIsolation(system), [system]);
  const walk = useMemo(() => (choice ? substitutionWalk(system, choice.from, choice.v) : null), [system, choice]);

  const visible = walk ? walk.steps.slice(0, 1 + (dropped || !walk.hasTarget ? 1 : 0) + (dropped || !walk.hasTarget ? shown : 0)) : [];
  const finished = !!walk && (dropped || !walk.hasTarget) && shown >= walk.rows.length;

  return (
    <>
      <Section title="Langkah 1 · Isolasi Variabel">
        <div className="grid grid-cols-1 gap-1.5">
          {options.map((o) => {
            const active = choice?.from === o.from && choice.v === o.v;
            const best = easiest?.from === o.from && easiest.v === o.v;
            return (
              <button
                key={`${o.from}${o.v}`}
                type="button"
                disabled={!o.possible}
                onClick={() => setMethod({ subChoice: { from: o.from, v: o.v }, subDropped: false, subShown: 0, subHint: null })}
                className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-[13px] ring-1 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  active ? 'bg-violet-50 ring-violet-400' : 'bg-white ring-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="w-16 shrink-0 text-[11px] font-bold text-slate-500">
                  {o.v} dari ({o.from})
                </span>
                <span className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden">{o.possible ? <KatexMath tex={o.tex} /> : <span className="text-xs text-slate-400">koefisien 0</span>}</span>
                {best && (
                  <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-green-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    <Star className="h-3 w-3 fill-current" /> mudah
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Section>
      {walk && (
        <Section title="Langkah Penyelesaian">
          <StepList steps={visible} highlightLast={finished} />
          {!finished && (
            <p className="mt-2 text-[11px] leading-snug text-slate-500">
              {walk.hasTarget && !dropped
                ? `Seret blok ungu ke ubin ${walk.v} pada Persamaan ${walk.targetNo} di kanvas.`
                : 'Tekan Langkah Berikutnya untuk baris berikutnya.'}
            </p>
          )}
        </Section>
      )}
    </>
  );
};
