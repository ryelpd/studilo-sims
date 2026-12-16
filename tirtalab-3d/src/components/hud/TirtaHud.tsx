import React, { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Maximize,
  Minimize,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  CameraPresetId,
  LabelMode,
  MODULES,
  setModule,
  setUi,
  triggerCameraPreset,
  useUi,
} from '../../store/uiStore';
import { cycleStore } from '../../store/cycleStore';
import { impactStore } from '../../store/impactStore';
import { scarcityStore } from '../../store/scarcityStore';
import { actionStore } from '../../store/actionStore';
import { IconButton } from './ui';
import { MODULE_THEME } from './theme';
import { CycleDock, CyclePanel } from './CyclePanel';
import { ImpactDock, ImpactNav, ImpactPanel } from './ImpactPanel';
import { ScarcityDock, ScarcityNav, ScarcityPanel } from './ScarcityPanel';
import { ConservationDock, ConservationNav, ConservationPanel } from './ConservationPanel';
import { ActionCardModal } from './ActionCardModal';

const WaterMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="white" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" fill="rgba(255,255,255,0.28)" />
    <path d="M9 14a3 3 0 0 0 3 3" />
  </svg>
);

const LABEL_MODE_CYCLE: Record<LabelMode, { next: LabelMode; text: string }> = {
  both: { next: 'everyday', text: 'Label: Sehari-hari + IPA' },
  everyday: { next: 'ipa', text: 'Label: Sehari-hari' },
  ipa: { next: 'both', text: 'Label: Istilah IPA' },
};

const CAMERA_PRESETS: { id: CameraPresetId; label: string }[] = [
  { id: 'front', label: 'Depan' },
  { id: 'top', label: 'Atas' },
  { id: 'aquifer', label: 'Air Tanah' },
  { id: 'default', label: 'Reset' },
];

