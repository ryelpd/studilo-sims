import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, LineChart, Replace, Sigma } from 'lucide-react';
import { eq as fEq, fracTex, toNumber } from '../../../math/fraction';
import { analyzeSystem, eqText } from '../../../math/spldv';
import { MethodId, compareSummaries, eliminationWalk, pointLabel, substitutionWalk } from '../../../math/methodSteps';
import { setLinear, useLinear } from '../../../store/linearStore';
import { setMethod, useMethod } from '../../../store/methodStore';
import { COLORS, PlaneLine, SolutionDot } from '../../canvas/planeParts';
import { KatexMath } from '../../hud/KatexMath';
import { workRect } from './layout';
import { ELIM_REVEAL, frameGraph, lensOn, systemFramePoints, useGraphWork } from './metodeLogic';

/* ============================================================================
 * Bandingkan — the shared graph behind a wide floating card with the three
 * methods side by side, all ending in the same solution set.
 * ========================================================================== */

export const CompareLines: React.FC = () => {
  const system = useMethod((s) => s.system);
  const showLabels = useLinear((s) => s.showLabels);
  const a = useMemo(() => analyzeSystem(system), [system]);
  const coincident = a.type === 'infinite';
  return (
    <g>
      <PlaneLine eq={system.eq1} color={COLORS.eq1} label={showLabels ? `(1) ${eqText(system.eq1)}` : undefined} labelAt={0.85} width={coincident ? 7 : 3.5} />
      <PlaneLine eq={system.eq2} color={COLORS.eq2} label={showLabels ? `(2) ${eqText(system.eq2)}` : undefined} labelAt={0.15} dashed={coincident} />
      {a.solution && <SolutionDot x={toNumber(a.solution.x)} y={toNumber(a.solution.y)} label={showLabels ? pointLabel(a.solution) : undefined} />}
    </g>
  );
};

const META: Record<MethodId, { label: string; icon: React.ReactNode; color: string }> = {
  grafik: { label: 'Metode Grafik', icon: <LineChart className="h-4 w-4" />, color: '#0ea5e9' },
  substitusi: { label: 'Metode Substitusi', icon: <Replace className="h-4 w-4" />, color: '#7c3aed' },
  eliminasi: { label: 'Metode Eliminasi', icon: <Sigma className="h-4 w-4" />, color: '#d97706' },
};

