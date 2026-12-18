import {
  Eye,
  EyeOff,
  FolderHeart,
  Maximize2,
  Minimize2,
  RotateCcw,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface TopRightClusterProps {
  magnifierOn: boolean;
  onToggleMagnifier: () => void;
  showMagnifierButton: boolean;
  collectionCount: number;
  onOpenCollection: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onReset: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  hudHidden: boolean;
  onToggleHudHidden: () => void;
}

export function TopRightCluster({
  magnifierOn,
  onToggleMagnifier,
  showMagnifierButton,
  collectionCount,
  onOpenCollection,
  muted,
  onToggleMute,
  onReset,
  isFullscreen,
  onToggleFullscreen,
  hudHidden,
  onToggleHudHidden,
}: TopRightClusterProps) {
  if (hudHidden) {
    return (
      <div className="no-print fixed top-3 right-3 z-40">
        <button
          type="button"
          onClick={onToggleHudHidden}
          title="Tampilkan HUD"
          aria-label="Tampilkan HUD"
          className="frosted-hud touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-white cursor-pointer"
        >
          <Eye className="h-4 w-4" />
          <span>Tampilkan HUD</span>
        </button>
      </div>
    );
  }

  return (
    <div className="no-print fixed top-3 right-3 z-30 flex items-center gap-1 frosted-hud rounded-xl p-1">
      {showMagnifierButton && (
        <button
          type="button"
          onClick={onToggleMagnifier}
          title="Kaca Pembesar Sejarah (Perbesar Detail Diorama)"
          aria-label="Kaca Pembesar"
          aria-pressed={magnifierOn}
          className={`touch-target flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
            magnifierOn
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Search className="h-4 w-4" />
          <span className="hidden lg:inline">Kaca Pembesar</span>
        </button>
      )}

      <button
        type="button"
        onClick={onOpenCollection}
        title="Koleksi Catatan Daerahku"
        aria-label="Koleksi Catatan Daerahku"
        className="touch-target relative flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
      >
        <FolderHeart className="h-4 w-4 text-rose-700" />
        <span className="hidden 2xl:inline">Koleksi</span>
        {collectionCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-700 px-1 text-[10px] font-bold text-white">
            {collectionCount}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={onToggleMute}
        title={muted ? 'Nyalakan Audio Budaya' : 'Bisukan Audio Budaya'}
        aria-label={muted ? 'Nyalakan Audio' : 'Bisukan Audio'}
        className="touch-target flex items-center justify-center rounded-lg px-2 py-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
      >
        {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-emerald-700" />}
      </button>

      <button
        type="button"
        onClick={onReset}
        title="Reset Tampilan Modul"
        aria-label="Reset Tampilan"
        className="touch-target flex items-center justify-center rounded-lg px-2 py-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
      >
        <RotateCcw className="h-4 w-4" />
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
        onClick={onToggleHudHidden}
        title="Sembunyikan HUD (Mode Presentasi)"
        aria-label="Sembunyikan HUD"
        className="touch-target flex items-center justify-center rounded-lg px-2 py-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
      >
        <EyeOff className="h-4 w-4" />
      </button>
    </div>
  );
}
