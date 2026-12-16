import React, { useEffect, useRef } from 'react';
import { ArrowRight, ArrowDown, ArrowUp, Cloud, Eye, Flashlight, NotebookPen, RefreshCw, Search, Sun } from 'lucide-react';
import { Chip, DockButton, FactorSlider, HudView, PickCard, Section, ShareBar, StatusBadge, SubTabs, WhatHappens } from '../ui';
import { getManfaat, LUP_SPOTS, setManfaat, useManfaat, type ManfaatStation, type SpionPart } from '../../../store/manfaatStore';
import { logData } from '../../../store/dataLog';
import { liveHudCanvas } from '../../three/scenes/manfaat/common';
import { cloudCover, lifeFromSun, lupSentence, lupView, PERI_TEXT, SUN, sunAtTable, torchSpot, tracePeriscope } from '../../../science/manfaat';

/* ============================================================================
 * Modul 4 HUD — Bengkel Pemanfaatan Cahaya Sehari-hari.
 * Nav: 4 station tabs (+ Spion / Senter chips). Inspector: live "Apa yang
 * Terjadi?", viewfinder / mirror view, controls, short notes. Dock: the
 * station's main action + "Catat Hasil".
 * ========================================================================== */

const STATIONS: Array<{ id: ManfaatStation; label: string }> = [
  { id: 'periskop', label: '1 · Rakit Periskop' },
  { id: 'spion', label: '2 · Spion & Senter' },
  { id: 'lup', label: '3 · Kaca Pembesar' },
  { id: 'matahari', label: '4 · Cahaya Matahari' },
];

export const ManfaatNav: React.FC = () => {
  const station = useManfaat((s) => s.station);
  const part = useManfaat((s) => s.part);
  return (
    <SubTabs tabs={STATIONS} value={station} onChange={(v) => setManfaat({ station: v })}>
      {station === 'spion' &&
        (
          [
            { id: 'spion', label: 'Cermin Tikungan' },
            { id: 'senter', label: 'Lampu Senter' },
          ] as Array<{ id: SpionPart; label: string }>
        ).map((p) => (
          <Chip key={p.id} active={part === p.id} onClick={() => setManfaat({ part: p.id })} color="#0f766e">
            {p.label}
          </Chip>
        ))}
    </SubTabs>
  );
};

/** Small "A → B → C" chain of picture-word chips. */
const Flow: React.FC<{ steps: string[]; on: boolean; color: string }> = ({ steps, on, color }) => (
  <div className="flex flex-wrap items-center gap-1">
    {steps.map((s, i) => (
      <React.Fragment key={s}>
        {i > 0 && <ArrowRight className="h-3.5 w-3.5 text-slate-400" />}
        <span
          className="rounded-lg px-2 py-0.5 text-[12px] font-bold transition"
          style={on ? { background: color, color: '#fff' } : { background: '#f1f5f9', color: '#94a3b8' }}
        >
          {s}
        </span>
      </React.Fragment>
    ))}
  </div>
);

const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Section title="Catatan">
    <p className="text-[12px] leading-snug text-slate-600">{children}</p>
  </Section>
);

/* --------------------------------------------------------------- panels */

const PeriskopPanel: React.FC = () => {
  const top = useManfaat((s) => s.top);
  const bottom = useManfaat((s) => s.bottom);
  const tr = tracePeriscope(top, bottom);
  const ok = tr.status === 'mata';
  return (
    <>
      <WhatHappens>{PERI_TEXT[tr.status]}</WhatHappens>
      <HudView viewKey="periskop" label={ok ? 'Jendela Pengintip: kapal terlihat!' : 'Jendela Pengintip: hanya dinding tabung'} />
      <Section title="Putar Cermin" right={<StatusBadge tone={ok ? 'good' : 'warn'}>{ok ? 'Kapal terlihat' : 'Belum terlihat'}</StatusBadge>}>
        <div className="space-y-3">
          <FactorSlider label="Cermin atas" value={top} min={0} max={90} step={5} unit="°" color="#f43f5e" onChange={(v) => setManfaat({ top: v })} />
          <FactorSlider label="Cermin bawah" value={bottom} min={0} max={90} step={5} unit="°" color="#3b82f6" onChange={(v) => setManfaat({ bottom: v })} />
          <p className="text-[11px] leading-snug text-slate-500">Bisa juga: seret tombol bulat merah/biru di sisi periskop ke kiri atau kanan.</p>
        </div>
      </Section>
      <Note>Periskop memakai 2 cermin datar yang dipasang miring sejajar (setengah tegak). Cahaya dipantulkan dua kali sehingga kita bisa melihat benda di balik penghalang.</Note>
    </>
  );
};

