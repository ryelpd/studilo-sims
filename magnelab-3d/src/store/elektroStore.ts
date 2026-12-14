import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { logData } from './dataLog';
import { clipsLifted, fmt, lorentzForce, m2Record, MOTOR_STATE_LABEL, oersted, STRIP_LABEL, classifyMotor, type Core, type MotorState, type StripMode } from '../science/elektro';

/* ============================================================================
 * Modul 2 — Elektromagnet & Gaya Lorentz (TP 4–7).
 *   2A Medan magnet di sekitar kawat berarus & kaidah tangan kanan
 *   2B Elektromagnet & aplikasinya (bel listrik, relai, katrol besi tua)
 *   2C Gaya Lorentz & bedah alat (motor DC, speaker, galvanometer)
 *   2D Rakit motor listrik sederhana (PRD m2_lorentz_motor_assembly)
 * Persistent settings live in `elektroStore`; fast per-frame values the HUD
 * shows (rod position, rpm, bell phase …) go to the non-persisted `elektroLive`
 * at a throttled rate.
 * ========================================================================== */

export type ElektroSub = '2a' | '2b' | '2c' | '2d';
export type Conductor = 'vertikal' | 'horizontal' | 'loop' | 'solenoida';
export type Mode2B = 'eksperimen' | 'bel' | 'relai' | 'katrol';
export type Mode2C = 'rel' | 'motor' | 'speaker' | 'galvano';
export type CompassPos = 'atas' | 'bawah';

export interface ElektroState {
  sub: ElektroSub;
  /** show electron flow (dashed, opposite) next to conventional current */
  showElectron: boolean;
  /** clicked part (inspector "Bagian terpilih") */
  selected: string | null;
  /** slow motion 0.1× (bel listrik, motor) */
  slowMo: boolean;

  // 2A
  conductor: Conductor;
  current: number;
  polarity: 1 | -1;
  compassPos: CompassPos;

  // 2B
  mode2b: Mode2B;
  turns: number;
  emCurrent: number;
  core: Core;
  emOn: boolean;
  bellOn: boolean;
  relayOn: boolean;
  craneOn: boolean;
  /** crane hook position along the jib: 0 = above the scrap pile, 1 = above the sorting bin */
  craneX: number;
  craneDown: boolean;

  // 2C
  mode2c: Mode2C;
  fieldB: number;
  rodCurrent: number;
  /** effective rod length between the rails, cm */
  rodLength: number;
  iDir: 1 | -1;
  bDir: 1 | -1;
  railOn: boolean;
  rodNonce: number;
  motorOn: boolean;
  motorVolt: number;
  motorDir: 1 | -1;
  speakerOn: boolean;
  speakerFreq: number;
  speakerVol: number;
  galvoCurrent: number;

  // 2D
  /** assembly progress: 0 bahan · 1 magnet di baterai · 2 peniti · 3 ujung kawat diamplas · 4 kumparan dipasang */
  step: number;
  stripMode: StripMode;
  magnetCount: 1 | 2;
  batteryFlip: 1 | -1;
  kickNonce: number;
}

const initial: ElektroState = {
  sub: '2a',
  showElectron: false,
  selected: null,
  slowMo: false,

  conductor: 'vertikal',
  current: 3,
  polarity: 1,
  compassPos: 'bawah',

  mode2b: 'eksperimen',
  turns: 50,
  emCurrent: 1,
  core: 'besi',
  emOn: false,
  bellOn: false,
  relayOn: false,
  craneOn: false,
  craneX: 0,
  craneDown: false,

  mode2c: 'rel',
  fieldB: 0.1,
  rodCurrent: 3,
  rodLength: 10,
  iDir: 1,
  bDir: 1,
  railOn: false,
  rodNonce: 0,
  motorOn: true,
  motorVolt: 6,
  motorDir: 1,
  speakerOn: true,
  speakerFreq: 2,
  speakerVol: 0.7,
  galvoCurrent: 0.4,

  step: 0,
  stripMode: 'half_stripped',
  magnetCount: 1,
  batteryFlip: 1,
  kickNonce: 0,
};

export const elektroStore = createStore<ElektroState>(initial, 'magnelab3d_elektro_v1', (s) => {
  const { selected: _sel, ...rest } = s;
  void _sel;
  return rest;
});
export const useElektro = elektroStore.use;
export const setElektro = elektroStore.set;
export const getElektro = elektroStore.get;

/* ---------------------------------------------------------------- live --- */

