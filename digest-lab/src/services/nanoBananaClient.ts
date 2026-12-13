export interface NanoBananaStatus {
  configured: boolean;
  model: string;
  capabilities: string[];
  decomposableAssets: Array<{
    id: string;
    label: string;
    aspectRatio: string;
    layerCount: number;
    layerNames: string[];
  }>;
  svgPresets: Array<{
    id: string;
    label: string;
    aspectRatio: string;
  }>;
}

export interface DecomposedRasterLayer {
  index: number;
  name: string;
  mimeType: string;
  dataUrl: string;
  isBackground: boolean;
}

export interface DecomposeLayersResponse {
  model: string;
  task: "RASTER_LAYER_DECOMPOSITION";
  assetId: string;
  label: string;
  aspectRatio: string;
  layers: DecomposedRasterLayer[];
}

export interface LayeredSvgResponse {
  model: string;
  task: "SVG_LAYERING";
  label: string;
  aspectRatio: string;
  svgMarkup: string;
  previewDataUrl: string;
  notes: string;
}

export interface TransparentAssetResponse {
  model: string;
  background: "TRANSPARENT";
  subject: string;
  mimeType: string;
  dataUrl: string;
}

export async function fetchNanoBananaStatus(): Promise<NanoBananaStatus> {
  const res = await fetch("/api/nano-banana/status");
  if (!res.ok) {
    throw new Error("Gagal memeriksa status layanan Nano Banana 3.");
  }
  return res.json();
}

export async function requestLayeredSvg(payload: {
  presetId?: string;
  prompt?: string;
  aspectRatio?: string;
}): Promise<LayeredSvgResponse> {
  const res = await fetch("/api/nano-banana/layered-svg", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Gagal menghasilkan SVG berlapis.");
  }
  return data;
}

export async function requestRasterLayerDecomposition(payload: {
  assetKey: string;
  layers?: string[];
}): Promise<DecomposeLayersResponse> {
  const res = await fetch("/api/nano-banana/decompose-layers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Gagal mendekomposisi layer gambar.");
  }
  return data;
}

export async function requestTransparentAsset(payload: {
  subject: string;
}): Promise<TransparentAssetResponse> {
  const res = await fetch("/api/nano-banana/transparent-asset", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Gagal menghasilkan aset PNG transparan.");
  }
  return data;
}
