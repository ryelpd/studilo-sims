import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Grid3x3,
  Magnet,
  Maximize,
  Minimize,
  RotateCcw,
  Route,
  SlidersHorizontal,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { TransformKind, TRANSFORM_LABEL } from '../../math/transform';
import { MAX_SPAN, MIN_SPAN, ModuleId, getGeo, resetAll, setGeo, useGeo } from '../../store/geoStore';
import { IconButton } from './ui';
import { TransformDock, TransformPanel } from './transformasi/TransformPanel';
import { SifatDock, SifatPanel } from './sifat/SifatPanel';
import { KomposisiDock, KomposisiPanel, resetKomposisi } from './komposisi/KomposisiPanel';

const MODULES: Array<{ id: ModuleId; label: string }> = [
  { id: 'transformasi', label: '4 Transformasi' },
  { id: 'sifat', label: 'Sifat Bayangan' },
  { id: 'komposisi', label: 'Komposisi & Kasus Nyata' },
];

const TABS: TransformKind[] = ['translasi', 'refleksi', 'rotasi', 'dilatasi'];

function zoomBoard(factor: number) {
  const s = getGeo();
  const base = s.viewTarget ?? s.view;
  setGeo({ viewTarget: { ...base, spanX: Math.min(MAX_SPAN, Math.max(MIN_SPAN, base.spanX * factor)) } });
}

export const GeoHud: React.FC = () => {
  const showHud = useGeo((s) => s.showHud);
  const activeModule = useGeo((s) => s.activeModule);
  const tab = useGeo((s) => s.tab);
  const showGrid = useGeo((s) => s.showGrid);
  const showHelpers = useGeo((s) => s.showHelpers);
  const showCoords = useGeo((s) => s.showCoords);
  const snap = useGeo((s) => s.snap);
  const inspectorOpen = useGeo((s) => s.inspectorOpen);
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

  const onReset = () => {
    if (activeModule === 'komposisi') resetKomposisi();
    else resetAll();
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

  const showTabs = activeModule !== 'komposisi';

  return (
    <>
      {/* Top-left pill: modules + transformation tabs */}
      <div className="pointer-events-none fixed left-4 top-4 z-30 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 sm:left-6 sm:top-5">
        <nav className="frosted-hud pointer-events-auto flex items-center gap-1 rounded-2xl p-1.5">
          <div className="mr-1 flex items-center gap-2 pl-2 pr-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 via-teal-600 to-violet-600 text-[11px] font-black text-white">
              T′
            </span>
            <span className="hidden text-sm font-bold text-slate-900 lg:inline">Simulasi Translasi, Refleksi, Rotasi & Dilatasi</span>
          </div>
          {MODULES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setGeo({ activeModule: m.id, overlay: false, overlayT: 0 })}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                activeModule === m.id ? 'bg-slate-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </nav>
        {showTabs && (
          <div className="frosted-hud pointer-events-auto flex items-center gap-1 rounded-2xl p-1">
            {TABS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setGeo({ tab: k, progress: 1, playing: false, overlay: false, overlayT: 0 })}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  tab === k ? 'bg-teal-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {TRANSFORM_LABEL[k]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Top-right cluster */}
      <div className="fixed right-4 top-4 z-30 flex items-center gap-2 sm:right-6 sm:top-5">
        <div className="frosted-hud flex items-center gap-0.5 rounded-2xl p-1">
          <IconButton title="Perkecil (zoom out)" onClick={() => zoomBoard(1.25)}>
            <ZoomOut className="h-4 w-4" />
          </IconButton>
          <IconButton title="Perbesar (zoom in)" onClick={() => zoomBoard(0.8)}>
            <ZoomIn className="h-4 w-4" />
          </IconButton>
          <span className="mx-0.5 h-5 w-px bg-slate-200" />
          <IconButton title="Garis bantu (vektor, busur, sinar)" active={showHelpers} onClick={() => setGeo({ showHelpers: !showHelpers })}>
            <Route className="h-4 w-4" />
          </IconButton>
          <IconButton title="Label koordinat" active={showCoords} onClick={() => setGeo({ showCoords: !showCoords })}>
            <Tag className="h-4 w-4" />
          </IconButton>
          <IconButton title="Snap ke grid" active={snap} onClick={() => setGeo({ snap: !snap })}>
            <Magnet className="h-4 w-4" />
          </IconButton>
          <IconButton title="Grid" active={showGrid} onClick={() => setGeo({ showGrid: !showGrid })}>
            <Grid3x3 className="h-4 w-4" />
          </IconButton>
          <IconButton title="Reset" onClick={onReset}>
            <RotateCcw className="h-4 w-4" />
          </IconButton>
          <IconButton title={fullscreen ? 'Keluar layar penuh' : 'Layar penuh'} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </IconButton>
          <IconButton title="Sembunyikan HUD (mode presentasi)" onClick={() => setGeo({ showHud: false })}>
            <EyeOff className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      {/* Right inspector */}
      <aside
        data-hud
        className="inspector-adaptive frosted-hud fixed right-4 top-[76px] z-20 flex max-h-[calc(100vh-160px)] w-[340px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl sm:right-6"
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
            {activeModule === 'transformasi' && <TransformPanel />}
            {activeModule === 'sifat' && <SifatPanel />}
            {activeModule === 'komposisi' && <KomposisiPanel />}
          </div>
        )}
      </aside>

      {/* Bottom-centre dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-5">
        <div data-hud className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
          {activeModule === 'transformasi' && <TransformDock />}
          {activeModule === 'sifat' && <SifatDock />}
          {activeModule === 'komposisi' && <KomposisiDock />}
        </div>
      </div>
    </>
  );
};
