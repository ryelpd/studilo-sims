import React from 'react';
import { Atom, FlaskConical, Flame, Lock, RotateCcw, Scale, SkipForward, SplitSquareHorizontal, Table2 } from 'lucide-react';
import { Chip, DockButton, Section, StatusBadge } from '../ui';
import { Formula, parseFormula } from '../../chem/Formula';
import { setUi, useUi } from '../../../store/uiStore';
import { STATIONS, currentCoefs, getCiri, getRun, pickReaction, requestStep, resetCoefs, setCiri, setCoef, setRun, useCiri, useRun, RUN0, type StationId } from '../../../store/ciriStore';
import { REACTIONS, STATE_INFO, appleBrowning, balanceReport, caoTemp, getReaction, mgLeft, mixTemp, permanganateLeft, subscriptLesson, syrupFraction } from '../../../science/ciri';
import { PART_INFO } from '../../scenes/ciri/EquationLab';

/* ============================================================================
 * Modul 1 HUD: Nav (sub-lab + station / reaction chips), inspector panels,
 * and the bottom dock (Uji Pembanding Fisika, Langkah berikutnya, …).
 * ========================================================================== */

/* ------------------------------------------------------------------ Nav --- */

export const CiriNav: React.FC = () => {
  const subLab = useCiri((s) => s.subLab);
  const station = useCiri((s) => s.station);
  const variant = useCiri((s) => s.warnaVariant);
  const reactionId = useCiri((s) => s.reactionId);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      <Chip active={subLab === '1A'} color="#6d28d9" onClick={() => setCiri({ subLab: '1A', selected: null })} title="1A · Meja Pengamatan 4 Ciri Reaksi Kimia vs Pembanding Fisika" className="shrink-0 whitespace-nowrap">
        <FlaskConical className="h-3.5 w-3.5" />
        <span>
          1A<span className="hidden xl:inline"> · 4 Ciri Reaksi</span>
        </span>
      </Chip>
      <Chip active={subLab === '1B'} color="#6d28d9" onClick={() => setCiri({ subLab: '1B', selected: null })} title="1B · Dekoder Reaktan, Produk & Penyetaraan Koefisien" className="shrink-0 whitespace-nowrap">
        <Scale className="h-3.5 w-3.5" />
        <span>
          1B<span className="hidden xl:inline"> · Persamaan</span>
        </span>
      </Chip>
      <span className="mx-1 h-5 w-px shrink-0 bg-slate-300" />
      {subLab === '1A'
        ? STATIONS.map((s) => (
            <Chip key={s.id} active={station === s.id} color="#0f172a" onClick={() => setCiri({ station: s.id, selected: null })} title={`Stasiun ${s.no}: ${s.label}`} className="shrink-0 whitespace-nowrap">
              <span className="opacity-60">{s.no}</span> {s.short}
            </Chip>
          ))
        : REACTIONS.map((r) => (
            <Chip key={r.id} active={reactionId === r.id} color="#0f172a" onClick={() => pickReaction(r.id)} title={r.title} className="shrink-0 whitespace-nowrap">
              <Formula f={r.reactants[0].f} />+<Formula f={r.reactants[1].f} />
            </Chip>
          ))}
      {subLab === '1A' && station === 'warna' && (
        <>
          <span className="mx-1 h-5 w-px shrink-0 bg-slate-300" />
          <Chip active={variant === 'kmno4'} color="#7e22ce" onClick={() => setCiri({ warnaVariant: 'kmno4' })} className="shrink-0">
            KMnO₄
          </Chip>
          <Chip active={variant === 'apel'} color="#b45309" onClick={() => setCiri({ warnaVariant: 'apel' })} className="shrink-0">
            Apel
          </Chip>
        </>
      )}
    </div>
  );
};

/* ---------------------------------------------------------------- Panel --- */

export const CiriPanel: React.FC = () => {
  const subLab = useCiri((s) => s.subLab);
  return subLab === '1A' ? <ObservationPanel /> : <EquationPanel />;
};

