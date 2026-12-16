import React, { useMemo, useState } from "react";
import {
  Eye,
  EyeOff,
  Layers,
  Microscope,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  GENERATED_ASSETS,
  ORGANS_DATA,
  type MicroViewType,
  type OrganCategory,
  type OrganInfo,
} from "../data/digestiveData";
import type {
  DecomposeLayersResponse,
  LayeredSvgResponse,
} from "../services/nanoBananaClient";

export type AnatomyLayerFilter = "semua" | OrganCategory;

interface AnatomyExplorerModuleProps {
  layerFilter: AnatomyLayerFilter;
  onChangeLayerFilter: (filter: AnatomyLayerFilter) => void;
  inspectorOpen: boolean;
  onOpenLayerStudio: () => void;
  decomposedAnatomy: DecomposeLayersResponse | null;
  layeredSvgAnatomy: LayeredSvgResponse | null;
}

const PREBAKED_ANATOMY_LAYERS = [
  {
    index: 0,
    name: "Latar & Siluet Tubuh",
    category: "background" as const,
    url: `${import.meta.env.BASE_URL}assets/anatomy-layers/layer_0.jpg`,
    isBackground: true,
  },
  {
    index: 1,
    name: "Saluran Pencernaan Atas (Mulut–Lambung)",
    category: "saluran_pencernaan" as const,
    url: `${import.meta.env.BASE_URL}assets/anatomy-layers/layer_1.png`,
    isBackground: false,
  },
  {
    index: 2,
    name: "Kelenjar Pencernaan (Hati, Empedu, Pankreas)",
    category: "kelenjar_pencernaan" as const,
    url: `${import.meta.env.BASE_URL}assets/anatomy-layers/layer_2.png`,
    isBackground: false,
  },
  {
    index: 3,
    name: "Saluran Pencernaan Bawah (Usus Halus–Rektum)",
    category: "saluran_pencernaan" as const,
    url: `${import.meta.env.BASE_URL}assets/anatomy-layers/layer_3.png`,
    isBackground: false,
  },
];

