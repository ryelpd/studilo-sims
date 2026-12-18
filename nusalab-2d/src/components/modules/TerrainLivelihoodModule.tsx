import { useState } from 'react';
import { ArrowLeftRight, Briefcase, ChevronLeft, ChevronRight, Layers, Map, MapPin, Wrench } from 'lucide-react';
import { assetUrl, TERRAIN_ZONES } from '../../data/nusalabData';
import { compareTwoTerrains } from '../../engine/terrainEngine';
import type { TerrainId } from '../../types/geography';
import { LeafletNusaMap } from '../map/LeafletNusaMap';

export interface TerrainLivelihoodModuleProps {
  focusMode: boolean;
}

type BentangSubTab = 'jelajah' | 'bandingkan';

export function TerrainLivelihoodModule({ focusMode }: TerrainLivelihoodModuleProps) {
  const [subTab, setSubTab] = useState<BentangSubTab>('jelajah');
  const [selectedId, setSelectedId] = useState<TerrainId>('pesisir_laut');
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [leftCompareId, setLeftCompareId] = useState<TerrainId>('pesisir_laut');
  const [rightCompareId, setRightCompareId] = useState<TerrainId>('dataran_tinggi');
  const [drawerOpen, setDrawerOpen] = useState(true);

  const activeZone = TERRAIN_ZONES.find((z) => z.id === selectedId) ?? TERRAIN_ZONES[0];
  const comparison = compareTwoTerrains(leftCompareId, rightCompareId);

  return (
    <div className="relative w-full h-full overflow-hidden paper-desk">
      {subTab === 'jelajah' ? (
        <>
          {/* Fullscreen Cross-Section Terrain Diorama or Interactive 5-Zone Map */}
          <div className="relative w-full h-full overflow-hidden">
            {showMapPicker ? (
              <LeafletNusaMap
                terrainZones={TERRAIN_ZONES}
                selectedTerrainId={selectedId}
                onSelectTerrain={(zone) => {
                  setSelectedId(zone.id);
                  setShowMapPicker(false);
                }}
              />
            ) : (
              <>
                <img
                  src={assetUrl(activeZone.dioramaPath)}
                  alt={activeZone.name}
                  className="h-full w-full object-cover select-none"
                  draggable={false}
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-stone-950/35 via-transparent to-stone-950/15" />
              </>
            )}

            {/* Top-Left Map Toggle + 5 Terrain Zone Selector Pills */}
            {!focusMode && (
              <div className="no-print fixed top-18 left-3 z-25 flex flex-wrap gap-1.5 max-w-[calc(100vw-360px)]">
                <button
                  type="button"
                  onClick={() => setShowMapPicker((v) => !v)}
                  className={`flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold shadow-sm transition-all cursor-pointer ${
                    showMapPicker
                      ? 'border-emerald-600 bg-emerald-700 text-white'
                      : 'border-stone-300 bg-[#FFFDF8]/95 text-emerald-900 hover:bg-white'
                  }`}
                >
                  <Map className="h-3.5 w-3.5 shrink-0" />
                  <span>{showMapPicker ? 'Lihat Diorama' : 'Pilih di Peta'}</span>
                </button>
                {TERRAIN_ZONES.map((zone) => {
                  const active = zone.id === activeZone.id;
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(zone.id);
                        setShowMapPicker(false);
                      }}
                      className={`flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold shadow-sm transition-all cursor-pointer ${
                        active
                          ? 'border-amber-500 bg-slate-900 text-white scale-105'
                          : 'border-stone-300 bg-[#FFFDF8]/92 text-slate-800 hover:bg-white'
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span>{zone.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Collapsible Paper Drawer */}
          {!focusMode && (
            <div className="no-print fixed top-18 right-3 z-25 flex items-start gap-1.5">
              {!drawerOpen ? (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="frosted-hud flex items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Profil Wilayah</span>
                </button>
              ) : (
                <div className="paper-torn-wrap w-72 sm:w-84">
                  <div className="paper-ring-holes paper-ruled paper-torn-bottom px-4 pb-5 max-h-[calc(100vh-140px)] overflow-y-auto">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-300/70">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                          Modul 3 • Bentang Alam
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 leading-tight">
                          {activeZone.shortLabel}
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

                    {/* Profession Cutout + Examples */}
                    <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-stone-300 bg-white/85 p-2.5">
                      <img
                        src={assetUrl(activeZone.professionCutoutPath)}
                        alt={activeZone.shortLabel}
                        className="h-14 w-14 object-contain shrink-0"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">{activeZone.name}</div>
                        <div className="text-[11px] text-emerald-800 font-semibold mt-0.5">
                          Contoh: {activeZone.examples.join(', ')}
                        </div>
                      </div>
                    </div>

                    <p className="mt-2 text-[11px] text-slate-700 leading-relaxed">
                      {activeZone.geographicReason}
                    </p>

                    {/* Mata Pencaharian */}
                    <div className="mt-2.5 rounded-xl border border-emerald-300 bg-emerald-50/90 p-2.5 paper-grid">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                        <Briefcase className="h-3.5 w-3.5 text-emerald-700" />
                        <span>Mata Pencaharian Warga</span>
                      </div>
                      <ul className="mt-1 space-y-0.5 text-[11px] text-slate-800">
                        {activeZone.livelihoods.map((l) => (
                          <li key={l}>• {l}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Alat Kerja & Hasil Alam */}
                    <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50/90 p-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                        <Wrench className="h-3.5 w-3.5 text-amber-700" />
                        <span>Alat Kerja &amp; Hasil Alam</span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-700">
                        <strong>Alat:</strong> {activeZone.workTools.join(', ')}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-700">
                        <strong>Hasil:</strong> {activeZone.naturalProducts.join(', ')}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        /* 3B. Bandingkan 2 Wilayah Berdampingan */
        <div className="w-full h-full pt-18 pb-20 px-4 sm:px-8 flex flex-col items-center justify-center overflow-y-auto">
          <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              {
                label: 'Wilayah A',
                zone: comparison.left,
                value: leftCompareId,
                onChange: setLeftCompareId,
              },
              {
                label: 'Wilayah B',
                zone: comparison.right,
                value: rightCompareId,
                onChange: setRightCompareId,
              },
            ].map((side) => (
              <div key={side.label} className="paper-torn-wrap">
                <span
                  aria-hidden="true"
                  className="paper-tape pointer-events-none !absolute -top-2.5 left-1/2 -translate-x-1/2 h-3.5 w-16 -rotate-1 z-20"
                />
                <div className="paper-ring-holes paper-ruled paper-torn-bottom px-5 pb-6">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-300/70">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                      {side.label}
                    </span>
                    <select
                      value={side.value}
                      onChange={(e) => side.onChange(e.target.value as TerrainId)}
                      className="rounded-xl border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 cursor-pointer"
                      aria-label={`Pilih ${side.label}`}
                    >
                      {TERRAIN_ZONES.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <img
                      src={assetUrl(side.zone.dioramaPath)}
                      alt={side.zone.name}
                      className="h-24 w-36 rounded-xl object-cover border border-stone-300 shrink-0"
                    />
                    <img
                      src={assetUrl(side.zone.professionCutoutPath)}
                      alt={side.zone.shortLabel}
                      className="h-16 w-16 object-contain shrink-0"
                    />
                  </div>

                  <div className="mt-2.5 text-sm font-bold text-slate-900">{side.zone.name}</div>
                  <p className="mt-1 text-xs text-slate-700">{side.zone.geographicReason}</p>

                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-2">
                      <div className="font-bold text-emerald-950">Pekerjaan Utama</div>
                      <ul className="mt-0.5 space-y-0.5 text-slate-800">
                        {side.zone.livelihoods.slice(0, 3).map((l) => (
                          <li key={l}>• {l}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-2">
                      <div className="font-bold text-amber-950">Hasil Alam</div>
                      <ul className="mt-0.5 space-y-0.5 text-slate-800">
                        {side.zone.naturalProducts.slice(0, 3).map((p) => (
                          <li key={p}>• {p}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 max-w-3xl rounded-2xl border border-emerald-300 bg-[#FFFDF8]/95 px-4 py-2.5 text-xs font-semibold text-emerald-950 shadow-sm text-center">
            {comparison.contrastSummary}
          </div>
        </div>
      )}

      {/* Bottom Sub-Tab Switcher */}
      {!focusMode && (
        <div className="no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-25 frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <button
            type="button"
            onClick={() => setSubTab('jelajah')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'jelajah'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-stone-200/70'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>3A. Jelajah 5 Zona Bentang Alam</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('bandingkan')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'bandingkan'
                ? 'bg-emerald-800 text-white'
                : 'text-slate-700 hover:bg-stone-200/70'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>3B. Bandingkan 2 Wilayah</span>
          </button>
        </div>
      )}
    </div>
  );
}
