import React from 'react';
import { ArrowLeftRight, ClipboardPlus, Download, Image, Magnet, Play, Pause, Repeat, Snail } from 'lucide-react';
import { Chip, DockButton, FactorSlider, Section, ShareBar, StatusBadge, SubTabs } from '../ui';
import { OKABE } from '../../three/kit/colors';
import { downloadCanvasPng, downloadCsv } from '../../../store/dataLog';
import {
  FARADAY_SCENE,
  clearHistory,
  getInduksi,
  live,
  logFaraday,
  logMachine,
  m3Record,
  setInduksi,
  setSub,
  toggleCore,
  useInduksi,
  useLive,
  type GalvoRange,
  type InduksiSub,
  type Part,
} from '../../../store/induksiStore';
import { DYNAMO, FARADAY, MACHINES, TURNS, bikeSpeedKmh, fmt, frequency, rms, type Machine } from '../../../science/induksi';
import { FluxEmfChart } from './FluxEmfChart';

/* Modul 3 — HUD: sub-lab chips, inspector (live readings, Φ/ε charts,
 * variables, comparator table, part info) and the contextual dock. */

const TABS: Array<{ id: InduksiSub; label: string }> = [
  { id: '3a', label: '3A · Faraday' },
  { id: '3b', label: '3B · Generator' },
];
const MACHINE_ORDER: Machine[] = ['dinamo', 'ac', 'dc'];

const PART_INFO: Record<Part, { title: string; text: string }> = {
  magnet: { title: 'Magnet batang', text: 'Sumber garis gaya magnet. Saat digerakkan mendekati atau menjauhi kumparan, jumlah garis gaya yang menembus kumparan (fluks Φ) berubah.' },
  kumparan: { title: 'Kumparan', text: 'Kawat tembaga berenamel yang dililit. Perubahan fluks di dalamnya menimbulkan GGL induksi; makin banyak lilitan N, makin besar GGL (ε = −N·ΔΦ/Δt).' },
  galvanometer: { title: 'Galvanometer', text: 'Pengukur arus kecil dengan jarum nol di tengah. Jarum menyimpang ke kanan atau ke kiri sesuai arah arus induksi.' },
  inti: { title: 'Inti besi lunak', text: 'Besi lunak memusatkan garis gaya magnet di dalam kumparan sehingga perubahan fluks (dan GGL) jauh lebih besar.' },
  rel: { title: 'Rel aluminium', text: 'Lintasan lurus magnet melewati lubang kumparan. Aluminium tidak tertarik magnet, jadi tidak mengganggu medan.' },
  rotor: { title: 'Rotor (bagian berputar)', text: 'Pada dinamo sepeda rotornya magnet; pada generator AC/DC rotornya kumparan (jangkar).' },
  stator: { title: 'Stator (bagian diam)', text: 'Pada dinamo sepeda statornya kumparan; pada generator AC/DC statornya magnet tetap (U di atas, S di bawah).' },
  cincin: { title: 'Cincin', text: 'Generator AC memakai 2 cincin luncur utuh sehingga arus keluar tetap bolak-balik. Generator DC memakai 1 cincin belah (komutator) yang menukar sambungan setiap setengah putaran sehingga arus keluar searah.' },
  sikat: { title: 'Sikat karbon', text: 'Batang grafit yang ditekan pegas ke cincin agar arus bisa mengalir dari bagian yang berputar ke kabel yang diam.' },
  lampu: { title: 'Lampu', text: 'Beban listrik. Makin cepat putaran, makin besar GGL sehingga lampu makin terang. Pada putaran sangat lambat lampu AC tampak berkedip.' },
  osiloskop: { title: 'Osiloskop', text: 'Menampilkan GGL ε terhadap waktu. AC: gelombang sinus bolak-balik; DC: gelombang searah berdenyut |sin|.' },
  roda: { title: 'Roda sepeda', text: 'Ban memutar roda kecil (rol) dinamo. Karena jari-jari rol jauh lebih kecil, magnet dinamo berputar puluhan kali lebih cepat daripada roda.' },
  engkol: { title: 'Engkol', text: 'Energi gerak dari tangan memutar kumparan. Energi gerak diubah menjadi energi listrik.' },
};

/* -------------------------------------------------------------------- nav --- */

