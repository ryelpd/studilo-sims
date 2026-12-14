import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Frac, ONE, abs, eq as fEq, isZero } from '../../../math/fraction';
import { ElimOp, ScaledEq, Var, analyzeSystem, eqTex, scaleEq } from '../../../math/spldv';
import { TilePart, TileTok, TileTone, eliminationWalk, fracParts, pointLabel, stepMultiplier, targetCoefs } from '../../../math/methodSteps';
import { useLinear } from '../../../store/linearStore';
import { setElimOp, setElimSetup, useMethod } from '../../../store/methodStore';
import { KatexMath } from '../../hud/KatexMath';
import { workRect } from './layout';
import { Banner, FitBox, RowLabel, TONES, Tile } from './Tiles';
import { ELIM_REVEAL, metodeNextStep } from './metodeLogic';

/* ============================================================================
 * 2C — Multiplier & Combine Lab: ×k steppers, column (bersusun) + / − with a
 * horizontal rule and a cancel-out animation of the target column.
 * ========================================================================== */

type Col = 'x' | 'op' | 'y' | 'eq' | 'c';
type Phase = 'setup' | 'rule' | 'result' | 'strike' | 'done';
const PHASES: Phase[] = ['setup', 'rule', 'result', 'strike', 'done'];
const atLeast = (p: Phase, q: Phase) => PHASES.indexOf(p) >= PHASES.indexOf(q);

function termParts(coef: Frac, v: string, signed: boolean): TilePart[] {
  const c = signed ? coef : abs(coef);
  if (isZero(c)) return ['0', v];
  if (fEq(abs(c), ONE)) return c.n < 0 ? ['−', v] : [v];
  return [...fracParts(c), v];
}

/** Column cells of a·x + b·y = c (`keepZero` keeps a 0·v term visible). */
function rowCells(e: ScaledEq, key: string, tone: TileTone, keepZero?: Var): Partial<Record<Col, TileTok>> {
  const cells: Partial<Record<Col, TileTok>> = {};
  const hasX = !isZero(e.a) || keepZero === 'x';
  if (hasX) cells.x = { key: `${key}-x`, kind: 'term', parts: termParts(e.a, 'x', true), tone };
  if (!isZero(e.b) || keepZero === 'y') {
    if (hasX) cells.op = { key: `${key}-op`, kind: 'op', parts: [e.b.n < 0 ? '−' : '+'], tone: 'ink' };
    cells.y = { key: `${key}-y`, kind: 'term', parts: termParts(e.b, 'y', !hasX), tone };
  }
  if (!cells.x && !cells.y) cells.x = { key: `${key}-x`, kind: 'num', parts: ['0'], tone };
  cells.eq = { key: `${key}-eq`, kind: 'eq', parts: ['='], tone: 'ink' };
  cells.c = { key: `${key}-c`, kind: 'num', parts: fracParts(e.c), tone: tone === 'eq1' || tone === 'eq2' ? 'ink' : tone };
  return cells;
}

const COLS: Col[] = ['x', 'op', 'y', 'eq', 'c'];

