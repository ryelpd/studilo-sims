/* ============================================================================
 * Helpers for layered Nano Banana 3 art produced by scripts/generate_layers.py
 * (manifest: { width, height, layers: [{ id, file, bbox: [x,y,w,h], centroid,
 * mask, centerline? }], anchors }). All coordinates are canvas pixels.
 * ========================================================================== */

export type Pt = [number, number];

export interface LayerInfo {
  id: string;
  file: string;
  bbox: number[];
  centroid: number[];
  mask: { w: number; h: number; bits: string } | null;
  centerline?: number[][];
  /** bboxes of separate blobs ("components" option) */
  pieces?: number[][];
}

export interface LayerManifest {
  set: string;
  width: number;
  height: number;
  base: string;
  layers: LayerInfo[];
  anchors: Record<string, number[]>;
}

export const layerHref = (m: LayerManifest, l: LayerInfo) => `${import.meta.env.BASE_URL}assets/layers/${m.set}/${l.file}`;

export function layerById(m: LayerManifest, id: string): LayerInfo {
  const l = m.layers.find((x) => x.id === id);
  if (!l) throw new Error(`layer ${id} missing in ${m.set}`);
  return l;
}

/** Point inside a layer's bbox given fractions (0…1). */
export const atBox = (l: LayerInfo, fx: number, fy: number): Pt => [l.bbox[0] + l.bbox[2] * fx, l.bbox[1] + l.bbox[3] * fy];

const decoded = new Map<string, Uint8Array>();

/** Is canvas point (x, y) inside the layer's (coarse) alpha mask? */
export function hitLayer(m: LayerManifest, l: LayerInfo, x: number, y: number): boolean {
  if (!l.mask) return false;
  const [bx, by, bw, bh] = l.bbox;
  if (x < bx || y < by || x > bx + bw || y > by + bh) return false;
  const key = `${m.set}/${l.id}`;
  let bits = decoded.get(key);
  if (!bits) {
    const bin = atob(l.mask.bits);
    bits = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bits[i] = bin.charCodeAt(i);
    decoded.set(key, bits);
  }
  const mx = Math.floor((x / m.width) * l.mask.w);
  const my = Math.floor((y / m.height) * l.mask.h);
  if (mx < 0 || my < 0 || mx >= l.mask.w || my >= l.mask.h) return false;
  const i = my * l.mask.w + mx;
  return ((bits[i >> 3] >> (7 - (i & 7))) & 1) === 1;
}

/** Polyline with arc-length lookup. */
export function polyline(pts: Pt[]) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1] || 1;
  return {
    pts,
    len,
    /** point at fraction s ∈ [0, 1] */
    at(s: number): Pt {
      const d = Math.min(1, Math.max(0, s)) * len;
      let i = 1;
      while (i < cum.length - 1 && cum[i] < d) i++;
      const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
    },
    /** fraction of the path at cumulative index i */
    fracAt: (i: number) => cum[i] / len,
  };
}

/** Thin out a polyline (keep every n-th point plus the last). */
export function every(pts: Pt[], n: number): Pt[] {
  const out = pts.filter((_, i) => i % n === 0);
  if (out[out.length - 1] !== pts[pts.length - 1]) out.push(pts[pts.length - 1]);
  return out;
}
