import { createStore } from './createStore';
import { logData } from './dataLog';
import { registerReset } from './uiStore';
import { SAMPLE_BY_ID, SOIL_BY_ID, dilutedPh, sci, ecologyStatus, indicators, record, type M2Record, type NaturalId, type SampleId, type SoilId } from '../science/asambasa';
import { ghs } from '../science/ph';

/* ============================================================================
 * Modul 2 — Asam-Basa & Tanah. Persisted state of the three sub-labs.
 * `m2_acid_base_soil` mirrors the PRD JSON schema for the last observation.
 * ========================================================================== */

export type AsamBasaMode = 'skala' | 'indikator' | 'tanah';
export type IndicatorTool = 'lakmus_merah' | 'lakmus_biru' | 'universal' | 'kubis' | 'kunyit' | 'sepatu' | 'meter';
export type Focus = 'sampel' | 'lakmus' | 'universal' | 'alami' | 'meter' | 'lampu' | 'ion' | 'dampak';

/** One row of the 2B results table (per sample). */
export type TestRow = Partial<Record<IndicatorTool, string>> & { universalPh?: number; meterPh?: number };

export interface AsamBasaState {
  mode: AsamBasaMode;
  focus: Focus;
  /* 2A */
  sample: SampleId | null;
  /** number of 10× dilution steps applied (0 … MAX_DILUTION) */
  dilution: number;
  /* 2B */
  testSample: SampleId;
  /** which natural extracts have been ground in the mortar */
  extracts: Record<NaturalId, boolean>;
  results: Partial<Record<SampleId, TestRow>>;
  /* 2C */
  soil: SoilId;
  /** measured readings per soil sample */
  soilTests: Partial<Record<SoilId, { meter?: number; universal?: number; lakmus?: string }>>;
  /** PRD record */
  m2_acid_base_soil: M2Record | null;
}

export const MAX_DILUTION = 4;

const initial: AsamBasaState = {
  mode: 'skala',
  focus: 'sampel',
  sample: null,
  dilution: 0,
  testSample: 'lemon',
  extracts: { kubis: false, kunyit: false, sepatu: false },
  results: {},
  soil: 'tanah_masam',
  soilTests: {},
  m2_acid_base_soil: null,
};

export const asamBasaStore = createStore<AsamBasaState>(initial, 'reaksilab2d_asambasa_v1');
export const useAsamBasa = asamBasaStore.use;
export const getAsamBasa = asamBasaStore.get;
export const setAsamBasa = asamBasaStore.set;

registerReset('asambasa', () => asamBasaStore.set({ ...initial, mode: asamBasaStore.get().mode }));

/* ------------------------------------------------------------------- 2A ---- */

export function currentPh(): number | null {
  const s = getAsamBasa();
  if (!s.sample) return null;
  return dilutedPh(SAMPLE_BY_ID[s.sample], 10 ** s.dilution);
}

export function selectSample(id: SampleId) {
  const ph = SAMPLE_BY_ID[id].ph;
  setAsamBasa({ sample: id, dilution: 0, focus: 'sampel', m2_acid_base_soil: record(id, ph, null) });
  logData('asambasa', '2A Skala pH', { Sampel: SAMPLE_BY_ID[id].name, pH: ph, '[H⁺] (mol/L)': sci(10 ** -ph, 2), GHS: ghs(ph) });
}

export function addWater() {
  const s = getAsamBasa();
  if (!s.sample || s.dilution >= MAX_DILUTION) return;
  const sm = SAMPLE_BY_ID[s.sample];
  const n = s.dilution + 1;
  const before = dilutedPh(sm, 10 ** s.dilution);
  const ph = dilutedPh(sm, 10 ** n);
  setAsamBasa({ dilution: n, m2_acid_base_soil: record(s.sample, ph, null) });
  logData('asambasa', '2A Pengenceran 10×', {
    Sampel: sm.name,
    Langkah: n,
    'Faktor total': `${(10 ** n).toLocaleString('id-ID')}×`,
    'Volume (mL)': '10 + 90 air = 100',
    'pH awal': Number(before.toFixed(2)),
    'pH akhir': Number(ph.toFixed(2)),
    'ΔpH': Number((ph - before).toFixed(2)),
    '[H⁺] (mol/L)': sci(10 ** -ph, 2),
  });
}

