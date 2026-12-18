import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Globe2,
  Hammer,
  HeartHandshake,
  MapPin,
  Music2,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  assetUrl,
  CULTURAL_ITEMS,
  REGION_PRESETS,
} from '../../data/heritagePresets';
import { playInstrumentPreview, stopAllInstrumentAudio } from '../../engine/audioSynth';
import type {
  CulturalItem,
  HeritageCategory,
  MuseumLens,
  PresetRegionId,
} from '../../types/heritage';

interface MuseumCultureModuleProps {
  activeRegion: PresetRegionId;
  customRegionName: string;
  customCulture: CulturalItem[];
  onAddCustomCulture: (item: CulturalItem) => void;
  magnifierOn: boolean;
  muted: boolean;
  hudHidden: boolean;
}

type CategoryFilter = 'semua' | HeritageCategory;
type RegionFilter = 'semua' | Exclude<PresetRegionId, 'daerahku'>;

const LENSES: Array<{ id: Exclude<MuseumLens, 'bandingkan'>; label: string; icon: typeof Hammer }> = [
  { id: 'asal', label: 'Asal & Bahan', icon: Hammer },
  { id: 'makna', label: 'Makna & Kearifan', icon: HeartHandshake },
  { id: 'akulturasi', label: 'Akulturasi', icon: Globe2 },
];

