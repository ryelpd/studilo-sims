import { CASES, caseById, METHODS, type CaseId, type Compatibility, type MethodId, type MixtureCase, type MixtureComponent } from '../data/pemisahan';

/* ============================================================================
 * Modul 4 — evaluation of separation methods and the small, deterministic
 * process models the scene animates (all pure functions, unit-tested).
 * ========================================================================== */

export type Verdict = 'Efektif' | 'Tidak efektif' | 'Sebagian';

export const verdictOf = (c: Compatibility): Verdict => (c.partial ? 'Sebagian' : c.effective ? 'Efektif' : 'Tidak efektif');

export interface Evaluation {
  caseId: CaseId;
  method: MethodId;
  verdict: Verdict;
  reason: string;
  recovered: string;
  /** the method a lab would pick for this case */
  recommended: boolean;
}

/** Data-driven evaluation (reads `separation_compatibility`). */
export function evaluate(caseId: CaseId, method: MethodId): Evaluation {
  const c = caseById(caseId);
  const comp = c.separation_compatibility[method];
  return {
    caseId,
    method,
    verdict: verdictOf(comp),
    reason: comp.reason,
    recovered: comp.target_recovered ?? 'Tidak ada komponen yang terpisah',
    recommended: c.recommended.includes(method),
  };
}

export function evaluationMatrix(): Record<CaseId, Record<MethodId, Verdict>> {
  const out = {} as Record<CaseId, Record<MethodId, Verdict>>;
  for (const c of CASES) {
    out[c.mixture_id] = {} as Record<MethodId, Verdict>;
    for (const m of METHODS) out[c.mixture_id][m.id] = evaluate(c.mixture_id, m.id).verdict;
  }
  return out;
}

/* ---------------------------------------------------------------------------
 * Rule-based prediction from component properties alone — a cross-check that
 * the data table is physically consistent (see tests).
 * ------------------------------------------------------------------------- */

/** a liquid that a spirit burner can boil */
export const isVolatile = (k: MixtureComponent) => k.state === 'liquid' && k.boiling_point_c !== null && k.boiling_point_c <= 150;

export function predictVerdict(components: MixtureComponent[], method: MethodId): Verdict {
  const liquids = components.filter(isVolatile);
  const suspended = components.filter((k) => k.state === 'solid_suspended');
  const dissolved = components.filter((k) => k.state === 'solid_dissolved');
  const pigments = components.filter((k) => k.state === 'pigment_dissolved');
  const magnetic = components.filter((k) => k.magnetic);
  const hasLiquid = liquids.length > 0;
  switch (method) {
    case 'filtrasi':
      // needs a liquid carrying grains bigger than the paper pores
      return hasLiquid && suspended.length > 0 ? 'Efektif' : 'Tidak efektif';
    case 'evaporasi': {
      if (!hasLiquid) return 'Tidak efektif';
      const residue = [...suspended, ...dissolved, ...pigments];
      if (residue.length === 0) return 'Tidak efektif'; // everything evaporates
      if (dissolved.length > 0 && suspended.length === 0 && pigments.length === 0) return 'Efektif';
      return 'Sebagian'; // a residue remains, but the target is not separated (or the water is lost)
    }
    case 'destilasi': {
      if (!hasLiquid) return 'Tidak efektif';
      if (liquids.length >= 2) {
        const bps = liquids.map((k) => k.boiling_point_c!).sort((a, b) => a - b);
        return bps[1] - bps[0] >= 15 ? 'Efektif' : 'Tidak efektif';
      }
      if (pigments.length >= 2) return 'Sebagian'; // solvent recovered, colours still mixed
      return suspended.length + dissolved.length > 0 ? 'Efektif' : 'Tidak efektif';
    }
    case 'kromatografi':
      return hasLiquid && pigments.length >= 2 ? 'Efektif' : 'Tidak efektif';
    case 'magnetik':
      return magnetic.length > 0 && magnetic.length < components.length ? 'Efektif' : 'Tidak efektif';
  }
}

/* ---------------------------------------------------------------------------
 * Process models
 * ------------------------------------------------------------------------- */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** run length in seconds (heat methods only advance while the burner is lit) */
export const RUN_SECONDS: Record<MethodId, number> = {
  filtrasi: 10,
  evaporasi: 13,
  destilasi: 18,
  kromatografi: 12,
  magnetik: 7,
};

export const ROOM_T = 25;

/* --- filtration ----------------------------------------------------------- */

export interface FiltrationState {
  /** liquid standing in the paper cone, 0…1 of the cone */
  cone: number;
  /** filtrate level in the flask, 0…1 */
  flask: number;
  /** residue left on the paper, 0…1 */
  residue: number;
  /** filtrate colour */
  filtrateColor: string | null;
  /** solids passing the paper? */
  filtrateClear: boolean;
}

