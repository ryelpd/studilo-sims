import React, { useMemo } from 'react';
import { ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { WATER_PORTION_STEPS, computeDroughtTimeline } from '../../science/hydrology';
import { scarcityStore, useScarcity } from '../../store/scarcityStore';
import { Chip, DockButton, FactorSlider, Section, StatusBadge } from './ui';

export const ScarcityNav: React.FC = () => {
  const subLab = useScarcity((s) => s.subLab);
  return (
    <div className="frosted-hud inline-flex items-center gap-1 rounded-2xl p-1">
      <Chip active={subLab === '3a'} onClick={() => scarcityStore.set({ subLab: '3a', playing: false })}>
        3A. Porsi Air di Bumi
      </Chip>
      <Chip active={subLab === '3b'} onClick={() => scarcityStore.set({ subLab: '3b' })}>
        3B. Simulasi Kemarau 12 Bulan
      </Chip>
    </div>
  );
};

export const ScarcityPanel: React.FC = () => {
  const subLab = useScarcity((s) => s.subLab);
  const portionStep = useScarcity((s) => s.portionStep);
  const mode = useScarcity((s) => s.mode);
  const monthFloat = useScarcity((s) => s.monthFloat);

  const timeline = useMemo(() => computeDroughtTimeline(mode), [mode]);
  const monthIdx = Math.min(11, Math.max(0, Math.floor(monthFloat)));
  const cur = timeline[monthIdx];

  if (subLab === '3a') {
    const info = WATER_PORTION_STEPS[portionStep];
    return (
      <Section title="Bedah Tabung 1.000 mL Air Bumi" accent="#1d4ed8">
        <div className="space-y-2">
          {WATER_PORTION_STEPS.map((st) => (
            <button
              key={st.step}
              type="button"
              onClick={() => scarcityStore.set({ portionStep: st.step })}
              className={`w-full rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                portionStep === st.step
                  ? 'border-sky-400 bg-sky-50 font-bold text-sky-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {st.step + 1}. {st.title}
            </button>
          ))}
          <div className="rounded-xl bg-sky-50 p-2.5 text-xs leading-relaxed text-slate-700">{info.caption}</div>
          <div className="grid grid-cols-3 gap-1.5 pt-1 text-center text-[11px]">
            <div className="rounded-xl bg-blue-950/5 p-2">
              <div className="text-slate-500">Air Asin</div>
              <div className="font-mono-tech font-bold text-blue-950">97%</div>
            </div>
            <div className="rounded-xl bg-sky-50 p-2">
              <div className="text-slate-500">Es &amp; Dalam</div>
              <div className="font-mono-tech font-bold text-sky-800">~2,2%</div>
            </div>
            <div className="rounded-xl bg-teal-50 p-2">
              <div className="text-teal-700">Siap Pakai</div>
              <div className="font-mono-tech font-bold text-teal-900">&lt; 1%</div>
            </div>
          </div>
        </div>
      </Section>
    );
  }

  return (
    <>
      <Section title="Pola Pemakaian Air Warga" accent="#2e5797">
        <div className="grid grid-cols-2 gap-1.5">
          <Chip active={mode === 'boros'} color="#dc2626" onClick={() => scarcityStore.set({ mode: 'boros' })}>
            Pola Boros Air
          </Chip>
          <Chip active={mode === 'hemat'} color="#15803d" onClick={() => scarcityStore.set({ mode: 'hemat' })}>
            Pola Hemat Air
          </Chip>
        </div>
        <div className="mt-3">
          <FactorSlider
            label={`Bulan ke-${monthIdx + 1}: ${cur.monthName}`}
            leftTag="Jan (Hujan)"
            rightTag="Des"
            value={monthIdx + 1}
            min={1}
            max={12}
            onChange={(v) => scarcityStore.set({ monthFloat: v - 1, playing: false })}
          />
        </div>
      </Section>

      <Section title="Kondisi Cadangan Desa" accent="#0284c7">
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <StatusBadge tone={cur.season === 'Kemarau Panjang' ? 'warn' : 'info'}>{cur.season}</StatusBadge>
            <span className="font-mono-tech text-[11px] font-bold text-slate-500">Hujan: {cur.rainfallMm} mm</span>
          </div>

          {[
            { label: 'Air Sumur Warga', val: cur.wellWaterPct, bar: cur.wellWaterPct < 25 ? 'bg-red-500' : 'bg-sky-600' },
            { label: 'Tinggi Sungai', val: cur.riverLevelPct, bar: 'bg-blue-500' },
            { label: 'Isi Tandon Air', val: cur.tankLevelPct, bar: 'bg-teal-600' },
          ].map((row) => (
            <div key={row.label}>
              <div className="mb-1 flex justify-between text-[11px] font-bold text-slate-700">
                <span>{row.label}</span>
                <span className="font-mono-tech">{row.val}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div className={`h-full transition-all ${row.bar}`} style={{ width: `${row.val}%` }} />
              </div>
            </div>
          ))}

          <p className="rounded-xl bg-slate-50 p-2 text-[11px] leading-relaxed text-slate-700">{cur.narrative}</p>
        </div>
      </Section>
    </>
  );
};

export const ScarcityDock: React.FC = () => {
  const subLab = useScarcity((s) => s.subLab);
  const portionStep = useScarcity((s) => s.portionStep);
  const playing = useScarcity((s) => s.playing);

  if (subLab === '3a') {
    return (
      <>
        <DockButton
          primary
          onClick={() => scarcityStore.set({ portionStep: (portionStep + 1) % WATER_PORTION_STEPS.length })}
        >
          <span>{portionStep < 3 ? 'Bedah Langkah Berikutnya' : 'Ulangi dari 1.000 mL'}</span>
          <ChevronRight className="h-4 w-4" />
        </DockButton>
        <DockButton onClick={() => scarcityStore.set({ subLab: '3b', monthFloat: 0, playing: true })}>
          Uji Kemarau 12 Bulan
        </DockButton>
      </>
    );
  }

  return (
    <>
      <DockButton
        primary
        onClick={() => {
          const s = scarcityStore.get();
          if (s.monthFloat >= 11) scarcityStore.set({ monthFloat: 0, playing: true });
          else scarcityStore.set({ playing: !s.playing });
        }}
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        <span>{playing ? 'Jeda Kemarau' : 'Putar 12 Bulan'}</span>
      </DockButton>
      <DockButton onClick={() => scarcityStore.set({ monthFloat: 0, playing: false })}>
        <RotateCcw className="h-4 w-4" />
        <span>Mulai Januari</span>
      </DockButton>
    </>
  );
};
