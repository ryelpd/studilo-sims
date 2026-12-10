interface HitMapEntry {
  width: number;
  height: number;
  alpha: Uint8ClampedArray;
}

const hitMapCache = new Map<string, HitMapEntry>();
const pendingLoads = new Map<string, Promise<void>>();

const MAX_HITMAP_DIM = 256;

export function loadHitMap(url: string): Promise<void> {
  if (hitMapCache.has(url)) return Promise.resolve();
  const existing = pendingLoads.get(url);
  if (existing) return existing;

  const promise = new Promise<void>((resolve) => {
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
      resolve();
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const natW = img.naturalWidth || MAX_HITMAP_DIM;
        const natH = img.naturalHeight || MAX_HITMAP_DIM;
        const scale = Math.min(1, MAX_HITMAP_DIM / Math.max(natW, natH));
        const w = Math.max(1, Math.round(natW * scale));
        const h = Math.max(1, Math.round(natH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h).data;
          const alpha = new Uint8ClampedArray(w * h);
          for (let i = 0; i < w * h; i++) {
            alpha[i] = data[i * 4 + 3];
          }
          hitMapCache.set(url, { width: w, height: h, alpha });
        }
      } catch {
        // ignore canvas security/decoding error cleanly
      }
      resolve();
    };
    img.onerror = () => resolve();
    img.src = url;
  }).finally(() => {
    pendingLoads.delete(url);
  });

  pendingLoads.set(url, promise);
  return promise;
}

export async function preloadHitMaps(urls: string[]): Promise<void> {
  await Promise.all(urls.map((u) => loadHitMap(u)));
}

export function getAlphaAt(url: string, nx: number, ny: number): number {
  const entry = hitMapCache.get(url);
  if (!entry) return 0;
  if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return 0;
  const px = Math.min(entry.width - 1, Math.max(0, Math.floor(nx * entry.width)));
  const py = Math.min(entry.height - 1, Math.max(0, Math.floor(ny * entry.height)));
  return entry.alpha[py * entry.width + px] ?? 0;
}

export interface HitLayerTarget {
  id: string;
  url: string;
  /** Vertical offset as fraction of stage height (e.g. -0.02 for upward peel) */
  offsetYFrac?: number;
}

/**
 * Checks layers from TOPMOST (last in stack) to BOTTOMMOST (first in stack)
 * and returns the first layer whose pixel alpha >= threshold.
 */
export function hitTestLayerStack(
  layersTopToBottom: HitLayerTarget[],
  nx: number,
  ny: number,
  threshold = 24
): string | null {
  for (const layer of layersTopToBottom) {
    const adjY = ny - (layer.offsetYFrac ?? 0);
    if (getAlphaAt(layer.url, nx, adjY) >= threshold) {
      return layer.id;
    }
  }
  return null;
}

export function inEllipse(
  x: number,
  y: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): boolean {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

export function inCircle(x: number, y: number, cx: number, cy: number, r: number): boolean {
  return inEllipse(x, y, cx, cy, r, r);
}
