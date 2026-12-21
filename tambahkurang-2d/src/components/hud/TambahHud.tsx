import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Equal, Eye, EyeOff, Maximize, Minimize, Minus, Plus, Repeat2, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { MODULE, MODULES, resetModule, setModule, setUi, useUi, type ModuleId } from '../../store/uiStore';
import { replay, stopSpeech } from '../../math/speech';
import { IconButton } from './ui';
import { TambahDock, TambahNav, TambahPanel } from './tambah/TambahPanel';
import { LompatDock, LompatNav, LompatPanel } from './lompat/LompatPanel';
import { KurangDock, KurangNav, KurangPanel } from './kurang/KurangPanel';
import { CeritaDock, CeritaNav, CeritaPanel } from './cerita/CeritaPanel';

/* ============================================================================
 * Floating HUD (PRD §4): top-left module pill with big icons + sub-lab slot;
 * top-right cluster (Suara Pelafalan Auto/Manual, Ganti Benda, Kode Warna,
 * Reset Meja, Fullscreen, Hide HUD); right inspector ≤ 330 px (a spiral
 * notebook page held with washi tape; bottom sheet on portrait tablets);
 * bottom-centre dock; a gentle notice bubble.
 * Every control is at least 56 × 56 px.
 * ========================================================================== */

const BrandMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7">
    <rect x="1" y="1" width="22" height="22" rx="6" fill="#16a34a" />
    <path d="M7 12h10M12 7v10" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    <circle cx="19" cy="19" r="4.5" fill="#e11d48" stroke="#fff" strokeWidth="1.5" />
    <path d="M17 19h4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const MODULE_ICON: Record<ModuleId, React.FC<{ className?: string }>> = { tambah: Plus, lompat: Equal, kurang: Minus, cerita: BookOpen };


const Notice: React.FC = () => {
  const notice = useUi((s) => s.notice);
  const [shown, setShown] = useState<{ text: string; at: number } | null>(null);
  useEffect(() => {
    if (!notice) return;
    setShown(notice);
    const t = setTimeout(() => setShown(null), 2600);
    return () => clearTimeout(t);
  }, [notice]);
  if (!shown) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[124px] z-50 flex justify-center">
      <div key={shown.at} className="notice-bounce frosted-hud relative rounded-2xl px-6 py-3.5 text-xl font-bold text-slate-900">
        <span className="paper-tape" />
        {shown.text}
      </div>
    </div>
  );
};

