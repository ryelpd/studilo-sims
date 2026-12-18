import {
  BookOpen,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  RotateCcw,
} from 'lucide-react';

export interface TopUtilityBarProps {
  onOpenLegend: () => void;
  onReset: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  focusMode: boolean;
  onToggleFocusMode: () => void;
}

export function TopUtilityBar({
  onOpenLegend,
  onReset,
  isFullscreen,
  onToggleFullscreen,
  focusMode,
  onToggleFocusMode,
}: TopUtilityBarProps) {
  if (focusMode) {
    return (
      <div className="no-print fixed top-3 right-3 z-40">
        <button
          type="button"
          onClick={onToggleFocusMode}
          title="Keluar Mode Fokus"
          aria-label="Keluar Mode Fokus"
          className="frosted-hud touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white cursor-pointer"
        >
          <Eye className="h-4 w-4 text-emerald-700" />
          <span>Tampilkan HUD</span>
        </button>
      </div>
    );
  }

  return (
    <div className="no-print fixed top-3 right-3 z-30 flex items-center gap-1 frosted-hud rounded-xl p-1">
      <button
        type="button"
        onClick={onOpenLegend}
        title="Legenda Ekosistem & Panduan"
        aria-label="Buka Legenda"
        className="touch-target flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
      >
        <BookOpen className="h-4 w-4 text-amber-700" />
        <span className="hidden md:inline">Legenda</span>
      </button>

      <button
        type="button"
        onClick={onReset}
        title="Reset Simulasi ke Awal"
        aria-label="Reset Simulasi"
        className="touch-target flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
      >
        <RotateCcw className="h-4 w-4" />
        <span className="hidden 2xl:inline">Reset</span>
      </button>

      <button
        type="button"
        onClick={onToggleFullscreen}
        title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
        aria-label={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
        className="touch-target flex items-center justify-center rounded-lg px-2 py-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
      >
        {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
      </button>

      <button
        type="button"
        onClick={onToggleFocusMode}
        title="Mode Fokus (Sembunyikan Panel)"
        aria-label="Mode Fokus"
        className="touch-target flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
      >
        <EyeOff className="h-4 w-4" />
        <span className="hidden 2xl:inline">Fokus</span>
      </button>
    </div>
  );
}
