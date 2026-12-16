import React, { useEffect, useRef } from 'react';
import { Flashlight, FlashlightOff, NotebookPen, Shuffle, Sunrise, ToyBrick } from 'lucide-react';
import { Chip, DockButton, FactorSlider, PickCard, Section, StatusBadge, SubTabs, WhatHappens } from '../ui';
import { logData } from '../../../store/dataLog';
import { getBayangan, setBayangan, useBayangan, type BayanganSub, type MirrorToy, type PuppetShape, type ShadowExp } from '../../../store/bayanganStore';
import {
  clampObject,
  clampTorch,
  cm,
  fmtHour,
  materialShadow,
  MATERIALS,
  MIRROR_F,
  MIRRORS,
  mirrorStory,
  mirrorView,
  partOfDay,
  placeWords,
  POLE_H,
  RIG,
  shadowRig,
  sizeWords,
  sunWords,
  TOY_RANGE,
} from '../../../science/bayangan';
import { clamp, type Clarity, type MirrorKind } from '../../../science/optics';
import { insetCanvas, wantInset } from '../../three/scenes/bayangan/mirrorInset';

/* Modul 2 HUD: sub-lab tabs, inspector (Apa yang Terjadi? + pickers + readouts) and dock. */

const SUBS: Array<{ id: BayanganSub; label: string }> = [
  { id: 'a', label: '2A Panggung Bayangan' },
  { id: 'b', label: '2B Ruang Cermin' },
];
const EXPS: Array<{ id: ShadowExp; label: string }> = [
  { id: 'jarak', label: '1 · Jarak Benda' },
  { id: 'matahari', label: '2 · Matahari' },
  { id: 'bahan', label: '3 · Jenis Bahan' },
];
const MIRROR_TABS: Array<{ id: MirrorKind; label: string }> = [
  { id: 'datar', label: 'Datar' },
  { id: 'cembung', label: 'Cembung' },
  { id: 'cekung', label: 'Cekung' },
];
const SHAPES: Array<{ id: PuppetShape; name: string; swatch: string }> = [
  { id: 'wayang', name: 'Wayang', swatch: '#c2410c' },
  { id: 'kubus', name: 'Kubus', swatch: '#3b82f6' },
  { id: 'bola', name: 'Bola', swatch: '#f43f5e' },
];
const TOYS: Array<{ id: MirrorToy; name: string }> = [
  { id: 'robot', name: 'Robot "AKU"' },
  { id: 'bebek', name: 'Bebek Karet' },
  { id: 'kartu', name: 'Kartu SAINS' },
];
const CLARITY: Clarity[] = ['gelap', 'buram', 'bening'];

export const BayanganNav: React.FC = () => {
  const sub = useBayangan((s) => s.sub);
  const exp = useBayangan((s) => s.exp);
  const mirror = useBayangan((s) => s.mirror);
  return (
    <div className="flex flex-col items-start gap-1">
      <SubTabs tabs={SUBS} value={sub} onChange={(v) => setBayangan({ sub: v })} />
      {sub === 'a' ? (
        <SubTabs tabs={EXPS} value={exp} onChange={(v) => setBayangan({ exp: v })} />
      ) : (
        <SubTabs tabs={MIRROR_TABS} value={mirror} onChange={(v) => setBayangan({ mirror: v })} />
      )}
    </div>
  );
};

const Row: React.FC<{ k: string; v: React.ReactNode }> = ({ k, v }) => (
  <div className="flex items-baseline justify-between gap-2 border-b border-dashed border-slate-200 py-1 text-[13px] last:border-0">
    <span className="text-slate-600">{k}</span>
    <span className="text-right font-bold tabular-nums text-slate-900">{v}</span>
  </div>
);

/* ------------------------------------------------------------ 2A panels */

function useRig() {
  const torchX = clampTorch(useBayangan((s) => s.torchX));
  const objX = clampObject(torchX, useBayangan((s) => s.objX));
  return { torchX, objX, rig: shadowRig(torchX, objX) };
}

