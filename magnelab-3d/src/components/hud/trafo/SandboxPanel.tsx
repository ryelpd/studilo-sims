import React from 'react';
import { ChevronsDown, ClipboardPlus, EyeOff, Lightbulb, StepForward } from 'lucide-react';
import { Chip, DockButton, FactorSlider, NumberInput, Section } from '../ui';
import { CASES, getTrafo, hideSteps, logCase, revealAll, revealNext, setAd, setKo, setLo, setTx, useTrafo, type TrafoState } from '../../../store/trafoStore';
import {
  ADAPTOR_ASK,
  KOMPAS_ASK,
  LORENTZ_ASK,
  PLN_KV,
  TRANSMISI_ASK,
  adaptorSteps,
  fmt,
  kompasSteps,
  lorentz,
  lorentzSteps,
  transmisiSteps,
  type LorentzVar,
  type Solution,
} from '../../../science/trafo';

/* ============================================================================
 * 4B — Guided Problem Sandbox (PRD TP 12, non-kuis): Diketahui (editable),
 * Ditanyakan (choose the target), Langkah Penyelesaian (step-by-step reveal).
 * Steps recompute live from the givens; there is no scoring.
 * ========================================================================== */

export function solutionOf(s: TrafoState): Solution {
  switch (s.kase) {
    case 'transmisi':
      return transmisiSteps({ P: s.tx.P_kW * 1e3, V: s.tx.V_kV * 1e3, R: s.tx.R, Vgen: s.tx.Vgen_kV * 1e3 }, s.tx.ask);
    case 'adaptor':
      return adaptorSteps({ Vp: s.ad.Vp, Vs: s.ad.Vs, Np: s.ad.Np, Is: s.ad.Is, eta: s.ad.etaPct / 100 }, s.ad.ask);
    case 'lorentz':
      return lorentzSteps(s.lo, s.lo.ask, s.lo);
    default:
      return kompasSteps(s.ko, s.ko.ask);
  }
}

export const SandboxDock: React.FC = () => {
  const s = useTrafo((st) => st);
  const sol = solutionOf(s);
  const shown = s.revealed[s.kase];
  return (
    <DockButton primary disabled={shown >= sol.steps.length} onClick={() => revealNext(sol.steps.length)}>
      <StepForward className="h-4 w-4" />
      {shown >= sol.steps.length ? 'Semua langkah terbuka' : `Buka langkah ${shown + 1}`}
    </DockButton>
  );
};

const Row: React.FC<{ label: React.ReactNode; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-center justify-between gap-2 text-xs">
    <span className="font-semibold text-slate-700">{label}</span>
    <span className="flex items-center gap-1 text-slate-500">{children}</span>
  </div>
);

const AskChips = <T extends string>({ options, value, onChange }: { options: Array<{ id: T; label: string }>; value: T; onChange: (v: T) => void }) => (
  <div className="flex flex-wrap gap-1.5">
    {options.map((o) => (
      <Chip key={o.id} active={o.id === value} onClick={() => onChange(o.id)} color="#7c3aed">
        {o.label}
      </Chip>
    ))}
  </div>
);

const logKv = (v: number) => Math.log10(v);

