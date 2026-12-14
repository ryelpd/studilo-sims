import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Grid3x3,
  Maximize,
  Minimize,
  PencilRuler,
  RotateCcw,
  Ruler,
  SlidersHorizontal,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { MAX_SPAN, MIN_SPAN, MODULES, getGeo, resetCanvas, setGeo, useGeo } from '../../store/geoStore';
import { toggleTool } from '../canvas/DrawingTools';
import { IconButton } from './ui';
import { KonstruksiDock, KonstruksiNav, KonstruksiPanel } from './konstruksi/KonstruksiPanel';
import { SyaratDock, SyaratNav, SyaratPanel } from './syarat/SyaratPanel';
import { SegiEmpatDock, SegiEmpatNav, SegiEmpatPanel } from './segiempat/SegiEmpatPanel';
import { IstimewaDock, IstimewaNav, IstimewaPanel } from './istimewa/IstimewaPanel';

function zoomBoard(factor: number) {
  const s = getGeo();
  const base = s.viewTarget ?? s.view;
  setGeo({ viewTarget: { ...base, spanX: Math.min(MAX_SPAN, Math.max(MIN_SPAN, base.spanX * factor)) } });
}

/** Protractor glyph (lucide has none). */
const ProtractorIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 18a9 9 0 0 1 18 0Z" />
    <path d="M12 18l5-6" />
    <path d="M7 14.5l.8.6M12 9v1M17 14.5l-.8.6" />
  </svg>
);

export const KongruHud: React.FC = () => {
  const showHud = useGeo((s) => s.showHud);
  const activeModule = useGeo((s) => s.activeModule);
  const showGrid = useGeo((s) => s.showGrid);
  const showLabels = useGeo((s) => s.showLabels);
  const inspectorOpen = useGeo((s) => s.inspectorOpen);
  const tools = useGeo((s) => s.tools);
  const [fullscreen, setFullscreen] = useState(false);
  const [toolMenu, setToolMenu] = useState(false);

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
        onClick={() => setGeo({ showHud: true })}
        className="frosted-hud fixed right-4 top-4 z-40 flex h-10 w-10 items-center justify-center rounded-2xl text-slate-700"
      >
        <Eye className="h-5 w-5" />
      </button>
    );
  }

  const anyTool = tools.ruler || tools.protractor || tools.compass;

  return (
    <>
      {/* Top-left pill: modules + sub-preset picker */}
      <div className="pointer-events-none fixed left-4 top-4 z-30 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 sm:left-6 sm:top-5">
        <nav className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
          <div className="mr-1 flex shrink-0 items-center gap-2 pl-2 pr-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 via-teal-600 to-violet-600 text-[13px] font-black text-white">≅</span>
            <span className="hidden text-sm font-bold text-slate-900 xl:inline">Eksplorasi Kekongruenan Segitiga & Segi Empat</span>
          </div>
          {MODULES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setGeo({ activeModule: m.id })}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                activeModule === m.id ? 'bg-slate-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </nav>
        <div className="pointer-events-auto empty:hidden">
          {activeModule === 'konstruksi' && <KonstruksiNav />}
          {activeModule === 'syarat' && <SyaratNav />}
          {activeModule === 'segiempat' && <SegiEmpatNav />}
          {activeModule === 'istimewa' && <IstimewaNav />}
        </div>
      </div>

      {/* Top-right cluster */}
      <div className="fixed right-4 top-4 z-30 flex flex-col items-end gap-2 sm:right-6 sm:top-5">
        <div className="frosted-hud flex items-center gap-0.5 rounded-2xl p-1">
          <IconButton title="Alat Lukis & Ukur (penggaris, busur derajat, jangka)" active={anyTool || toolMenu} onClick={() => setToolMenu(!toolMenu)}>
            <PencilRuler className="h-4 w-4" />
          </IconButton>
          <span className="mx-0.5 h-5 w-px bg-slate-200" />
          <IconButton title="Perkecil" onClick={() => zoomBoard(1.25)}>
            <ZoomOut className="h-4 w-4" />
          </IconButton>
          <IconButton title="Perbesar" onClick={() => zoomBoard(0.8)}>
            <ZoomIn className="h-4 w-4" />
          </IconButton>
          <IconButton title="Grid" active={showGrid} onClick={() => setGeo({ showGrid: !showGrid })}>
            <Grid3x3 className="h-4 w-4" />
          </IconButton>
          <IconButton title="Label ukuran" active={showLabels} onClick={() => setGeo({ showLabels: !showLabels })}>
            <Tag className="h-4 w-4" />
          </IconButton>
          <IconButton title="Reset kanvas" onClick={resetCanvas}>
            <RotateCcw className="h-4 w-4" />
          </IconButton>
          <IconButton title={fullscreen ? 'Keluar layar penuh' : 'Layar penuh'} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </IconButton>
          <IconButton title="Sembunyikan HUD (mode presentasi)" onClick={() => setGeo({ showHud: false })}>
            <EyeOff className="h-4 w-4" />
          </IconButton>
        </div>
        {toolMenu && (
          <div data-hud className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
            {(
              [
                ['ruler', 'Penggaris', <Ruler key="r" className="h-4 w-4" />],
                ['protractor', 'Busur Derajat', <ProtractorIcon key="p" className="h-4 w-4" />],
                ['compass', 'Jangka', <Compass key="c" className="h-4 w-4" />],
              ] as const
            ).map(([k, label, icon]) => (
              <button
                key={k}
                type="button"
                onClick={() => toggleTool(k)}
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                  tools[k] ? 'bg-violet-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right inspector */}
      <aside
        data-hud
        className={`inspector-adaptive frosted-hud fixed right-4 z-20 flex max-h-[calc(100vh-170px)] w-[330px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl sm:right-6 ${
          toolMenu ? 'top-[124px]' : 'top-[76px]'
        }`}
      >
        <button
          type="button"
          onClick={() => setGeo({ inspectorOpen: !inspectorOpen })}
          className="flex items-center justify-between gap-2 rounded-3xl px-4 py-3 text-left"
        >
          <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <SlidersHorizontal className="h-4 w-4 text-slate-500" />
            Inspektor
          </span>
          {inspectorOpen ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
        </button>
        {inspectorOpen && (
          <div className="lab-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            {activeModule === 'konstruksi' && <KonstruksiPanel />}
            {activeModule === 'syarat' && <SyaratPanel />}
            {activeModule === 'segiempat' && <SegiEmpatPanel />}
            {activeModule === 'istimewa' && <IstimewaPanel />}
          </div>
        )}
      </aside>

      {/* Bottom-centre dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-5">
        <div data-hud className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5 empty:hidden">
          {activeModule === 'konstruksi' && <KonstruksiDock />}
          {activeModule === 'syarat' && <SyaratDock />}
          {activeModule === 'segiempat' && <SegiEmpatDock />}
          {activeModule === 'istimewa' && <IstimewaDock />}
        </div>
      </div>
    </>
  );
};
