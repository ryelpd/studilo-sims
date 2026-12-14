import { createStore } from './createStore';
import { registerLens, registerReset } from './uiStore';
import { logData } from './dataLog';
import { HORIZON_BY_ID, type HorizonId } from '../science/horizons';
import { HORIZON_PROFILE, ORG_GROUPS, soilBiology, HEALTH_LABEL, type OrgGroupId } from '../science/organisms';

/* Modul 2 — Bedah Horizon & Jaring Kehidupan Organisme Tanah. */

export type HorizonSub = '2a' | '2b';
export type LensTarget = 'O' | 'A';

export interface HorizonState {
  sub: HorizonSub;
  // 2A
  horizon: HorizonId | null;
  explode: boolean;
  roots: boolean;
  // 2B
  lensOn: LensTarget;
  /** magnifier position in monolith-local coords (x, y) */
  lensPos: [number, number] | null;
  group: OrgGroupId | null;
  pestisida: boolean;
  pemadatan: boolean;
  cycle: boolean;
}

const initial: HorizonState = {
  sub: '2a',
  horizon: null,
  explode: false,
  roots: true,
  lensOn: 'A',
  lensPos: null,
  group: null,
  pestisida: false,
  pemadatan: false,
  cycle: true,
};

export const horizonStore = createStore<HorizonState>(initial, 'terralab3d_horizon_v1', (s) => ({
  sub: s.sub,
  explode: s.explode,
  roots: s.roots,
  lensOn: s.lensOn,
  cycle: s.cycle,
}));
export const useHorizon = horizonStore.use;
export const setHorizon = horizonStore.set;

export function pickHorizon(id: HorizonId | null) {
  setHorizon((s) => ({ horizon: s.horizon === id ? null : id }));
}

export function pickGroup(id: OrgGroupId | null) {
  setHorizon((s) => ({ group: s.group === id ? null : id }));
}

/** Point the magnifier at horizon O or A (chips); clears the dragged position. */
export function aimLens(t: LensTarget) {
  setHorizon({ lensOn: t, lensPos: null });
}

export function restoreSoil() {
  setHorizon({ pestisida: false, pemadatan: false });
}

export function logHorizon() {
  const id = horizonStore.get().horizon;
  const list: HorizonId[] = id ? [id] : ['O', 'A', 'B', 'C', 'R'];
  list.forEach((h) => {
    const info = HORIZON_BY_ID[h];
    logData('horizon', 'Eksplorasi Horizon', {
      Horizon: `${info.name} (${info.alias})`,
      Kedalaman: HORIZON_PROFILE[h].depth,
      Warna: info.warna,
      'Ukuran butiran': info.butiran,
      'Penetrasi akar': info.akar,
      'Fungsi ekologis': info.fungsi,
      Organisme: info.organisme,
    });
  });
}

export function logBiology() {
  const s = horizonStore.get();
  const b = soilBiology(s);
  const kondisi = s.pestisida && s.pemadatan ? 'Pestisida + pemadatan' : s.pestisida ? 'Pestisida berlebih' : s.pemadatan ? 'Pemadatan alat berat' : 'Normal (sehat)';
  const values: Record<string, string | number> = { Kondisi: kondisi, 'Fokus lensa': `Horizon ${s.lensOn}` };
  ORG_GROUPS.forEach((g) => {
    values[`Populasi ${g.short} (%)`] = Math.round(b.pop[g.id] * 100);
  });
  Object.assign(values, {
    'Laju penguraian (%)': Math.round(b.decomposition * 100),
    'Waktu urai serasah (minggu)': b.litterWeeks >= 52 ? '> 52' : b.litterWeeks,
    'Porositas (%)': b.porosity,
    'Pori udara (%)': b.air,
    'Pori air (%)': b.water,
    'Biopori (per m²)': b.biopores,
    'Infiltrasi (mm/jam)': b.infiltration,
    'Hara N (%)': Math.round(b.nutrients.N * 100),
    'Hara P (%)': Math.round(b.nutrients.P * 100),
    'Hara K (%)': Math.round(b.nutrients.K * 100),
    Status: HEALTH_LABEL[b.health],
  });
  logData('horizon', 'Organisme & Daur Hara', values);
}

registerReset('horizon', () => horizonStore.set({ ...initial, sub: horizonStore.get().sub }));
registerLens('horizon', 'Kaca pembesar: perbesar horizon O & A untuk melihat organisme tanah dan daur hara');
