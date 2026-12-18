import { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPin,
  PlusCircle,
  Search,
  Sparkles,
  User,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  assetUrl,
  ERA_META,
  HISTORICAL_SITES,
  REGION_PRESETS,
} from '../../data/heritagePresets';
import type { HistoricalEra, HistoricalSite, PresetRegionId } from '../../types/heritage';

interface MapExplorerModuleProps {
  activeRegion: PresetRegionId;
  onSelectRegion: (region: PresetRegionId) => void;
  customRegionName: string;
  customSites: HistoricalSite[];
  onAddCustomSite: (site: HistoricalSite) => void;
  magnifierOn: boolean;
  hudHidden: boolean;
  resetToken: number;
}

const ERA_KEYS: HistoricalEra[] = ['kerajaan', 'kolonial', 'tradisional'];

export function MapExplorerModule({
  activeRegion,
  onSelectRegion,
  customRegionName,
  customSites,
  onAddCustomSite,
  magnifierOn,
  hudHidden,
}: MapExplorerModuleProps) {
  const [activeEras, setActiveEras] = useState<Record<HistoricalEra, boolean>>({
    kerajaan: true,
    kolonial: true,
    tradisional: true,
  });
  const [selectedSiteId, setSelectedSiteId] = useState<string>('site_candi_borobudur');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  // Pan & Zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number }>({
    active: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });

  // Magnifier & map box refs
  const stageRef = useRef<HTMLDivElement>(null);
  const mapBoxRef = useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number; px: number; py: number; inside: boolean }>({
    x: 50,
    y: 50,
    px: 0,
    py: 0,
    inside: false,
  });

  // Postcard form state ("Catat Peninggalan di Sekitarku")
  const [formName, setFormName] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formType, setFormType] = useState('Bangunan Bersejarah');
  const [formEra, setFormEra] = useState<HistoricalEra>('tradisional');
  const [formClue, setFormClue] = useState('');
  const [pinPos, setPinPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  const allSites = useMemo(() => [...HISTORICAL_SITES, ...customSites], [customSites]);

  const visibleSites = useMemo(() => {
    return allSites.filter((s) => {
      if (!activeEras[s.era]) return false;
      if (activeRegion === 'daerahku') return Boolean(s.isCustom);
      return !s.isCustom || s.regionId === activeRegion;
    });
  }, [allSites, activeEras, activeRegion]);

  const selectedSite = useMemo(() => {
    const exact = allSites.find((s) => s.id === selectedSiteId);
    if (exact && (activeRegion !== 'daerahku' || exact.isCustom)) return exact;
    if (activeRegion === 'daerahku') return customSites[0] ?? null;
    const regionSite = HISTORICAL_SITES.find((s) => s.regionId === activeRegion && activeEras[s.era]);
    return regionSite ?? HISTORICAL_SITES[0];
  }, [allSites, selectedSiteId, activeRegion, customSites, activeEras]);

  const activePreset = useMemo(
    () => REGION_PRESETS.find((r) => r.id === activeRegion) ?? REGION_PRESETS[1],
    [activeRegion]
  );

  const toggleEra = (era: HistoricalEra) => {
    setActiveEras((prev) => {
      const next = { ...prev, [era]: !prev[era] };
      if (!next.kerajaan && !next.kolonial && !next.tradisional) return prev;
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (showAddForm && mapBoxRef.current) {
      const rect = mapBoxRef.current.getBoundingClientRect();
      const nx = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
      const ny = Math.max(10, Math.min(90, ((e.clientY - rect.top) / rect.height) * 100));
      setPinPos({ x: Math.round(nx), y: Math.round(ny) });
      return;
    }
    // Keep fullscreen 100% map locked in place; only pan when zoomed in
    if (zoom <= 1) return;
    dragRef.current = {
      active: true,
      sx: e.clientX,
      sy: e.clientY,
      ox: pan.x,
      oy: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mapBoxRef.current) {
      const rect = mapBoxRef.current.getBoundingClientRect();
      setPointer({
        x: ((e.clientX - rect.left) / rect.width) * 100,
        y: ((e.clientY - rect.top) / rect.height) * 100,
        px: e.clientX,
        py: e.clientY,
        inside: true,
      });
    }
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.sx;
    const dy = e.clientY - dragRef.current.sy;
    const limit = 260 * zoom;
    setPan({
      x: Math.max(-limit, Math.min(limit, dragRef.current.ox + dx)),
      y: Math.max(-limit * 0.7, Math.min(limit * 0.7, dragRef.current.oy + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = e.deltaY > 0 ? -0.14 : 0.14;
    setZoom((z) => {
      const next = Number(Math.max(1, Math.min(2.2, z + delta)).toFixed(2));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleSubmitCustomSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    const newSite: HistoricalSite = {
      id: `custom_site_${Date.now()}`,
      name: formName.trim(),
      regionId: activeRegion,
      era: formEra,
      type: formType.trim() || 'Peninggalan Daerah',
      approxPeriod: 'Catatan Eksplorasi Siswa',
      heroOrFigure: 'Masyarakat & Tokoh Lokal Daerahku',
      historicalClue:
        formClue.trim() ||
        `Peninggalan sejarah di ${formLocation.trim() || customRegionName} yang menjadi bukti perjalanan sejarah daerahku.`,
      locationLabel: formLocation.trim() || customRegionName,
      x: pinPos.x,
      y: pinPos.y,
      isCustom: true,
    };
    onAddCustomSite(newSite);
    setSelectedSiteId(newSite.id);
    setFormName('');
    setFormLocation('');
    setFormClue('');
    setShowAddForm(false);
  };

  const mapBackdropUrl = assetUrl(
    activeRegion === 'daerahku' ? 'map/daerahku-paper-map.png' : 'map/nusantara-paper-map.png'
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#efe8da] select-none">
      {/* True Fullscreen 100vw x 100vh Interactive 2D Map Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          handlePointerUp();
          setPointer((p) => ({ ...p, inside: false }));
        }}
        onWheel={handleWheel}
        className={`relative h-full w-full flex items-center justify-center overflow-hidden ${
          showAddForm
            ? 'cursor-crosshair'
            : magnifierOn
              ? 'cursor-none'
              : zoom > 1
                ? 'cursor-grab active:cursor-grabbing'
                : 'cursor-default'
        }`}
      >
        <div
          ref={mapBoxRef}
          className="relative w-[max(100vw,calc(100vh*16/9))] h-[max(100vh,calc(100vw*9/16))] shrink-0 overflow-hidden transition-transform duration-150 ease-out"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          {activeRegion === 'daerahku' ? (
            /* Mode "Daerahku" — 1K Nano Banana 3 Paper-Craft Local Hometown Relief Map */
            <div className="relative h-full w-full bg-[#efe8da]">
              <img
                src={mapBackdropUrl}
                alt="Kanvas Peta Paper-Craft Daerahku"
                className="h-full w-full object-cover pointer-events-none"
                draggable={false}
              />
              {/* Crisp Archival Paper Cartouche Plaque */}
              <div className="pointer-events-none fixed top-18 left-4 z-15 max-w-[320px] rounded-xl border border-amber-900/25 bg-[#fffdf9]/92 px-3.5 py-2 shadow-md backdrop-blur-xs">
                <div className="text-[10px] font-bold uppercase tracking-widest text-amber-900">
                  Kanvas Peta Daerahku
                </div>
                <div className="text-sm font-bold text-slate-900 leading-snug">
                  {customRegionName}
                </div>
              </div>
              {customSites.length === 0 && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="rounded-2xl border-2 border-dashed border-amber-700/50 bg-[#fffdf9]/92 px-6 py-4 text-center shadow-lg max-w-md backdrop-blur-xs">
                    <p className="font-hand text-xl font-bold text-amber-900">
                      Ayo petakan peninggalan sejarah di daerahmu!
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Klik tombol <strong>&ldquo;Catat Peninggalan di Sekitarku&rdquo;</strong> di panel kanan untuk meletakkan 1–3 pin situs sejarah nyata dari kotamu.
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* 1K Nano Banana 3 Paper-Craft Relief Map of Nusantara */
            <div className="relative h-full w-full bg-[#e9e1cf]">
              <img
                src={mapBackdropUrl}
                alt="Peta Paper-Craft Kepulauan Nusantara"
                className="h-full w-full object-cover pointer-events-none"
                draggable={false}
              />
              {/* Subtle region highlight rings */}
              {REGION_PRESETS.map((reg) => {
                const isCurrent = reg.id === activeRegion;
                return (
                  <button
                    key={reg.id}
                    type="button"
                    onClick={() => onSelectRegion(reg.id)}
                    style={{ left: `${reg.mapX}%`, top: `${reg.mapY}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-amber-900/90 text-amber-50 shadow-md ring-4 ring-amber-400/50 scale-105 z-10'
                        : 'bg-[#fffdf9]/80 text-slate-700 border border-slate-300/80 hover:bg-white hover:scale-105'
                    }`}
                  >
                    {reg.shortName}
                  </button>
                );
              })}
            </div>
          )}

          {/* Interactive Historical Site Pins */}
          {visibleSites.map((site) => {
            const meta = ERA_META[site.era];
            const isSelected = selectedSite?.id === site.id;
            const isSameRegion = activeRegion === 'daerahku' || site.regionId === activeRegion;
            const showExpandedLabel = isSelected || site.isCustom || (isSameRegion && zoom >= 1.15);
            return (
              <button
                key={site.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedSiteId(site.id);
                  setInspectorOpen(true);
                  if (site.regionId !== 'daerahku' && activeRegion !== 'daerahku') {
                    onSelectRegion(site.regionId);
                  }
                }}
                style={{ left: `${site.x}%`, top: `${site.y}%` }}
                title={`${site.name} (${meta.shortLabel})`}
                className={`group absolute -translate-x-1/2 -translate-y-full transition-all cursor-pointer ${
                  isSelected ? 'z-25 scale-110' : isSameRegion ? 'z-15 hover:z-25 hover:scale-110' : 'z-10 opacity-85 hover:opacity-100 hover:z-20'
                }`}
              >
                <div className="relative flex flex-col items-center">
                  {showExpandedLabel && (
                    <span
                      className="pointer-events-none mb-1 whitespace-nowrap rounded-full border border-white/80 px-2 py-0.5 text-[10px] font-bold shadow-md"
                      style={{ backgroundColor: site.isCustom ? '#be123c' : meta.color, color: '#ffffff' }}
                    >
                      {site.isCustom ? `★ ${site.name}` : site.name}
                    </span>
                  )}
                  <div
                    className={`flex items-center justify-center rounded-full border-2 p-1 shadow-md transition-all ${
                      isSelected ? 'border-slate-900 ring-3 ring-amber-300/80 scale-110' : 'border-white'
                    }`}
                    style={{ backgroundColor: site.isCustom ? '#be123c' : meta.color, color: '#ffffff' }}
                  >
                    <MapPin className="h-3 w-3 shrink-0" />
                  </div>
                </div>
                <div
                  className="mx-auto h-1.5 w-0.5"
                  style={{ backgroundColor: site.isCustom ? '#be123c' : meta.color }}
                />
              </button>
            );
          })}

          {/* Pending placement marker when student is adding a custom site */}
          {showAddForm && (
            <div
              style={{ left: `${pinPos.x}%`, top: `${pinPos.y}%` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-30 animate-bounce"
            >
              <div className="rounded-full border-2 border-white bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg">
                Lokasi Pin Baru
              </div>
            </div>
          )}
        </div>

        {/* Live Brass Magnifying Glass Lens ("Kaca Pembesar Sejarah") */}
        {magnifierOn && pointer.inside && (
          <div
            className="pointer-events-none fixed z-40 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-amber-800 bg-[#f6f1e4] shadow-2xl overflow-hidden ring-4 ring-amber-200/70"
            style={{
              left: pointer.px,
              top: pointer.py,
              backgroundImage: `url("${mapBackdropUrl}")`,
              backgroundSize: '240% 240%',
              backgroundPosition: `${pointer.x}% ${pointer.y}%`,
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-white/25 via-transparent to-amber-900/15" />
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-bold text-amber-100 whitespace-nowrap">
              Kaca Pembesar 2.2&times;
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Left Mini Zoom Controls */}
      {!hudHidden && (
        <div className="no-print fixed bottom-4 left-4 z-25 flex items-center gap-1 frosted-hud rounded-xl p-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Number(Math.max(0.95, z - 0.2).toFixed(2)))}
            className="touch-target flex items-center justify-center rounded-lg px-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
            title="Perkecil Peta"
            aria-label="Perkecil Peta"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="px-1.5 text-xs font-bold text-slate-700 font-mono-tech">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Number(Math.min(2.2, z + 0.2).toFixed(2)))}
            className="touch-target flex items-center justify-center rounded-lg px-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
            title="Perbesar Peta"
            aria-label="Perbesar Peta"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-50 cursor-pointer"
            >
              Pas Layar
            </button>
          )}
        </div>
      )}

      {/* Bottom-Center Floating Dock: 3 Historical Era Filters */}
      {!hudHidden && (
        <div className="no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-25 frosted-hud flex items-center gap-1.5 rounded-2xl p-1.5 max-w-[92vw] overflow-x-auto">
          <span className="hidden sm:inline pl-2 pr-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">
            Filter Era:
          </span>
          {ERA_KEYS.map((era) => {
            const meta = ERA_META[era];
            const active = activeEras[era];
            return (
              <button
                key={era}
                type="button"
                onClick={() => toggleEra(era)}
                className={`touch-target flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'shadow-xs ring-1 ring-inset ring-black/10'
                    : 'bg-slate-100/80 text-slate-400 hover:text-slate-600'
                }`}
                style={active ? { backgroundColor: meta.bg, color: meta.color } : undefined}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: active ? meta.color : '#a3a09a' }}
                />
                {meta.shortLabel}
              </button>
            );
          })}

          {/* Pending placement marker when student is adding a custom site */}
          {showAddForm && (
            <div
              style={{ left: `${pinPos.x}%`, top: `${pinPos.y}%` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-30 animate-bounce"
            >
              <div className="rounded-full border-2 border-white bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg">
                Lokasi Pin Baru
              </div>
            </div>
          )}
        </div>
      )}

      {/* Right Floating Inspector Card (On-Demand & Collapsible, max 330px) */}
      {!hudHidden && (
        <aside className="no-print inspector-adaptive fixed top-18 right-3 z-25 flex flex-col items-end max-h-[calc(100vh-148px)]">
          {!inspectorOpen ? (
            <button
              type="button"
              onClick={() => setInspectorOpen(true)}
              className="frosted-hud touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Kartu Bukti Sejarah</span>
            </button>
          ) : (
            <div className="notebook-sheet w-[326px] max-w-[calc(100vw-24px)] flex flex-col max-h-[calc(100vh-154px)]">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <Search className="h-4 w-4 text-amber-700" />
                  <h2 className="text-base font-bold text-slate-900">
                    {showAddForm ? 'Catat Peninggalan Sekitarku' : 'Kaca Pembesar Sejarah'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectorOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                  title="Tutup panel"
                  aria-label="Tutup panel inspeksi"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="lab-scroll flex-1 overflow-y-auto px-4 py-3 space-y-3">
                {showAddForm ? (
                  <form onSubmit={handleSubmitCustomSite} className="space-y-2.5">
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                      <strong>Tips:</strong> Klik titik mana saja pada peta di sebelah kiri untuk memilih posisi pin situsmu ({pinPos.x}%, {pinPos.y}%).
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Nama Peninggalan / Tempat Bersejarah *
                      </label>
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        placeholder="Mis. Masjid Agung, Candi Singosari, Jembatan Tua"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-amber-700"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Lokasi (Kecamatan / Kota)
                      </label>
                      <input
                        type="text"
                        value={formLocation}
                        onChange={(e) => setFormLocation(e.target.value)}
                        placeholder={customRegionName}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-amber-700"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Bentuk Peninggalan</label>
                        <select
                          value={formType}
                          onChange={(e) => setFormType(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs outline-none"
                        >
                          <option>Bangunan Bersejarah</option>
                          <option>Candi / Prasasti</option>
                          <option>Monumen Perjuangan</option>
                          <option>Kampung Adat / Pasar</option>
                          <option>Benda Pusaka / Dokumen</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Era Sejarah</label>
                        <select
                          value={formEra}
                          onChange={(e) => setFormEra(e.target.value as HistoricalEra)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs outline-none"
                        >
                          <option value="kerajaan">Kerajaan Nusantara</option>
                          <option value="kolonial">Kolonial &amp; Perjuangan</option>
                          <option value="tradisional">Kearifan Adat</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Petunjuk / Cerita Sejarah Singkat
                      </label>
                      <textarea
                        rows={3}
                        value={formClue}
                        onChange={(e) => setFormClue(e.target.value)}
                        placeholder="Apa peristiwa penting atau fungsi tempat ini bagi warga daerahmu?"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-amber-700"
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        className="touch-target flex-1 rounded-xl bg-amber-700 px-3 py-2 text-xs font-bold text-white hover:bg-amber-800 cursor-pointer"
                      >
                        Simpan Pin ke Peta
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddForm(false)}
                        className="touch-target rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                ) : selectedSite ? (
                  <>
                    {/* Mini Paper-Craft Diorama Preview */}
                    {activeRegion !== 'daerahku' && (
                      <div className="relative h-32 w-full overflow-hidden rounded-xl border border-slate-200 bg-amber-50">
                        <img
                          src={assetUrl(activePreset.dioramaBg)}
                          alt={activePreset.name}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-1.5 left-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-[10px] font-bold text-amber-100">
                          Diorama {activePreset.name}
                        </span>
                      </div>
                    )}

                    {/* Site Metadata Card */}
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{
                            color: ERA_META[selectedSite.era].color,
                            backgroundColor: ERA_META[selectedSite.era].bg,
                          }}
                        >
                          {ERA_META[selectedSite.era].label}
                        </span>
                        {selectedSite.isCustom && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                            ★ Daerahku
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 leading-snug">{selectedSite.name}</h3>
                      <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1 mt-0.5">
                        <Compass className="h-3.5 w-3.5 text-amber-700" />
                        {selectedSite.locationLabel}
                      </p>
                    </div>

                    <div className="space-y-2 rounded-xl border border-slate-200/80 bg-white p-3 text-xs">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Bentuk Peninggalan
                        </span>
                        <p className="font-semibold text-slate-800">{selectedSite.type}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Perkiraan Waktu
                        </span>
                        <p className="font-medium text-slate-700">{selectedSite.approxPeriod}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                          <User className="h-3 w-3" /> Tokoh / Pahlawan Terkait
                        </span>
                        <p className="font-medium text-slate-700">{selectedSite.heroOrFigure}</p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-amber-200/90 bg-amber-50/75 p-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900 mb-1">
                        <Sparkles className="h-3.5 w-3.5" />
                        Petunjuk Sejarah
                      </div>
                      <p className="text-xs leading-relaxed text-slate-800">{selectedSite.historicalClue}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAddForm(true)}
                      className="touch-target w-full flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <PlusCircle className="h-4 w-4 text-amber-300" />
                      Catat Peninggalan di Sekitarku
                    </button>
                  </>
                ) : (
                  <div className="space-y-3 text-center py-4">
                    <p className="text-xs text-slate-600">
                      Kanvas <strong>Mode Daerahku</strong> masih kosong. Yuk catat peninggalan sejarah nyata dari daerah tempat tinggalmu!
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(true)}
                      className="touch-target w-full flex items-center justify-center gap-1.5 rounded-xl bg-amber-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-amber-800 cursor-pointer"
                    >
                      <PlusCircle className="h-4 w-4" />
                      Catat Peninggalan di Sekitarku
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
