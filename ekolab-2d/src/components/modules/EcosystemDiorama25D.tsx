import { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Sparkles } from 'lucide-react';
import { assetUrl } from '../../data/ecosystemData';
import type {
  EcosystemConditionState,
  EcosystemPreset,
  HierarchyLevel,
} from '../../types/ecosystem';

export type DioramaDisplayKey = EcosystemConditionState | HierarchyLevel;

export interface DioramaHotspot {
  id: string;
  label: string;
  sublabel?: string;
  kind: 'biotik' | 'abiotik';
  x: number; // 0..100%
  y: number; // 0..100%
  assetPath?: string;
}

export interface EcosystemDiorama25DProps {
  preset: EcosystemPreset;
  displayKey: DioramaDisplayKey;
  showBioticMask?: boolean;
  hotspots?: DioramaHotspot[];
  selectedHotspotId?: string | null;
  onSelectHotspot?: (hotspotId: string) => void;
  conditionBadge?: {
    label: string;
    tone: 'emerald' | 'amber' | 'rose' | 'sky';
  };
  captionText?: string;
  className?: string;
}

function resolveDioramaPath(preset: EcosystemPreset, key: DioramaDisplayKey): string {
  if (key === 'individu' || key === 'populasi' || key === 'komunitas' || key === 'ekosistem') {
    return preset.assets.hierarchy[key];
  }
  return preset.assets.dioramas[key] ?? preset.assets.dioramas.normal;
}

const TONE_CLASSES: Record<'emerald' | 'amber' | 'rose' | 'sky', string> = {
  emerald: 'bg-emerald-100/95 text-emerald-950 border-emerald-300',
  amber: 'bg-amber-100/95 text-amber-950 border-amber-300',
  rose: 'bg-rose-100/95 text-rose-950 border-rose-300',
  sky: 'bg-sky-100/95 text-sky-950 border-sky-300',
};

export function EcosystemDiorama25D({
  preset,
  displayKey,
  showBioticMask = false,
  hotspots = [],
  selectedHotspotId = null,
  onSelectHotspot,
  conditionBadge,
  captionText,
  className = '',
}: EcosystemDiorama25DProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, tx: 0, ty: 0 });

  const targetSrc = useMemo(
    () => assetUrl(resolveDioramaPath(preset, displayKey)),
    [preset, displayKey],
  );
  const bioticMaskSrc = useMemo(() => assetUrl(preset.assets.bioticMask), [preset]);

  // Smooth crossfade state between previous & current diorama image
  const [activeSrc, setActiveSrc] = useState(targetSrc);
  const [prevSrc, setPrevSrc] = useState<string | null>(null);
  const [fadingIn, setFadingIn] = useState(false);

  useEffect(() => {
    if (targetSrc === activeSrc) return;
    setPrevSrc(activeSrc);
    setActiveSrc(targetSrc);
    setFadingIn(true);
    const timer = window.setTimeout(() => {
      setPrevSrc(null);
      setFadingIn(false);
    }, 480);
    return () => window.clearTimeout(timer);
  }, [targetSrc, activeSrc]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2; // -1..1
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2; // -1..1
    setTilt({
      rx: -ny * 1.8,
      ry: nx * 2.2,
      tx: -nx * 10,
      ty: -ny * 7,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, tx: 0, ty: 0 });
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`relative w-full h-full overflow-hidden select-none bg-[#d8d3c6] ${className}`}
      style={{ perspective: '1200px' }}
    >
      {/* 2.5D Tilting Paper Diorama Plane */}
      <div
        className="absolute inset-0 transition-transform duration-200 ease-out will-change-transform"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translate3d(${tilt.tx}px, ${tilt.ty}px, 0) scale(1.04)`,
        }}
      >
        {prevSrc && (
          <img
            src={prevSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}

        <img
          src={activeSrc}
          alt={`Diorama ${preset.name} (${displayKey})`}
          draggable={false}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
            fadingIn ? 'opacity-100' : 'opacity-100'
          }`}
        />

        {/* Optional Biotic Segmentation Mask Overlay */}
        {showBioticMask && (
          <img
            src={bioticMaskSrc}
            alt="Sorotan Komponen Biotik"
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50 mix-blend-screen transition-opacity duration-300"
          />
        )}

        {/* Subtle warm paper vignette for readability */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-stone-950/35 via-transparent to-stone-950/15"
        />

        {/* Interactive Organism & Abiotic Badge Hotspots */}
        {hotspots.map((spot) => {
          const isSelected = selectedHotspotId === spot.id;
          return (
            <button
              key={spot.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectHotspot?.(spot.id);
              }}
              style={{
                left: `${spot.x}%`,
                top: `${spot.y}%`,
                transform: `translate(-50%, -50%) translate3d(${tilt.tx * 0.35}px, ${tilt.ty * 0.35}px, 0)`,
              }}
              className={`group absolute z-10 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-md transition-all cursor-pointer ${
                isSelected
                  ? 'bg-slate-900 text-white border-amber-300 ring-2 ring-amber-400/70 scale-105'
                  : spot.kind === 'abiotik'
                    ? 'bg-amber-50/92 text-amber-950 border-amber-300 hover:bg-white hover:scale-105'
                    : 'bg-white/92 text-slate-900 border-emerald-300 hover:bg-white hover:scale-105'
              }`}
              title={`${spot.label}${spot.sublabel ? ` — ${spot.sublabel}` : ''}`}
            >
              {spot.assetPath ? (
                <img
                  src={assetUrl(spot.assetPath)}
                  alt=""
                  className="h-5 w-5 rounded-full object-contain bg-stone-100/80 p-0.5 shrink-0"
                />
              ) : (
                <span
                  className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                    spot.kind === 'abiotik' ? 'bg-amber-500' : 'bg-emerald-600'
                  }`}
                />
              )}
              <span className="whitespace-nowrap">{spot.label}</span>
            </button>
          );
        })}
      </div>

      {/* Top-Center / Bottom-Left Condition Status Pill */}
      {(conditionBadge || showBioticMask) && (
        <div className="no-print pointer-events-none absolute top-18 left-3 z-20 flex flex-wrap items-center gap-2">
          {conditionBadge && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm backdrop-blur-md ${
                TONE_CLASSES[conditionBadge.tone]
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>{conditionBadge.label}</span>
            </div>
          )}
          {showBioticMask && (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-900/85 px-3 py-1.5 text-xs font-bold text-emerald-50 shadow-sm backdrop-blur-md">
              <Layers className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
              <span>Lapisan Biotik Disorot</span>
            </div>
          )}
        </div>
      )}

      {/* Subtle Bottom Caption Pill */}
      {captionText && (
        <div className="no-print pointer-events-none absolute bottom-3 left-3 z-20 max-w-md rounded-xl border border-white/40 bg-stone-950/70 px-3.5 py-2 text-xs text-stone-100 backdrop-blur-md shadow-lg">
          {captionText}
        </div>
      )}
    </div>
  );
}
