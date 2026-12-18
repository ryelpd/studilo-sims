import {
  DEFAULT_ABIOTIC_CONDITIONS,
  ECOSYSTEM_PRESETS,
} from '../data/ecosystemData';
import type {
  AbioticConditions,
  EcosystemId,
  EnergyDiagramExportMeta,
  FoodWebLink,
} from '../types/ecosystem';
import { buildDefaultEnergyDiagram } from './energyFlowEngine';

export const STORAGE_KEYS = {
  SELECTED_ECOSYSTEM: 'ekolab2d_selected_ecosystem_v1',
  ABIOTIC_CONDITIONS: 'ekolab2d_abiotic_conditions_v1',
  FOOD_WEB_PREFIX: 'ekolab2d_food_web_v1_',
  ENERGY_DIAGRAM: 'ekolab2d_energy_diagram_v1',
} as const;

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return (globalThis as { localStorage?: Storage }).localStorage ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const store = getStorage();
    if (!store) return fallback;
    const raw = store.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    const store = getStorage();
    if (!store) return;
    store.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota / private browsing errors
  }
}

function safeRemove(key: string): void {
  try {
    const store = getStorage();
    if (!store) return;
    store.removeItem(key);
  } catch {
    // ignore
  }
}

export function loadSelectedEcosystem(): EcosystemId {
  const id = safeRead<string>(STORAGE_KEYS.SELECTED_ECOSYSTEM, 'sawah');
  if (id === 'sawah' || id === 'hutan' || id === 'sungai' || id === 'karang') {
    return id;
  }
  return 'sawah';
}

export function saveSelectedEcosystem(ecosystemId: EcosystemId): void {
  safeWrite(STORAGE_KEYS.SELECTED_ECOSYSTEM, ecosystemId);
}

export function loadAbioticConditions(): AbioticConditions {
  const loaded = safeRead<Partial<AbioticConditions> | null>(
    STORAGE_KEYS.ABIOTIC_CONDITIONS,
    null,
  );
  if (
    !loaded ||
    typeof loaded.cahaya !== 'number' ||
    typeof loaded.air !== 'number' ||
    typeof loaded.suhu !== 'number'
  ) {
    return { ...DEFAULT_ABIOTIC_CONDITIONS };
  }
  return {
    cahaya: loaded.cahaya,
    air: loaded.air,
    suhu: loaded.suhu,
  };
}

export function saveAbioticConditions(conditions: AbioticConditions): void {
  safeWrite(STORAGE_KEYS.ABIOTIC_CONDITIONS, conditions);
}

export function loadFoodWebDraft(ecosystemId: EcosystemId): FoodWebLink[] {
  const fallback = ECOSYSTEM_PRESETS[ecosystemId].defaultFoodWebLinks;
  const loaded = safeRead<FoodWebLink[] | null>(
    `${STORAGE_KEYS.FOOD_WEB_PREFIX}${ecosystemId}`,
    null,
  );
  if (!Array.isArray(loaded)) {
    return fallback.map((link) => ({ ...link }));
  }
  return loaded;
}

export function saveFoodWebDraft(
  ecosystemId: EcosystemId,
  links: FoodWebLink[],
): void {
  safeWrite(`${STORAGE_KEYS.FOOD_WEB_PREFIX}${ecosystemId}`, links);
}

export function resetFoodWebDraft(ecosystemId: EcosystemId): FoodWebLink[] {
  safeRemove(`${STORAGE_KEYS.FOOD_WEB_PREFIX}${ecosystemId}`);
  return ECOSYSTEM_PRESETS[ecosystemId].defaultFoodWebLinks.map((link) => ({
    ...link,
  }));
}

export function loadEnergyDiagram(
  ecosystemId: EcosystemId,
): EnergyDiagramExportMeta {
  const preset = ECOSYSTEM_PRESETS[ecosystemId];
  const fallback = buildDefaultEnergyDiagram(preset);
  const loaded = safeRead<EnergyDiagramExportMeta | null>(
    STORAGE_KEYS.ENERGY_DIAGRAM,
    null,
  );
  if (
    !loaded ||
    loaded.module_id !== 'IPAS-SD5-HARMONI-EKOSISTEM-2D' ||
    !Array.isArray(loaded.slots)
  ) {
    return fallback;
  }
  return {
    ...fallback,
    ...loaded,
  };
}

export function saveEnergyDiagram(diagram: EnergyDiagramExportMeta): void {
  safeWrite(STORAGE_KEYS.ENERGY_DIAGRAM, {
    ...diagram,
    updated_at: new Date().toISOString(),
  });
}

export function resetEnergyDiagram(
  ecosystemId: EcosystemId,
): EnergyDiagramExportMeta {
  safeRemove(STORAGE_KEYS.ENERGY_DIAGRAM);
  return buildDefaultEnergyDiagram(ECOSYSTEM_PRESETS[ecosystemId]);
}
