import { createStore } from './createStore';
import { registerReset, setOverlaySupport } from './uiStore';
import { logData } from './dataLog';
import { FARADAY, MACHINES, bikeSpeedKmh, fmt, frequency, magnetMotionLabel, type Machine, type Turns } from '../science/induksi';

/* ============================================================================
 * Modul 3 — Lab Induksi Elektromagnetik, Dinamo & Generator.
 * Persisted settings follow the PRD JSON schema (m3_faraday_induction:
 * coil_turns, soft_iron_core, …). Fast-changing simulation values live in the
 * mutable `live` object (written every frame by the scene, read by the
 * galvanometer / oscilloscope) and are published to `liveStore` ~12×/s for
 * the HUD.
 * ========================================================================== */

export type InduksiSub = '3a' | '3b';
export type Part =
  | 'magnet'
  | 'kumparan'
  | 'galvanometer'
  | 'inti'
  | 'rel'
  | 'rotor'
  | 'stator'
  | 'cincin'
  | 'sikat'
  | 'lampu'
  | 'osiloskop'
  | 'roda'
  | 'engkol';
export type GalvoRange = 100 | 500 | 1000;

export interface InduksiState {
  sub: InduksiSub;
  /* 3A — PRD m3_faraday_induction */
  coil_turns: Turns;
  soft_iron_core: boolean;
  /** U pole on the +X side (facing the coil when the magnet starts on the left) */
  northPlus: boolean;
  /** auto-oscillating drive */
  auto: boolean;
  /** auto-oscillation frequency (Hz) */
  autoHz: number;
  /** galvanometer full scale (µA) */
  range: GalvoRange;
  /** magnet centre (world x) */
  magnetX: number;
  /* 3B */
  machine: Machine;
  /** AC / DC generator rotor speed (rpm) */
  rpm: number;
  /** bicycle wheel speed (rpm) */
  wheelRpm: number;
  slowmo: boolean;
  selected: Part | null;
}

/** Scene geometry of the Faraday bench (world units). */
export const FARADAY_SCENE = {
  coilX: 0.7,
  coilLen: 0.9,
  boreR: 0.3,
  magnetLen: 1.6,
  xMin: -3.0,
  /** furthest the magnet can go without a core (centre passes the coil centre) */
  xMaxAir: 2.5,
  /** with the core inserted the magnet stops at the coil mouth */
  get xMaxCore() {
    return this.coilX - this.coilLen / 2 - this.magnetLen / 2 - 0.04;
  },
  autoFar: -2.5,
};

const initial: InduksiState = {
  sub: '3a',
  coil_turns: 100,
  soft_iron_core: false,
  northPlus: true,
  auto: false,
  autoHz: 0.5,
  range: 500,
  magnetX: -2.2,
  machine: 'ac',
  rpm: 120,
  wheelRpm: 60,
  slowmo: false,
  selected: null,
};

export const induksiStore = createStore<InduksiState>(initial, 'magnelab3d_induksi_v1', (s) => ({ ...s, selected: null }));
export const useInduksi = induksiStore.use;
export const setInduksi = induksiStore.set;
export const getInduksi = induksiStore.get;

/* ----------------------------------------------------------------- live --- */

export const HIST_N = 240; // 8 s at 30 Hz
export const HIST_DT = 1 / 30;

/** Mutable per-frame simulation values (no React). */
export const live = {
  // 3A
  t: 0,
  x: initial.magnetX,
  /** magnet velocity (m/s, physical) */
  v: 0,
  /** flux per turn (Wb) */
  phi: 0,
  /** ε (V) */
  emf: 0,
  /** galvanometer current (A) */
  current: 0,
  /** last non-negligible ε sign (Lenz visuals keep it a moment) */
  lastSign: 0,
  hist: { t: [] as number[], phi: [] as number[], emf: [] as number[], v: [] as number[] },
  // 3B
  /** sim time (s) of the machine bench */
  simT: 0,
  /** rotor angle (rad) — coil (AC/DC) or magnet (dynamo) */
  theta: 0,
  /** wheel angle (dynamo) */
  wheelTheta: 0,
  /** rotor angular speed (rad/s): generator shaft / dynamo roller */
  omega: 0,
  /** dynamo wheel angular speed (rad/s) */
  wheelOmega: 0,
  genEmf: 0,
  genPeak: 0,
  /** smoothed lamp glow 0..1 */
  glow: 0,
  /** being turned by hand */
  hand: false,
  /** oscilloscope ring buffer (sim time, ε) */
  scope: { t: new Float32Array(8192), e: new Float32Array(8192), i: 0, n: 0 },
};

export interface LiveSnapshot {
  phi: number;
  emf: number;
  current: number;
  v: number;
  x: number;
  hist: { t: number[]; phi: number[]; emf: number[] };
  peakEmf: number;
  peakV: number;
  omega: number;
  wheelOmega: number;
  genEmf: number;
  genPeak: number;
  hand: boolean;
}

export const liveStore = createStore<LiveSnapshot>({
  phi: 0,
  emf: 0,
  current: 0,
  v: 0,
  x: initial.magnetX,
  hist: { t: [], phi: [], emf: [] },
  peakEmf: 0,
  peakV: 0,
  omega: 0,
  wheelOmega: 0,
  genEmf: 0,
  genPeak: 0,
  hand: false,
});
export const useLive = liveStore.use;

const PEAK_WINDOW = 4; // s

