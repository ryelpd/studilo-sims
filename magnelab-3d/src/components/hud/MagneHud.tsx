import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Crosshair, Eye, EyeOff, Hand, Maximize, Minimize, RotateCcw, ScanEye, SlidersHorizontal, Sparkles, Table2, Waves } from 'lucide-react';
import { MODULES, resetModule, recenterCamera, setModule, setUi, useOverlayHint, useUi, type Overlay } from '../../store/uiStore';
import { useDataLog } from '../../store/dataLog';
import { IconButton } from './ui';
import { DataModal } from './DataModal';
import { KutubDock, KutubNav, KutubPanel } from './kutub/KutubPanel';
import { ElektroDock, ElektroNav, ElektroPanel } from './elektro/ElektroPanel';
import { InduksiDock, InduksiNav, InduksiPanel } from './induksi/InduksiPanel';
import { TrafoDock, TrafoNav, TrafoPanel } from './trafo/TrafoPanel';

/* ============================================================================
 * Floating HUD: top-left module pill + sub-lab row, top-right cluster
 * (Garis Gaya Magnet B, Kaidah Tangan Kanan 3D, Mode X-Ray/Domain, Kualitas
 * Grafis High PBR / Balanced, Tabel Data, recentre, reset, fullscreen, hide), right inspector card (≤ 330 px, bottom sheet on portrait tablets),
 * bottom-centre dock.
 * ========================================================================== */

const MagnetMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="white" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 4v8a6 6 0 0 0 12 0V4" />
    <path d="M6 4h3.2M14.8 4H18" />
    <path d="M6 8h3.2M14.8 8H18" opacity={0.65} />
  </svg>
);

const OverlayToggle: React.FC<{ id: Overlay; icon: React.ReactNode; label: string; on: boolean }> = ({ id, icon, label, on }) => {
  const m = useUi((s) => s.activeModule);
  const hint = useOverlayHint(m, id);
  return (
    <button
      type="button"
      title={hint ?? `${label} tidak dipakai di tampilan ini`}
      disabled={!hint}
      aria-pressed={on}
      onClick={() => setUi({ [id]: !on } as Partial<Record<Overlay, boolean>>)}
      className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition disabled:opacity-35 ${on && hint ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
    >
      {icon}
      <span className="hidden 2xl:inline">{label}</span>
    </button>
  );
};

export const MagneHud: React.FC = () => {
  const showHud = useUi((s) => s.showHud);
  const activeModule = useUi((s) => s.activeModule);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const fieldLines = useUi((s) => s.fieldLines);
  const rightHand = useUi((s) => s.rightHand);
  const xray = useUi((s) => s.xray);
  const quality = useUi((s) => s.quality);
  const autoBalanced = useUi((s) => s.autoBalanced);
  const dataOpen = useUi((s) => s.dataOpen);
  const rowCount = useDataLog((s) => s.rows.length);
  const [fullscreen, setFullscreen] = useState(false);

  // small screens: start with the inspector collapsed so the 3D scene stays visible
  useEffect(() => {
    if (window.innerWidth < 1100) setUi({ inspectorOpen: false });
  }, []);

  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  // the left pill never runs under the right cluster: its max width follows the cluster's real width
  const cluster = useRef<HTMLDivElement>(null);
  const [leftMax, setLeftMax] = useState<number | undefined>(undefined);
  useEffect(() => {
    const el = cluster.current;
    if (!el) return;
    const fit = () => setLeftMax(window.innerWidth < 1024 ? undefined : Math.max(260, window.innerWidth - el.offsetWidth - 64));
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener('resize', fit);
    fit();
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [showHud]);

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
        <nav style={leftMax ? { maxWidth: leftMax } : undefined} className="frosted-hud pointer-events-auto flex max-w-[calc(100vw-2rem)] items-center gap-1 overflow-x-auto rounded-2xl p-1.5 max-lg:max-w-[calc(100vw-2rem)]">
          <div className="mr-1 flex shrink-0 items-center gap-2 pl-2 pr-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-red-600 via-violet-700 to-blue-700">
              <MagnetMark />
            </span>
            <span className="hidden text-sm font-bold text-slate-900 2xl:inline">MagneLab 3D</span>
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
        <div style={leftMax ? { maxWidth: Math.min(leftMax, window.innerWidth - 400) } : undefined} className="lab-scroll pointer-events-auto max-h-[96px] max-w-[calc(100vw-1.5rem)] overflow-auto empty:hidden max-md:max-w-[calc(100vw-1.5rem)]">
          {activeModule === 'kutub' && <KutubNav />}
          {activeModule === 'elektro' && <ElektroNav />}
          {activeModule === 'induksi' && <InduksiNav />}
          {activeModule === 'trafo' && <TrafoNav />}
        </div>
      </div>

      <div ref={cluster} className="fixed right-4 top-4 z-30 flex items-center gap-1 sm:right-6 sm:top-5">
        <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <OverlayToggle id="fieldLines" on={fieldLines} label="Garis Gaya (B)" icon={<Waves className="h-4 w-4" />} />
          <OverlayToggle id="rightHand" on={rightHand} label="Tangan Kanan" icon={<Hand className="h-4 w-4" />} />
          <OverlayToggle id="xray" on={xray} label="X-Ray / Domain" icon={<ScanEye className="h-4 w-4" />} />
          <button
            type="button"
            title={`Kualitas grafis: ${quality === 'high' ? 'High PBR' : 'Balanced'}${autoBalanced ? ' (diturunkan otomatis karena FPS rendah)' : ''} — klik untuk ganti`}
            onClick={() => setUi({ quality: quality === 'high' ? 'balanced' : 'high', autoBalanced: false })}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Sparkles className={`h-4 w-4 ${quality === 'high' ? 'text-blue-700' : 'text-slate-400'}`} />
            <span className="hidden xl:inline">{quality === 'high' ? 'High PBR' : 'Balanced'}</span>
          </button>
          <span className="mx-0.5 h-5 w-px bg-slate-200" />
          <button type="button" title="Tabel Data Eksperimen" onClick={() => setUi({ dataOpen: true })} className="relative inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
            <Table2 className="h-4 w-4" />
            <span className="hidden 2xl:inline">Tabel Data</span>
            {rowCount > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white">{rowCount}</span>}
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
            {activeModule === 'kutub' && <KutubPanel />}
            {activeModule === 'elektro' && <ElektroPanel />}
            {activeModule === 'induksi' && <InduksiPanel />}
            {activeModule === 'trafo' && <TrafoPanel />}
          </div>
        )}
      </aside>

      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-5">
        <div className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5 empty:hidden">
          {activeModule === 'kutub' && <KutubDock />}
          {activeModule === 'elektro' && <ElektroDock />}
          {activeModule === 'induksi' && <InduksiDock />}
          {activeModule === 'trafo' && <TrafoDock />}
        </div>
      </div>

      {dataOpen && <DataModal />}
    </>
  );
};
