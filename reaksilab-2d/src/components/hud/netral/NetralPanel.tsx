import React from 'react';
import { Droplet, Droplets, FlaskConical, Flame, NotebookPen, Pause, Play, RotateCcw, Snowflake, Thermometer } from 'lucide-react';
import { Chip, DockButton, Section, StatusBadge } from '../ui';
import { Formula } from '../../chem/Formula';
import {
  PRESETS,
  PRESET_ORDER,
  T0,
  THERMO,
  deltaT,
  eqDoseOf,
  flaskColor,
  fmt,
  heatToSurroundings,
  molOf,
  phAt,
  presetStatus,
  progressAt,
  residue,
  tempAt,
  zoneOf,
  ZONE_LABEL,
  type EqTerm,
  type ThermoId,
  type ThermoSide,
} from '../../../science/netral';
import { hFromPh, ohFromPh } from '../../../science/ph';
import {
  chooseReagent,
  dropReagent,
  getNetral,
  logPoint,
  queueDose,
  resetCup,
  resetTitration,
  setCup,
  setLab,
  setNetral,
  setPreset,
  useNetral,
  type Cup,
  type NetralSub,
} from '../../../store/netralStore';
import { exportRows, useDataLog } from '../../../store/dataLog';
import { useUi } from '../../../store/uiStore';

/* ============================================================================
 * Modul 3 HUD: Nav (3A / 3B), Panel (inspektor ≤ 330 px), Dock (aksi).
 * ========================================================================== */

const sci = (v: number) => {
  if (v === 0) return '0';
  const e = Math.floor(Math.log10(v));
  const m = v / 10 ** e;
  return `${m.toFixed(1).replace('.', ',')} × 10${String(e).replace('-', '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])}`;
};

const Eq: React.FC<{ r: EqTerm[]; p: EqTerm[] }> = ({ r, p }) => (
  <span className="text-[13px] font-semibold leading-relaxed text-slate-800">
    {r.map((t, i) => (
      <React.Fragment key={'r' + i}>
        {i > 0 && ' + '}
        <Formula f={t.f} coef={t.coef} state={t.state} />
      </React.Fragment>
    ))}
    {' → '}
    {p.map((t, i) => (
      <React.Fragment key={'p' + i}>
        {i > 0 && ' + '}
        <Formula f={t.f} coef={t.coef} state={t.state} />
      </React.Fragment>
    ))}
  </span>
);

const Row: React.FC<{ k: React.ReactNode; v: React.ReactNode; strong?: boolean }> = ({ k, v, strong }) => (
  <div className="flex items-baseline justify-between gap-2 py-0.5 text-xs">
    <span className="text-slate-500">{k}</span>
    <span className={`tabular-nums ${strong ? 'font-bold text-slate-900' : 'font-semibold text-slate-700'}`}>{v}</span>
  </div>
);

const Slider: React.FC<{ label: string; value: number; min: number; max: number; step: number; unit: string; color?: string; onChange: (v: number) => void; disabled?: boolean }> = ({
  label,
  value,
  min,
  max,
  step,
  unit,
  color = '#2563eb',
  onChange,
  disabled,
}) => (
  <label className={`block ${disabled ? 'opacity-50' : ''}`}>
    <div className="flex items-baseline justify-between text-xs">
      <span className="font-semibold text-slate-700">{label}</span>
      <span className="font-bold tabular-nums text-slate-900">
        {fmt(value, step < 0.1 ? 2 : step < 1 ? 1 : 0)} {unit}
      </span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-1.5 w-full cursor-pointer" style={{ accentColor: color }} />
  </label>
);

/* ------------------------------------------------------------------ Nav --- */

export const NetralNav: React.FC = () => {
  const sub = useNetral((s) => s.sub);
  const go = (v: NetralSub) => setNetral({ sub: v, selected: null, tap: 0 });
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1.5">
      <Chip active={sub === 'titrasi'} color="#0f172a" onClick={() => go('titrasi')} title="Sub-Lab 3A — Titrasi Netralisasi Bertahap & Kurva pH">
        <FlaskConical className="h-3.5 w-3.5" /> 3A Titrasi & Kurva pH
      </Chip>
      <Chip active={sub === 'kalor'} color="#0f172a" onClick={() => go('kalor')} title="Sub-Lab 3B — Komparator Eksoterm & Endoterm (Sistem vs Lingkungan)">
        <Thermometer className="h-3.5 w-3.5" /> 3B Eksoterm vs Endoterm
      </Chip>
    </div>
  );
};