export function filtrationAt(c: MixtureCase, p: number): FiltrationState {
  const solids = c.components.filter((k) => k.state === 'solid_suspended' || k.state === 'solid');
  const pour = smooth(0, 0.22, p);
  const drain = smooth(0.12, 0.95, p);
  if (!c.liquid) {
    // dry powder: everything lands on the paper and stays
    return { cone: 0, flask: 0, residue: pour, filtrateColor: null, filtrateClear: true };
  }
  const residue = solids.length ? pour : 0;
  const clear = solids.length > 0;
  return {
    cone: clamp01(pour - drain * 0.98),
    flask: drain * 0.78,
    residue,
    filtrateColor: clear ? 'rgba(186, 226, 246, 0.5)' : c.liquid,
    filtrateClear: clear,
  };
}

/* --- evaporation ------------------------------------------------------------ */

export interface EvaporationState {
  /** liquid level in the dish, 0…1 */
  level: number;
  /** crystal / residue coverage, 0…1 */
  residue: number;
  /** what remains */
  residueKind: 'kristal' | 'endapan' | 'kerak' | 'tidak ada' | 'padatan';
  /** vapour emission strength 0…1 */
  vapour: number;
  /** liquid colour (more concentrated as it dries) */
  color: string | null;
}

export function evaporationAt(c: MixtureCase, p: number): EvaporationState {
  const liquids = c.components.filter(isVolatile);
  if (!c.liquid || liquids.length === 0) return { level: 0, residue: 1, residueKind: 'padatan', vapour: 0, color: null };
  const fast = liquids.some((k) => (k.boiling_point_c ?? 100) < 90);
  const warm = smooth(0, 0.18, p);
  // alcohol mixtures evaporate faster at first
  const gone = fast ? smooth(0.12, 0.85, p) : smooth(0.15, 0.95, p);
  const level = 1 - gone;
  const hasSalt = c.components.some((k) => k.state === 'solid_dissolved');
  const hasSusp = c.components.some((k) => k.state === 'solid_suspended');
  const hasPig = c.components.some((k) => k.state === 'pigment_dissolved');
  const residueKind: EvaporationState['residueKind'] = hasSalt ? 'kristal' : hasSusp ? 'endapan' : hasPig ? 'kerak' : 'tidak ada';
  const residue = residueKind === 'tidak ada' ? 0 : hasSalt ? smooth(0.5, 0.95, p) : smooth(0.35, 0.95, p);
  return { level, residue, residueKind, vapour: warm * (level > 0.02 ? 1 : 0), color: c.liquid };
}

/* --- simple distillation ---------------------------------------------------- */

export interface DistillState {
  t: number;
  /** thermometer reading at the side-arm, °C */
  T: number;
  /** mL left in the boiling flask per component formula */
  flask: Record<string, number>;
  /** mL collected in the receiver per component formula */
  receiver: Record<string, number>;
  /** formula currently boiling over */
  boiling: string | null;
  done: boolean;
}

export const DISTILL_TOTAL_ML = 100;
const HEAT_RATE = 9; // °C per second while heating
const COOL_RATE = 4; // °C per second without the flame
const DISTIL_RATE = 8; // mL per second

export function initDistill(c: MixtureCase): DistillState {
  const flask: Record<string, number> = {};
  const vol = c.components.filter(isVolatile);
  if (vol.length === 2) {
    // 40 % lower-boiling component
    const [lo, hi] = [...vol].sort((a, b) => a.boiling_point_c! - b.boiling_point_c!);
    flask[lo.formula] = 40;
    flask[hi.formula] = 60;
  } else if (vol.length === 1) {
    flask[vol[0].formula] = DISTILL_TOTAL_ML;
  }
  return { t: 0, T: ROOM_T, flask, receiver: {}, boiling: null, done: false };
}

/**
 * Advance the distillation by dt seconds. The vapour temperature climbs to the
 * boiling point of the lowest-boiling component still in the flask and holds
 * there while it distils (drifting up a little as it runs out), then climbs
 * again. The run ends when the first fraction is complete (two liquids) or
 * when 85 % of the only liquid has distilled (the flask must not boil dry).
 */
