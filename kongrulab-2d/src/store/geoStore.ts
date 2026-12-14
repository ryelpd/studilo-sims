import { createStore } from './createStore';
import type { Pt } from '../math/geom';

/* ============================================================================
 * Global UI state: navigation, canvas view, the drawing tools. Each module
 * keeps its own store (konstruksiStore, syaratStore, segiEmpatStore,
 * istimewaStore) so they stay independent.
 * ========================================================================== */

export type ModuleId = 'konstruksi' | 'syarat' | 'segiempat' | 'istimewa';

export const MODULES: Array<{ id: ModuleId; label: string }> = [
  { id: 'konstruksi', label: 'Konstruksi Segitiga' },
  { id: 'syarat', label: 'Syarat Segitiga' },
  { id: 'segiempat', label: 'Kekongruenan Segi Empat' },
  { id: 'istimewa', label: 'Segi Empat Istimewa' },
];

export interface BoardView {
  cx: number;
  cy: number;
  spanX: number;
}

export interface PlaneSize {
  w: number;
  h: number;
  freeW: number;
}

/** Virtual drawing instruments (top-right "Alat Lukis & Ukur"). */
export interface ToolState {
  ruler: boolean;
  protractor: boolean;
  compass: boolean;
  rulerA: Pt;
  rulerB: Pt;
  protractorC: Pt;
  /** base direction of the protractor's 0° line, degrees */
  protractorRot: number;
  /** pointer arm angle measured from the base line, degrees */
  protractorArm: number;
  compassC: Pt;
  compassR: number;
  /** compass arcs drawn so far */
  arcs: Array<{ c: Pt; r: number; from: number; to: number }>;
}

export interface GeoState {
  activeModule: ModuleId;
  showHud: boolean;
  showGrid: boolean;
  showLabels: boolean;
  inspectorOpen: boolean;
  dragging: boolean;
  plane: PlaneSize;
  view: BoardView;
  viewTarget: BoardView | null;
  resetNonce: number;
  tools: ToolState;
}

export const DEFAULT_VIEW: BoardView = { cx: 6, cy: 3, spanX: 26 };
export const MIN_SPAN = 4;
export const MAX_SPAN = 200;

export const DEFAULT_TOOLS: ToolState = {
  ruler: false,
  protractor: false,
  compass: false,
  rulerA: { x: 0, y: -3 },
  rulerB: { x: 6, y: -3 },
  protractorC: { x: 2, y: -2 },
  protractorRot: 0,
  protractorArm: 60,
  compassC: { x: 8, y: -2 },
  compassR: 3,
  arcs: [],
};

const initial: GeoState = {
  activeModule: 'konstruksi',
  showHud: true,
  showGrid: true,
  showLabels: true,
  inspectorOpen: true,
  dragging: false,
  plane: { w: 1280, h: 800, freeW: 926 },
  view: DEFAULT_VIEW,
  viewTarget: null,
  resetNonce: 0,
  tools: DEFAULT_TOOLS,
};

export const geoStore = createStore<GeoState>(initial, 'kongrulab_ui_v1', (s) => ({
  activeModule: s.activeModule,
  showGrid: s.showGrid,
  showLabels: s.showLabels,
}));

export const useGeo = geoStore.use;
export const setGeo = geoStore.set;
export const getGeo = geoStore.get;

export function setTools(patch: Partial<ToolState>) {
  setGeo((s) => ({ tools: { ...s.tools, ...patch } }));
}

export function animateBoardView(v: BoardView) {
  setGeo({ viewTarget: v });
}

/** Width / height of the free drawing area (minus top pill & dock). */
export function planeAspect() {
  const p = getGeo().plane;
  return p.freeW / Math.max(1, p.h - 220);
}

/** View framing the given points with a margin, keeping clear of the HUD. */
export function frameView(points: Pt[], minSpan = 10, aspect = planeAspect()): BoardView {
  if (points.length === 0) return DEFAULT_VIEW;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  const spanX = Math.min(MAX_SPAN, Math.max(minSpan, (x1 - x0) * 1.3 + 3, ((y1 - y0) * 1.3 + 3) * aspect));
  // the top pill eats more than the dock: shift the centre up a little
  const p = getGeo().plane;
  const ppu = p.freeW / spanX;
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 + 20 / ppu, spanX };
}

/** Registry of per-module reset functions (set by each module). */
const resetters: Partial<Record<ModuleId, () => void>> = {};
export function registerReset(id: ModuleId, fn: () => void) {
  resetters[id] = fn;
}
export function resetCanvas() {
  const s = getGeo();
  resetters[s.activeModule]?.();
  setGeo({ tools: { ...DEFAULT_TOOLS, ruler: s.tools.ruler, protractor: s.tools.protractor, compass: s.tools.compass }, resetNonce: s.resetNonce + 1 });
}