/** Sliders that move the torch and the object along the rail. */
const DistanceSliders: React.FC = () => {
  const { torchX, rig } = useRig();
  const lens = torchX + RIG.lensOffset;
  const maxGap = RIG.screenX - RIG.screenGap - lens;
  return (
    <Section title="Atur Jarak">
      <div className="space-y-3">
        <FactorSlider
          label="Jarak benda ke senter"
          value={cm(rig.lightToObject)}
          min={cm(RIG.minGap)}
          max={cm(maxGap)}
          unit="cm"
          onChange={(v) => setBayangan({ objX: clampObject(torchX, lens + v / 100) })}
        />
        <FactorSlider
          label="Jarak senter ke layar"
          value={cm(rig.lightToScreen)}
          min={cm(RIG.screenX - RIG.torchMax - RIG.lensOffset)}
          max={cm(RIG.screenX - RIG.torchMin - RIG.lensOffset)}
          unit="cm"
          onChange={(v) => {
            const t = clampTorch(RIG.screenX - v / 100 - RIG.lensOffset);
            setBayangan({ torchX: t, objX: clampObject(t, getBayangan().objX) });
          }}
        />
        <p className="text-[11px] leading-snug text-slate-500">Bisa juga: seret kereta kuning (senter) atau kereta benda di atas rel.</p>
      </div>
    </Section>
  );
};

const JarakPanel: React.FC = () => {
  const on = useBayangan((s) => s.torchOn);
  const shape = useBayangan((s) => s.shape);
  const { rig } = useRig();
  const objH = shape === 'wayang' ? 11 : shape === 'kubus' ? 8 : 9;
  return (
    <>
      <WhatHappens>
        {on ? (
          <>
            Benda {placeWords(rig)}, jadi <b>{sizeWords(rig.scale).toLowerCase()}</b>. Makin dekat ke senter, bayangan makin <b>besar</b> dan tepinya makin kabur. Makin dekat ke layar, bayangan makin <b>kecil</b> dan tajam.
          </>
        ) : (
          <>Senter mati: tidak ada cahaya, jadi tidak ada bayangan. Nyalakan senternya!</>
        )}
      </WhatHappens>
      <Section title="Pilih Benda">
        <div className="grid grid-cols-3 gap-1.5">
          {SHAPES.map((s) => (
            <PickCard key={s.id} active={shape === s.id} title={s.name} onClick={() => setBayangan({ shape: s.id })} />
          ))}
        </div>
      </Section>
      <DistanceSliders />
      <Section title="Hasil Pengamatan">
        <Row k="Senter → benda" v={`${cm(rig.lightToObject)} cm`} />
        <Row k="Benda → layar" v={`${cm(rig.objectToScreen)} cm`} />
        <Row k="Tinggi benda" v={`${objH} cm`} />
        <Row k="Tinggi bayangan" v={on ? `± ${Math.round(objH * rig.scale)} cm` : '–'} />
        <div className="mt-2">{on ? <StatusBadge tone="info">{sizeWords(rig.scale)}</StatusBadge> : <StatusBadge tone="warn">Senter mati</StatusBadge>}</div>
      </Section>
      <p className="px-1 text-[12px] leading-snug text-slate-600">
        <b>Catatan:</b> bayangan terjadi karena cahaya merambat lurus dan terhalang benda. Bentuk bayangan mirip bentuk bendanya.
      </p>
    </>
  );
};