const STATION_TEXT: Record<StationId, { ciri: string; kimia: string; fisika: string; kunci: string }> = {
  gas: {
    ciri: 'Terbentuk gas BARU (gelembung).',
    kimia: 'Mg + 2HCl → MgCl₂ + H₂: gelembung gas hidrogen, pita Mg habis. Uji lidi menyala: bunyi "pop".',
    fisika: 'Air mendidih juga bergelembung, tetapi gelembungnya uap air (H₂O). Tidak ada zat baru.',
    kunci: 'Gelembung saja belum cukup: tanyakan "gasnya zat baru atau zat yang sama?"',
  },
  endapan: {
    ciri: 'Terbentuk endapan (padatan baru) dari larutan.',
    kimia: 'Pb(NO₃)₂(aq) bening + 2KI(aq) bening → PbI₂(s) kuning + 2KNO₃(aq).',
    fisika: 'Pasir diaduk dalam air lalu mengendap lagi: pasir sudah ada sejak awal, bukan zat baru.',
    kunci: 'Endapan reaksi muncul dari dua larutan BENING — padatan itu belum ada sebelumnya.',
  },
  warna: {
    ciri: 'Perubahan warna yang permanen.',
    kimia: 'Ion MnO₄⁻ ungu diubah asam oksalat menjadi Mn²⁺ yang hampir tak berwarna. Irisan apel menjadi cokelat karena bereaksi dengan O₂.',
    fisika: 'Sirup merah ditambah air hanya menjadi merah muda: zat warnanya sama, hanya makin encer.',
    kunci: 'Warna yang hanya memudar karena pengenceran bukan tanda reaksi kimia.',
  },
  suhu: {
    ciri: 'Perubahan suhu (kalor dilepas atau diserap).',
    kimia: 'CaO(s) + H₂O(l) → Ca(OH)₂(aq) + kalor: suhu naik drastis karena terbentuk ikatan baru.',
    fisika: 'Air panas dicampur air dingin: suhunya berubah, tetapi tetap air — tidak ada zat baru.',
    kunci: 'Perubahan suhu menjadi ciri reaksi bila kalor berasal dari zat yang bereaksi.',
  },
};

const OBJ: Record<string, { name: string; f?: string; desc: string }> = {
  hcl: { name: 'Asam klorida 1 M', f: 'HCl', desc: 'Larutan asam kuat yang bening. Reaktan pada stasiun gas.' },
  mg: { name: 'Pita magnesium', f: 'Mg', desc: 'Logam abu-abu mengilap. Bereaksi dengan HCl melepaskan gas H₂.' },
  lidi: { name: 'Lidi menyala', desc: 'Uji gas hidrogen: nyala didekatkan ke mulut gelas → bunyi "pop" (H₂ terbakar menjadi air).' },
  gelas: { name: 'Gelas kimia', desc: 'Wadah reaksi. Amati gelembung, warna, endapan dan suhu di dalamnya.' },
  termometer: { name: 'Termometer', desc: 'Mengukur suhu cairan (°C). Pembacaan digital ditampilkan di sampingnya.' },
  air_didih: { name: 'Air yang dipanaskan', f: 'H2O', desc: 'Pada 100 °C air mendidih: gelembung berisi uap air, bukan gas baru.' },
  pb: { name: 'Timbal(II) nitrat 0,1 M', f: 'Pb(NO3)2', desc: 'Larutan bening. Beracun: jangan disentuh/dibuang ke wastafel.' },
  ki: { name: 'Kalium iodida 0,1 M', f: 'KI', desc: 'Larutan bening. Bersama Pb(NO₃)₂ membentuk endapan kuning PbI₂.' },
  tabung: { name: 'Tabung reaksi', desc: 'Tempat mencampur larutan dalam jumlah kecil.' },
  pasir: { name: 'Pasir', desc: 'Butiran SiO₂ yang tidak larut dalam air; hanya melayang lalu mengendap.' },
  pengaduk: { name: 'Batang pengaduk', desc: 'Mengaduk campuran agar tercampur rata.' },
  gelas_pasir: { name: 'Air + pasir', desc: 'Campuran (bukan zat baru): pasir dan air tetap zat yang sama.' },
  kmno4: { name: 'Kalium permanganat 0,01 M', f: 'KMnO4', desc: 'Larutan ungu tua. Ion MnO₄⁻ penyebab warna ungu.' },
  oksalat: { name: 'Asam oksalat (diasamkan H₂SO₄ encer)', f: 'H2C2O4', desc: 'Pereduksi: mengubah MnO₄⁻ ungu menjadi Mn²⁺ tak berwarna, melepaskan CO₂.' },
  apel: { name: 'Apel', desc: 'Daging apel mengandung senyawa fenol; setelah diiris bereaksi dengan O₂ udara (dibantu enzim) → cokelat.' },
  pisau: { name: 'Pisau', desc: 'Memotong apel agar daging buah terkena udara.' },
  sirup: { name: 'Sirup merah', desc: 'Larutan gula + zat warna merah. Diencerkan, warnanya hanya memudar.' },
  air: { name: 'Botol semprot berisi air', f: 'H2O', desc: 'Menambah air (80 mL tiap kali) untuk mengencerkan.' },
  gelas_sirup: { name: 'Sirup + air', desc: 'Larutan yang makin encer: zat warna sama, hanya makin menyebar.' },
  cao: { name: 'Kapur tohor', f: 'CaO', desc: 'Padatan putih. Bereaksi hebat dengan air dan melepaskan banyak kalor. Jangan disentuh tangan basah!' },
  air_panas: { name: 'Air panas 80 °C (50 mL)', f: 'H2O', desc: 'Dicampur air dingin: suhu campuran jadi rata-rata, tanpa zat baru.' },
  air_dingin: { name: 'Air dingin 20 °C (50 mL)', f: 'H2O', desc: 'Menerima kalor dari air panas.' },
};

