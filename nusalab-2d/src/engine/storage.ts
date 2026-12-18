import { DEFAULT_ANALYSIS_CARD } from '../data/nusalabData';
import type { ModuleId, StudentAnalysisCard } from '../types/geography';

export const STORAGE_KEYS = {
  activeModule: 'nusalab_active_module_v1',
  monsoonMonth: 'nusalab_monsoon_month_v1',
  analysisCard: 'nusalab_analysis_card_v1',
} as const;

function hasStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadActiveModule(): ModuleId {
  if (!hasStorage()) return 'peta';
  try {
    const val = window.localStorage.getItem(STORAGE_KEYS.activeModule);
    if (val === 'peta' || val === 'zamrud' || val === 'bentang' || val === 'masyarakat') {
      return val;
    }
  } catch {
    // ignore storage errors
  }
  return 'peta';
}

export function saveActiveModule(mod: ModuleId): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.activeModule, mod);
  } catch {
    // ignore
  }
}

export function loadMonsoonMonth(): number {
  if (!hasStorage()) return 0;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.monsoonMonth);
    const num = raw !== null ? Number(raw) : 0;
    if (Number.isFinite(num) && num >= 0 && num <= 11) return Math.round(num);
  } catch {
    // ignore
  }
  return 0;
}

export function saveMonsoonMonth(month: number): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.monsoonMonth, String(month));
  } catch {
    // ignore
  }
}

export function loadAnalysisCard(): StudentAnalysisCard {
  if (!hasStorage()) return { ...DEFAULT_ANALYSIS_CARD };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.analysisCard);
    if (!raw) return { ...DEFAULT_ANALYSIS_CARD };
    const parsed = JSON.parse(raw) as Partial<StudentAnalysisCard>;
    return {
      studentName: typeof parsed.studentName === 'string' ? parsed.studentName : '',
      myRegionTerrain: parsed.myRegionTerrain ?? DEFAULT_ANALYSIS_CARD.myRegionTerrain,
      livelihoodFocus: parsed.livelihoodFocus ?? DEFAULT_ANALYSIS_CARD.livelihoodFocus,
      cultureFoodFocus: parsed.cultureFoodFocus ?? DEFAULT_ANALYSIS_CARD.cultureFoodFocus,
      transportFocus: parsed.transportFocus ?? DEFAULT_ANALYSIS_CARD.transportFocus,
    };
  } catch {
    return { ...DEFAULT_ANALYSIS_CARD };
  }
}

export function saveAnalysisCard(card: StudentAnalysisCard): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.analysisCard, JSON.stringify(card));
  } catch {
    // ignore
  }
}
