import { DEFAULT_STORYBOARD } from '../data/heritagePresets';
import type { CulturalItem, HistoricalSite, StoryboardDocument } from '../types/heritage';

export const STORAGE_KEYS = {
  CUSTOM_SITES: 'jejakdaerah_custom_sites_v1',
  CUSTOM_CULTURE: 'jejakdaerah_custom_culture_v1',
  CUSTOM_REGION_NAME: 'jejakdaerah_custom_region_name_v1',
  STORYBOARD: 'jejakdaerah_storyboard_v1',
} as const;

function safeRead<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota / private browsing errors
  }
}

export function loadCustomSites(): HistoricalSite[] {
  return safeRead<HistoricalSite[]>(STORAGE_KEYS.CUSTOM_SITES, []);
}

export function saveCustomSites(sites: HistoricalSite[]): void {
  safeWrite(STORAGE_KEYS.CUSTOM_SITES, sites);
}

export function loadCustomCulture(): CulturalItem[] {
  return safeRead<CulturalItem[]>(STORAGE_KEYS.CUSTOM_CULTURE, []);
}

export function saveCustomCulture(items: CulturalItem[]): void {
  safeWrite(STORAGE_KEYS.CUSTOM_CULTURE, items);
}

export function loadCustomRegionName(): string {
  return safeRead<string>(STORAGE_KEYS.CUSTOM_REGION_NAME, 'Kota/Kabupaten Tempat Tinggalku');
}

export function saveCustomRegionName(name: string): void {
  safeWrite(STORAGE_KEYS.CUSTOM_REGION_NAME, name);
}

export function loadStoryboard(): StoryboardDocument {
  const loaded = safeRead<StoryboardDocument | null>(STORAGE_KEYS.STORYBOARD, null);
  if (!loaded || !Array.isArray(loaded.panels) || loaded.panels.length !== 4) {
    return DEFAULT_STORYBOARD;
  }
  return {
    ...loaded,
    panels: loaded.panels.map((p) => ({
      ...p,
      stickers: Array.isArray(p.stickers) ? p.stickers : [],
      bubbles: Array.isArray(p.bubbles) ? p.bubbles : [],
    })),
  };
}

export function saveStoryboard(doc: StoryboardDocument): void {
  safeWrite(STORAGE_KEYS.STORYBOARD, doc);
}