export const AnatomyExplorerModule: React.FC<AnatomyExplorerModuleProps> = ({
  layerFilter,
  onChangeLayerFilter,
  inspectorOpen,
  onOpenLayerStudio,
  decomposedAnatomy,
  layeredSvgAnatomy,
}) => {
  const [selectedOrganId, setSelectedOrganId] = useState<string>("lambung");
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeMicroView, setActiveMicroView] = useState<MicroViewType>(null);
  const [visualMode, setVisualMode] = useState<"nb3_prebaked" | "nano_raster" | "nano_svg">(
    "nb3_prebaked"
  );
  const [hiddenRasterIndices, setHiddenRasterIndices] = useState<number[]>([]);
  const [rasterOpacity, setRasterOpacity] = useState<Record<number, number>>({});
  const [layerFailed, setLayerFailed] = useState(false);

  const selectedOrgan: OrganInfo = useMemo(
    () => ORGANS_DATA.find((o) => o.id === selectedOrganId) ?? ORGANS_DATA[0],
    [selectedOrganId]
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    setIsDragging(true);
    setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setPan({
      x: Math.max(-220, Math.min(220, e.clientX - dragOrigin.x)),
      y: Math.max(-220, Math.min(220, e.clientY - dragOrigin.y)),
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const resetCamera = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const toggleRasterLayer = (index: number) => {
    setHiddenRasterIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const effectiveMode =
    visualMode === "nano_raster" && decomposedAnatomy
      ? "nano_raster"
      : visualMode === "nano_svg" && layeredSvgAnatomy
        ? "nano_svg"
        : "nb3_prebaked";

  const activeLayerStack =
    effectiveMode === "nano_raster" && decomposedAnatomy
      ? decomposedAnatomy.layers.map((l) => ({
          index: l.index,
          name: l.name,
          category: "custom" as const,
          url: l.dataUrl,
          isBackground: l.isBackground,
        }))
      : PREBAKED_ANATOMY_LAYERS;

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Interactive Pan & Zoom Stage */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        data-testid="anatomy-canvas-stage"
        className={`h-full w-full flex flex-col items-center justify-center pt-16 pb-20 px-4 transition-[padding] duration-200 select-none ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        } ${inspectorOpen ? "lg:pr-[356px]" : "lg:pr-6"}`}
      >
        {/* Top contextual bar inside stage for mode switching */}
        <div className="z-10 mb-3 flex flex-wrap items-center justify-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/90 border border-slate-200 shadow-xs">
            <button
              type="button"
              onClick={() => onChangeLayerFilter("semua")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                layerFilter === "semua"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Semua Organ ({ORGANS_DATA.length})
            </button>
            <button
              type="button"
              onClick={() => onChangeLayerFilter("saluran_pencernaan")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                layerFilter === "saluran_pencernaan"
                  ? "bg-teal-700 text-white"
                  : "text-slate-600 hover:text-teal-800"
              }`}
            >
              Saluran Pencernaan (7)
            </button>
            <button
              type="button"
              onClick={() => onChangeLayerFilter("kelenjar_pencernaan")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                layerFilter === "kelenjar_pencernaan"
                  ? "bg-amber-600 text-white"
                  : "text-slate-600 hover:text-amber-800"
              }`}
            >
              Kelenjar Pencernaan (3)
            </button>
          </div>

          {/* Switcher if custom Nano Banana 3 layered outputs were generated */}
          {(decomposedAnatomy || layeredSvgAnatomy) && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/90 border border-slate-200 shadow-xs">
              <button
                type="button"
                onClick={() => setVisualMode("nb3_prebaked")}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  effectiveMode === "nb3_prebaked"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Layer NB3 Default (4)
              </button>
              {decomposedAnatomy && (
                <button
                  type="button"
                  onClick={() => setVisualMode("nano_raster")}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    effectiveMode === "nano_raster"
                      ? "bg-teal-700 text-white"
                      : "text-slate-600 hover:text-teal-800"
                  }`}
                >
                  Layer Kustom NB3 ({decomposedAnatomy.layers.length})
                </button>
              )}
              {layeredSvgAnatomy && (
                <button
                  type="button"
                  onClick={() => setVisualMode("nano_svg")}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    effectiveMode === "nano_svg"
                      ? "bg-amber-600 text-white"
                      : "text-slate-600 hover:text-amber-800"
                  }`}
                >
                  SVG Berlapis NB3
                </button>
              )}
            </div>
          )}
        </div>

        {/* Scalable 2D Layered Anatomical Canvas */}
        <div
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
          className="relative w-full max-w-[440px] aspect-[3/4] max-h-[68vh] rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden transition-transform duration-100"
        >
          {effectiveMode === "nano_svg" && layeredSvgAnatomy?.svgMarkup ? (
            <div
              className="absolute inset-0 p-2 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:object-contain"
              dangerouslySetInnerHTML={{ __html: layeredSvgAnatomy.svgMarkup }}
            />
          ) : !layerFailed ? (
            <div className="absolute inset-0">
              {activeLayerStack.map((layer) => {
                const hidden = hiddenRasterIndices.includes(layer.index);
                const customOpacity = rasterOpacity[layer.index] ?? 100;
                let filterMult = 1;
                if (effectiveMode === "nb3_prebaked" && !layer.isBackground) {
                  if (
                    layerFilter === "saluran_pencernaan" &&
                    layer.category === "kelenjar_pencernaan"
                  ) {
                    filterMult = 0.12;
                  } else if (
                    layerFilter === "kelenjar_pencernaan" &&
                    layer.category === "saluran_pencernaan"
                  ) {
                    filterMult = 0.14;
                  }
                }
                const finalOpacity = hidden ? 0 : (customOpacity / 100) * filterMult;
                return (
                  <img
                    key={layer.index}
                    src={layer.url}
                    alt={layer.name}
                    referrerPolicy="no-referrer"
                    onError={() => setLayerFailed(true)}
                    style={{
                      opacity: finalOpacity,
                      transition: "opacity 220ms ease, filter 220ms ease",
                    }}
                    className={`absolute inset-0 w-full h-full object-contain pointer-events-none ${
                      !layer.isBackground && filterMult === 1 && layerFilter !== "semua"
                        ? "drop-shadow-[0_4px_10px_rgba(15,23,42,0.22)]"
                        : ""
                    }`}
                  />
                );
              })}
            </div>
          ) : (
            <img
              src={GENERATED_ASSETS.anatomyBase}
              alt="Diagram anatomi saluran dan kelenjar pencernaan manusia"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            />
          )}

          {/* Interactive Organ Hotspot Nodes */}
          {ORGANS_DATA.map((organ) => {
            const isVisibleCategory =
              layerFilter === "semua" || layerFilter === organ.category;
            const isSelected = selectedOrganId === organ.id;
            const isGland = organ.category === "kelenjar_pencernaan";
            const shortPinLabels: Record<string, string> = {
              mulut: "Mulut",
              kelenjar_ludah: "Kel. Ludah",
              faring: "Faring",
              kerongkongan: "Kerongkongan",
              hati_empedu: "Hati & Empedu",
              lambung: "Lambung",
              pankreas: "Pankreas",
              usus_halus: "Usus Halus",
              usus_besar: "Usus Besar",
              rektum_anus: "Rektum & Anus",
            };
            const pinX = organ.id === "kelenjar_ludah" ? 60 : organ.xPercent;
            const pinY = organ.id === "kelenjar_ludah" ? 16 : organ.yPercent;
            return (
              <button
                key={organ.id}
                type="button"
                onClick={() => setSelectedOrganId(organ.id)}
                aria-label={`Pilih ${organ.name} (${isGland ? "Kelenjar Pencernaan" : "Saluran Pencernaan"})`}
                aria-pressed={isSelected}
                style={{
                  left: `${pinX}%`,
                  top: `${pinY}%`,
                  opacity: isVisibleCategory ? 1 : 0.22,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full transition-all duration-150 focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? isGland
                      ? "bg-amber-600 text-white px-2.5 py-1 shadow-md ring-4 ring-amber-200 z-20"
                      : "bg-teal-700 text-white px-2.5 py-1 shadow-md ring-4 ring-teal-200 z-20"
                    : isGland
                      ? "bg-white/95 text-amber-800 border-2 border-amber-500 px-2 py-0.5 hover:scale-105 z-10"
                      : "bg-white/95 text-teal-800 border-2 border-teal-600 px-2 py-0.5 hover:scale-105 z-10"
                }`}
              >
                <span className="text-[10px] font-bold whitespace-nowrap">
                  {organ.order ? `${organ.order}. ` : ""}
                  {shortPinLabels[organ.id] ?? organ.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Zoom & Layer Studio quick controls below diagram */}
        <div className="z-10 mt-3 flex items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/95 border border-slate-200 shadow-xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              aria-label="Perkecil diagram anatomi"
              className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-mono font-medium text-slate-700 tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              aria-label="Perbesar diagram anatomi"
              className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetCamera}
              aria-label="Reset posisi kamera anatomi"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenLayerStudio}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-teal-500 text-xs font-semibold text-slate-800 shadow-xs transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-teal-700" />
            Dekomposisi Layer Nano Banana 3
          </button>
        </div>
      </div>

      {/* Right Floating Inspector Card */}
      {inspectorOpen && (
        <aside
          aria-label="Detail Struktur Organ Pencernaan"
          className="fixed bottom-20 left-4 right-4 lg:left-auto lg:top-20 lg:bottom-24 lg:right-5 lg:w-[328px] max-h-[38vh] lg:max-h-none frosted-hud border border-slate-200/90 rounded-2xl shadow-lg p-4 overflow-y-auto lab-scroll z-20"
        >
          <p className="text-xs font-medium text-slate-500">
            {selectedOrgan.category === "saluran_pencernaan"
              ? `Saluran Pencernaan · Urutan #${selectedOrgan.order ?? "-"}`
              : "Kelenjar Pencernaan · Penghasil Getah/Enzim"}
          </p>
          <h3 className="text-lg font-bold text-slate-900 mt-1">
            {selectedOrgan.name}
          </h3>
          <p className="text-xs italic text-slate-500">{selectedOrgan.latinName}</p>

          <p className="text-xs text-slate-700 leading-relaxed mt-3">
            {selectedOrgan.summary}
          </p>

          <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-2">
            <p className="text-xs font-semibold text-slate-900">
              Struktur &amp; Karakteristik
            </p>
            <ul className="space-y-1.5">
              {selectedOrgan.structureDetails.map((detail, idx) => (
                <li key={idx} className="text-xs text-slate-600 leading-relaxed">
                  {idx + 1}. {detail}
                </li>
              ))}
            </ul>
          </div>

          <div
            className={`mt-3 p-3 rounded-xl border ${
              selectedOrgan.category === "kelenjar_pencernaan"
                ? "bg-amber-50/70 border-amber-200"
                : "bg-teal-50/70 border-teal-200"
            }`}
          >
            <p className="text-xs font-semibold text-slate-900">
              Peran Utama &amp; Sekresi
            </p>
            <p className="text-xs text-slate-700 mt-1 leading-relaxed">
              {selectedOrgan.secretionsOrRole}
            </p>
          </div>

          {selectedOrgan.microView && (
            <button
              type="button"
              onClick={() => setActiveMicroView(selectedOrgan.microView)}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
            >
              <Microscope className="w-4 h-4" />
              Buka Inspeksi Mikro 2D
            </button>
          )}

          {/* Layer opacity & visibility controls for Nano Banana 3 aligned raster layers */}
          {effectiveMode !== "nano_svg" && !layerFailed && (
            <div className="mt-4 pt-3 border-t border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900">
                  Kontrol Layer Nano Banana 3 ({activeLayerStack.length})
                </p>
                {(hiddenRasterIndices.length > 0 ||
                  Object.values(rasterOpacity).some((v) => v < 100)) && (
                  <button
                    type="button"
                    onClick={() => {
                      setHiddenRasterIndices([]);
                      setRasterOpacity({});
                    }}
                    className="text-[11px] font-semibold text-teal-700 hover:underline"
                  >
                    Reset Layer
                  </button>
                )}
              </div>
              {activeLayerStack.map((layer) => {
                const isHidden = hiddenRasterIndices.includes(layer.index);
                const opacityVal = rasterOpacity[layer.index] ?? 100;
                return (
                  <div
                    key={layer.index}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-800 truncate">
                        L{layer.index}: {layer.name.replace(/^Layer \d+:\s*/i, "")}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleRasterLayer(layer.index)}
                        aria-label={`Ubah visibilitas layer ${layer.index}`}
                        className="p-1 rounded-md text-slate-600 hover:bg-slate-200 shrink-0"
                      >
                        {isHidden ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={isHidden ? 0 : opacityVal}
                      aria-label={`Opasitas Layer ${layer.index}`}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setRasterOpacity((prev) => ({ ...prev, [layer.index]: next }));
                        if (next > 0 && isHidden) toggleRasterLayer(layer.index);
                      }}
                      className="w-full accent-teal-700"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick organ jump list */}
          <div className="mt-4 pt-3 border-t border-slate-200/80">
            <p className="text-xs font-semibold text-slate-800 mb-2">
              Daftar Cepat Organ
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {ORGANS_DATA.map((org) => (
                <button
                  key={org.id}
                  type="button"
                  onClick={() => setSelectedOrganId(org.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-left text-[11px] font-medium border truncate transition-colors ${
                    selectedOrganId === org.id
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {org.name}
                </button>
              ))}
            </div>
          </div>
        </aside>
      )}

      {/* Micro-Inspection 2D Cutaway Dialog */}
      {activeMicroView && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Inspeksi Mikro 2D Penampang Organ"
          className="fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-2xl w-full overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-medium text-teal-700">
                  Inspeksi Mikro 2D · Penampang Melintang
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {activeMicroView === "villi"
                    ? "Vili (Jonjot Usus Halus) & Penyerapan Sari Makanan"
                    : activeMicroView === "stomach_wall"
                      ? "Lipatan Dinding Lambung (Rugae) & Lapisan Mukus"
                      : "Animasi Gerak Peristaltik Kerongkongan"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveMicroView(null)}
                aria-label="Tutup inspeksi mikro"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {activeMicroView === "villi" && (
                <>
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-[#F8FAFC] aspect-[4/3]">
                    <img
                      src={GENERATED_ASSETS.microVilli}
                      alt="Penampang mikro vili usus halus"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="font-bold text-slate-900">1. Sel Epitel Berlipat</p>
                      <p className="text-slate-600 mt-1">
                        Memperluas bidang penyerapan sari makanan ratusan kali lipat dibanding tabung polos.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="font-bold text-slate-900">2. Kapiler Darah</p>
                      <p className="text-slate-600 mt-1">
                        Menyerap glukosa, asam amino, vitamin larut air, dan mineral menuju aliran darah.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="font-bold text-slate-900">3. Pembuluh Kil (Lakteal)</p>
                      <p className="text-slate-600 mt-1">
                        Menyerap asam lemak dan gliserol hasil kerja enzim lipase ke sistem limfa.
                      </p>
                    </div>
                  </div>
                </>
              )}

              {activeMicroView === "stomach_wall" && (
                <>
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-[#F8FAFC] aspect-[4/3]">
                    <img
                      src={GENERATED_ASSETS.microStomach}
                      alt="Penampang lipatan dinding lambung dan lapisan mukus"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Dinding lambung memiliki lipatan <strong>rugae</strong> agar dapat mengembang saat terisi makanan. Kelenjar mukosa menghasilkan lapisan lendir (mukus) tebal yang melindungi dinding lambung agar tidak tercerna oleh asam klorida (HCl, pH 2,0) dan enzim pepsin sendiri.
                  </p>
                </>
              )}

              {activeMicroView === "peristalsis" && (
                <>
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 flex items-center justify-center">
                    <svg viewBox="0 0 420 180" className="w-full max-w-md h-auto" aria-label="Animasi peristaltik kerongkongan">
                      <path
                        d="M30 45 C110 45, 130 68, 175 68 C220 68, 240 38, 390 45"
                        fill="none"
                        stroke="#0F766E"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />
                      <path
                        d="M30 135 C110 135, 130 112, 175 112 C220 112, 240 142, 390 135"
                        fill="none"
                        stroke="#0F766E"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />
                      {/* Contracted muscle indicators */}
                      <path d="M150 22 V56 M150 158 V124" stroke="#DC2626" strokeWidth="3" markerEnd="url(#arrow)" />
                      {/* Moving Bolus */}
                      <ellipse cx="220" cy="90" rx="28" ry="20" fill="#F59E0B" stroke="#1E293B" strokeWidth="2.5">
                        <animate attributeName="cx" values="175;295;175" dur="3.4s" repeatCount="indefinite" />
                      </ellipse>
                      <text x="88" y="25" fontSize="12" fontWeight="600" fill="#0F172A">Otot Berkontraksi (Meremas)</text>
                      <text x="255" y="25" fontSize="12" fontWeight="600" fill="#0F766E">Otot Relaksasi (Membuka)</text>
                      <text x="192" y="168" fontSize="12" fontWeight="600" fill="#475569">Bolus terdorong menuju lambung</text>
                    </svg>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong>Gerak peristaltik</strong> adalah gelombang kontraksi otot polos di belakang bolus dan relaksasi otot di depan bolus. Karena dorongan aktif ini, makanan tetap dapat masuk ke lambung bahkan dalam posisi berbaring.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
