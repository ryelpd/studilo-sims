import { useSyncExternalStore } from 'react';
import {
  BOYLE_V0_ML,
  DayTime,
  FluidId,
  MaterialId,
  ModuleId,
  SOLID_OBJECTS,
  SolidObjectId,
} from '../physics/fluidEngine';

/* ============================================================================
 * Global simulation state. A tiny external store: read with useBaro(selector),
 * write with setBaro(partial) from anywhere (HUD, scenes, pointer handlers).
 * ========================================================================== */

export type CameraPreset = 'iso' | 'front' | 'cutaway';
export type QualityPreset = 'high' | 'balanced' | 'lite';

export type HidroSub = 'hidrostatis' | 'bejana' | 'pascal';
export type ArchSub = 'archimedes' | 'teknologi';
export type UdaraSub = 'boyle' | 'atmosfer';
export type BioSub = 'darah' | 'xilem';
export type TeknologiView = 'kapalSelam' | 'kapal';
export type BoyleApp = 'piston' | 'suntik' | 'pompa';
export type AtmosView = 'ketinggian' | 'angin' | 'balon' | 'gelembung';
export type BejanaMode = 'satu' | 'dua';

export interface ObservationLog {
  id: string;
  timestamp: string;
  module: string;
  subLab: string;
  parameters: string;
  measurement: string;
  conclusion: string;
}

export interface BaroState {
  // Shell
  activeModule: ModuleId;
  cameraPreset: CameraPreset;
  cameraNonce: number;
  quality: QualityPreset;
  showHud: boolean;
  showLogModal: boolean;
  showVectors: boolean;
  logs: ObservationLog[];

  // Modul 1 — Padat
  padatObject: SolidObjectId;
  padatMassKg: number;
  padatContact: number; // index into SOLID_OBJECTS[obj].contacts
  padatHeatmap: boolean;
  padatPressed: boolean; // load applied (animates the press)

  // Modul 2 — Hidrostatis / Bejana / Pascal
  hidroSub: HidroSub;
  hidroFluid: FluidId;
  probeDepthCm: number; // 0–40
  jetsOpen: boolean;
  damView: boolean;
  bejanaMode: BejanaMode;
  bejanaFill: number; // 0–1 (single fluid level)
  oilColumnCm: number; // 0–15 (two-liquid U-tube)
  pascalA1: number; // cm²
  pascalA2: number; // cm²
  pascalF1: number; // N
  pascalLiftCm: number; // current lift of the large piston (0–25)
  pascalPumping: boolean; // auto-pump: 5 strokes of 10 cm per second
  pascalStrokes: number;

  // Modul 3 — Archimedes / Teknologi apung
  archSub: ArchSub;
  archMaterial: MaterialId;
  archFluid: FluidId;
  archDip: number; // 0–1
  tekView: TeknologiView;
  ballastPct: number; // 0–100

  // Modul 4 — Boyle / Atmosfer
  udaraSub: UdaraSub;
  boyleApp: BoyleApp;
  boyleVolumeMl: number;
  boyleSamples: { v: number; p: number }[];
  atmosView: AtmosView;
  altitudeM: number;
  dayTime: DayTime;
  balloonTempC: number;
  bubbleDepthM: number; // where the bubble currently is (animated by the scene)

  // Modul 5 — Bio-fluida
  bioSub: BioSub;
  plaquePct: number; // 0–70
  heartRate: number; // bpm
  cuffMmHg: number; // 0–200
  cuffDeflating: boolean;
  rootPressure: boolean;
  capillary: boolean;
  transpiration: boolean;
  sunlight: number; // 0–1
  humidity: number; // 0–1
}

const LOG_KEY = 'barofluid3d-logs-v1';

function loadLogs(): ObservationLog[] {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    return raw ? (JSON.parse(raw) as ObservationLog[]) : [];
  } catch {
    return [];
  }
}

