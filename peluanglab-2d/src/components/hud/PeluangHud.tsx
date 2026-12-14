import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, EyeOff, Maximize, Minimize, RotateCcw, SlidersHorizontal, ZoomIn, ZoomOut } from 'lucide-react';
import { MODULES, resetModule, setModule, setUi, useUi, zoomBy, type SampleView } from '../../store/uiStore';
import type { ProbFormat } from '../../math/fraction';
import { IconButton } from './ui';
import { RuangDock, RuangNav, RuangPanel } from './ruang/RuangPanel';
import { TeoretisDock, TeoretisNav, TeoretisPanel } from './teoretis/TeoretisPanel';
import { RelatifDock, RelatifNav, RelatifPanel } from './relatif/RelatifPanel';
import { StatistikaDock, StatistikaNav, StatistikaPanel } from './statistika/StatistikaPanel';

/* ============================================================================
 * Floating HUD: top-left module pill + device / case picker, top-right cluster
 * (sample-space view, value format, zoom, reset, fullscreen, hide), right
 * inspector card (max 330 px; bottom sheet on portrait tablets), bottom dock.
 * ========================================================================== */

/** Die glyph for the brand mark. */
const DieMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="white" strokeWidth={2.2} strokeLinejoin="round">
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <circle cx="8.5" cy="8.5" r="1.4" fill="white" stroke="none" />
    <circle cx="12" cy="12" r="1.4" fill="white" stroke="none" />
    <circle cx="15.5" cy="15.5" r="1.4" fill="white" stroke="none" />
  </svg>
);

function Segmented<T extends string>({ value, options, onChange, title }: { value: T; options: Array<{ id: T; label: string }>; onChange: (v: T) => void; title: string }) {
  return (
    <div title={title} className="flex items-center gap-0.5 rounded-xl bg-slate-100/80 p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${value === o.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const VIEW_OPTS: Array<{ id: SampleView; label: string }> = [
  { id: 'himpunan', label: 'Himpunan' },
  { id: 'tabel', label: 'Tabel' },
  { id: 'pohon', label: 'Diagram Pohon' },
];
const FMT_OPTS: Array<{ id: ProbFormat; label: string }> = [
  { id: 'pecahan', label: 'Pecahan' },
  { id: 'desimal', label: 'Desimal' },
  { id: 'persen', label: 'Persen' },
];

export const PeluangHud: React.FC = () => {
  const showHud = useUi((s) => s.showHud);
  const activeModule = useUi((s) => s.activeModule);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const sampleView = useUi((s) => s.sampleView);
  const probFormat = useUi((s) => s.probFormat);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  if (!showHud) {
    return (
      <button
        type="button"
        title="Tampilkan HUD"
        onClick={() => setUi({ showHud: true })}
        className="frosted-hud fixed right-4 top-4 z-40 flex h-10 w-10 items-center justify-center rounded-2xl text-slate-700"
      >
        <Eye className="h-5 w-5" />
      </button>
    );
  }

  const usesSampleSpace = activeModule === 'ruang' || activeModule === 'teoretis';

  return (
    <>
      {/* Top-left pill: modules + device / case picker */}
      <div className="pointer-events-none fixed left-4 top-4 z-30 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 sm:left-6 sm:top-5">
        <nav data-hud className="frosted-hud pointer-events-auto flex max-w-[calc(100vw-26rem)] items-center gap-1 overflow-x-auto rounded-2xl p-1.5 max-lg:max-w-[calc(100vw-2rem)]">
          <div className="mr-1 flex shrink-0 items-center gap-2 pl-2 pr-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-pink-500">
              <DieMark />
            </span>
            <span className="hidden text-sm font-bold text-slate-900 2xl:inline">Simulasi Percobaan Acak & Peluang Empiris</span>
          </div>
          {MODULES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setModule(m.id)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                activeModule === m.id ? 'bg-slate-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span className="mr-1 opacity-60">{m.no}</span>
              {m.label}
            </button>
          ))}
        </nav>
        <div data-hud className="lab-scroll pointer-events-auto max-h-[84px] max-w-[calc(100vw-24rem)] overflow-auto empty:hidden max-md:max-w-[calc(100vw-1.5rem)]">
          {activeModule === 'ruang' && <RuangNav />}
          {activeModule === 'teoretis' && <TeoretisNav />}
          {activeModule === 'relatif' && <RelatifNav />}
          {activeModule === 'statistika' && <StatistikaNav />}
        </div>
      </div>

      {/* Top-right cluster */}
      <div className="fixed right-4 top-4 z-30 flex flex-col items-end gap-2 sm:right-6 sm:top-5">
        <div data-hud className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <Segmented title="Format nilai peluang" value={probFormat} options={FMT_OPTS} onChange={(v) => setUi({ probFormat: v })} />
          <span className="mx-0.5 h-5 w-px bg-slate-200" />
          <IconButton title="Perkecil" onClick={() => zoomBy(1 / 1.25)}>
            <ZoomOut className="h-4 w-4" />
          </IconButton>
          <IconButton title="Perbesar" onClick={() => zoomBy(1.25)}>
            <ZoomIn className="h-4 w-4" />
          </IconButton>
          <IconButton title="Reset data modul" onClick={resetModule}>
            <RotateCcw className="h-4 w-4" />
          </IconButton>
          <IconButton title={fullscreen ? 'Keluar layar penuh' : 'Layar penuh'} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </IconButton>
          <IconButton title="Sembunyikan HUD (mode presentasi)" onClick={() => setUi({ showHud: false })}>
            <EyeOff className="h-4 w-4" />
          </IconButton>
        </div>
        {usesSampleSpace && (
          <div data-hud className="frosted-hud flex items-center gap-1.5 rounded-2xl p-1 pl-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Ruang sampel</span>
            <Segmented title="Mode tampilan ruang sampel" value={sampleView} options={VIEW_OPTS} onChange={(v) => setUi({ sampleView: v })} />
          </div>
        )}
      </div>

      {/* Right inspector */}
      <aside
        data-hud
        className={`inspector-adaptive frosted-hud fixed right-4 z-20 flex w-[330px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl sm:right-6 ${usesSampleSpace ? 'top-[124px] max-h-[calc(100vh-218px)]' : 'top-[76px] max-h-[calc(100vh-170px)]'}`}

      >
        <button
          type="button"
          onClick={() => setUi({ inspectorOpen: !inspectorOpen })}
          className="flex items-center justify-between gap-2 rounded-3xl px-4 py-3 text-left"
        >
          <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <SlidersHorizontal className="h-4 w-4 text-slate-500" />
            Inspektor
          </span>
          {inspectorOpen ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
        </button>
        {inspectorOpen && (
          <div className="lab-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
            {activeModule === 'ruang' && <RuangPanel />}
            {activeModule === 'teoretis' && <TeoretisPanel />}
            {activeModule === 'relatif' && <RelatifPanel />}
            {activeModule === 'statistika' && <StatistikaPanel />}
          </div>
        )}
      </aside>

      {/* Bottom-centre dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-5">
        <div data-hud className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5 empty:hidden">
          {activeModule === 'ruang' && <RuangDock />}
          {activeModule === 'teoretis' && <TeoretisDock />}
          {activeModule === 'relatif' && <RelatifDock />}
          {activeModule === 'statistika' && <StatistikaDock />}
        </div>
      </div>
    </>
  );
};