const fmt1 = (v: number) => v.toFixed(1).replace('.', ',');

const ObservationPanel: React.FC = () => {
  const station = useCiri((s) => s.station);
  const compare = useCiri((s) => s.compare[station]);
  const selected = useCiri((s) => s.selected);
  const variant = useCiri((s) => s.warnaVariant);
  const st = STATIONS.find((s) => s.id === station)!;
  const tx = STATION_TEXT[station];
  const obj = selected ? OBJ[selected] : null;
  return (
    <>
      <Section title={`Stasiun ${st.no} · ${st.label}`} accent="#7c3aed">
        <p className="text-sm font-semibold text-slate-800">{tx.ciri}</p>
        <div className="mt-2 space-y-2 text-[12.5px] leading-snug text-slate-700">
          <div className="rounded-xl bg-violet-50 p-2">
            <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-violet-700">Reaksi kimia</span>
            {station === 'warna' && variant === 'apel' ? 'Irisan apel bereaksi dengan oksigen udara → zat warna cokelat (zat baru).' : tx.kimia}
          </div>
          <div className={`rounded-xl p-2 ${compare ? 'bg-sky-50' : 'bg-slate-50 opacity-70'}`}>
            <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-sky-700">Pembanding fisika {compare ? '' : '(belum ditampilkan)'}</span>
            {tx.fisika}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCiri((s) => ({ compare: { ...s.compare, [station]: !s.compare[station] } }))}
          className={`mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${compare ? 'bg-sky-600 text-white' : 'bg-sky-50 text-sky-800 ring-1 ring-sky-200 hover:bg-sky-100'}`}
        >
          <SplitSquareHorizontal className="h-4 w-4" /> {compare ? 'Sembunyikan pembanding fisika' : 'Uji Pembanding Perubahan Fisika'}
        </button>
      </Section>
      <Readouts station={station} />
      {obj && (
        <Section title="Objek dipilih" accent="#0ea5e9">
          <p className="text-sm font-bold text-slate-900">
            {obj.name} {obj.f && <span className="ml-1 text-violet-700"><Formula f={obj.f} /></span>}
          </p>
          <p className="mt-1 text-[12.5px] leading-snug text-slate-700">{obj.desc}</p>
        </Section>
      )}
      <Section title="Kunci membedakan" accent="#16a34a">
        <p className="text-[12.5px] leading-snug text-slate-700">{tx.kunci}</p>
        <p className="mt-2 text-[12px] leading-snug text-slate-500">
          <Atom className="mr-1 inline h-3.5 w-3.5 text-violet-600" />
          Lensa Molekul: pada reaksi kimia ikatan <b>putus</b> dan atom <b>tersusun ulang</b> menjadi molekul baru; pada perubahan fisika molekul <b>tetap utuh</b>.
        </p>
      </Section>
    </>
  );
};

const Row: React.FC<{ k: string; v: React.ReactNode }> = ({ k, v }) => (
  <div className="flex items-center justify-between gap-2 border-b border-slate-100 py-1 text-[12.5px] last:border-0">
    <span className="text-slate-500">{k}</span>
    <span className="font-bold tabular-nums text-slate-900">{v}</span>
  </div>
);

