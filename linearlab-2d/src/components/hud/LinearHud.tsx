import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Grid3x3,
  Maximize,
  Minimize,
  RotateCcw,
  SlidersHorizontal,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  MAX_SPAN,
  MIN_SPAN,
  MethodTab,
  ModuleId,
  getLinear,
  resetAll,
  setLinear,
  useLinear,
} from '../../store/linearStore';
import { CasePreset } from '../../math/spldv';
import { IconButton } from './ui';
import { KonstruktorDock, KonstruktorPanel, applyCasePreset } from './konstruktor/KonstruktorPanel';
import { MetodeDock, MetodePanel, applyMetodePreset, resetMetode } from './metode/MetodePanel';
import { MasalahDock, MasalahPanel, resetMasalah } from './masalah/MasalahPanel';

const MODULES: Array<{ id: ModuleId; label: string; short: string }> = [
  { id: 'konstruktor', label: 'Konstruktor & Kasus', short: '1' },
  { id: 'metode', label: '3 Metode', short: '2' },
  { id: 'masalah', label: 'Masalah Nyata', short: '3' },
];

const METHOD_TABS: Array<{ id: MethodTab; label: string }> = [
  { id: 'grafik', label: 'Grafik' },
  { id: 'substitusi', label: 'Substitusi' },
  { id: 'eliminasi', label: 'Eliminasi' },
  { id: 'banding', label: 'Bandingkan' },
];


function zoomBoard(factor: number) {
  const s = getLinear();
  const base = s.viewTarget ?? s.view;
  setLinear({ viewTarget: { ...base, spanX: Math.min(MAX_SPAN, Math.max(MIN_SPAN, base.spanX * factor)) } });
}

const Popover: React.FC<{ open: boolean; children: React.ReactNode }> = ({ open, children }) =>
  open ? (
    <div className="frosted-hud absolute right-0 top-11 z-30 min-w-[180px] rounded-2xl p-1.5 text-sm">{children}</div>
  ) : null;

const MenuItem: React.FC<{ active?: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex w-full items-center rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
      active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
    }`}
  >
    {children}
  </button>
);

export const LinearHud: React.FC = () => {
  const showHud = useLinear((s) => s.showHud);
  const activeModule = useLinear((s) => s.activeModule);
  const methodTab = useLinear((s) => s.methodTab);
  const showGrid = useLinear((s) => s.showGrid);
  const showLabels = useLinear((s) => s.showLabels);
  const inspectorOpen = useLinear((s) => s.inspectorOpen);
  const [menu, setMenu] = useState<null | 'preset'>(null);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('[data-menu-root]')) setMenu(null);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menu]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  const onPreset = (p: CasePreset) => {
    if (activeModule === 'metode') applyMetodePreset(p);
    else applyCasePreset(p);
    setMenu(null);
  };

  const onReset = () => {
    if (activeModule === 'metode') resetMetode();
    else if (activeModule === 'masalah') resetMasalah();
    resetAll();
  };

  if (!showHud) {
    return (
      <button
        type="button"
        title="Tampilkan HUD"
        onClick={() => setLinear({ showHud: true })}
        className="frosted-hud fixed right-4 top-4 z-40 flex h-10 w-10 items-center justify-center rounded-2xl text-slate-700"
      >
        <Eye className="h-5 w-5" />
      </button>
    );
  }

  return (
    <>
      {/* Top-left pill: modules + method tabs */}
      <div className="pointer-events-none fixed left-4 top-4 z-30 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 sm:left-6 sm:top-5">
        <nav className="frosted-hud pointer-events-auto flex items-center gap-1 rounded-2xl p-1.5">
          <div className="mr-1 flex items-center gap-2 pl-2 pr-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-orange-500 text-[11px] font-black text-white">
              Lx
            </span>
            <span className="hidden text-sm font-bold text-slate-900 lg:inline">Simulasi Grafik & Penyelesaian SPLDV</span>
          </div>
          {MODULES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setLinear({ activeModule: m.id })}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                activeModule === m.id ? 'bg-slate-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span className="mr-1 opacity-60">{m.short}</span>
              {m.label}
            </button>
          ))}
        </nav>
        {activeModule === 'metode' && (
          <div className="frosted-hud pointer-events-auto flex items-center gap-1 rounded-2xl p-1">
            {METHOD_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLinear({ methodTab: t.id })}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  methodTab === t.id ? 'bg-blue-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Top-right cluster */}
      <div className="fixed right-4 top-4 z-30 flex items-center gap-2 sm:right-6 sm:top-5" data-menu-root>
        {activeModule !== 'masalah' && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenu(menu === 'preset' ? null : 'preset')}
              className="frosted-hud flex h-11 items-center gap-1.5 rounded-2xl px-3 text-xs font-semibold text-slate-700"
            >
              Preset Kasus <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <Popover open={menu === 'preset'}>
              <MenuItem onClick={() => onPreset('unique')}>1 Solusi · Berpotongan</MenuItem>
              <MenuItem onClick={() => onPreset('none')}>Sejajar · Tidak ada</MenuItem>
              <MenuItem onClick={() => onPreset('infinite')}>Berimpit · Tak berhingga</MenuItem>
            </Popover>
          </div>
        )}
        <div className="frosted-hud flex items-center gap-0.5 rounded-2xl p-1">
          <IconButton title="Perkecil (zoom out)" onClick={() => zoomBoard(1.25)}>
            <ZoomOut className="h-4 w-4" />
          </IconButton>
          <IconButton title="Perbesar (zoom in)" onClick={() => zoomBoard(0.8)}>
            <ZoomIn className="h-4 w-4" />
          </IconButton>
          <span className="mx-0.5 h-5 w-px bg-slate-200" />
          <IconButton title="Grid" active={showGrid} onClick={() => setLinear({ showGrid: !showGrid })}>
            <Grid3x3 className="h-4 w-4" />
          </IconButton>
          <IconButton title="Label" active={showLabels} onClick={() => setLinear({ showLabels: !showLabels })}>
            <Tag className="h-4 w-4" />
          </IconButton>
          <IconButton title="Reset" onClick={onReset}>
            <RotateCcw className="h-4 w-4" />
          </IconButton>
          <IconButton title={fullscreen ? 'Keluar layar penuh' : 'Layar penuh'} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </IconButton>
          <IconButton title="Sembunyikan HUD (mode presentasi)" onClick={() => setLinear({ showHud: false })}>
            <EyeOff className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      {/* Right inspector */}
      <aside
        data-hud
        className="inspector-adaptive frosted-hud fixed right-4 top-[76px] z-20 flex max-h-[calc(100vh-160px)] w-[340px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl sm:right-6"
        style={{ height: inspectorOpen ? undefined : 'auto' }}
      >
        <button
          type="button"
          onClick={() => setLinear({ inspectorOpen: !inspectorOpen })}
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
            {activeModule === 'konstruktor' && <KonstruktorPanel />}
            {activeModule === 'metode' && <MetodePanel />}
            {activeModule === 'masalah' && <MasalahPanel />}
          </div>
        )}
      </aside>

      {/* Bottom-centre dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-5">
        <div data-hud className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
                    {activeModule === 'konstruktor' && <KonstruktorDock />}
          {activeModule === 'metode' && <MetodeDock />}
          {activeModule === 'masalah' && <MasalahDock />}
        </div>
      </div>
    </>
  );
};
