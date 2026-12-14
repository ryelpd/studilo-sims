import React, { useMemo } from 'react';
import { CheckCircle2, Crosshair, XCircle } from 'lucide-react';
import {
  CASE_PRESETS,
  CasePreset,
  LinearEq,
  Ratio,
  SOLUTION_LABEL,
  analyzeSystem,
  eqTex,
  evalLhs,
  linePoints,
  satisfies,
} from '../../../math/spldv';
import { eq as fEq, formatNum, fracTex } from '../../../math/fraction';
import { COLORS } from '../../canvas/planeParts';
import { animateBoardView, frameView, getLinear, setEquation, setLinear, useLinear } from '../../../store/linearStore';
import { CoefSlider, DockButton, NumberInput, Section, StatusBadge } from '../ui';
import { KatexMath } from '../KatexMath';

const EqEditor: React.FC<{ which: 1 | 2; eq: LinearEq; color: string }> = ({ which, eq, color }) => (
  <Section title={`Persamaan ${which}`} accent={color} right={<KatexMath tex={eqTex(eq)} className="text-sm text-slate-800" />}>
    <div className="space-y-1.5">
      <CoefSlider label="a" value={eq.a} min={-10} max={10} color={color} onChange={(a) => setEquation(which, { a })} />
      <CoefSlider label="b" value={eq.b} min={-10} max={10} color={color} onChange={(b) => setEquation(which, { b })} />
      <CoefSlider label="c" value={eq.c} min={-20} max={20} color={color} onChange={(c) => setEquation(which, { c })} />
    </div>
  </Section>
);

function ratioTex(r: Ratio, sym: string) {
  const head = `\\frac{${sym}_1}{${sym}_2} = \\frac{${formatNum(r.num, 4)}}{${formatNum(r.den, 4)}}`;
  return r.value ? `${head} = ${fracTex(r.value)}` : `${head}\\;(\\text{tak terdefinisi})`;
}

