import { useState } from 'react';
import { ChevronLeft, ChevronRight, Globe2, Layers, Map, MapPin } from 'lucide-react';
import { NEIGHBOR_PINS, QUICK_JUMP_REGIONS } from '../../data/nusalabData';
import type { MapLayerId, NeighborPin, RegionId } from '../../types/geography';
import { LeafletNusaMap } from '../map/LeafletNusaMap';
import { PlanetGlobeView } from '../map/PlanetGlobeView';

export interface MapCrossroadModuleProps {
  activeRegion: RegionId | null;
  jumpSeq: number;
  focusMode: boolean;
}

const LAYER_LABELS: { id: MapLayerId; title: string; desc: string }[] = [
  {
    id: 'benua_samudra',
    title: 'Benua & Samudra (Posisi Silang)',
    desc: 'Asia, Australia, Samudra Hindia & Pasifik',
  },
  {
    id: 'maritim_agraris',
    title: 'Wilayah Maritim 2/3 & Agraris 1/3',
    desc: 'Perbandingan luas lautan vs daratan pulau',
  },
  {
    id: 'batas_wilayah',
    title: 'Batas Darat & Laut (10 Negara)',
    desc: 'Ketuk pin negara tetangga di peta',
  },
  {
    id: 'konvensional_digital',
    title: 'Unsur Peta Konvensional',
    desc: 'Judul, Kompas 8 Arah & Skala Garis',
  },
];

export function MapCrossroadModule({
  activeRegion,
  jumpSeq,
  focusMode,
}: MapCrossroadModuleProps) {
  const [viewMode, setViewMode] = useState<'leaflet' | 'planet'>('leaflet');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selectedPin, setSelectedPin] = useState<NeighborPin | null>(NEIGHBOR_PINS[0]);
  const [activeLayers, setActiveLayers] = useState<Record<MapLayerId, boolean>>({
    benua_samudra: true,
    maritim_agraris: false,
    batas_wilayah: true,
    konvensional_digital: true,
  });

  const toggleLayer = (id: MapLayerId) => {
    setActiveLayers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const regionObj = QUICK_JUMP_REGIONS.find((r) => r.id === activeRegion);

  if (viewMode === 'planet') {
    return (
      <PlanetGlobeView
        focusMode={focusMode}
        onSwitchToMap={() => setViewMode('leaflet')}
      />
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      <LeafletNusaMap
        activeLayers={activeLayers}
        jumpRegion={activeRegion}
        jumpSeq={jumpSeq}
        selectedPinId={selectedPin?.id ?? null}
        onSelectNeighbor={setSelectedPin}
      />

      {/* Right Collapsible Paper Drawer */}
      {!focusMode && (
        <div className="no-print fixed top-18 right-3 z-25 flex items-start gap-1.5">
          {!drawerOpen ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="frosted-hud flex items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white cursor-pointer"
              title="Buka Panel Layer Peta"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Layer Peta</span>
            </button>
          ) : (
            <div className="paper-torn-wrap w-72 sm:w-80">
              <div className="paper-ring-holes paper-ruled paper-torn-bottom px-4 pb-5 max-h-[calc(100vh-140px)] overflow-y-auto">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-300/70">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      Modul 1 • Observasi Peta
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 leading-tight">
                      Layer Posisi Silang
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="rounded-lg p-1 text-slate-500 hover:bg-stone-200/70 cursor-pointer"
                    aria-label="Kecilkan panel"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* 4 Map Layer Toggles */}
                <div className="mt-2.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <Layers className="h-3.5 w-3.5 text-emerald-700" />
                    <span>4 Layer Pengamatan</span>
                  </div>
                  {LAYER_LABELS.map((layer) => {
                    const checked = activeLayers[layer.id];
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        onClick={() => toggleLayer(layer.id)}
                        className={`w-full text-left rounded-xl border px-2.5 py-2 transition-colors cursor-pointer ${
                          checked
                            ? 'border-emerald-500 bg-emerald-50/90 text-emerald-950'
                            : 'border-stone-300 bg-white/80 text-slate-700 hover:bg-stone-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{layer.title}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              checked
                                ? 'bg-emerald-700 text-white'
                                : 'bg-stone-200 text-slate-600'
                            }`}
                          >
                            {checked ? 'Aktif' : 'Mati'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">{layer.desc}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Neighbor Country Card */}
                {selectedPin && (
                  <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50/90 p-2.5 paper-grid">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <MapPin className="h-3.5 w-3.5 text-rose-600" />
                        <span>{selectedPin.name}</span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          selectedPin.borderType === 'darat'
                            ? 'bg-emerald-700 text-white'
                            : 'bg-sky-700 text-white'
                        }`}
                      >
                        Batas {selectedPin.borderType === 'darat' ? 'Darat' : 'Laut'}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-amber-900 mt-0.5">
                      {selectedPin.direction}
                    </div>
                    <p className="text-[11px] text-slate-700 mt-1 leading-relaxed">
                      {selectedPin.note}
                    </p>
                  </div>
                )}

                {/* Conventional vs Digital Map Comparison Card */}
                {activeLayers.konvensional_digital && (
                  <div className="mt-2.5 rounded-xl border border-sky-300 bg-sky-50/90 p-2.5">
                    <div className="text-[11px] font-bold text-sky-950">
                      Peta Konvensional vs Digital
                    </div>
                    <p className="text-[11px] text-slate-700 mt-0.5 leading-relaxed">
                      <strong>Konvensional:</strong> judul, kompas 8 arah, skala garis, &amp; garis lintang-bujur.{' '}
                      <strong>Digital:</strong> ditambah zoom, geser, &amp; pin interaktif langsung.
                    </p>
                  </div>
                )}

                {/* Quick-Jump Region Fact */}
                {regionObj && (
                  <div className="mt-2.5 rounded-xl border border-stone-300 bg-white/85 p-2.5">
                    <div className="text-[11px] font-bold text-emerald-900">
                      Fokus Wilayah: {regionObj.label}
                    </div>
                    <p className="text-[11px] text-slate-700 mt-0.5 leading-relaxed">
                      {regionObj.highlightFact}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Mode Dock: Leaflet Map vs Planet Bumi 3D */}
      {!focusMode && (
        <div className="no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-25 frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <button
            type="button"
            onClick={() => setViewMode('leaflet')}
            className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Map className="h-3.5 w-3.5" />
            <span>Peta Posisi Silang (Leaflet)</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('planet')}
            className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
          >
            <Globe2 className="h-3.5 w-3.5 text-emerald-700" />
            <span>Planet Bumi 3D (Khatulistiwa 0°)</span>
          </button>
        </div>
      )}
    </div>
  );
}
