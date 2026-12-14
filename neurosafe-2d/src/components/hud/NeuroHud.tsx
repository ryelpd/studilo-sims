import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, EyeOff, Maximize, Minimize, RotateCcw, SlidersHorizontal, Table2, ZoomIn, ZoomOut } from 'lucide-react';
import { MODULES, resetModule, setEffect, setModule, setUi, useUi, zoomBy } from '../../store/uiStore';
import { EFFECT, type NervousEffect } from '../../science/substances';
import { IconButton } from './ui';
import { ClassificationModal } from './ClassificationModal';
import { MekanismeDock, MekanismeNav, MekanismePanel } from './mekanisme/MekanismePanel';
import { MacamDock, MacamNav, MacamPanel } from './macam/MacamPanel';
import { DampakDock, DampakNav, DampakPanel } from './dampak/DampakPanel';
import { PencegahanDock, PencegahanNav, PencegahanPanel } from './pencegahan/PencegahanPanel';

/* ============================================================================
 * Floating HUD (PRD §4): top-left module pill + sub-mode slot, top-right
 * cluster (Filter Efek Saraf, Ringkasan Tabel Klasifikasi, zoom, Reset,
 * Fullscreen, Hide HUD), right inspector (≤ 330 px, bottom sheet on portrait
 * tablets), bottom-centre dock.
 * ========================================================================== */

/** Neuron + shield glyph for the brand mark. */
const BrandMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="white" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" />
    <circle cx="12" cy="11" r="2.2" fill="white" stroke="none" />
    <path d="M12 11l-3.2-2.6M12 11l3.2-2.6M12 11v4" />
  </svg>
);

const EFFECTS: NervousEffect[] = ['stimulan', 'depresan', 'halusinogen'];

export const NeuroHud: React.FC = () => {
  const showHud = useUi((s) => s.showHud);
  const activeModule = useUi((s) => s.activeModule);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const effect = useUi((s) => s.effect);
  const [fullscreen, setFullscreen] = useState(false);

  // narrow screens: start with the inspector collapsed so the stage stays readable
  useEffect(() => {
    if (window.innerWidth < 1100) setUi({ inspectorOpen: false });
  }, []);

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

  return (
    <>
      {/* Top-left pill: modules + sub-mode picker */}
      <div className="pointer-events-none fixed left-4 top-4 z-30 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 sm:left-6 sm:top-5">
        <nav data-hud className="frosted-hud pointer-events-auto flex max-w-[calc(100vw-30rem)] items-center xl:max-w-[calc(100vw-30rem)] max-xl:max-w-[calc(100vw-22rem)] gap-1 overflow-x-auto rounded-2xl p-1.5 max-lg:max-w-[calc(100vw-2rem)]">
          <div className="mr-1 flex shrink-0 items-center gap-2 pl-2 pr-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 via-cyan-600 to-indigo-600">
              <BrandMark />
            </span>
            <span className="hidden text-sm font-bold text-slate-900 2xl:inline">NeuroSafe · Zat Adiktif & Psikotropika</span>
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
          {activeModule === 'mekanisme' && <MekanismeNav />}
          {activeModule === 'macam' && <MacamNav />}
          {activeModule === 'dampak' && <DampakNav />}
          {activeModule === 'pencegahan' && <PencegahanNav />}
        </div>
      </div>

      {/* Top-right cluster */}
      <div className="fixed right-4 top-4 z-30 flex flex-col items-end gap-2 sm:right-6 sm:top-5">
        <div data-hud className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <div title="Filter Efek Saraf — sorot zat menurut pengaruhnya pada sistem saraf pusat" className="flex items-center gap-0.5 rounded-xl bg-slate-100/80 p-0.5">
            {EFFECTS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEffect(e)}
                title={`${EFFECT[e].label} (${EFFECT[e].alias})`}
                className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${effect === e ? 'bg-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                style={effect === e ? { color: EFFECT[e].color } : undefined}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: EFFECT[e].color }} />
                <span className="hidden xl:inline">{EFFECT[e].label}</span>
              </button>
            ))}
          </div>
          <span className="mx-0.5 h-5 w-px bg-slate-200" />
          <IconButton title="Ringkasan Tabel Klasifikasi" onClick={() => setUi({ tableOpen: true })}>
            <Table2 className="h-4 w-4" />
          </IconButton>
          <IconButton title="Perkecil" onClick={() => zoomBy(1 / 1.25)}>
            <ZoomOut className="h-4 w-4" />
          </IconButton>
          <IconButton title="Perbesar" onClick={() => zoomBy(1.25)}>
            <ZoomIn className="h-4 w-4" />
          </IconButton>
          <IconButton title="Reset modul" onClick={resetModule}>
            <RotateCcw className="h-4 w-4" />
          </IconButton>
          <IconButton title={fullscreen ? 'Keluar layar penuh' : 'Layar penuh'} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </IconButton>
          <IconButton title="Sembunyikan HUD (mode presentasi)" onClick={() => setUi({ showHud: false })}>
            <EyeOff className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      {/* Right inspector */}
      <aside data-hud className="inspector-adaptive frosted-hud fixed right-4 top-[76px] z-20 flex max-h-[calc(100vh-170px)] w-[330px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl sm:right-6">
        <button type="button" onClick={() => setUi({ inspectorOpen: !inspectorOpen })} className="flex items-center justify-between gap-2 rounded-3xl px-4 py-3 text-left">
          <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <SlidersHorizontal className="h-4 w-4 text-slate-500" />
            Inspektor
          </span>
          {inspectorOpen ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
        </button>
        {inspectorOpen && (
          <div className="lab-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
            {activeModule === 'mekanisme' && <MekanismePanel />}
            {activeModule === 'macam' && <MacamPanel />}
            {activeModule === 'dampak' && <DampakPanel />}
            {activeModule === 'pencegahan' && <PencegahanPanel />}
          </div>
        )}
      </aside>

      {/* Bottom-centre dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-5">
        <div data-hud className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5 empty:hidden">
          {activeModule === 'mekanisme' && <MekanismeDock />}
          {activeModule === 'macam' && <MacamDock />}
          {activeModule === 'dampak' && <DampakDock />}
          {activeModule === 'pencegahan' && <PencegahanDock />}
        </div>
      </div>

      <ClassificationModal />
    </>
  );
};
