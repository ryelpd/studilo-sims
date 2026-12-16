import React from 'react';
import { Eye, Flashlight, Lightbulb, NotebookPen, Shuffle } from 'lucide-react';
import { DockButton, FactorSlider, HudView, PickCard, Section, StatusBadge, SubTabs, WhatHappens } from '../ui';
import { HOLE_R, PIN_BEAM_R, SAMPLES, SURFACES, getSifat, setSifat, useSifat, type Sample, type SeeObject, type Station, type Surface } from '../../../store/sifatStore';
import { useUi } from '../../../store/uiStore';
import { logData } from '../../../store/dataLog';
import { TRANSMISSION, firstBlockingCard } from '../../../science/optics';

const SUBS = [
  { id: '1a' as const, label: '1A · Bagaimana Mata Melihat?' },
  { id: '1b' as const, label: '1B · Sifat-Sifat Cahaya' },
];
const STATIONS: Array<{ id: Station; label: string }> = [
  { id: 'lurus', label: '1 · Merambat Lurus' },
  { id: 'tembus', label: '2 · Menembus Benda' },
  { id: 'pantul', label: '3 · Dipantulkan' },
  { id: 'bias', label: '4 · Dibiaskan' },
];
const OBJECTS: Array<{ id: SeeObject; name: string; swatch: string }> = [
  { id: 'apel', name: 'Apel', swatch: 'radial-gradient(circle at 35% 35%,#fca5a5,#dc2626)' },
  { id: 'robot', name: 'Robot', swatch: 'linear-gradient(135deg,#fb7185,#e11d48)' },
  { id: 'bebek', name: 'Bebek', swatch: 'radial-gradient(circle at 35% 35%,#fef08a,#eab308)' },
];
const CLARITY_WORD = { bening: 'Bening', buram: 'Buram', gelap: 'Tak tembus cahaya' } as const;

export const SifatNav: React.FC = () => {
  const sub = useSifat((s) => s.sub);
  const station = useSifat((s) => s.station);
  return (
    <div className="flex flex-col items-start gap-1.5">
      <SubTabs tabs={SUBS} value={sub} onChange={(v) => setSifat({ sub: v })} />
      {sub === '1b' && <SubTabs tabs={STATIONS} value={station} onChange={(v) => setSifat({ station: v })} />}
    </div>
  );
};

/* ---------------------------------------------------------------- 1A */
const MataPanel: React.FC = () => {
  const lamp = useSifat((s) => s.lamp);
  const obj = useSifat((s) => s.seeObject);
  const dark = useUi((s) => s.room) === 'gelap';
  const sees = lamp || !dark;
  return (
    <>
      <WhatHappens note={sees ? 'Benda memantulkan cahaya ke mata.' : 'Tidak ada cahaya yang masuk ke mata.'}>
        {sees ? (
          <>
            Cahaya dari lampu mengenai {OBJECTS.find((o) => o.id === obj)!.name.toLowerCase()}, lalu <span className="hl">dipantulkan ke mata</span>. Karena itu mata dapat melihat
            bendanya.
          </>
        ) : (
          <>
            Lampu mati dan kotak tertutup, jadi <span className="hl">tidak ada cahaya</span>. Mata tidak dapat melihat apa pun walaupun bendanya ada di depan mata.
          </>
        )}
      </WhatHappens>
      <HudView viewKey="mata" label="Pandangan Mata" />
      <Section title="Benda di dalam kotak">
        <div className="grid grid-cols-3 gap-1.5">
          {OBJECTS.map((o) => (
            <PickCard key={o.id} active={obj === o.id} onClick={() => setSifat({ seeObject: o.id })} swatch={o.swatch} title={o.name} />
          ))}
        </div>
      </Section>
      <p className="text-xs leading-snug text-slate-600">
        <b>Coba:</b> matikan lampu dulu, lalu nyalakan. Bandingkan apa yang terlihat di jendela Pandangan Mata.
      </p>
    </>
  );
};

