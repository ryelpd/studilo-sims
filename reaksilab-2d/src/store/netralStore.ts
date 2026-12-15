import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { logData } from './dataLog';
import {
  DEFAULT_LAB,
  PRESETS,
  THERMO,
  T0,
  deltaT,
  eqDoseOf,
  fmt,
  heatFlow,
  maxDoseOf,
  phAt,
  zoneOf,
  type LabParams,
  type PresetId,
  type ThermoId,
  type ThermoSide,
} from '../science/netral';

/* ============================================================================
 * Modul 3 — Netralisasi & Kalor: state. Field names of the persisted part
 * follow the PRD schema `m3_neutralization_thermo` (titration_log,
 * thermochemistry). Animation-only fields (tap flow, pending dose, cup clocks)
 * are not persisted.
 * ========================================================================== */

export type NetralSub = 'titrasi' | 'kalor';

export interface TitrationPoint {
  base_added_ml: number;
  ph: number;
  state?: 'netral_garam_air';
  preset?: PresetId;
}

export interface ThermoResult {
  type: 'eksoterm' | 'endoterm';
  heat_flow: 'system_to_surroundings' | 'surroundings_to_system';
  temp_initial_c: number;
  temp_final_c: number;
  reagent?: ThermoId;
  mass_g?: number;
}

export type CupPhase = 'siap' | 'jatuh' | 'bereaksi' | 'selesai';

export interface Cup {
  reagent: ThermoId;
  mass: number;
  phase: CupPhase;
  /** seconds since the reagent touched the water */
  t: number;
  /** seconds of the falling animation */
  fall: number;
}

export type Selection = 'buret' | 'labu' | 'phmeter' | 'reagen' | 'kurva' | 'cup-exo' | 'cup-endo' | 'energi' | 'grafik' | null;

export interface NetralState {
  sub: NetralSub;
  preset: PresetId;
  lab: LabParams;
  /** base added: mL NaOH (lab) or preset dose units */
  added: number;
  /** burette tap opening 0…1 (continuous drip) */
  tap: number;
  /** dose still to dispense from a dock button / drop (preset units) */
  pending: number;
  /** equivalence already logged for this run */
  eqLogged: boolean;
  /** last 5-mL mark logged */
  lastMark: number;
  titration_log: TitrationPoint[];
  thermochemistry: ThermoResult | null;
  exo: Cup;
  endo: Cup;
  selected: Selection;
}

const cup = (reagent: ThermoId): Cup => ({ reagent, mass: THERMO[reagent].mass, phase: 'siap', t: 0, fall: 0 });

const initial: NetralState = {
  sub: 'titrasi',
  preset: 'lab',
  lab: DEFAULT_LAB,
  added: 0,
  tap: 0,
  pending: 0,
  eqLogged: false,
  lastMark: 0,
  titration_log: [],
  thermochemistry: null,
  exo: cup('naoh'),
  endo: cup('nh4no3'),
  selected: null,
};

export const netralStore = createStore<NetralState>(initial, 'reaksilab2d_netral_v1', (s) => ({
  sub: s.sub,
  preset: s.preset,
  lab: s.lab,
  added: s.added,
  eqLogged: s.eqLogged,
  lastMark: s.lastMark,
  titration_log: s.titration_log,
  thermochemistry: s.thermochemistry,
  exo: { ...s.exo, phase: s.exo.phase === 'siap' ? 'siap' : 'selesai', t: s.exo.phase === 'siap' ? 0 : 99, fall: 0 },
  endo: { ...s.endo, phase: s.endo.phase === 'siap' ? 'siap' : 'selesai', t: s.endo.phase === 'siap' ? 0 : 99, fall: 0 },
}));

export const useNetral = netralStore.use;
export const setNetral = netralStore.set;
export const getNetral = netralStore.get;

/* ------------------------------------------------------------ titration --- */

const unitName = (p: PresetId) => (p === 'lab' ? 'mL NaOH' : PRESETS[p].unit);

function pointValues(p: PresetId, dose: number, ph: number, note: string) {
  const s = getNetral();
  return {
    Preset: PRESETS[p].label,
    Sampel: p === 'lab' ? `HCl ${fmt(s.lab.acidM, 2)} M, ${fmt(s.lab.acidMl, 1)} mL` : PRESETS[p].sample,
    [`Basa ditambahkan (${unitName(p)})`]: Number(dose.toFixed(2)),
    pH: Number(ph.toFixed(2)),
    Zona: note,
  };
}