const SpionPanel: React.FC = () => {
  const part = useManfaat((s) => s.part);
  const mirror = useManfaat((s) => s.mirror);
  const carSeen = useManfaat((s) => s.carSeen);
  const reflector = useManfaat((s) => s.reflector);
  const on = useManfaat((s) => s.torchOn);
  if (part === 'spion')
    return (
      <>
        <WhatHappens>
          {mirror === 'cembung'
            ? 'Cermin cembung menampilkan daerah yang luas, walaupun bendanya tampak lebih kecil. Pengemudi bisa melihat mobil merah dari jalan yang tertutup rumah sejak masih jauh.'
            : 'Cermin datar hanya menampilkan daerah yang sempit. Mobil merah baru terlihat saat sudah sangat dekat dengan tikungan.'}
        </WhatHappens>
        <HudView viewKey="spion" label="Yang terlihat di cermin tikungan" />
        <Section title="Jenis Cermin" right={<StatusBadge tone={carSeen ? 'good' : 'info'}>{carSeen ? 'Mobil merah terlihat' : 'Mobil belum terlihat'}</StatusBadge>}>
          <div className="grid grid-cols-2 gap-2">
            <PickCard active={mirror === 'cembung'} onClick={() => setManfaat({ mirror: 'cembung' })} swatch="#fb923c" title="Cembung" sub="pandangan luas" />
            <PickCard active={mirror === 'datar'} onClick={() => setManfaat({ mirror: 'datar' })} swatch="#94a3b8" title="Datar" sub="pandangan sempit" />
          </div>
        </Section>
        <Note>Cermin cembung dipakai pada spion kendaraan dan cermin di tikungan jalan karena bisa memperlihatkan daerah yang luas.</Note>
      </>
    );
  const s = torchSpot(reflector, 0.57);
  return (
    <>
      <WhatHappens>
        {!on
          ? 'Senter mati. Klik senter atau tombol "Nyalakan Senter".'
          : reflector === 'cekung'
            ? 'Reflektor cekung di belakang bola lampu mengumpulkan cahaya menjadi sorot yang sempit, terang, dan jauh. Bercak di layar kecil dan terang.'
            : 'Tanpa reflektor, cahaya bola lampu menyebar ke segala arah. Bercak di layar besar tetapi redup.'}
      </WhatHappens>
      <Section title="Reflektor Senter">
        <div className="grid grid-cols-2 gap-2">
          <PickCard active={reflector === 'cekung'} onClick={() => setManfaat({ reflector: 'cekung' })} swatch="#e2e8f0" title="Dengan reflektor" sub="cermin cekung" />
          <PickCard active={reflector === 'tanpa'} onClick={() => setManfaat({ reflector: 'tanpa' })} swatch="#fde68a" title="Tanpa reflektor" sub="hanya bola lampu" />
        </div>
        <div className="mt-3 space-y-2">
          <ShareBar label="Terang bercak cahaya" value={on ? s.strength / 1.15 : 0} color="#f59e0b" text={on ? (reflector === 'cekung' ? 'terang' : 'redup') : 'mati'} />
          <ShareBar label="Lebar sorot" value={on ? (reflector === 'cekung' ? 0.18 : 1) : 0} color="#10b981" text={on ? (reflector === 'cekung' ? 'sempit' : 'lebar') : '-'} />
        </div>
      </Section>
      <Note>Coba di Ruang Gelap agar sorot senter terlihat jelas. Lampu mobil dan senter memakai cermin cekung supaya sinarnya terkumpul dan sampai jauh.</Note>
    </>
  );
};

