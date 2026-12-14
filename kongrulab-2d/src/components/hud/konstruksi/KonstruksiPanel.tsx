import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, FlipHorizontal2, Layers, RotateCcw, RotateCw, Repeat } from 'lucide-react';
import { Pt, angleAt, compareCorresponding, dist, fmtNum } from '../../../math/geom';
import {
  METHOD_LABEL,
  Method,
  STEPS,
  copyTriangle,
  frameAll,
  goStep,
  replayStep,
  setKonstruksi,
  setMethod,
  useKonstruksi,
} from '../../../store/konstruksiStore';
import { PAIR_COLORS } from '../../canvas/notation';
import { KatexMath } from '../KatexMath';
import { Chip, DockButton, Section, StatusBadge } from '../ui';

/* ============================================================================
 * Modul 1 — inspector, dock and method picker.
 * ========================================================================== */

const METHODS: Method[] = ['sss', 'sas', 'kaku'];

export const KonstruksiNav: React.FC = () => {
  const method = useKonstruksi((s) => s.method);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {METHODS.map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => setMethod(m)}
          className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${method === m ? 'bg-teal-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          {METHOD_LABEL[m]}
        </button>
      ))}
    </div>
  );
};

const REF_PRESETS: Array<{ label: string; pts: [Pt, Pt, Pt] }> = [
  { label: 'Lancip', pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 2, y: 4 }] },
  { label: 'Siku-siku', pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 0, y: 4 }] },
  { label: 'Tumpul', pts: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: -2, y: 3 }] },
  { label: 'Sama kaki', pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 3, y: 4.5 }] },
];