const MatahariPanel: React.FC = () => {
  const hour = useBayangan((s) => s.hour);
  const w = sunWords(hour);
  return (
    <>
      <WhatHappens>
        Pukul {fmtHour(hour)} ({partOfDay(hour).toLowerCase()}): Matahari di <b>{w.sunSide}</b>, bayangan tiang jatuh ke <b>{w.shadowSide}</b>. {w.lengthWord}. Bayangan selalu di sisi <b>berlawanan</b> dengan Matahari.
      </WhatHappens>
      <Section title="Waktu">
        <FactorSlider label="Geser Matahari" value={hour} min={6} max={18} step={0.25} format={fmtHour} onChange={(v) => setBayangan({ hour: v })} hint="06.00 terbit di Timur … 18.00 terbenam di Barat" />
        <div className="mt-2 flex gap-1.5">
          {[
            [7, 'Pagi'],
            [12, 'Siang'],
            [16, 'Sore'],
          ].map(([h, t]) => (
            <Chip key={t} active={Math.abs(hour - (h as number)) < 0.01} onClick={() => setBayangan({ hour: h as number })}>
              {t} {fmtHour(h as number)}
            </Chip>
          ))}
        </div>
      </Section>
      <Section title="Hasil Pengamatan">
        <Row k="Matahari di" v={w.sunSide} />
        <Row k="Bayangan ke arah" v={w.shadowSide} />
        <Row k="Tinggi tiang" v={`${cm(POLE_H)} cm`} />
        <Row k="Panjang bayangan" v={`± ${cm(w.length)} cm`} />
        <div className="mt-2">
          <StatusBadge tone={w.length > POLE_H * 0.6 ? 'warn' : 'good'}>{w.lengthWord}</StatusBadge>
        </div>
      </Section>
      <p className="px-1 text-[12px] leading-snug text-slate-600">
        <b>Catatan:</b> pagi dan sore Matahari rendah, bayangan panjang. Siang Matahari tinggi di atas kepala, bayangan pendek.
      </p>
    </>
  );
};

const BahanPanel: React.FC = () => {
  const on = useBayangan((s) => s.torchOn);
  const material = useBayangan((s) => s.material);
  const m = MATERIALS[material];
  const sh = materialShadow(material);
  return (
    <>
      <WhatHappens>
        {!on ? (
          <>Senter mati, jadi tidak ada bayangan. Nyalakan senternya!</>
        ) : material === 'gelap' ? (
          <>{m.thing} tidak bisa ditembus cahaya, jadi bayangannya <b>gelap pekat</b>.</>
        ) : material === 'buram' ? (
          <>{m.thing} hanya meneruskan sebagian cahaya, jadi bayangannya <b>samar</b> (abu-abu).</>
        ) : (
          <>{m.thing} meneruskan hampir semua cahaya. Layar di belakangnya tetap <b>terang</b>, hampir tanpa bayangan.</>
        )}
      </WhatHappens>
      <Section title="Pilih Bahan Benda">
        <div className="space-y-1.5">
          {CLARITY.map((c) => (
            <PickCard key={c} active={material === c} swatch={MATERIALS[c].swatch} title={`${MATERIALS[c].name} — ${MATERIALS[c].thing}`} sub={MATERIALS[c].sub} onClick={() => setBayangan({ material: c })} />
          ))}
        </div>
      </Section>
      <Section title="Hasil Pengamatan">
        <Row k="Cahaya yang tembus" v={`${Math.round(sh.through * 100)}%`} />
        <Row k="Bayangan" v={on ? m.shadow : '–'} />
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-gradient-to-r from-white to-slate-900 ring-1 ring-slate-200">
          <div className="h-full w-1 rounded-full bg-violet-600 ring-2 ring-white" style={{ marginLeft: `calc(${Math.round((on ? sh.darkness : 0) * 100)}% - 2px)` }} />
        </div>
        <div className="mt-0.5 flex justify-between text-[10px] font-semibold text-slate-500">
          <span>terang</span>
          <span>gelap pekat</span>
        </div>
      </Section>
      <DistanceSliders />
    </>
  );
};

/* ------------------------------------------------------------ 2B panel */

/** Live view of the mirror as seen by a student standing right in front of it. */
const MirrorInset: React.FC<{ round: boolean }> = ({ round }) => {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = insetCanvas();
    const el = box.current;
    const release = wantInset();
    if (c && el) {
      c.className = 'block h-full w-full';
      el.appendChild(c);
    }
    return () => {
      release();
      if (c && el && c.parentElement === el) el.removeChild(c);
    };
  }, []);
  return (
    <figure className="rounded-2xl border border-slate-200/80 bg-white/70 p-2 text-center">
      <div ref={box} className={`mx-auto aspect-square w-36 overflow-hidden bg-slate-200 shadow-[0_0_0_4px_#e2e8f0,0_0_0_6px_#94a3b8] ${round ? 'rounded-full' : 'rounded-md'}`} />
      <figcaption className="mt-2 font-hand text-[15px] leading-tight text-slate-800">Yang terlihat dari depan cermin</figcaption>
    </figure>
  );
};