export const EliminationBoard: React.FC = () => {
  const system = useMethod((s) => s.system);
  const target = useMethod((s) => s.elimTarget);
  const k1 = useMethod((s) => s.k1);
  const k2 = useMethod((s) => s.k2);
  const op = useMethod((s) => s.elimOp);
  const nonce = useMethod((s) => s.elimNonce);
  const shown = useMethod((s) => s.elimShown);
  const plane = useLinear((s) => s.plane);
  const showHud = useLinear((s) => s.showHud);
  const rect = workRect(plane, showHud);

  const [phase, setPhase] = useState<Phase>('setup');
  useEffect(() => {
    if (!op) {
      setPhase('setup');
      return;
    }
    setPhase('rule');
    const ts = [setTimeout(() => setPhase('result'), 380), setTimeout(() => setPhase('strike'), 1000), setTimeout(() => setPhase('done'), 1900)];
    return () => ts.forEach(clearTimeout);
  }, [op, nonce]);

  const type = useMemo(() => analyzeSystem(system).type, [system]);
  const e1 = useMemo(() => scaleEq(system.eq1, k1), [system, k1]);
  const e2 = useMemo(() => scaleEq(system.eq2, k2), [system, k2]);
  const walk = useMemo(() => (op && target ? eliminationWalk(system, target, k1, k2, op) : null), [system, target, k1, k2, op]);
  const rel = useMemo(() => (target ? targetCoefs(system, target, k1, k2) : null), [system, target, k1, k2]);

  if (type === 'degenerate') {
    return (
      <FitBox rect={rect}>
        <Banner tone="warn" text="Salah satu persamaan memiliki a = b = 0, jadi bukan persamaan linear. Ubah SPLDV di Inspektor." />
      </FitBox>
    );
  }

  const cancelled = !!walk && walk.r.cancelled;
  const r1 = rowCells(e1, 'r1', 'eq1', target ?? undefined);
  const r2 = rowCells(e2, 'r2', 'eq2', target ?? undefined);
  const collapsed = cancelled && phase === 'done';
  // after the collapse only the remaining variable is shown (as 0·v when it vanished too)
  const keepGone = !!walk && isZero(walk.keep === 'x' ? walk.r.combined.a : walk.r.combined.b);
  const res = walk ? rowCells(walk.r.combined, 'res', 'ink', collapsed ? (keepGone ? walk.keep : undefined) : target ?? undefined) : null;

  /* ----------------------------------------------------------- feedback */
  let banner: { step: string; text: string; tone: 'info' | 'warn' | 'good' };
  if (!target) banner = { step: 'Langkah 1', text: 'Pilih variabel yang ingin dihilangkan (dieliminasi): x atau y.', tone: 'info' };
  else if (!op || !walk || phase !== 'done') {
    const t1 = rel ? fmtCoef(rel.t1) : '';
    const t2 = rel ? fmtCoef(rel.t2) : '';
    banner =
      rel?.relation === 'equal'
        ? { step: 'Langkah 3', text: `Koefisien ${target} sudah SAMA (${t1} dan ${t2}) ✓ Pilih + atau − agar ${target} hilang.`, tone: 'good' }
        : rel?.relation === 'opposite'
          ? { step: 'Langkah 3', text: `Koefisien ${target} BERLAWANAN (${t1} dan ${t2}) ✓ Pilih + atau − agar ${target} hilang.`, tone: 'good' }
          : { step: 'Langkah 2', text: `Koefisien ${target}: ${t1} dan ${t2} — belum sama. Ubah pengali ×k₁ dan ×k₂.`, tone: 'info' };
  } else if (walk.type === 'not-cancelled') {
    banner = {
      step: 'Coba lagi',
      tone: 'warn',
      text:
        rel?.relation === 'equal'
          ? `${target} tidak hilang: koefisiennya sama, jadi harus DIKURANGKAN (−).`
          : rel?.relation === 'opposite'
            ? `${target} tidak hilang: koefisiennya berlawanan, jadi harus DIJUMLAHKAN (+).`
            : `${target} tidak hilang karena koefisiennya belum sama. Samakan dulu dengan pengali.`,
    };
  } else if (walk.type === 'unique') {
    banner =
      shown >= ELIM_REVEAL && walk.solution
        ? { step: 'Hasil', text: `Selesai! Himpunan penyelesaian {${pointLabel(walk.solution)}}.`, tone: 'good' }
        : { step: 'Langkah 4', text: `${target} tereliminasi, tersisa ${walk.keep}. Tekan Langkah Berikutnya untuk menyelesaikan.`, tone: 'good' };
  } else {
    banner = {
      step: 'Hasil',
      tone: walk.type === 'infinite' ? 'good' : 'warn',
      text: walk.type === 'infinite' ? 'Kedua variabel hilang dan 0 = 0 (selalu benar): tak berhingga banyaknya penyelesaian.' : 'Kedua variabel hilang dan hasilnya mustahil: tidak ada penyelesaian.',
    };
  }

  const ringFor = (col: Col): string | undefined => {
    if (!target || col !== target) return undefined;
    return rel?.relation === 'different' ? '#f59e0b' : '#16a34a';
  };
  const struck = cancelled && atLeast(phase, 'strike');

  const cell = (tok: TileTok | undefined, col: Col, row: 'r1' | 'r2' | 'res') => {
    if (!tok) return <div key={`${row}-${col}`} />;
    const isTarget = target === col && tok.kind === 'term';
    const strikeIt = isTarget && struck;
    return (
      <div key={`${row}-${col}`} className="relative flex justify-center">
        <Tile
          tok={row === 'res' && isTarget && walk && !cancelled ? { ...tok, tone: 'warn' } : tok}
          ring={row !== 'res' ? ringFor(col) : undefined}
          style={{ opacity: strikeIt ? 0.45 : 1, transition: 'opacity 400ms' }}
        />
        {isTarget && cancelled && (
          <span
            className="pointer-events-none absolute left-[-0.2em] right-[-0.2em] top-1/2 h-[0.16em] origin-left rounded-full bg-red-600"
            style={{ transform: `translateY(-50%) rotate(-14deg) scaleX(${strikeIt ? 1 : 0})`, transition: 'transform 420ms cubic-bezier(.2,.8,.2,1)' }}
          />
        )}
      </div>
    );
  };

  return (
    <FitBox rect={rect}>
      <div className="flex flex-col items-start gap-[0.55em] pt-[0.4em]">
        <Banner step={banner.step} text={banner.text} tone={banner.tone} />

        {/* target picker + original system */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-[0.4em] text-[0.6em] font-semibold text-slate-600">
          <span>Hilangkan:</span>
          {(['x', 'y'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setElimSetup({ elimTarget: v })}
              className={`h-[1.9em] min-w-[2.4em] rounded-[0.5em] px-[0.6em] text-[1.15em] font-bold italic transition ${
                target === v ? 'bg-slate-900 text-white shadow' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
              } ${!target ? 'metode-target' : ''}`}
            >
              {v}
            </button>
          ))}
          <span className="ml-[0.8em] text-slate-400">Asal:</span>
          <KatexMath tex={`${eqTex(system.eq1)}\\;(1),\\quad ${eqTex(system.eq2)}\\;(2)`} className="text-slate-500" />
        </div>

        {/* column arithmetic */}
        <div
          className="grid items-center gap-x-[0.3em] gap-y-[0.35em]"
          style={{ gridTemplateColumns: 'auto 2.2em auto auto auto auto auto auto' }}
        >
          {/* row 1 */}
          <RowLabel text="Persamaan 1" color="#2563eb" />
          <div />
          {COLS.map((c) => cell(r1[c], c, 'r1'))}
          <Stepper value={k1} onChange={(k) => setElimSetup({ k1: k })} label="k₁" />

          {/* row 2 with the operation */}
          <RowLabel text="Persamaan 2" color="#ea580c" />
          <OpPicker op={op} disabled={!target} onPick={setElimOp} />
          {COLS.map((c) => cell(r2[c], c, 'r2'))}
          <Stepper value={k2} onChange={(k) => setElimSetup({ k2: k })} label="k₂" />

          {/* horizontal rule */}
          <div />
          <div className="col-span-6 h-[0.16em] origin-left rounded-full bg-slate-800" style={{ transform: `scaleX(${op && atLeast(phase, 'rule') ? 1 : 0})`, transition: 'transform 380ms cubic-bezier(.2,.8,.2,1)' }} />
          <div />

          {/* result */}
          {res && atLeast(phase, 'result') ? (
            <>
              <RowLabel text={op === '+' ? 'Jumlah' : 'Selisih'} color="#475569" />
              <div className="flex justify-center text-[1.1em] font-bold text-slate-500">{op === '+' ? '+' : '−'}</div>
              {COLS.map((c) => {
                if (collapsed && c === target) {
                  return (
                    <div key={`ghost-${c}`} className="flex justify-center" style={{ animation: 'metode-collapse 600ms ease forwards' }}>
                      <Tile tok={{ kind: 'term', parts: ['0', c], tone: 'warn' }} />
                    </div>
                  );
                }
                if (collapsed && c === 'op' && target === 'x') return <div key="res-op" />;
                return <div key={`res-${c}`} className="metode-rise">{cell(res[c], c, 'res')}</div>;
              })}
              <div />
            </>
          ) : (
            <div className="col-span-8 h-[1.9em]" />
          )}
        </div>

        {/* solve + back substitution */}
        {walk && phase === 'done' && walk.type !== 'not-cancelled' && (
          <div className="flex flex-col gap-[0.35em]">
            {(walk.type === 'unique' ? walk.steps.slice(2, 2 + shown) : walk.steps.slice(2)).map((s, i) => (
              <div key={s.title} className="metode-rise flex items-center gap-[0.5em]">
                <RowLabel text={walk.type !== 'unique' ? 'Kesimpulan' : i === 0 ? `Nilai ${walk.keep}` : i === 1 ? 'Substitusi' : 'HP'} color={i === 2 ? '#15803d' : walk.type === 'none' ? '#dc2626' : '#16a34a'} />
                <div
                  className={`whitespace-nowrap rounded-[0.5em] px-[0.6em] py-[0.25em] text-[0.85em] ${i === 2 ? 'metode-glow bg-green-50 text-green-800 ring-1 ring-green-200' : 'bg-white text-slate-800 ring-1 ring-slate-200'}`}
                >
                  <KatexMath tex={s.tex} />
                </div>
              </div>
            ))}
          </div>
        )}

        {walk && phase === 'done' && walk.type === 'unique' && shown < ELIM_REVEAL && (
          <button
            type="button"
            onClick={metodeNextStep}
            className="pointer-events-auto ml-[12.4em] rounded-full bg-slate-900 px-[0.9em] py-[0.35em] text-[0.55em] font-bold text-white shadow hover:bg-slate-800"
          >
            Langkah Berikutnya ▸
          </button>
        )}
      </div>
    </FitBox>
  );
};

