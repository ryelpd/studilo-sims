import React, { useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Circle,
  Compass,
  Columns2,
  Eye,
  EyeOff,
  Hexagon,
  Layers,
  Maximize,
  Microscope,
  Minimize,
  RotateCcw,
  Target,
  User,
} from 'lucide-react';
import { useLab } from '../../store/LabContext';
import type { ModuleId, SpecimenType } from '../../types/lab';
import { InspectorPanel } from './InspectorPanel';

const MODULE_TABS: { id: ModuleId; label: string; icon: React.ReactNode }[] = [
  { id: 'cell', label: 'Sel', icon: <Circle className="w-3.5 h-3.5" /> },
  { id: 'tissue', label: 'Jaringan', icon: <Microscope className="w-3.5 h-3.5" /> },
  { id: 'organ', label: 'Organ', icon: <Activity className="w-3.5 h-3.5" /> },
  { id: 'hierarchy', label: 'Hierarki', icon: <Layers className="w-3.5 h-3.5" /> },
];

export const FloatingHud: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    specimen,
    setSpecimen,
    hudHidden,
    setHudHidden,
    openGlossary,
    resetCamera,
    setReportOpen,
    labMode,
    setLabMode,
  } = useLab();

  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore if blocked by browser policy
    }
  };

  const isHumanContext = activeModule === 'organ' || activeModule === 'hierarchy';

  const specimenChoices: {
    id: SpecimenType;
    label: string;
    icon: React.ReactNode;
    activeClass: string;
    hideInModules?: ModuleId[];
  }[] = [
    {
      id: 'animal',
      label: isHumanContext ? 'Manusia' : 'Hewan / Manusia',
      icon: isHumanContext ? <User className="w-3.5 h-3.5" /> : <Circle className="w-3 h-3 fill-current" />,
      activeClass: 'bg-blue-600 text-white shadow-sm',
    },
    {
      id: 'plant',
      label: 'Tumbuhan',
      icon: <Hexagon className="w-3 h-3 fill-current" />,
      activeClass: 'bg-emerald-600 text-white shadow-sm',
    },
    {
      id: 'compare',
      label: 'Bandingkan',
      icon: <Columns2 className="w-3 h-3" />,
      activeClass: 'bg-rose-600 text-white shadow-sm',
      hideInModules: ['organ', 'hierarchy'],
    },
  ];

  if (hudHidden) {
    return (
      <div className="no-print fixed top-4 right-4 sm:top-5 sm:right-5 z-40">
        <button
          type="button"
          data-no-pan="true"
          onClick={() => setHudHidden(false)}
          className="frosted-hud rounded-full px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-slate-950 transition-all cursor-pointer"
        >
          <Eye className="w-4 h-4" />
          <span>Tampilkan HUD</span>
        </button>
      </div>
    );
  }

  return (
    <div className="no-print fixed inset-0 pointer-events-none z-30">
      {/* Top-Left Floating Pill: Module Tabs + Specimen Toggle */}
      <div
        data-no-pan="true"
        className="pointer-events-auto fixed top-4 left-4 sm:top-5 sm:left-5 flex flex-wrap items-center gap-2 max-w-[calc(100vw-32px)] lg:max-w-[60vw]"
      >
        <nav
          aria-label="Navigasi Modul"
          className="frosted-hud rounded-full p-1 flex items-center gap-0.5"
        >
          {MODULE_TABS.map((tab) => {
            const active = activeModule === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveModule(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/5'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div
          aria-label="Pemilih Spesimen"
          className="frosted-hud rounded-full p-1 flex items-center gap-0.5"
        >
          {specimenChoices
            .filter((c) => !c.hideInModules?.includes(activeModule))
            .map((choice) => {
              const effectiveSpecimen =
                (activeModule === 'organ' || activeModule === 'hierarchy') && specimen === 'compare'
                  ? 'plant'
                  : specimen;
              const active = effectiveSpecimen === choice.id;
              return (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => setSpecimen(choice.id)}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    active ? choice.activeClass : 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/5'
                  }`}
                >
                  {choice.icon}
                  <span className="hidden sm:inline">{choice.label}</span>
                </button>
              );
            })}
        </div>
      </div>

      {/* Top-Right Floating Cluster: Lab Report, Glossary, Reset Camera, Fullscreen, Hide HUD */}
      <div
        data-no-pan="true"
        className="pointer-events-auto fixed top-16 sm:top-5 right-4 sm:right-5 flex flex-wrap items-center justify-end gap-1.5"
      >
        {/* Lab mode: Jelajah (guided, analogies shown) vs Misi (challenge, hints only after 2 wrong tries) */}
        <div role="radiogroup" aria-label="Mode Lab" className="frosted-hud rounded-full p-1 flex items-center gap-0.5">
          {(
            [
              { id: 'explore', label: 'Jelajah', title: 'Mode Jelajah: analogi & panduan ditampilkan', icon: <Compass className="w-3.5 h-3.5" /> },
              { id: 'mission', label: 'Misi', title: 'Mode Misi: tantangan tanpa panduan, petunjuk muncul setelah 2× salah', icon: <Target className="w-3.5 h-3.5" /> },
            ] as const
          ).map((m) => {
            const active = labMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setLabMode(m.id)}
                title={m.title}
                className={`px-2.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? m.id === 'mission'
                      ? 'bg-amber-500 text-white shadow-sm'
                      : 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/5'
                }`}
              >
                {m.icon}
                <span className="hidden sm:inline">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Digital Lab Report Button */}
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          title="Buka Laporan Laboratorium Digital"
          className="frosted-hud rounded-full px-3 py-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 hover:bg-white transition-all cursor-pointer"
        >
          <Award className="w-3.5 h-3.5 text-amber-500" />
          <span className="hidden sm:inline">Laporan Lab</span>
        </button>

        {/* Utility cluster */}
        <div className="frosted-hud rounded-full p-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => openGlossary()}
            title="Glosarium Biologi"
            className="px-2.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 hover:bg-slate-900/5 flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden xl:inline">Glosarium</span>
          </button>
          <button
            type="button"
            onClick={resetCamera}
            title="Reset Kamera"
            className="p-1.5 rounded-full text-slate-700 hover:bg-slate-900/5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Keluar Fullscreen' : 'Layar Penuh'}
            className="p-1.5 rounded-full text-slate-700 hover:bg-slate-900/5 cursor-pointer"
          >
            {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setHudHidden(true)}
            title="Sembunyikan HUD (Mode Presentasi)"
            className="p-1.5 rounded-full text-slate-700 hover:bg-slate-900/5 cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right Floating Inspector Card */}
      <InspectorPanel />
    </div>
  );
};
