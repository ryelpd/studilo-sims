import React, { useState } from 'react';
import { ArrowRight, CloudRain, ClipboardPlus, Eraser, FileText, MousePointerClick, Pause, Play, Trash2 } from 'lucide-react';
import { DockButton, FactorSlider, Section, ShareBar, StatusBadge, SubTabs } from '../ui';
import {
  DND_TYPE,
  clearTool,
  logPlan,
  setKonservasi,
  setMode,
  setMonth,
  setPupuk,
  setScenario,
  togglePlay,
  toggleTool,
  useKonservasi,
  usePlan,
} from '../../../store/konservasiStore';
import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  INDICATORS,
  MAX_COUNT,
  MONTH_NAMES,
  SCENARIOS,
  SCENARIO_IDS,
  TOOLS,
  TOOL_GROUPS,
  derive,
  diagnose,
  fmt,
  isRainy,
  planNotes,
  rainAt,
  stateAt,
  toolUnavailable,
  type PlaceTool,
  type ScenarioId,
  type SoilState,
  type ToggleTool,
  type ToolId,
} from '../../../science/conservation';
import { ActionCard } from './ActionCard';

/* Modul 4 HUD: scenario tabs, Kotak Peralatan Solusi + dasbor evaluasi, time-lapse dock. */

const TABS: Array<{ id: ScenarioId; label: string }> = SCENARIO_IDS.map((id) => ({ id, label: `${SCENARIOS[id].no} · ${SCENARIOS[id].short}` }));

export const KonservasiNav: React.FC = () => {
  const scenario = useKonservasi((s) => s.scenario);
  return <SubTabs tabs={TABS} value={scenario} onChange={setScenario} />;
};

export const KonservasiPanel: React.FC = () => {
  const cardOpen = useKonservasi((s) => s.cardOpen);
  return (
    <>
      <Diagnosis />
      <Toolbox />
      <Dashboard />
      <button
        type="button"
        onClick={() => setKonservasi({ cardOpen: true, playing: false })}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-700 px-3 py-2.5 text-sm font-bold text-white shadow hover:bg-amber-800"
      >
        <FileText className="h-4 w-4" />
        Kartu Rencana Aksi & Ringkasan
      </button>
      {cardOpen && <ActionCard />}
    </>
  );
};

/* ------------------------------------------------------------------------ */

const Diagnosis: React.FC = () => {
  const scenario = useKonservasi((s) => s.scenario);
  const sc = SCENARIOS[scenario];
  const [more, setMore] = useState(false);
  const issues = diagnose(scenario, sc.init);
  return (
    <Section title={`Lahan ${sc.no} · diagnosis awal`} accent="#b45309">
      <p className="text-sm font-bold leading-snug text-slate-900">{sc.label}</p>
      <p className="text-[11px] text-slate-500">{sc.place}</p>
      <p className={`mt-1 text-xs text-slate-600 ${more ? '' : 'line-clamp-2'}`}>{sc.desc}</p>
      <button type="button" className="text-[11px] font-semibold text-amber-700 hover:underline" onClick={() => setMore(!more)}>
        {more ? 'Ringkas' : 'Selengkapnya'}
      </button>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {issues.map((n) => (
          <StatusBadge key={n.text} tone={n.tone}>
            {n.text}
          </StatusBadge>
        ))}
      </div>
    </Section>
  );
};

/* ------------------------------------------------------------------------ */

