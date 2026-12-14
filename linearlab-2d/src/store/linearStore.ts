import { createStore } from './createStore';
import { CASE_PRESETS, LinearEq, LinearSystem } from '../math/spldv';

/* ============================================================================
 * Global state: navigation, view, board window and Modul 1 (Konstruktor).
 * Modul 2 and Modul 3 keep their own stores (methodStore / modelStore).
 * ========================================================================== */

export type ModuleId = 'konstruktor' | 'metode' | 'masalah';
export type MethodTab = 'grafik' | 'substitusi' | 'eliminasi' | 'banding';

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

export interface LinearState {
  activeModule: ModuleId;
  methodTab: MethodTab;
  showHud: boolean;
  showGrid: boolean;
  showLabels: boolean;
  inspectorOpen: boolean;
  /** true while a probe / block drag is active */
  dragging: boolean;
  plane: PlaneSize;
  /** current visible window of the Cartesian board */
  view: BoardView;
  /** when set, the board eases `view` toward it (then clears it) */
  viewTarget: BoardView | null;
  resetNonce: number;

  // Modul 1
  system: LinearSystem;
  probe: { x: number; y: number };
  showProbe: boolean;
  snapProbe: boolean;
}

export const DEFAULT_VIEW: BoardView = { cx: 3, cy: 2, spanX: 22 };

export const DEFAULT_SYSTEM: LinearSystem = CASE_PRESETS.unique;

const initial: LinearState = {
  activeModule: 'konstruktor',
  methodTab: 'grafik',
  showHud: true,
  showGrid: true,
  showLabels: true,
  inspectorOpen: true,
  dragging: false,
  plane: { w: 1280, h: 800, freeW: 916 },
  view: DEFAULT_VIEW,
  viewTarget: null,
  resetNonce: 0,
  system: DEFAULT_SYSTEM,
  probe: { x: 1, y: 1 },
  showProbe: true,
  snapProbe: true,
};

export const linearStore = createStore<LinearState>(initial, 'linearlab_ui_v1', (s) => ({
  showGrid: s.showGrid,
  showLabels: s.showLabels,
  system: s.system,
}));

export const useLinear = linearStore.use;
export const setLinear = linearStore.set;
export const getLinear = linearStore.get;

export function setEquation(which: 1 | 2, patch: Partial<LinearEq>) {
  setLinear((s) => ({
    system: which === 1 ? { ...s.system, eq1: { ...s.system.eq1, ...patch } } : { ...s.system, eq2: { ...s.system.eq2, ...patch } },
  }));
}

export function setBoardView(v: Partial<BoardView>) {
  setLinear((s) => ({ view: { ...s.view, ...v }, viewTarget: null }));
}

/** Smoothly moves the board window to `v` (eased by the board each frame). */
export function animateBoardView(v: BoardView) {
  setLinear({ viewTarget: v });
}

export const MIN_SPAN = 2;
export const MAX_SPAN = 2e6;

/**
 * Picks a view that frames the given graph-space points with a margin, using
 * the free area's aspect ratio (defaults to the current canvas).
 */
export function frameView(points: Array<[number, number]>, aspect = planeAspect(), minSpan = 8): BoardView {
  if (points.length === 0) return DEFAULT_VIEW;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const spanX = Math.max(minSpan, (x1 - x0) * 1.5, (y1 - y0) * 1.5 * aspect);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, spanX };
}

/** Width / height of the free drawing area (the part not covered by the inspector). */
export function planeAspect() {
  const p = getLinear().plane;
  return p.freeW / Math.max(1, p.h - 150);
}

export function resetAll() {
  setLinear((s) => ({
    system: DEFAULT_SYSTEM,
    probe: { x: 1, y: 1 },
    viewTarget: DEFAULT_VIEW,
    resetNonce: s.resetNonce + 1,
  }));
}
