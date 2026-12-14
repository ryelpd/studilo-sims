import React, { useMemo } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Layers, Plus, Trash2 } from 'lucide-react';
import { SHAPE_LABEL, ShapeKind, TRANSFORM_LABEL, Transform, TransformKind, describe, fmtCoord, vertexLabel } from '../../../math/transform';
import { chainImages, equivalentSingle, orderAnalysis, primed, stepRuleTex } from '../../../math/composition';
import {
  MAX_STEPS,
  MIN_STEPS,
  addStep,
  loadChain,
  moveStep,
  patchStep,
  removeStep,
  setKomp,
  setPreShape,
  setStepKind,
  useKomp,
} from '../../../store/komposisiStore';
import { COLORS } from '../../canvas/geoParts';
import { CHAIN_COLORS, CHAIN_TEXT } from '../../scenes/komposisi/common';
import { KatexMath } from '../KatexMath';
import { Chip, Section, StatusBadge } from '../ui';
import { MathLine, SmallIconButton, StoryCard } from './common';
import { StepParams } from './StepParams';

/* ============================================================================
 * Studio Komposisi: chain editor, equivalent single transformation, order
 * check and the A / A' / A'' coordinate table.
 * ========================================================================== */

const KINDS: TransformKind[] = ['translasi', 'refleksi', 'rotasi', 'dilatasi'];

const T = (a: number, b: number): Transform => ({ kind: 'translasi', a, b });
const M = (mirror: 'sumbu-x' | 'sumbu-y' | 'y=x' | 'y=-x' | 'x=h' | 'y=k', v = 0): Transform => ({ kind: 'refleksi', mirror, h: mirror === 'x=h' ? v : 0, k: mirror === 'y=k' ? v : 0 });
const R = (deg: number): Transform => ({ kind: 'rotasi', center: 'O', cx: 0, cy: 0, deg });
const D = (k: number): Transform => ({ kind: 'dilatasi', center: 'O', cx: 0, cy: 0, k });

const PRESETS: Array<{ label: string; chain: Transform[] }> = [
  { label: 'Refleksi → Rotasi', chain: [M('sumbu-y'), R(90)] },
  { label: '2 Translasi', chain: [T(-6, 1), T(2, -6)] },
  { label: '2 Refleksi sejajar', chain: [M('x=h', 1), M('x=h', -2)] },
  { label: '2 Refleksi berpotongan', chain: [M('sumbu-x'), M('y=x')] },
  { label: 'Rotasi sepusat', chain: [R(90), R(90)] },
  { label: 'Dilatasi sepusat', chain: [D(0.5), D(3)] },
  { label: 'Translasi → Refleksi → Rotasi', chain: [T(-7, 0), M('sumbu-x'), R(90)] },
];

const StepCard: React.FC<{ i: number; t: Transform; n: number; selected: boolean }> = ({ i, t, n, selected }) => {
  const color = CHAIN_COLORS[i + 1];
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => setKomp({ selected: i })}
      onKeyDown={(e) => e.key === 'Enter' && setKomp({ selected: i })}
      className={`rounded-2xl border-l-4 p-2.5 transition ${selected ? 'bg-white shadow-sm ring-1 ring-slate-200' : 'cursor-pointer bg-white/50 hover:bg-white/80'}`}
      style={{ borderLeftColor: color }}
    >
      <div className="flex items-center gap-2">
        <span className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black text-white" style={{ background: color }}>
          {i + 1}
        </span>
        <span className="text-[13px] font-bold text-slate-800">Langkah {i + 1}</span>
        <span className="text-[12px] font-semibold text-slate-500">
          {primed(i)} → <span className={CHAIN_TEXT[i + 1]}>{primed(i + 1)}</span>
        </span>
        <span className="ml-auto flex items-center">
          <SmallIconButton title="Naikkan langkah" onClick={() => moveStep(i, -1)} disabled={i === 0}>
            <ArrowUp className="h-3.5 w-3.5" />
          </SmallIconButton>
          <SmallIconButton title="Turunkan langkah" onClick={() => moveStep(i, 1)} disabled={i === n - 1}>
            <ArrowDown className="h-3.5 w-3.5" />
          </SmallIconButton>
          <SmallIconButton title="Hapus langkah" tone="danger" onClick={() => removeStep(i)} disabled={n <= MIN_STEPS}>
            <Trash2 className="h-3.5 w-3.5" />
          </SmallIconButton>
        </span>
      </div>
      {selected ? (
        <div className="mt-2 space-y-2" onClick={(e) => e.stopPropagation()}>
          <div className="grid grid-cols-4 gap-1">
            {KINDS.map((k) => (
              <Chip key={k} active={t.kind === k} color="#0f172a" onClick={() => setStepKind(i, k)} className="px-1! py-1! text-[11px]!">
                {TRANSFORM_LABEL[k]}
              </Chip>
            ))}
          </div>
          <StepParams t={t} onPatch={(p) => patchStep(i, p)} />
        </div>
      ) : (
        <p className="mt-1 text-[12px] font-semibold text-slate-600">{describe(t)}</p>
      )}
      <MathLine className="mt-2 text-[12px]">
        <KatexMath tex={stepRuleTex(t, i)} />
      </MathLine>
    </div>
  );
};

