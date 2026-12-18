import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, Clock, Compass, Landmark, MapPin, Star } from 'lucide-react';
import { REGION_PRESETS } from '../../data/heritagePresets';
import type { ModuleId, PresetRegionId } from '../../types/heritage';

interface TopLeftNavProps {
  activeModule: ModuleId;
  onSelectModule: (mod: ModuleId) => void;
  activeRegion: PresetRegionId;
  onSelectRegion: (region: PresetRegionId) => void;
}

const MODULES: Array<{ id: ModuleId; label: string; short: string; icon: typeof Compass }> = [
  { id: 'peta', label: 'Peta Sejarah', short: 'Peta', icon: Compass },
  { id: 'museum', label: 'Museum Budaya', short: 'Museum', icon: Landmark },
  { id: 'lorong', label: 'Dulu vs Kini', short: 'Dulu–Kini', icon: Clock },
  { id: 'studio', label: 'Cerita Pelestarian', short: 'Cerita', icon: BookOpen },
];

export function TopLeftNav({
  activeModule,
  onSelectModule,
  activeRegion,
  onSelectRegion,
}: TopLeftNavProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const currentRegionLabel =
    activeRegion === 'daerahku'
      ? 'Mode Daerahku'
      : REGION_PRESETS.find((r) => r.id === activeRegion)?.name ?? 'Jawa';

  return (
    <div className="no-print fixed top-3 left-3 z-30 flex flex-wrap items-center gap-2 max-w-[calc(100vw-270px)]">
      {/* Main 4-Module Pill */}
      <nav
        aria-label="Navigasi Modul JejakDaerah 2D"
        className="frosted-hud flex items-center gap-1 rounded-xl p-1"
      >
        <div className="hidden xl:flex items-center gap-1.5 pl-2.5 pr-2 border-r border-slate-200/80">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-700 text-amber-50 font-hand font-bold text-sm shadow-xs">
            JD
          </span>
          <div className="leading-tight">
            <div className="text-[13px] font-bold tracking-tight text-slate-900">JejakDaerah 2D</div>
            <div className="text-[10px] font-medium text-slate-500">IPAS Kelas V SD</div>
          </div>
        </div>

        <div className="flex items-center gap-0.5">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            const active = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectModule(mod.id)}
                className={`touch-target flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline whitespace-nowrap">{mod.label}</span>
                <span className="md:hidden whitespace-nowrap">{mod.short}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Custom Paper UI/UX Nusantara Region / Mode Daerahku Dropdown */}
      <div ref={dropdownRef} className="relative">
        <button
          type="button"
          onClick={() => setDropdownOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={dropdownOpen}
          aria-label="Pilih Wilayah Nusantara atau Mode Daerahku"
          className="frosted-hud touch-target flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white transition-all cursor-pointer"
        >
          {activeRegion === 'daerahku' ? (
            <Star className="h-4 w-4 text-rose-600 fill-rose-500 shrink-0" />
          ) : (
            <MapPin className="h-4 w-4 text-amber-700 shrink-0" />
          )}
          <span className="whitespace-nowrap">{currentRegionLabel}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-150 ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {dropdownOpen && (
          <div
            role="listbox"
            aria-label="Daftar Wilayah Nusantara"
            className="frosted-hud absolute left-0 top-full mt-1.5 w-64 rounded-xl p-1.5 shadow-xl z-50 border border-slate-200/90"
          >
            <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              6 Preset Wilayah Nusantara
            </div>
            <div className="space-y-0.5">
              {REGION_PRESETS.map((r) => {
                const selected = activeRegion === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onSelectRegion(r.id);
                      setDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-amber-100/90 text-amber-950 font-bold'
                        : 'text-slate-700 hover:bg-slate-100/80 font-semibold'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{r.name}</div>
                      <div className="text-[10px] font-normal text-slate-500 truncate">{r.subtitle}</div>
                    </div>
                    {selected && <Check className="h-3.5 w-3.5 text-amber-800 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="my-1.5 border-t border-slate-200/80" />
            <div className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Eksplorasi Lokal
            </div>
            <button
              type="button"
              role="option"
              aria-selected={activeRegion === 'daerahku'}
              onClick={() => {
                onSelectRegion('daerahku');
                setDropdownOpen(false);
              }}
              className={`mt-0.5 w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                activeRegion === 'daerahku'
                  ? 'bg-rose-100/90 text-rose-950 font-bold'
                  : 'text-slate-700 hover:bg-rose-50/70 font-semibold'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5 text-rose-600 fill-rose-500 shrink-0" />
                <span>Mode Daerahku</span>
              </div>
              {activeRegion === 'daerahku' && <Check className="h-3.5 w-3.5 text-rose-700 shrink-0" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
