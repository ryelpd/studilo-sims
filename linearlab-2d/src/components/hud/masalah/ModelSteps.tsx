import React from 'react';
import { ArrowRight, ChartLine, CircleCheck, CircleX, Image, Lightbulb, ListChecks, StepForward, TriangleAlert, Wand2 } from 'lucide-react';
import { fracTex } from '../../../math/fraction';
import { SOLUTION_LABEL, Var, eqTex } from '../../../math/spldv';
import { ContextItem, RowCheck, VERDICT_LABEL, formatQuantity, rowOk } from '../../../math/scenarios';
import { COLORS } from '../../canvas/planeParts';
import { MasalahDerived, RowText, SolveMethod, patchProgress, setStage, useModel } from '../../../store/modelStore';
import { KatexMath } from '../KatexMath';
import { Chip, Section, StatusBadge } from '../ui';
import { CoefField } from './fields';

/* ----------------------------------------------------------------- stepper */

const STEP_LABEL = ['Pemisalan', 'Rakit 2 Persamaan', 'Selesaikan & Cek'];

export const Stepper: React.FC<{ d: MasalahDerived }> = ({ d }) => {
  const reach = [true, d.varCheck.ok, d.varCheck.ok && d.assembled];
  const done = [d.varCheck.ok, d.assembled, d.solved];
  return (
    <div className="flex items-stretch gap-1 rounded-2xl bg-slate-100/80 p-1">
      {STEP_LABEL.map((l, i) => {
        const n = (i + 1) as 1 | 2 | 3;
        const active = d.step === n;
        return (
          <button
            key={l}
            type="button"
            disabled={!reach[i]}
            onClick={() => patchProgress((p) => ({ step: n, method: n === 3 ? p.method ?? 'eliminasi' : p.method }))}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10.5px] font-semibold leading-tight transition disabled:cursor-not-allowed disabled:opacity-40 ${
              active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:bg-white/60'
            }`}
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black ${
                done[i] ? 'bg-green-600 text-white' : active ? 'bg-slate-900 text-white' : 'bg-slate-300 text-white'
              }`}
            >
              {done[i] ? '✓' : n}
            </span>
            {l}
          </button>
        );
      })}
    </div>
  );
};

const NextButton: React.FC<{ onClick: () => void; children: React.ReactNode; disabled?: boolean }> = ({ onClick, children, disabled }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
  >
    {children}
  </button>
);

/* ------------------------------------------------- step 1: pemisalan */