export function undoWater() {
  setAsamBasa((s) => ({ dilution: Math.max(0, s.dilution - 1) }));
}

/* ------------------------------------------------------------------- 2B ---- */

const TOOL_NAME: Record<IndicatorTool, string> = {
  lakmus_merah: 'Lakmus merah',
  lakmus_biru: 'Lakmus biru',
  universal: 'Indikator universal',
  kubis: 'Ekstrak kubis ungu',
  kunyit: 'Ekstrak kunyit',
  sepatu: 'Ekstrak bunga sepatu',
  meter: 'pH meter digital',
};

/** Record one indicator test on the current 2B sample (and log it). */
export function recordTest(tool: IndicatorTool) {
  const s = getAsamBasa();
  const sm = SAMPLE_BY_ID[s.testSample];
  const ind = indicators(sm.ph);
  const row: TestRow = { ...(s.results[sm.id] ?? {}) };
  let result = '';
  let hex = '';
  switch (tool) {
    case 'lakmus_merah':
      result = ind.lakmusMerah.name;
      hex = ind.lakmusMerah.hex;
      break;
    case 'lakmus_biru':
      result = ind.lakmusBiru.name;
      hex = ind.lakmusBiru.hex;
      break;
    case 'universal':
      result = ind.universal.name;
      hex = ind.universal.hex;
      break;
    case 'kubis':
      result = ind.kubis.name;
      hex = ind.kubis.hex;
      break;
    case 'kunyit':
      result = ind.kunyit.name;
      hex = ind.kunyit.hex;
      break;
    case 'sepatu':
      result = ind.sepatu.name;
      hex = ind.sepatu.hex;
      break;
    case 'meter':
      result = sm.ph.toFixed(1).replace('.', ',');
      row.meterPh = Math.round(sm.ph * 10) / 10;
      break;
  }
  row[tool] = result;
  setAsamBasa({ results: { ...s.results, [sm.id]: row }, m2_acid_base_soil: record(sm.id, sm.ph, null) });
  logData('asambasa', '2B Uji Indikator', { Sampel: sm.name, Indikator: TOOL_NAME[tool], Hasil: result, ...(hex ? { Warna: hex.toUpperCase() } : {}) });
}

/** Universal strip read against the swatch card. */
export function recordUniversalMatch(phRead: number) {
  const s = getAsamBasa();
  const id = s.testSample;
  const row: TestRow = { ...(s.results[id] ?? {}), universalPh: phRead };
  setAsamBasa({ results: { ...s.results, [id]: row } });
  logData('asambasa', '2B Kartu Pembanding Warna', { Sampel: SAMPLE_BY_ID[id].name, 'pH dari kartu': phRead });
}

export function grindExtract(id: NaturalId) {
  setAsamBasa((s) => ({ extracts: { ...s.extracts, [id]: true }, focus: 'alami' }));
}

/* ------------------------------------------------------------------- 2C ---- */

export function recordSoil(kind: 'meter' | 'universal' | 'lakmus', value: number | string) {
  const s = getAsamBasa();
  const soil = SOIL_BY_ID[s.soil];
  const prev = s.soilTests[s.soil] ?? {};
  setAsamBasa({
    soilTests: { ...s.soilTests, [s.soil]: { ...prev, [kind]: value } },
    focus: 'dampak',
    m2_acid_base_soil: record(soil.id, soil.ph, ecologyStatus(soil)),
  });
  logData('asambasa', '2C pH Tanah & Lingkungan', {
    Sampel: soil.name,
    Alat: kind === 'meter' ? 'pH meter' : kind === 'universal' ? 'Indikator universal' : 'Lakmus merah & biru',
    Hasil: typeof value === 'number' ? value : value,
    'Status ekologi': ecologyStatus(soil),
  });
}
