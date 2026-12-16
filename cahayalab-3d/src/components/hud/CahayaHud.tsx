import React, { useEffect, useRef, useState } from 'react';
import { Camera, ChevronDown, ChevronRight, Crosshair, Eye, EyeOff, Maximize, Minimize, Moon, NotebookPen, RotateCcw, Sparkles, Sun, Zap } from 'lucide-react';
import { MODULES, moduleMeta, recenterCamera, resetModule, setModule, setUi, useUi } from '../../store/uiStore';
import { downloadCanvasPng, useDataLog } from '../../store/dataLog';
import { IconButton } from './ui';
import { DataModal } from './DataModal';
import { SifatDock, SifatNav, SifatPanel } from './sifat/Panel';
import { BayanganDock, BayanganNav, BayanganPanel } from './bayangan/Panel';
import { WarnaDock, WarnaNav, WarnaPanel } from './warna/Panel';
import { ManfaatDock, ManfaatNav, ManfaatPanel } from './manfaat/Panel';

/* ============================================================================
 * Floating HUD (PRD §4), colourful paper for SD Kelas V:
 *  - top-left pill: 4 modules, each in its own crayon colour, + station row
 *  - top-right cluster: Sakelar Lampu Ruangan (Terang / Gelap), Mode Jejak
 *    Sinar, Kualitas Grafis (High PBR / Balanced), Catatan Percobaan, simpan
 *    gambar PNG, pusatkan kamera, reset, layar penuh, sembunyikan HUD
 *  - right inspector (≤ 320 px notebook page, bottom sheet on portrait tablets)
 *  - bottom-centre dock with big, friendly action buttons
 * ========================================================================== */

const SunMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" strokeLinecap="round">
    <circle cx="12" cy="12" r="4.6" fill="#fde047" stroke="#b45309" strokeWidth={1.6} />
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return <path key={i} d={`M${12 + Math.cos(a) * 7.2} ${12 + Math.sin(a) * 7.2}L${12 + Math.cos(a) * 9.8} ${12 + Math.sin(a) * 9.8}`} stroke="#f59e0b" strokeWidth={2} />;
    })}
  </svg>
);