export interface ElektroLive {
  /** 2B clips currently hanging on the electromagnet */
  lifted: number;
  /** 2B bell phase (0 tertutup · 1 tertarik · 2 memukul · 3 terbuka/kembali) */
  bellPhase: number;
  bellContact: boolean;
  /** 2B crane: pieces carried */
  carried: number;
  sorted: number;
  /** 2C rod */
  rodX: number;
  rodV: number;
  /** 2C motor */
  motorRpm: number;
  motorCurrentSign: number;
  /** 2D */
  rpm: number;
  contact: boolean;
  phiDeg: number;
}

const liveInitial: ElektroLive = { lifted: 0, bellPhase: 0, bellContact: true, carried: 0, sorted: 0, rodX: 0, rodV: 0, motorRpm: 0, motorCurrentSign: 1, rpm: 0, contact: false, phiDeg: 0 };
export const elektroLive = createStore<ElektroLive>(liveInitial);
export const useElektroLive = elektroLive.use;

/** Push live values at most ~8×/s (and immediately when a discrete value changes). */
const lastPush = { t: 0 };
export function pushLive(patch: Partial<ElektroLive>, force = false) {
  const now = performance.now();
  if (!force && now - lastPush.t < 120) return;
  lastPush.t = now;
  elektroLive.set(patch);
}

/* ------------------------------------------------------------- actions --- */

export function select(id: string | null) {
  setElektro({ selected: id });
}

export function setSub(sub: ElektroSub) {
  setElektro({ sub, selected: null });
}

export const resetRod = () => setElektro((s) => ({ rodNonce: s.rodNonce + 1, railOn: false }));

/** 2D: advance the assembly by one step (or to `to`). */
export function assemble(to?: number) {
  setElektro((s) => ({ step: Math.max(0, Math.min(4, to ?? s.step + 1)) }));
}

export function kickCoil() {
  setElektro((s) => ({ kickNonce: s.kickNonce + 1 }));
}

/* ----------------------------------------------------------- data rows --- */

export function log2A() {
  const s = getElektro();
  const names: Record<Conductor, string> = { vertikal: 'Kawat lurus vertikal', horizontal: 'Kawat lurus horizontal', loop: 'Kawat melingkar', solenoida: 'Solenoida' };
  const row: Record<string, string | number> = { Penghantar: names[s.conductor], 'Arus I (A)': s.current, Polaritas: s.polarity > 0 ? 'Normal' : 'Dibalik' };
  if (s.conductor === 'horizontal') {
    const o = oersted(s.current, s.compassPos, s.polarity);
    row['Posisi kompas'] = s.compassPos === 'atas' ? 'Di atas kawat' : 'Di bawah kawat';
    row['Simpangan jarum (°)'] = Math.round(Math.abs(o.deg));
    row['Arah simpangan'] = o.toward || '—';
  }
  logData('elektro', '2A Medan magnet arus', row);
}

export function log2B() {
  const s = getElektro();
  logData('elektro', '2B Kekuatan elektromagnet', {
    'Jumlah lilitan N': s.turns,
    'Arus I (A)': s.emCurrent,
    Inti: s.core === 'besi' ? 'Besi lunak' : 'Udara',
    'Klip terangkat': s.emOn ? clipsLifted(s.turns, s.emCurrent, s.core) : 0,
  });
}

export function log2C() {
  const s = getElektro();
  const F = lorentzForce(s.fieldB, s.rodCurrent, s.rodLength / 100);
  logData('elektro', '2C Gaya Lorentz', {
    'B (T)': s.fieldB,
    'I (A)': s.rodCurrent,
    'L (m)': s.rodLength / 100,
    'F (N)': Number(F.toFixed(4)),
    'Arah I': s.iDir > 0 ? 'Mendekati pengamat' : 'Menjauhi pengamat',
    'Kutub atas': s.bDir > 0 ? 'U' : 'S',
    'Arah F': (s.iDir * s.bDir > 0 ? 'Kanan' : 'Kiri') + ` (${fmt(F, 3)} N)`,
  });
}

export function motorStateNow(): MotorState {
  const s = getElektro();
  return s.step >= 4 ? classifyMotor(s.stripMode) : 'idle';
}

export function log2D() {
  const s = getElektro();
  const live = elektroLive.get();
  const rec = m2Record(s.stripMode, s.magnetCount, live.rpm, s.step >= 4);
  logData('elektro', '2D Motor sederhana', {
    'Ujung kawat': STRIP_LABEL[s.stripMode],
    'Jumlah magnet': s.magnetCount,
    'Baterai (V)': rec.battery_voltage_v,
    Keadaan: MOTOR_STATE_LABEL[rec.motor_state],
    rpm: rec.rpm,
  });
}

registerReset('elektro', () => {
  const { sub, mode2b, mode2c, conductor } = getElektro();
  setElektro({ ...initial, sub, mode2b, mode2c, conductor });
  elektroLive.set(liveInitial);
});
