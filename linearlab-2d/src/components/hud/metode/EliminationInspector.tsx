import React, { useMemo } from 'react';
import { Minus, Plus } from 'lucide-react';
import { eqTexFrac, scaleEq } from '../../../math/spldv';
import { eliminationWalk, stepMultiplier, suggestElimination, targetCoefs } from '../../../math/methodSteps';
import { fracTex } from '../../../math/fraction';
import { setElimOp, setElimSetup, useMethod } from '../../../store/methodStore';
import { Chip, Section, StatusBadge } from '../ui';
import { KatexMath } from '../KatexMath';
import { ELIM_REVEAL } from '../../scenes/metode/metodeLogic';
import { StepList } from './SubstitutionInspector';

/* 2C inspector: target, multipliers, operation and the elimination steps. */

const MultRow: React.FC<{ label: string; value: number; onChange: (k: number) => void }> = ({ label, value, onChange }) => (
  <div className="flex items-center gap-2">
    <span className="w-20 text-xs font-semibold text-slate-600">{label}</span>
    <button type="button" aria-label={`Kurangi ${label}`} onClick={() => onChange(stepMultiplier(value, -1))} className="rounded-lg bg-amber-50 p-1.5 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100">
      <Minus className="h-3.5 w-3.5" />
    </button>
    <span className="w-12 text-center text-sm font-bold tabular-nums text-amber-800">×{value}</span>
    <button type="button" aria-label={`Tambah ${label}`} onClick={() => onChange(stepMultiplier(value, 1))} className="rounded-lg bg-amber-50 p-1.5 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100">
      <Plus className="h-3.5 w-3.5" />
    </button>
  </div>
);

export const EliminationInspector: React.FC = () => {
  const system = useMethod((s) => s.system);
  const target = useMethod((s) => s.elimTarget);
  const k1 = useMethod((s) => s.k1);
  const k2 = useMethod((s) => s.k2);
  const op = useMethod((s) => s.elimOp);
  const shown = useMethod((s) => s.elimShown);
  const rel = useMemo(() => (target ? targetCoefs(system, target, k1, k2) : null), [system, target, k1, k2]);
  const walk = useMemo(() => (target && op ? eliminationWalk(system, target, k1, k2, op) : null), [system, target, k1, k2, op]);
  const sug = useMemo(() => suggestElimination(system, target ?? undefined), [system, target]);
  const e1 = scaleEq(system.eq1, k1);
  const e2 = scaleEq(system.eq2, k2);

  const steps = walk ? (walk.type === 'unique' ? walk.steps.slice(0, 2 + shown) : walk.steps) : [];
  const finished = !!walk && walk.type !== 'not-cancelled' && (walk.type !== 'unique' || shown >= ELIM_REVEAL);

  return (
    <>
      <Section title="Langkah 1 · Variabel Target">
        <div className="flex gap-1.5">
          {(['x', 'y'] as const).map((v) => (
            <Chip key={v} active={target === v} color="#0f172a" onClick={() => setElimSetup({ elimTarget: v })}>
              Hilangkan <i className="font-bold">{v}</i>
            </Chip>
          ))}
        </div>
      </Section>
      <Section title="Langkah 2 · Samakan Koefisien" accent="#d97706">
        <div className="space-y-1.5">
          <MultRow label="Pers. 1 · k₁" value={k1} onChange={(k) => setElimSetup({ k1: k })} />
          <MultRow label="Pers. 2 · k₂" value={k2} onChange={(k) => setElimSetup({ k2: k })} />
        </div>
        <div className="mt-2 rounded-xl bg-slate-50 px-2.5 py-1.5 text-[13px] text-slate-800">
          <KatexMath tex={`\\begin{aligned}${eqTexFrac(e1.a, e1.b, e1.c)} &\\;(1)\\times${k1}\\\\ ${eqTexFrac(e2.a, e2.b, e2.c)} &\\;(2)\\times${k2}\\end{aligned}`} />
        </div>
        {target && rel && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusBadge tone={rel.relation === 'different' ? 'warn' : 'good'}>
              {rel.relation === 'equal' ? 'Koefisien sama' : rel.relation === 'opposite' ? 'Koefisien berlawanan' : 'Belum sama'}
            </StatusBadge>
            <KatexMath className="text-sm" tex={`${fracTex(rel.t1)}${target}\\;\\text{dan}\\;${fracTex(rel.t2)}${target}`} />
          </div>
        )}
        {target && rel?.relation === 'different' && sug && sug.target === target && (
          <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
            Petunjuk: KPK koefisien {target} dapat dicapai dengan ×{sug.k1} dan ×{sug.k2}.
          </p>
        )}
      </Section>
      <Section title="Langkah 3 · Jumlahkan / Kurangkan">
        <div className="flex gap-1.5">
          <Chip active={op === '+'} color="#0f172a" disabled={!target} onClick={() => setElimOp('+')}>
            + Jumlahkan
          </Chip>
          <Chip active={op === '-'} color="#0f172a" disabled={!target} onClick={() => setElimOp('-')}>
            − Kurangkan
          </Chip>
        </div>
        {steps.length > 0 && (
          <div className="mt-2">
            <StepList steps={steps} highlightLast={finished && walk?.type === 'unique'} />
          </div>
        )}
      </Section>
    </>
  );
};
