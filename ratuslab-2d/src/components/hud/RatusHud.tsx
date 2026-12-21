import React, { useEffect, useState } from 'react';
import { BookOpenText, Check, ChevronDown, ChevronRight, Eye, EyeOff, Grid3x3, Layers3, Maximize, Minimize, Palette, RotateCcw, Scale, Volume2, VolumeX } from 'lucide-react';
import { BENDA, MODULE, MODULES, resetModule, setModule, setUi, useUi, type BendaId, type ModuleId } from '../../store/uiStore';
import { stickerHref } from '../kit/benda';
import { blockHref } from '../kit/blocks';
import { IconButton } from './ui';
import { PapanDock, PapanNav, PapanPanel } from './papan/PapanPanel';
import { BacaDock, BacaNav, BacaPanel } from './baca/BacaPanel';
import { NilaiDock, NilaiNav, NilaiPanel } from './nilai/NilaiPanel';
import { BandingDock, BandingNav, BandingPanel } from './banding/BandingPanel';

/* ============================================================================
 * Floating HUD (PRD §4): top-left module pill with big icons + sub-lab slot;
 * top-right cluster (Suara Pelafalan Auto/Manual, Ganti Benda, Kode Warna,
 * Reset Meja, Fullscreen, Hide HUD); right inspector ≤ 330 px (a spiral
 * notebook page held with washi tape; bottom sheet on portrait tablets);
 * bottom-centre dock; a gentle notice bubble ("Sudah pas 100! …").
 * Every control is at least 56 × 56 px.
 * ========================================================================== */

const BrandMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-6 w-6">
    <rect x="2" y="2" width="20" height="9" rx="2" fill="#7C3AED" />
    <rect x="2" y="13" width="9" height="9" rx="2" fill="#16A34A" />
    <rect x="13" y="13" width="9" height="9" rx="2" fill="#EA580C" />
  </svg>
);

const MODULE_ICON: Record<ModuleId, React.FC<{ className?: string }>> = { papan: Grid3x3, baca: BookOpenText, nilai: Layers3, banding: Scale };

const bendaIcon = (id: BendaId) => (id === 'blok' ? blockHref('puluhan') : stickerHref(id));