/* ---------------------------------------------------------------- 1B */
const LurusPanel: React.FC = () => {
  const cards = useSifat((s) => s.cards);
  const torch = useSifat((s) => s.torch);
  const blocked = firstBlockingCard(cards, HOLE_R, PIN_BEAM_R);
  const ok = blocked < 0;
  return (
    <>
      <WhatHappens note="Cahaya merambat lurus.">
        {!torch ? (
          <>Nyalakan senter dulu, lalu amati layar.</>
        ) : ok ? (
          <>
            Ketiga lubang karton <span className="hl">segaris lurus</span>, jadi cahaya senter bisa sampai ke layar.
          </>
        ) : (
          <>
            Lubang karton ke-{blocked + 1} bergeser, jadi cahaya <span className="hl">terhalang</span>. Cahaya tidak bisa berbelok melewati lubang yang tidak segaris.
          </>
        )}
      </WhatHappens>
      <Section title="Geser karton">
        <div className="space-y-2">
          {cards.map((z, i) => (
            <FactorSlider
              key={i}
              label={`Karton ${i + 1}`}
              value={Math.round(z * 100)}
              min={-12}
              max={12}
              unit="cm"
              format={(v) => (v === 0 ? 'tepat di tengah' : `${v > 0 ? '+' : ''}${v}`)}
              onChange={(v) => {
                const c = [...getSifat().cards] as [number, number, number];
                c[i] = v / 100;
                setSifat({ cards: c });
              }}
            />
          ))}
        </div>
      </Section>
      <StatusBadge tone={ok ? 'good' : 'warn'}>{ok ? 'Layar terang: lubang segaris' : 'Layar gelap: lubang tidak segaris'}</StatusBadge>
    </>
  );
};

const TembusPanel: React.FC = () => {
  const sample = useSifat((s) => s.sample);
  const c = SAMPLES[sample].clarity;
  const k = TRANSMISSION[c];
  return (
    <>
      <WhatHappens note="Cahaya dapat menembus benda bening.">
        {c === 'bening' && (
          <>
            {SAMPLES[sample].name} itu <span className="hl">bening</span>. Hampir semua cahaya menembusnya, jadi layar tetap terang.
          </>
        )}
        {c === 'buram' && (
          <>
            {SAMPLES[sample].name} itu <span className="hl">buram</span>. Hanya sebagian cahaya yang tembus dan cahayanya menyebar, jadi layar redup.
          </>
        )}
        {c === 'gelap' && (
          <>
            {SAMPLES[sample].name} <span className="hl">tidak tembus cahaya</span>. Cahaya tertahan di depan benda, jadi layar gelap.
          </>
        )}
      </WhatHappens>
      <Section title="Pilih benda">
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(SAMPLES) as Sample[]).map((id) => (
            <PickCard key={id} active={sample === id} onClick={() => setSifat({ sample: id })} swatch={SAMPLES[id].swatch} title={SAMPLES[id].name} sub={CLARITY_WORD[SAMPLES[id].clarity]} />
          ))}
        </div>
      </Section>
      <div>
        <div className="mb-1 flex justify-between text-xs font-bold text-slate-700">
          <span>Cahaya yang tembus</span>
          <span>{k >= 0.8 ? 'Banyak' : k > 0 ? 'Sedikit' : 'Tidak ada'}</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-200 transition-all" style={{ width: `${k * 100}%` }} />
        </div>
      </div>
    </>
  );
};