export const MODULE_DEFAULTS: Record<ModuleId, Partial<BaroState>> = {
  padat: {
    padatObject: 'balok',
    padatMassKg: SOLID_OBJECTS.balok.massDefault,
    padatContact: 0,
    padatHeatmap: false,
    padatPressed: true,
  },
  hidro: {
    hidroSub: 'hidrostatis',
    hidroFluid: 'air',
    probeDepthCm: 15,
    jetsOpen: false,
    damView: false,
    bejanaMode: 'satu',
    bejanaFill: 0.6,
    oilColumnCm: 8,
    pascalA1: 5,
    pascalA2: 500,
    pascalF1: 120,
    pascalLiftCm: 0,
    pascalPumping: false,
    pascalStrokes: 0,
  },
  archimedes: {
    archSub: 'archimedes',
    archMaterial: 'aluminium',
    archFluid: 'air',
    archDip: 0,
    tekView: 'kapalSelam',
    ballastPct: 20,
  },
  udara: {
    udaraSub: 'boyle',
    boyleApp: 'piston',
    boyleVolumeMl: BOYLE_V0_ML,
    boyleSamples: [],
    atmosView: 'ketinggian',
    altitudeM: 0,
    dayTime: 'siang',
    balloonTempC: 60,
    bubbleDepthM: 20,
  },
  bio: {
    bioSub: 'darah',
    plaquePct: 0,
    heartRate: 72,
    cuffMmHg: 0,
    cuffDeflating: false,
    rootPressure: true,
    capillary: true,
    transpiration: true,
    sunlight: 0.7,
    humidity: 0.4,
  },
};

let state: BaroState = {
  activeModule: 'padat',
  cameraPreset: 'iso',
  cameraNonce: 0,
  quality: 'high',
  showHud: true,
  showLogModal: false,
  showVectors: true,
  logs: typeof localStorage === 'undefined' ? [] : loadLogs(),
  ...MODULE_DEFAULTS.padat,
  ...MODULE_DEFAULTS.hidro,
  ...MODULE_DEFAULTS.archimedes,
  ...MODULE_DEFAULTS.udara,
  ...MODULE_DEFAULTS.bio,
} as BaroState;

const listeners = new Set<() => void>();

export function getBaro() {
  return state;
}

export function setBaro(patch: Partial<BaroState> | ((s: BaroState) => Partial<BaroState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  if ('logs' in p) {
    try {
      localStorage.setItem(LOG_KEY, JSON.stringify(state.logs));
    } catch {
      /* storage full or unavailable */
    }
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Subscribe to a slice of the store; re-renders only when the selected value changes (Object.is). */
export function useBaro<T>(selector: (s: BaroState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  );
}

/* ---------------------------------------------------------------------------
 * Actions
 * ------------------------------------------------------------------------- */

export const actions = {
  setModule(m: ModuleId) {
    setBaro({ activeModule: m, cameraPreset: 'iso', cameraNonce: state.cameraNonce + 1 });
  },
  setCamera(p: CameraPreset) {
    setBaro({ cameraPreset: p, cameraNonce: state.cameraNonce + 1 });
  },
  resetModule() {
    setBaro({ ...MODULE_DEFAULTS[state.activeModule], cameraNonce: state.cameraNonce + 1 });
  },
  setPadatObject(o: SolidObjectId) {
    setBaro({ padatObject: o, padatMassKg: SOLID_OBJECTS[o].massDefault, padatContact: 0 });
  },
  addLog(entry: Omit<ObservationLog, 'id' | 'timestamp'>) {
    const now = new Date();
    const log: ObservationLog = {
      ...entry,
      id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: now.toLocaleString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: 'short' }),
    };
    setBaro({ logs: [log, ...state.logs] });
  },
  deleteLog(id: string) {
    setBaro({ logs: state.logs.filter((l) => l.id !== id) });
  },
  clearLogs() {
    setBaro({ logs: [] });
  },
  recordBoyleSample() {
    const v = state.boyleVolumeMl;
    const p = (101.325 * BOYLE_V0_ML) / v;
    const rest = state.boyleSamples.filter((s) => Math.abs(s.v - v) > 0.5);
    setBaro({ boyleSamples: [...rest, { v, p }].sort((a, b) => a.v - b.v).slice(-14) });
  },
};