export const InduksiNav: React.FC = () => {
  const sub = useInduksi((s) => s.sub);
  const machine = useInduksi((s) => s.machine);
  const turns = useInduksi((s) => s.coil_turns);
  return (
    <SubTabs tabs={TABS} value={sub} onChange={setSub}>
      {sub === '3b' &&
        MACHINE_ORDER.map((m) => (
          <Chip key={m} active={machine === m} color="#0f766e" onClick={() => setInduksi({ machine: m, selected: null })}>
            {MACHINES[m].name}
          </Chip>
        ))}
      {sub === '3a' &&
        TURNS.map((n) => (
          <Chip key={n} active={turns === n} color="#9a3412" onClick={() => setInduksi({ coil_turns: n })} title={`Kumparan ${n} lilitan`}>
            N = {n}
          </Chip>
        ))}
    </SubTabs>
  );
};

/* ------------------------------------------------------------------ panel --- */

const Reading: React.FC<{ label: string; value: string; unit: string; color?: string }> = ({ label, value, unit, color = '#0f172a' }) => (
  <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
    <div className="text-sm font-bold tabular-nums" style={{ color }}>
      {value} <span className="text-[11px] font-semibold text-slate-500">{unit}</span>
    </div>
  </div>
);

const SelectedPart: React.FC = () => {
  const sel = useInduksi((s) => s.selected);
  if (!sel) return null;
  const p = PART_INFO[sel];
  return (
    <Section title="Bagian terpilih" accent="#2563eb" right={<button type="button" className="text-[11px] font-semibold text-slate-500 hover:text-slate-800" onClick={() => setInduksi({ selected: null })}>tutup</button>}>
      <div className="text-sm font-bold text-slate-900">{p.title}</div>
      <p className="mt-0.5 text-xs leading-snug text-slate-600">{p.text}</p>
    </Section>
  );
};

const FaradayStatus: React.FC = () => {
  const emf = useLive((s) => s.emf);
  const v = useLive((s) => s.v);
  const x = useLive((s) => s.x);
  const northPlus = useInduksi((s) => s.northPlus);
  const range = useInduksi((s) => s.range);
  const I = (emf / FARADAY.rCircuit) * 1e6;
  const moving = Math.abs(v) > 0.004;
  const toward = moving && Math.sign(FARADAY_SCENE.coilX - x) === Math.sign(v);
  const lead = (v > 0) === northPlus ? 'U' : 'S';
  const strong = Math.abs(I) > range * 0.03;
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {!moving ? (
          <StatusBadge tone="info">Magnet diam → ΔΦ = 0, ε = 0</StatusBadge>
        ) : (
          <StatusBadge tone={strong ? 'warn' : 'info'}>
            {toward ? 'Bergerak masuk' : 'Bergerak keluar'} · kutub {lead} di depan
          </StatusBadge>
        )}
      </div>
      {moving && strong && (
        <p className="text-xs leading-snug text-slate-600">
          <b>Hukum Lenz:</b> ujung kumparan yang menghadap magnet menjadi kutub <b style={{ color: (toward ? lead : lead === 'U' ? 'S' : 'U') === 'U' ? OKABE.N : OKABE.S }}>{toward ? lead : lead === 'U' ? 'S' : 'U'}</b> sehingga magnet {toward ? 'ditolak' : 'ditarik'} — arus induksi selalu melawan perubahan fluks. Jarum menyimpang ke {I > 0 ? 'kanan (+)' : 'kiri (−)'}.
        </p>
      )}
    </div>
  );
};

const FaradayReadings: React.FC = () => {
  const emf = useLive((s) => s.emf);
  const phi = useLive((s) => s.phi);
  const v = useLive((s) => s.v);
  const peak = useLive((s) => s.peakEmf);
  return (
    <div className="grid grid-cols-2 gap-1.5">
      <Reading label="GGL ε" value={fmt(emf * 1000, 2)} unit="mV" color="#86198f" />
      <Reading label="Arus I" value={fmt((emf / FARADAY.rCircuit) * 1e6, 1)} unit="µA" color="#b45309" />
      <Reading label="Fluks Φ / lilitan" value={fmt(phi * 1e6, 2)} unit="µWb" color="#075985" />
      <Reading label="Kecepatan v" value={fmt(v, 2)} unit="m/s" color="#047857" />
      <div className="col-span-2 text-[11px] text-slate-500">
        ε puncak (4 s terakhir): <b className="tabular-nums text-slate-700">{fmt(peak * 1000, 2)} mV</b>
      </div>
    </div>
  );
};

const exportChartCsv = () => {
  const h = live.hist;
  const t0 = h.t[0] ?? 0;
  downloadCsv(
    'magnelab-faraday-fluks-ggl.csv',
    ['t (s)', 'Φ (µWb)', 'ε (mV)', 'v (m/s)'],
    h.t.map((t, i) => [Number((t - t0).toFixed(3)), Number((h.phi[i] * 1e6).toFixed(3)), Number((h.emf[i] * 1000).toFixed(3)), Number(h.v[i].toFixed(3))]),
  );
};