const CerminPanel: React.FC = () => {
  const kind = useBayangan((s) => s.mirror);
  const toy = useBayangan((s) => s.toy);
  const d = clamp(useBayangan((s) => s.toyD), TOY_RANGE[0], TOY_RANGE[1]);
  const v = mirrorView(kind, d);
  return (
    <>
      <WhatHappens>{mirrorStory(kind, d, toy === 'robot' ? 'AKU' : toy === 'kartu' ? 'SAINS' : '')}</WhatHappens>
      <MirrorInset round={kind !== 'datar'} />
      <Section title="Pilih Cermin">
        <div className="space-y-1.5">
          {(Object.keys(MIRRORS) as MirrorKind[]).map((k) => (
            <PickCard key={k} active={kind === k} swatch={k === 'datar' ? '#ec4899' : k === 'cembung' ? '#0ea5e9' : '#f97316'} title={MIRRORS[k].name} sub={MIRRORS[k].sub} onClick={() => setBayangan({ mirror: k })} />
          ))}
        </div>
      </Section>
      <Section title="Mainan">
        <div className="flex flex-wrap gap-1.5">
          {TOYS.map((t) => (
            <Chip key={t.id} active={toy === t.id} onClick={() => setBayangan({ toy: t.id })}>
              {t.name}
            </Chip>
          ))}
        </div>
        <div className="mt-3">
          <FactorSlider label="Jarak mainan ke cermin" value={cm(d)} min={cm(TOY_RANGE[0])} max={cm(TOY_RANGE[1])} unit="cm" onChange={(x) => setBayangan({ toyD: x / 100 })} hint="Atau seret mainan di atas rel." />
        </div>
      </Section>
      <Section title="Sifat Bayangan">
        <Row k="Tegak / terbalik" v={v.none ? 'kabur' : v.upright ? 'Tegak' : 'Terbalik'} />
        <Row k="Ukuran" v={v.none ? 'kabur' : v.size > 1.04 ? 'Lebih besar' : v.size < 0.96 ? 'Lebih kecil' : 'Sama besar'} />
        <Row k="Kanan-kiri" v={kind === 'datar' ? 'Tertukar' : v.none ? '–' : v.upright ? 'Tertukar' : 'Terbalik semua'} />
        {kind === 'datar' && <Row k="Jarak bayangan" v={`${cm(d)} cm di belakang cermin`} />}
        {kind === 'cekung' && <Row k="Titik api" v={`${cm(MIRROR_F)} cm dari cermin`} />}
        <div className="mt-2">
          <StatusBadge tone={v.none ? 'warn' : 'info'}>{v.text}</StatusBadge>
        </div>
      </Section>
      <p className="px-1 text-[12px] leading-snug text-slate-600">
        <b>Catatan:</b> cermin datar dipakai untuk bercermin, cermin cembung untuk spion, cermin cekung untuk cermin rias dan lampu senter.
      </p>
    </>
  );
};

export const BayanganPanel: React.FC = () => {
  const sub = useBayangan((s) => s.sub);
  const exp = useBayangan((s) => s.exp);
  if (sub === 'b') return <CerminPanel />;
  if (exp === 'matahari') return <MatahariPanel />;
  if (exp === 'bahan') return <BahanPanel />;
  return <JarakPanel />;
};

/* ------------------------------------------------------------------ dock */

