import React from 'react';
import { ArrowLeftRight, Bell, ClipboardPlus, Compass as CompassIcon, Gauge, Hand, Image, Magnet, Play, Power, RotateCcw, ScanEye, Snail, Wrench, X, Zap } from 'lucide-react';
import { Chip, DockButton, FactorSlider, Section, StatusBadge, SubTabs } from '../ui';
import { downloadCanvasPng } from '../../../store/dataLog';
import { getUi, setUi, useUi } from '../../../store/uiStore';
import {
  assemble,
  kickCoil,
  log2A,
  log2B,
  log2C,
  log2D,
  resetRod,
  select,
  setElektro,
  setSub,
  useElektro,
  useElektroLive,
  type Conductor,
  type ElektroSub,
  type Mode2B,
  type Mode2C,
} from '../../../store/elektroStore';
import { clipsLifted, CLIP_MAX, fmt, fmtB, lorentzForce, loopCenterB, m2Record, MOTOR_STATE_LABEL, oersted, solenoidB, STRIP_LABEL, wireB, type StripMode } from '../../../science/elektro';
import { PART_INFO } from '../../three/scenes/elektro/partInfo';
import { OKABE } from '../../three/kit/colors';

/* ============================================================================
 * Modul 2 HUD — nav chips, inspector (≤ 330 px) and dock for 2A–2D.
 * ========================================================================== */

const TABS: Array<{ id: ElektroSub; label: string }> = [
  { id: '2a', label: '2A · Medan Arus' },
  { id: '2b', label: '2B · Elektromagnet' },
  { id: '2c', label: '2C · Gaya Lorentz' },
  { id: '2d', label: '2D · Rakit Motor' },
];

const CONDUCTORS: Array<{ id: Conductor; label: string }> = [
  { id: 'vertikal', label: 'Lurus vertikal' },
  { id: 'horizontal', label: 'Lurus horizontal' },
  { id: 'loop', label: 'Melingkar' },
  { id: 'solenoida', label: 'Solenoida' },
];
const MODES_2B: Array<{ id: Mode2B; label: string }> = [
  { id: 'eksperimen', label: 'Uji kekuatan' },
  { id: 'bel', label: 'Bel listrik' },
  { id: 'relai', label: 'Relai' },
  { id: 'katrol', label: 'Katrol besi tua' },
];
const MODES_2C: Array<{ id: Mode2C; label: string }> = [
  { id: 'rel', label: 'Rel Lorentz' },
  { id: 'motor', label: 'Motor DC / kipas' },
  { id: 'speaker', label: 'Speaker' },
  { id: 'galvano', label: 'Galvanometer' },
];
const STRIPS: StripMode[] = ['not_stripped', 'fully_stripped', 'half_stripped'];

/* -------------------------------------------------------------------- nav --- */

export const ElektroNav: React.FC = () => {
  const sub = useElektro((s) => s.sub);
  const conductor = useElektro((s) => s.conductor);
  const mode2b = useElektro((s) => s.mode2b);
  const mode2c = useElektro((s) => s.mode2c);
  const strip = useElektro((s) => s.stripMode);
  return (
    <SubTabs tabs={TABS} value={sub} onChange={setSub}>
      {sub === '2a' &&
        CONDUCTORS.map((c) => (
          <Chip key={c.id} active={conductor === c.id} onClick={() => setElektro({ conductor: c.id, selected: null })}>
            {c.label}
          </Chip>
        ))}
      {sub === '2b' &&
        MODES_2B.map((c) => (
          <Chip key={c.id} active={mode2b === c.id} onClick={() => setElektro({ mode2b: c.id, selected: null })}>
            {c.label}
          </Chip>
        ))}
      {sub === '2c' &&
        MODES_2C.map((c) => (
          <Chip key={c.id} active={mode2c === c.id} onClick={() => setElektro({ mode2c: c.id, selected: null })}>
            {c.label}
          </Chip>
        ))}
      {sub === '2d' &&
        STRIPS.map((m) => (
          <Chip key={m} active={strip === m} onClick={() => setElektro({ stripMode: m })}>
            {STRIP_LABEL[m]}
          </Chip>
        ))}
    </SubTabs>
  );
};

/* ---------------------------------------------------------------- shared --- */

const P: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="text-[12px] leading-snug text-slate-600">{children}</p>;

const Readout: React.FC<{ label: string; value: React.ReactNode; color?: string }> = ({ label, value, color = '#0f172a' }) => (
  <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 py-1 last:border-0">
    <span className="text-[12px] text-slate-500">{label}</span>
    <span className="text-[13px] font-bold tabular-nums" style={{ color }}>
      {value}
    </span>
  </div>
);

