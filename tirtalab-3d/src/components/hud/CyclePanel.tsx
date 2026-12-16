import React from 'react';
import { ChevronLeft, ChevronRight, Droplets, Pause, Play, Sun, Wind } from 'lucide-react';
import { CYCLE_STAGES, computeCycleRates } from '../../science/hydrology';
import { cycleStore, jumpToStage, stepCycleStage, useCycle } from '../../store/cycleStore';
import { DockButton, FactorSlider, Section } from './ui';

export const CyclePanel: React.FC = () => {
  const sunPct = useCycle((s) => s.sunPct);
  const windPct = useCycle((s) => s.windPct);
  const activeStage = useCycle((s) => s.activeStage);
  const rates = computeCycleRates(sunPct, windPct);
  const current = CYCLE_STAGES.find((s) => s.id === activeStage)!;

  return (
    <>
      <Section title="Urutan 5 Tahap Siklus Air" accent="#2e5797">
        <div className="space-y-1.5">
          {CYCLE_STAGES.map((st) => {
            const active = st.id === activeStage;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => jumpToStage(st.id)}
                className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                  active
                    ? 'border-sky-400 bg-sky-50 font-bold text-sky-900 shadow-xs'
                    : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                    style={{ background: st.color }}
                  >
                    {st.order}
                  </span>
                  <span>
                    <span className="block leading-tight">{st.everydayTitle}</span>
                    <span className="block text-[10px] font-medium italic text-slate-500">{st.ipaTitle}</span>
                  </span>
                </span>
                {active && <span className="text-[10px] font-bold text-sky-700">Aktif</span>}
              </button>
            );
          })}
        </div>
        <div className="mt-2.5 rounded-xl bg-sky-50/90 p-2.5 text-xs leading-relaxed text-slate-700">
          <span className="font-bold text-sky-900">Tahap {current.order}: </span>
          {current.shortStory}
        </div>
      </Section>

      <Section title="Pengatur Alam" accent="#d97706">
        <div className="space-y-3">
          <FactorSlider
            label="Panas Matahari"
            leftTag="Sejuk"
            rightTag="Terik"
            value={sunPct}
            min={15}
            max={100}
            unit="%"
            color="#d97706"
            onChange={(v) => cycleStore.set({ sunPct: v })}
          />
          <FactorSlider
            label="Kecepatan Angin"
            leftTag="Tenang"
            rightTag="Kencang"
            value={windPct}
            min={10}
            max={100}
            unit="%"
            color="#2563eb"
            onChange={(v) => cycleStore.set({ windPct: v })}
          />
          <div className="grid grid-cols-2 gap-2 pt-1 text-center text-[11px]">
            <div className="rounded-xl bg-amber-50 p-2">
              <div className="flex items-center justify-center gap-1 text-amber-700">
                <Sun className="h-3.5 w-3.5" /> Penguapan
              </div>
              <div className="font-mono-tech text-sm font-bold text-amber-900">{Math.round(rates.evapRate * 100)}%</div>
            </div>
            <div className="rounded-xl bg-sky-50 p-2">
              <div className="flex items-center justify-center gap-1 text-sky-700">
                <Wind className="h-3.5 w-3.5" /> Air Tanah
              </div>
              <div className="font-mono-tech text-sm font-bold text-sky-900">{rates.aquiferTargetPct}%</div>
            </div>
          </div>
        </div>
      </Section>
    </>
  );
};

export const CycleDock: React.FC = () => {
  const playing = useCycle((s) => s.playing);
  const trackDroplet = useCycle((s) => s.trackDroplet);

  return (
    <>
      <DockButton primary onClick={() => cycleStore.set({ playing: !playing })}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        <span>{playing ? 'Jeda Siklus' : 'Putar Otomatis'}</span>
      </DockButton>
      <DockButton onClick={() => stepCycleStage(-1)} title="Tahap sebelumnya">
        <ChevronLeft className="h-4 w-4" />
        <span>Mundur</span>
      </DockButton>
      <DockButton onClick={() => stepCycleStage(1)} title="Tahap berikutnya">
        <span>Lanjut</span>
        <ChevronRight className="h-4 w-4" />
      </DockButton>
      <DockButton
        active={trackDroplet}
        onClick={() => cycleStore.set({ trackDroplet: !trackDroplet })}
        title="Kamera mengikuti 1 tetes air berkeliling"
      >
        <Droplets className="h-4 w-4" />
        <span>{trackDroplet ? 'Berhenti Ikuti Tetes' : 'Ikuti 1 Tetes Air'}</span>
      </DockButton>
    </>
  );
};