export const CompareCard: React.FC = () => {
  const st = useMethod((s) => s);
  const plane = useLinear((s) => s.plane);
  const showHud = useLinear((s) => s.showHud);
  const resetNonce = useLinear((s) => s.resetNonce);
  const work = useGraphWork();
  const rect = workRect(plane, showHud);
  const open = st.showCompare;
  const card = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(0);

  const summaries = useMemo(() => {
    const sw = st.subChoice ? substitutionWalk(st.system, st.subChoice.from, st.subChoice.v) : null;
    const subDone = !!sw && (!sw.hasTarget || st.subDropped) && st.subShown >= sw.rows.length;
    const ew = st.elimTarget && st.elimOp ? eliminationWalk(st.system, st.elimTarget, st.k1, st.k2, st.elimOp) : null;
    const elimDone = !!ew && ew.type !== 'not-cancelled' && (ew.type !== 'unique' || st.elimShown >= ELIM_REVEAL);
    const graphDone = work.allCorrect && (work.inter === 'same' || !work.inter || lensOn(st.lens, work.inter));
    return compareSummaries(st.system, {
      graphDone,
      sub: st.subChoice,
      subDone,
      elim: st.elimTarget && st.elimOp ? { target: st.elimTarget, k1: st.k1, k2: st.k2, op: st.elimOp } : null,
      elimDone,
    });
  }, [st, work]);

  const a = useMemo(() => analyzeSystem(st.system), [st.system]);
  const agree = summaries.every((m) => m.type === a.type && (!a.solution || (m.solution && fEq(m.solution.x, a.solution.x) && fEq(m.solution.y, a.solution.y))));

  useLayoutEffect(() => {
    const el = card.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCardH(el.offsetHeight));
    ro.observe(el);
    setCardH(el.offsetHeight);
    return () => ro.disconnect();
  }, [open]);

  // frame the graph into the space above the card
  useEffect(() => {
    const t = setTimeout(() => {
      const h = Math.max(140, rect.h - cardH - 16);
      frameGraph(systemFramePoints(st.system), { y: rect.y, h });
    }, 60);
    return () => clearTimeout(t);
  }, [st.system, cardH, rect.h, rect.y, rect.w, resetNonce]);

  const width = Math.min(rect.w, 1120);
  const left = rect.x + (rect.w - width) / 2;
  const maxH = Math.max(180, rect.h * 0.66);

  if (!open) {
    return (
      <div ref={card} className="absolute flex justify-center" style={{ left, width, top: rect.y + rect.h - 44 }}>
        <button
          type="button"
          onClick={() => setMethod({ showCompare: true })}
          className="frosted-hud pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-slate-800"
        >
          <ChevronUp className="h-4 w-4" /> Tampilkan Ringkasan 3 Metode
        </button>
      </div>
    );
  }

  const hp = a.solution ? `\\{(${fracTex(a.solution.x)},\\;${fracTex(a.solution.y)})\\}` : null;

  return (
    <div
      ref={card}
      data-hud
      className="frosted-hud metode-rise pointer-events-auto absolute flex flex-col overflow-hidden rounded-3xl"
      style={{ left, width, bottom: plane.h - (rect.y + rect.h), maxHeight: maxH }}
    >
      <header className="flex items-center gap-3 border-b border-slate-200/70 px-4 py-2.5">
        <h2 className="text-sm font-bold text-slate-900">Bandingkan 3 Metode</h2>
        <span className="text-xs font-medium text-slate-500">SPLDV yang sama, tiga cara, satu jawaban.</span>
        <button
          type="button"
          onClick={() => setMethod({ showCompare: false })}
          className="ml-auto flex items-center gap-1 rounded-xl px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          title="Kecilkan ringkasan untuk melihat grafik"
        >
          <ChevronDown className="h-4 w-4" /> Kecilkan
        </button>
      </header>
      <div className="lab-scroll grid min-h-0 flex-1 gap-3 overflow-y-auto p-3" style={{ gridTemplateColumns: width < 640 ? '1fr' : 'repeat(3, minmax(0, 1fr))' }}>
        {summaries.map((m) => {
          const meta = META[m.id];
          return (
            <section key={m.id} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white/80">
              <button
                type="button"
                onClick={() => setLinear({ methodTab: m.id })}
                className="flex items-center gap-2 rounded-t-2xl px-3 py-2 text-left text-white"
                style={{ background: meta.color }}
                title={`Buka tab ${meta.label}`}
              >
                {meta.icon}
                <span className="text-[13px] font-bold">{meta.label}</span>
                <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${m.mine ? 'bg-white text-green-700' : 'bg-white/25 text-white'}`}>
                  {m.mine ? 'Kerjamu ✓' : 'Contoh otomatis'}
                </span>
              </button>
              <ol className="flex-1 space-y-1.5 px-3 py-2">
                {m.steps.map((s, i) => (
                  <li key={i} className="min-w-0">
                    <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">{s.title}</div>
                    <div className="overflow-x-auto overflow-y-hidden text-[13px] text-slate-800">
                      <KatexMath tex={s.tex} />
                    </div>
                    {s.note && <div className="text-[11px] text-slate-500">{s.note}</div>}
                  </li>
                ))}
              </ol>
              <div className={`mx-3 mb-3 flex items-center gap-2 rounded-xl px-3 py-1.5 text-[13px] font-semibold ring-1 ${agree ? 'bg-green-50 text-green-800 ring-green-200' : 'bg-amber-50 text-amber-800 ring-amber-200'}`}>
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {m.solution ? <KatexMath tex={`HP = \\{(${fracTex(m.solution.x)},\\;${fracTex(m.solution.y)})\\}`} /> : m.type === 'infinite' ? 'Tak berhingga' : m.type === 'none' ? 'Tidak ada penyelesaian' : '—'}
              </div>
            </section>
          );
        })}
      </div>
      <footer className="flex items-center justify-center gap-2 border-t border-slate-200/70 bg-green-50/80 px-4 py-2 text-sm font-bold text-green-800">
        <CheckCircle2 className="h-5 w-5" />
        {a.type === 'unique' && hp ? (
          <span className="flex items-center gap-1.5">
            Ketiga metode menghasilkan himpunan penyelesaian yang sama: <KatexMath tex={`HP = ${hp}`} />
          </span>
        ) : a.type === 'infinite' ? (
          'Ketiga metode sepakat: tak berhingga banyaknya penyelesaian (garis berimpit).'
        ) : a.type === 'none' ? (
          'Ketiga metode sepakat: tidak ada penyelesaian (garis sejajar).'
        ) : (
          'Sistem belum valid.'
        )}
      </footer>
    </div>
  );
};