const Panel3A: React.FC = () => {
  const turns = useInduksi((s) => s.coil_turns);
  const core = useInduksi((s) => s.soft_iron_core);
  const northPlus = useInduksi((s) => s.northPlus);
  const auto = useInduksi((s) => s.auto);
  const autoHz = useInduksi((s) => s.autoHz);
  const range = useInduksi((s) => s.range);
  return (
    <>
      <Section title="Galvanometer & GGL" accent={OKABE.emf}>
        <FaradayReadings />
        <div className="mt-2">
          <FaradayStatus />
        </div>
      </Section>
      <Section
        title="Grafik Φ dan ε"
        accent={OKABE.B}
        right={
          <button type="button" title="Unduh data grafik (CSV)" onClick={exportChartCsv} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        }
      >
        <FluxEmfChart />
      </Section>
      <Section title="Variabel percobaan" accent="#9a3412">
        <div className="space-y-2.5">
          <div>
            <div className="mb-1 text-xs font-bold text-slate-800">Jumlah lilitan N</div>
            <div className="flex gap-1.5">
              {TURNS.map((n) => (
                <Chip key={n} active={turns === n} color="#9a3412" onClick={() => setInduksi({ coil_turns: n })}>
                  {n} lilitan
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 text-xs font-bold text-slate-800">Inti kumparan</div>
            <div className="flex gap-1.5">
              <Chip active={!core} color="#475569" onClick={() => core && toggleCore()}>
                Udara
              </Chip>
              <Chip active={core} color="#475569" onClick={() => !core && toggleCore()}>
                Besi lunak (×{FARADAY.coreGain})
              </Chip>
            </div>
            {core && <p className="mt-1 text-[11px] leading-snug text-slate-500">Inti mengisi lubang kumparan, jadi magnet hanya bisa didekatkan sampai mulut kumparan.</p>}
          </div>
          <div>
            <div className="mb-1 text-xs font-bold text-slate-800">Kutub yang menghadap kumparan</div>
            <div className="flex gap-1.5">
              <Chip active={northPlus} color={OKABE.N} onClick={() => setInduksi({ northPlus: true })}>
                U (utara)
              </Chip>
              <Chip active={!northPlus} color={OKABE.S} onClick={() => setInduksi({ northPlus: false })}>
                S (selatan)
              </Chip>
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Gerak otomatis</span>
              <Chip active={auto} color="#047857" onClick={() => setInduksi({ auto: !auto })}>
                {auto ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {auto ? 'Berjalan' : 'Mati'}
              </Chip>
            </div>
            <FactorSlider label="Frekuensi osilasi" value={autoHz} min={0.1} max={1.5} step={0.05} unit="Hz" color="#047857" format={(v) => fmt(v, 2)} onChange={(v) => setInduksi({ autoHz: v })} hint="Makin cepat magnet bergerak, makin cepat Φ berubah → ε makin besar." />
          </div>
          <div>
            <div className="mb-1 text-xs font-bold text-slate-800">Skala galvanometer</div>
            <div className="flex gap-1.5">
              {([100, 500, 1000] as GalvoRange[]).map((r) => (
                <Chip key={r} active={range === r} color="#334155" onClick={() => setInduksi({ range: r })}>
                  ±{r} µA
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </Section>
      <SelectedPart />
      <details className="rounded-2xl border border-slate-200/80 bg-white/70 px-3 py-2 text-xs text-slate-600">
        <summary className="cursor-pointer font-semibold text-slate-700">Data JSON (m3_faraday_induction)</summary>
        <JsonRecord />
      </details>
    </>
  );
};

const JsonRecord: React.FC = () => {
  useLive((s) => s.emf);
  return <pre className="mt-1 overflow-x-auto whitespace-pre text-[10.5px] leading-snug text-slate-700">{JSON.stringify({ m3_faraday_induction: m3Record() }, null, 2)}</pre>;
};

/* ------------------------------------------------------------------- 3B --- */

const Comparator: React.FC<{ active: Machine }> = ({ active }) => {
  const rows: Array<[string, (m: Machine) => string]> = [
    ['Rotor (berputar)', (m) => MACHINES[m].rotor],
    ['Stator (diam)', (m) => MACHINES[m].stator],
    ['Jenis cincin', (m) => MACHINES[m].ring],
    ['Gelombang keluaran', (m) => MACHINES[m].wave],
    ['Contoh penggunaan', (m) => MACHINES[m].use],
  ];
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full table-fixed border-separate border-spacing-0 text-[10.5px] leading-tight">
        <thead>
          <tr>
            <th className="w-[74px] p-1 text-left font-semibold text-slate-400">Bagian</th>
            {MACHINE_ORDER.map((m) => (
              <th key={m} className={`rounded-t-lg p-1 text-left font-bold ${m === active ? 'bg-teal-50 text-teal-800' : 'text-slate-700'}`}>
                <button type="button" className="text-left hover:underline" onClick={() => setInduksi({ machine: m, selected: null })}>
                  {MACHINES[m].name}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, f], ri) => (
            <tr key={label}>
              <td className="border-t border-slate-100 p-1 align-top font-semibold text-slate-500">{label}</td>
              {MACHINE_ORDER.map((m) => (
                <td key={m} className={`border-t border-slate-100 p-1 align-top text-slate-700 ${m === active ? `bg-teal-50 ${ri === rows.length - 1 ? 'rounded-b-lg' : ''}` : ''}`}>
                  {ri === 3 ? <WaveGlyph kind={MACHINES[m].output === 'DC' ? 'dc' : 'ac'} /> : null}
                  {f(m)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const WaveGlyph: React.FC<{ kind: 'ac' | 'dc' }> = ({ kind }) => {
  const pts = Array.from({ length: 41 }, (_, i) => {
    const t = (i / 40) * Math.PI * 4;
    const v = kind === 'ac' ? Math.sin(t) : Math.abs(Math.sin(t));
    return `${(i / 40) * 44 + 1},${(kind === 'ac' ? 8 : 13) - v * (kind === 'ac' ? 6 : 10)}`;
  }).join(' ');
  return (
    <svg viewBox="0 0 46 16" className="mb-0.5 block h-3.5 w-11">
      <line x1={0} x2={46} y1={kind === 'ac' ? 8 : 13} y2={kind === 'ac' ? 8 : 13} stroke="#cbd5e1" strokeWidth={1} />
      <polyline points={pts} fill="none" stroke="#0f766e" strokeWidth={1.6} />
    </svg>
  );
};

const MachineReadings: React.FC = () => {
  const machine = useInduksi((s) => s.machine);
  const omega = useLive((s) => s.omega);
  const wheel = useLive((s) => s.wheelOmega);
  const peak = useLive((s) => s.genPeak);
  const e = useLive((s) => s.genEmf);
  const rpm = (Math.abs(omega) * 60) / (2 * Math.PI);
  const ratedV = machine === 'dinamo' ? DYNAMO.ratedV : 4;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-1.5">
        <Reading label="GGL sesaat ε" value={fmt(e, 2)} unit="V" color="#86198f" />
        <Reading label="GGL puncak ε̂" value={fmt(peak, 2)} unit="V" color="#86198f" />
        <Reading label="Frekuensi" value={fmt(frequency(omega), 1)} unit="Hz" color="#0f766e" />
        <Reading label={machine === 'dinamo' ? 'Putaran magnet' : 'Putaran kumparan'} value={fmt(rpm, 0)} unit="rpm" />
        {machine === 'dinamo' && <Reading label="Kecepatan sepeda" value={fmt(bikeSpeedKmh(wheel), 1)} unit="km/jam" color="#047857" />}
        <Reading label={machine === 'dc' ? 'Rata-rata ≈' : 'Efektif (rms)'} value={fmt(machine === 'dc' ? (2 / Math.PI) * peak : rms(peak), 2)} unit="V" />
      </div>
      <ShareBar label="Kecerahan lampu" value={Math.min(1, Math.pow(rms(peak) / ratedV, 1.3))} color="#f59e0b" />
    </div>
  );
};

const Panel3B: React.FC = () => {
  const machine = useInduksi((s) => s.machine);
  const rpm = useInduksi((s) => s.rpm);
  const wheelRpm = useInduksi((s) => s.wheelRpm);
  const slowmo = useInduksi((s) => s.slowmo);
  const hand = useLive((s) => s.hand);
  const spec = MACHINES[machine];
  return (
    <>
      <Section title={spec.name} accent="#0f766e" right={<StatusBadge tone="info">{spec.output}</StatusBadge>}>
        <div className="space-y-2">
          {machine === 'dinamo' ? (
            <FactorSlider label="Putaran roda sepeda" value={wheelRpm} min={0} max={180} step={5} unit="rpm" color="#0f766e" onChange={(v) => setInduksi({ wheelRpm: v })} hint={`≈ ${fmt(bikeSpeedKmh((wheelRpm * 2 * Math.PI) / 60), 1)} km/jam. Rol dinamo berputar ${fmt(DYNAMO.rWheel / DYNAMO.rRoller, 0)}× lebih cepat dari roda. Seret ban untuk memutar dengan tangan.`} />
          ) : (
            <FactorSlider label="Kecepatan putar kumparan" value={rpm} min={0} max={600} step={10} unit="rpm" color="#0f766e" onChange={(v) => setInduksi({ rpm: v })} hint="Atau seret engkol di ujung kiri poros untuk memutar dengan tangan." />
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip active={slowmo} color="#7c3aed" onClick={() => setInduksi({ slowmo: !slowmo })}>
              <Snail className="h-3.5 w-3.5" /> Gerak lambat 0,1×
            </Chip>
            {hand && <StatusBadge tone="warn">Diputar tangan</StatusBadge>}
          </div>
          <MachineReadings />
        </div>
      </Section>
      <Section title="Tabel komparator" accent="#0f766e">
        <Comparator active={machine} />
        <p className="mt-2 text-[11px] leading-snug text-slate-500">
          {machine === 'dinamo'
            ? 'Dinamo sepeda: magnetnya yang berputar, kumparannya diam — tidak perlu cincin maupun sikat.'
            : machine === 'ac'
              ? 'Cincin luncur selalu menyambung ujung kumparan yang sama ke kabel yang sama → arus keluar berbalik arah setiap setengah putaran.'
              : 'Komutator menukar sambungan tepat saat GGL di kumparan berbalik → arus di kabel luar selalu searah.'}
        </p>
      </Section>
      <SelectedPart />
    </>
  );
};

export const InduksiPanel: React.FC = () => {
  const sub = useInduksi((s) => s.sub);
  return sub === '3a' ? <Panel3A /> : <Panel3B />;
};

/* ------------------------------------------------------------------- dock --- */

export const InduksiDock: React.FC = () => {
  const sub = useInduksi((s) => s.sub);
  const auto = useInduksi((s) => s.auto);
  const core = useInduksi((s) => s.soft_iron_core);
  const machine = useInduksi((s) => s.machine);
  const slowmo = useInduksi((s) => s.slowmo);
  if (sub === '3a')
    return (
      <>
        <DockButton active={auto} onClick={() => setInduksi({ auto: !auto })} title="Magnet bergerak maju-mundur masuk-keluar kumparan">
          {auto ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} Gerakkan Magnet Otomatis
        </DockButton>
        <DockButton onClick={() => setInduksi({ northPlus: !getInduksi().northPlus })} title="Balik kutub magnet (U ↔ S)">
          <ArrowLeftRight className="h-4 w-4" /> Balik Kutub U/S
        </DockButton>
        <DockButton active={core} onClick={toggleCore} title="Sisipkan / lepas inti besi lunak">
          <Magnet className="h-4 w-4" /> Inti Besi Lunak
        </DockButton>
        <DockButton onClick={clearHistory} title="Kosongkan grafik Φ–ε">
          <Repeat className="h-4 w-4" /> Ulang Grafik
        </DockButton>
        <DockButton primary onClick={logFaraday} title="Simpan ε puncak, N, inti, kecepatan ke Tabel Data">
          <ClipboardPlus className="h-4 w-4" /> Catat Data
        </DockButton>
      </>
    );
  return (
    <>
      <DockButton disabled={machine === 'dinamo'} onClick={() => setInduksi({ machine: machine === 'ac' ? 'dc' : 'ac' })} title="Tukar 2 cincin luncur (AC) ↔ cincin belah (DC)">
        <Repeat className="h-4 w-4" /> Ganti Cincin AC/DC
      </DockButton>
      <DockButton active={slowmo} onClick={() => setInduksi({ slowmo: !slowmo })} title="Perlambat waktu simulasi 10×">
        <Snail className="h-4 w-4" /> Gerak Lambat 0,1×
      </DockButton>
      <DockButton onClick={() => downloadCanvasPng(`magnelab-${machine}.png`)} title="Simpan gambar adegan (PNG)">
        <Image className="h-4 w-4" /> Simpan PNG
      </DockButton>
      <DockButton primary onClick={logMachine} title="Simpan kecepatan, frekuensi dan GGL puncak ke Tabel Data">
        <ClipboardPlus className="h-4 w-4" /> Catat Data
      </DockButton>
    </>
  );
};