export const TirtaHud: React.FC = () => {
  const showHud = useUi((s) => s.showHud);
  const activeModule = useUi((s) => s.activeModule);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const quality = useUi((s) => s.quality);
  const labelMode = useUi((s) => s.labelMode);
  const cameraPreset = useUi((s) => s.cameraPreset);
  const actionCardOpen = useUi((s) => s.actionCardOpen);
  const [fullscreen, setFullscreen] = useState(false);
  const theme = MODULE_THEME[activeModule];
  const moduleLabel = MODULES.find((m) => m.id === activeModule)!.label;

  // module colour drives washi tape, highlighter strokes and sticky notes (index.css)
  useEffect(() => {
    const b = document.body.style;
    b.setProperty('--mod', theme.color);
    b.setProperty('--mod-tint', theme.tint);
    b.setProperty('--tape', theme.tape);
  }, [theme]);

  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  const resetActiveModule = () => {
    if (activeModule === 'siklus') cycleStore.reset();
    else if (activeModule === 'dampak') impactStore.reset();
    else if (activeModule === 'hemat') scarcityStore.reset();
    else actionStore.reset();
    triggerCameraPreset('default');
  };

  if (!showHud) {
    return (
      <button
        type="button"
        title="Tampilkan HUD"
        onClick={() => setUi({ showHud: true })}
        className="frosted-hud fixed right-4 top-4 z-40 flex h-11 w-11 items-center justify-center rounded-2xl text-slate-700"
      >
        <Eye className="h-5 w-5" />
      </button>
    );
  }

  const labelInfo = LABEL_MODE_CYCLE[labelMode];

  return (
    <>
      {/* Top-Left Floating Module Navigation Pill */}
      <div className="pointer-events-none fixed left-4 top-4 z-30 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 sm:left-6 sm:top-5">
        <nav className="frosted-hud pointer-events-auto flex max-w-[calc(100vw-26rem)] items-center gap-1 overflow-x-auto rounded-2xl p-1.5 max-xl:max-w-[calc(100vw-2rem)]">
          <div className="mr-1 flex shrink-0 items-center gap-2 pl-2 pr-1">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 via-sky-600 to-teal-500 shadow-[0_2px_0_rgba(20,20,19,0.2)]">
              <WaterMark />
            </span>
            <span className="hidden font-hand text-lg font-bold leading-none text-slate-900 xl:inline">TirtaLab 3D</span>
          </div>
          {MODULES.map((m) => {
            const t = MODULE_THEME[m.id];
            const on = activeModule === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setModule(m.id)}
                className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-bold transition ${
                  on ? 'text-white shadow-[0_2px_0_rgba(20,20,19,0.25)]' : 'text-slate-600 hover:bg-slate-100'
                }`}
                style={on ? { background: t.color } : undefined}
              >
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[11px]"
                  style={on ? { background: 'rgba(255,255,255,0.28)' } : { background: t.tint, color: t.color }}
                >
                  {m.no}
                </span>
                {m.label}
              </button>
            );
          })}
        </nav>

        <div className="pointer-events-auto empty:hidden">
          {activeModule === 'dampak' && <ImpactNav />}
          {activeModule === 'hemat' && <ScarcityNav />}
          {activeModule === 'aksi' && <ConservationNav />}
        </div>
      </div>

      {/* Top-Right Floating Control Cluster */}
      <div className="fixed right-4 top-4 z-30 flex items-center gap-1 sm:right-6 sm:top-5">
        <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <button
            type="button"
            title="Ubah tampilan label (Sehari-hari / Istilah IPA)"
            onClick={() => setUi({ labelMode: labelInfo.next })}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Tag className="h-3.5 w-3.5" style={{ color: theme.color }} />
            <span className="hidden xl:inline">{labelInfo.text}</span>
          </button>

          <button
            type="button"
            title="Ubah kualitas grafis PBR"
            onClick={() => setUi({ quality: quality === 'high' ? 'balanced' : 'high' })}
            className={`inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition ${
              quality === 'high' ? 'text-slate-900' : 'bg-slate-100 text-slate-600'
            }`}
            style={quality === 'high' ? { background: theme.tint } : undefined}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{quality === 'high' ? 'High PBR' : 'Balanced'}</span>
          </button>

          <span className="mx-0.5 h-5 w-px bg-slate-200" />

          <IconButton title="Reset modul aktif" onClick={resetActiveModule}>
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

      {/* Right Floating Paper Notebook Inspector (<= 330px, collapsible, adaptive bottom sheet) */}
      <aside className="inspector-adaptive frosted-hud paper-taped fixed right-4 top-[80px] z-20 flex max-h-[calc(100vh-178px)] w-[330px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl sm:right-6">
        <button
          type="button"
          onClick={() => setUi({ inspectorOpen: !inspectorOpen })}
          className="flex items-center justify-between gap-2 rounded-3xl px-4 py-2.5 text-left"
        >
          <span className="flex items-center gap-2 text-slate-900">
            <SlidersHorizontal className="h-4 w-4 shrink-0" style={{ color: theme.color }} />
            <span className="font-hand text-xl font-bold leading-none">
              <span className="hl">{moduleLabel}</span>
            </span>
          </span>
          {inspectorOpen ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
        </button>

        {inspectorOpen && (
          <div className="lab-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
            {/* Quick Camera Presets for Kids */}
            <div className="flex items-center gap-1 rounded-xl border border-dashed border-slate-300 bg-white p-1">
              <Camera className="ml-1.5 h-3.5 w-3.5 shrink-0" style={{ color: theme.color }} />
              {CAMERA_PRESETS.map((cp) => (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => triggerCameraPreset(cp.id)}
                  className={`min-h-8 flex-1 rounded-lg px-1.5 py-1 text-[11.5px] font-bold transition ${
                    cameraPreset === cp.id ? 'text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  style={cameraPreset === cp.id ? { background: theme.color } : undefined}
                >
                  {cp.label}
                </button>
              ))}
            </div>

            {activeModule === 'siklus' && <CyclePanel />}
            {activeModule === 'dampak' && <ImpactPanel />}
            {activeModule === 'hemat' && <ScarcityPanel />}
            {activeModule === 'aksi' && <ConservationPanel />}
          </div>
        )}
      </aside>

      {/* Bottom-Center Floating Action Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:bottom-5">
        <div className="frosted-hud pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl p-1.5 empty:hidden">
          {activeModule === 'siklus' && <CycleDock />}
          {activeModule === 'dampak' && <ImpactDock />}
          {activeModule === 'hemat' && <ScarcityDock />}
          {activeModule === 'aksi' && <ConservationDock />}
        </div>
      </div>

      {actionCardOpen && <ActionCardModal />}
    </>
  );
};