export function stepDistill(s: DistillState, c: MixtureCase, dt: number, heating: boolean): DistillState {
  if (s.done) return s;
  const vol = c.components.filter(isVolatile).sort((a, b) => a.boiling_point_c! - b.boiling_point_c!);
  const flask = { ...s.flask };
  const receiver = { ...s.receiver };
  const t = s.t + (heating ? dt : 0);
  let T = s.T;
  let boiling: string | null = null;
  const start = initDistill(c).flask;
  const next = vol.find((k) => (flask[k.formula] ?? 0) > 0.01);
  if (!heating) {
    T = Math.max(ROOM_T, T - COOL_RATE * dt);
    return { ...s, T, boiling: null };
  }
  if (!next) {
    // nothing that can boil: the vapour thermometer barely warms
    T = Math.min(45, T + HEAT_RATE * 0.25 * dt);
    return { t, T, flask, receiver, boiling: null, done: t >= 9 };
  }
  const bp = next.boiling_point_c!;
  const left0 = start[next.formula] || 1;
  const drift = vol.length > 1 ? 6 * (1 - (flask[next.formula] ?? 0) / left0) : 0;
  const target = bp + drift;
  if (T < bp - 0.05) {
    T = Math.min(bp, T + HEAT_RATE * dt);
  } else {
    T = target;
    boiling = next.formula;
    const amount = Math.min(flask[next.formula], DISTIL_RATE * dt);
    flask[next.formula] -= amount;
    receiver[next.formula] = (receiver[next.formula] ?? 0) + amount;
    if (vol.length > 1) {
      // simple distillation carries a little of the higher-boiling liquid along
      const other = vol.find((k) => k !== next)!;
      const carry = Math.min(flask[other.formula] ?? 0, amount * 0.12);
      flask[other.formula] -= carry;
      receiver[other.formula] = (receiver[other.formula] ?? 0) + carry;
    }
  }
  let done = false;
  if (vol.length > 1) done = (flask[next.formula] ?? 0) <= left0 * 0.04;
  else done = (flask[next.formula] ?? 0) <= left0 * 0.15;
  return { t, T, flask, receiver, boiling, done };
}

export const sumMl = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

/** purity (0…1) of the main component in the receiver */
export function receiverPurity(s: DistillState): { formula: string | null; purity: number } {
  const tot = sumMl(s.receiver);
  if (tot <= 0) return { formula: null, purity: 0 };
  const [f, v] = Object.entries(s.receiver).sort((a, b) => b[1] - a[1])[0];
  return { formula: f, purity: v / tot };
}

/* --- paper chromatography ------------------------------------------------------ */

export interface ChromaBand {
  color: string;
  name: string;
  rf: number;
  /** distance travelled as a fraction of the run length (0 = origin line) */
  pos: number;
  /** half-height of the band as a fraction of the run length */
  spread: number;
}

/** solvent front height (fraction of the available run length) at progress p */
export const solventFront = (p: number) => 0.94 * (1 - Math.exp(-3.2 * clamp01(p))) / (1 - Math.exp(-3.2));

export function chromatogram(c: MixtureCase, p: number): { front: number; bands: ChromaBand[] } {
  // the solvent (water in the beaker) always rises; only pigments make bands
  const front = solventFront(p);
  const bands = c.components
    .filter((k) => k.state === 'pigment_dissolved' && k.rf !== undefined)
    .map((k) => ({ color: k.color!, name: k.name, rf: k.rf!, pos: k.rf! * front, spread: 0.018 + 0.05 * k.rf! * front }));
  return { front, bands };
}

/** Rf = distance of the band / distance of the solvent front */
export const rfOf = (band: number, front: number) => (front > 0 ? band / front : 0);

/* --- magnetic separation -------------------------------------------------------- */

export interface MagnetState {
  /** magnet height: 0 = parked above, 1 = just above the heap */
  lower: number;
  /** fraction of the magnetic grains lifted onto the magnet */
  lifted: number;
  /** any magnetic component present */
  hasMagnetic: boolean;
}

export function magnetAt(c: MixtureCase, p: number): MagnetState {
  const hasMagnetic = c.components.some((k) => k.magnetic);
  const lower = smooth(0, 0.3, p) * (1 - smooth(0.78, 1, p) * 0.75);
  return { lower, lifted: hasMagnetic ? smooth(0.28, 0.7, p) : 0, hasMagnetic };
}

/* ---------------------------------------------------------------------------
 * Studi Kasus models
 * ------------------------------------------------------------------------- */

export type FilterLayer = 'kerikil' | 'pasir' | 'arang' | 'ijuk';
export const FILTER_REMOVAL: Record<FilterLayer, { turbidity: number; color: number }> = {
  kerikil: { turbidity: 0.3, color: 0 },
  pasir: { turbidity: 0.55, color: 0.1 },
  arang: { turbidity: 0.15, color: 0.75 },
  ijuk: { turbidity: 0.2, color: 0 },
};