const PantulPanel: React.FC = () => {
  const surface = useSifat((s) => s.surface);
  const angle = useSifat((s) => s.torchAngle);
  const mirror = surface === 'cermin';
  return (
    <>
      <WhatHappens note="Cahaya dapat dipantulkan.">
        {mirror ? (
          <>
            Cermin itu halus dan mengilap. Cahaya dipantulkan ke <span className="hl">satu arah</span> dengan rapi (pantulan teratur). Kalau senter dimiringkan ke kiri, pantulannya
            miring ke kanan sama besar.
          </>
        ) : (
          <>
            Permukaan {SURFACES[surface].name.toLowerCase()} tidak rata. Cahaya dipantulkan <span className="hl">ke segala arah</span> (pantulan baur), jadi tidak ada satu berkas
            yang rapi.
          </>
        )}
      </WhatHappens>
      <Section title="Pilih permukaan">
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(SURFACES) as Surface[]).map((id) => (
            <PickCard key={id} active={surface === id} onClick={() => setSifat({ surface: id })} swatch={SURFACES[id].swatch} title={SURFACES[id].name} />
          ))}
        </div>
      </Section>
      <FactorSlider
        label="Kemiringan senter"
        hint="Atau seret senternya ke kiri dan kanan."
        value={angle}
        min={-60}
        max={60}
        unit="°"
        onChange={(v) => setSifat({ torchAngle: v })}
      />
      {mirror && (
        <div className="grid grid-cols-2 gap-1.5 text-center text-xs">
          <div className="rounded-lg bg-amber-50 p-1.5 font-bold text-amber-800">
            Sinar datang
            <div className="text-lg tabular-nums">{Math.abs(angle)}°</div>
          </div>
          <div className="rounded-lg bg-amber-50 p-1.5 font-bold text-amber-800">
            Sinar pantul
            <div className="text-lg tabular-nums">{Math.abs(angle)}°</div>
          </div>
        </div>
      )}
    </>
  );
};

const BiasPanel: React.FC = () => {
  const dip = useSifat((s) => s.pencilDip);
  const x = useSifat((s) => s.pencilX);
  const wet = dip > 0.02;
  return (
    <>
      <WhatHappens note="Cahaya dapat dibiaskan.">
        {wet ? (
          <>
            Pensil terlihat <span className="hl">patah</span> di permukaan air! Pensilnya tidak benar-benar patah. Cahaya dari bagian pensil di dalam air dibelokkan saat keluar dari air
            ke udara, jadi bagian itu tampak bergeser.
          </>
        ) : (
          <>Gelas masih kosong, jadi pensil terlihat lurus. Tuang air dan amati bagian pensil di permukaan air.</>
        )}
      </WhatHappens>
      <HudView viewKey="bias" label="Pandangan Mata dari samping" />
      <FactorSlider label="Isi air" value={Math.round(dip * 100)} min={0} max={100} unit="%" format={(v) => (v === 0 ? 'kosong' : `${v}`)} onChange={(v) => setSifat({ pencilDip: v / 100 })} />
      <FactorSlider label="Posisi pensil" value={Math.round(x * 1000)} min={-30} max={30} unit="mm" hint="Makin ke pinggir gelas, makin terlihat patah." onChange={(v) => setSifat({ pencilX: v / 1000 })} />
      {!wet && <StatusBadge tone="info">Pensil lurus</StatusBadge>}
    </>
  );
};

export const SifatPanel: React.FC = () => {
  const sub = useSifat((s) => s.sub);
  const station = useSifat((s) => s.station);
  if (sub === '1a') return <MataPanel />;
  return (
    <>
      {station === 'lurus' && <LurusPanel />}
      {station === 'tembus' && <TembusPanel />}
      {station === 'pantul' && <PantulPanel />}
      {station === 'bias' && <BiasPanel />}
    </>
  );
};

