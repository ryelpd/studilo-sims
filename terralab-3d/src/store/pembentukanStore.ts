import { createStore } from './createStore';
import { registerLens, registerReset } from './uiStore';
import { logData } from './dataLog';
import { REGIONS, formSoil, type Factors, type RegionId } from '../science/formation';
import type { ComponentId, FunctionId, SampleSite } from '../science/composition';

/* Modul 1 — Komposisi, Fungsi & Pembentukan Tanah (CLORPT). */

export type PembentukanSub = '1a' | '1b';

export interface PembentukanState {
  sub: PembentukanSub;
  // 1A
  site: SampleSite;
  /** clod split into components (scanned) */
  scanned: boolean;
  component: ComponentId | null;
  fn: FunctionId | null;
  // 1B
  region: RegionId | null;
  factors: Factors;
  playing: boolean;
  rain: boolean;
}

const initial: PembentukanState = {
  sub: '1a',
  site: 'kebun',
  scanned: false,
  component: null,
  fn: null,
  region: 'merapi',
  factors: { ...REGIONS.merapi.factors, years: 0 },
  playing: false,
  rain: false,
};

export const pembentukanStore = createStore<PembentukanState>(initial, 'terralab3d_pembentukan_v1', (s) => ({
  sub: s.sub,
  site: s.site,
  region: s.region,
  factors: s.factors,
}));
export const usePembentukan = pembentukanStore.use;
export const setPembentukan = pembentukanStore.set;

export function setFactor<K extends keyof Factors>(k: K, v: Factors[K]) {
  setPembentukan((s) => ({ factors: { ...s.factors, [k]: v }, region: k === 'years' ? s.region : null }));
}

export function loadRegion(id: RegionId) {
  setPembentukan((s) => ({ region: id, factors: { ...REGIONS[id].factors, years: s.factors.years } }));
}

export function setYears(years: number) {
  setPembentukan((s) => ({ factors: { ...s.factors, years }, playing: false }));
}

export function logProfile() {
  const { factors, region } = pembentukanStore.get();
  const p = formSoil(factors);
  logData('pembentukan', 'Simulasi Pembentukan Tanah', {
    Wilayah: region ? REGIONS[region].label : 'Kustom',
    'Curah hujan (mm/th)': factors.rain,
    'Suhu (°C)': factors.temp,
    'Organisme (%)': factors.organisms,
    'Lereng (°)': factors.slope,
    'Bahan induk': factors.parent,
    'Waktu (tahun)': Math.round(factors.years),
    'O (cm)': Math.round(p.O),
    'A (cm)': Math.round(p.A),
    'B (cm)': Math.round(p.B),
    'Solum A+B (cm)': Math.round(p.solum),
    pH: Number(p.pH.toFixed(1)),
    'Kesuburan (%)': p.fertility,
  });
}

registerReset('pembentukan', () => pembentukanStore.set({ ...initial, sub: pembentukanStore.get().sub }));
registerLens('pembentukan', 'Lihat pori-pori tanah: butiran mineral, air, udara, dan humus');