const ChainSection: React.FC = () => {
  const steps = useKomp((s) => s.steps);
  const selected = useKomp((s) => s.selected);
  return (
    <Section
      title="Rantai Transformasi"
      accent={COLORS.helper}
      right={
        <button
          type="button"
          onClick={addStep}
          disabled={steps.length >= MAX_STEPS}
          className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-30"
        >
          <Plus className="h-3 w-3" /> Langkah
        </button>
      }
    >
      <div className="space-y-2">
        {steps.map((st, i) => (
          <StepCard key={st.id} i={i} t={st.t} n={steps.length} selected={i === selected} />
        ))}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-500">
        Langkah dijalankan dari atas ke bawah: bayangan satu langkah menjadi bangun asal langkah berikutnya. Klik kartu untuk mengubah parameternya.
      </p>
    </Section>
  );
};

const EquivalentSection: React.FC = () => {
  const steps = useKomp((s) => s.steps);
  const ts = useMemo(() => steps.map((s) => s.t), [steps]);
  const eq = useMemo(() => equivalentSingle(ts), [ts]);
  const halfTurn = eq.cls.type === 'rotasi' && eq.cls.deg === 180;
  return (
    <Section title="Transformasi Tunggal Setara" accent={CHAIN_COLORS[ts.length]}>
      <div className="mb-1.5">
        {eq.single ? <StatusBadge tone="good">Ada yang setara</StatusBadge> : <StatusBadge tone="warn">Tidak ada transformasi dasar tunggal</StatusBadge>}
      </div>
      <p className="text-[13px] font-bold text-slate-800">{eq.title}</p>
      {halfTurn && <p className="text-[11px] text-slate-500">Rotasi 180° sama dengan pencerminan terhadap titik pusatnya (dilatasi k = −1).</p>}
      <MathLine className="mt-1.5">
        <KatexMath tex={eq.ruleTex} />
      </MathLine>
      <p className="mt-2 text-[12px] leading-snug text-slate-600">{eq.reason}</p>
      {eq.reasonTex && (
        <div className="mt-1 text-center text-[13px]">
          <KatexMath tex={eq.reasonTex} />
        </div>
      )}
    </Section>
  );
};