function fmtCoef(f: Frac): string {
  return f.d === 1 ? `${f.n < 0 ? '−' : ''}${Math.abs(f.n)}` : `${f.n < 0 ? '−' : ''}${Math.abs(f.n)}/${f.d}`;
}

const Stepper: React.FC<{ value: number; onChange: (k: number) => void; label: string }> = ({ value, onChange, label }) => {
  const t = TONES.mult;
  return (
    <div className="pointer-events-auto ml-[0.6em] flex items-center gap-[0.15em] rounded-[0.55em] p-[0.12em]" style={{ background: t.bg, boxShadow: `inset 0 -0.12em 0 ${t.edge}` }}>
      <button
        type="button"
        aria-label={`Kurangi ${label}`}
        onClick={() => onChange(stepMultiplier(value, -1))}
        className="flex h-[1.5em] w-[1.5em] items-center justify-center rounded-[0.4em] bg-white text-amber-700 shadow-sm hover:bg-amber-100"
      >
        <Minus className="h-[0.8em] w-[0.8em]" />
      </button>
      <span key={value} className="metode-pop min-w-[2.2em] text-center font-bold tabular-nums" style={{ color: t.fg }}>
        ×{value < 0 ? `(−${Math.abs(value)})` : value}
      </span>
      <button
        type="button"
        aria-label={`Tambah ${label}`}
        onClick={() => onChange(stepMultiplier(value, 1))}
        className="flex h-[1.5em] w-[1.5em] items-center justify-center rounded-[0.4em] bg-white text-amber-700 shadow-sm hover:bg-amber-100"
      >
        <Plus className="h-[0.8em] w-[0.8em]" />
      </button>
    </div>
  );
};

const OpPicker: React.FC<{ op: ElimOp | null; disabled: boolean; onPick: (op: ElimOp) => void }> = ({ op, disabled, onPick }) => (
  <div className="pointer-events-auto flex flex-col items-center gap-[0.12em]">
    {(['+', '-'] as const).map((o) => (
      <button
        key={o}
        type="button"
        disabled={disabled}
        title={o === '+' ? 'Jumlahkan bersusun' : 'Kurangkan bersusun'}
        onClick={() => onPick(o)}
        className={`flex h-[1.05em] w-[1.9em] items-center justify-center rounded-[0.35em] text-[0.95em] font-black leading-none transition disabled:opacity-30 ${
          op === o ? 'bg-slate-900 text-white shadow' : 'bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-100'
        }`}
      >
        {o === '+' ? '+' : '−'}
      </button>
    ))}
  </div>
);