/** Ganti Benda: stik es krim / kelereng / kancing / blok Dienes (used in Modul 1 & 3). */
const BendaSwitch: React.FC = () => {
  const benda = useUi((s) => s.benda);
  const [open, setOpen] = useState(false);
  const cur = BENDA.find((b) => b.id === benda)!;
  return (
    <div className="relative">
      <button type="button" title="Ganti Benda" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex h-14 items-center gap-2 rounded-xl px-3 text-[14px] font-bold text-slate-700 transition hover:bg-slate-100">
        <img src={bendaIcon(benda)} alt="" className="h-9 w-9 object-contain" />
        <span className="hidden 2xl:inline">{cur.label}</span>
        <ChevronDown className="h-4 w-4 text-slate-500" />
      </button>
      {open && (
        <div className="frosted-hud absolute right-0 top-[calc(100%+8px)] z-50 w-60 rounded-2xl p-2">
          <span className="paper-tape" />
          <div className="font-hand px-2 pb-1 pt-2 text-[17px] font-bold text-slate-900">Ganti Benda</div>
          {BENDA.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setUi({ benda: b.id });
                setOpen(false);
              }}
              className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left text-[15px] font-bold transition ${benda === b.id ? 'bg-[var(--mod-tint)] text-slate-900' : 'text-slate-700 hover:bg-slate-100'}`}
            >
              <img src={bendaIcon(b.id)} alt="" className="h-10 w-10 object-contain" />
              <span className="flex-1">{b.label}</span>
              {benda === b.id && <Check className="h-5 w-5" style={{ color: 'var(--mod)' }} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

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
    <div className="pointer-events-none fixed inset-x-0 top-28 z-50 flex justify-center">
      <div key={shown.at} className="notice-bounce frosted-hud relative rounded-xl px-5 py-3 text-base font-bold text-slate-900">
        <span className="paper-tape" />
        {shown.text}
      </div>
    </div>
  );
};

export const RatusHud: React.FC = () => {
  const showHud = useUi((s) => s.showHud);
  const activeModule = useUi((s) => s.activeModule);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const autoSpeak = useUi((s) => s.autoSpeak);
  const colorCode = useUi((s) => s.colorCode);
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
      <button type="button" title="Tampilkan HUD" onClick={() => setUi({ showHud: true })} className="frosted-hud fixed right-4 top-4 z-40 flex h-14 w-14 items-center justify-center rounded-2xl text-slate-700">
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
            <span className="font-hand hidden text-xl font-bold text-slate-900 xl:inline">RatusLab</span>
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
                className={`inline-flex min-h-14 min-w-14 shrink-0 items-center justify-center gap-2 rounded-xl px-3 text-[14px] font-bold transition ${on ? 'text-white shadow' : 'text-slate-700 hover:bg-slate-100'}`}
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
          {activeModule === 'papan' && <PapanNav />}
          {activeModule === 'baca' && <BacaNav />}
          {activeModule === 'nilai' && <NilaiNav />}
          {activeModule === 'banding' && <BandingNav />}
        </div>
      </div>

      {/* Top-right cluster */}
      <div className="fixed right-4 top-4 z-30 flex flex-col items-end gap-2 sm:right-5">
        <div data-hud className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <button
            type="button"
            title={autoSpeak ? 'Suara Auto: setiap bilangan baru langsung dibacakan' : 'Suara Manual: tekan tombol speaker untuk mendengar'}
            aria-pressed={autoSpeak}
            onClick={() => setUi({ autoSpeak: !autoSpeak })}
            className={`inline-flex h-14 min-w-14 items-center justify-center gap-1.5 rounded-xl px-3 text-[14px] font-bold transition ${autoSpeak ? 'text-white' : 'text-slate-700 hover:bg-slate-100'}`}
            style={autoSpeak ? { background: 'var(--mod)' } : undefined}
          >
            {autoSpeak ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            <span className="hidden 2xl:inline">Suara {autoSpeak ? 'Auto' : 'Manual'}</span>
          </button>
          <BendaSwitch />
          <button
            type="button"
            title="Kode Warna Nilai Tempat (Ratusan ungu, Puluhan hijau, Satuan oranye)"
            aria-pressed={colorCode}
            onClick={() => setUi({ colorCode: !colorCode })}
            className={`inline-flex h-14 min-w-14 items-center justify-center gap-1.5 rounded-xl px-3 text-[14px] font-bold transition ${colorCode ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:bg-slate-100'}`}
          >
            <Palette className="h-5 w-5" />
            <span className="flex gap-0.5">
              {['#7C3AED', '#16A34A', '#EA580C'].map((c) => (
                <span key={c} className="h-2.5 w-2.5 rounded-sm" style={{ background: colorCode ? c : '#a3a09a' }} />
              ))}
            </span>
            <span className="hidden 2xl:inline">Kode Warna</span>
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
      <aside data-hud className="inspector-adaptive frosted-hud fixed right-4 top-[96px] z-20 flex max-h-[calc(100vh-196px)] w-[330px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl sm:right-5">
        <span className="paper-tape" />
        <button type="button" onClick={() => setUi({ inspectorOpen: !inspectorOpen })} className="flex min-h-14 items-center justify-between gap-2 rounded-3xl px-4 py-2.5 text-left">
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
            {activeModule === 'papan' && <PapanPanel />}
            {activeModule === 'baca' && <BacaPanel />}
            {activeModule === 'nilai' && <NilaiPanel />}
            {activeModule === 'banding' && <BandingPanel />}
          </div>
        )}
      </aside>

      {/* Bottom-centre dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4">
        <div data-hud className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1.5 empty:hidden">
          {activeModule === 'papan' && <PapanDock />}
          {activeModule === 'baca' && <BacaDock />}
          {activeModule === 'nilai' && <NilaiDock />}
          {activeModule === 'banding' && <BandingDock />}
        </div>
      </div>

      <Notice />
    </>
  );
};
