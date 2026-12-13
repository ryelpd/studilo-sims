import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import {
  fetchNanoBananaStatus,
  requestLayeredSvg,
  requestRasterLayerDecomposition,
  requestTransparentAsset,
  type DecomposeLayersResponse,
  type LayeredSvgResponse,
  type NanoBananaStatus,
  type TransparentAssetResponse,
} from "../services/nanoBananaClient";

type StudioTab = "raster_decompose" | "svg_layering" | "transparent_cutout";

interface NanoBananaLayerStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyDecomposedAnatomy: (result: DecomposeLayersResponse) => void;
  onApplyLayeredSvg: (result: LayeredSvgResponse) => void;
  existingDecomposed: DecomposeLayersResponse | null;
  existingLayeredSvg: LayeredSvgResponse | null;
}

export const NanoBananaLayerStudioModal: React.FC<
  NanoBananaLayerStudioModalProps
> = ({
  isOpen,
  onClose,
  onApplyDecomposedAnatomy,
  onApplyLayeredSvg,
  existingDecomposed,
  existingLayeredSvg,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>("raster_decompose");
  const [status, setStatus] = useState<NanoBananaStatus | null>(null);
  const [selectedAssetKey, setSelectedAssetKey] = useState("anatomy_digestive_base");
  const [selectedSvgPreset, setSelectedSvgPreset] = useState("anatomy_full");
  const [customSvgPrompt, setCustomSvgPrompt] = useState("");
  const [transparentSubject, setTransparentSubject] = useState(
    "Enzim Amilase memotong rantai amilum menjadi maltosa"
  );

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rasterResult, setRasterResult] = useState<DecomposeLayersResponse | null>(
    existingDecomposed
  );
  const [svgResult, setSvgResult] = useState<LayeredSvgResponse | null>(
    existingLayeredSvg
  );
  const [transparentResult, setTransparentResult] =
    useState<TransparentAssetResponse | null>(null);

  const [hiddenLayers, setHiddenLayers] = useState<number[]>([]);
  const [layerOpacities, setLayerOpacities] = useState<Record<number, number>>({});

  useEffect(() => {
    if (!isOpen) return;
    fetchNanoBananaStatus()
      .then((data) => setStatus(data))
      .catch(() => {
        /* ignore offline status fetch */
      });
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDecompose = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const result = await requestRasterLayerDecomposition({
        assetKey: selectedAssetKey,
      });
      setRasterResult(result);
      setHiddenLayers([]);
      setLayerOpacities({});
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memproses dekomposisi layer.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateLayeredSvg = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const result = await requestLayeredSvg({
        presetId: selectedSvgPreset,
        prompt: customSvgPrompt.trim() || undefined,
      });
      setSvgResult(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal membuat SVG berlapis.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateTransparent = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const result = await requestTransparentAsset({
        subject: transparentSubject,
      });
      setTransparentResult(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal membuat aset PNG transparan.");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleLayerVisibility = (idx: number) => {
    setHiddenLayers((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const downloadDataUrl = (url: string, filename: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadSvg = (markup: string, filename: string) => {
    const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, filename);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Studio Layering Nano Banana 3"
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div>
            <p className="text-xs font-medium text-teal-700">
              Nano Banana 3 · Sistem Layering Gambar &amp; Vektor
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              Studio Layer Anatomi &amp; Ilustrasi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup studio layer Nano Banana 3"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-4 pb-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => {
                setActiveTab("raster_decompose");
                setErrorMsg(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === "raster_decompose"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Dekomposisi Layer Raster
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("svg_layering");
                setErrorMsg(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === "svg_layering"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              SVG Berlapis (Vector)
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("transparent_cutout");
                setErrorMsg(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === "transparent_cutout"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              PNG Transparan
            </button>
          </div>

          <span className="text-xs text-slate-500 font-mono">
            Model: gemini-nano-banana-3 · v1beta
          </span>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto lab-scroll space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          {/* TAB 1: Raster Layer Decomposition */}
          {activeTab === "raster_decompose" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Memisahkan ilustrasi anatomi menjadi <strong>Layer 0 (latar inpainted)</strong> dan <strong>Layer 1–3 (PNG transparan selaras koordinat)</strong> sehingga tiap sistem organ dapat dinyalakan, dimatikan, dan diatur opasitasnya.
                </p>

                <div className="space-y-1.5">
                  <label htmlFor="decompose-asset" className="text-xs font-semibold text-slate-800">
                    Pilih Ilustrasi Sumber:
                  </label>
                  <select
                    id="decompose-asset"
                    value={selectedAssetKey}
                    onChange={(e) => setSelectedAssetKey(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-2 focus:outline-teal-600"
                  >
                    {(status?.decomposableAssets ?? [
                      { id: "anatomy_digestive_base", label: "Anatomi Sistem Pencernaan Lengkap" },
                      { id: "micro_villi", label: "Penampang Mikro Vili Usus Halus" },
                      { id: "micro_stomach", label: "Penampang Dinding Lambung & Rugae" },
                      { id: "clinic_gastritis", label: "Perbandingan Mukosa Sehat vs Gastritis" },
                    ]).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleDecompose}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Mendekomposisi Layer (Nano Banana 3)...
                    </>
                  ) : (
                    <>
                      <Layers className="w-4 h-4" />
                      Dekomposisi Menjadi 4 Layer
                    </>
                  )}
                </button>

                {rasterResult && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-slate-900">
                        Tumpukan Layer ({rasterResult.layers.length})
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onApplyDecomposedAnatomy(rasterResult);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Terapkan ke Kanvas Anatomi
                      </button>
                    </div>

                    {rasterResult.layers.map((layer) => {
                      const hidden = hiddenLayers.includes(layer.index);
                      const op = layerOpacities[layer.index] ?? 100;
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
                              onClick={() => toggleLayerVisibility(layer.index)}
                              aria-label={`Tampilkan atau sembunyikan layer ${layer.index}`}
                              className="p-1 rounded-md text-slate-600 hover:bg-slate-200"
                            >
                              {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={hidden ? 0 : op}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setLayerOpacities((prev) => ({ ...prev, [layer.index]: val }));
                              if (val > 0 && hidden) toggleLayerVisibility(layer.index);
                            }}
                            className="w-full accent-teal-700"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Layered Canvas Preview */}
              <div className="lg:col-span-7">
                <div className="relative rounded-2xl border border-slate-200 bg-[#F8FAFC] aspect-[4/3] flex items-center justify-center overflow-hidden">
                  {rasterResult ? (
                    rasterResult.layers.map((layer) => {
                      const hidden = hiddenLayers.includes(layer.index);
                      const op = layerOpacities[layer.index] ?? 100;
                      return (
                        <img
                          key={layer.index}
                          src={layer.dataUrl}
                          alt={layer.name}
                          referrerPolicy="no-referrer"
                          style={{ opacity: hidden ? 0 : op / 100 }}
                          className="absolute inset-0 w-full h-full object-contain transition-opacity duration-150"
                        />
                      );
                    })
                  ) : (
                    <div className="text-center px-8">
                      <Layers className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-xs font-semibold text-slate-700">
                        Pratinjau Tumpukan Layer Raster
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Klik tombol dekomposisi untuk memisahkan gambar menjadi latar + layer PNG transparan yang dapat dikontrol.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Layered SVG Generation */}
          {activeTab === "svg_layering" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Menghasilkan diagram <strong>SVG Berlapis (ImageTask.SVG_LAYERING)</strong> tajam di semua resolusi proyektor Smartboard, siap diterapkan langsung ke kanvas anatomi atau diunduh sebagai berkas `.svg`.
                </p>

                <div className="space-y-1.5">
                  <label htmlFor="svg-preset-select" className="text-xs font-semibold text-slate-800">
                    Preset Diagram IPA:
                  </label>
                  <select
                    id="svg-preset-select"
                    value={selectedSvgPreset}
                    onChange={(e) => setSelectedSvgPreset(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-2 focus:outline-teal-600"
                  >
                    {(status?.svgPresets ?? [
                      { id: "anatomy_full", label: "Diagram Berlapis Saluran & Kelenjar Pencernaan" },
                      { id: "micro_villi", label: "Penampang Mikro Vili Usus Halus (SVG Berlapis)" },
                      { id: "clinic_disorders", label: "Ilustrasi Klinis Mukosa Lambung & Usus" },
                      { id: "enzyme_reaction", label: "Skema Pemotongan Molekul oleh Enzim" },
                    ]).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="custom-svg-prompt" className="text-xs font-semibold text-slate-800">
                    Atau Deskripsi Diagram Kustom (opsional):
                  </label>
                  <textarea
                    id="custom-svg-prompt"
                    rows={2}
                    value={customSvgPrompt}
                    onChange={(e) => setCustomSvgPrompt(e.target.value)}
                    placeholder="Contoh: Penampang gigi seri, taring, dan geraham dengan lapisan email dan dentin"
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 focus:bg-white focus:outline-2 focus:outline-teal-600"
                  />
                </div>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleGenerateLayeredSvg}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Membuat SVG Berlapis...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Buat SVG Berlapis (Nano Banana 3)
                    </>
                  )}
                </button>

                {svgResult && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                    {svgResult.svgMarkup && (
                      <button
                        type="button"
                        onClick={() => {
                          onApplyLayeredSvg(svgResult);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Terapkan ke Kanvas Anatomi
                      </button>
                    )}
                    {svgResult.svgMarkup && (
                      <button
                        type="button"
                        onClick={() => downloadSvg(svgResult.svgMarkup, "digestilab-layered.svg")}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Unduh .SVG
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] aspect-[4/3] flex items-center justify-center overflow-hidden p-3">
                  {svgResult?.svgMarkup ? (
                    <div
                      className="w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:object-contain"
                      dangerouslySetInnerHTML={{ __html: svgResult.svgMarkup }}
                    />
                  ) : svgResult?.previewDataUrl ? (
                    <img
                      src={svgResult.previewDataUrl}
                      alt={svgResult.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="text-center px-8">
                      <Sparkles className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-xs font-semibold text-slate-700">
                        Pratinjau SVG Berlapis
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Pilih preset diagram atau tuliskan deskripsi kustom lalu klik buat untuk menghasilkan vektor SVG berlapis.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Transparent PNG Cutout */}
          {activeTab === "transparent_cutout" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Buat aset ilustrasi makanan, organ, atau enzim dengan <strong>latar transparan (RGBA PNG)</strong> menggunakan mode <code>Background.TRANSPARENT</code> dari Nano Banana 3.
                </p>

                <div className="space-y-1.5">
                  <label htmlFor="transparent-subject" className="text-xs font-semibold text-slate-800">
                    Objek Ilustrasi (Makanan / Organ / Enzim):
                  </label>
                  <input
                    id="transparent-subject"
                    type="text"
                    value={transparentSubject}
                    onChange={(e) => setTransparentSubject(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 focus:bg-white focus:outline-2 focus:outline-teal-600"
                  />
                </div>

                <button
                  type="button"
                  disabled={isLoading || transparentSubject.trim().length < 3}
                  onClick={handleGenerateTransparent}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Membuat PNG Transparan...
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-4 h-4" />
                      Buat Aset PNG Transparan
                    </>
                  )}
                </button>

                {transparentResult && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadDataUrl(
                        transparentResult.dataUrl,
                        "digestilab-transparent-asset.png"
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh PNG Transparan
                  </button>
                )}
              </div>

              <div className="lg:col-span-7">
                <div
                  className="rounded-2xl border border-slate-200 aspect-[4/3] flex items-center justify-center overflow-hidden p-4"
                  style={{
                    backgroundImage:
                      "linear-gradient(45deg, #E2E8F0 25%, transparent 25%), linear-gradient(-45deg, #E2E8F0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #E2E8F0 75%), linear-gradient(-45deg, transparent 75%, #E2E8F0 75%)",
                    backgroundSize: "18px 18px",
                    backgroundPosition: "0 0, 0 9px, 9px -9px, -9px 0px",
                    backgroundColor: "#F8FAFC",
                  }}
                >
                  {transparentResult ? (
                    <img
                      src={transparentResult.dataUrl}
                      alt={transparentResult.subject}
                      referrerPolicy="no-referrer"
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <div className="bg-white/90 px-5 py-4 rounded-xl border border-slate-200 text-center">
                      <p className="text-xs font-semibold text-slate-700">
                        Pratinjau Kanvas Transparan (Alpha PNG)
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