export const StepVariables: React.FC<{ d: MasalahDerived }> = ({ d }) => {
  const { vars } = d.progress;
  const assign = (v: Var, id: string) =>
    patchProgress((p) => {
      const other: Var = v === 'x' ? 'y' : 'x';
      const next = { ...p.vars, [v]: id };
      // picking the same quantity for the other variable moves it
      if (p.vars[other] === id) next[other] = p.vars[v];
      return { vars: next };
    });
  const msg = (v: Var) => {
    const id = vars[v];
    const st = d.varCheck[v];
    const q = d.model.options.find((o) => o.id === id);
    if (st === 'empty') return <span className="text-slate-400">belum dipilih</span>;
    if (st === 'ok') return <span className="text-green-700">{q?.label}</span>;
    if (st === 'same') return <span className="text-red-600">x dan y harus dua besaran berbeda.</span>;
    return <span className="text-red-600">{q?.note ?? 'Besaran ini sudah diketahui.'}</span>;
  };
  return (
    <Section title="Langkah 1 · Pemisalan Variabel" accent="#0f172a">
      <p className="mb-2 text-[12px] leading-snug text-slate-600">
        Hubungkan dua hal yang <b>belum diketahui</b> dalam cerita ke variabel <i>x</i> dan <i>y</i>. Klik tombol <b>x</b> atau <b>y</b> di samping besaran.
      </p>
      <div className="space-y-1">
        {d.model.options.map((q) => {
          const isX = vars.x === q.id, isY = vars.y === q.id;
          return (
            <div
              key={q.id}
              className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ring-1 transition ${
                isX || isY ? (q.unknown ? 'bg-green-50 ring-green-200' : 'bg-red-50 ring-red-200') : 'bg-white ring-slate-200'
              }`}
            >
              <span className="min-w-0 flex-1 text-[12.5px] font-medium text-slate-800">{q.label}</span>
              {(['x', 'y'] as Var[]).map((v) => {
                const on = vars[v] === q.id;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => assign(v, q.id)}
                    title={`Misalkan ${q.label} = ${v}`}
                    className={`h-7 w-7 shrink-0 rounded-lg text-sm font-bold italic transition ${on ? 'text-white shadow' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                    style={on ? { background: v === 'x' ? COLORS.eq1 : COLORS.eq2 } : undefined}
                  >
                    {v}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="mt-2 space-y-1 rounded-xl bg-slate-50 px-2.5 py-2 text-[12px] leading-snug">
        <div>
          <b className="italic" style={{ color: COLORS.eq1 }}>x</b> = {msg('x')}
        </div>
        <div>
          <b className="italic" style={{ color: COLORS.eq2 }}>y</b> = {msg('y')}
        </div>
      </div>
      <NextButton disabled={!d.varCheck.ok} onClick={() => patchProgress({ step: 2 })}>
        Lanjut: Rakit Persamaan <ArrowRight className="h-3.5 w-3.5" />
      </NextButton>
    </Section>
  );
};

/* ---------------------------------------------- step 2: rakit persamaan */

export const VarLegend: React.FC<{ d: MasalahDerived }> = ({ d }) => {
  const q = (v: Var) => d.model.options.find((o) => o.id === d.progress.vars[v]);
  return (
    <div className="flex flex-wrap gap-1 text-[11.5px]">
      {(['x', 'y'] as Var[]).map((v) => (
        <span key={v} className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
          <b className="italic" style={{ color: v === 'x' ? COLORS.eq1 : COLORS.eq2 }}>{v}</b> = {q(v)?.short ?? '?'}
        </span>
      ))}
    </div>
  );
};

const ROW_BADGE: Record<RowCheck['status'], { tone: 'good' | 'bad' | 'warn' | 'info'; text: string }> = {
  empty: { tone: 'info', text: 'Lengkapi' },
  benar: { tone: 'good', text: 'Benar' },
  setara: { tone: 'good', text: 'Setara' },
  salah: { tone: 'bad', text: 'Belum tepat' },
};

const EquationRow: React.FC<{ d: MasalahDerived; i: 0 | 1 }> = ({ d, i }) => {
  const st = d.model.statements[i];
  const row = d.progress.rows[i];
  const chk = d.rowChecks?.[i] ?? null;
  const color = i === 0 ? COLORS.eq1 : COLORS.eq2;
  const setField = (k: keyof RowText, v: string) =>
    patchProgress((p) => {
      const rows = [...p.rows] as [RowText, RowText];
      rows[i] = { ...rows[i], [k]: v };
      return { rows, revealed: 0 };
    });
  const showHint = d.progress.hints[i] > 0;
  const fill = () =>
    patchProgress((p) => {
      if (!d.expected) return {};
      const e = d.expected[i];
      const rows = [...p.rows] as [RowText, RowText];
      rows[i] = { a: String(e.a).replace('.', ','), b: String(e.b).replace('.', ','), c: String(e.c).replace('.', ',') };
      return { rows };
    });
  const fieldSt = (k: 0 | 1 | 2) => (chk && chk.status !== 'setara' ? (chk.fields[k] === 'empty' ? null : chk.fields[k]) : chk?.status === 'setara' ? 'ok' : null);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-2.5">
      {/* story card */}
      <div className="mb-2 rounded-xl border border-dashed px-2.5 py-2" style={{ borderColor: `${color}66`, background: `${color}0d` }}>
        <div className="mb-0.5 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color }}>
            Kartu {i + 1} · {st.title}
          </span>
        </div>
        <div className="overflow-x-auto pb-0.5 text-[12.5px] text-slate-900">
          <KatexMath tex={st.cardTex} />
        </div>
        <p className="mt-0.5 text-[11.5px] leading-snug text-slate-600">{st.sentence}</p>
      </div>
      {/* mapper row */}
      <div className="flex items-center justify-center gap-1 text-[15px] text-slate-700">
        <span className="mr-0.5 text-[11px] font-bold" style={{ color }}>({i + 1})</span>
        <CoefField value={row.a} status={fieldSt(0)} onChange={(v) => setField('a', v)} ariaLabel={`Koefisien x persamaan ${i + 1}`} />
        <i className="font-serif font-bold" style={{ color: COLORS.eq1 }}>x</i>
        <span>+</span>
        <CoefField value={row.b} status={fieldSt(1)} onChange={(v) => setField('b', v)} ariaLabel={`Koefisien y persamaan ${i + 1}`} />
        <i className="font-serif font-bold" style={{ color: COLORS.eq2 }}>y</i>
        <span>=</span>
        <CoefField value={row.c} status={fieldSt(2)} onChange={(v) => setField('c', v)} ariaLabel={`Konstanta persamaan ${i + 1}`} width="w-[78px]" />
      </div>
      <div className="mt-1.5 flex items-center gap-1.5">
        {chk && <StatusBadge tone={ROW_BADGE[chk.status].tone}>{ROW_BADGE[chk.status].text}</StatusBadge>}
        <button
          type="button"
          onClick={() => patchProgress((p) => ({ hints: (i === 0 ? [showHint ? 0 : 1, p.hints[1]] : [p.hints[0], showHint ? 0 : 1]) as [number, number] }))}
          className="ml-auto inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-50"
        >
          <Lightbulb className="h-3.5 w-3.5" /> Petunjuk
        </button>
        {showHint && !rowOk(chk ?? { status: 'empty', fields: ['empty', 'empty', 'empty'] }) && (
          <button type="button" onClick={fill} className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100">
            <Wand2 className="h-3.5 w-3.5" /> Isi jawaban
          </button>
        )}
      </div>
      {chk?.status === 'setara' && chk.factor && (
        <p className="mt-1 text-[11.5px] text-green-700">
          Persamaanmu adalah kelipatan <KatexMath tex={fracTex(chk.factor)} /> dari bentuk paling sederhana: garisnya sama, jadi tetap benar.
        </p>
      )}
      {chk?.status === 'salah' && (
        <p className="mt-1 text-[11.5px] text-red-600">
          Kotak merah belum cocok dengan kartu. Ingat pemisalanmu: koefisien di depan <i>x</i> milik {d.model.options.find((o) => o.id === d.progress.vars.x)?.short}.
        </p>
      )}
      {showHint && <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1.5 text-[11.5px] leading-snug text-amber-900">{st.hint}</p>}
    </div>
  );
};

export const StepEquations: React.FC<{ d: MasalahDerived }> = ({ d }) => (
  <Section title="Langkah 2 · Rakit 2 Persamaan" accent="#0f172a">
    <p className="mb-1.5 text-[12px] leading-snug text-slate-600">Ubah tiap kartu cerita menjadi bentuk baku <KatexMath tex="ax + by = c" />. Isi koefisien dan konstanta sesuai pemisalanmu.</p>
    <div className="mb-2">
      <VarLegend d={d} />
    </div>
    <div className="space-y-2">
      <EquationRow d={d} i={0} />
      <EquationRow d={d} i={1} />
    </div>
    {d.assembled && d.system && (
      <div className="mt-2 rounded-xl bg-green-50 px-3 py-2 text-[14px] text-slate-900 ring-1 ring-green-200">
        <div className="mb-0.5 text-[11px] font-bold uppercase tracking-wide text-green-700">Model SPLDV</div>
        <KatexMath display tex={`\\begin{cases} ${eqTex(d.system.eq1)} & (1)\\\\ ${eqTex(d.system.eq2)} & (2)\\end{cases}`} />
      </div>
    )}
    <NextButton disabled={!d.assembled} onClick={() => patchProgress((p) => ({ step: 3, method: p.method ?? 'eliminasi', revealed: 0 }))}>
      Lanjut: Selesaikan <ArrowRight className="h-3.5 w-3.5" />
    </NextButton>
  </Section>
);

/* ------------------------------------------- step 3: selesaikan & cek */

const METHODS: Array<{ id: SolveMethod; label: string }> = [
  { id: 'grafik', label: 'Grafik' },
  { id: 'substitusi', label: 'Substitusi' },
  { id: 'eliminasi', label: 'Eliminasi' },
];

const TONE_ICON = {
  good: <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />,
  warn: <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />,
  bad: <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />,
};

const ContextRow: React.FC<{ item: ContextItem }> = ({ item }) => (
  <li
    className={`flex gap-2 rounded-xl px-2.5 py-1.5 text-[12px] leading-snug ring-1 ${
      item.tone === 'good' ? 'bg-green-50/70 ring-green-200' : item.tone === 'warn' ? 'bg-amber-50 ring-amber-200' : 'bg-red-50 ring-red-200'
    }`}
  >
    {TONE_ICON[item.tone]}
    <div className="min-w-0">
      <div className="font-semibold text-slate-800">{item.title}</div>
      <div className="text-slate-600">{item.detail}</div>
      {item.tex && (
        <div className="mt-0.5 overflow-x-auto text-[12px] text-slate-800">
          <KatexMath tex={item.tex} />
        </div>
      )}
    </div>
  </li>
);

const ContextCheck: React.FC<{ d: MasalahDerived }> = ({ d }) => {
  const r = d.report;
  if (!r) return null;
  const tone = r.verdict === 'masuk-akal' ? 'good' : r.verdict === 'kurang-realistis' ? 'warn' : 'bad';
  const banner = {
    good: 'bg-green-600',
    warn: 'bg-amber-500',
    bad: 'bg-red-600',
  }[tone];
  const xq = d.model.options.find((o) => o.id === d.progress.vars.x);
  const yq = d.model.options.find((o) => o.id === d.progress.vars.y);
  const sol = d.analysis?.solution;
  return (
    <Section title="Verifikasi Konteks" accent={tone === 'good' ? COLORS.solution : tone === 'warn' ? '#d97706' : '#dc2626'}>
      {sol && xq && yq && (
        <div className="mb-2 space-y-0.5 rounded-xl bg-slate-50 px-2.5 py-2 text-[12.5px] text-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Arti jawaban</div>
          <div>
            <b className="italic" style={{ color: COLORS.eq1 }}>x</b> = <KatexMath tex={fracTex(sol.x)} /> → {xq.label.replace(/ \(.*\)$/, '')} = <b>{formatQuantity(xq, sol.x)}</b>
          </div>
          <div>
            <b className="italic" style={{ color: COLORS.eq2 }}>y</b> = <KatexMath tex={fracTex(sol.y)} /> → {yq.label.replace(/ \(.*\)$/, '')} = <b>{formatQuantity(yq, sol.y)}</b>
          </div>
        </div>
      )}
      <div className={`mb-2 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-white ${banner}`}>
        {tone === 'good' ? <CircleCheck className="h-4 w-4" /> : tone === 'warn' ? <TriangleAlert className="h-4 w-4" /> : <CircleX className="h-4 w-4" />}
        {VERDICT_LABEL[r.verdict]}
      </div>
      <ul className="space-y-1">
        {r.items.map((it, k) => (
          <ContextRow key={k} item={it} />
        ))}
      </ul>
      {r.verdict !== 'masuk-akal' && (
        <p className="mt-2 text-[11.5px] leading-snug text-slate-600">
          Perhitungan aljabarnya benar, tetapi angka cerita tidak mungkin terjadi di dunia nyata. Ubah angka cerita atau tekan <b>Acak</b>.
        </p>
      )}
    </Section>
  );
};

export const StepSolve: React.FC<{ d: MasalahDerived }> = ({ d }) => {
  const stage = useModel((s) => s.stage);
  const p = d.progress;
  const sys = d.system;
  if (!sys || !d.analysis) return null;
  const w = d.worked;
  const total = w?.steps.length ?? 0;
  const subOpts: Array<{ from: 1 | 2; v: Var }> = [
    { from: 1, v: 'x' },
    { from: 1, v: 'y' },
    { from: 2, v: 'x' },
    { from: 2, v: 'y' },
  ];
  const coefOf = (from: 1 | 2, v: Var) => (from === 1 ? sys.eq1 : sys.eq2)[v === 'x' ? 'a' : 'b'];
  return (
    <>
      <Section title="Langkah 3 · Selesaikan" accent="#0f172a" right={<StatusBadge tone={d.analysis.type === 'unique' ? 'good' : 'bad'}>{d.analysis.type === 'unique' ? '1 solusi' : SOLUTION_LABEL[d.analysis.type].split(' (')[0]}</StatusBadge>}>
        <div className="mb-2 text-[14px] text-slate-900">
          <KatexMath display tex={`\\begin{cases} ${eqTex(sys.eq1)} & (1)\\\\ ${eqTex(sys.eq2)} & (2)\\end{cases}`} />
        </div>
        <div className="mb-2 flex gap-1">
          {METHODS.map((m) => (
            <Chip key={m.id} active={p.method === m.id} onClick={() => patchProgress({ method: m.id, revealed: 0 })} className="flex-1" color="#0f172a">
              {m.label}
            </Chip>
          ))}
        </div>
        {p.method === 'substitusi' && (
          <div className="mb-2">
            <div className="mb-1 text-[11px] font-semibold text-slate-500">Isolasi variabel dari:</div>
            <div className="grid grid-cols-2 gap-1">
              {subOpts.map((o) => {
                const c = coefOf(o.from, o.v);
                const easy = Math.abs(c) === 1;
                return (
                  <Chip
                    key={`${o.from}${o.v}`}
                    disabled={c === 0}
                    active={p.subFrom === o.from && p.subVar === o.v}
                    onClick={() => patchProgress({ subFrom: o.from, subVar: o.v, revealed: 0 })}
                    color={o.from === 1 ? COLORS.eq1 : COLORS.eq2}
                    title={easy ? 'Koefisien 1: paling mudah diisolasi' : undefined}
                  >
                    {o.v} dari Pers. {o.from}
                    {easy ? ' ★' : ''}
                  </Chip>
                );
              })}
            </div>
          </div>
        )}
        {p.method === 'eliminasi' && (
          <div className="mb-2 flex items-center gap-1">
            <span className="mr-1 text-[11px] font-semibold text-slate-500">Eliminasi:</span>
            {(['x', 'y'] as Var[]).map((v) => (
              <Chip key={v} active={p.elimTarget === v} onClick={() => patchProgress({ elimTarget: v, revealed: 0 })} color="#0f172a">
                variabel {v}
              </Chip>
            ))}
          </div>
        )}
        {p.method === 'grafik' && (
          <p className="mb-2 text-[11.5px] leading-snug text-slate-600">Lihat kanvas grafik: setiap langkah menambah gambar — titik potong sumbu, kedua garis, lalu titik potong kedua garis.</p>
        )}
        {w && !w.available && <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-[12px] text-amber-800">{w.note}</p>}
        {w && w.available && (
          <>
            <ol className="space-y-1.5">
              {w.steps.slice(0, p.revealed).map((s, k) => (
                <li key={k} className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                  <div className="text-[11px] font-bold text-slate-500">{s.title}</div>
                  <div className="overflow-x-auto py-0.5 text-[13px] text-slate-900">
                    <KatexMath tex={s.tex} />
                  </div>
                  {s.note && <div className="text-[11.5px] text-slate-600">{s.note}</div>}
                </li>
              ))}
            </ol>
            {p.revealed < total && (
              <div className="mt-2 flex gap-1">
                <button
                  type="button"
                  onClick={() => patchProgress({ revealed: p.revealed + 1 })}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <StepForward className="h-3.5 w-3.5" /> Langkah Berikutnya ({p.revealed}/{total})
                </button>
                <button type="button" onClick={() => patchProgress({ revealed: total })} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                  <ListChecks className="inline h-3.5 w-3.5" /> Semua
                </button>
              </div>
            )}
          </>
        )}
      </Section>
      {d.solved && d.report && <ContextCheck d={d} />}
      {d.solved && d.analysis.type === 'unique' && (
        <button
          type="button"
          onClick={() => setStage(stage === 'ilustrasi' ? 'grafik' : 'ilustrasi')}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
        >
          {stage === 'ilustrasi' ? <ChartLine className="h-3.5 w-3.5" /> : <Image className="h-3.5 w-3.5" />}
          {stage === 'ilustrasi' ? 'Lihat titik potong di grafik' : 'Lihat jawaban pada ilustrasi cerita'}
        </button>
      )}
    </>
  );
};