/** Remaining turbidity / colour-odour (0…1, 1 = as dirty as the input) after the active layers. */
export function filterOutput(active: Record<FilterLayer, boolean>) {
  let turbidity = 1;
  let color = 1;
  (Object.keys(FILTER_REMOVAL) as FilterLayer[]).forEach((k) => {
    if (!active[k]) return;
    turbidity *= 1 - FILTER_REMOVAL[k].turbidity;
    color *= 1 - FILTER_REMOVAL[k].color;
  });
  const label = turbidity < 0.3 && color < 0.35 ? 'Jernih' : turbidity < 0.6 ? 'Agak keruh' : 'Keruh';
  return { turbidity, color, label };
}

export interface RiverState {
  oil: number;
  foam: number;
  /** % of surface light reaching the plants */
  light: number;
  /** dissolved oxygen, mg/L */
  o2: number;
  fish: 'Sehat' | 'Stres' | 'Sekarat';
  plant: 'Subur' | 'Layu' | 'Mati';
  /** 0…1 health for drawing */
  fishHealth: number;
  plantHealth: number;
}

/** waste: 0…100 (% of a heavy dump); boom = oil boom/skimmer; ipal = treatment plant */
export function riverState(waste: number, boom: boolean, ipal: boolean): RiverState {
  const w = Math.min(100, Math.max(0, waste));
  const treat = ipal ? 0.35 : 1;
  const oil = w * treat * (boom ? 0.15 : 1);
  const foam = w * treat;
  const light = 100 * Math.exp(-(oil * 0.022 + foam * 0.009));
  // oxygen: diffusion through the surface (blocked by oil) + photosynthesis (needs light)
  const o2 = Math.max(0.3, 2.6 * Math.exp(-oil * 0.03) + 5.4 * (light / 100));
  const fishHealth = clamp01((o2 - 2) / 4);
  const plantHealth = clamp01((light - 15) / 55);
  return {
    oil,
    foam,
    light,
    o2,
    fish: o2 >= 5 ? 'Sehat' : o2 >= 3 ? 'Stres' : 'Sekarat',
    plant: light >= 55 ? 'Subur' : light >= 25 ? 'Layu' : 'Mati',
    fishHealth,
    plantHealth,
  };
}

/** Indonesian ISPU breakpoints for PM2.5 (µg/m³). */
export const ISPU_PM25: Array<[number, string, string]> = [
  [15.5, 'Baik', '#16a34a'],
  [55.4, 'Sedang', '#2563eb'],
  [150.4, 'Tidak sehat', '#ca8a04'],
  [250.4, 'Sangat tidak sehat', '#dc2626'],
  [Infinity, 'Berbahaya', '#0f172a'],
];

export function smogState(traffic: number, factory: number, filter: boolean, catalyst: boolean) {
  const pm25 = 8 + traffic * 0.95 * (catalyst ? 0.45 : 1) + factory * 1.5 * (filter ? 0.12 : 1);
  const [, category, color] = ISPU_PM25.find(([lim]) => pm25 <= lim)!;
  const visibility = 20 * Math.exp(-pm25 / 85);
  const haze = clamp01((pm25 - 15) / 200);
  return { pm25, category, color, visibility, haze };
}

/** one sachet is made for 200 mL of water */
export function oralitState(waterMl: number) {
  const rel = 200 / Math.max(50, waterMl);
  return {
    rel,
    na: 75 * rel, // mmol/L
    glucose: 75 * rel, // mmol/L
    label: rel < 0.8 ? 'Terlalu encer' : rel > 1.25 ? 'Terlalu pekat' : 'Takaran pas',
    good: rel >= 0.8 && rel <= 1.25,
  };
}

/** liquid fertiliser dose in mL per litre of water (label: 2–4 mL/L) */
export function pupukState(dose: number) {
  const growth = dose <= 3 ? 0.25 + 0.75 * smooth(0, 3, dose) : 1 - 0.85 * smooth(3, 9, dose);
  const burn = smooth(5, 9, dose);
  const runoff = clamp01((dose - 3) / 7);
  return {
    growth,
    burn,
    runoff,
    label: dose < 1.5 ? 'Kurang hara' : dose <= 4.5 ? 'Dosis tepat' : dose <= 6.5 ? 'Berlebih' : 'Merusak akar & daun',
  };
}

export type AlloyKind = 'baja' | 'perunggu';
/** relative hardness vs the pure metal (1 = pure) and ductility (0…1) */
export function alloyProps(kind: AlloyKind, pct: number) {
  if (kind === 'baja') {
    const x = Math.min(2, Math.max(0, pct));
    return { hardness: 1 + 1.6 * x, ductility: clamp01(1 - x * 0.42), corrosion: 0.3 };
  }
  const x = Math.min(20, Math.max(0, pct));
  return { hardness: 1 + 0.12 * x, ductility: clamp01(1 - x * 0.035), corrosion: 0.4 + 0.025 * x };
}
