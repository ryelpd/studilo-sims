import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Maximize,
  Minimize,
  RotateCcw,
  Atom,
  Microscope,
  SlidersHorizontal,
  Table2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { MODULES, resetModule, setModule, setUi, useUi, zoomBy } from '../../store/uiStore';
import { IconButton } from './ui';
import { LegendCard } from './LegendCard';
import { DataCard } from './DataCard';
import { PartikelDock, PartikelNav, PartikelPanel } from './partikel/PartikelPanel';
import { SenyawaDock, SenyawaNav, SenyawaPanel } from './senyawa/SenyawaPanel';
import { CampuranDock, CampuranNav, CampuranPanel } from './campuran/CampuranPanel';
import { PemisahanDock, PemisahanNav, PemisahanPanel } from './pemisahan/PemisahanPanel';

/* ============================================================================
 * Floating HUD: top-left module pill + sample/sub-lab switcher, top-right
 * cluster (Lensa Partikel, legend, data table, zoom, reset, fullscreen,
 * hide), right inspector card
 * (max 330 px; bottom sheet on portrait tablets), bottom-centre dock.
 * ========================================================================== */

/** Flask glyph for the brand mark. */
const FlaskMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="white" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 3h6" />
    <path d="M10 3v6L4.5 18.5A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.5-2.5L14 9V3" />
    <path d="M7 15h10" fill="white" fillOpacity={0.25} />
    <circle cx="10" cy="17.5" r="0.9" fill="white" />
    <circle cx="14" cy="16.8" r="0.7" fill="white" />
  </svg>
);

export const MateriHud: React.FC = () => {
  const showHud = useUi((s) => s.showHud);
  const activeModule = useUi((s) => s.activeModule);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const legendOpen = useUi((s) => s.legendOpen);
  const dataOpen = useUi((s) => s.dataOpen);
  const microView = useUi((s) => s.microView);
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

  return (
    <>
      {/* Top-left pill: modules + sub-lab picker */}
      <div className="pointer-events-none fixed left-4 top-4 z-30 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 sm:left-6 sm:top-5">
        <nav data-hud className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
          <div className="mr-1 flex shrink-0 items-center gap-2 pl-2 pr-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 via-cyan-500 to-violet-500">
              <FlaskMark />
            </span>
            <span className="hidden text-sm font-bold text-slate-900 xl:inline">Simulasi Klasifikasi Unsur, Senyawa & Campuran</span>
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
        <div data-hud className="lab-scroll pointer-events-auto max-h-[76px] max-w-[calc(100vw-24rem)] overflow-auto empty:hidden max-md:max-w-[calc(100vw-1.5rem)]">
          {activeModule === 'partikel' && <PartikelNav />}
          {activeModule === 'senyawa' && <SenyawaNav />}
          {activeModule === 'campuran' && <CampuranNav />}
          {activeModule === 'pemisahan' && <PemisahanNav />}
        </div>
      </div>

      {/* Top-right cluster */}
      <div className="fixed right-4 top-4 z-30 flex flex-col items-end gap-2 sm:right-6 sm:top-5">
        <div data-hud className="frosted-hud flex items-center gap-0.5 rounded-2xl p-1">
          <button
            type="button"
            title="Lensa Partikel (micro-view) — lihat susunan atom/molekul"
            onClick={() => setUi({ microView: !microView })}
            className={`flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition ${
              microView ? 'bg-teal-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Microscope className="h-4 w-4" />
            <span className="hidden sm:inline">Lensa Partikel</span>
          </button>
          <IconButton title="Legenda Atom & Klasifikasi" active={legendOpen} onClick={() => setUi({ legendOpen: !legendOpen, dataOpen: false })}>
            <Atom className="h-4 w-4" />
          </IconButton>
          <IconButton title="Tabel Data Pengamatan" active={dataOpen} onClick={() => setUi({ dataOpen: !dataOpen, legendOpen: false })}>
            <Table2 className="h-4 w-4" />
          </IconButton>
          <span className="mx-0.5 h-5 w-px bg-slate-200" />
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

      {/* Right inspector (legend / data cards take its place while open) */}
      <aside
        data-hud
        className="inspector-adaptive frosted-hud fixed right-4 top-[76px] z-20 flex max-h-[calc(100vh-170px)] w-[330px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl sm:right-6"
      >
        {legendOpen ? (
          <LegendCard />
        ) : dataOpen ? (
          <DataCard />
        ) : (
          <>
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
                {activeModule === 'partikel' && <PartikelPanel />}
                {activeModule === 'senyawa' && <SenyawaPanel />}
                {activeModule === 'campuran' && <CampuranPanel />}
                {activeModule === 'pemisahan' && <PemisahanPanel />}
              </div>
            )}
          </>
        )}
      </aside>

      {/* Bottom-centre dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-5">
        <div data-hud className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5 empty:hidden">
          {activeModule === 'partikel' && <PartikelDock />}
          {activeModule === 'senyawa' && <SenyawaDock />}
          {activeModule === 'campuran' && <CampuranDock />}
          {activeModule === 'pemisahan' && <PemisahanDock />}
        </div>
      </div>
    </>
  );
};
