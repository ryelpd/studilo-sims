import { ChevronDown, Compass, Globe2, Layers, Map, Sparkles, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { QUICK_JUMP_REGIONS } from '../../data/nusalabData';
import type { ModuleId, RegionId } from '../../types/geography';

export interface TopNavBarProps {
  activeModule: ModuleId;
  onSelectModule: (mod: ModuleId) => void;
  activeRegion: RegionId | null;
  onQuickJumpRegion: (regionId: RegionId) => void;
}

const MODULES: { id: ModuleId; label: string; Icon: typeof Map }[] = [
  { id: 'peta', label: '1. Peta Indonesia', Icon: Map },
  { id: 'zamrud', label: '2. Zamrud Khatulistiwa', Icon: Sparkles },
  { id: 'bentang', label: '3. Bentang Alam', Icon: Layers },
  { id: 'masyarakat', label: '4. Aspek Kehidupan', Icon: Users },
];

export function TopNavBar({
  activeModule,
  onSelectModule,
  activeRegion,
  onQuickJumpRegion,
}: TopNavBarProps) {
  const [openJump, setOpenJump] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpenJump(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const currentRegion = QUICK_JUMP_REGIONS.find((r) => r.id === activeRegion);

  return (
    <nav className="no-print fixed top-3 left-3 z-30 flex flex-wrap items-center gap-1.5 max-w-[calc(100vw-320px)]">
      {/* Brand + Module Tabs Pill */}
      <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1.5">
        <div className="flex items-center gap-2 px-2.5 py-1 pr-3 border-r border-stone-300/70">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
            <Globe2 className="h-4 w-4" />
          </div>
          <div className="leading-tight hidden sm:block">
            <div className="text-xs font-bold tracking-tight text-slate-900">NusaLab 2D</div>
            <div className="text-[10px] font-medium text-slate-500">IPAS Kelas V SD</div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {MODULES.map(({ id, label, Icon }) => {
            const active = activeModule === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectModule(id)}
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-stone-200/70'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick-Jump Wilayah Dropdown */}
      <div ref={dropdownRef} className="relative">
        <button
          type="button"
          onClick={() => setOpenJump((v) => !v)}
          className="frosted-hud flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50/90 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Compass className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
          <span>{currentRegion ? currentRegion.label : 'Wilayah Nusantara'}</span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
        </button>

        {openJump && (
          <div className="absolute left-0 top-full mt-1.5 w-52 frosted-hud rounded-2xl p-1.5 z-40">
            <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Quick-Jump Wilayah
            </div>
            {QUICK_JUMP_REGIONS.map((region) => (
              <button
                key={region.id}
                type="button"
                onClick={() => {
                  onQuickJumpRegion(region.id);
                  setOpenJump(false);
                }}
                className={`w-full text-left rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between ${
                  activeRegion === region.id
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-800 hover:bg-stone-200/70'
                }`}
              >
                <span>{region.label}</span>
                <span className="text-[10px] opacity-75">→</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