export const CahayaHud: React.FC = () => {
  const showHud = useUi((s) => s.showHud);
  const activeModule = useUi((s) => s.activeModule);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const room = useUi((s) => s.room);
  const rays = useUi((s) => s.rays);
  const quality = useUi((s) => s.quality);
  const autoBalanced = useUi((s) => s.autoBalanced);
  const dataOpen = useUi((s) => s.dataOpen);
  const rowCount = useDataLog((s) => s.rows.length);
  const [fullscreen, setFullscreen] = useState(false);
  const mod = moduleMeta(activeModule);

  // the module colour drives tape, highlighter and primary buttons (index.css)
  useEffect(() => {
    const b = document.body.style;
    b.setProperty('--mod', mod.color);
    b.setProperty('--mod-tint', mod.tint);
    b.setProperty('--tape', `color-mix(in srgb, ${mod.color} 62%, transparent)`);
  }, [mod]);

  // small screens: start with the inspector collapsed so the 3D scene stays visible
  useEffect(() => {
    if (window.innerWidth < 1100) setUi({ inspectorOpen: false });
  }, []);

  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  // the left pill never runs under the right cluster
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
      <button type="button" title="Tampilkan HUD" onClick={() => setUi({ showHud: true })} className="frosted-hud fixed right-4 top-4 z-40 flex h-11 w-11 items-center justify-center rounded-2xl text-slate-700">
        <Eye className="h-5 w-5" />
      </button>
    );

  const dark = room === 'gelap';

  return (
    <>
      <div className="pointer-events-none fixed left-4 top-4 z-30 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 sm:left-6 sm:top-5">
        <nav style={leftMax ? { maxWidth: leftMax } : undefined} className="frosted-hud pointer-events-auto flex max-w-[calc(100vw-2rem)] items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
          <div className="mr-1 flex shrink-0 items-center gap-2 pl-1.5 pr-1">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 shadow-[inset_0_0_0_1.5px_#fcd34d]">
              <SunMark />
            </span>
            <span className="hidden font-hand text-lg font-bold leading-none text-slate-900 2xl:inline">CahayaLab 3D</span>
          </div>
          {MODULES.map((m) => {
            const on = activeModule === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setModule(m.id)}
                className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-bold transition ${on ? 'text-white shadow-[0_2px_0_rgba(20,20,19,0.25)]' : 'text-slate-600 hover:bg-slate-100'}`}
                style={on ? { background: m.color } : undefined}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-extrabold" style={on ? { background: 'rgba(255,255,255,0.28)' } : { background: m.tint, color: m.color }}>
                  {m.no}
                </span>
                {m.label}
              </button>
            );
          })}
        </nav>
        <div style={leftMax ? { maxWidth: Math.min(leftMax, window.innerWidth - 400) } : undefined} className="lab-scroll pointer-events-auto max-h-[104px] max-w-[calc(100vw-1.5rem)] overflow-auto empty:hidden">
          {activeModule === 'sifat' && <SifatNav />}
          {activeModule === 'bayangan' && <BayanganNav />}
          {activeModule === 'warna' && <WarnaNav />}
          {activeModule === 'manfaat' && <ManfaatNav />}
        </div>
      </div>

      <div ref={cluster} className="fixed right-4 top-4 z-30 flex items-center gap-1 sm:right-6 sm:top-5">
        <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
          {/* Sakelar Lampu Ruangan */}
          <div className="flex items-center rounded-xl bg-slate-100 p-0.5" role="group" aria-label="Sakelar lampu ruangan">
            <button
              type="button"
              title="Ruang Terang: lampu kelas menyala"
              onClick={() => setUi({ room: 'terang' })}
              className={`inline-flex h-9 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-bold transition ${!dark ? 'bg-amber-400 text-amber-950 shadow-[0_2px_0_rgba(20,20,19,0.2)]' : 'text-slate-500 hover:text-slate-800'}`}
            >
              <Sun className="h-4 w-4" />
              <span className="hidden xl:inline">Terang</span>
            </button>
            <button
              type="button"
              title="Ruang Gelap Optik: lampu kelas dimatikan"
              onClick={() => setUi({ room: 'gelap' })}
              className={`inline-flex h-9 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-bold transition ${dark ? 'bg-indigo-950 text-indigo-100 shadow-[0_2px_0_rgba(20,20,19,0.3)]' : 'text-slate-500 hover:text-slate-800'}`}
            >
              <Moon className="h-4 w-4" />
              <span className="hidden xl:inline">Gelap</span>
            </button>
          </div>
          <button
            type="button"
            aria-pressed={rays}
            title={rays ? 'Mode Jejak Sinar menyala: berkas cahaya terlihat seperti di ruang berasap' : 'Nyalakan Mode Jejak Sinar agar jalan cahaya terlihat'}
            onClick={() => setUi({ rays: !rays })}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-[13px] font-bold transition ${rays ? 'text-white shadow-[0_2px_0_rgba(20,20,19,0.25)]' : 'text-slate-700 hover:bg-slate-100'}`}
            style={rays ? { background: '#f59e0b' } : undefined}
          >
            <Zap className="h-4 w-4" />
            <span className="hidden 2xl:inline">Jejak Sinar</span>
          </button>
          <button
            type="button"
            title={`Kualitas grafis: ${quality === 'high' ? 'High PBR' : 'Balanced'}${autoBalanced ? ' (diturunkan otomatis karena FPS rendah)' : ''} — klik untuk ganti`}
            onClick={() => setUi({ quality: quality === 'high' ? 'balanced' : 'high', autoBalanced: false })}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Sparkles className={`h-4 w-4 ${quality === 'high' ? 'text-fuchsia-600' : 'text-slate-400'}`} />
            <span className="hidden 2xl:inline">{quality === 'high' ? 'High PBR' : 'Balanced'}</span>
          </button>
          <span className="mx-0.5 h-5 w-px bg-slate-200" />
          <button type="button" title="Catatan Percobaan" onClick={() => setUi({ dataOpen: true })} className="relative inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
            <NotebookPen className="h-4 w-4" />
            <span className="hidden 2xl:inline">Catatan</span>
            {rowCount > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full px-1.5 text-[10px] font-bold text-white" style={{ background: mod.color }}>{rowCount}</span>}
          </button>
          <IconButton title="Simpan gambar (PNG) untuk laporan" onClick={() => downloadCanvasPng(`cahayalab-${activeModule}.png`)}>
            <Camera className="h-4 w-4" />
          </IconButton>
          <span className="mx-0.5 h-5 w-px bg-slate-200" />
          <IconButton title="Pusatkan kamera" onClick={recenterCamera}>
            <Crosshair className="h-4 w-4" />
          </IconButton>
          <IconButton title="Ulangi percobaan" onClick={resetModule}>
            <RotateCcw className="h-4 w-4" />
          </IconButton>
          <IconButton title={fullscreen ? 'Keluar layar penuh' : 'Layar penuh'} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </IconButton>
          <IconButton title="Sembunyikan HUD (mode presentasi guru)" onClick={() => setUi({ showHud: false })}>
            <EyeOff className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      <aside className="inspector-adaptive frosted-hud paper-taped fixed right-4 top-[80px] z-20 flex max-h-[calc(100vh-176px)] w-[320px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl sm:right-6">
        <button type="button" onClick={() => setUi({ inspectorOpen: !inspectorOpen })} className="flex items-center justify-between gap-2 rounded-3xl px-4 pb-2 pt-1 text-left">
          <span className="font-hand text-xl font-bold leading-none text-slate-900">
            <span className="hl">{mod.label}</span>
          </span>
          {inspectorOpen ? <ChevronDown className="h-5 w-5 text-slate-500" /> : <ChevronRight className="h-5 w-5 text-slate-500" />}
        </button>
        {inspectorOpen && (
          <div className="lab-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
            {activeModule === 'sifat' && <SifatPanel />}
            {activeModule === 'bayangan' && <BayanganPanel />}
            {activeModule === 'warna' && <WarnaPanel />}
            {activeModule === 'manfaat' && <ManfaatPanel />}
          </div>
        )}
      </aside>

      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-5">
        <div className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl p-1.5 empty:hidden">
          {activeModule === 'sifat' && <SifatDock />}
          {activeModule === 'bayangan' && <BayanganDock />}
          {activeModule === 'warna' && <WarnaDock />}
          {activeModule === 'manfaat' && <ManfaatDock />}
        </div>
      </div>

      {dataOpen && <DataModal />}
    </>
  );
};
