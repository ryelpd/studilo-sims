import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { DEFAULT_LEVELS, PILLAR_IDS, RISK_IDS, clamp01, type PillarId, type PillarLevels, type ResponseId, type RiskId, type ScenarioId, type TechniqueId } from '../science/pencegahan';

/* ============================================================================
 * Modul 4 state. Notes (Rencana Ketahanan Diri) and favourite refusal
 * sentences are personal and survive "Reset modul"; only the simulation state
 * is reset. Transient fields (shield event log) are not persisted.
 * ========================================================================== */

export type SubLab = 'perisai' | 'skenario';

export interface ShieldEvent {
  id: number;
  risk: RiskId;
  deflected: boolean;
  /** pillar that mattered most (strongest guard if deflected, weakest guard if not) */
  pillar: PillarId;
}

export interface PencegahanState {
  sub: SubLab;
  levels: PillarLevels;
  activeRisks: RiskId[];
  selPillar: PillarId;
  selRisk: RiskId | null;
  running: boolean;
  notes: Record<PillarId, string>;
  planName: string;
  scenario: ScenarioId;
  response: ResponseId | null;
  selStep: TechniqueId | null;
  favorites: string[];
  /* transient */
  events: ShieldEvent[];
}

const emptyNotes = Object.fromEntries(PILLAR_IDS.map((p) => [p, ''])) as Record<PillarId, string>;

const initial: PencegahanState = {
  sub: 'perisai',
  levels: { ...DEFAULT_LEVELS },
  activeRisks: [...RISK_IDS],
  selPillar: 'literasi',
  selRisk: null,
  running: true,
  notes: emptyNotes,
  planName: '',
  scenario: 'rokok',
  response: null,
  selStep: null,
  favorites: [],
  events: [],
};

export const pencegahanStore = createStore<PencegahanState>(initial, 'neurosafe2d_pencegahan_v1', ({ events: _e, selRisk: _r, ...keep }) => keep);

export const usePc = pencegahanStore.use;
export const setPc = pencegahanStore.set;
export const getPc = pencegahanStore.get;

// guard against older / partial persisted state
{
  const s = getPc();
  const levels = { ...DEFAULT_LEVELS, ...(s.levels ?? {}) };
  for (const p of PILLAR_IDS) levels[p] = clamp01(Number(levels[p]));
  setPc({
    levels,
    notes: { ...emptyNotes, ...(s.notes ?? {}) },
    activeRisks: Array.isArray(s.activeRisks) ? s.activeRisks.filter((r) => RISK_IDS.includes(r)) : [...RISK_IDS],
    favorites: Array.isArray(s.favorites) ? s.favorites : [],
    events: [],
  });
}

export function setLevel(p: PillarId, v: number) {
  setPc((s) => ({ levels: { ...s.levels, [p]: Math.round(clamp01(v) * 20) / 20 }, selPillar: p }));
}

export function setAllLevels(v: number) {
  setPc({ levels: Object.fromEntries(PILLAR_IDS.map((p) => [p, clamp01(v)])) as PillarLevels });
}

export function toggleRisk(r: RiskId) {
  setPc((s) => ({ activeRisks: s.activeRisks.includes(r) ? s.activeRisks.filter((x) => x !== r) : RISK_IDS.filter((x) => x === r || s.activeRisks.includes(x)) }));
}

export function setNote(p: PillarId, text: string) {
  setPc((s) => ({ notes: { ...s.notes, [p]: text.slice(0, 600) } }));
}

export function clearNotes() {
  setPc({ notes: { ...emptyNotes } });
}

export function toggleFavorite(id: string) {
  setPc((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [...s.favorites, id] }));
}

export function pushEvent(e: Omit<ShieldEvent, 'id'>) {
  setPc((s) => ({ events: [{ ...e, id: (s.events[0]?.id ?? 0) + 1 }, ...s.events].slice(0, 6) }));
}

registerReset('pencegahan', () =>
  setPc((s) => ({
    ...initial,
    sub: s.sub,
    scenario: s.scenario,
    notes: s.notes,
    planName: s.planName,
    favorites: s.favorites,
    levels: { ...DEFAULT_LEVELS },
    activeRisks: [...RISK_IDS],
    events: [],
  })),
);
