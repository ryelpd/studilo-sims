import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, EyeOff, Maximize, Minimize, Microscope, RotateCcw, SlidersHorizontal, Table2, Tags, ZoomIn, ZoomOut } from 'lucide-react';
import { MODULES, resetModule, setModule, setUi, useMicroHint, useUi, zoomBy } from '../../store/uiStore';
import { useDataLog } from '../../store/dataLog';
import { IconButton } from './ui';
import { DataModal } from './DataModal';
import { CiriDock, CiriNav, CiriPanel } from './ciri/CiriPanel';
import { AsamBasaDock, AsamBasaNav, AsamBasaPanel } from './asambasa/AsamBasaPanel';
import { NetralDock, NetralNav, NetralPanel } from './netral/NetralPanel';
import { LajuDock, LajuNav, LajuPanel } from './laju/LajuPanel';

/* ============================================================================
 * Floating HUD (PRD §4): top-left module pill + sub-mode slot, top-right
 * cluster (Lensa Molekul, Label Aksesibilitas Warna, Tabel Data & Ekspor,
 * zoom, Reset, Fullscreen, Hide HUD), right inspector (≤ 330 px, bottom sheet on portrait
 * tablets), bottom-centre dock.
 * ========================================================================== */

/** Erlenmeyer flask glyph for the brand mark. */
const BrandMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="white" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M9.5 3h5M10.5 3v6L5 18.5A2 2 0 0 0 6.8 21.5h10.4a2 2 0 0 0 1.8-3L13.5 9V3" />
    <path d="M7.5 15h9" />
    <circle cx="11" cy="18" r="0.9" fill="white" stroke="none" />
    <circle cx="14" cy="17" r="0.7" fill="white" stroke="none" />
  </svg>
);

export const ReaksiHud: React.FC = () => {
  const showHud = useUi((s) => s.showHud);
  const activeModule = useUi((s) => s.activeModule);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const dataOpen = useUi((s) => s.dataOpen);
  const rowCount = useDataLog((s) => s.rows.length);
  const microHint = useMicroHint(activeModule);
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
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 via-pink-600 to-violet-600">
              <BrandMark />
            </span>
            <span className="hidden text-sm font-bold text-slate-900 2xl:inline">ReaksiLab · Reaksi Kimia</span>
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
          {activeModule === 'ciri' && <CiriNav />}
          {activeModule === 'asambasa' && <AsamBasaNav />}
          {activeModule === 'netral' && <NetralNav />}
          {activeModule === 'laju' && <LajuNav />}
        </div>
      </div>

      {/* Top-right cluster */}
      <div className="fixed right-4 top-4 z-30 flex flex-col items-end gap-2 sm:right-6 sm:top-5">
        <div data-hud className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <button
            type="button"
            title={microHint ?? 'Lensa Molekul — lihat partikel, ikatan dan ion'}
            aria-pressed={micro}
            onClick={() => setUi({ micro: !micro })}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition ${micro ? 'bg-violet-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
          >
            <Microscope className="h-4 w-4" />
            <span className="hidden xl:inline">Lensa Molekul</span>
          </button>
          <button
            type="button"
            title="Label Aksesibilitas Warna — tampilkan nama warna & kategori di samping setiap perubahan warna"
            aria-pressed={colorLabels}
            onClick={() => setUi({ colorLabels: !colorLabels })}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition ${colorLabels ? 'bg-violet-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
          >
            <Tags className="h-4 w-4" />
            <span className="hidden 2xl:inline">Label Warna</span>
          </button>
          <button type="button" title="Tabel Laporan Praktikum & Ekspor CSV/PNG" onClick={() => setUi({ dataOpen: true })} className="relative inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
            <Table2 className="h-4 w-4" />
            <span className="hidden 2xl:inline">Tabel Data</span>
            {rowCount > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-violet-600 px-1.5 text-[10px] font-bold text-white">{rowCount}</span>}
          </button>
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
            {activeModule === 'ciri' && <CiriPanel />}
            {activeModule === 'asambasa' && <AsamBasaPanel />}
            {activeModule === 'netral' && <NetralPanel />}
            {activeModule === 'laju' && <LajuPanel />}
          </div>
        )}
      </aside>

      {/* Bottom-centre dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-5">
        <div data-hud className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5 empty:hidden">
          {activeModule === 'ciri' && <CiriDock />}
          {activeModule === 'asambasa' && <AsamBasaDock />}
          {activeModule === 'netral' && <NetralDock />}
          {activeModule === 'laju' && <LajuDock />}
        </div>
      </div>

      {dataOpen && <DataModal />}
    </>
  );
};