const Readouts: React.FC<{ station: StationId }> = ({ station }) => {
  const r = useRun((s) => s);
  const compare = useCiri((s) => s.compare[station]);
  const variant = useCiri((s) => s.warnaVariant);
  const rows: Array<[string, React.ReactNode]> = [];
  if (station === 'gas') {
    rows.push(['Pita Mg tersisa', r.mg ? `${Math.round(mgLeft(r.mgT) * 100)} %` : '100 %']);
    rows.push(['Gas baru', r.mg ? 'H₂ (hidrogen)' : '—']);
    rows.push(['Uji lidi', r.popT >= 0 ? 'bunyi "pop"' : '—']);
    if (compare) rows.push(['Suhu air (fisika)', `${fmt1(r.waterT)} °C`]);
  } else if (station === 'endapan') {
    rows.push(['Campuran', r.ki ? 'Pb(NO₃)₂ + KI' : r.pb ? 'Pb(NO₃)₂' : 'kosong']);
    rows.push(['Endapan', r.ki ? 'PbI₂ kuning' : '—']);
    if (compare) rows.push(['Pasir (fisika)', r.stirT >= 0 ? (r.stirT > 6 ? 'mengendap' : 'melayang') : r.sand ? 'di dasar' : '—']);
  } else if (station === 'warna') {
    if (variant === 'kmno4') rows.push(['Ungu tersisa', r.oks ? `${Math.round(permanganateLeft(r.oksT) * 100)} %` : r.kmno4 ? '100 %' : '—']);
    else rows.push(['Kecokelatan apel', r.apelCut ? `${Math.round(appleBrowning(r.apelMin) * 100)} % (${Math.floor(r.apelMin)} menit)` : '—']);
    if (compare) rows.push(['Kadar sirup (fisika)', r.syrupMl ? `${fmt1(syrupFraction(r.syrupMl, r.waterMl) * 100)} %` : '—']);
  } else {
    rows.push(['Suhu awal', '25,0 °C']);
    rows.push(['Suhu sekarang', `${fmt1(r.cao ? caoTemp(25, 10, 50, r.caoT) : 25)} °C`]);
    rows.push(['ΔT (kimia)', r.cao ? `+${fmt1(caoTemp(25, 10, 50, r.caoT) - 25)} °C` : '—']);
    if (compare) rows.push(['Campuran air (fisika)', r.mixed ? `${fmt1(mixTemp(50, 80, 50, 20) + (20 - mixTemp(50, 80, 50, 20)) * Math.exp(-r.mixT * 1.2))} °C` : '20,0 °C']);
  }
  return (
    <Section title="Pengamatan" accent="#0f172a">
      {rows.map(([k, v]) => (
        <Row key={k} k={k} v={v} />
      ))}
    </Section>
  );
};

