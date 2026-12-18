import { BookOpen, Eye, EyeOff, Maximize2, Minimize2, RotateCcw } from 'lucide-react';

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
  return (
    <div className="no-print fixed top-3 right-3 z-30 frosted-hud flex items-center gap-1 rounded-2xl p-1.5">
      <button
        type="button"
        onClick={onOpenLegend}
        className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-stone-200/70 transition-colors cursor-pointer whitespace-nowrap"
        title="Legenda & Perbandingan Letak"
      >
        <BookOpen className="h-3.5 w-3.5 text-amber-700 shrink-0" />
        <span>Info &amp; Legenda</span>
      </button>

      <button
        type="button"
        onClick={onReset}
        className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-stone-200/70 transition-colors cursor-pointer whitespace-nowrap"
        title="Reset Posisi Peta"
      >
        <RotateCcw className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden xl:inline">Reset</span>
      </button>

      <button
        type="button"
        onClick={onToggleFullscreen}
        className="flex items-center gap-1 rounded-xl p-1.5 text-slate-700 hover:bg-stone-200/70 transition-colors cursor-pointer"
        title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
      >
        {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
      </button>

      <button
        type="button"
        onClick={onToggleFocusMode}
        className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
          focusMode
            ? 'bg-slate-900 text-white'
            : 'text-slate-700 hover:bg-stone-200/70'
        }`}
        title="Sembunyikan/Tampilkan Panel (Mode Presentasi)"
      >
        {focusMode ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
        <span>Fokus</span>
      </button>
    </div>
  );
}