/* ---------------------------------------------------------------- Panel --- */

const SELECT_INFO: Record<string, { title: string; text: string }> = {
  buret: { title: 'Buret', text: 'Tabung berskala untuk meneteskan larutan basa (NaOH) sedikit demi sedikit. Skala dibaca dari atas (0 mL) ke bawah. Putar keran untuk membuka — makin terbuka makin deras.' },
  labu: { title: 'Labu Erlenmeyer', text: 'Berisi larutan asam + indikator Bromtimol Biru. Bentuk kerucut memudahkan larutan digoyang (swirl) tanpa tumpah sehingga basa yang menetes cepat tercampur.' },
  phmeter: { title: 'pH meter digital', text: 'Elektroda kaca mengukur konsentrasi ion H⁺ dan menampilkannya sebagai pH = −log[H⁺] dengan ketelitian 0,1.' },
  reagen: { title: 'Zat penetral', text: 'Seret ke labu untuk menambahkan satu takaran. Basa lemah / sukar larut hanya larut selama masih ada asam, sisanya mengendap.' },
  kurva: { title: 'Kurva titrasi', text: 'pH dihitung dari mol H⁺ dan OH⁻ yang tersisa. Di dekat titik netral sedikit saja basa membuat pH melonjak tajam: itulah bentuk huruf S.' },
  'cup-exo': { title: 'Kalorimeter eksoterm', text: 'Sistem = zat yang larut/bereaksi. Lingkungan = air, gelas, termometer. Kalor keluar dari sistem sehingga suhu lingkungan naik.' },
  'cup-endo': { title: 'Kalorimeter endoterm', text: 'Sistem menyerap kalor dari lingkungan (air, gelas, termometer) sehingga suhu air turun dan uap air di udara mengembun di dinding gelas.' },
  energi: { title: 'Diagram tingkat energi', text: 'Eksoterm: energi produk lebih rendah daripada reaktan (ΔH < 0). Endoterm: energi produk lebih tinggi (ΔH > 0). Selisihnya adalah kalor yang dilepas atau diserap.' },
  grafik: { title: 'Grafik suhu–waktu', text: 'Termometer mengukur suhu LINGKUNGAN (air). Kurva naik = kalor masuk ke air dari sistem; kurva turun = kalor diambil dari air oleh sistem.' },
};

const Selected: React.FC = () => {
  const sel = useNetral((s) => s.selected);
  if (!sel || !SELECT_INFO[sel]) return null;
  const info = SELECT_INFO[sel];
  return (
    <Section title={info.title} accent="#7c3aed" right={<button type="button" className="text-[11px] font-semibold text-slate-400 hover:text-slate-700" onClick={() => setNetral({ selected: null })}>tutup</button>}>
      <p className="text-xs leading-relaxed text-slate-600">{info.text}</p>
    </Section>
  );
};

