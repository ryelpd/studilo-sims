import React from 'react';
import { Play, ShieldX, ShieldCheck, Eraser } from 'lucide-react';
import { DeviceSettings, EventBuilder, EventSummary, NavRow } from '../DeviceControls';
import { DockButton, Section } from '../ui';
import { KatexMath } from '../KatexMath';
import { setEventA, useDevice } from '../../../store/deviceStore';
import { loadPreset, setRuang, throwOnce, useRuang, type RuangSub } from '../../../store/ruangStore';
import type { DeviceKind } from '../../../math/devices';

const TABS: Array<{ id: RuangSub; label: string }> = [
  { id: '1a', label: '1A · Generator Titik Sampel' },
  { id: '1b', label: '1B · Skala Mustahil–Pasti' },
];

export const THROW_LABEL: Record<DeviceKind, string> = { koin: 'Lempar Koin 1×', dadu: 'Lempar Dadu 1×', spinner: 'Putar Roda 1×', kelereng: 'Ambil Kelereng 1×' };

export const RuangNav: React.FC = () => {
  const sub = useRuang((s) => s.sub);
  return <NavRow tabs={TABS} value={sub} onChange={(v) => setRuang({ sub: v, flashId: null, lastHit: null })} />;
};

export const RuangPanel: React.FC = () => {
  const sub = useRuang((s) => s.sub);
  const outcome = useRuang((s) => s.outcome);
  const eventA = useDevice((s) => s.eventA);
  if (sub === '1a')
    return (
      <>
        <DeviceSettings />
        <Section title="Membaca ruang sampel" accent="#0ea5e9">
          <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
            <li>
              <b>Titik sampel</b> = satu hasil yang mungkin muncul.
            </li>
            <li>
              <b>Ruang sampel S</b> = himpunan semua titik sampel; banyaknya ditulis <KatexMath tex="n(S)" />.
            </li>
            <li>Ganti tampilan Himpunan · Tabel · Diagram Pohon di kanan atas — isinya selalu sama.</li>
            <li>Pada percobaan bertahap, banyak titik sampel = hasil kali banyak hasil tiap tahap.</li>
          </ul>
        </Section>
        {outcome && (
          <Section title="Titik sampel terpilih" accent="#4f46e5">
            <p className="text-sm font-bold text-indigo-900">{outcome.label}</p>
          </Section>
        )}
      </>
    );
  return (
    <>
      <Section title="Rakit pernyataan kejadian A" accent="#16a34a">
        <EventBuilder name="A" color="#16a34a" spec={eventA} onChange={(s) => {
          setEventA(s);
          setRuang({ lastHit: null });
        }} />
      </Section>
      <Section title="Peluang kejadian A" accent="#16a34a">
        <EventSummary name="A" color="#16a34a" spec={eventA} />
      </Section>
      <Section title="Batas nilai peluang" accent="#64748b">
        <div className="space-y-1.5 text-xs text-slate-700">
          <KatexMath tex="0 \le P(A) \le 1" />
          <p>
            <b className="text-rose-600">Mustahil</b>: tidak ada titik sampel yang memenuhi, <KatexMath tex="n(A)=0 \Rightarrow P(A)=0" />.
          </p>
          <p>
            <b className="text-emerald-600">Pasti</b>: semua titik sampel memenuhi, <KatexMath tex="n(A)=n(S) \Rightarrow P(A)=1" />.
          </p>
        </div>
      </Section>
      <DeviceSettings showCount={false} />
    </>
  );
};

export const RuangDock: React.FC = () => {
  const sub = useRuang((s) => s.sub);
  const kind = useDevice((s) => s.cfg.kind);
  return (
    <>
      <DockButton primary onClick={throwOnce}>
        <Play className="h-4 w-4" />
        {THROW_LABEL[kind]}
      </DockButton>
      {sub === '1b' ? (
        <>
          <DockButton onClick={() => loadPreset('mustahil')}>
            <ShieldX className="h-4 w-4 text-rose-600" />
            Uji Kejadian Mustahil
          </DockButton>
          <DockButton onClick={() => loadPreset('pasti')}>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Uji Kejadian Pasti
          </DockButton>
        </>
      ) : (
        <DockButton onClick={() => setRuang({ outcome: null, flashId: null })}>
          <Eraser className="h-4 w-4" />
          Bersihkan sorotan
        </DockButton>
      )}
    </>
  );
};