const RatioDetector: React.FC = () => {
  const system = useLinear((s) => s.system);
  const a = useMemo(() => analyzeSystem(system), [system]);
  const { ratios } = a;
  const same = (p: Ratio, q: Ratio) => (p.value && q.value ? fEq(p.value, q.value) : null);
  const ab = same(ratios.a, ratios.b);
  const bc = same(ratios.b, ratios.c);
  const tone = a.type === 'unique' ? 'good' : a.type === 'none' ? 'bad' : a.type === 'infinite' ? 'info' : 'warn';

  return (
    <Section title="Detektor Rasio Koefisien">
      <div className="space-y-1 text-[13px] text-slate-800">
        <div><KatexMath tex={ratioTex(ratios.a, 'a')} /></div>
        <div><KatexMath tex={ratioTex(ratios.b, 'b')} /></div>
        <div><KatexMath tex={ratioTex(ratios.c, 'c')} /></div>
      </div>
      <div className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-[13px] text-slate-700">
        {ab === null || (ab && bc === null) ? (
          <span>
            Ada koefisien nol pada persamaan 2, jadi rasio dibandingkan lewat determinan{' '}
            <KatexMath tex={`D = a_1b_2 - a_2b_1 = ${fracTex(a.D)}`} />.
          </span>
        ) : ab ? (
          bc ? (
            <KatexMath tex={`\\frac{a_1}{a_2} = \\frac{b_1}{b_2} = \\frac{c_1}{c_2}`} />
          ) : (
            <KatexMath tex={`\\frac{a_1}{a_2} = \\frac{b_1}{b_2} \\neq \\frac{c_1}{c_2}`} />
          )
        ) : (
          <KatexMath tex={`\\frac{a_1}{a_2} \\neq \\frac{b_1}{b_2}`} />
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <StatusBadge tone={tone}>{SOLUTION_LABEL[a.type]}</StatusBadge>
        {a.solution && (
          <KatexMath className="text-sm" tex={`HP = \\{(${fracTex(a.solution.x)},\\; ${fracTex(a.solution.y)})\\}`} />
        )}
      </div>
    </Section>
  );
};

const ProbeInspector: React.FC = () => {
  const system = useLinear((s) => s.system);
  const probe = useLinear((s) => s.probe);
  const showProbe = useLinear((s) => s.showProbe);
  const snap = useLinear((s) => s.snapProbe);
  const rows = [
    { eq: system.eq1, color: COLORS.eq1, n: 1 },
    { eq: system.eq2, color: COLORS.eq2, n: 2 },
  ];
  const okAll = rows.every((r) => satisfies(r.eq, probe.x, probe.y));
  const fmt = (v: number) => (v < 0 ? `(${formatNum(v, 4)})` : formatNum(v, 4));

  return (
    <Section
      title="Titik Uji (x, y)"
      accent={COLORS.probe}
      right={
        <label className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-500">
          <input type="checkbox" checked={showProbe} onChange={(e) => setLinear({ showProbe: e.target.checked })} />
          Tampil
        </label>
      }
    >
      <div className="mb-2 flex items-center gap-2 text-sm">
        <span className="font-bold italic text-slate-700">x</span>
        <NumberInput value={probe.x} onChange={(x) => setLinear({ probe: { ...probe, x } })} />
        <span className="font-bold italic text-slate-700">y</span>
        <NumberInput value={probe.y} onChange={(y) => setLinear({ probe: { ...probe, y } })} />
        <label className="ml-auto flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-500" title="Kunci ke grid">
          <input type="checkbox" checked={snap} onChange={(e) => setLinear({ snapProbe: e.target.checked })} />
          Snap
        </label>
      </div>
      <div className="space-y-1.5">
        {rows.map(({ eq, color, n }) => {
          const lhs = evalLhs(eq, probe.x, probe.y);
          const ok = satisfies(eq, probe.x, probe.y);
          return (
            <div
              key={n}
              className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[13px] ring-1 ${ok ? 'bg-green-50 ring-green-200' : 'bg-red-50 ring-red-200'}`}
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
              <KatexMath
                tex={`${formatNum(eq.a, 4)}\\cdot${fmt(probe.x)} ${eq.b < 0 ? '-' : '+'} ${formatNum(Math.abs(eq.b), 4)}\\cdot${fmt(probe.y)} = ${formatNum(lhs, 4)} ${ok ? '=' : '\\neq'} ${formatNum(eq.c, 4)}`}
              />
              {ok ? <CheckCircle2 className="ml-auto h-4 w-4 shrink-0 text-green-600" /> : <XCircle className="ml-auto h-4 w-4 shrink-0 text-red-500" />}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-600">
        {okAll
          ? 'Titik ini memenuhi KEDUA persamaan sekaligus, jadi ia adalah penyelesaian SPLDV.'
          : 'Penyelesaian SPLDV harus memenuhi kedua persamaan sekaligus. Seret titik merah di bidang Kartesius untuk mencari titik itu.'}
      </p>
    </Section>
  );
};

export const KonstruktorPanel: React.FC = () => {
  const system = useLinear((s) => s.system);
  return (
    <div className="space-y-3">
      <Section title="Sistem Persamaan">
        <div className="text-[15px] text-slate-900">
          <KatexMath display tex={`\\begin{cases} ${eqTex(system.eq1)} & (1)\\\\ ${eqTex(system.eq2)} & (2)\\end{cases}`} />
        </div>
      </Section>
      <EqEditor which={1} eq={system.eq1} color={COLORS.eq1} />
      <EqEditor which={2} eq={system.eq2} color={COLORS.eq2} />
      <RatioDetector />
      <ProbeInspector />
    </div>
  );
};

/** Frames both lines' intercepts plus the solution (if any). */
export function centerOnSolution() {
  const { system } = getLinear();
  const a = analyzeSystem(system);
  const pts: Array<[number, number]> = [];
  if (a.solution) {
    const x = a.solution.x.n / a.solution.x.d;
    const y = a.solution.y.n / a.solution.y.d;
    animateBoardView(frameView([[x, y], [0, 0]], undefined, 6));
    return;
  }
  for (const e of [system.eq1, system.eq2]) {
    const p = linePoints(e);
    if (p) pts.push(...p);
  }
  pts.push([0, 0]);
  animateBoardView(frameView(pts, undefined, 10));
}

const PRESET_LABEL: Record<CasePreset, string> = {
  unique: '1 Solusi',
  none: 'Sejajar',
  infinite: 'Berimpit',
};

export function applyCasePreset(p: CasePreset) {
  setLinear({ system: CASE_PRESETS[p] });
  setTimeout(centerOnSolution, 0);
}

export const KonstruktorDock: React.FC = () => {
  const system = useLinear((s) => s.system);
  const type = useMemo(() => analyzeSystem(system).type, [system]);
  return (
    <>
      <DockButton primary onClick={centerOnSolution} title="Geser & perbesar papan ke titik potong">
        <Crosshair className="h-4 w-4" /> Pusatkan ke Titik Potong
      </DockButton>
      <span className="mx-1 h-6 w-px bg-slate-200" />
      {(Object.keys(PRESET_LABEL) as CasePreset[]).map((p) => (
        <DockButton key={p} active={type === p} onClick={() => applyCasePreset(p)}>
          {PRESET_LABEL[p]}
        </DockButton>
      ))}
    </>
  );
};