const OrderSection: React.FC = () => {
  const steps = useKomp((s) => s.steps);
  const pre = useKomp((s) => s.pre);
  const showSwap = useKomp((s) => s.showSwap);
  const ts = useMemo(() => steps.map((s) => s.t), [steps]);
  const o = useMemo(() => orderAnalysis(ts), [ts]);
  const n = ts.length;
  const fin = chainImages(pre, ts)[n][0];
  const swp = chainImages(pre, o.swapped)[n][0];
  const swappedEq = useMemo(() => equivalentSingle(o.swapped), [o.swapped]);
  return (
    <Section title="Urutan Berpengaruh?">
      <div className="flex items-center gap-2">
        {o.matters ? <StatusBadge tone="warn">Ya, hasilnya berbeda</StatusBadge> : <StatusBadge tone="good">Tidak, hasilnya sama</StatusBadge>}
      </div>
      <p className="mt-1.5 text-[12px] leading-snug text-slate-600">
        {n === 2 ? 'Jika langkah 1 dan 2 ditukar' : 'Jika urutan ketiga langkah dibalik'}:{' '}
        <b className="text-slate-800">{swappedEq.title}</b>.
      </p>
      <div className="mt-1.5 grid grid-cols-2 gap-2 text-[12px] tabular-nums">
        <div className="rounded-xl bg-slate-50 px-2 py-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Urutan ini</div>
          <div className={`font-bold ${CHAIN_TEXT[n]}`}>
            {primed(n)}({fmtCoord(fin.x)}, {fmtCoord(fin.y)})
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 px-2 py-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Urutan dibalik</div>
          <div className="font-bold text-slate-600">
            {primed(n)}({fmtCoord(swp.x)}, {fmtCoord(swp.y)})
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setKomp({ showSwap: !showSwap })}
        className={`mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
          showSwap ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
        }`}
      >
        {showSwap ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        {showSwap ? 'Sembunyikan hasil urutan dibalik' : 'Tampilkan hasil urutan dibalik di kanvas'}
      </button>
    </Section>
  );
};

const CoordSection: React.FC = () => {
  const steps = useKomp((s) => s.steps);
  const pre = useKomp((s) => s.pre);
  const imgs = useMemo(() => chainImages(pre, steps.map((s) => s.t)), [pre, steps]);
  return (
    <Section title="Tabel Koordinat">
      <table className="w-full text-[12px] tabular-nums">
        <thead>
          <tr className="text-[11px] tracking-wide">
            <th className="py-1 text-left text-slate-500">Titik</th>
            {imgs.map((_, k) => (
              <th key={k} className={`py-1 text-left font-bold ${CHAIN_TEXT[k]}`}>
                {primed(k)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pre.map((_, i) => (
            <tr key={i} className="border-t border-slate-100">
              <td className="py-1 font-bold text-slate-700">{vertexLabel(i)}</td>
              {imgs.map((pts, k) => (
                <td key={k} className={`py-1 font-semibold ${CHAIN_TEXT[k]}`}>
                  ({fmtCoord(pts[i].x)}, {fmtCoord(pts[i].y)})
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
};

const ShapeSection: React.FC = () => {
  const shape = useKomp((s) => s.shape);
  return (
    <Section title="Bangun Asal A" accent={COLORS.pre}>
      <div className="flex flex-wrap gap-1.5">
        {(['segitiga', 'persegi-panjang', 'trapesium'] as ShapeKind[]).map((k) => (
          <Chip key={k} active={shape === k} color={COLORS.pre} onClick={() => setPreShape(k)}>
            {SHAPE_LABEL[k]}
          </Chip>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-slate-500">Seret titik sudut biru di kanvas untuk mengubah bangun asal.</p>
    </Section>
  );
};

export const StudioPanel: React.FC = () => (
  <div className="space-y-3">
    <StoryCard
      title="Studio Komposisi"
      icon={<Layers className="h-4 w-4" />}
      accent={COLORS.img2}
      task={<>susun 2–3 transformasi, putar animasinya, lalu cari satu transformasi yang hasilnya sama.</>}
    >
      Komposisi berarti melakukan beberapa transformasi berturut-turut: <b className="text-blue-700">A</b> →{' '}
      <b className="text-teal-700">A′</b> → <b className="text-orange-600">A″</b>.
    </StoryCard>
    <Section title="Contoh Komposisi">
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <Chip key={p.label} onClick={() => loadChain(p.chain)} className="px-2.5! text-[11px]!">
            {p.label}
          </Chip>
        ))}
      </div>
    </Section>
    <ChainSection />
    <EquivalentSection />
    <OrderSection />
    <CoordSection />
    <ShapeSection />
  </div>
);
