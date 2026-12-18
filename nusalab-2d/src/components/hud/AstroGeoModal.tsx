import { useEffect } from 'react';
import { Compass, Globe2, MapPin, X } from 'lucide-react';
import { ASSET_PATHS, assetUrl } from '../../data/nusalabData';
import { getAstronomicalVsGeographicComparison } from '../../engine/geoClimateEngine';

export interface AstroGeoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AstroGeoModal({ isOpen, onClose }: AstroGeoModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cmp = getAstronomicalVsGeographicComparison();

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="paper-torn-wrap relative w-full max-w-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <span
          aria-hidden="true"
          className="paper-tape pointer-events-none !absolute -top-2.5 left-1/2 -translate-x-1/2 h-4 w-20 -rotate-1 z-20"
        />
        <div className="paper-ring-holes paper-ruled paper-torn-bottom px-6 pb-7 max-h-[85vh] overflow-y-auto">
          <div className="flex items-start justify-between gap-4 border-b border-stone-300/70 pb-3">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Posisi Indonesia &amp; Legenda Peta
              </h2>
              <p className="text-xs font-medium text-slate-600">
                Perbandingan Letak Astronomis vs Letak Geografis (Anti-Miskonsepsi)
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-300 bg-white/90 p-2 text-slate-700 hover:bg-stone-100 cursor-pointer"
              aria-label="Tutup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Astronomis vs Geografis */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-amber-300/80 bg-amber-50/80 p-3.5 paper-grid">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                <Globe2 className="h-4 w-4 text-amber-700" />
                <span>{cmp.astronomical.title}</span>
              </div>
              <div className="mt-1 inline-block rounded-lg bg-amber-200/70 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                {cmp.astronomical.coords}
              </div>
              <p className="mt-2 text-xs text-slate-700 leading-relaxed">{cmp.astronomical.effect}</p>
              <ul className="mt-2 space-y-1 text-[11px] text-slate-700">
                {cmp.astronomical.highlights.map((h) => (
                  <li key={h}>• {h}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-emerald-300/80 bg-emerald-50/80 p-3.5 paper-grid">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                <Compass className="h-4 w-4 text-emerald-700" />
                <span>{cmp.geographic.title}</span>
              </div>
              <div className="mt-1 inline-block rounded-lg bg-emerald-200/70 px-2 py-0.5 text-[11px] font-bold text-emerald-950">
                Asia – Australia • Hindia – Pasifik
              </div>
              <p className="mt-2 text-xs text-slate-700 leading-relaxed">{cmp.geographic.effect}</p>
              <ul className="mt-2 space-y-1 text-[11px] text-slate-700">
                {cmp.geographic.highlights.map((h) => (
                  <li key={h}>• {h}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Legenda Unsur Peta */}
          <div className="mt-4 rounded-2xl border border-stone-300/80 bg-white/85 p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              <MapPin className="h-3.5 w-3.5 text-rose-600" />
              <span>Legenda Simbol Peta &amp; Hayati</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="flex items-center gap-2">
                <img
                  src={assetUrl(ASSET_PATHS.elemen.kompas)}
                  alt="Kompas 8 Arah"
                  className="h-8 w-8 object-contain"
                />
                <span className="font-semibold text-slate-800">Kompas 8 Arah</span>
              </div>
              <div className="flex items-center gap-2">
                <img
                  src={assetUrl(ASSET_PATHS.elemen.zamrud)}
                  alt="Zamrud Khatulistiwa"
                  className="h-8 w-8 object-contain"
                />
                <span className="font-semibold text-slate-800">Zamrud 0°</span>
              </div>
              <div className="flex items-center gap-2">
                <img
                  src={assetUrl(ASSET_PATHS.elemen.pinisi)}
                  alt="Jalur Maritim"
                  className="h-8 w-8 object-contain"
                />
                <span className="font-semibold text-slate-800">Jalur Pelayaran</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