/** Round "Pandangan lewat lup" window: a live copy of what the lens shows. */
const LensView: React.FC<{ label: string }> = ({ label }) => {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = liveHudCanvas('lup');
    c.className = 'block h-full w-full';
    box.current?.appendChild(c);
    return () => c.remove();
  }, []);
  return (
    <figure className="flex flex-col items-center gap-1">
      <div ref={box} className="h-40 w-40 overflow-hidden rounded-full bg-white shadow-[0_0_0_6px_#f43f5e,0_0_0_9px_#fff,0_2px_8px_rgba(20,20,19,0.25)]" />
      <figcaption className="mt-1 font-hand text-sm text-slate-800">{label}</figcaption>
    </figure>
  );
};

const LupPanel: React.FC = () => {
  const h = useManfaat((s) => s.lupH);
  const v = lupView(h);
  return (
    <>
      <WhatHappens>
        {v.sharp
          ? `Lup adalah lensa cembung. Cahaya dari benda dibelokkan (dibiaskan) oleh lensa sehingga ${lupSentence(v).charAt(0).toLowerCase() + lupSentence(v).slice(1)}, tegak, dan jelas.`
          : 'Lup diangkat terlalu tinggi, melewati titik fokusnya. Bayangan menjadi kabur dan terbalik. Turunkan lagi lupnya!'}
      </WhatHappens>
      <Section title="Hasil Pengamatan" right={<StatusBadge tone={v.sharp ? 'good' : 'warn'}>{v.sharp ? 'Tegak & jelas' : 'Kabur & terbalik'}</StatusBadge>}>
        <LensView label="Pandangan lewat lup" />
        <p className="mt-2 text-center font-hand text-xl leading-tight text-slate-900">{lupSentence(v)}</p>
      </Section>
      <Section title="Atur Lup">
        <FactorSlider
          label="Tinggi lup di atas meja"
          value={h}
          min={1}
          max={16}
          step={0.5}
          unit="cm"
          format={(x) => x.toLocaleString('id-ID')}
          onChange={(x) => setManfaat({ lupH: x })}
          hint="Seret lup di atas meja untuk memindahkannya."
        />
        <div className="mt-2 flex gap-2">
          <Chip onClick={() => setManfaat({ lupX: LUP_SPOTS.tulisan[0], lupZ: LUP_SPOTS.tulisan[1] })}>Lihat Tulisan</Chip>
          <Chip onClick={() => setManfaat({ lupX: LUP_SPOTS.semut[0], lupZ: LUP_SPOTS.semut[1] })}>Lihat Semut</Chip>
        </div>
      </Section>
      <Note>Makin jauh lup dari benda (tetapi belum melewati titik fokus), benda tampak makin besar. Lup dipakai untuk membaca tulisan kecil dan mengamati serangga.</Note>
    </>
  );
};

