import React from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Repeat, SkipBack, Wind, Zap } from 'lucide-react';
import { DISORDERS, DISORDER_IDS, HEALTHY } from '../../../data/gangguan';
import {
  AIR,
  AIR_LEVELS,
  SMOKING,
  SMOKING_LEVELS,
  TIMELINE_TICKS,
  computePaparan,
  fmtId,
  formatTime,
  sliderToYears,
  yearsToSlider,
} from '../../../math/paparan';
import { selectDisorder, setKlinik, setSub, stepDisorder, togglePlay, useKlinik, type KlinikSub } from '../../../store/klinikStore';
import { Chip, DockButton, Section, StatusBadge } from '../ui';

/* ============================================================================
 * Modul 4 — Klinik Gangguan, Rokok & Polusi Udara: nav, inspector, dock.
 * ========================================================================== */

const SUBS: Array<{ id: KlinikSub; label: string }> = [
  { id: '4a', label: '4A Gangguan Pernapasan' },
  { id: '4b', label: '4B Rokok & Polusi' },
];

export const KlinikNav: React.FC = () => {
  const sub = useKlinik((s) => s.sub);
  const disorder = useKlinik((s) => s.disorder);
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
        {SUBS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSub(s.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${sub === s.id ? 'bg-rose-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      {sub === '4a' && (
        <div className="frosted-hud flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-1 rounded-2xl p-1">
          {DISORDER_IDS.map((id) => {
            const d = DISORDERS[id];
            const on = disorder === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectDisorder(id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${on ? 'text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
                style={on ? { background: d.color } : undefined}
              >
                {d.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const KlinikPanel: React.FC = () => {
  const sub = useKlinik((s) => s.sub);
  return sub === '4a' ? <GangguanPanel /> : <PaparanPanel />;
};

export const KlinikDock: React.FC = () => {
  const sub = useKlinik((s) => s.sub);
  return sub === '4a' ? <GangguanDock /> : <PaparanDock />;
};

/* =========================================================== 4A inspector */

const CompareRow: React.FC<{ label: string; sick: number; healthy: number; min?: number; max?: number; unit?: string; color: string; note?: string }> = ({
  label,
  sick,
  healthy,
  min = 0,
  max = 100,
  unit = '%',
  color,
  note,
}) => {
  const pct = (v: number) => `${Math.max(3, Math.min(100, ((v - min) / (max - min)) * 100))}%`;
  return (
    <div>
      <div className="flex items-baseline justify-between text-[12px]">
        <span className="font-semibold text-slate-700">{label}</span>
        <span className="tabular-nums text-slate-500">
          <b style={{ color }}>
            {fmtId(sick)}
            {unit}
          </b>{' '}
          vs{' '}
          <b className="text-green-700">
            {fmtId(healthy)}
            {unit}
          </b>
        </span>
      </div>
      <div className="mt-1 space-y-0.5">
        <div className="h-1.5 rounded-full bg-slate-100">
          <div className="h-1.5 rounded-full bg-green-600" style={{ width: pct(healthy) }} />
        </div>
        <div className="h-1.5 rounded-full bg-slate-100">
          <div className="h-1.5 rounded-full" style={{ width: pct(sick), background: color }} />
        </div>
      </div>
      {note && <p className="mt-0.5 text-[10.5px] text-slate-400">{note}</p>}
    </div>
  );
};

const GangguanPanel: React.FC = () => {
  const id = useKlinik((s) => s.disorder);
  const serangan = useKlinik((s) => s.asmaSerangan);
  const d = DISORDERS[id];
  const relieved = id === 'asma' && !serangan;
  const cmp = relieved ? { aliran: 90, difusi: 98, spo2: 97 } : d.compare;
  return (
    <div className="space-y-3">
      <Section title={d.name} accent={d.color} right={<StatusBadge tone={d.infectious ? 'warn' : 'info'}>{d.infectious ? 'Menular' : 'Tidak menular'}</StatusBadge>}>
        <p className="text-[13px] font-bold leading-snug text-slate-800">{d.subtitle}</p>
        <p className="mt-0.5 text-[11.5px] text-slate-500">{d.kind}</p>
        {id === 'asma' && (
          <div className="mt-2 flex gap-1.5">
            <Chip active={serangan} color={d.color} onClick={() => setKlinik({ asmaSerangan: true })}>
              <Zap className="h-3.5 w-3.5" /> Serangan
            </Chip>
            <Chip active={!serangan} color="#15803d" onClick={() => setKlinik({ asmaSerangan: false })}>
              <Wind className="h-3.5 w-3.5" /> Reda
            </Chip>
          </div>
        )}
      </Section>
      <Section title="Penyebab" accent={d.color}>
        <p className="text-[12.5px] leading-snug text-slate-700">{d.penyebab}</p>
        {d.pemicu && (
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[12px] text-slate-600">
            {d.pemicu.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Gejala Utama" accent={d.color}>
        <ul className="list-disc space-y-0.5 pl-4 text-[12.5px] leading-snug text-slate-700">
          {d.gejala.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      </Section>
      <Section title="Dampak Fisiologis" accent={d.color}>
        <p className="text-[12.5px] leading-snug text-slate-700">{d.dampak}</p>
      </Section>
      <Section title="Perbandingan dengan Paru Sehat">
        <div className="space-y-2">
          <CompareRow label="Aliran udara" sick={cmp.aliran} healthy={HEALTHY.aliran} color={d.color} />
          <CompareRow label="Luas / efisiensi difusi" sick={cmp.difusi} healthy={HEALTHY.difusi} color={d.color} />
          <CompareRow label="SpO₂ (saturasi O₂ darah)" sick={cmp.spo2} healthy={HEALTHY.spo2} min={80} max={100} color={d.color} note="Normal 95–100%. Skala batang 80–100%." />
        </div>
        <p className="mt-2 text-[10.5px] leading-snug text-slate-400">Nilai indikatif untuk membandingkan, bukan nilai diagnosis.</p>
      </Section>
      <Section title="Pencegahan" accent="#15803d">
        <p className="text-[12.5px] leading-snug text-slate-700">{d.pencegahan}</p>
      </Section>
    </div>
  );
};

const GangguanDock: React.FC = () => {
  const id = useKlinik((s) => s.disorder);
  const animate = useKlinik((s) => s.animate);
  const serangan = useKlinik((s) => s.asmaSerangan);
  const d = DISORDERS[id];
  return (
    <>
      <DockButton onClick={() => stepDisorder(-1)} title="Gangguan sebelumnya">
        <ChevronLeft className="h-4 w-4" />
      </DockButton>
      <span className="min-w-[92px] px-1 text-center text-xs font-bold" style={{ color: d.color }}>
        {d.name}
      </span>
      <DockButton onClick={() => stepDisorder(1)} title="Gangguan berikutnya">
        <ChevronRight className="h-4 w-4" />
      </DockButton>
      <span className="mx-1 h-6 w-px bg-slate-200" />
      <DockButton primary={!animate} onClick={() => setKlinik({ animate: !animate })} title={animate ? 'Jeda animasi' : 'Jalankan animasi'}>
        {animate ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {animate ? 'Jeda' : 'Putar'}
      </DockButton>
      <DockButton onClick={() => setKlinik((s) => ({ replay: s.replay + 1, animate: true }))} title="Ulangi perkembangan gangguan">
        <Repeat className="h-4 w-4" /> Ulangi
      </DockButton>
      {id === 'asma' && (
        <>
          <span className="mx-1 h-6 w-px bg-slate-200" />
          <DockButton primary={!serangan} onClick={() => setKlinik({ asmaSerangan: !serangan })} title="Picu atau redakan serangan asma">
            {serangan ? <Wind className="h-4 w-4" /> : <Zap className="h-4 w-4" />} {serangan ? 'Redakan (inhaler)' : 'Picu Serangan'}
          </DockButton>
        </>
      )}
    </>
  );
};

/* =========================================================== 4B inspector */

const TONE_CLS = { good: 'bg-green-50 text-green-700 ring-green-200', warn: 'bg-amber-50 text-amber-700 ring-amber-200', bad: 'bg-red-50 text-red-700 ring-red-200' } as const;

const PaparanPanel: React.FC = () => {
  const smoking = useKlinik((s) => s.smoking);
  const air = useKlinik((s) => s.air);
  const u = useKlinik((s) => s.u);
  const recoveryOn = useKlinik((s) => s.recoveryOn);
  const stopYear = useKlinik((s) => s.stopYear);
  const years = sliderToYears(u);
  const r = computePaparan({ smoking, air, years, stopYear: recoveryOn ? stopYear : null });
  const a = AIR[air];
  const stopped = recoveryOn && years >= stopYear;

  const notes: string[] = [];
  if (r.exposed) {
    if (r.co_hemoglobin_binding_pct > 2)
      notes.push(`CO dari asap menduduki ±${fmtId(r.co_hemoglobin_binding_pct, 1)}% hemoglobin sejak hari pertama, sehingga O₂ yang terangkut berkurang.`);
    if (r.cilia_activity_pct < 85) notes.push('Iritasi asap membuat silia melambat, lalu lumpuh dan rontok; lendir & kotoran menumpuk sehingga muncul batuk berdahak.');
    if (r.tar_deposition_pct > 10) notes.push('Tar dan jelaga menempel di jaringan paru sehingga warnanya makin gelap.');
    if (r.vital_capacity_drop_pct > 5) notes.push('Dinding alveolus mulai rusak: kapasitas vital menurun dan napas lebih cepat terengah.');
  } else if (stopped) {
    notes.push('COHb kembali normal dalam ±1 hari setelah berhenti.');
    notes.push('Silia tumbuh kembali dalam beberapa minggu–bulan; lendir kembali tersapu.');
    notes.push('Risiko kanker paru turun perlahan selama bertahun-tahun; kerusakan emfisema tidak pulih.');
  } else {
    notes.push('Tanpa asap rokok dan dengan udara bersih, silia bekerja normal dan paru tetap merah muda.');
  }

  return (
    <div className="space-y-3">
      <Section title="Paparan Asap Rokok" accent="#78350f">
        <div className="flex flex-wrap gap-1.5">
          {SMOKING_LEVELS.map((k) => (
            <Chip key={k} active={smoking === k} color={k === 'bebas' ? '#15803d' : '#b45309'} onClick={() => setKlinik({ smoking: k })}>
              {SMOKING[k].label}
            </Chip>
          ))}
        </div>
        <p className="mt-1.5 text-[11.5px] leading-snug text-slate-500">{SMOKING[smoking].note}</p>
      </Section>
      <Section title="Polusi Udara (AQI / PM₂.₅)" accent="#64748b">
        <div className="flex flex-wrap gap-1.5">
          {AIR_LEVELS.map((k) => (
            <Chip key={k} active={air === k} color={k === 'bersih' ? '#15803d' : k === 'sedang' ? '#d97706' : '#dc2626'} onClick={() => setKlinik({ air: k })}>
              {AIR[k].label}
            </Chip>
          ))}
        </div>
        <div className={`mt-2 flex items-center justify-between rounded-xl px-3 py-2 text-[12px] ring-1 ${TONE_CLS[a.tone]}`}>
          <span>
            AQI ≈ <b className="text-[15px] tabular-nums">{a.aqi}</b>
          </span>
          <span>
            PM₂.₅ ≈ <b className="tabular-nums">{a.pm25}</b> µg/m³
          </span>
          <b>{a.category}</b>
        </div>
      </Section>
      <Section
        title="Simulasi Pemulihan"
        accent="#15803d"
        right={
          <Chip active={recoveryOn} color="#15803d" onClick={() => setKlinik({ recoveryOn: !recoveryOn })}>
            {recoveryOn ? 'Aktif' : 'Nonaktif'}
          </Chip>
        }
      >
        <label className={`block text-[12px] font-semibold ${recoveryOn ? 'text-slate-700' : 'text-slate-400'}`}>
          Berhenti terpapar di <b className="tabular-nums text-green-700">Tahun {fmtId(stopYear, 1)}</b>
        </label>
        <input
          type="range"
          min={0.5}
          max={9.5}
          step={0.5}
          value={stopYear}
          disabled={!recoveryOn}
          onChange={(e) => setKlinik({ stopYear: Number(e.target.value) })}
          className="mt-1 h-1.5 w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          style={{ accentColor: '#15803d' }}
        />
        <ul className="mt-2 space-y-1 text-[11.5px] leading-snug text-slate-600">
          <li>
            <b className="text-slate-800">COHb</b> normal lagi dalam ±1 hari.
          </li>
          <li>
            <b className="text-slate-800">Silia</b> tumbuh kembali dalam minggu–bulan.
          </li>
          <li>
            <b className="text-slate-800">Risiko kanker</b> turun perlahan, bertahun-tahun.
          </li>
          <li>
            <b className="text-slate-800">Emfisema</b> permanen: kerusakan alveolus tidak pulih.
          </li>
        </ul>
      </Section>
      <Section title={`Apa yang terjadi? · ${formatTime(years)}`}>
        <ul className="list-disc space-y-1 pl-4 text-[12.5px] leading-snug text-slate-700">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </Section>
      <p className="px-1 text-[10.5px] leading-snug text-slate-400">
        Model ilustratif. Dikalibrasi ke contoh: perokok aktif berat + AQI 165 selama 5 tahun → silia 25%, tar 68%, COHb 12%, kapasitas vital turun 22%.
      </p>
    </div>
  );
};

const PaparanDock: React.FC = () => {
  const u = useKlinik((s) => s.u);
  const playing = useKlinik((s) => s.playing);
  const years = sliderToYears(u);
  return (
    <>
      <DockButton primary onClick={togglePlay} title={playing ? 'Jeda time-lapse' : 'Putar time-lapse'}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Jeda' : 'Putar'}
      </DockButton>
      <DockButton onClick={() => setKlinik({ u: 0, playing: false })} title="Kembali ke Hari 1">
        <SkipBack className="h-4 w-4" />
      </DockButton>
      <div className="mx-2 flex w-[340px] max-w-[46vw] flex-col pt-1">
        <input
          type="range"
          min={0}
          max={1}
          step={0.001}
          value={u}
          aria-label="Waktu paparan"
          onChange={(e) => setKlinik({ u: Number(e.target.value), playing: false })}
          className="h-1.5 w-full cursor-pointer"
          style={{ accentColor: '#b45309' }}
        />
        <div className="relative mt-1 h-4">
          {TIMELINE_TICKS.map((tk, i) => (
            <button
              key={tk.label}
              type="button"
              onClick={() => setKlinik({ u: yearsToSlider(tk.years), playing: false })}
              className="absolute top-0 whitespace-nowrap text-[10.5px] font-semibold text-slate-500 hover:text-slate-900"
              style={{ left: `${tk.u * 100}%`, transform: i === 0 ? 'none' : i === TIMELINE_TICKS.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)' }}
            >
              {tk.label}
            </button>
          ))}
        </div>
      </div>
      <span className="min-w-[76px] rounded-lg bg-slate-100 px-2 py-1 text-center text-xs font-bold tabular-nums text-slate-800">{formatTime(years)}</span>
    </>
  );
};