const EquationPanel: React.FC = () => {
  const reactionId = useCiri((s) => s.reactionId);
  const coefsKey = useCiri((s) => currentCoefs(s).join(','));
  const inspect = useCiri((s) => s.inspect);
  const rx = getReaction(reactionId);
  const coefs = coefsKey.split(',').map(Number);
  const rep = balanceReport(rx, coefs);
  const all = [...rx.reactants, ...rx.products];
  const nr = rx.reactants.length;
  const sp = inspect?.sp !== undefined ? all[inspect.sp] : undefined;
  return (
    <>
      <Section title="Pilih reaksi" accent="#0f172a">
        <div className="flex flex-wrap gap-1">
          {REACTIONS.map((r) => (
            <Chip key={r.id} active={reactionId === r.id} color="#0f172a" onClick={() => pickReaction(r.id)} title={r.title}>
              <Formula f={r.reactants[0].f} />+<Formula f={r.reactants[1].f} />
            </Chip>
          ))}
        </div>
      </Section>
      <Section title="Status persamaan" accent="#6d28d9" right={<StatusBadge tone={rep.balanced ? 'good' : 'warn'}>{rep.balanced ? 'Setara' : 'Belum setara'}</StatusBadge>}>
        <p className="text-[15px] font-bold text-slate-900">
          {all.map((s, i) => (
            <React.Fragment key={i}>
              {i > 0 && <span className="mx-1 text-slate-400">{i === nr ? '→' : '+'}</span>}
              <Formula f={s.f} coef={coefs[i]} state={s.state} />
            </React.Fragment>
          ))}
        </p>
        <div className="mt-2 grid grid-cols-[auto_1fr_1fr_auto] items-center gap-x-2 gap-y-1 text-[12.5px]">
          <span className="text-[10px] font-bold uppercase text-slate-400">Unsur</span>
          <span className="text-[10px] font-bold uppercase text-sky-700">Kiri</span>
          <span className="text-[10px] font-bold uppercase text-amber-700">Kanan</span>
          <span />
          {rep.elements.map((e) => (
            <React.Fragment key={e.el}>
              <span className="font-bold text-slate-800">{e.el}</span>
              <span className="tabular-nums">{e.left}</span>
              <span className="tabular-nums">{e.right}</span>
              <span className={e.ok ? 'text-green-600' : 'text-amber-600'}>{e.ok ? '✓' : '≠'}</span>
            </React.Fragment>
          ))}
        </div>
        <p className="mt-2 text-[12px] leading-snug text-slate-500">
          Hukum Kekekalan Massa: jumlah tiap jenis atom di kiri = di kanan, sehingga massa sebelum = sesudah reaksi.
          {rep.balanced && !rep.simplest && ' Koefisien masih bisa dibagi ke bilangan bulat terkecil.'}
        </p>
      </Section>
      <Section title="Koefisien" accent="#7c3aed">
        <div className="space-y-1.5">
          {all.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <button type="button" aria-label="kurangi koefisien" onClick={() => setCoef(i, coefs[i] - 1)} disabled={coefs[i] <= 1} className="h-7 w-7 rounded-lg bg-slate-100 text-sm font-black text-violet-700 disabled:opacity-30">
                −
              </button>
              <span className="w-5 text-center text-sm font-black tabular-nums text-violet-700">{coefs[i]}</span>
              <button type="button" aria-label="tambah koefisien" onClick={() => setCoef(i, coefs[i] + 1)} disabled={coefs[i] >= 9} className="h-7 w-7 rounded-lg bg-violet-600 text-sm font-black text-white disabled:opacity-30">
                +
              </button>
              <span className={`text-sm font-bold ${i < nr ? 'text-sky-800' : 'text-amber-800'}`}>
                <Formula f={s.f} state={s.state} />
              </span>
              <span className="ml-auto inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-400">
                <Lock className="h-3 w-3" /> indeks
              </span>
            </div>
          ))}
        </div>
      </Section>
      <Section title={inspect ? `Komponen: ${PART_INFO[inspect.part].title}` : 'Komponen persamaan'} accent={inspect ? PART_INFO[inspect.part].color : '#94a3b8'}>
        {inspect ? (
          <div className="text-[12.5px] leading-snug text-slate-700">
            <p>{PART_INFO[inspect.part].text}</p>
            {inspect.part === 'indeks' && sp && (
              <p className="mt-2 rounded-xl bg-red-50 p-2 text-red-800">
                <Lock className="mr-1 inline h-3.5 w-3.5" />
                <Formula f={sp.f} /> diubah menjadi <Formula f={subscriptLesson(sp.f).changed} />? {subscriptLesson(sp.f).meaning} Setarakan dengan <b>koefisien</b>, bukan indeks.
              </p>
            )}
            {inspect.part === 'wujud' && sp && (
              <p className="mt-2">
                <Formula f={sp.f} state={sp.state} /> = {STATE_INFO[sp.state].label}: {STATE_INFO[sp.state].desc}.
              </p>
            )}
          </div>
        ) : (
          <ul className="list-disc space-y-0.5 pl-4 text-[12.5px] text-slate-700">
            <li>Ketuk <b>reaktan</b>, <b>produk</b>, <b>tanda panah</b>, <b>koefisien</b>, <b>indeks</b> (angka kecil) atau <b>(s)/(l)/(g)/(aq)</b> di kanvas.</li>
            <li>Ubah koefisien dengan tombol + / − sampai timbangan atom seimbang.</li>
          </ul>
        )}
      </Section>
    </>
  );
};

/* ----------------------------------------------------------------- Dock --- */

export const CiriDock: React.FC = () => {
  const subLab = useCiri((s) => s.subLab);
  return subLab === '1A' ? <ObservationDock /> : <EquationDock />;
};