const TitrasiPanel: React.FC = () => {
  const preset = useNetral((s) => s.preset);
  const lab = useNetral((s) => s.lab);
  const added = useNetral((s) => s.added);
  const log = useNetral((s) => s.titration_log);
  const colorLabels = useUi((s) => s.colorLabels);
  const rows = useDataLog((s) => s.rows);
  const P = PRESETS[preset];
  const ph = phAt(preset, added, lab);
  const eq = eqDoseOf(preset, lab);
  const zone = zoneOf(added, eq);
  const col = flaskColor(preset, ph);
  const st = presetStatus(preset, ph);
  const nH = Math.max(0, lab.acidM * lab.acidMl - lab.baseM * added);
  const nOH = Math.max(0, lab.baseM * added - lab.acidM * lab.acidMl);
  const pts = log.filter((p) => (p.preset ?? 'lab') === preset);
  return (
    <>
      <Section title="Sampel & penetral" accent="#16a34a">
        <div className="grid grid-cols-2 gap-1.5">
          {PRESET_ORDER.map((id) => (
            <Chip key={id} active={preset === id} color="#15803d" onClick={() => setPreset(id)} className="!px-2">
              {PRESETS[id].label}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-[11px] leading-snug text-slate-500">
          Labu: <b className="text-slate-700">{P.sample}</b>. Ditambahkan: <b className="text-slate-700">{P.reagent}</b>
          {preset !== 'lab' && <> (<Formula f={P.reagentFormula} />)</>}.
        </p>
      </Section>

      {preset === 'lab' && (
        <Section title="Konsentrasi (dari mol)" accent="#2563eb">
          <div className="space-y-2">
            <Slider label="HCl di labu" value={lab.acidM} min={0.05} max={0.5} step={0.05} unit="M" color="#d97706" onChange={(v) => setLab({ acidM: v })} />
            <Slider label="Volume HCl" value={lab.acidMl} min={10} max={40} step={5} unit="mL" color="#d97706" onChange={(v) => setLab({ acidMl: v })} />
            <Slider label="NaOH di buret" value={lab.baseM} min={0.05} max={0.5} step={0.05} unit="M" onChange={(v) => setLab({ baseM: v })} />
          </div>
          <div className="mt-2 rounded-xl bg-green-50 px-2.5 py-1.5 text-[11px] leading-snug text-green-800">
            Titik netral bila mol NaOH = mol HCl: V = {fmt(lab.acidM, 2)} × {fmt(lab.acidMl, 0)} ÷ {fmt(lab.baseM, 2)} = <b>{eq > 50 ? `${fmt(eq, 1)} mL (melebihi buret 50 mL!)` : `${fmt(eq, 1)} mL`}</b>
          </div>
        </Section>
      )}

      <Section title="Pembacaan" accent={col.hex}>
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 rounded-xl ring-2 ring-slate-900/80" style={{ background: col.hex }} />
          <div className="min-w-0 flex-1">
            <div className="text-2xl font-extrabold tabular-nums text-slate-900">pH {fmt(ph, 2)}</div>
            <div className="text-[11px] font-semibold text-slate-500">
              Bromtimol: {col.name}
              {colorLabels && ` (${ph < 6.5 ? 'asam' : ph <= 7.5 ? 'netral' : 'basa'})`}
            </div>
          </div>
        </div>
        <div className="mt-2">
          <StatusBadge tone={zone === 'asam' ? 'warn' : zone === 'lonjakan' ? 'good' : 'info'}>{ZONE_LABEL[zone]}</StatusBadge>
        </div>
        <div className="mt-2 divide-y divide-slate-100">
          <Row k={preset === 'lab' ? 'NaOH ditambahkan' : 'Dosis'} v={`${fmt(added, 2)} ${P.unit}`} strong />
          <Row k="Titik netral pada" v={`${fmt(eq, 2)} ${P.unit}`} />
          <Row k="[H⁺]" v={`${sci(hFromPh(ph))} M`} />
          <Row k="[OH⁻]" v={`${sci(ohFromPh(ph))} M`} />
          {preset === 'lab' && <Row k="Sisa H⁺ / kelebihan OH⁻" v={`${fmt(nH, 2)} / ${fmt(nOH, 2)} mmol`} />}
          {preset !== 'lab' && residue(preset, added) > 0 && <Row k="Sisa padatan tak larut" v={`${fmt(residue(preset, added), 2)} ${P.unit}`} />}
        </div>
        {preset !== 'lab' && <p className={`mt-2 text-[11px] font-semibold leading-snug ${st.level === 'buruk' ? 'text-red-700' : st.level === 'baik' ? 'text-green-700' : st.level === 'sedang' ? 'text-amber-700' : 'text-blue-700'}`}>{st.text}</p>}
      </Section>

      <Selected />

      <Section title="Persamaan reaksi" accent="#0f172a">
        <Eq r={P.reactants} p={P.products} />
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
          Inti netralisasi: <Formula f="H+" state="aq" /> + <Formula f="OH-" state="aq" /> → <Formula f="H2O" state="l" />. Ion {P.spectators} tidak berubah (ion penonton).
        </p>
      </Section>

      <Section
        title="Data titrasi"
        accent="#7c3aed"
        right={
          <button type="button" className="text-[11px] font-semibold text-violet-700 hover:underline" onClick={() => exportRows(rows.filter((r) => r.module === 'netral' && r.experiment.startsWith('Titrasi')), 'reaksilab-titrasi.csv')}>
            Ekspor CSV
          </button>
        }
      >
        {pts.length === 0 ? (
          <p className="text-[11px] text-slate-500">Titik tercatat otomatis: awal, tiap {preset === 'lab' ? '5 mL' : `${fmt(P.steps[0] * 2, 1)} ${P.unit}`}, dan titik netral. Tekan "Catat titik" untuk menambah.</p>
        ) : (
          <table className="w-full text-[11px] tabular-nums">
            <thead>
              <tr className="text-left text-slate-400">
                <th className="font-semibold">{preset === 'lab' ? 'mL NaOH' : P.unit}</th>
                <th className="font-semibold">pH</th>
                <th className="font-semibold">keadaan</th>
              </tr>
            </thead>
            <tbody>
              {pts.slice(-8).map((p, i) => (
                <tr key={i} className={p.state ? 'font-bold text-green-700' : 'text-slate-700'}>
                  <td>{fmt(p.base_added_ml, 2)}</td>
                  <td>{fmt(p.ph, 2)}</td>
                  <td>{p.state ? 'netral (garam + air)' : p.ph < 6.5 ? 'asam' : p.ph <= 7.5 ? 'netral' : 'basa'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
};

const CupSection: React.FC<{ side: ThermoSide }> = ({ side }) => {
  const c = useNetral((s) => s[side]);
  const exo = side === 'exo';
  const r = THERMO[c.reagent];
  const options: ThermoId[] = exo ? ['naoh', 'netralisasi'] : ['nh4no3', 'urea'];
  const T = c.phase === 'bereaksi' || c.phase === 'selesai' ? tempAt(r, c.mass, c.t) : T0;
  const dT = deltaT(r, c.mass);
  const color = exo ? '#dc2626' : '#0284c7';
  return (
    <Section title={exo ? 'Kiri — Eksoterm' : 'Kanan — Endoterm'} accent={color}>
      <div className="flex flex-wrap gap-1.5">
        {options.map((id) => (
          <Chip key={id} active={c.reagent === id} color={color} onClick={() => chooseReagent(side, id)}>
            {id === 'naoh' ? 'NaOH(s)' : id === 'netralisasi' ? 'Netralisasi HCl+NaOH' : id === 'nh4no3' ? 'NH₄NO₃(s)' : 'Urea(s)'}
          </Chip>
        ))}
      </div>
      <div className="mt-2">
        <Eq r={r.reactants} p={r.products} />
      </div>
      <div className="mt-2">
        <Slider
          label={c.reagent === 'netralisasi' ? 'NaOH yang bereaksi' : 'Massa zat padat'}
          value={c.mass}
          min={r.massMin}
          max={r.massMax}
          step={0.1}
          unit="g"
          color={color}
          disabled={c.phase !== 'siap'}
          onChange={(v) => setCup(side, { mass: v })}
        />
        {c.reagent === 'netralisasi' && <p className="mt-1 text-[10px] text-slate-500">5,0 g NaOH = 0,125 mol = 50 mL NaOH 2,5 M dituang ke 50 mL HCl 2,5 M.</p>}
      </div>
      <div className="mt-2 divide-y divide-slate-100">
        <Row k="Suhu air (lingkungan)" v={`${fmt(T, 1)} °C`} strong />
        <Row k="Perkiraan suhu akhir" v={`${fmt(T0 + dT, 1)} °C (ΔT ${dT > 0 ? '+' : ''}${fmt(dT, 1)})`} />
        <Row k="n zat" v={`${fmt(molOf(r, c.mass), 3)} mol`} />
        <Row k="ΔH sistem" v={`${r.dH > 0 ? '+' : ''}${fmt(r.dH, 1)} kJ/mol`} />
        <Row k={exo ? 'Kalor dilepas ke air' : 'Kalor diserap dari air'} v={`${fmt(Math.abs(heatToSurroundings(r, c.mass)) / 1000, 2)} kJ`} />
        <Row k="Progres" v={c.phase === 'siap' ? 'belum ditambahkan' : c.phase === 'jatuh' ? 'menambahkan…' : `${Math.round(progressAt(c.t) * 100)}%`} />
      </div>
    </Section>
  );
};

const KalorPanel: React.FC = () => {
  const last = useNetral((s) => s.thermochemistry);
  return (
    <>
      <Section title="Sistem vs Lingkungan" accent="#0f172a">
        <ul className="space-y-1 text-[11px] leading-snug text-slate-600">
          <li>
            <b className="text-slate-900">Sistem</b> (di dalam garis putus-putus): partikel zat yang larut / bereaksi.
          </li>
          <li>
            <b className="text-slate-900">Lingkungan</b>: air pelarut, gelas kalorimeter, termometer — termometer mengukur suhu lingkungan.
          </li>
          <li>
            <b className="text-red-600">Eksoterm</b>: kalor mengalir sistem → lingkungan, suhu naik, ΔH &lt; 0.
          </li>
          <li>
            <b className="text-sky-700">Endoterm</b>: kalor mengalir lingkungan → sistem, suhu turun, ΔH &gt; 0.
          </li>
        </ul>
      </Section>
      <CupSection side="exo" />
      <CupSection side="endo" />
      <Selected />
      {last && (
        <Section title="Hasil terakhir" accent="#7c3aed">
          <div className="divide-y divide-slate-100">
            <Row k="Jenis" v={last.type} strong />
            <Row k="Arah kalor" v={last.heat_flow === 'system_to_surroundings' ? 'sistem → lingkungan' : 'lingkungan → sistem'} />
            <Row k="Suhu" v={`${fmt(last.temp_initial_c, 1)} → ${fmt(last.temp_final_c, 1)} °C`} />
          </div>
        </Section>
      )}
    </>
  );
};

export const NetralPanel: React.FC = () => {
  const sub = useNetral((s) => s.sub);
  return sub === 'kalor' ? <KalorPanel /> : <TitrasiPanel />;
};

/* ---------------------------------------------------------------- Dock --- */

const fmtStep = (v: number) => fmt(v, v % 1 === 0 ? 0 : (v * 10) % 1 === 0 ? 1 : 2);

export const NetralDock: React.FC = () => {
  const sub = useNetral((s) => s.sub);
  const preset = useNetral((s) => s.preset);
  const tap = useNetral((s) => s.tap);
  const exo = useNetral((s) => s.exo);
  const endo = useNetral((s) => s.endo);
  if (sub === 'kalor') {
    const busy = (c: Cup) => c.phase !== 'siap';
    return (
      <>
        <DockButton onClick={() => dropReagent('exo')} disabled={busy(exo)} title="Tambahkan zat ke kalorimeter kiri">
          <Flame className="h-4 w-4 text-red-600" /> Tambahkan ke Eksoterm
        </DockButton>
        <DockButton onClick={() => dropReagent('endo')} disabled={busy(endo)} title="Tambahkan zat ke kalorimeter kanan">
          <Snowflake className="h-4 w-4 text-sky-600" /> Tambahkan ke Endoterm
        </DockButton>
        <DockButton
          primary
          disabled={busy(exo) && busy(endo)}
          onClick={() => {
            dropReagent('exo');
            dropReagent('endo');
          }}
        >
          <Play className="h-4 w-4" /> Mulai Bersamaan
        </DockButton>
        <DockButton
          onClick={() => {
            resetCup('exo');
            resetCup('endo');
          }}
          title="Kosongkan kedua kalorimeter, suhu kembali 25 °C"
        >
          <RotateCcw className="h-4 w-4" /> Ulangi
        </DockButton>
      </>
    );
  }
  const P = PRESETS[preset];
  if (preset === 'lab') {
    return (
      <>
        <DockButton primary onClick={() => queueDose(1)} title="Buka keran sebentar: 1 mL NaOH (± 20 tetes)">
          <Droplets className="h-4 w-4" /> Teteskan Basa (+1 mL)
        </DockButton>
        <DockButton onClick={() => queueDose(0.1)} title="2 tetes NaOH">
          <Droplet className="h-4 w-4" /> +0,1 mL
        </DockButton>
        <DockButton active={tap > 0} onClick={() => setNetral({ tap: getNetral().tap > 0 ? 0 : 0.25 })} title="Biarkan keran terbuka sedikit (tetes kontinu)">
          {tap > 0 ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {tap > 0 ? 'Tutup Keran' : 'Tetes Kontinu'}
        </DockButton>
        <DockButton onClick={() => logPoint()} title="Catat pH dan volume saat ini ke Tabel Laporan">
          <NotebookPen className="h-4 w-4" /> Catat Titik
        </DockButton>
        <DockButton onClick={() => resetTitration()} title="Isi ulang buret dan labu">
          <RotateCcw className="h-4 w-4" /> Ulangi
        </DockButton>
      </>
    );
  }
  return (
    <>
      <DockButton primary onClick={() => queueDose(P.steps[0])}>
        <FlaskConical className="h-4 w-4" /> Tambah {P.reagent.split(' (')[0]} (+{fmtStep(P.steps[0])} {P.unit})
      </DockButton>
      <DockButton onClick={() => queueDose(P.steps[1])}>+{fmtStep(P.steps[1])} {P.unit}</DockButton>
      <DockButton onClick={() => logPoint()}>
        <NotebookPen className="h-4 w-4" /> Catat Titik
      </DockButton>
      <DockButton onClick={() => resetTitration()}>
        <RotateCcw className="h-4 w-4" /> Ulangi
      </DockButton>
    </>
  );
};
