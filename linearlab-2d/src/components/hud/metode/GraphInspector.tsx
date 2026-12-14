import React, { useMemo, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { eq as fEq, formatNum, fracTex, toNumber } from '../../../math/fraction';
import { analyzeSystem, eqTex } from '../../../math/spldv';
import { AnswerStatus, PointSpec, fracLabel } from '../../../math/methodSteps';
import { setGraphInput, setMethod, useMethod } from '../../../store/methodStore';
import { COLORS } from '../../canvas/planeParts';
import { Section, StatusBadge } from '../ui';
import { KatexMath } from '../KatexMath';
import { centerOnIntersection, lensOn, useGraphWork } from '../../scenes/metode/metodeLogic';

/* 2A inspector: the intercept table (typed answers with feedback) + lens readout. */

const STATUS_STYLE: Record<AnswerStatus, string> = {
  empty: 'border-slate-200 bg-white',
  invalid: 'border-amber-300 bg-amber-50',
  exact: 'border-green-400 bg-green-50',
  approx: 'border-green-400 bg-green-50',
  wrong: 'border-red-400 bg-red-50',
};

const AnswerInput: React.FC<{ eq: 0 | 1; pt: 0 | 1; spec: PointSpec; status: AnswerStatus }> = ({ eq, pt, spec, status }) => {
  const value = useMethod((s) => s.graphInputs[eq][pt]);
  const [focus, setFocus] = useState(false);
  const shown: AnswerStatus = focus && status !== 'exact' ? 'empty' : status;
  return (
    <input
      aria-label={`${spec.ask} untuk ${spec.title}`}
      inputMode="decimal"
      value={value}
      placeholder="?"
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      onChange={(e) => setGraphInput(eq, pt, e.target.value)}
      className={`w-full rounded-lg border px-2 py-1 text-right text-sm font-bold tabular-nums text-slate-800 outline-none focus:ring-2 focus:ring-sky-100 ${STATUS_STYLE[shown]}`}
    />
  );
};

const EqTable: React.FC<{ i: 0 | 1 }> = ({ i }) => {
  const system = useMethod((s) => s.system);
  const work = useGraphWork();
  const q = work.eqs[i];
  const e = i === 0 ? system.eq1 : system.eq2;
  const color = i === 0 ? COLORS.eq1 : COLORS.eq2;
  return (
    <Section title={`Persamaan ${i + 1}`} accent={color} right={<KatexMath tex={eqTex(e)} className="text-sm text-slate-800" />}>
      {!q.specs ? (
        <p className="text-xs text-red-600">a = b = 0: ini bukan persamaan garis.</p>
      ) : (
        <div className="space-y-2">
          {q.specs.map((s, j) => {
            const c = q.checks[j];
            return (
              <div key={j}>
                <div className="mb-1 text-[11px] font-semibold text-slate-500">{s.title}</div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-bold italic text-slate-600">x =</span>
                  {s.fixed === 'x' ? (
                    <span className="w-20 rounded-lg bg-slate-100 px-2 py-1 text-right font-bold tabular-nums text-slate-600">{fracLabel(s.fixedVal)}</span>
                  ) : (
                    <div className="w-24">
                      <AnswerInput eq={i} pt={j as 0 | 1} spec={s} status={c.status} />
                    </div>
                  )}
                  <span className="font-bold italic text-slate-600">y =</span>
                  {s.fixed === 'y' ? (
                    <span className="w-20 rounded-lg bg-slate-100 px-2 py-1 text-right font-bold tabular-nums text-slate-600">{fracLabel(s.fixedVal)}</span>
                  ) : (
                    <div className="w-24">
                      <AnswerInput eq={i} pt={j as 0 | 1} spec={s} status={c.status} />
                    </div>
                  )}
                  {c.status === 'exact' || c.status === 'approx' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                  ) : c.status === 'wrong' ? (
                    <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                  ) : null}
                </div>
                {c.status === 'approx' && (
                  <p className="mt-1 text-[11px] text-green-700">
                    Dibulatkan, benar. Nilai eksaknya <KatexMath tex={fracTex(s.answer)} /> dipakai untuk menggambar.
                  </p>
                )}
                {c.status === 'wrong' && (
                  <p className="mt-1 text-[11px] text-red-600">
                    Belum tepat. Substitusikan {s.fixed} = {fracLabel(s.fixedVal)} ke persamaan, lalu selesaikan {s.ask}.
                  </p>
                )}
                {c.status === 'invalid' && <p className="mt-1 text-[11px] text-amber-700">Tulis bilangan seperti 6, −2,5 atau 19000/3.</p>}
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
};

const LensReadout: React.FC = () => {
  const system = useMethod((s) => s.system);
  const lens = useMethod((s) => s.lens);
  const showLens = useMethod((s) => s.showLens);
  const work = useGraphWork();
  const truth = useMemo(() => analyzeSystem(system), [system]);
  const inter = work.inter && work.inter !== 'same' ? work.inter : null;
  const locked = lensOn(lens, work.inter);
  const matches = inter && truth.solution && fEq(inter.x, truth.solution.x) && fEq(inter.y, truth.solution.y);
  const val = (f: typeof truth.D) => (f.d === 1 ? fracTex(f) : `${fracTex(f)} \\approx ${formatNum(toNumber(f), 3).replace(/,/g, '{,}')}`);

  return (
    <Section
      title="Kaca Pembesar Titik Potong"
      accent={COLORS.solution}
      right={
        <label className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-500">
          <input type="checkbox" checked={showLens} onChange={(e) => setMethod({ showLens: e.target.checked })} />
          Tampil
        </label>
      }
    >
      {!work.allFilled ? (
        <p className="text-xs leading-relaxed text-slate-600">Lengkapi keempat isian tabel. Garis digambar hanya melalui titik-titik yang kamu tentukan.</p>
      ) : work.inter === 'same' ? (
        <StatusBadge tone="info">Garis berimpit: semua titiknya sama</StatusBadge>
      ) : !inter ? (
        <StatusBadge tone="bad">Garis sejajar: tidak ada titik potong</StatusBadge>
      ) : locked ? (
        <div className="space-y-2">
          <div className="rounded-xl bg-green-50 px-3 py-2 text-[15px] text-green-900 ring-1 ring-green-200">
            <div>
              <KatexMath tex={`x = ${val(inter.x)}`} />
            </div>
            <div>
              <KatexMath tex={`y = ${val(inter.y)}`} />
            </div>
          </div>
          {matches ? (
            <p className="text-xs leading-relaxed text-green-700">
              Titik potong terbaca tepat. <KatexMath tex={`HP = \\{(${fracTex(inter.x)},\\;${fracTex(inter.y)})\\}`} />
            </p>
          ) : (
            <p className="text-xs leading-relaxed text-red-600">Titik potong garismu tidak memenuhi SPLDV. Periksa isian yang merah di tabel.</p>
          )}
        </div>
      ) : (
        <div className="space-y-2 text-xs leading-relaxed text-slate-600">
          <p>Seret kaca pembesar (lingkaran hitam) ke perpotongan kedua garis. Lensa akan menempel saat tepat di titik potong.</p>
          <button type="button" onClick={centerOnIntersection} className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800">
            Bawa lensa ke titik potong
          </button>
        </div>
      )}
    </Section>
  );
};

export const GraphInspector: React.FC = () => (
  <>
    <div className="rounded-2xl bg-sky-50 px-3 py-2 text-xs leading-relaxed text-sky-900 ring-1 ring-sky-100">
      <b>Metode Grafik.</b> Isi titik potong sumbu <i>x</i> (y = 0) dan sumbu <i>y</i> (x = 0) tiap persamaan. Boleh pecahan (19000/3) atau desimal
      dengan koma.
    </div>
    <EqTable i={0} />
    <EqTable i={1} />
    <LensReadout />
  </>
);
