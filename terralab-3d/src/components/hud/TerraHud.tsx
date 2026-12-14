import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Crosshair, Eye, EyeOff, Maximize, Minimize, RotateCcw, Search, SlidersHorizontal, Table2 } from 'lucide-react';
import { MODULES, lensHint, resetModule, recenterCamera, setModule, setUi, useUi } from '../../store/uiStore';
import { useDataLog } from '../../store/dataLog';
import { IconButton } from './ui';
import { DataModal } from './DataModal';
import { PembentukanDock, PembentukanNav, PembentukanPanel } from './pembentukan/PembentukanPanel';
import { HorizonDock, HorizonNav, HorizonPanel } from './horizon/HorizonPanel';
import { UjiDock, UjiNav, UjiPanel } from './uji/UjiPanel';
import { KonservasiDock, KonservasiNav, KonservasiPanel } from './konservasi/KonservasiPanel';

/* ============================================================================
 * Floating HUD: top-left module pill + sub-lab/case row, top-right cluster
 * (Kaca Pembesar Mikro, Tabel Data Praktikum, recentre, reset, fullscreen,
 * hide), right inspector card (≤ 330 px, bottom sheet on portrait tablets),
 * bottom-centre dock.
 * ========================================================================== */

const SoilMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="white" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 9V4" />
    <path d="M12 6c-2-2.5-5-2.5-6-1.5 1 2 4 2.5 6 1.5z" fill="white" />
    <path d="M12 6c2-2.5 5-2.5 6-1.5-1 2-4 2.5-6 1.5z" fill="white" />
    <path d="M3 11h18" />
    <path d="M3 15.5h18" opacity={0.7} />
    <path d="M3 20h18" opacity={0.45} />
  </svg>
);

export const TerraHud: React.FC = () => {
  const showHud = useUi((s) => s.showHud);
  const activeModule = useUi((s) => s.activeModule);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const lens = useUi((s) => s.lens);
  const dataOpen = useUi((s) => s.dataOpen);
  const rowCount = useDataLog((s) => s.rows.length);
  const [fullscreen, setFullscreen] = useState(false);
  const hint = lensHint(activeModule);

  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  if (!showHud)
    return (
      <button type="button" title="Tampilkan HUD" onClick={() => setUi({ showHud: true })} className="frosted-hud fixed right-4 top-4 z-40 flex h-10 w-10 items-center justify-center rounded-2xl text-slate-700">
        <Eye className="h-5 w-5" />
      </button>
    );

  return (
    <>
      <div className="pointer-events-none fixed left-4 top-4 z-30 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 sm:left-6 sm:top-5">
        <nav className="frosted-hud pointer-events-auto flex max-w-[calc(100vw-24rem)] items-center gap-1 overflow-x-auto rounded-2xl p-1.5 max-lg:max-w-[calc(100vw-2rem)]">
          <div className="mr-1 flex shrink-0 items-center gap-2 pl-2 pr-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-600 via-orange-700 to-emerald-700">
              <SoilMark />
            </span>
            <span className="hidden text-sm font-bold text-slate-900 2xl:inline">TerraLab 3D</span>
          </div>
          {MODULES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setModule(m.id)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${activeModule === m.id ? 'bg-slate-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <span className="mr-1 opacity-60">{m.no}</span>
              {m.label}
            </button>
          ))}
        </nav>
        <div className="lab-scroll pointer-events-auto max-h-[96px] max-w-[calc(100vw-24rem)] overflow-auto empty:hidden max-md:max-w-[calc(100vw-1.5rem)]">
          {activeModule === 'pembentukan' && <PembentukanNav />}
          {activeModule === 'horizon' && <HorizonNav />}
          {activeModule === 'uji' && <UjiNav />}
          {activeModule === 'konservasi' && <KonservasiNav />}
        </div>
      </div>

      <div className="fixed right-4 top-4 z-30 flex items-center gap-1 sm:right-6 sm:top-5">
        <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <button
            type="button"
            title={hint ?? 'Kaca pembesar tidak tersedia di modul ini'}
            disabled={!hint}
            onClick={() => setUi({ lens: !lens })}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition disabled:opacity-35 ${lens ? 'bg-amber-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
          >
            <Search className="h-4 w-4" />
            <span className="hidden xl:inline">Kaca Pembesar</span>
          </button>
          <button type="button" title="Tabel Data Praktikum" onClick={() => setUi({ dataOpen: true })} className="relative inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
            <Table2 className="h-4 w-4" />
            <span className="hidden xl:inline">Tabel Data</span>
            {rowCount > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-amber-600 px-1.5 text-[10px] font-bold text-white">{rowCount}</span>}
          </button>
          <span className="mx-0.5 h-5 w-px bg-slate-200" />
          <IconButton title="Pusatkan kamera" onClick={recenterCamera}>
            <Crosshair className="h-4 w-4" />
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

      <aside className="inspector-adaptive frosted-hud fixed right-4 top-[76px] z-20 flex max-h-[calc(100vh-170px)] w-[330px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl sm:right-6">
        <button type="button" onClick={() => setUi({ inspectorOpen: !inspectorOpen })} className="flex items-center justify-between gap-2 rounded-3xl px-4 py-3 text-left">
          <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <SlidersHorizontal className="h-4 w-4 text-slate-500" />
            Inspektor
          </span>
          {inspectorOpen ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
        </button>
        {inspectorOpen && (
          <div className="lab-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
            {activeModule === 'pembentukan' && <PembentukanPanel />}
            {activeModule === 'horizon' && <HorizonPanel />}
            {activeModule === 'uji' && <UjiPanel />}
            {activeModule === 'konservasi' && <KonservasiPanel />}
          </div>
        )}
      </aside>

      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-5">
        <div className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5 empty:hidden">
          {activeModule === 'pembentukan' && <PembentukanDock />}
          {activeModule === 'horizon' && <HorizonDock />}
          {activeModule === 'uji' && <UjiDock />}
          {activeModule === 'konservasi' && <KonservasiDock />}
        </div>
      </div>

      {dataOpen && <DataModal />}
    </>
  );
};