/* ---------------------------------------------------------------- dock */
function record() {
  const s = getSifat();
  if (s.sub === '1a') {
    logData('sifat', '1A Mata melihat', { lampu: s.lamp ? 'menyala' : 'mati', benda: s.seeObject, terlihat: s.lamp ? 'ya' : 'tidak' });
    return;
  }
  if (s.station === 'lurus') {
    const b = firstBlockingCard(s.cards, HOLE_R, PIN_BEAM_R);
    logData('sifat', 'Merambat lurus', { 'karton 1 (cm)': Math.round(s.cards[0] * 100), 'karton 2 (cm)': Math.round(s.cards[1] * 100), 'karton 3 (cm)': Math.round(s.cards[2] * 100), layar: b < 0 ? 'terang' : 'gelap' });
  } else if (s.station === 'tembus') {
    logData('sifat', 'Menembus benda', { benda: SAMPLES[s.sample].name, jenis: CLARITY_WORD[SAMPLES[s.sample].clarity], layar: TRANSMISSION[SAMPLES[s.sample].clarity] >= 0.8 ? 'terang' : TRANSMISSION[SAMPLES[s.sample].clarity] > 0 ? 'redup' : 'gelap' });
  } else if (s.station === 'pantul') {
    logData('sifat', 'Dipantulkan', { permukaan: SURFACES[s.surface].name, 'sudut senter (°)': Math.abs(s.torchAngle), pantulan: s.surface === 'cermin' ? 'teratur' : 'baur' });
  } else {
    logData('sifat', 'Dibiaskan', { air: `${Math.round(s.pencilDip * 100)}%`, pensil: s.pencilDip > 0.02 ? 'tampak patah' : 'lurus' });
  }
}

export const SifatDock: React.FC = () => {
  const sub = useSifat((s) => s.sub);
  const station = useSifat((s) => s.station);
  const lamp = useSifat((s) => s.lamp);
  const torch = useSifat((s) => s.torch);
  const obj = useSifat((s) => s.seeObject);
  const wet = useSifat((s) => s.pencilDip) > 0.02;
  return (
    <>
      {sub === '1a' ? (
        <>
          <DockButton primary onClick={() => setSifat({ lamp: !lamp })}>
            <Lightbulb size={18} />
            {lamp ? 'Matikan Lampu' : 'Nyalakan Lampu'}
          </DockButton>
          <DockButton onClick={() => setSifat({ seeObject: OBJECTS[(OBJECTS.findIndex((o) => o.id === obj) + 1) % OBJECTS.length].id })}>
            <Shuffle size={18} />
            Ganti Benda
          </DockButton>
        </>
      ) : (
        <>
          {station !== 'bias' && (
            <DockButton primary onClick={() => setSifat({ torch: !torch })}>
              <Flashlight size={18} />
              {torch ? 'Matikan Senter' : 'Nyalakan Senter'}
            </DockButton>
          )}
          {station === 'lurus' && (
            <DockButton onClick={() => setSifat({ cards: [0, 0, 0] })}>
              <Eye size={18} />
              Luruskan Lubang
            </DockButton>
          )}
          {station === 'lurus' && (
            <DockButton onClick={() => setSifat({ cards: [0, 0.06, 0] })}>
              <Shuffle size={18} />
              Geser Karton Tengah
            </DockButton>
          )}
          {station === 'tembus' && (
            <DockButton
              onClick={() => {
                const ids = Object.keys(SAMPLES) as Sample[];
                setSifat({ sample: ids[(ids.indexOf(getSifat().sample) + 1) % ids.length] });
              }}
            >
              <Shuffle size={18} />
              Ganti Benda
            </DockButton>
          )}
          {station === 'pantul' && (
            <DockButton
              onClick={() => {
                const ids = Object.keys(SURFACES) as Surface[];
                setSifat({ surface: ids[(ids.indexOf(getSifat().surface) + 1) % ids.length] });
              }}
            >
              <Shuffle size={18} />
              Ganti Permukaan
            </DockButton>
          )}
          {station === 'bias' && (
            <DockButton primary onClick={() => setSifat({ pencilDip: wet ? 0 : 1 })}>
              <Shuffle size={18} />
              {wet ? 'Kosongkan Gelas' : 'Tuang Air'}
            </DockButton>
          )}
        </>
      )}
      <DockButton onClick={record}>
        <NotebookPen size={18} />
        Catat Hasil
      </DockButton>
    </>
  );
};
