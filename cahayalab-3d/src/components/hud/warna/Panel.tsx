import React, { useEffect, useRef, useState } from 'react';
import { Check, CloudRain, Disc3, Flashlight, FlashlightOff, NotebookPen, Palette, Rainbow, RotateCcw, RotateCw, Sun, X } from 'lucide-react';
import { Chip, DockButton, FactorSlider, HudView, Section, StatusBadge, SubTabs, WhatHappens } from '../ui';
import { getWarna, setWarna, useWarna, type WarnaAct, type WarnaSub } from '../../../store/warnaStore';
import { logData } from '../../../store/dataLog';
import { LIGHT_FILTERS, newtonBlend, OBJECT_REFLECT, SPECTRUM, type FilterId, type ObjectId } from '../../../science/optics';
import { explainColor, FILTER_IDS, NEWTON_MAX_RPS, newtonSeen, newtonSpeedWord, OBJECT_IDS, PRISM, PRISM_STATUS_TEXT, seenBeam, seenLabel, tracePrism } from '../../../science/warna';

/* ============================================================================
 * HUD for Modul 3 — Lab Prisma Pelangi & Rahasia Warna Benda.
 * ========================================================================== */

const SUBS: Array<{ id: WarnaSub; label: string }> = [
  { id: 'urai', label: '3A Penguraian Cahaya' },
  { id: 'benda', label: '3B Mengapa Benda Berwarna?' },
];
const ACTS: Array<{ id: WarnaAct; label: string }> = [
  { id: 'prisma', label: 'Prisma Kaca' },
  { id: 'pelangi', label: 'Pelangi Alami' },
  { id: 'newton', label: 'Cakram Newton' },
];

export const WarnaNav: React.FC = () => {
  const sub = useWarna((s) => s.sub);
  const act = useWarna((s) => s.act);
  return (
    <div className="flex flex-col items-start gap-1.5">
      <SubTabs tabs={SUBS} value={sub} onChange={(v) => setWarna({ sub: v })} />
      {sub === 'urai' && <SubTabs tabs={ACTS} value={act} onChange={(v) => setWarna({ act: v })} />}
    </div>
  );
};

/* ------------------------------------------------------------- helpers */

const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="rounded-xl bg-white/70 px-3 py-2 text-[12px] leading-snug text-slate-600 ring-1 ring-slate-200/80">
    <span className="font-hand text-[15px] font-bold text-slate-800">Catatan: </span>
    {children}
  </p>
);

const filterSwatch = (id: FilterId) => (id === 'putih' ? '#f8fafc' : LIGHT_FILTERS[id].hex);
const filterLabel = (id: FilterId) => (id === 'putih' ? 'Putih' : LIGHT_FILTERS[id].name);

/* --------------------------------------------------------------- prisma */

