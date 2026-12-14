import { createStore } from './createStore';
import { Pt, ShapeKind, SHAPE_PRESETS, Transform, TransformKind, defaultTransform } from '../math/transform';

/* ============================================================================
 * Global state: navigation, canvas view, the pre-image polygon, the active
 * transformation per tab and the animation progress (Modul 1 & 2).
 * Modul 3 keeps its own store.
 * ========================================================================== */

export type ModuleId = 'transformasi' | 'sifat' | 'komposisi';

/** Visible window of the Cartesian plane (graph units). */
export interface BoardView {
  /** graph point shown at the centre of the free area (left of the inspector) */
  cx: number;
  cy: number;
  /** graph units across the free area's width */
  spanX: number;
}

/** Canvas size in CSS px; freeW excludes the inspector card. */
export interface PlaneSize {
  w: number;
  h: number;
  freeW: number;
}

export interface GeoState {
  activeModule: ModuleId;
  tab: TransformKind;
  showHud: boolean;
  showGrid: boolean;
  /** helper overlays: vectors, perpendiculars, arcs, rays */
  showHelpers: boolean;
  showCoords: boolean;
  snap: boolean;
  inspectorOpen: boolean;
  dragging: boolean;
  plane: PlaneSize;
  view: BoardView;
  viewTarget: BoardView | null;
  resetNonce: number;

  shape: ShapeKind;
  vertices: Pt[];
  /** one remembered parameter set per transformation tab */
  transforms: Record<TransformKind, Transform>;
  /** animation progress 0..1 (1 = image fully shown) */
  progress: number;
  playing: boolean;

  // Modul 2
  overlay: boolean;
  /** 0..1 progress of the "tumpuk" (stack) animation */
  overlayT: number;
  notes: string;
}

export const DEFAULT_VIEW: BoardView = { cx: 1, cy: 1, spanX: 24 };
export const MIN_SPAN = 2;
export const MAX_SPAN = 400;

const TRANSFORM_KINDS: TransformKind[] = ['translasi', 'refleksi', 'rotasi', 'dilatasi'];

const initialTransforms = () =>
  Object.fromEntries(TRANSFORM_KINDS.map((k) => [k, defaultTransform(k)])) as Record<TransformKind, Transform>;

const initial: GeoState = {
  activeModule: 'transformasi',
  tab: 'translasi',
  showHud: true,
  showGrid: true,
  showHelpers: true,
  showCoords: true,
  snap: true,
  inspectorOpen: true,
  dragging: false,
  plane: { w: 1280, h: 800, freeW: 916 },
  view: DEFAULT_VIEW,
  viewTarget: null,
  resetNonce: 0,
  shape: 'segitiga',
  vertices: SHAPE_PRESETS.segitiga,
  transforms: initialTransforms(),
  progress: 1,
  playing: false,
  overlay: false,
  overlayT: 0,
  notes: '',
};

export const geoStore = createStore<GeoState>(initial, 'transgeolab_ui_v1', (s) => ({
  showGrid: s.showGrid,
  showHelpers: s.showHelpers,
  showCoords: s.showCoords,
  snap: s.snap,
  shape: s.shape,
  vertices: s.vertices,
  transforms: s.transforms,
  notes: s.notes,
}));

export const useGeo = geoStore.use;
export const setGeo = geoStore.set;
export const getGeo = geoStore.get;

/** The transformation currently selected by the tab. */
export function useActiveTransform(): Transform {
  const tab = useGeo((s) => s.tab);
  return useGeo((s) => s.transforms[tab]) ?? defaultTransform(tab);
}

export function patchTransform(patch: Partial<Transform>) {
  setGeo((s) => ({
    transforms: { ...s.transforms, [s.tab]: { ...s.transforms[s.tab], ...patch } as Transform },
  }));
}

export function setVertex(i: number, p: Pt) {
  setGeo((s) => ({ vertices: s.vertices.map((v, j) => (j === i ? p : v)), shape: s.shape === 'bebas' ? 'bebas' : s.shape }));
}

export function setShape(shape: ShapeKind) {
  setGeo({ shape, vertices: SHAPE_PRESETS[shape], progress: 1, overlay: false, overlayT: 0 });
}

export function animateBoardView(v: BoardView) {
  setGeo({ viewTarget: v });
}

/** Width / height of the free drawing area. */
export function planeAspect() {
  const p = getGeo().plane;
  return p.freeW / Math.max(1, p.h - 150);
}

/** View that frames the points with a margin. */
export function frameView(points: Pt[], aspect = planeAspect(), minSpan = 10): BoardView {
  if (points.length === 0) return DEFAULT_VIEW;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  const spanX = Math.min(MAX_SPAN, Math.max(minSpan, (x1 - x0) * 1.35 + 2, ((y1 - y0) * 1.35 + 2) * aspect));
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, spanX };
}

export function resetAll() {
  setGeo((s) => ({
    shape: 'segitiga',
    vertices: SHAPE_PRESETS.segitiga,
    transforms: initialTransforms(),
    progress: 1,
    playing: false,
    overlay: false,
    overlayT: 0,
    viewTarget: DEFAULT_VIEW,
    resetNonce: s.resetNonce + 1,
  }));
}