const MatahariPanel: React.FC = () => {
  const sun = useManfaat((s) => s.sun);
  const cloudX = useManfaat((s) => s.cloudX);
  const lit = sunAtTable(sun, cloudX);
  const covered = cloudCover(cloudX) > 0.5;
  const life = lifeFromSun(lit);
  const text =
    lit < 0.05
      ? 'Hampir tidak ada cahaya matahari. Panel surya tidak menghasilkan listrik sehingga lampu padam, dan Hydrilla tidak membuat gelembung oksigen.'
      : lit < 0.45
        ? 'Cahaya matahari redup. Listrik dari panel surya sedikit sehingga lampu menyala lemah, dan gelembung oksigen keluar pelan-pelan.'
        : 'Cahaya matahari terang! Panel surya mengubah cahaya menjadi listrik sehingga lampu taman menyala terang. Hydrilla berfotosintesis dan mengeluarkan banyak gelembung oksigen.';
  return (
    <>
      <WhatHappens>
        {text}
        {covered && sun > 0.05 ? ' Awan sedang menghalangi cahaya matahari.' : ''}
      </WhatHappens>
      <Section title="Atur Matahari">
        <FactorSlider label="Cahaya matahari" value={Math.round(sun * 100)} min={0} max={100} step={5} unit="%" color="#f59e0b" onChange={(v) => setManfaat({ sun: v / 100 })} />
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip active={covered} onClick={() => setManfaat({ cloudX: covered ? 0.35 : SUN.blockX })} color="#64748b">
            <Cloud className="h-4 w-4" />
            {covered ? 'Singkirkan awan' : 'Tutup dengan awan'}
          </Chip>
        </div>
      </Section>
      <Section title="Panel Surya">
        <Flow steps={['Cahaya', 'Panel surya', 'Listrik', 'Lampu']} on={life.power > 0.02} color="#2563eb" />
        <div className="mt-2">
          <ShareBar label="Nyala lampu taman" value={life.power} color="#f59e0b" />
        </div>
      </Section>
      <Section title="Tumbuhan Hijau">
        <Flow steps={['Cahaya + tumbuhan', 'Fotosintesis', 'Oksigen']} on={life.rate > 0} color="#16a34a" />
        <div className="mt-2">
          <ShareBar label="Gelembung oksigen" value={life.rate / 5.9} color="#0891b2" text={`${life.perMinute} per menit`} />
        </div>
      </Section>
      <Note>Cahaya matahari adalah sumber energi: diubah panel surya menjadi listrik, dan dipakai tumbuhan hijau untuk membuat makanan (fotosintesis) sambil melepaskan oksigen.</Note>
    </>
  );
};

export const ManfaatPanel: React.FC = () => {
  const station = useManfaat((s) => s.station);
  return (
    <>
      {station === 'periskop' && <PeriskopPanel />}
      {station === 'spion' && <SpionPanel />}
      {station === 'lup' && <LupPanel />}
      {station === 'matahari' && <MatahariPanel />}
    </>
  );
};

/* ----------------------------------------------------------------- dock */

function record() {
  const s = getManfaat();
  if (s.station === 'periskop') {
    const tr = tracePeriscope(s.top, s.bottom);
    logData('manfaat', 'Rakit Periskop', { 'Cermin atas (°)': s.top, 'Cermin bawah (°)': s.bottom, 'Kapal terlihat': tr.status === 'mata' ? 'Ya' : 'Tidak' });
  } else if (s.station === 'spion' && s.part === 'spion') {
    logData('manfaat', 'Cermin Tikungan', { Cermin: s.mirror === 'cembung' ? 'Cembung' : 'Datar', Pandangan: s.mirror === 'cembung' ? 'Luas' : 'Sempit' });
  } else if (s.station === 'spion') {
    logData('manfaat', 'Lampu Senter', {
      Reflektor: s.reflector === 'cekung' ? 'Cermin cekung' : 'Tanpa',
      Sorot: s.reflector === 'cekung' ? 'Sempit, terang, jauh' : 'Lebar, redup',
      'Bercak di layar': s.reflector === 'cekung' ? 'Kecil & terang' : 'Besar & redup',
    });
  } else if (s.station === 'lup') {
    const v = lupView(s.lupH);
    logData('manfaat', 'Kaca Pembesar', { 'Tinggi lup (cm)': s.lupH, 'Benda tampak': lupSentence(v), Bayangan: v.sharp ? 'Tegak & jelas' : 'Kabur & terbalik' });
  } else {
    const lit = sunAtTable(s.sun, s.cloudX);
    const life = lifeFromSun(lit);
    logData('manfaat', 'Cahaya Matahari', {
      'Cahaya matahari (%)': Math.round(s.sun * 100),
      Awan: cloudCover(s.cloudX) > 0.5 ? 'Menutupi' : 'Tidak',
      'Lampu taman (%)': Math.round(life.power * 100),
      'Gelembung per menit': life.perMinute,
    });
  }
}