const PrismaPanel: React.FC = () => {
  const on = useWarna((s) => s.prismTorch);
  const angle = useWarna((s) => s.prismAngle);
  const t = tracePrism(angle);
  const text = !on
    ? 'Nyalakan senter dulu. Di ruang gelap, jalan cahaya terlihat lebih jelas.'
    : {
        pelangi: 'Cahaya putih masuk ke prisma dan dibelokkan. Setiap warna berbelok tidak sama: merah paling sedikit, ungu paling banyak. Cahaya putih pun terurai menjadi pelangi di layar!',
        sebagian: 'Prisma agak terlalu miring: sebagian warna (yang paling banyak berbelok) terpantul di dalam kaca dan tidak sampai ke layar. Putar prisma sedikit kembali.',
        pantul: 'Prisma terlalu miring: cahaya terpantul di dalam kaca dan tidak terurai di layar. Putar prisma kembali ke arah 0.',
        meleset: 'Cahaya tidak mengenai prisma. Putar prisma kembali.',
      }[t.status];
  return (
    <>
      <WhatHappens>{text}</WhatHappens>
      {on && (
        <div className="flex justify-center">
          <StatusBadge tone={t.status === 'pelangi' ? 'good' : t.status === 'sebagian' ? 'warn' : 'info'}>{PRISM_STATUS_TEXT[t.status]}</StatusBadge>
        </div>
      )}
      <Section title="Putar Prisma">
        <FactorSlider
          label="Sudut prisma"
          value={angle}
          min={PRISM.minDeg}
          max={PRISM.maxDeg}
          unit="°"
          format={(v) => (v > 0 ? `+${v}` : String(v))}
          hint="Atau seret cincin merah muda di sekeliling prisma."
          onChange={(v) => setWarna({ prismAngle: v })}
        />
      </Section>
      <Section title="Urutan Warna di Layar">
        <div className="grid grid-cols-7 gap-1">
          {SPECTRUM.map((b, i) => {
            const lit = on && !!t.rays[i].onScreen && t.rays[i].tir === 0;
            return (
              <div key={b.key} className={`flex flex-col items-center gap-0.5 transition ${lit ? '' : 'opacity-35'}`} title={b.name}>
                <span className="h-7 w-full rounded-md shadow-[inset_0_0_0_1px_rgba(20,20,19,0.15)]" style={{ background: b.hex }} />
                <span className="text-[12px] font-extrabold text-slate-800">{b.short}</span>
                <span className="text-[9.5px] leading-none text-slate-500">{b.name}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[13px] font-bold text-slate-800">Cahaya putih terdiri dari banyak warna.</p>
        <p className="text-[11px] text-slate-500">(penyebaran warna dibesarkan agar mudah dilihat)</p>
      </Section>
      <Note>Merah selalu berada di ujung yang paling sedikit berbelok, ungu di ujung lainnya: Me-Ji-Ku-Hi-Bi-Ni-U.</Note>
    </>
  );
};

/* -------------------------------------------------------------- pelangi */

const Check3: React.FC<{ ok: boolean; children: React.ReactNode }> = ({ ok, children }) => (
  <li className="flex items-center gap-2 text-[13px] text-slate-700">
    <span className={`flex h-5 w-5 items-center justify-center rounded-full ${ok ? 'bg-green-500 text-white' : 'bg-slate-200 text-slate-500'}`}>{ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}</span>
    {children}
  </li>
);

const PelangiPanel: React.FC = () => {
  const rain = useWarna((s) => s.rain);
  const sun = useWarna((s) => s.sun);
  const drop = useWarna((s) => s.dropModel);
  const text =
    rain && sun
      ? 'Hujan turun di depan dan Matahari bersinar dari belakang pengamat. Setiap tetes hujan bekerja seperti prisma kecil: cahaya matahari dibelokkan, dipantulkan, lalu terurai. Pelangi pun muncul!'
      : rain
        ? 'Hujan turun, tetapi Matahari tertutup awan. Tanpa cahaya matahari, tidak ada cahaya yang bisa diuraikan, jadi tidak ada pelangi.'
        : sun
          ? 'Matahari bersinar, tetapi tidak ada tetes hujan di udara. Tanpa tetes air, cahaya tidak terurai, jadi tidak ada pelangi.'
          : 'Tidak ada hujan dan tidak ada Matahari. Nyalakan keduanya untuk membuat pelangi!';
  return (
    <>
      <WhatHappens>{text}</WhatHappens>
      <Section title="Cuaca">
        <div className="flex flex-wrap gap-1.5">
          <Chip active={rain} onClick={() => setWarna({ rain: !rain })} color="#0284c7">
            <CloudRain className="h-4 w-4" /> Hujan
          </Chip>
          <Chip active={sun} onClick={() => setWarna({ sun: !sun })} color="#f59e0b">
            <Sun className="h-4 w-4" /> Matahari
          </Chip>
          <Chip active={drop} onClick={() => setWarna({ dropModel: !drop })}>
            Tetes diperbesar
          </Chip>
        </div>
      </Section>
      <Section title="Syarat Pelangi">
        <ul className="space-y-1.5">
          <Check3 ok={rain}>Ada tetes air di udara (hujan)</Check3>
          <Check3 ok={sun}>Ada cahaya matahari</Check3>
          <Check3 ok>Matahari di belakang pengamat</Check3>
        </ul>
        <p className="mt-2 text-[12px] text-slate-600">Setiap tetes hujan bekerja seperti prisma kecil.</p>
      </Section>
      <Note>Pelangi selalu muncul di arah yang berlawanan dengan Matahari. Merah di busur paling luar, ungu di bagian dalam.</Note>
    </>
  );
};

/* --------------------------------------------------------------- newton */

const NewtonPanel: React.FC = () => {
  const spin = useWarna((s) => s.spin);
  const speed = useWarna((s) => s.speed);
  const rps = spin ? speed : 0;
  const k = newtonBlend(rps);
  const text = !spin
    ? 'Cakram diam: ketujuh warna pelangi terlihat jelas. Tekan "Putar Cakram Newton"!'
    : k < 0.15
      ? 'Cakram berputar pelan: warnanya masih terlihat satu per satu.'
      : k < 0.75
        ? 'Makin cepat, warna-warna mulai bercampur karena mata tidak sempat membedakannya.'
        : 'Sangat cepat! Ketujuh warna menyatu dan cakram tampak putih. Ini bukti cahaya putih tersusun dari banyak warna.';
  return (
    <>
      <WhatHappens>{text}</WhatHappens>
      <Section title="Kecepatan Putar">
        <FactorSlider label="Kecepatan" value={speed} min={0} max={NEWTON_MAX_RPS} step={0.5} format={(v) => newtonSpeedWord(v)} hint="Geser ke kanan agar cakram berputar makin cepat." onChange={(v) => setWarna({ speed: v })} />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-[12px] font-semibold text-slate-500">Yang terlihat:</span>
          <StatusBadge tone={k > 0.75 ? 'good' : k > 0.15 ? 'warn' : 'info'}>{newtonSeen(rps)}</StatusBadge>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full ring-1 ring-slate-200" title="warna cakram yang terlihat">
          <div className="flex h-full" style={{ opacity: 1 - k * 0.92 }}>
            {SPECTRUM.map((b) => (
              <span key={b.key} className="h-full flex-1" style={{ background: b.hex }} />
            ))}
          </div>
        </div>
      </Section>
      <div className="grid grid-cols-2 gap-1.5 text-center text-[12px] font-bold">
        <span className="rounded-xl bg-white/80 px-2 py-1.5 text-slate-700 ring-1 ring-slate-200">Pelan: warna terlihat</span>
        <span className="rounded-xl bg-white/80 px-2 py-1.5 text-slate-700 ring-1 ring-slate-200">Cepat: warna menyatu jadi putih</span>
      </div>
      <Note>Mata kita masih "mengingat" warna sebentar. Saat cakram berputar sangat cepat, semua warna tercampur di mata.</Note>
    </>
  );
};

/* ---------------------------------------------------------------- benda */

const BendaPanel: React.FC = () => {
  const on = useWarna((s) => s.lampOn);
  const filter = useWarna((s) => s.filter);
  const focus = useWarna((s) => s.focus);
  return (
    <>
      <WhatHappens>{on ? explainColor(focus, filter) : 'Senter mati: tanpa cahaya, semua benda tampak gelap. Mata hanya bisa melihat cahaya yang dipantulkan benda.'}</WhatHappens>
      <Section title="Filter Senter">
        <div className="grid grid-cols-4 gap-1.5">
          {FILTER_IDS.map((id) => (
            <Chip key={id} active={filter === id} onClick={() => setWarna({ filter: id, lampOn: true })} color={id === 'putih' ? '#64748b' : LIGHT_FILTERS[id].hex} className="!px-1.5">
              <span className="h-3 w-3 rounded-full ring-1 ring-black/20" style={{ background: filterSwatch(id) }} />
              {filterLabel(id)}
            </Chip>
          ))}
        </div>
      </Section>
      <Section title="Benda → Tampak">
        <div className="space-y-1">
          {OBJECT_IDS.map((id) => {
            const sb = seenBeam(id, filter);
            const sw = !on || sb.dark ? '#111111' : sb.hex;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setWarna({ focus: id })}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-[13px] transition ${focus === id ? 'bg-pink-50 ring-2 ring-pink-400' : 'hover:bg-slate-100'}`}
              >
                <span className="h-4 w-4 shrink-0 rounded" style={{ background: `rgb(${OBJECT_REFLECT[id].rgb.map((v) => Math.round(v * 255)).join(',')})` }} title="warna aslinya" />
                <span className="flex-1 font-semibold text-slate-800">{OBJECT_REFLECT[id].name}</span>
                <span className="text-slate-400">→</span>
                <span className="h-4 w-4 shrink-0 rounded ring-1 ring-black/15" style={{ background: sw }} />
                <span className="w-[96px] text-[12.5px] font-bold text-slate-900">{on ? seenLabel(id, filter) : 'Gelap / Hitam'}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">Klik benda (di sini atau di meja) untuk penjelasannya.</p>
      </Section>
      <HudView viewKey="warna-eye" label="Pandangan Mata" />
      <Note>Benda berwarna memantulkan warnanya sendiri dan menyerap warna lain. Kertas putih memantulkan semua warna, jadi ikut berwarna seperti cahayanya.</Note>
    </>
  );
};

export const WarnaPanel: React.FC = () => {
  const sub = useWarna((s) => s.sub);
  const act = useWarna((s) => s.act);
  if (sub === 'benda') return <BendaPanel />;
  if (act === 'pelangi') return <PelangiPanel />;
  if (act === 'newton') return <NewtonPanel />;
  return <PrismaPanel />;
};

/* ----------------------------------------------------------------- dock */

function useSavedFlash() {
  const [saved, setSaved] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return {
    saved,
    flash: () => {
      setSaved(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setSaved(false), 1400);
    },
  };
}

function record() {
  const s = getWarna();
  if (s.sub === 'benda') {
    const values: Record<string, string> = { 'Filter senter': s.lampOn ? LIGHT_FILTERS[s.filter].name : 'Senter mati' };
    OBJECT_IDS.forEach((id: ObjectId) => {
      values[OBJECT_REFLECT[id].name] = s.lampOn ? seenLabel(id, s.filter) : 'Gelap / Hitam';
    });
    logData('warna', 'Warna Benda', values);
  } else if (s.act === 'prisma') {
    const t = tracePrism(s.prismAngle);
    const seen = t.rays.filter((r) => r.onScreen && r.tir === 0).map((r) => r.band.short);
    logData('warna', 'Prisma Kaca', {
      'Sudut prisma (°)': s.prismAngle,
      Hasil: s.prismTorch ? PRISM_STATUS_TEXT[t.status] : 'Senter mati',
      'Warna di layar': s.prismTorch && seen.length ? seen.join('-') : '-',
    });
  } else if (s.act === 'pelangi') {
    logData('warna', 'Pelangi Alami', { Hujan: s.rain ? 'Ya' : 'Tidak', Matahari: s.sun ? 'Ya' : 'Tidak', Pelangi: s.rain && s.sun ? 'Muncul' : 'Tidak muncul' });
  } else {
    const rps = s.spin ? s.speed : 0;
    logData('warna', 'Cakram Newton', { Kecepatan: newtonSpeedWord(rps), 'Yang terlihat': newtonSeen(rps) });
  }
}

export const WarnaDock: React.FC = () => {
  const sub = useWarna((s) => s.sub);
  const act = useWarna((s) => s.act);
  const prismTorch = useWarna((s) => s.prismTorch);
  const angle = useWarna((s) => s.prismAngle);
  const rain = useWarna((s) => s.rain);
  const sun = useWarna((s) => s.sun);
  const spin = useWarna((s) => s.spin);
  const speed = useWarna((s) => s.speed);
  const lampOn = useWarna((s) => s.lampOn);
  const filter = useWarna((s) => s.filter);
  const { saved, flash } = useSavedFlash();

  const save = (
    <DockButton
      onClick={() => {
        record();
        flash();
      }}
      title="Simpan pengamatan ke Catatan Percobaan"
    >
      {saved ? <Check className="h-4 w-4 text-green-600" /> : <NotebookPen className="h-4 w-4" />}
      {saved ? 'Tercatat!' : 'Catat Hasil'}
    </DockButton>
  );

  if (sub === 'benda')
    return (
      <>
        <DockButton primary onClick={() => setWarna({ lampOn: !lampOn })}>
          {lampOn ? <FlashlightOff className="h-4 w-4" /> : <Flashlight className="h-4 w-4" />}
          {lampOn ? 'Matikan Senter' : 'Nyalakan Senter'}
        </DockButton>
        <DockButton onClick={() => setWarna({ filter: FILTER_IDS[(FILTER_IDS.indexOf(filter) + 1) % FILTER_IDS.length], lampOn: true })} title="Putar roda filter ke warna berikutnya">
          <Palette className="h-4 w-4" />
          Ganti Filter
          <span className="h-4 w-4 rounded-full ring-1 ring-black/20" style={{ background: filterSwatch(filter) }} />
        </DockButton>
        {save}
      </>
    );

  if (act === 'pelangi') {
    const both = rain && sun;
    return (
      <>
        <DockButton primary onClick={() => setWarna({ rain: !both, sun: !both })}>
          <Rainbow className="h-4 w-4" />
          {both ? 'Hentikan Hujan & Matahari' : 'Hujan & Matahari'}
        </DockButton>
        <DockButton active={rain} onClick={() => setWarna({ rain: !rain })}>
          <CloudRain className="h-4 w-4" /> Hujan
        </DockButton>
        <DockButton active={sun} onClick={() => setWarna({ sun: !sun })}>
          <Sun className="h-4 w-4" /> Matahari
        </DockButton>
        {save}
      </>
    );
  }

  if (act === 'newton')
    return (
      <>
        <DockButton primary onClick={() => setWarna({ spin: !spin, speed: !spin && speed === 0 ? 3 : speed })}>
          <Disc3 className={`h-4 w-4 ${spin ? 'animate-spin' : ''}`} />
          {spin ? 'Hentikan Cakram' : 'Putar Cakram Newton'}
        </DockButton>
        <DockButton onClick={() => setWarna({ speed: Math.max(0, speed - 2), spin: true })} disabled={spin && speed <= 0}>
          Lebih Pelan
        </DockButton>
        <DockButton onClick={() => setWarna({ speed: Math.min(NEWTON_MAX_RPS, speed + 2), spin: true })} disabled={spin && speed >= NEWTON_MAX_RPS}>
          Lebih Cepat
        </DockButton>
        {save}
      </>
    );

  return (
    <>
      <DockButton primary onClick={() => setWarna({ prismTorch: !prismTorch })}>
        {prismTorch ? <FlashlightOff className="h-4 w-4" /> : <Flashlight className="h-4 w-4" />}
        {prismTorch ? 'Matikan Senter' : 'Nyalakan Senter'}
      </DockButton>
      <DockButton onClick={() => setWarna({ prismAngle: Math.max(PRISM.minDeg, angle - 5) })} disabled={angle <= PRISM.minDeg} title="Putar prisma ke kiri">
        <RotateCcw className="h-4 w-4" /> Putar
      </DockButton>
      <DockButton onClick={() => setWarna({ prismAngle: Math.min(PRISM.maxDeg, angle + 5) })} disabled={angle >= PRISM.maxDeg} title="Putar prisma ke kanan">
        <RotateCw className="h-4 w-4" /> Putar
      </DockButton>
      {save}
    </>
  );
};