const CurrentConvention: React.FC = () => {
  const showE = useElektro((s) => s.showElectron);
  return (
    <Section title="Konvensi arus" accent={OKABE.I}>
      <div className="flex flex-wrap gap-1.5">
        <Chip active color="#b45309" title="Arah arus konvensional: dari kutub (+) ke (−). Dipakai di semua panah dan kaidah tangan kanan.">
          ▶ Arus konvensional I (+ → −)
        </Chip>
        <Chip active={showE} color="#0369a1" onClick={() => setElektro({ showElectron: !showE })} title="Tampilkan juga aliran elektron (titik-titik, garis putus-putus) yang arahnya berlawanan">
          ● Aliran elektron e⁻ (− → +)
        </Chip>
      </div>
      <P>Panah jingga padat = arus konvensional. {showE ? 'Titik biru dan panah putus-putus = elektron, bergerak berlawanan arah.' : 'Aktifkan aliran elektron untuk membandingkan.'}</P>
    </Section>
  );
};

const SelectedPart: React.FC = () => {
  const id = useElektro((s) => s.selected);
  const info = id ? PART_INFO[id] : null;
  if (!info) return null;
  return (
    <Section
      title="Bagian terpilih"
      accent="#7c3aed"
      right={
        <button type="button" onClick={() => select(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Tutup">
          <X className="h-3.5 w-3.5" />
        </button>
      }
    >
      <div className="text-sm font-bold text-slate-900">{info.title}</div>
      <P>{info.desc}</P>
    </Section>
  );
};

const HandHint: React.FC<{ text: string }> = ({ text }) => {
  const on = useUi((s) => s.rightHand);
  return (
    <div className="mt-2 flex items-start gap-2 rounded-xl bg-amber-50/80 p-2 ring-1 ring-amber-100">
      <Hand className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
      <div className="text-[12px] leading-snug text-amber-900">
        {text}{' '}
        <button type="button" className="font-semibold underline" onClick={() => setUi({ rightHand: !on })}>
          {on ? 'Sembunyikan tangan 3D' : 'Tampilkan tangan 3D'}
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------- 2A --- */

const Panel2A: React.FC = () => {
  const conductor = useElektro((s) => s.conductor);
  const current = useElektro((s) => s.current);
  const polarity = useElektro((s) => s.polarity);
  const pos = useElektro((s) => s.compassPos);
  const o = oersted(current, pos, polarity);
  return (
    <>
      <Section title="Sumber arus" accent={OKABE.I}>
        <FactorSlider label="Kuat arus I" value={current} min={0} max={5} step={0.1} unit="A" color="#b45309" format={(v) => fmt(v, 1)} onChange={(v) => setElektro({ current: v })} hint="Medan, pola serbuk besi dan simpangan kompas ikut menguat." />
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Chip onClick={() => setElektro({ polarity: polarity > 0 ? -1 : 1 })} title="Tukar kabel di kutub catu daya">
            <ArrowLeftRight className="h-3.5 w-3.5" /> Balik polaritas baterai
          </Chip>
          <StatusBadge tone={polarity > 0 ? 'info' : 'warn'}>{polarity > 0 ? 'Polaritas normal' : 'Polaritas dibalik'}</StatusBadge>
        </div>
      </Section>
      {conductor === 'vertikal' && (
        <Section title="Kawat lurus vertikal" accent={OKABE.B}>
          <P>Serbuk besi membentuk lingkaran-lingkaran sepusat di sekeliling kawat. Kompas kecil menyinggung lingkaran itu. Medan makin lemah jika makin jauh dari kawat.</P>
          <Readout label="B pada jarak 2 cm" value={fmtB(wireB(current, 0.02))} color={OKABE.B} />
          <Readout label="B pada jarak 10 cm" value={fmtB(wireB(current, 0.1))} color={OKABE.B} />
          <Readout label="Arah putaran B (dilihat dari atas)" value={current < 0.05 ? '—' : polarity > 0 ? 'berlawanan jarum jam' : 'searah jarum jam'} />
          <HandHint text="Genggam kawat: ibu jari searah arus I, lipatan keempat jari menunjukkan arah B." />
        </Section>
      )}
      {conductor === 'horizontal' && (
        <Section title="Percobaan Oersted" accent={OKABE.B}>
          <div className="mb-2 flex gap-1.5">
            <Chip active={pos === 'bawah'} onClick={() => setElektro({ compassPos: 'bawah' })}>
              Di bawah kawat
            </Chip>
            <Chip active={pos === 'atas'} onClick={() => setElektro({ compassPos: 'atas' })}>
              Di atas kawat
            </Chip>
          </div>
          <P>Kawat dibentangkan searah utara–selatan. Arus {polarity > 0 ? 'mengalir dari selatan ke utara' : 'mengalir dari utara ke selatan'}.</P>
          <Readout label="B kawat di jarum (r = 2 cm)" value={fmtB(o.bWire)} color={OKABE.B} />
          <Readout label="B Bumi (horizontal)" value="38 µT" />
          <Readout label="Simpangan jarum U" value={o.toward ? `${fmt(Math.abs(o.deg), 0)}° ke ${o.toward}` : '0° (menunjuk utara)'} color={o.toward ? '#b91c1c' : undefined} />
          <P>Pindahkan kompas ke sisi lain kawat atau balik arus: simpangan jarum berbalik arah.</P>
          <HandHint text="Ibu jari searah arus; di atas dan di bawah kawat lipatan jari menunjuk arah yang berlawanan." />
        </Section>
      )}
      {conductor === 'loop' && (
        <Section title="Kawat melingkar" accent={OKABE.B}>
          <P>Garis gaya dari tiap bagian lingkaran saling menguatkan di pusat: medan memusat dan lurus menembus tengah cincin. Satu sisi cincin berperilaku sebagai kutub U, sisi lain kutub S.</P>
          <Readout label="B di pusat (R = 5 cm)" value={fmtB(loopCenterB(current, 0.05))} color={OKABE.B} />
          <HandHint text="Lipat jari searah arus melingkar, ibu jari menunjuk arah B di pusat (sisi kutub U)." />
        </Section>
      )}
      {conductor === 'solenoida' && (
        <Section title="Solenoida" accent={OKABE.B}>
          <P>Medan di dalam kumparan kuat dan seragam; di luar polanya mirip magnet batang. Ujung tempat garis gaya keluar adalah kutub U. Balik polaritas → kutub U dan S bertukar.</P>
          <Readout label="B di dalam (N = 100, L = 10 cm)" value={fmtB(solenoidB(100, current, 0.1))} color={OKABE.B} />
          <Readout label="Kutub U di ujung" value={current < 0.05 ? '—' : polarity > 0 ? 'kanan' : 'kiri'} color={OKABE.N} />
          <HandHint text="Genggam solenoida dengan lipatan jari searah arus pada lilitan; ibu jari menunjuk kutub U." />
        </Section>
      )}
    </>
  );
};

/* -------------------------------------------------------------------- 2B --- */

const BELL_STEPS = ['Kontak tertutup → arus mengalir', 'Elektromagnet menarik jangkar', 'Pemukul mengenai lonceng — kontak terbuka', 'Arus putus → pegas menarik jangkar kembali'];

const Panel2B: React.FC = () => {
  const mode = useElektro((s) => s.mode2b);
  const turns = useElektro((s) => s.turns);
  const I = useElektro((s) => s.emCurrent);
  const core = useElektro((s) => s.core);
  const on = useElektro((s) => s.emOn);
  const slow = useElektro((s) => s.slowMo);
  const bellOn = useElektro((s) => s.bellOn);
  const relayOn = useElektro((s) => s.relayOn);
  const craneOn = useElektro((s) => s.craneOn);
  const craneX = useElektro((s) => s.craneX);
  const craneDown = useElektro((s) => s.craneDown);
  const phase = useElektroLive((s) => s.bellPhase);
  const carried = useElektroLive((s) => s.carried);
  const sorted = useElektroLive((s) => s.sorted);
  const xray = useUi((s) => s.xray);
  const n = clipsLifted(turns, I, core);
  if (mode === 'eksperimen')
    return (
      <Section title="Kekuatan elektromagnet" accent={OKABE.N}>
        <div className="mb-1 text-xs font-bold text-slate-800">Jumlah lilitan N</div>
        <div className="mb-2 flex gap-1.5">
          {[25, 50, 75, 100].map((t) => (
            <Chip key={t} active={turns === t} onClick={() => setElektro({ turns: t })}>
              {t}
            </Chip>
          ))}
        </div>
        <FactorSlider label="Kuat arus I" value={I} min={0} max={2} step={0.1} unit="A" color="#b45309" format={(v) => fmt(v, 1)} onChange={(v) => setElektro({ emCurrent: v })} />
        <div className="mb-1 mt-2 text-xs font-bold text-slate-800">Inti kumparan</div>
        <div className="flex gap-1.5">
          <Chip active={core === 'udara'} onClick={() => setElektro({ core: 'udara' })}>
            Udara (selongsong plastik)
          </Chip>
          <Chip active={core === 'besi'} onClick={() => setElektro({ core: 'besi' })}>
            Besi lunak
          </Chip>
        </div>
        <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 p-2.5 ring-1 ring-slate-100">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Klip terangkat</div>
            <div className="text-2xl font-extrabold tabular-nums text-slate-900">
              {on ? n : 0}
              <span className="text-sm font-semibold text-slate-400"> / {CLIP_MAX}</span>
            </div>
          </div>
          <StatusBadge tone={on ? 'good' : 'info'}>{on ? 'Sakelar ON' : 'Sakelar OFF'}</StatusBadge>
        </div>
        <P>Bandingkan: lilitan lebih banyak, arus lebih besar dan inti besi lunak → elektromagnet lebih kuat. Matikan sakelar: klip langsung jatuh karena besi lunak kehilangan kemagnetannya.</P>
        <P>
          {xray ? 'X-Ray: panah kecil = magnet elementer di dalam inti besi. ' : ''}Catat tiap percobaan ke Tabel Data untuk melihat polanya.
        </P>
      </Section>
    );
  if (mode === 'bel')
    return (
      <Section title="Bel listrik" accent={OKABE.N}>
        <div className="mb-2 flex flex-wrap gap-1.5">
          <Chip active={bellOn} color="#15803d" onClick={() => setElektro({ bellOn: !bellOn })}>
            <Bell className="h-3.5 w-3.5" /> {bellOn ? 'Tombol ditekan' : 'Tekan tombol bel'}
          </Chip>
          <Chip active={slow} color="#7c3aed" onClick={() => setElektro({ slowMo: !slow })}>
            <Snail className="h-3.5 w-3.5" /> Slow-motion 0,1×
          </Chip>
        </div>
        <ol className="space-y-1">
          {BELL_STEPS.map((t, i) => (
            <li key={t} className={`rounded-lg px-2 py-1 text-[12px] leading-snug ${bellOn && phase === i ? 'bg-amber-100 font-semibold text-amber-900' : 'text-slate-600'}`}>
              {i + 1}. {t}
            </li>
          ))}
        </ol>
        <P>{xray ? 'Tutup bel tembus pandang (X-Ray).' : 'Nyalakan X-Ray untuk membuka tutup bel.'} Siklus berulang belasan kali per detik — pakai slow-motion untuk mengamatinya.</P>
      </Section>
    );
  if (mode === 'relai')
    return (
      <Section title="Relai elektromagnetik" accent={OKABE.N}>
        <Chip active={relayOn} color="#15803d" onClick={() => setElektro({ relayOn: !relayOn })}>
          <Power className="h-3.5 w-3.5" /> Sakelar kecil {relayOn ? 'ON' : 'OFF'}
        </Chip>
        <div className="mt-2">
          <Readout label="Rangkaian kendali (baterai 3 V)" value={relayOn ? '0,05 A' : '0 A'} color="#b45309" />
          <Readout label="Rangkaian daya (aki 12 V, lampu)" value={relayOn ? '2,00 A' : '0 A'} color="#b45309" />
          <Readout label="Kontak relai" value={relayOn ? 'tertutup (NO)' : 'terbuka'} />
        </div>
        <P>Arus kecil membuat kumparan relai menjadi magnet, jangkar tertarik dan menutup kontak rangkaian daya. Dengan sakelar kecil, kita mengendalikan arus besar dengan aman.</P>
      </Section>
    );
  return (
    <Section title="Katrol elektromagnetik" accent={OKABE.N}>
      <div className="flex flex-wrap gap-1.5">
        <Chip active={craneOn} color="#15803d" onClick={() => setElektro({ craneOn: !craneOn })}>
          <Magnet className="h-3.5 w-3.5" /> Magnet {craneOn ? 'ON' : 'OFF'}
        </Chip>
        <Chip active={craneDown} onClick={() => setElektro({ craneDown: !craneDown })}>
          {craneDown ? 'Naikkan' : 'Turunkan'}
        </Chip>
      </div>
      <div className="mt-2">
        <FactorSlider label="Posisi lengan" value={craneX} min={0} max={1} step={0.01} format={(v) => (v < 0.15 ? 'tumpukan' : v > 0.85 ? 'area pemilahan' : `${Math.round(v * 100)}%`)} color="#ca8a04" onChange={(v) => setElektro({ craneX: v })} />
      </div>
      <Readout label="Besi terangkat" value={carried} />
      <Readout label="Sudah dipilah" value={sorted} />
      <P>Turunkan magnet ke tumpukan, nyalakan, naikkan, geser ke area pemilahan, lalu matikan. Aluminium dan tembaga tidak ikut terangkat.</P>
    </Section>
  );
};

/* -------------------------------------------------------------------- 2C --- */

const Panel2C: React.FC = () => {
  const mode = useElektro((s) => s.mode2c);
  const B = useElektro((s) => s.fieldB);
  const I = useElektro((s) => s.rodCurrent);
  const L = useElektro((s) => s.rodLength);
  const iDir = useElektro((s) => s.iDir);
  const bDir = useElektro((s) => s.bDir);
  const railOn = useElektro((s) => s.railOn);
  const motorOn = useElektro((s) => s.motorOn);
  const motorVolt = useElektro((s) => s.motorVolt);
  const motorDir = useElektro((s) => s.motorDir);
  const speakerOn = useElektro((s) => s.speakerOn);
  const speakerFreq = useElektro((s) => s.speakerFreq);
  const speakerVol = useElektro((s) => s.speakerVol);
  const galvo = useElektro((s) => s.galvoCurrent);
  const slow = useElektro((s) => s.slowMo);
  const rpm = useElektroLive((s) => s.motorRpm);
  const F = lorentzForce(B, I, L / 100);
  if (mode === 'rel')
    return (
      <>
        <Section title="F = B · I · L" accent={OKABE.F}>
          <FactorSlider label="Kuat medan B" value={B} min={0.05} max={1} step={0.05} unit="T" color={OKABE.B} format={(v) => fmt(v, 2)} onChange={(v) => setElektro({ fieldB: v })} />
          <FactorSlider label="Kuat arus I" value={I} min={0} max={5} step={0.1} unit="A" color="#b45309" format={(v) => fmt(v, 1)} onChange={(v) => setElektro({ rodCurrent: v })} />
          <FactorSlider label="Panjang kawat di medan L" value={L} min={5} max={20} step={1} unit="cm" color="#475569" onChange={(v) => setElektro({ rodLength: v })} hint="Jarak antar-rel = panjang batang yang dialiri arus." />
          <div className="mt-2 rounded-xl bg-orange-50 p-2.5 text-[13px] ring-1 ring-orange-100">
            <div className="font-semibold text-slate-700">
              F = {fmt(B, 2)} T × {fmt(I, 1)} A × {fmt(L / 100, 2)} m
            </div>
            <div className="text-lg font-extrabold tabular-nums" style={{ color: OKABE.F }}>
              F = {fmt(F, 3)} N
            </div>
            <div className="text-[12px] text-slate-600">Arah F: {railOn && I > 0 ? (iDir * bDir > 0 ? 'ke kanan' : 'ke kiri') : '— (sakelar OFF)'}</div>
          </div>
        </Section>
        <Section title="Arah arus & medan" accent={OKABE.B}>
          <div className="flex flex-wrap gap-1.5">
            <Chip onClick={() => setElektro({ iDir: iDir > 0 ? -1 : 1 })}>
              <ArrowLeftRight className="h-3.5 w-3.5" /> Balik arah I
            </Chip>
            <Chip onClick={() => setElektro({ bDir: bDir > 0 ? -1 : 1 })}>
              <Magnet className="h-3.5 w-3.5" /> Balik magnet (B)
            </Chip>
          </div>
          <Readout label="Arus pada batang" value={iDir > 0 ? 'mendekati pengamat' : 'menjauhi pengamat'} color="#b45309" />
          <Readout label="Kutub atas magnet" value={bDir > 0 ? 'U (B ke bawah)' : 'S (B ke atas)'} color={OKABE.B} />
          <HandHint text="Telapak tangan kanan terbuka: ibu jari = I, keempat jari = B, dorongan telapak = F." />
        </Section>
      </>
    );
  if (mode === 'motor')
    return (
      <Section title="Motor listrik DC / kipas" accent={OKABE.F}>
        <div className="flex flex-wrap gap-1.5">
          <Chip active={motorOn} color="#15803d" onClick={() => setElektro({ motorOn: !motorOn })}>
            <Power className="h-3.5 w-3.5" /> {motorOn ? 'ON' : 'OFF'}
          </Chip>
          <Chip onClick={() => setElektro({ motorDir: motorDir > 0 ? -1 : 1 })}>
            <ArrowLeftRight className="h-3.5 w-3.5" /> Balik polaritas
          </Chip>
          <Chip active={slow} color="#7c3aed" onClick={() => setElektro({ slowMo: !slow })}>
            <Snail className="h-3.5 w-3.5" /> 0,1×
          </Chip>
        </div>
        <FactorSlider label="Tegangan" value={motorVolt} min={0} max={12} step={0.5} unit="V" color="#b45309" format={(v) => fmt(v, 1)} onChange={(v) => setElektro({ motorVolt: v })} />
        <Readout label="Kecepatan" value={`${Math.round(rpm)} rpm`} />
        <P>Kedua sisi kumparan mendapat gaya Lorentz berlawanan arah (satu ke atas, satu ke bawah) → kumparan berputar. Komutator cincin belah membalik arus setiap setengah putaran sehingga putaran tetap searah. Balik polaritas → kipas berputar berlawanan.</P>
      </Section>
    );
  if (mode === 'speaker')
    return (
      <Section title="Pengeras suara" accent={OKABE.F}>
        <Chip active={speakerOn} color="#15803d" onClick={() => setElektro({ speakerOn: !speakerOn })}>
          <Play className="h-3.5 w-3.5" /> Sinyal AC {speakerOn ? 'ON' : 'OFF'}
        </Chip>
        <FactorSlider label="Frekuensi tampilan" value={speakerFreq} min={0.5} max={6} step={0.5} unit="Hz" color="#7c3aed" format={(v) => fmt(v, 1)} onChange={(v) => setElektro({ speakerFreq: v })} hint="Diperlambat agar terlihat; bunyi nyata 20–20 000 Hz." />
        <FactorSlider label="Amplitudo (volume)" value={speakerVol} min={0} max={1} step={0.05} color="#b45309" format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setElektro({ speakerVol: v })} />
        <P>Arus sinyal bolak-balik di kumparan suara berada dalam medan magnet radial → gaya Lorentz maju-mundur → membran bergetar dan menggetarkan udara. Nyalakan X-Ray untuk melihat penampang.</P>
      </Section>
    );
  return (
    <Section title="Galvanometer" accent={OKABE.F}>
      <FactorSlider label="Arus yang diukur" value={galvo} min={-1} max={1} step={0.05} unit="mA" color="#b45309" format={(v) => fmt(v, 2)} onChange={(v) => setElektro({ galvoCurrent: v })} />
      <P>Gaya Lorentz pada kedua sisi kumparan memutar kumparan; pegas spiral menahannya. Makin besar arus, makin besar simpangan jarum. Arus dibalik → jarum menyimpang ke arah sebaliknya.</P>
    </Section>
  );
};

/* -------------------------------------------------------------------- 2D --- */

const STEPS = ['Siapkan bahan di meja', 'Tempel magnet koin di atas baterai', 'Pasang 2 peniti di kutub (+) dan (−)', 'Amplas ujung kawat kumparan', 'Letakkan kumparan di mata peniti'];

const WHY: Record<StripMode, string> = {
  not_stripped: 'Lapisan email adalah isolator. Ujung kawat tidak menyentuh tembaga peniti secara listrik, jadi I = 0: tidak ada gaya Lorentz, kumparan diam.',
  fully_stripped: 'Arus mengalir terus. Setelah setengah putaran, sisi kawat yang dekat magnet arusnya berbalik arah relatif ruang → gaya Lorentz juga berbalik dan menarik kumparan kembali. Kumparan hanya bergoyang lalu terkunci di titik mati (bidangnya mendatar).',
  half_stripped: 'Email dikelupas hanya setengah keliling. Selama setengah putaran arus mengalir dan gaya mendorong searah; setengah putaran berikutnya arus terputus sehingga tidak ada gaya yang menarik balik — momentum membawa kumparan terus. Ini berfungsi seperti komutator.',
};

const Panel2D: React.FC = () => {
  const step = useElektro((s) => s.step);
  const strip = useElektro((s) => s.stripMode);
  const mags = useElektro((s) => s.magnetCount);
  const flip = useElektro((s) => s.batteryFlip);
  const rpm = useElektroLive((s) => s.rpm);
  const contact = useElektroLive((s) => s.contact);
  const rec = m2Record(strip, mags, rpm, step >= 4);
  return (
    <>
      <Section title="Langkah perakitan" accent="#0f766e">
        <ol className="space-y-1">
          {STEPS.map((t, i) => (
            <li key={t} className={`flex items-center gap-2 rounded-lg px-2 py-1 text-[12px] ${i <= step ? 'text-slate-800' : 'text-slate-400'} ${i === step + 1 ? 'bg-teal-50 ring-1 ring-teal-100' : ''}`}>
              <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${i <= step ? 'bg-teal-600 text-white' : 'bg-slate-200 text-slate-500'}`}>{i <= step ? '✓' : i}</span>
              {t}
            </li>
          ))}
        </ol>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Chip disabled={step >= 4} color="#0f766e" active={step < 4} onClick={() => assemble()}>
            <Wrench className="h-3.5 w-3.5" /> Langkah berikutnya
          </Chip>
          <Chip onClick={() => assemble(step >= 4 ? 0 : 4)}>{step >= 4 ? 'Bongkar' : 'Rakit semua'}</Chip>
        </div>
        <P>Klik bagian di meja untuk memasangnya satu per satu.</P>
      </Section>
      <Section title="Ujung kawat (3 kondisi uji)" accent="#b45309">
        <div className="flex flex-wrap gap-1.5">
          {STRIPS.map((m) => (
            <Chip key={m} active={strip === m} onClick={() => setElektro({ stripMode: m })}>
              {STRIP_LABEL[m]}
            </Chip>
          ))}
        </div>
        <div className="mt-2 rounded-xl bg-slate-50 p-2.5 ring-1 ring-slate-100">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge tone={rec.motor_state === 'rotating_continuous' ? 'good' : rec.motor_state === 'idle' ? 'info' : 'warn'}>{step >= 4 ? MOTOR_STATE_LABEL[rec.motor_state] : 'Belum dirakit'}</StatusBadge>
            <span className="text-sm font-extrabold tabular-nums text-slate-800">{Math.round(rpm)} rpm</span>
          </div>
          <div className="mt-1 text-[12px] text-slate-500">Arus: {step >= 4 && contact ? `${fmt(1.5, 1)} A (kontak)` : '0 A'}</div>
        </div>
        <P>
          <b>Mengapa?</b> {WHY[strip]}
        </P>
      </Section>
      <Section title="Variasi" accent={OKABE.B}>
        <div className="flex flex-wrap gap-1.5">
          <Chip active={mags === 1} onClick={() => setElektro({ magnetCount: 1 })}>
            1 magnet
          </Chip>
          <Chip active={mags === 2} onClick={() => setElektro({ magnetCount: 2 })}>
            2 magnet ditumpuk
          </Chip>
          <Chip onClick={() => setElektro({ batteryFlip: flip > 0 ? -1 : 1 })}>
            <ArrowLeftRight className="h-3.5 w-3.5" /> Balik baterai
          </Chip>
        </div>
        <P>Dua magnet → B lebih kuat → putaran lebih cepat. Membalik baterai (atau magnet) membalik arah putaran.</P>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-2 text-[10.5px] leading-snug text-emerald-200">{JSON.stringify({ m2_lorentz_motor_assembly: rec }, null, 1)}</pre>
      </Section>
    </>
  );
};

/* ------------------------------------------------------------------ panel --- */

export const ElektroPanel: React.FC = () => {
  const sub = useElektro((s) => s.sub);
  return (
    <>
      <SelectedPart />
      {sub === '2a' && <Panel2A />}
      {sub === '2b' && <Panel2B />}
      {sub === '2c' && <Panel2C />}
      {sub === '2d' && <Panel2D />}
      <CurrentConvention />
    </>
  );
};

/* ------------------------------------------------------------------- dock --- */

const XrayButton: React.FC<{ label?: string }> = ({ label = 'Bedah (X-Ray)' }) => {
  const xray = useUi((s) => s.xray);
  return (
    <DockButton active={xray} onClick={() => setUi({ xray: !getUi().xray })}>
      <ScanEye className="h-3.5 w-3.5" /> {label}
    </DockButton>
  );
};

const PngButton: React.FC<{ name: string }> = ({ name }) => (
  <DockButton onClick={() => downloadCanvasPng(`magnelab-${name}.png`)} title="Simpan gambar (PNG)">
    <Image className="h-3.5 w-3.5" />
  </DockButton>
);

export const ElektroDock: React.FC = () => {
  const sub = useElektro((s) => s.sub);
  const conductor = useElektro((s) => s.conductor);
  const pos = useElektro((s) => s.compassPos);
  const polarity = useElektro((s) => s.polarity);
  const mode2b = useElektro((s) => s.mode2b);
  const emOn = useElektro((s) => s.emOn);
  const slow = useElektro((s) => s.slowMo);
  const bellOn = useElektro((s) => s.bellOn);
  const relayOn = useElektro((s) => s.relayOn);
  const craneOn = useElektro((s) => s.craneOn);
  const mode2c = useElektro((s) => s.mode2c);
  const railOn = useElektro((s) => s.railOn);
  const iDir = useElektro((s) => s.iDir);
  const bDir = useElektro((s) => s.bDir);
  const step = useElektro((s) => s.step);
  const showE = useElektro((s) => s.showElectron);
  const elec = (
    <DockButton active={showE} onClick={() => setElektro({ showElectron: !showE })} title="Tampilkan aliran elektron (berlawanan arah arus konvensional)">
      e⁻
    </DockButton>
  );
  if (sub === '2a')
    return (
      <>
        <DockButton onClick={() => setElektro({ polarity: polarity > 0 ? -1 : 1 })}>
          <ArrowLeftRight className="h-3.5 w-3.5" /> Balik polaritas
        </DockButton>
        <DockButton
          active={conductor === 'horizontal'}
          onClick={() => setElektro(conductor === 'horizontal' ? { compassPos: pos === 'atas' ? 'bawah' : 'atas' } : { conductor: 'horizontal' })}
          title="Posisi kompas di atas / di bawah kawat"
        >
          <CompassIcon className="h-3.5 w-3.5" /> Kompas {conductor === 'horizontal' ? (pos === 'atas' ? 'Atas → Bawah' : 'Bawah → Atas') : 'Atas/Bawah'}
        </DockButton>
        {elec}
        <DockButton primary onClick={log2A}>
          <ClipboardPlus className="h-3.5 w-3.5" /> Catat
        </DockButton>
        <PngButton name="2a" />
      </>
    );
  if (sub === '2b')
    return (
      <>
        {mode2b === 'eksperimen' && (
          <>
            <DockButton active={emOn} onClick={() => setElektro({ emOn: !emOn })}>
              <Power className="h-3.5 w-3.5" /> Sakelar {emOn ? 'ON' : 'OFF'}
            </DockButton>
            <DockButton primary onClick={log2B}>
              <ClipboardPlus className="h-3.5 w-3.5" /> Catat data
            </DockButton>
          </>
        )}
        {mode2b === 'bel' && (
          <>
            <DockButton active={bellOn} onClick={() => setElektro({ bellOn: !bellOn })}>
              <Bell className="h-3.5 w-3.5" /> {bellOn ? 'Lepas tombol' : 'Tekan bel'}
            </DockButton>
            <DockButton active={slow} onClick={() => setElektro({ slowMo: !slow })}>
              <Snail className="h-3.5 w-3.5" /> Slow-Motion 0,1×
            </DockButton>
          </>
        )}
        {mode2b === 'relai' && (
          <DockButton active={relayOn} onClick={() => setElektro({ relayOn: !relayOn })}>
            <Power className="h-3.5 w-3.5" /> Sakelar kecil {relayOn ? 'ON' : 'OFF'}
          </DockButton>
        )}
        {mode2b === 'katrol' && (
          <>
            <DockButton active={craneOn} onClick={() => setElektro({ craneOn: !craneOn })}>
              <Magnet className="h-3.5 w-3.5" /> Magnet {craneOn ? 'ON' : 'OFF'}
            </DockButton>
            <DockButton onClick={() => setElektro((s) => ({ craneDown: !s.craneDown }))}>Turun / Naik</DockButton>
            <DockButton onClick={() => setElektro((s) => ({ craneX: s.craneX > 0.5 ? 0 : 1 }))}>Geser lengan</DockButton>
          </>
        )}
        {mode2b !== 'eksperimen' && <XrayButton />}
        {mode2b === 'eksperimen' && <XrayButton label="Domain" />}
      </>
    );
  if (sub === '2c')
    return (
      <>
        {mode2c === 'rel' && (
          <>
            <DockButton active={railOn} onClick={() => setElektro({ railOn: !railOn })}>
              <Zap className="h-3.5 w-3.5" /> Sakelar {railOn ? 'ON' : 'OFF'}
            </DockButton>
            <DockButton onClick={() => setElektro({ iDir: iDir > 0 ? -1 : 1 })}>
              <ArrowLeftRight className="h-3.5 w-3.5" /> Balik I
            </DockButton>
            <DockButton onClick={() => setElektro({ bDir: bDir > 0 ? -1 : 1 })}>
              <Magnet className="h-3.5 w-3.5" /> Balik B
            </DockButton>
            <DockButton onClick={resetRod}>
              <RotateCcw className="h-3.5 w-3.5" /> Batang ke tengah
            </DockButton>
            <DockButton primary onClick={log2C}>
              <ClipboardPlus className="h-3.5 w-3.5" /> Catat F
            </DockButton>
          </>
        )}
        {mode2c !== 'rel' && (
          <>
            {mode2c === 'motor' && (
              <DockButton active={slow} onClick={() => setElektro({ slowMo: !slow })}>
                <Snail className="h-3.5 w-3.5" /> 0,1×
              </DockButton>
            )}
            <XrayButton />
          </>
        )}
        {elec}
      </>
    );
  return (
    <>
      <DockButton primary={step < 4} disabled={step >= 4} onClick={() => assemble()}>
        <Wrench className="h-3.5 w-3.5" /> Langkah berikutnya
      </DockButton>
      <DockButton onClick={kickCoil} disabled={step < 4} title="Beri dorongan kecil pada kumparan">
        <Gauge className="h-3.5 w-3.5" /> Dorong kumparan
      </DockButton>
      <DockButton active={slow} onClick={() => setElektro({ slowMo: !slow })}>
        <Snail className="h-3.5 w-3.5" /> 0,1×
      </DockButton>
      {elec}
      <DockButton primary onClick={log2D} disabled={step < 4}>
        <ClipboardPlus className="h-3.5 w-3.5" /> Catat
      </DockButton>
    </>
  );
};