export const TambahHud: React.FC = () => {
  const showHud = useUi((s) => s.showHud);
  const activeModule = useUi((s) => s.activeModule);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const muted = useUi((s) => s.muted);
  const [fullscreen, setFullscreen] = useState(false);
  const mod = MODULE[activeModule];

  useEffect(() => {
    const b = document.body.style;
    b.setProperty('--mod', mod.color);
    b.setProperty('--mod-tint', mod.tint);
    b.setProperty('--tape', mod.tape);
  }, [mod]);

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
      <button type="button" title="Tampilkan HUD" onClick={() => setUi({ showHud: true })} className="frosted-hud fixed right-4 top-4 z-40 flex h-16 w-16 items-center justify-center rounded-2xl text-slate-700">
        <Eye className="h-5 w-5" />
      </button>
    );
  }

  return (
    <>
      {/* Top-left pill: modules + sub-mode picker */}
      <div className="pointer-events-none fixed left-4 top-4 z-30 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 sm:left-5">
        <nav data-hud className="frosted-hud pointer-events-auto flex max-w-[calc(100vw-23rem)] items-center gap-1 overflow-x-auto rounded-2xl p-1.5 max-lg:max-w-[calc(100vw-2rem)]">
          <div className="mr-1 flex shrink-0 items-center gap-2 pl-2 pr-1">
            <BrandMark />
            <span className="font-hand hidden text-xl font-bold text-slate-900 xl:inline">TambahKurang</span>
          </div>
          {MODULES.map((m) => {
            const on = activeModule === m.id;
            const Icon = MODULE_ICON[m.id];
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setModule(m.id)}
                title={`Modul ${m.no}: ${m.label}`}
                className={`inline-flex min-h-16 min-w-16 shrink-0 items-center justify-center gap-2 rounded-xl px-3 text-[14px] font-bold transition ${on ? 'text-white shadow' : 'text-slate-700 hover:bg-slate-100'}`}
                style={on ? { background: m.color } : undefined}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={on ? { background: 'rgba(255,255,255,0.22)' } : { background: m.tint, color: m.color }}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className={on ? '' : 'hidden 2xl:inline'}>{m.label}</span>
              </button>
            );
          })}
        </nav>
        <div data-hud className="lab-scroll pointer-events-auto max-w-[calc(100vw-24rem)] overflow-auto empty:hidden max-md:max-w-[calc(100vw-1.5rem)]">
          {activeModule === 'tambah' && <TambahNav />}
          {activeModule === 'lompat' && <LompatNav />}
          {activeModule === 'kurang' && <KurangNav />}
          {activeModule === 'cerita' && <CeritaNav />}
        </div>
      </div>

      {/* Top-right cluster */}
      <div className="fixed right-4 top-4 z-30 flex flex-col items-end gap-2 sm:right-5">
        <div data-hud className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <button
            type="button"
            title="Putar ulang suara narator"
            onClick={replay}
            disabled={muted}
            className="inline-flex h-16 min-w-16 items-center justify-center gap-1.5 rounded-xl px-3 text-[14px] font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
          >
            <Repeat2 className="h-5 w-5" />
            <span className="hidden 2xl:inline">Putar Ulang</span>
          </button>
          <button
            type="button"
            title={muted ? 'Narator dibisukan: ketuk untuk menyalakan suara' : 'Narator menyala: ketuk untuk membisukan'}
            aria-pressed={!muted}
            onClick={() => {
              if (!muted) stopSpeech();
              setUi({ muted: !muted });
            }}
            className={`inline-flex h-16 min-w-16 items-center justify-center gap-1.5 rounded-xl px-3 text-[14px] font-bold transition ${!muted ? 'text-white' : 'text-slate-500 hover:bg-slate-100'}`}
            style={!muted ? { background: 'var(--mod)' } : undefined}
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            <span className="hidden 2xl:inline">{muted ? 'Mute' : 'Narator'}</span>
          </button>
          <span className="mx-0.5 h-7 w-px bg-slate-200" />
          <IconButton title="Reset Meja" onClick={resetModule}>
            <RotateCcw className="h-5 w-5" />
          </IconButton>
          <IconButton title={fullscreen ? 'Keluar layar penuh' : 'Layar penuh'} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
          </IconButton>
          <IconButton title="Sembunyikan HUD (mode presentasi)" onClick={() => setUi({ showHud: false })}>
            <EyeOff className="h-5 w-5" />
          </IconButton>
        </div>
      </div>

      {/* Right inspector: a notebook page held with washi tape */}
      <aside data-hud className="inspector-adaptive frosted-hud fixed right-4 top-[96px] z-20 flex max-h-[calc(100vh-196px)] w-[310px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl sm:right-5">
        <span className="paper-tape" />
        <button type="button" onClick={() => setUi({ inspectorOpen: !inspectorOpen })} className="flex min-h-16 items-center justify-between gap-2 rounded-3xl px-4 py-2.5 text-left">
          <span className="font-hand flex items-center gap-2 text-xl font-bold text-slate-900">
            <span className="flex h-6 w-6 items-center justify-center rounded-full font-sans text-[12px] font-extrabold text-white" style={{ background: mod.color }}>
              {mod.no}
            </span>
            <span className="hl">{mod.label}</span>
          </span>
          {inspectorOpen ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
        </button>
        {inspectorOpen && (
          <div className="lab-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
            {activeModule === 'tambah' && <TambahPanel />}
            {activeModule === 'lompat' && <LompatPanel />}
            {activeModule === 'kurang' && <KurangPanel />}
            {activeModule === 'cerita' && <CeritaPanel />}
          </div>
        )}
      </aside>

      {/* Bottom-centre dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4">
        <div data-hud className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5 empty:hidden">
          {activeModule === 'tambah' && <TambahDock />}
          {activeModule === 'lompat' && <LompatDock />}
          {activeModule === 'kurang' && <KurangDock />}
          {activeModule === 'cerita' && <CeritaDock />}
        </div>
      </div>

      <Notice />
    </>
  );
};