const StepList: React.FC = () => {
  const method = useKonstruksi((s) => s.method);
  const step = useKonstruksi((s) => s.step);
  return (
    <Section title={`Langkah · ${METHOD_LABEL[method]}`} accent="#0d9488">
      <ol className="space-y-1.5">
        {STEPS[method].map((st, i) => {
          const state = i < step ? 'done' : i === step ? 'now' : 'next';
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => setKonstruksi({ step: i, stepT: i > step ? 0 : 1, impitT: null })}
                className={`flex w-full gap-2 rounded-xl p-2 text-left transition ${
                  state === 'now' ? 'bg-teal-50 ring-1 ring-teal-300' : 'hover:bg-slate-50'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    state === 'done' ? 'bg-teal-600 text-white' : state === 'now' ? 'bg-teal-100 text-teal-700 ring-1 ring-teal-400' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {state === 'done' ? '✓' : i + 1}
                </span>
                <span>
                  <span className={`block text-[13px] font-bold ${state === 'next' ? 'text-slate-500' : 'text-slate-800'}`}>{st.title}</span>
                  {state === 'now' && <span className="mt-0.5 block text-[12px] leading-snug text-slate-600">{st.text}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </Section>
  );
};

const MeasureTable: React.FC = () => {
  const s = useKonstruksi((st) => st);
  const copy = copyTriangle(s);
  const [A, B, C] = s.ref;
  const rep = useMemo(() => (copy ? compareCorresponding(s.ref, copy) : null), [copy, s.ref]);
  const rows: Array<{ k: string; c: string; color: string; ref: string; cp: string | null; ok: boolean | null }> = [
    { k: 'AB', c: 'DE', color: PAIR_COLORS[0], ref: `${fmtNum(dist(A, B))} cm`, cp: rep ? `${fmtNum(rep.sides[0].b)} cm` : null, ok: rep?.sides[0].equal ?? null },
    { k: 'BC', c: 'EF', color: PAIR_COLORS[1], ref: `${fmtNum(dist(B, C))} cm`, cp: rep ? `${fmtNum(rep.sides[1].b)} cm` : null, ok: rep?.sides[1].equal ?? null },
    { k: 'CA', c: 'FD', color: PAIR_COLORS[2], ref: `${fmtNum(dist(C, A))} cm`, cp: rep ? `${fmtNum(rep.sides[2].b)} cm` : null, ok: rep?.sides[2].equal ?? null },
    { k: '∠A', c: '∠D', color: PAIR_COLORS[0], ref: `${fmtNum(angleAt(B, A, C))}°`, cp: rep ? `${fmtNum(rep.angles[0].b)}°` : null, ok: rep?.angles[0].equal ?? null },
    { k: '∠B', c: '∠E', color: PAIR_COLORS[1], ref: `${fmtNum(angleAt(A, B, C))}°`, cp: rep ? `${fmtNum(rep.angles[1].b)}°` : null, ok: rep?.angles[1].equal ?? null },
    { k: '∠C', c: '∠F', color: PAIR_COLORS[2], ref: `${fmtNum(angleAt(A, C, B))}°`, cp: rep ? `${fmtNum(rep.angles[2].b)}°` : null, ok: rep?.angles[2].equal ?? null },
  ];
  const mirrored = rep?.mirrored;
  return (
    <Section title="Ukuran Bersesuaian">
      <table className="w-full text-[12.5px] tabular-nums">
        <thead>
          <tr className="text-[10.5px] uppercase tracking-wide text-slate-500">
            <th className="py-1 text-left">Unsur</th>
            <th className="py-1 text-left text-blue-600">△ABC</th>
            <th className="py-1 text-left text-teal-600">△DEF</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.k} className="border-t border-slate-100">
              <td className="py-1 font-bold text-slate-700">
                <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: r.color }} />
                {r.k} ↔ {r.c}
              </td>
              <td className="py-1 font-semibold text-blue-700">{r.ref}</td>
              <td className="py-1 font-semibold text-teal-700">{r.cp ?? '—'}</td>
              <td className="py-1 text-right">{r.ok === null ? '' : r.ok ? <span className="text-green-600">✓</span> : <span className="text-red-600">✗</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2">
        {rep ? (
          rep.congruent ? (
            <div className="space-y-1.5">
              <StatusBadge tone="good">KONGRUEN — semua unsur bersesuaian sama</StatusBadge>
              <div className="text-center text-[15px]">
                <KatexMath tex={`\\triangle ABC \\cong \\triangle DEF${s.method === 'sss' ? '\\;(\\text{S-S-S})' : s.method === 'sas' ? '\\;(\\text{S-Sd-S})' : ''}`} />
              </div>
              {mirrored && (
                <p className="text-[11.5px] leading-snug text-slate-500">
                  △DEF adalah bayangan cermin △ABC (urutan titik terbalik). Tetap kongruen: untuk berimpit, salinannya perlu dibalik.
                </p>
              )}
            </div>
          ) : (
            <StatusBadge tone="bad">Belum kongruen</StatusBadge>
          )
        ) : (
          <p className="text-[12px] text-slate-500">Selesaikan semua langkah untuk membandingkan △DEF dengan △ABC.</p>
        )}
      </div>
    </Section>
  );
};

const Options: React.FC = () => {
  const method = useKonstruksi((s) => s.method);
  const apexSide = useKonstruksi((s) => s.apexSide);
  return (
    <Section title="Atur Segitiga">
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">△ABC acuan</div>
      <div className="flex flex-wrap gap-1.5">
        {REF_PRESETS.map((p) => (
          <Chip
            key={p.label}
            active={false}
            color="#2563eb"
            onClick={() => {
              setKonstruksi({ ref: p.pts, impitT: null });
              frameAll();
            }}
          >
            {p.label}
          </Chip>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-slate-500">Atau seret titik A, B, C di kanvas.</p>
      {method !== 'kaku' && (
        <>
          <div className="mb-1 mt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Letak titik F</div>
          <div className="flex flex-wrap gap-1.5">
            <Chip active={apexSide === 1} color="#0d9488" onClick={() => setKonstruksi({ apexSide: 1, impitT: null })}>
              Sepihak (sama arah)
            </Chip>
            <Chip active={apexSide === -1} color="#0d9488" onClick={() => setKonstruksi({ apexSide: -1, impitT: null })}>
              Seberang alas (cermin)
            </Chip>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-slate-500">Seret D untuk memindah salinan, titik E untuk memutar arah alas.</p>
        </>
      )}
    </Section>
  );
};

export const KonstruksiPanel: React.FC = () => (
  <div className="space-y-3">
    <StepList />
    <MeasureTable />
    <Options />
  </div>
);

/* --------------------------------------------------------------------- dock */

export const KonstruksiDock: React.FC = () => {
  const s = useKonstruksi((st) => st);
  const n = STEPS[s.method].length;
  const ready = copyTriangle(s) !== null && (s.method === 'kaku' || s.stepT >= 1);
  const impitOn = s.impitT !== null;
  const turn = (d: number) => setKonstruksi((st) => ({ trace: { ...st.trace, rot: st.trace.rot + d }, impitT: null }));
  return (
    <>
      <DockButton onClick={() => goStep(-1)} disabled={s.step === 0} title="Langkah sebelumnya">
        <ChevronLeft className="h-4 w-4" /> Sebelumnya
      </DockButton>
      <span className="px-1 text-xs font-bold tabular-nums text-slate-500">
        {s.step + 1}/{n}
      </span>
      <DockButton primary={s.step < n - 1} onClick={() => goStep(1)} disabled={s.step >= n - 1} title="Langkah berikutnya">
        Langkah Berikutnya <ChevronRight className="h-4 w-4" />
      </DockButton>
      {s.method !== 'kaku' && (
        <DockButton onClick={replayStep} title="Ulangi animasi langkah ini">
          <Repeat className="h-4 w-4" />
        </DockButton>
      )}
      {s.method === 'kaku' && (
        <>
          <span className="mx-1 h-6 w-px bg-slate-200" />
          <DockButton onClick={() => turn(15)} title="Putar 15° berlawanan arah jarum jam">
            <RotateCcw className="h-4 w-4" /> 15°
          </DockButton>
          <DockButton onClick={() => turn(-15)} title="Putar 15° searah jarum jam">
            <RotateCw className="h-4 w-4" /> 15°
          </DockButton>
          <DockButton onClick={() => setKonstruksi((st) => ({ trace: { ...st.trace, flip: !st.trace.flip }, impitT: null }))} title="Balik (refleksi)">
            <FlipHorizontal2 className="h-4 w-4" /> Balik
          </DockButton>
        </>
      )}
      <span className="mx-1 h-6 w-px bg-slate-200" />
      <DockButton
        primary={ready && s.step >= n - 1 && !impitOn}
        disabled={!ready}
        onClick={() => setKonstruksi({ impitT: impitOn ? null : 0 })}
        title="Terbangkan △DEF ke atas △ABC"
      >
        <Layers className="h-4 w-4" /> {impitOn ? 'Kembalikan' : 'Uji Impit'}
      </DockButton>
    </>
  );
};