export const ManfaatDock: React.FC = () => {
  const s = useManfaat((x) => x);
  const record_ = (
    <DockButton onClick={record} title="Simpan hasil ke Catatan Percobaan">
      <NotebookPen className="h-4 w-4" />
      Catat Hasil
    </DockButton>
  );
  if (s.station === 'periskop')
    return (
      <>
        <DockButton primary onClick={() => setManfaat({ viewOpen: !s.viewOpen })}>
          <Eye className="h-4 w-4" />
          {s.viewOpen ? 'Tutup Jendela Pengintip' : 'Buka Jendela Pengintip'}
        </DockButton>
        <DockButton onClick={() => setManfaat({ top: 20, bottom: 70 })} title="Kembalikan cermin ke posisi awal">
          <RefreshCw className="h-4 w-4" />
          Ulang Cermin
        </DockButton>
        {record_}
      </>
    );
  if (s.station === 'spion')
    return s.part === 'spion' ? (
      <>
        <DockButton primary onClick={() => setManfaat({ mirror: s.mirror === 'cembung' ? 'datar' : 'cembung' })}>
          <RefreshCw className="h-4 w-4" />
          Ganti Cermin ({s.mirror === 'cembung' ? 'ke Datar' : 'ke Cembung'})
        </DockButton>
        {record_}
      </>
    ) : (
      <>
        <DockButton primary onClick={() => setManfaat({ reflector: s.reflector === 'cekung' ? 'tanpa' : 'cekung' })}>
          <RefreshCw className="h-4 w-4" />
          {s.reflector === 'cekung' ? 'Lepas Reflektor' : 'Pasang Reflektor'}
        </DockButton>
        <DockButton active={s.torchOn} onClick={() => setManfaat({ torchOn: !s.torchOn })}>
          <Flashlight className="h-4 w-4" />
          {s.torchOn ? 'Matikan Senter' : 'Nyalakan Senter'}
        </DockButton>
        {record_}
      </>
    );
  if (s.station === 'lup')
    return (
      <>
        <DockButton primary onClick={() => setManfaat({ lupH: Math.min(16, s.lupH + 1) })}>
          <ArrowUp className="h-4 w-4" />
          Naikkan Lup
        </DockButton>
        <DockButton onClick={() => setManfaat({ lupH: Math.max(1, s.lupH - 1) })}>
          <ArrowDown className="h-4 w-4" />
          Turunkan
        </DockButton>
        <DockButton onClick={() => setManfaat(s.lupX > 0 ? { lupX: LUP_SPOTS.tulisan[0], lupZ: LUP_SPOTS.tulisan[1] } : { lupX: LUP_SPOTS.semut[0], lupZ: LUP_SPOTS.semut[1] })}>
          <Search className="h-4 w-4" />
          {s.lupX > 0 ? 'Ke Tulisan' : 'Ke Semut'}
        </DockButton>
        {record_}
      </>
    );
  return (
    <>
      <DockButton primary onClick={() => setManfaat({ sun: s.sun < 0.5 ? 0.5 : s.sun < 0.99 ? 1 : 0 })} title="Ganti: 0% → 50% → 100%">
        <Sun className="h-4 w-4" />
        Atur Matahari ({Math.round(s.sun * 100)}%)
      </DockButton>
      <DockButton active={cloudCover(s.cloudX) > 0.5} onClick={() => setManfaat({ cloudX: cloudCover(s.cloudX) > 0.5 ? 0.35 : SUN.blockX })}>
        <Cloud className="h-4 w-4" />
        Geser Awan
      </DockButton>
      {record_}
    </>
  );
};