const ObservationDock: React.FC = () => {
  const station = useCiri((s) => s.station);
  const compare = useCiri((s) => s.compare[station]);
  const burner = useRun((s) => s.burner);
  const micro = useUi((s) => s.micro);
  return (
    <>
      <DockButton active={compare} onClick={() => setCiri((s) => ({ compare: { ...s.compare, [station]: !s.compare[station] } }))} title="Tampilkan contoh perubahan fisika di samping reaksi kimia">
        <SplitSquareHorizontal className="h-4 w-4" /> Uji Pembanding Fisika
      </DockButton>
      <DockButton onClick={() => requestStep('kimia')} title="Lakukan langkah berikutnya pada meja reaksi kimia">
        <SkipForward className="h-4 w-4" /> Langkah kimia
      </DockButton>
      {compare && (
        <DockButton onClick={() => requestStep('fisika')} title="Lakukan langkah berikutnya pada meja pembanding fisika">
          {station === 'gas' ? <Flame className="h-4 w-4" /> : <SkipForward className="h-4 w-4" />} {station === 'gas' ? (burner ? 'Matikan Bunsen' : 'Nyalakan Bunsen') : 'Langkah fisika'}
        </DockButton>
      )}
      <DockButton active={micro} onClick={() => setUi({ micro: !micro })} title="Lensa Molekul (Micro-View)">
        <Atom className="h-4 w-4" /> Lensa Molekul
      </DockButton>
      <DockButton onClick={() => resetStation(station)} title="Ulangi percobaan stasiun ini">
        <RotateCcw className="h-4 w-4" /> Ulangi stasiun
      </DockButton>
      <DockButton onClick={() => setUi({ dataOpen: true })} title="Tabel Laporan Praktikum">
        <Table2 className="h-4 w-4" /> Catat & Ekspor
      </DockButton>
    </>
  );
};

const STATION_KEYS: Record<StationId, Array<keyof typeof RUN0>> = {
  gas: ['hcl', 'mg', 'mgT', 'popT', 'burner', 'boilT', 'waterT'],
  endapan: ['pb', 'ki', 'ppT', 'sand', 'stirT', 'sandT'],
  warna: ['kmno4', 'oks', 'oksT', 'apelCut', 'apelMin', 'syrupMl', 'waterMl'],
  suhu: ['cao', 'caoT', 'mixed', 'mixT'],
};

function resetStation(st: StationId) {
  const patch: Record<string, unknown> = {};
  for (const k of STATION_KEYS[st]) patch[k] = RUN0[k];
  const prefix = { gas: ['gas-'], endapan: ['endapan-'], warna: ['warna-', 'apel-'], suhu: ['suhu-'] }[st];
  patch.logged = getRun().logged.filter((l) => !prefix.some((p) => l.startsWith(p)));
  setRun(patch as Partial<typeof RUN0>);
  setCiri({ selected: null });
}

const EquationDock: React.FC = () => {
  const micro = useUi((s) => s.micro);
  return (
    <>
      <DockButton onClick={resetCoefs} title="Kembalikan semua koefisien ke 1">
        <RotateCcw className="h-4 w-4" /> Ulang koefisien
      </DockButton>
      <DockButton onClick={() => setCiri({ inspect: lockDemo() })} title="Mengapa indeks tidak boleh diubah?">
        <Lock className="h-4 w-4" /> Kenapa indeks terkunci?
      </DockButton>
      <DockButton active={micro} onClick={() => setUi({ micro: !micro })} title="Lensa Molekul: label atom">
        <Atom className="h-4 w-4" /> Lensa Molekul
      </DockButton>
      <DockButton onClick={() => setUi({ dataOpen: true })} title="Tabel Laporan Praktikum">
        <Table2 className="h-4 w-4" /> Catat & Ekspor
      </DockButton>
    </>
  );
};

/** the locked-index lesson on the best species of the active reaction (H₂O if present) */
function lockDemo() {
  const rx = getReaction(getCiri().reactionId);
  const all = [...rx.reactants, ...rx.products];
  const withSub = all.map((s, i) => ({ s, i, tok: parseFormula(s.f).findIndex((t) => t.t === 'sub') })).filter((x) => x.tok >= 0);
  const best = withSub.find((x) => x.s.f === 'H2O') ?? withSub.find((x) => ['O2', 'CO2'].includes(x.s.f)) ?? withSub[0];
  return best ? { part: 'indeks' as const, sp: best.i, tok: best.tok } : { part: 'indeks' as const };
}