const Toolbox: React.FC = () => {
  const scenario = useKonservasi((s) => s.scenario);
  const mode = useKonservasi((s) => s.mode);
  const plot = useKonservasi((s) => s.plans[s.scenario]);
  const plan = usePlan();
  const [focus, setFocus] = useState<ToolId | null>(null);
  const info = focus ? TOOLS[focus] : null;

  const activate = (t: ToolId) => {
    setFocus(t);
    const k = TOOLS[t].kind;
    if (k === 'toggle') toggleTool(t as ToggleTool);
    else if (k === 'place') setMode(t as PlaceTool);
    else if (plot.pupuk === 0) setPupuk(100);
  };

  return (
    <Section
      title="Kotak Peralatan Solusi"
      accent="#15803d"
      right={
        <button
          type="button"
          title="Hapus penempatan: klik benda di lahan"
          onClick={() => setMode('hapus')}
          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${mode === 'hapus' ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
        >
          <Eraser className="h-3.5 w-3.5" /> Hapus
        </button>
      }
    >
      {mode && (
        <p className="mb-2 flex items-start gap-1.5 rounded-xl bg-sky-50 p-2 text-[11px] text-sky-900 ring-1 ring-sky-200">
          <MousePointerClick className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {mode === 'hapus' ? 'Klik lubang/tanaman/cacing di lahan untuk menghapusnya.' : `Klik permukaan lahan untuk menempatkan ${TOOLS[mode].label} (${plan.counts[mode]}/${MAX_COUNT[mode]}).`}
          <button type="button" onClick={() => setKonservasi({ mode: null })} className="ml-auto font-bold underline">
            Selesai
          </button>
        </p>
      )}
      <div className="space-y-2.5">
        {TOOL_GROUPS.map((g) => (
          <div key={g.cat}>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: CATEGORY_COLOR[g.cat] }}>
              Intervensi {CATEGORY_LABEL[g.cat]}
            </p>
            <div className="grid grid-cols-2 gap-1">
              {g.tools.map((t) => {
                const ti = TOOLS[t];
                const na = toolUnavailable(scenario, t);
                const on = ti.kind === 'toggle' ? plot.toggles[t as ToggleTool] : ti.kind === 'place' ? plan.counts[t as PlaceTool] > 0 : plot.pupuk > 0;
                const placing = mode === t;
                const count = ti.kind === 'place' ? plan.counts[t as PlaceTool] : null;
                return (
                  <button
                    key={t}
                    type="button"
                    draggable={!na}
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DND_TYPE, t);
                      e.dataTransfer.effectAllowed = 'copy';
                      setFocus(t);
                    }}
                    disabled={!!na}
                    title={na ?? `${ti.what} — klik${ti.kind === 'place' ? ' lalu klik lahan' : ''}, atau seret ke lahan`}
                    onClick={() => activate(t)}
                    className={`relative flex min-h-[38px] items-center gap-1.5 rounded-xl px-2 py-1.5 text-left text-[11px] font-semibold leading-tight transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      placing ? 'text-white ring-2 ring-offset-1' : on ? 'bg-white text-slate-900 ring-1' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                    style={placing ? { background: ti.color, ['--tw-ring-color' as string]: ti.color } : on ? { ['--tw-ring-color' as string]: ti.color, boxShadow: `inset 3px 0 0 ${ti.color}` } : undefined}
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: on || placing ? ti.color : '#cbd5e1' }} />
                    <span className="min-w-0 flex-1">{ti.label}</span>
                    {count !== null && count > 0 && <span className="rounded-full bg-slate-900/80 px-1.5 text-[10px] text-white">{count}</span>}
                    {ti.kind === 'toggle' && on && <span className="text-[10px] font-bold" style={{ color: ti.color }}>ON</span>}
                  </button>
                );
              })}
            </div>
            {g.cat === 'kimia' && (
              <div className="mt-2 rounded-xl bg-violet-50/60 p-2">
                <FactorSlider
                  label="Dosis pupuk NPK"
                  value={plot.pupuk}
                  min={0}
                  max={200}
                  step={10}
                  unit="% anjuran"
                  color={plot.pupuk > 120 ? '#dc2626' : '#7c3aed'}
                  onChange={(v) => {
                    setFocus('pupuk');
                    setPupuk(v);
                  }}
                  hint={plot.pupuk === 0 ? 'Belum dipupuk.' : plot.pupuk > 120 ? `Berlebih (± ${Math.round(plot.pupuk * 2.5)} kg/ha)!` : `± ${Math.round(plot.pupuk * 2.5)} kg/ha · 100% = tepat guna`}
                />
              </div>
            )}
          </div>
        ))}
      </div>
      {info && (
        <div className="mt-2 rounded-xl bg-slate-50 p-2 text-[11px] text-slate-700">
          <p className="font-bold" style={{ color: info.color }}>
            {info.label}
          </p>
          <p>{info.what}</p>
          <p className="mt-0.5 text-slate-500">{info.reason}</p>
          {info.kind === 'place' && plan.counts[info.id as PlaceTool] > 0 && (
            <button type="button" onClick={() => clearTool(info.id as PlaceTool)} className="mt-1 inline-flex items-center gap-1 font-semibold text-red-600 hover:underline">
              <Trash2 className="h-3 w-3" /> Hapus semua {info.label.toLowerCase()}
            </button>
          )}
        </div>
      )}
      <p className="mt-2 text-[10px] text-slate-400">Tip: seret alat ke lahan 3D, atau klik alat lalu klik lahan.</p>
    </Section>
  );
};

/* ------------------------------------------------------------------------ */

const Dashboard: React.FC = () => {
  const scenario = useKonservasi((s) => s.scenario);
  const month = useKonservasi((s) => s.month);
  const plan = usePlan();
  const m = Math.round(month * 10) / 10;
  const st = stateAt(scenario, plan, m);
  const d = derive(scenario, plan, m, st);
  const s0 = stateAt(scenario, plan, 0);
  const d0 = derive(scenario, plan, 0, s0);
  const notes = planNotes(scenario, plan, m);
  const sc = SCENARIOS[scenario];
  return (
    <Section title={`Dasbor evaluasi · Bulan ${fmt(Math.floor(m), 0)}`} accent="#2563eb">
      <div className="space-y-2">
        <ScoreRow label="Skor Fisik" sub="porositas & erosi" now={d.scores.fisik} before={d0.scores.fisik} color={CATEGORY_COLOR.fisik} />
        <ScoreRow label="Skor Kimia" sub="pH & hara" now={d.scores.kimia} before={d0.scores.kimia} color={CATEGORY_COLOR.kimia} />
        <ScoreRow label="Skor Biologis" sub="organisme & humus" now={d.scores.biologis} before={d0.scores.biologis} color={CATEGORY_COLOR.biologis} />
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-1">
        {INDICATORS.filter((i) => i.key !== 'contamination' || sc.init.contamination > 0).map((ind) => (
          <Indicator key={ind.key} label={ind.label} before={s0} now={st} k={ind.key} digits={ind.digits} unit={ind.unit} />
        ))}
        <MiniStat label="Cacing tanah" value={`${d.worms} ekor/m²`} />
        {sc.slope >= 8 ? <MiniStat label="Laju erosi" value={`${fmt(d.soilLoss, d.soilLoss < 10 ? 1 : 0)} t/ha/th`} tone={d.soilLoss > 10 ? 'bad' : 'good'} /> : <MiniStat label="Genangan" value={`${Math.round(d.ponding * 100)}%`} tone={d.ponding > 0.25 ? 'bad' : 'good'} />}
      </div>
      {notes.length > 0 && (
        <ul className="mt-2 space-y-1">
          {notes.slice(0, 5).map((n) => (
            <li key={n.text} className={`rounded-lg px-2 py-1 text-[11px] leading-snug ${n.tone === 'bad' ? 'bg-red-50 text-red-800' : n.tone === 'warn' ? 'bg-amber-50 text-amber-900' : n.tone === 'good' ? 'bg-green-50 text-green-800' : 'bg-sky-50 text-sky-900'}`}>
              {n.text}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[10px] text-slate-400">Skor = ringkasan bukti keseimbangan tanah (0–100), bukan nilai.</p>
    </Section>
  );
};

const ScoreRow: React.FC<{ label: string; sub: string; now: number; before: number; color: string }> = ({ label, sub, now, before, color }) => (
  <div>
    <ShareBar label={`${label} · ${sub}`} value={now / 100} color={color} text={now === before ? `${now}` : `${before} → ${now}`} />
  </div>
);

const Indicator: React.FC<{ label: string; before: SoilState; now: SoilState; k: keyof SoilState; digits: number; unit: string }> = ({ label, before, now, k, digits, unit }) => {
  const changed = Math.abs(now[k] - before[k]) >= (digits ? 0.05 : 0.5);
  const u = unit === '%' ? '%' : '';
  return (
    <div className="rounded-xl bg-slate-50 px-2 py-1">
      <div className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="flex items-center gap-1 text-xs font-bold tabular-nums text-slate-900">
        {changed && (
          <>
            <span className="font-semibold text-slate-400">
              {fmt(before[k], digits)}
              {u}
            </span>
            <ArrowRight className="h-3 w-3 text-slate-400" />
          </>
        )}
        {fmt(now[k], digits)}
        {u}
      </div>
    </div>
  );
};

const MiniStat: React.FC<{ label: string; value: string; tone?: 'good' | 'bad' }> = ({ label, value, tone }) => (
  <div className="rounded-xl bg-slate-50 px-2 py-1">
    <div className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
    <div className={`text-xs font-bold tabular-nums ${tone === 'bad' ? 'text-red-700' : tone === 'good' ? 'text-green-700' : 'text-slate-900'}`}>{value}</div>
  </div>
);

/* ------------------------------------------------------------------------ */

export const KonservasiDock: React.FC = () => {
  const month = useKonservasi((s) => s.month);
  const playing = useKonservasi((s) => s.playing);
  const rain = useKonservasi((s) => s.rain);
  const [logged, setLogged] = useState(false);
  const mi = Math.min(12, Math.floor(month + 1e-6));
  const autoRain = playing && isRainy(month);
  return (
    <>
      <DockButton primary onClick={togglePlay} title="Jalankan time-lapse Bulan 0 → 12 (dengan kejadian hujan)">
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        {playing ? 'Jeda' : month >= 12 ? 'Ulangi Pemulihan 12 Bulan' : 'Simulasikan Pemulihan 12 Bulan'}
      </DockButton>
      {[0, 3, 12].map((b) => (
        <DockButton key={b} active={!playing && Math.abs(month - b) < 0.05} onClick={() => setMonth(b)}>
          Bulan {b}
        </DockButton>
      ))}
      <div className="flex min-w-[118px] flex-col px-2" title={`Curah hujan ${rainAt(month)} mm`}>
        <span className="text-[11px] font-bold tabular-nums text-slate-700">
          Bulan {mi} · {MONTH_NAMES[mi]} {autoRain && <CloudRain className="inline h-3 w-3 text-sky-600" />}
        </span>
        <span className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
          <span className="block h-full rounded-full bg-amber-600" style={{ width: `${(month / 12) * 100}%` }} />
        </span>
      </div>
      <span className="mx-0.5 h-5 w-px bg-slate-200" />
      <DockButton active={rain} onClick={() => setKonservasi({ rain: !rain })} title="Hujan lebat: amati limpasan, erosi, dan genangan">
        <CloudRain className="h-4 w-4" />
        Hujan Lebat
      </DockButton>
      <DockButton
        onClick={() => {
          logPlan();
          setLogged(true);
          setTimeout(() => setLogged(false), 1500);
        }}
        title="Simpan kondisi lahan bulan ini ke Tabel Data Praktikum"
      >
        <ClipboardPlus className="h-4 w-4" />
        {logged ? 'Tercatat ✓' : 'Catat'}
      </DockButton>
      <DockButton onClick={() => setKonservasi({ cardOpen: true, playing: false })} title="Kartu Rencana Aksi & Ringkasan Analisis">
        <FileText className="h-4 w-4" />
        Kartu
      </DockButton>
    </>
  );
};
