import { useMemo } from 'react';
import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { logData } from './dataLog';
import {
  EMPTY_COUNTS,
  EMPTY_TOGGLES,
  MAX_COUNT,
  SCENARIOS,
  TOOLS,
  derive,
  fmt,
  lossToMm,
  cumulativeLoss,
  stateAt,
  toolUnavailable,
  usedTools,
  type Plan,
  type PlaceTool,
  type ScenarioId,
  type ToggleTool,
} from '../science/conservation';

/* Modul 4 — Studio Restorasi & Konservasi Tanah Berkelanjutan. */

/** dataTransfer type for dragging a tool from the HUD onto the 3D plot */
export const DND_TYPE = 'text/x-terralab-konservasi';

export interface Placement {
  id: string;
  tool: PlaceTool;
  x: number;
  z: number;
}

export interface PlotPlan {
  toggles: Record<ToggleTool, boolean>;
  pupuk: number;
  placed: Placement[];
}

/** what a click on the plot does */
export type PlotMode = PlaceTool | 'hapus' | null;

export interface KonservasiState {
  scenario: ScenarioId;
  plans: Record<ScenarioId, PlotPlan>;
  mode: PlotMode;
  /** time-lapse month 0–12 */
  month: number;
  playing: boolean;
  /** manual heavy-rain toggle */
  rain: boolean;
  cardOpen: boolean;
}

const emptyPlot = (): PlotPlan => ({ toggles: { ...EMPTY_TOGGLES }, pupuk: 0, placed: [] });

const initial: KonservasiState = {
  scenario: 'lereng',
  plans: { lereng: emptyPlot(), tandus: emptyPlot(), halaman: emptyPlot() },
  mode: null,
  month: 0,
  playing: false,
  rain: false,
  cardOpen: false,
};

export const konservasiStore = createStore<KonservasiState>(initial, 'terralab3d_konservasi_v1', (s) => ({ scenario: s.scenario, plans: s.plans }));
export const useKonservasi = konservasiStore.use;
export const setKonservasi = konservasiStore.set;

export function toPlan(p: PlotPlan): Plan {
  const counts = { ...EMPTY_COUNTS };
  p.placed.forEach((pl) => (counts[pl.tool] += 1));
  return { toggles: p.toggles, pupuk: p.pupuk, counts };
}

export function currentPlan(s = konservasiStore.get()): Plan {
  return toPlan(s.plans[s.scenario]);
}

/** Hook: science plan of the active scenario (memo-friendly selector). */
export function usePlan(): Plan {
  const plot = useKonservasi((s) => s.plans[s.scenario]);
  return useMemo(() => toPlan(plot), [plot]);
}

function patchPlot(fn: (p: PlotPlan) => Partial<PlotPlan>) {
  setKonservasi((s) => {
    const cur = s.plans[s.scenario];
    return { plans: { ...s.plans, [s.scenario]: { ...cur, ...fn(cur) } } };
  });
}

export function setScenario(id: ScenarioId) {
  setKonservasi({ scenario: id, month: 0, playing: false, mode: null });
}

export function toggleTool(t: ToggleTool, value?: boolean) {
  if (toolUnavailable(konservasiStore.get().scenario, t)) return;
  patchPlot((p) => ({ toggles: { ...p.toggles, [t]: value ?? !p.toggles[t] } }));
}

export function setPupuk(v: number) {
  patchPlot(() => ({ pupuk: Math.max(0, Math.min(200, Math.round(v))) }));
}

export function setMode(m: PlotMode) {
  setKonservasi((s) => ({ mode: s.mode === m ? null : m }));
}

let seq = 0;
export function placeAt(tool: PlaceTool, x: number, z: number) {
  const plot = konservasiStore.get().plans[konservasiStore.get().scenario];
  if (plot.placed.filter((p) => p.tool === tool).length >= MAX_COUNT[tool]) return false;
  const id = `${tool}-${Date.now().toString(36)}-${(seq++).toString(36)}`;
  patchPlot((p) => ({ placed: [...p.placed, { id, tool, x, z }] }));
  return true;
}

export function removePlacement(id: string) {
  patchPlot((p) => ({ placed: p.placed.filter((x) => x.id !== id) }));
}

export function clearTool(tool: PlaceTool) {
  patchPlot((p) => ({ placed: p.placed.filter((x) => x.tool !== tool) }));
}

export function setMonth(m: number) {
  setKonservasi({ month: Math.max(0, Math.min(12, m)), playing: false });
}

export function togglePlay() {
  setKonservasi((s) => ({ playing: !s.playing, month: !s.playing && s.month >= 12 ? 0 : s.month, mode: null }));
}

export function logPlan() {
  const s = konservasiStore.get();
  const plan = currentPlan(s);
  const sc = SCENARIOS[s.scenario];
  const m = Math.round(s.month * 10) / 10;
  const st = stateAt(s.scenario, plan, m);
  const d = derive(s.scenario, plan, m, st);
  const tools = usedTools(plan)
    .map((t) => (t === 'pupuk' ? `Pupuk ${plan.pupuk}%` : TOOLS[t].kind === 'place' ? `${TOOLS[t].label} ×${plan.counts[t as PlaceTool]}` : TOOLS[t].label))
    .join(', ');
  logData('konservasi', `Restorasi · ${sc.short}`, {
    Bulan: m,
    Intervensi: tools || '(belum ada)',
    'Porositas (%)': Math.round(st.porosity),
    'Ketahanan erosi': Math.round(st.erosionRes),
    pH: Number(st.pH.toFixed(1)),
    'Hara (/100)': Math.round(st.nutrients),
    'Organisme (/100)': Math.round(st.organisms),
    'Humus (%)': Number(st.humus.toFixed(1)),
    'Cacing (ekor/m²)': d.worms,
    'Erosi (t/ha/th)': Number(d.soilLoss.toFixed(1)),
    'Tanah hilang s.d. bulan ini (mm)': Number(lossToMm(cumulativeLoss(s.scenario, plan, m)).toFixed(2)),
    'Skor Fisik': d.scores.fisik,
    'Skor Kimia': d.scores.kimia,
    'Skor Biologis': d.scores.biologis,
  });
  return fmt(m, 0);
}

registerReset('konservasi', () => konservasiStore.set({ ...initial, plans: { ...konservasiStore.get().plans, [konservasiStore.get().scenario]: emptyPlot() }, scenario: konservasiStore.get().scenario }));