export function publishLive() {
  const h = live.hist;
  let pe = 0;
  let pv = 0;
  const tMin = live.t - PEAK_WINDOW;
  for (let i = h.t.length - 1; i >= 0 && h.t[i] >= tMin; i--) {
    pe = Math.max(pe, Math.abs(h.emf[i]));
    pv = Math.max(pv, Math.abs(h.v[i]));
  }
  liveStore.set({
    phi: live.phi,
    emf: live.emf,
    current: live.current,
    v: live.v,
    x: live.x,
    hist: { t: h.t.slice(), phi: h.phi.slice(), emf: h.emf.slice() },
    peakEmf: pe,
    peakV: pv,
    omega: live.omega,
    wheelOmega: live.wheelOmega,
    genEmf: live.genEmf,
    genPeak: live.genPeak,
    hand: live.hand,
  });
}

export function pushHistory() {
  const h = live.hist;
  h.t.push(live.t);
  h.phi.push(live.phi);
  h.emf.push(live.emf);
  h.v.push(live.v);
  if (h.t.length > HIST_N) {
    h.t.shift();
    h.phi.shift();
    h.emf.shift();
    h.v.shift();
  }
}

export function clearHistory() {
  live.hist = { t: [], phi: [], emf: [], v: [] };
  live.t = 0;
  publishLive();
}

/* -------------------------------------------------------------- actions --- */

export function setSub(sub: InduksiSub) {
  setInduksi({ sub, selected: null });
}

export function toggleCore() {
  const s = getInduksi();
  const core = !s.soft_iron_core;
  const patch: Partial<InduksiState> = { soft_iron_core: core };
  if (core && s.magnetX > FARADAY_SCENE.xMaxCore) patch.magnetX = FARADAY_SCENE.autoFar;
  setInduksi(patch);
  if (core && s.magnetX > FARADAY_SCENE.xMaxCore) live.x = FARADAY_SCENE.autoFar;
}

/** PRD JSON record (m3_faraday_induction) of the current state. */
export function m3Record() {
  const s = getInduksi();
  const sc = FARADAY_SCENE;
  return {
    coil_turns: s.coil_turns,
    soft_iron_core: s.soft_iron_core,
    magnet_motion: magnetMotionLabel(live.v, s.northPlus, live.x, sc.coilX),
    flux_rate_wb_s: Number((live.emf / -s.coil_turns).toPrecision(3)),
    induced_emf_v: Number(live.emf.toPrecision(3)),
  };
}

export function logFaraday() {
  const s = getInduksi();
  const L = liveStore.get();
  logData('induksi', 'Percobaan Faraday', {
    'Gerak magnet': s.auto ? `otomatis ${fmt(s.autoHz, 2)} Hz` : 'diseret',
    'Kutub depan': s.northPlus ? 'U' : 'S',
    'Kecepatan maks (m/s)': Number(L.peakV.toFixed(3)),
    'Lilitan N': s.coil_turns,
    'Inti': s.soft_iron_core ? 'besi lunak' : 'udara',
    'ε puncak (mV)': Number((L.peakEmf * 1000).toFixed(2)),
    'I puncak (µA)': Number(((L.peakEmf / FARADAY.rCircuit) * 1e6).toFixed(1)),
  });
}

export function logMachine() {
  const s = getInduksi();
  const L = liveStore.get();
  const m = MACHINES[s.machine];
  const toRpm = (w: number) => Math.round((Math.abs(w) * 60) / (2 * Math.PI));
  logData('induksi', m.name, {
    'Mesin': m.name,
    ...(s.machine === 'dinamo' ? { 'Putaran roda (rpm)': toRpm(L.wheelOmega), 'Kecepatan sepeda (km/jam)': Number(bikeSpeedKmh(L.wheelOmega).toFixed(1)) } : {}),
    'Kecepatan rotor (rpm)': toRpm(L.omega),
    'Frekuensi (Hz)': Number(frequency(L.omega).toFixed(2)),
    'ε puncak (V)': Number(L.genPeak.toFixed(2)),
    'Cincin': m.ring,
    'Gelombang': m.wave,
  });
}

/* ------------------------------------------------------- overlay hints --- */

export function syncOverlaySupport(sub: InduksiSub, machine: Machine) {
  if (sub === '3a')
    setOverlaySupport('induksi', {
      fieldLines: 'Garis gaya magnet batang — makin banyak garis yang menembus kumparan, makin besar fluks Φ',
      rightHand: 'Kaidah genggaman tangan kanan: jari = arah arus induksi, ibu jari = kutub U kumparan',
      xray: 'Kumparan tembus pandang untuk melihat magnet di dalamnya',
    });
  else
    setOverlaySupport('induksi', {
      fieldLines: machine === 'dinamo' ? 'Garis gaya magnet rotor yang ikut berputar' : 'Garis gaya magnet tetap (stator) dari kutub U ke S',
      rightHand: machine === 'dinamo' ? undefined : 'Kaidah tangan kanan terbuka: ibu jari = gerak sisi kumparan, jari = B, telapak = arus induksi',
      xray: 'Cutaway: rumah mesin tembus pandang',
    });
}

registerReset('induksi', () => {
  const sub = getInduksi().sub;
  induksiStore.set({ ...initial, sub });
  live.x = initial.magnetX;
  live.v = 0;
  live.omega = 0;
  live.wheelOmega = 0;
  clearHistory();
});