function record() {
  const s = getBayangan();
  if (s.sub === 'b') {
    const d = clamp(s.toyD, TOY_RANGE[0], TOY_RANGE[1]);
    const v = mirrorView(s.mirror, d);
    logData('bayangan', `Cermin ${MIRRORS[s.mirror].name.replace('Cermin ', '')}`, {
      Mainan: TOYS.find((t) => t.id === s.toy)?.name ?? s.toy,
      'Jarak ke cermin (cm)': cm(d),
      'Sifat bayangan': v.text,
    });
    return;
  }
  if (s.exp === 'matahari') {
    const w = sunWords(s.hour);
    logData('bayangan', 'Bayangan Matahari', {
      Pukul: fmtHour(s.hour),
      'Matahari di': w.sunSide,
      'Bayangan ke': w.shadowSide,
      'Panjang bayangan (cm)': cm(w.length),
      Keterangan: w.lengthWord,
    });
    return;
  }
  const t = clampTorch(s.torchX);
  const r = shadowRig(t, clampObject(t, s.objX));
  if (s.exp === 'bahan') {
    logData('bayangan', 'Jenis Bahan Benda', {
      Benda: MATERIALS[s.material].thing,
      Bahan: MATERIALS[s.material].name,
      'Cahaya tembus (%)': Math.round(materialShadow(s.material).through * 100),
      Bayangan: s.torchOn ? MATERIALS[s.material].shadow : 'senter mati',
    });
    return;
  }
  logData('bayangan', 'Jarak Benda ke Senter', {
    Benda: SHAPES.find((x) => x.id === s.shape)?.name ?? s.shape,
    'Senter→benda (cm)': cm(r.lightToObject),
    'Senter→layar (cm)': cm(r.lightToScreen),
    'Ukuran bayangan': s.torchOn ? sizeWords(r.scale) : 'senter mati',
  });
}

function cycle<T>(list: readonly T[], cur: T) {
  return list[(list.indexOf(cur) + 1) % list.length];
}

export const BayanganDock: React.FC = () => {
  const sub = useBayangan((s) => s.sub);
  const exp = useBayangan((s) => s.exp);
  const on = useBayangan((s) => s.torchOn);
  const hour = useBayangan((s) => s.hour);
  const torch = (
    <DockButton active={on} onClick={() => setBayangan({ torchOn: !on })} color={on ? undefined : '#16a34a'} primary={!on}>
      {on ? <FlashlightOff className="h-4 w-4" /> : <Flashlight className="h-4 w-4" />}
      {on ? 'Matikan Senter' : 'Nyalakan Senter'}
    </DockButton>
  );
  const note = (
    <DockButton primary onClick={record}>
      <NotebookPen className="h-4 w-4" />
      Catat Hasil
    </DockButton>
  );
  if (sub === 'b')
    return (
      <>
        <DockButton onClick={() => setBayangan((s) => ({ mirror: cycle(['datar', 'cembung', 'cekung'] as const, s.mirror) }))}>
          <Shuffle className="h-4 w-4" />
          Ganti Cermin
        </DockButton>
        <DockButton onClick={() => setBayangan((s) => ({ toy: cycle(['robot', 'bebek', 'kartu'] as const, s.toy) }))}>
          <ToyBrick className="h-4 w-4" />
          Ganti Mainan
        </DockButton>
        {note}
      </>
    );
  if (exp === 'matahari') {
    const next = hour < 9.5 ? 12 : hour < 14 ? 16 : 7;
    return (
      <>
        <DockButton onClick={() => setBayangan({ hour: next })}>
          <Sunrise className="h-4 w-4" />
          Ubah Waktu: {partOfDay(next)} {fmtHour(next)}
        </DockButton>
        {note}
      </>
    );
  }
  return (
    <>
      {torch}
      <DockButton
        onClick={() =>
          exp === 'bahan'
            ? setBayangan((s) => ({ material: cycle(CLARITY, s.material) }))
            : setBayangan((s) => ({ shape: cycle(['wayang', 'kubus', 'bola'] as const, s.shape) }))
        }
      >
        <Shuffle className="h-4 w-4" />
        {exp === 'bahan' ? 'Ganti Bahan' : 'Ganti Benda'}
      </DockButton>
      {note}
    </>
  );
};