const GivenInputs: React.FC = () => {
  const s = useTrafo((st) => st);
  if (s.kase === 'transmisi') {
    const t = s.tx;
    return (
      <div className="space-y-2.5">
        <Row label="Daya dikirim P">
          <NumberInput value={t.P_kW} onChange={(v) => setTx({ P_kW: Math.max(1, v) })} width="w-20" /> kW
        </Row>
        <label className="block">
          <span className="flex items-baseline justify-between">
            <span className="text-xs font-bold text-slate-800">Tegangan transmisi V</span>
            <span className="text-xs font-bold tabular-nums text-amber-700">{fmt(t.V_kV)} kV</span>
          </span>
          <input
            type="range"
            min={logKv(1)}
            max={logKv(500)}
            step={0.001}
            value={logKv(t.V_kV)}
            onChange={(e) => {
              const v = 10 ** Number(e.target.value);
              setTx({ V_kV: v < 10 ? Math.round(v * 10) / 10 : Math.round(v) });
            }}
            className="mt-1 h-1.5 w-full cursor-pointer"
            style={{ accentColor: '#b45309' }}
          />
          <div className="mt-1 flex flex-wrap gap-1">
            {PLN_KV.map((k) => (
              <Chip key={k} active={t.V_kV === k} onClick={() => setTx({ V_kV: k })} color="#b45309" className="!px-2 !py-1 !text-[11px]">
                {k} kV
              </Chip>
            ))}
          </div>
          <span className="mt-1 block text-[11px] leading-snug text-slate-500">20 kV jaringan distribusi · 70/150 kV SUTT · 275/500 kV SUTET</span>
        </label>
        <Row label="Hambatan kabel R">
          <NumberInput value={t.R} onChange={(v) => setTx({ R: Math.max(0.01, v) })} /> Ω
        </Row>
        <Row label="Tegangan generator">
          <NumberInput value={t.Vgen_kV} onChange={(v) => setTx({ Vgen_kV: Math.max(0.1, v) })} /> kV
        </Row>
      </div>
    );
  }
  if (s.kase === 'adaptor') {
    const a = s.ad;
    return (
      <div className="space-y-2.5">
        <Row label="Tegangan PLN Vp">
          <NumberInput value={a.Vp} onChange={(v) => setAd({ Vp: Math.max(1, v) })} /> V
        </Row>
        <div>
          <Row label="Tegangan keluaran Vs">
            <NumberInput value={a.Vs} onChange={(v) => setAd({ Vs: Math.max(0.5, v) })} /> V
          </Row>
          <div className="mt-1 flex gap-1">
            {[12, 9, 5].map((v) => (
              <Chip key={v} active={a.Vs === v} onClick={() => setAd({ Vs: v })} color="#0369a1" className="!px-2 !py-1 !text-[11px]">
                {v} V
              </Chip>
            ))}
          </div>
        </div>
        <Row label="Lilitan primer Np">
          <NumberInput value={a.Np} onChange={(v) => setAd({ Np: Math.max(1, Math.round(v)) })} width="w-20" />
        </Row>
        <Row label="Arus keluaran Is">
          <NumberInput value={a.Is} onChange={(v) => setAd({ Is: Math.max(0.01, v) })} /> A
        </Row>
        <FactorSlider label="Efisiensi η" value={a.etaPct} min={40} max={100} unit="%" color="#7c3aed" onChange={(v) => setAd({ etaPct: v })} />
      </div>
    );
  }
  if (s.kase === 'lorentz') {
    const l = s.lo;
    const spec: Record<LorentzVar, { label: string; unit: string; min: number; max: number; step: number }> = {
      B: { label: 'Kuat medan B', unit: 'T', min: 0.05, max: 1.5, step: 0.05 },
      I: { label: 'Kuat arus I', unit: 'A', min: 0.5, max: 10, step: 0.5 },
      L: { label: 'Panjang kawat L', unit: 'm', min: 0.02, max: 0.3, step: 0.01 },
      F: { label: 'Gaya F', unit: 'N', min: 0.01, max: 2, step: 0.01 },
    };
    return (
      <div className="space-y-2.5">
        {(['B', 'I', 'L', 'F'] as LorentzVar[])
          .filter((k) => k !== l.ask)
          .map((k) => (
            <FactorSlider key={k} label={spec[k].label} value={l[k]} min={spec[k].min} max={spec[k].max} step={spec[k].step} unit={spec[k].unit} color={k === 'B' ? '#0072B2' : k === 'I' ? '#E69F00' : k === 'F' ? '#D55E00' : '#475569'} format={(v) => fmt(v)} onChange={(v) => setLo({ [k]: v })} />
          ))}
        <div className="flex flex-wrap gap-1.5">
          <Chip active={l.flipI} onClick={() => setLo({ flipI: !l.flipI })} color="#E69F00">
            Balik arah arus
          </Chip>
          <Chip active={l.flipB} onClick={() => setLo({ flipB: !l.flipB })} color="#0072B2">
            Balik kutub magnet
          </Chip>
        </div>
      </div>
    );
  }
  const k = s.ko;
  return (
    <div className="space-y-2.5">
      <FactorSlider label="Azimut terbaca di kompas θm" value={k.bearingMag} min={0} max={359} unit="°" color="#D55E00" onChange={(v) => setKo({ bearingMag: v })} />
      <FactorSlider label="Deklinasi D (+ timur, − barat)" value={k.decl} min={-20} max={20} step={0.1} unit="°" color="#0072B2" format={(v) => fmt(v)} onChange={(v) => setKo({ decl: v })} />
      <FactorSlider label="Inklinasi I" value={k.incl} min={-90} max={90} step={0.5} unit="°" color="#009E73" format={(v) => fmt(v)} onChange={(v) => setKo({ incl: v })} />
      <Row label="Kuat medan Bumi B">
        <NumberInput value={k.B} onChange={(v) => setKo({ B: Math.max(1, v) })} /> μT
      </Row>
      <div className="flex flex-wrap gap-1">
        {[
          ['Jakarta', 0.8, -31.5],
          ['Pontianak', 0.5, -18],
          ['Jayapura', 4, -22],
        ].map(([n, d, i]) => (
          <Chip key={n as string} onClick={() => setKo({ decl: d as number, incl: i as number })} className="!px-2 !py-1 !text-[11px]">
            {n as string}
          </Chip>
        ))}
      </div>
      <span className="block text-[11px] leading-snug text-slate-500">Nilai kota bersifat perkiraan untuk latihan.</span>
    </div>
  );
};

