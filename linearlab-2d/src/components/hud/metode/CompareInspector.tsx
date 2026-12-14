import React, { useMemo } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { fracTex } from '../../../math/fraction';
import { analyzeSystem } from '../../../math/spldv';
import { eliminationWalk, substitutionWalk } from '../../../math/methodSteps';
import { MethodTab, setLinear } from '../../../store/linearStore';
import { setMethod, useMethod } from '../../../store/methodStore';
import { Section } from '../ui';
import { KatexMath } from '../KatexMath';
import { ELIM_REVEAL, lensOn, useGraphWork } from '../../scenes/metode/metodeLogic';

/* Bandingkan inspector: which methods the student has finished. */

export const CompareInspector: React.FC = () => {
  const st = useMethod((s) => s);
  const work = useGraphWork();
  const a = useMemo(() => analyzeSystem(st.system), [st.system]);
  const progress = useMemo(() => {
    const sw = st.subChoice ? substitutionWalk(st.system, st.subChoice.from, st.subChoice.v) : null;
    const ew = st.elimTarget && st.elimOp ? eliminationWalk(st.system, st.elimTarget, st.k1, st.k2, st.elimOp) : null;
    return [
      { tab: 'grafik' as MethodTab, label: 'Grafik', done: work.allCorrect && (!work.inter || work.inter === 'same' || lensOn(st.lens, work.inter)) },
      { tab: 'substitusi' as MethodTab, label: 'Substitusi', done: !!sw && (!sw.hasTarget || st.subDropped) && st.subShown >= sw.rows.length },
      {
        tab: 'eliminasi' as MethodTab,
        label: 'Eliminasi',
        done: !!ew && ew.type !== 'not-cancelled' && (ew.type !== 'unique' || st.elimShown >= ELIM_REVEAL),
      },
    ];
  }, [st, work]);

  return (
    <Section title="Kemajuanmu">
      <div className="space-y-1.5">
        {progress.map((p) => (
          <button
            key={p.tab}
            type="button"
            onClick={() => setLinear({ methodTab: p.tab })}
            className="flex w-full items-center gap-2 rounded-xl bg-white px-2.5 py-1.5 text-left text-[13px] font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            {p.done ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <Circle className="h-4 w-4 text-slate-300" />}
            Metode {p.label}
            <span className="ml-auto text-[11px] font-medium text-slate-400">{p.done ? 'selesai' : 'buka tab'}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-600">
        Kolom bertanda <b>Kerjamu ✓</b> memakai pilihanmu sendiri; kolom lain berisi contoh otomatis. Semuanya berakhir pada himpunan penyelesaian yang sama
        {a.solution && (
          <>
            {' '}
            <KatexMath tex={`\\{(${fracTex(a.solution.x)},\\;${fracTex(a.solution.y)})\\}`} />
          </>
        )}
        .
      </p>
      <button
        type="button"
        onClick={() => setMethod({ showCompare: true })}
        className="mt-2 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
      >
        Tampilkan ringkasan di kanvas
      </button>
    </Section>
  );
};
