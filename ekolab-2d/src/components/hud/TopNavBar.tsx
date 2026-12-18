import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Fish,
  GitBranch,
  Layers,
  LayoutGrid,
  Leaf,
  Sprout,
  Trees,
  Waves,
  Zap,
} from 'lucide-react';
import { ECOSYSTEM_LIST } from '../../data/ecosystemData';
import type { EcosystemId, ModuleId } from '../../types/ecosystem';

export interface TopNavBarProps {
  activeModule: ModuleId;
  onSelectModule: (mod: ModuleId) => void;
  activeEcosystem: EcosystemId;
  onSelectEcosystem: (eco: EcosystemId) => void;
}

const MODULES: Array<{
  id: ModuleId;
  label: string;
  short: string;
  icon: typeof Leaf;
}> = [
  { id: 'ekosistem', label: '1. Ekosistem & Abiotik', short: '1. Ekosistem', icon: Layers },
  { id: 'jaring', label: '2. Jaring Makanan', short: '2. Jaring', icon: GitBranch },
  { id: 'energi', label: '3. Aliran Energi 10%', short: '3. Energi 10%', icon: Zap },
  { id: 'bagan', label: '4. Bagan & Piramida', short: '4. Bagan', icon: LayoutGrid },
];

function EcosystemIcon({ id, className }: { id: EcosystemId; className?: string }) {
  switch (id) {
    case 'sawah':
      return <Sprout className={className} />;
    case 'hutan':
      return <Trees className={className} />;
    case 'sungai':
      return <Waves className={className} />;
    case 'karang':
      return <Fish className={className} />;
  }
}

export function TopNavBar({
  activeModule,
  onSelectModule,
  activeEcosystem,
  onSelectEcosystem,
}: TopNavBarProps) {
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

  const currentEcosystem =
    ECOSYSTEM_LIST.find((e) => e.id === activeEcosystem) ?? ECOSYSTEM_LIST[0];

  return (
    <div className="no-print fixed top-3 left-3 z-30 flex flex-wrap items-center gap-2 max-w-[calc(100vw-290px)]">
      {/* Main 4-Module Pill */}
      <nav
        aria-label="Navigasi Modul EkoLab 2D"
        className="frosted-hud flex items-center gap-1 rounded-xl p-1"
      >
        <div className="hidden xl:flex items-center gap-1.5 pl-2.5 pr-2.5 border-r border-slate-200/80">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-700 text-emerald-50 font-hand font-bold text-sm shadow-xs">
            <Leaf className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <div className="text-[13px] font-bold tracking-tight text-slate-900">EkoLab 2D</div>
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
                <span className="hidden lg:inline whitespace-nowrap">{mod.label}</span>
                <span className="lg:hidden whitespace-nowrap">{mod.short}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Ecosystem Selector Dropdown */}
      <div ref={dropdownRef} className="relative">
        <button
          type="button"
          onClick={() => setDropdownOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={dropdownOpen}
          aria-label="Pilih Ekosistem Nusantara"
          className="frosted-hud touch-target flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white transition-all cursor-pointer"
        >
          <span
            className="inline-flex h-5 w-5 items-center justify-center rounded-md shrink-0"
            style={{
              backgroundColor: currentEcosystem.badgeBg,
              color: currentEcosystem.accentColor,
            }}
          >
            <EcosystemIcon id={currentEcosystem.id} className="h-3.5 w-3.5" />
          </span>
          <span className="whitespace-nowrap">{currentEcosystem.shortName}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-150 ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {dropdownOpen && (
          <div
            role="listbox"
            aria-label="Daftar Ekosistem Nusantara"
            className="frosted-hud absolute left-0 top-full mt-1.5 w-72 rounded-xl p-1.5 shadow-xl z-50 border border-slate-200/90"
          >
            <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              4 Ekosistem Nusantara
            </div>
            <div className="space-y-0.5">
              {ECOSYSTEM_LIST.map((eco) => {
                const selected = activeEcosystem === eco.id;
                return (
                  <button
                    key={eco.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onSelectEcosystem(eco.id);
                      setDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-emerald-50 text-emerald-950 font-bold border border-emerald-200/70'
                        : 'text-slate-700 hover:bg-slate-100/80 font-semibold'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg shrink-0"
                        style={{
                          backgroundColor: eco.badgeBg,
                          color: eco.accentColor,
                        }}
                      >
                        <EcosystemIcon id={eco.id} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate">{eco.shortName}</div>
                        <div className="text-[10px] font-normal text-slate-500 truncate">
                          {eco.subtitle}
                        </div>
                      </div>
                    </div>
                    {selected && <Check className="h-4 w-4 text-emerald-700 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