const AskPicker: React.FC = () => {
  const s = useTrafo((st) => st);
  if (s.kase === 'transmisi') return <AskChips options={TRANSMISI_ASK} value={s.tx.ask} onChange={(ask) => setTx({ ask })} />;
  if (s.kase === 'adaptor') return <AskChips options={ADAPTOR_ASK} value={s.ad.ask} onChange={(ask) => setAd({ ask })} />;
  if (s.kase === 'kompas') return <AskChips options={KOMPAS_ASK} value={s.ko.ask} onChange={(ask) => setKo({ ask })} />;
  return (
    <AskChips
      options={LORENTZ_ASK}
      value={s.lo.ask}
      onChange={(ask) => {
        // keep the set consistent: the old unknown becomes a given with its computed value
        const lo = getTrafo().lo;
        const solved = lorentz(lo, lo.ask);
        setLo({ ...solved, ask });
      }}
    />
  );
};

const INTRO: Record<string, string> = {
  transmisi: 'Pembangkit mengirim daya lewat kabel panjang. Trafo step-up menaikkan tegangan agar arus kecil, lalu trafo step-down menurunkannya lagi untuk rumah.',
  adaptor: 'Adaptor menurunkan tegangan PLN 220 V menjadi tegangan kecil untuk perangkat elektronik.',
  lorentz: 'Kawat ayun berarus di antara kutub magnet U menerima gaya Lorentz F = B·I·L.',
  kompas: 'Jarum kompas menunjuk utara magnet, bukan utara geografis. Selisihnya adalah sudut deklinasi.',
};

export const SandboxPanel: React.FC = () => {
  const s = useTrafo((st) => st);
  const sol = solutionOf(s);
  const shown = Math.min(s.revealed[s.kase], sol.steps.length);
  const label = CASES.find((c) => c.id === s.kase)!.label;
  return (
    <>
      <Section title={label} accent="#7c3aed">
        <p className="text-[11px] leading-snug text-slate-600">{INTRO[s.kase]}</p>
      </Section>
      <Section title="Diketahui" accent="#0f172a">
        <GivenInputs />
        <ul className="mt-2 space-y-0.5 rounded-xl bg-slate-50 p-2 text-[11px] text-slate-700 ring-1 ring-slate-200">
          {sol.given.map((g) => (
            <li key={g.sym} className="flex justify-between gap-2">
              <span>
                <b className="italic">{g.sym}</b> <span className="text-slate-500">({g.label})</span>
              </span>
              <span className="whitespace-nowrap font-semibold tabular-nums">{g.value}</span>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Ditanyakan" accent="#7c3aed">
        <AskPicker />
        <p className="mt-1.5 text-xs font-semibold text-slate-800">{sol.asked} = … ?</p>
      </Section>
      <Section
        title="Langkah penyelesaian"
        accent="#16a34a"
        right={
          <span className="text-[11px] font-semibold tabular-nums text-slate-500">
            {shown}/{sol.steps.length}
          </span>
        }
      >
        <ol className="space-y-1.5">
          {sol.steps.map((st, i) =>
            i < shown ? (
              <li key={i} className="rounded-xl bg-white p-2 ring-1 ring-emerald-200">
                <div className="text-[11px] font-bold text-emerald-800">
                  Langkah {i + 1}. {st.title}
                </div>
                <div className="mt-0.5 font-mono-tech text-[12px] text-slate-800">{st.formula}</div>
                <div className="font-mono-tech text-[12px] text-slate-600">{st.work}</div>
                <div className="font-mono-tech text-[12.5px] font-bold text-slate-900">{st.result}</div>
                {st.note && <div className="mt-0.5 text-[11px] leading-snug text-slate-500">{st.note}</div>}
              </li>
            ) : (
              <li key={i} className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 p-2 text-[11px] font-semibold text-slate-400">
                <Lightbulb className="h-3.5 w-3.5" /> Langkah {i + 1} — coba pikirkan dulu, lalu buka.
              </li>
            ),
          )}
        </ol>
        {shown >= sol.steps.length && (
          <div className="mt-2 rounded-xl bg-emerald-50 p-2 text-xs font-bold text-emerald-900 ring-1 ring-emerald-200">Jawaban: {sol.answer}</div>
        )}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Chip active onClick={() => revealNext(sol.steps.length)} disabled={shown >= sol.steps.length} color="#16a34a">
            <StepForward className="h-3.5 w-3.5" /> Langkah berikutnya
          </Chip>
          <Chip onClick={() => revealAll(sol.steps.length)} disabled={shown >= sol.steps.length}>
            <ChevronsDown className="h-3.5 w-3.5" /> Buka semua
          </Chip>
          <Chip onClick={hideSteps} disabled={!shown}>
            <EyeOff className="h-3.5 w-3.5" /> Tutup
          </Chip>
          <Chip onClick={() => logCase(sol.answer)} title="Simpan diketahui & hasil ke Tabel Data Eksperimen">
            <ClipboardPlus className="h-3.5 w-3.5" /> Catat
          </Chip>
        </div>
        <p className="mt-1.5 text-[10.5px] leading-snug text-slate-500">Ubah nilai diketahui kapan saja — langkah dan simulasi 3D ikut menghitung ulang. Tidak ada skor.</p>
      </Section>
    </>
  );
};