/** Record one titration point at `dose` (log + PRD titration_log). */
export function logPoint(note?: string, dose = getNetral().added) {
  const s = getNetral();
  const ph = phAt(s.preset, dose, s.lab);
  const eq = eqDoseOf(s.preset, s.lab);
  const atEq = Math.abs(dose - eq) < 1e-6;
  const z = zoneOf(dose, eq);
  const label = note ?? (atEq ? 'TITIK NETRAL: garam + air' : z === 'asam' ? 'Asam' : z === 'lonjakan' ? 'Lonjakan di titik netral' : 'Kelebihan basa');
  logData('netral', `Titrasi — ${PRESETS[s.preset].label}`, pointValues(s.preset, dose, ph, label));
  const pt: TitrationPoint = { base_added_ml: Number(dose.toFixed(2)), ph: Number(ph.toFixed(2)), preset: s.preset };
  if (atEq) pt.state = 'netral_garam_air';
  setNetral((st) => ({ titration_log: [...st.titration_log, pt].slice(-200) }));
}

/** Add base continuously (frame loop). Logs the start, every mark (5 mL / 2 steps) and the equivalence point exactly. */
export function addBase(amount: number) {
  if (amount <= 0) return;
  const s = getNetral();
  const max = maxDoseOf(s.preset, s.lab);
  const before = s.added;
  const added = Math.min(max, before + amount);
  if (added <= before) {
    setNetral({ tap: 0, pending: 0 });
    return;
  }
  if (before === 0 && s.titration_log.length === 0) logPoint('Awal (sebelum basa ditambahkan)', 0);
  const eq = eqDoseOf(s.preset, s.lab);
  const markStep = s.preset === 'lab' ? 5 : PRESETS[s.preset].steps[0] * 2;
  let lastMark = s.lastMark;
  // events crossed in this frame, in order
  const events: Array<[number, 'eq' | 'mark']> = [];
  if (!s.eqLogged && before < eq && added >= eq) events.push([eq, 'eq']);
  for (let m = (Math.floor(lastMark / markStep + 1e-9) + 1) * markStep; m <= added + 1e-9; m += markStep) {
    if (Math.abs(m - eq) > 1e-6) events.push([m, 'mark']);
    lastMark = m;
  }
  events.sort((a, b) => a[0] - b[0]);
  for (const [d] of events) logPoint(undefined, d);
  setNetral({ added, lastMark, eqLogged: s.eqLogged || events.some((e) => e[1] === 'eq') });
}

/** Queue a dose (dock button / drag-drop); dispensed by the frame loop. */
export function queueDose(d: number) {
  const s = getNetral();
  const max = maxDoseOf(s.preset, s.lab);
  setNetral({ pending: Math.max(0, Math.min(max - s.added, s.pending + d)) });
}

export function resetTitration(patch: Partial<NetralState> = {}) {
  setNetral({ added: 0, tap: 0, pending: 0, eqLogged: false, lastMark: 0, titration_log: [], ...patch });
}

export function setPreset(p: PresetId) {
  resetTitration({ preset: p, selected: null });
}

export function setLab(patch: Partial<LabParams>) {
  const lab = { ...getNetral().lab, ...patch };
  resetTitration({ lab });
}

/* -------------------------------------------------------------- thermo --- */

export function setCup(side: ThermoSide, patch: Partial<Cup>) {
  setNetral((s) => ({ [side]: { ...s[side], ...patch } }) as Partial<NetralState>);
}

export function chooseReagent(side: ThermoSide, reagent: ThermoId) {
  setCup(side, cup(reagent));
}

export function dropReagent(side: ThermoSide) {
  const c = getNetral()[side];
  if (c.phase !== 'siap') return;
  setCup(side, { phase: 'jatuh', fall: 0, t: 0 });
}

export function resetCup(side: ThermoSide) {
  const c = getNetral()[side];
  setCup(side, { phase: 'siap', t: 0, fall: 0, mass: c.mass });
}

/** Called once a cup's reaction is complete. */
export function logThermo(side: ThermoSide) {
  const c = getNetral()[side];
  const r = THERMO[c.reagent];
  const dT = deltaT(r, c.mass);
  const res: ThermoResult = {
    type: side === 'exo' ? 'eksoterm' : 'endoterm',
    heat_flow: heatFlow(r),
    temp_initial_c: T0,
    temp_final_c: Number((T0 + dT).toFixed(1)),
    reagent: c.reagent,
    mass_g: c.mass,
  };
  setNetral({ thermochemistry: res });
  logData('netral', 'Termokimia — Eksoterm vs Endoterm', {
    Reaksi: r.label,
    Jenis: res.type === 'eksoterm' ? 'Eksoterm (ΔH < 0)' : 'Endoterm (ΔH > 0)',
    'Massa zat (g)': c.mass,
    'ΔH (kJ/mol)': r.dH,
    'Arah kalor': res.heat_flow === 'system_to_surroundings' ? 'Sistem → Lingkungan' : 'Lingkungan → Sistem',
    'Suhu awal (°C)': T0,
    'Suhu akhir (°C)': res.temp_final_c,
    'ΔT (°C)': Number(dT.toFixed(1)),
  });
}

registerReset('netral', () => {
  const sub = getNetral().sub;
  netralStore.reset();
  setNetral({ sub });
});