export function MuseumCultureModule({
  customCulture,
  magnifierOn,
  muted,
  hudHidden,
}: MuseumCultureModuleProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('semua');
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('semua');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedId, setSelectedId] = useState<string>('cult_rumah_gadang');
  const [activeLens, setActiveLens] = useState<Exclude<MuseumLens, 'bandingkan'>>('asal');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [playingItemId, setPlayingItemId] = useState<string | null>(null);

  // Magnifier hover on specimen preview
  const [magPos, setMagPos] = useState({ px: 0, py: 0, x: 50, y: 50, inside: false });

  const allItems = useMemo(() => [...CULTURAL_ITEMS, ...customCulture], [customCulture]);

  const counts = useMemo(
    () => ({
      semua: allItems.length,
      benda: allItems.filter((i) => i.category === 'benda').length,
      tak_benda: allItems.filter((i) => i.category === 'tak_benda').length,
    }),
    [allItems]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (categoryFilter === 'benda' && item.category !== 'benda') return false;
      if (categoryFilter === 'tak_benda' && item.category !== 'tak_benda') return false;
      if (regionFilter !== 'semua' && item.regionId !== regionFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.regionLabel} ${item.shortDesc} ${item.lensMaknaKearifan}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allItems, categoryFilter, regionFilter, searchQuery]);

  const selectedItem = useMemo(() => {
    const found = allItems.find((i) => i.id === selectedId);
    return found ?? allItems[0];
  }, [allItems, selectedId]);

  const handlePlayAudio = (item: CulturalItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const inst = item.audioInstrument ?? 'gamelan';
    if (playingItemId === item.id) {
      stopAllInstrumentAudio();
      setPlayingItemId(null);
      return;
    }
    setPlayingItemId(item.id);
    playInstrumentPreview(inst, muted, () => setPlayingItemId(null));
  };

  const handleSelectCard = (item: CulturalItem) => {
    stopAllInstrumentAudio();
    setPlayingItemId(null);
    setSelectedId(item.id);
    setInspectorOpen(true);
  };

  return (
    <div className="relative h-full w-full overflow-hidden paper-desk select-none">
      {/* Main Full-Height Archival Paper Card Gallery Stage */}
      <div
        className={`h-full w-full flex flex-col pt-18 pb-4 px-3 sm:px-5 transition-[padding] duration-200 ${
          inspectorOpen && !hudHidden ? 'lg:pr-[352px]' : ''
        }`}
      >
        {/* Top Gallery Filter & Search Bar Card */}
        <div className="frosted-hud rounded-2xl p-2.5 sm:p-3 mb-3 space-y-2 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Category Tabs */}
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'semua', label: `Semua Budaya (${counts.semua})` },
                  { id: 'benda', label: `Benda (${counts.benda})` },
                  { id: 'tak_benda', label: `Tak Benda (${counts.tak_benda})` },
                ] as Array<{ id: CategoryFilter; label: string }>
              ).map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-white/80 text-slate-700 border border-slate-200 hover:bg-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="flex items-center gap-1.5 flex-1 sm:flex-initial justify-end">
              <div className="relative flex-1 sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari budaya / daerah..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-7 py-1.5 text-xs text-slate-800 outline-none focus:border-amber-700"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 6 Nusantara Island Region Filter Chips */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 lab-scroll">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pr-1 shrink-0">
              Wilayah:
            </span>
            <button
              type="button"
              onClick={() => setRegionFilter('semua')}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-all shrink-0 cursor-pointer ${
                regionFilter === 'semua'
                  ? 'bg-amber-800 text-amber-50'
                  : 'bg-slate-100 text-slate-600 hover:bg-white'
              }`}
            >
              Seluruh Nusantara
            </button>
            {REGION_PRESETS.map((reg) => {
              const active = regionFilter === reg.id;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => setRegionFilter(reg.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-all shrink-0 cursor-pointer ${
                    active
                      ? 'bg-amber-800 text-amber-50'
                      : 'bg-slate-100 text-slate-600 hover:bg-white'
                  }`}
                >
                  {reg.shortName}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content Area: Responsive Card Grid */}
        <div className="lab-scroll flex-1 overflow-y-auto pr-1 pb-4 space-y-3.5">
          {/* Tactile Nusantara Museum Card Grid */}
          {filteredItems.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[#fffdf9]/85 p-8 text-center">
              <p className="font-hand text-xl font-bold text-slate-800">
                Belum ada kartu budaya yang cocok dengan filter ini.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Coba ganti filter wilayah atau kata kunci pencarian.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {filteredItems.map((item) => {
                const isSelected = selectedItem.id === item.id;
                const isPlaying = playingItemId === item.id;

                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectCard(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectCard(item);
                      }
                    }}
                    className={`group relative flex flex-col rounded-2xl border bg-[#fffdf9] overflow-hidden transition-all duration-150 cursor-pointer text-left ${
                      isSelected
                        ? 'border-amber-700 ring-2 ring-amber-400/80 shadow-lg -translate-y-0.5'
                        : 'border-slate-200/90 shadow-xs hover:border-amber-400 hover:shadow-md hover:-translate-y-0.5'
                    }`}
                  >
                    {/* Card Top Paper-Craft Specimen Stage */}
                    <div className="relative h-36 sm:h-40 w-full bg-gradient-to-b from-[#f6f0e4] via-[#efe6d5] to-[#e4d7be] flex flex-col items-center justify-end px-3 pt-6 pb-3 overflow-hidden">
                      {/* Category Badge */}
                      <span
                        className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wide shadow-2xs ${
                          item.category === 'benda'
                            ? 'bg-amber-900/90 text-amber-50'
                            : 'bg-teal-800/90 text-teal-50'
                        }`}
                      >
                        {item.category === 'benda' ? 'Benda' : 'Tak Benda'}
                      </span>

                      {/* Selection Marker */}
                      {isSelected && (
                        <span className="absolute top-2 right-2 rounded-full bg-amber-600 px-2 py-0.5 text-[9px] font-bold text-white shadow-xs">
                          Dipilih
                        </span>
                      )}

                      {/* Audio Quick-Play Button on Musical/Performance Cards */}
                      {item.audioInstrument && !isSelected && (
                        <button
                          type="button"
                          onClick={(e) => handlePlayAudio(item, e)}
                          title={`Dengar instrumen ${item.audioInstrument}`}
                          aria-label={`Dengar bunyi ${item.name}`}
                          className={`absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full border shadow-xs transition-all cursor-pointer ${
                            isPlaying
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-white/80 bg-[#fffdf9]/90 text-amber-800 hover:bg-white'
                          }`}
                        >
                          {isPlaying ? (
                            <Volume2 className="h-3.5 w-3.5 animate-pulse" />
                          ) : (
                            <Music2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}

                      {/* Crisp Grounded 1K RGBA Cutout */}
                      <img
                        src={assetUrl(item.image)}
                        alt={item.name}
                        loading="lazy"
                        className="relative z-10 max-h-26 sm:max-h-28 w-auto max-w-[86%] object-contain drop-shadow-[0_8px_10px_rgba(40,28,14,0.22)] transition-transform duration-200 group-hover:scale-105"
                        draggable={false}
                      />
                      {/* Grounded Contact Shadow directly under Cutout */}
                      <div
                        className="h-2.5 w-28 rounded-full -mt-1.5 pointer-events-none"
                        style={{
                          background:
                            'radial-gradient(ellipse at center, rgba(46,32,14,0.34) 0%, rgba(46,32,14,0) 74%)',
                        }}
                      />
                    </div>

                    {/* Card Bottom Archival Copy */}
                    <div className="flex flex-1 flex-col p-3 gap-1">
                      <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-800">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{item.regionLabel}</span>
                      </div>
                      <h3 className="text-[15px] font-bold text-slate-900 leading-snug line-clamp-1">
                        {item.name}
                      </h3>
                      <p className="text-[11px] leading-relaxed text-slate-600 line-clamp-2">
                        {item.shortDesc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Magnifier Lens for Specimen Detail Inspection inside Inspector Preview */}
      {magnifierOn && magPos.inside && (
        <div
          className="pointer-events-none fixed z-50 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-amber-800 bg-[#fffdf9] shadow-2xl overflow-hidden ring-4 ring-amber-200/70 flex items-center justify-center"
          style={{ left: magPos.px, top: magPos.py }}
        >
          <img
            src={assetUrl(selectedItem.image)}
            alt=""
            className="h-56 w-56 object-contain"
            style={{
              transform: `scale(1.85) translate(${(50 - magPos.x) * 0.6}%, ${(50 - magPos.y) * 0.6}%)`,
            }}
          />
          <span className="absolute bottom-1.5 rounded-full bg-slate-900/80 px-2 py-0.5 text-[9px] font-bold text-amber-100">
            Detail 2.2&times;
          </span>
        </div>
      )}

      {/* Right Floating Inspector Card: Meja Penyelidikan */}
      {!hudHidden && (
        <aside className="no-print inspector-adaptive fixed top-18 right-3 z-25 flex flex-col items-end max-h-[calc(100vh-90px)]">
          {!inspectorOpen ? (
            <button
              type="button"
              onClick={() => setInspectorOpen(true)}
              className="frosted-hud touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Meja Penyelidikan</span>
            </button>
          ) : (
            <div className="notebook-sheet w-[330px] max-w-[calc(100vw-24px)] flex flex-col max-h-[calc(100vh-96px)]">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                <h2 className="text-base font-bold text-slate-900">Meja Penyelidikan Budaya</h2>
                <button
                  type="button"
                  onClick={() => setInspectorOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                  aria-label="Tutup panel museum"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="lab-scroll flex-1 overflow-y-auto px-4 py-3 space-y-3">
                {/* Selected Specimen Spotlight Card (supports Kaca Pembesar on hover) */}
                <div
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setMagPos({
                      px: e.clientX,
                      py: e.clientY,
                      x: ((e.clientX - rect.left) / rect.width) * 100,
                      y: ((e.clientY - rect.top) / rect.height) * 100,
                      inside: true,
                    });
                  }}
                  onMouseLeave={() => setMagPos((p) => ({ ...p, inside: false }))}
                  className={`relative rounded-xl border border-amber-900/15 bg-gradient-to-b from-[#f6f0e4] to-[#e6d9c2] p-3 flex flex-col items-center ${
                    magnifierOn ? 'cursor-none' : ''
                  }`}
                >
                  <img
                    src={assetUrl(selectedItem.image)}
                    alt={selectedItem.name}
                    className="h-32 w-auto max-w-[82%] object-contain drop-shadow-[0_10px_12px_rgba(38,26,12,0.24)]"
                    draggable={false}
                  />
                  <div
                    className="h-2.5 w-32 rounded-full -mt-1.5 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(ellipse at center, rgba(46,32,14,0.34) 0%, rgba(46,32,14,0) 75%)',
                    }}
                  />
                  <div className="mt-1.5 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <span className="rounded-full bg-[#fffdf9]/90 px-2 py-0.5 text-[9px] font-bold text-amber-900">
                        {selectedItem.category === 'benda' ? 'Budaya Benda' : 'Budaya Tak Benda'}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-600">
                        {selectedItem.regionLabel}
                      </span>
                    </div>
                    <h3 className="mt-0.5 text-lg font-bold text-slate-900 leading-tight">
                      {selectedItem.name}
                    </h3>
                  </div>

                  {selectedItem.audioInstrument && (
                    <button
                      type="button"
                      onClick={(e) => handlePlayAudio(selectedItem, e)}
                      className={`mt-2 flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold shadow-2xs transition-all cursor-pointer ${
                        playingItemId === selectedItem.id
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-amber-900/20 bg-[#fffdf9] text-slate-800 hover:bg-white'
                      }`}
                    >
                      {playingItemId === selectedItem.id ? (
                        <Volume2 className="h-3.5 w-3.5 animate-pulse" />
                      ) : (
                        <Music2 className="h-3.5 w-3.5 text-amber-700" />
                      )}
                      <span>
                        {playingItemId === selectedItem.id
                          ? 'Memainkan Bunyi...'
                          : `Dengar Irama ${selectedItem.audioInstrument.toUpperCase()}`}
                      </span>
                    </button>
                  )}
                </div>

                {/* 3-Lens Selector Grid */}
                <div className="grid grid-cols-3 gap-1.5">
                  {LENSES.map((lens) => {
                    const Icon = lens.icon;
                    const active = activeLens === lens.id;
                    return (
                      <button
                        key={lens.id}
                        type="button"
                        onClick={() => setActiveLens(lens.id)}
                        className={`touch-target flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[10px] font-bold text-center transition-all cursor-pointer ${
                          active
                            ? 'border-amber-700 bg-amber-100 text-amber-950'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="leading-tight">{lens.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Lens Content */}
                {activeLens === 'asal' && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                    <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">
                      Lensa Asal &amp; Bahan Alami
                    </div>
                    <p className="text-xs leading-relaxed text-slate-800">{selectedItem.lensAsalBahan}</p>
                    <p className="pt-1 text-[11px] text-slate-500 border-t border-slate-100">
                      {selectedItem.shortDesc}
                    </p>
                  </div>
                )}

                {activeLens === 'makna' && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1.5">
                    <div className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider">
                      Lensa Makna &amp; Kearifan Lokal
                    </div>
                    <p className="text-xs leading-relaxed text-slate-800">{selectedItem.lensMaknaKearifan}</p>
                  </div>
                )}

                {activeLens === 'akulturasi' && (
                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 space-y-1.5">
                    <div className="text-[11px] font-bold text-sky-900 uppercase tracking-wider">
                      Lensa Akulturasi &amp; Kebinekaan
                    </div>
                    <p className="text-xs leading-relaxed text-slate-800">{selectedItem.lensAkulturasi}</p>
                  </div>
                )}

                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-2.5 text-[11px] text-amber-950 flex items-start gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                  <span>
                    <strong>Manfaat Sekarang:</strong> {selectedItem.presentDayImpact}
                  </span>
                </div>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
