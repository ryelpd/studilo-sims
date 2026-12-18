import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  Eye,
  Layers,
  Leaf,
  Sparkles,
  Sun,
  Thermometer,
} from 'lucide-react';
import { assetUrl, HIERARCHY_ORDER } from '../../data/ecosystemData';
import { evaluateAbioticImpact } from '../../engine/foodWebEngine';
import type {
  AbioticComponent,
  AbioticConditions,
  EcosystemPreset,
  HierarchyLevel,
  Organism,
} from '../../types/ecosystem';
import {
  EcosystemDiorama25D,
  type DioramaDisplayKey,
  type DioramaHotspot,
} from './EcosystemDiorama25D';

export interface EcosystemModuleProps {
  preset: EcosystemPreset;
  abioticConditions: AbioticConditions;
  onChangeAbioticConditions: (next: AbioticConditions) => void;
  focusMode: boolean;
}

type Module1SubTab = 'organisasi' | 'abiotik';
type ComponentFilter = 'semua' | 'biotik' | 'abiotik';

export function EcosystemModule({
  preset,
  abioticConditions,
  onChangeAbioticConditions,
  focusMode,
}: EcosystemModuleProps) {
  const [subTab, setSubTab] = useState<Module1SubTab>('organisasi');
  const [hierarchyLevel, setHierarchyLevel] = useState<HierarchyLevel>('ekosistem');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [showBioticMask, setShowBioticMask] = useState(false);
  const [componentFilter, setComponentFilter] = useState<ComponentFilter>('semua');
  const [selectedItemId, setSelectedItemId] = useState<string>(
    preset.organisms[0]?.id ?? '',
  );

  // Reset selected item when ecosystem changes
  useEffect(() => {
    setSelectedItemId(preset.organisms[0]?.id ?? '');
  }, [preset]);

  const abioticImpact = useMemo(
    () => evaluateAbioticImpact(abioticConditions, preset),
    [abioticConditions, preset],
  );

  const displayKey: DioramaDisplayKey =
    subTab === 'organisasi' ? hierarchyLevel : abioticImpact.conditionState;

  const conditionBadge = useMemo(() => {
    if (subTab === 'organisasi') {
      const desc = preset.hierarchyDescriptions[hierarchyLevel];
      return { label: desc.title, tone: 'sky' as const };
    }
    if (abioticImpact.conditionState === 'subur') {
      return { label: 'Kondisi Ekosistem: Subur & Harmonis', tone: 'emerald' as const };
    }
    if (abioticImpact.conditionState === 'kering') {
      return { label: 'Kondisi Ekosistem: Stres / Kering', tone: 'rose' as const };
    }
    return { label: 'Kondisi Ekosistem: Seimbang (Normal)', tone: 'amber' as const };
  }, [subTab, preset, hierarchyLevel, abioticImpact.conditionState]);

  const hotspots: DioramaHotspot[] = useMemo(() => {
    // Only show interactive hotspots in Ecosystem / Abiotic view so Individu/Populasi stay uncluttered
    if (subTab === 'organisasi' && hierarchyLevel !== 'ekosistem') {
      return [];
    }
    const orgSpots: DioramaHotspot[] = preset.organisms.map((org) => ({
      id: org.id,
      label: org.name,
      sublabel: org.roleLabel,
      kind: 'biotik',
      x: org.dioramaX ?? org.defaultX,
      y: org.dioramaY ?? org.defaultY,
      assetPath: org.assetPath,
    }));
    const abioSpots: DioramaHotspot[] = preset.abioticComponents.slice(0, 3).map((ab, idx) => ({
      id: ab.id,
      label: ab.name,
      sublabel: 'Komponen Abiotik',
      kind: 'abiotik',
      x: ab.dioramaX ?? 16 + idx * 22,
      y: ab.dioramaY ?? (idx === 0 ? 15 : 85),
      assetPath: ab.assetPath,
    }));
    return [...orgSpots, ...abioSpots];
  }, [preset, subTab, hierarchyLevel]);

  const selectedOrganism: Organism | undefined = useMemo(
    () => preset.organisms.find((o) => o.id === selectedItemId),
    [preset.organisms, selectedItemId],
  );
  const selectedAbiotic: AbioticComponent | undefined = useMemo(
    () => preset.abioticComponents.find((a) => a.id === selectedItemId),
    [preset.abioticComponents, selectedItemId],
  );

  const handleSelectHotspot = (id: string) => {
    setSelectedItemId(id);
    setDrawerOpen(true);
    const org = preset.organisms.find((o) => o.id === id);
    if (org) {
      setSubTab('abiotik');
      return;
    }
    const ab = preset.abioticComponents.find((a) => a.id === id);
    if (ab) {
      setSubTab('abiotik');
    }
  };

  const activeHierarchy = preset.hierarchyDescriptions[hierarchyLevel];

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Fullscreen 2.5D Diorama Stage */}
      <EcosystemDiorama25D
        preset={preset}
        displayKey={displayKey}
        showBioticMask={showBioticMask}
        hotspots={hotspots}
        selectedHotspotId={selectedItemId}
        onSelectHotspot={handleSelectHotspot}
        conditionBadge={conditionBadge}
        captionText={
          subTab === 'organisasi'
            ? `${activeHierarchy.title}: ${activeHierarchy.exampleText}`
            : abioticImpact.summary
        }
      />

      {/* Bottom-Left Sub-Mode Switcher (Organisasi vs Faktor Abiotik) */}
      {!focusMode && (
        <div className="no-print fixed bottom-3 right-3 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-25 flex items-center gap-1 frosted-hud rounded-xl p-1">
          <button
            type="button"
            onClick={() => setSubTab('organisasi')}
            className={`touch-target flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
              subTab === 'organisasi'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Layers className="h-4 w-4 shrink-0" />
            <span>1A. Tingkat Organisasi</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('abiotik')}
            className={`touch-target flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
              subTab === 'abiotik'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Sun className="h-4 w-4 shrink-0" />
            <span>1B. Faktor Abiotik &amp; Biotik</span>
          </button>
        </div>
      )}

      {/* Collapsible Right Paper Drawer */}
      {!focusMode && (
        <aside className="no-print fixed top-18 right-3 z-25 flex flex-col items-end max-h-[calc(100vh-92px)]">
          {!drawerOpen ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="frosted-hud touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Panel Ekosistem</span>
            </button>
          ) : (
            <div className="paper-torn-wrap w-[348px] max-w-[calc(100vw-24px)]">
              <div className="paper-ring-holes paper-torn-bottom bg-[#FAF8F3] flex flex-col max-h-[calc(100vh-96px)] rounded-t-md">
                {/* Drawer Header */}
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    {preset.shortName}
                  </div>
                  <h2 className="text-base font-bold text-slate-900 truncate">
                    {subTab === 'organisasi'
                      ? 'Tingkat Organisasi Kehidupan'
                      : 'Pengaruh Faktor Abiotik & Biotik'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Tutup Panel Ekosistem"
                  title="Tutup Panel"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer shrink-0"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {/* Drawer Scrollable Body */}
              <div className="lab-scroll flex-1 overflow-y-auto px-4 py-3 space-y-3 text-xs">
                {subTab === 'organisasi' ? (
                  <>
                    <p className="text-slate-600 leading-relaxed">
                      Ketuk setiap tingkatan dari paling kecil hingga paling lengkap untuk melihat
                      perubahan pada diorama 2.5D.
                    </p>

                    {/* 4-Step Hierarchy Selector */}
                    <div className="space-y-1.5">
                      {HIERARCHY_ORDER.map((lvl, idx) => {
                        const item = preset.hierarchyDescriptions[lvl];
                        const active = hierarchyLevel === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => {
                              setHierarchyLevel(lvl);
                            }}
                            className={`w-full text-left rounded-xl border p-2.5 transition-all cursor-pointer ${
                              active
                                ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                                : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/40'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-xs">{item.title}</span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  active
                                    ? 'bg-emerald-400/20 text-emerald-200'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                Tahap {idx + 1}
                              </span>
                            </div>
                            <p
                              className={`mt-1 text-[11px] leading-snug ${
                                active ? 'text-slate-200' : 'text-slate-600'
                              }`}
                            >
                              {item.caption}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {/* Active Level Detail Card */}
                    <div className="paper-torn-wrap">
                      <div className="paper-torn-bottom paper-ring-holes paper-ruled px-3.5 pb-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900">
                            <Sparkles className="h-3.5 w-3.5" />
                            Contoh di {preset.shortName}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-800">
                          {activeHierarchy.exampleText}
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* 3 Abiotic Sliders */}
                    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">Pengatur Faktor Abiotik</span>
                        <button
                          type="button"
                          onClick={() => setShowBioticMask((v) => !v)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                            showBioticMask
                              ? 'bg-emerald-700 text-white border-emerald-800'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <Eye className="h-3 w-3" />
                          Sorot Biotik
                        </button>
                      </div>

                      {/* Cahaya Matahari */}
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 mb-0.5">
                          <span className="flex items-center gap-1">
                            <Sun className="h-3.5 w-3.5 text-amber-600" />
                            Cahaya Matahari
                          </span>
                          <span className="font-mono-tech font-bold text-slate-900">
                            {abioticConditions.cahaya}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={abioticConditions.cahaya}
                          aria-label="Cahaya Matahari"
                          onChange={(e) =>
                            onChangeAbioticConditions({
                              ...abioticConditions,
                              cahaya: Number(e.target.value),
                            })
                          }
                          className="w-full"
                        />
                      </div>

                      {/* Ketersediaan Air */}
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 mb-0.5">
                          <span className="flex items-center gap-1">
                            <Droplets className="h-3.5 w-3.5 text-sky-600" />
                            Ketersediaan Air
                          </span>
                          <span className="font-mono-tech font-bold text-slate-900">
                            {abioticConditions.air}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={abioticConditions.air}
                          aria-label="Ketersediaan Air"
                          onChange={(e) =>
                            onChangeAbioticConditions({
                              ...abioticConditions,
                              air: Number(e.target.value),
                            })
                          }
                          className="w-full"
                        />
                      </div>

                      {/* Suhu Lingkungan */}
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 mb-0.5">
                          <span className="flex items-center gap-1">
                            <Thermometer className="h-3.5 w-3.5 text-rose-600" />
                            Suhu Lingkungan
                          </span>
                          <span className="font-mono-tech font-bold text-slate-900">
                            {Math.round(18 + (abioticConditions.suhu / 100) * 24)}°C
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={abioticConditions.suhu}
                          aria-label="Suhu Lingkungan"
                          onChange={(e) =>
                            onChangeAbioticConditions({
                              ...abioticConditions,
                              suhu: Number(e.target.value),
                            })
                          }
                          className="w-full"
                        />
                      </div>
                    </div>

                    {/* Live Impact Bars */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 space-y-2">
                      <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div className="rounded-lg bg-white p-1.5 border border-slate-200/80">
                          <div className="text-[10px] text-slate-500">Fotosintesis</div>
                          <div className="font-mono-tech text-sm font-bold text-emerald-700">
                            {abioticImpact.photosynthesisRate}%
                          </div>
                        </div>
                        <div className="rounded-lg bg-white p-1.5 border border-slate-200/80">
                          <div className="text-[10px] text-slate-500">Produsen</div>
                          <div className="font-mono-tech text-sm font-bold text-sky-700">
                            {abioticImpact.producerHealth}%
                          </div>
                        </div>
                        <div className="rounded-lg bg-white p-1.5 border border-slate-200/80">
                          <div className="text-[10px] text-slate-500">Konsumen</div>
                          <div className="font-mono-tech text-sm font-bold text-amber-700">
                            {abioticImpact.consumerHealth}%
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-700">
                        {abioticImpact.summary}
                      </p>
                      <div className="rounded-lg bg-emerald-50 border border-emerald-200/80 px-2.5 py-2 text-[11px] text-emerald-950 leading-snug">
                        <strong>Peran Balik Biotik:</strong> {abioticImpact.bioticFeedbackNote}
                      </div>
                    </div>

                    {/* Biotik & Abiotik Cutout Cards */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">Komponen Ekosistem</span>
                        <div className="flex rounded-lg bg-slate-100 p-0.5 text-[10px] font-bold">
                          {(['semua', 'biotik', 'abiotik'] as const).map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setComponentFilter(f)}
                              className={`rounded-md px-2 py-1 capitalize cursor-pointer ${
                                componentFilter === f
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-500 hover:text-slate-800'
                              }`}
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {(componentFilter === 'semua' || componentFilter === 'biotik') &&
                          preset.organisms.map((org) => {
                            const selected = selectedItemId === org.id;
                            return (
                              <button
                                key={org.id}
                                type="button"
                                onClick={() => {
                                  setSelectedItemId(org.id);
                                }}
                                className={`flex flex-col items-center rounded-xl border p-1.5 text-center transition-all cursor-pointer ${
                                  selected
                                    ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-500'
                                    : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                              >
                                <img
                                  src={assetUrl(org.assetPath)}
                                  alt={org.name}
                                  className="h-10 w-10 object-contain"
                                />
                                <span className="mt-1 text-[10px] font-bold text-slate-800 line-clamp-1">
                                  {org.name}
                                </span>
                              </button>
                            );
                          })}

                        {(componentFilter === 'semua' || componentFilter === 'abiotik') &&
                          preset.abioticComponents.map((ab) => {
                            const selected = selectedItemId === ab.id;
                            return (
                              <button
                                key={ab.id}
                                type="button"
                                onClick={() => {
                                  setSelectedItemId(ab.id);
                                }}
                                className={`flex flex-col items-center rounded-xl border p-1.5 text-center transition-all cursor-pointer ${
                                  selected
                                    ? 'border-amber-600 bg-amber-50 ring-1 ring-amber-500'
                                    : 'border-slate-200 bg-amber-50/40 hover:border-amber-300'
                                }`}
                              >
                                {ab.assetPath ? (
                                  <img
                                    src={assetUrl(ab.assetPath)}
                                    alt={ab.name}
                                    className="h-10 w-10 object-contain"
                                  />
                                ) : (
                                  <Sun className="h-8 w-8 text-amber-600 my-1" />
                                )}
                                <span className="mt-1 text-[10px] font-bold text-amber-950 line-clamp-1">
                                  {ab.name}
                                </span>
                              </button>
                            );
                          })}
                      </div>

                      {/* Selected Card Detail */}
                      {(selectedOrganism || selectedAbiotic) && (
                        <div className="paper-torn-wrap">
                          <div className="paper-torn-bottom paper-ring-holes paper-ruled px-3.5 pb-4 space-y-1.5">
                            {selectedOrganism ? (
                              <>
                                <div className="flex items-center gap-1.5">
                                  <Leaf className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                                  <span className="font-bold text-slate-900">
                                    {selectedOrganism.name}
                                  </span>
                                  <span className="ml-auto rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                                    {selectedOrganism.roleLabel}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-700 leading-snug">
                                  {selectedOrganism.dietDescription}
                                </p>
                                <p className="text-[10px] text-amber-900 bg-amber-50/90 rounded-md px-2 py-1 border border-amber-200/70">
                                  💡 {selectedOrganism.funFact}
                                </p>
                              </>
                            ) : selectedAbiotic ? (
                              <>
                                <div className="flex items-center gap-1.5">
                                  <Sun className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                                  <span className="font-bold text-slate-900">
                                    {selectedAbiotic.name}
                                  </span>
                                  <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                    Abiotik
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-700 leading-snug">
                                  {selectedAbiotic.description}
                                </p>
                                <p className="text-[10px] text-slate-600">
                                  Peran: {selectedAbiotic.roleInEcosystem}
                                </p>
                              </>
                            ) : null}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
