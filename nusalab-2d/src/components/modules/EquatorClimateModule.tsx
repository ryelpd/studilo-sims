import { useState } from 'react';
import { ChevronLeft, ChevronRight, CloudRain, Sparkles, Sun, Trees, Waves, Wind } from 'lucide-react';
import { ASSET_PATHS, assetUrl, BIODIVERSITY_ITEMS } from '../../data/nusalabData';
import { evaluateMonsoon, getAstronomicalVsGeographicComparison } from '../../engine/geoClimateEngine';
import type { FloraFaunaItem } from '../../types/geography';
import { LeafletNusaMap } from '../map/LeafletNusaMap';

export interface EquatorClimateModuleProps {
  monthIndex: number;
  onChangeMonth: (month: number) => void;
  focusMode: boolean;
}

type ZamrudSubTab = 'zamrud' | 'muson';

export function EquatorClimateModule({
  monthIndex,
  onChangeMonth,
  focusMode,
}: EquatorClimateModuleProps) {
  const [subTab, setSubTab] = useState<ZamrudSubTab>('zamrud');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selectedBio, setSelectedBio] = useState<FloraFaunaItem>(BIODIVERSITY_ITEMS[0]);

  const monsoon = evaluateMonsoon(monthIndex);
  const cmp = getAstronomicalVsGeographicComparison();

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Main Stage */}
      {subTab === 'zamrud' ? (
        <div className="relative w-full h-full overflow-hidden bg-[#cbe3ea]">
          <img
            src={assetUrl(monsoon.seasonType === 'hujan' ? ASSET_PATHS.zamrudHujan : ASSET_PATHS.zamrudNormal)}
            alt="Diorama Zamrud Khatulistiwa"
            className="h-full w-full object-cover select-none"
            draggable={false}
          />
          {/* Glowing 0 deg Equator Line across Diorama */}
          <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center">
            <div className="w-full border-t-2 border-dashed border-amber-400/90 shadow-[0_0_14px_rgba(251,191,36,0.9)]" />
          </div>
          <div className="pointer-events-none absolute left-6 top-[46%] rounded-full bg-amber-500/95 px-3 py-1 text-xs font-bold text-white shadow-md">
            ☀ Garis Khatulistiwa (0°) — Sinar Matahari Sepanjang Tahun
          </div>

          {/* Floating Emerald & Sun Cutouts */}
          <div className="pointer-events-none absolute left-8 bottom-20 flex items-end gap-3">
            <div className="paper-torn-wrap">
              <div className="paper-grid paper-torn-all flex items-center gap-2.5 bg-[#FFFDF8]/95">
                <img
                  src={assetUrl(ASSET_PATHS.elemen.zamrud)}
                  alt="Permata Zamrud"
                  className="h-12 w-12 object-contain"
                />
                <div>
                  <div className="text-xs font-bold text-emerald-900">Zamrud Khatulistiwa</div>
                  <div className="text-[11px] text-slate-700 max-w-[210px]">
                    Gugusan pulau hijau subur bagai batu permata zamrud di sabuk khatulistiwa.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <LeafletNusaMap
          showEquatorLine
          biodiversityItems={BIODIVERSITY_ITEMS}
          onSelectBio={setSelectedBio}
          monsoonWindAngleDeg={monsoon.windAngleDeg}
          monsoonSeason={monsoon.seasonType}
        />
      )}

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
              <span>Panel Iklim</span>
            </button>
          ) : (
            <div className="paper-torn-wrap w-72 sm:w-84">
              <div className="paper-ring-holes paper-ruled paper-torn-bottom px-4 pb-5 max-h-[calc(100vh-140px)] overflow-y-auto">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-300/70">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                      Modul 2 • Iklim Tropis
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 leading-tight">
                      {subTab === 'zamrud'
                        ? 'Mengapa Zamrud Khatulistiwa?'
                        : 'Simulator Angin Muson'}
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

                {subTab === 'zamrud' ? (
                  <div className="mt-2.5 space-y-2.5">
                    <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-2.5 paper-grid">
                      <div className="text-xs font-bold text-amber-950">{cmp.astronomical.title}</div>
                      <div className="text-[11px] font-bold text-amber-800 mt-0.5">
                        {cmp.astronomical.coords}
                      </div>
                      <p className="text-[11px] text-slate-700 mt-1">{cmp.astronomical.effect}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-2.5 paper-grid">
                      <div className="text-xs font-bold text-emerald-950">{cmp.geographic.title}</div>
                      <div className="text-[11px] font-bold text-emerald-800 mt-0.5">
                        {cmp.geographic.coords}
                      </div>
                      <p className="text-[11px] text-slate-700 mt-1">{cmp.geographic.effect}</p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-2.5">
                    {/* 12-Month Slider */}
                    <div className="rounded-xl border border-stone-300 bg-white/85 p-2.5">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                        <span>Bulan: {monsoon.monthName}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            monsoon.seasonType === 'hujan'
                              ? 'bg-sky-700 text-white'
                              : 'bg-amber-600 text-white'
                          }`}
                        >
                          {monsoon.seasonLabel}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={11}
                        step={1}
                        value={monthIndex}
                        onChange={(e) => onChangeMonth(Number(e.target.value))}
                        className="mt-1.5 w-full"
                        aria-label="Slider Bulan Angin Muson"
                      />
                      <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                        <span>Jan (Hujan)</span>
                        <span>Jul (Kemarau)</span>
                        <span>Des (Hujan)</span>
                      </div>
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-slate-800">
                        <Wind className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                        <span>{monsoon.windName}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">{monsoon.windDirectionText}</p>
                    </div>

                    {/* 4 Real-time Environmental Indicators */}
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-2">
                        <div className="flex items-center gap-1 font-bold text-amber-950">
                          <Sun className="h-3.5 w-3.5 text-amber-600" />
                          <span>Suhu &amp; Sinar</span>
                        </div>
                        <div className="font-bold text-slate-900 mt-0.5">{monsoon.tempRangeC}</div>
                        <div className="text-[10px] text-slate-600">Penyinaran {monsoon.sunlightPct}%</div>
                      </div>
                      <div className="rounded-xl border border-sky-300 bg-sky-50/90 p-2">
                        <div className="flex items-center gap-1 font-bold text-sky-950">
                          <CloudRain className="h-3.5 w-3.5 text-sky-600" />
                          <span>Curah Hujan</span>
                        </div>
                        <div className="font-bold text-slate-900 mt-0.5">{monsoon.rainfallPct}%</div>
                        <div className="text-[10px] text-slate-600">Kelembapan {monsoon.humidityPct}%</div>
                      </div>
                      <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-2">
                        <div className="flex items-center gap-1 font-bold text-emerald-950">
                          <Trees className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Hutan Tropis</span>
                        </div>
                        <div className="font-bold text-slate-900 mt-0.5">{monsoon.forestFertilityPct}% Subur</div>
                        <div className="text-[10px] text-slate-600">{monsoon.forestStatus}</div>
                      </div>
                      <div className="rounded-xl border border-teal-300 bg-teal-50/90 p-2">
                        <div className="flex items-center gap-1 font-bold text-teal-950">
                          <Waves className="h-3.5 w-3.5 text-teal-600" />
                          <span>Laut Hangat</span>
                        </div>
                        <div className="font-bold text-slate-900 mt-0.5">{monsoon.coralHealthPct}% Kaya</div>
                        <div className="text-[10px] text-slate-600">{monsoon.coralStatus}</div>
                      </div>
                    </div>

                    {/* Selected Biodiversity Card */}
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-2.5 paper-grid">
                      <div className="flex items-center gap-2">
                        <img
                          src={assetUrl(selectedBio.assetPath)}
                          alt={selectedBio.name}
                          className="h-10 w-10 object-contain shrink-0"
                        />
                        <div>
                          <div className="text-xs font-bold text-emerald-950">{selectedBio.name}</div>
                          <div className="text-[10px] font-bold text-emerald-800">
                            {selectedBio.zoneLabel} • {selectedBio.regionLabel}
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-700 mt-1 leading-relaxed">
                        {selectedBio.description}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Sub-Tab Switcher */}
      {!focusMode && (
        <div className="no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-25 frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <button
            type="button"
            onClick={() => setSubTab('zamrud')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'zamrud'
                ? 'bg-emerald-800 text-white'
                : 'text-slate-700 hover:bg-stone-200/70'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>2A. Zamrud Khatulistiwa</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('muson')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'muson'
                ? 'bg-sky-800 text-white'
                : 'text-slate-700 hover:bg-stone-200/70'
            }`}
          >
            <Wind className="h-3.5 w-3.5" />
            <span>2B. Iklim, Muson &amp; Hayati</span>
          </button>
        </div>
      )}
    </div>
  );
}
