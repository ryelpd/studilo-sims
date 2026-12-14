/* ============================================================================
 * Modul 3 — Lab Campuran Homogen & Heterogen: physical model.
 *
 * Every material has a few textbook properties per medium (air / minyak):
 * how much of it dissolves (and the solubility limit), how much becomes a
 * colloid, how much stays coarse (settles or floats, solid or liquid layer)
 * and how fast the coarse part settles. From these we derive:
 *   - the classification (homogen / heterogen; larutan / koloid / suspensi),
 *   - saturation (tak jenuh / jenuh / lewat jenuh),
 *   - dissolving + settling over (accelerated) time,
 *   - the vertical layer profile in the beaker,
 *   - the Tyndall result at the laser's height.
 *
 * Assumptions (stated in the UI): 25 °C, 200 mL medium, solubility of NaCl
 * ≈ 36 g / 100 mL water, sucrose ≈ 200 g / 100 mL water, solutes do not
 * affect each other's solubility, solids add no liquid volume.
 * ========================================================================== */

export type MatId = 'garam' | 'gula' | 'sirup' | 'kopi' | 'pasir' | 'minyak' | 'susu' | 'tepung';
export type Medium = 'air' | 'minyak';
export const MAT_IDS: MatId[] = ['garam', 'gula', 'sirup', 'kopi', 'pasir', 'minyak', 'susu', 'tepung'];

/** Particle size class: larutan < 1 nm, koloid 1–100 nm, suspensi > 100 nm. */
export type SizeClass = 'molekul' | 'koloid' | 'kasar';

export const MEDIUM_ML = 200;
export const MEDIUM_DENSITY: Record<Medium, number> = { air: 1.0, minyak: 0.92 };
/** mL of one level tablespoon (sendok makan) of a liquid */
export const SDM_ML = 15;

export interface InMedium {
  /** fraction of the material that dissolves (mixes at molecular level) */
  larut: number;
  /** solubility limit in g per 100 mL medium (Infinity = no limit / miscible) */
  cap: number;
  /** fraction dispersed as colloid particles (stay dispersed, never settle) */
  koloid: number;
  /** time constant (simulated seconds) for the coarse part to settle / cream */
  tau: number;
}

export interface MatProps {
  wujud: 'padat' | 'cair';
  /** true density g/mL (decides sinking vs floating of the coarse part) */
  density: number;
  /** grams in one sdm (solids) — liquids: 15 mL × density */
  gPerSdm: number;
  /** bulk density of the settled layer (solids), g/mL */
  bulk: number;
  /** the liquid itself is a colloid (milk) — matters when it forms its own layer */
  koloidSendiri?: boolean;
  /** optical: scattering per g/100 mL of colloid part */
  kS: number;
  /** optical: blocking per g/100 mL of suspended coarse part */
  kB: number;
  /** optical: absorption per g/100 mL dissolved (colour) */
  kA: number;
  air: InMedium;
  minyak: InMedium;
}

const insoluble = (tau: number): InMedium => ({ larut: 0, cap: Infinity, koloid: 0, tau });

export const PROPS: Record<MatId, MatProps> = {
  garam: { wujud: 'padat', density: 2.16, gPerSdm: 15, bulk: 1.2, kS: 0, kB: 0.05, kA: 0, air: { larut: 1, cap: 36, koloid: 0, tau: 3 }, minyak: insoluble(5) },
  gula: { wujud: 'padat', density: 1.59, gPerSdm: 12.5, bulk: 0.85, kS: 0, kB: 0.04, kA: 0, air: { larut: 1, cap: 200, koloid: 0, tau: 4 }, minyak: insoluble(6) },
  sirup: { wujud: 'cair', density: 1.3, gPerSdm: 15 * 1.3, bulk: 1.3, kS: 0, kB: 0.08, kA: 0.012, air: { larut: 1, cap: Infinity, koloid: 0, tau: 5 }, minyak: insoluble(8) },
  kopi: { wujud: 'padat', density: 1.2, gPerSdm: 5, bulk: 0.45, kS: 0, kB: 0.45, kA: 0.35, air: { larut: 0.3, cap: Infinity, koloid: 0, tau: 90 }, minyak: insoluble(150) },
  pasir: { wujud: 'padat', density: 2.65, gPerSdm: 20, bulk: 1.6, kS: 0, kB: 0.09, kA: 0, air: insoluble(1.5), minyak: insoluble(3) },
  minyak: { wujud: 'cair', density: 0.92, gPerSdm: 15 * 0.92, bulk: 0.92, kS: 0, kB: 0.1, kA: 0, air: insoluble(6), minyak: { larut: 1, cap: Infinity, koloid: 0, tau: 1 } },
  susu: { wujud: 'cair', density: 1.03, gPerSdm: 15 * 1.03, bulk: 1.03, koloidSendiri: true, kS: 0.07, kB: 0.1, kA: 0, air: { larut: 0, cap: Infinity, koloid: 1, tau: 1 }, minyak: insoluble(8) },
  tepung: { wujud: 'padat', density: 1.5, gPerSdm: 8, bulk: 0.6, kS: 0.3, kB: 0.07, kA: 0, air: { larut: 0, cap: Infinity, koloid: 0.25, tau: 600 }, minyak: insoluble(900) },
};

export interface Behaviour extends InMedium {
  /** fraction that stays coarse = 1 − larut − koloid */
  kasar: number;
  /** where the coarse part goes */
  arah: 'endap' | 'apung';
  /** the coarse part is an immiscible liquid → forms its own layer */
  cairan: boolean;
  /** largest particle class present */
  ukuran: SizeClass;
}

export function behaviour(id: MatId, medium: Medium): Behaviour {
  const p = PROPS[id];
  const b = p[medium];
  const kasar = Math.max(0, 1 - b.larut - b.koloid);
  return {
    ...b,
    kasar,
    arah: p.density >= MEDIUM_DENSITY[medium] ? 'endap' : 'apung',
    cairan: p.wujud === 'cair' && kasar > 0,
    ukuran: kasar > 0 ? 'kasar' : b.koloid > 0 ? 'koloid' : 'molekul',
  };
}

/* --------------------------------------------------------------- amounts */

export type Amounts = Record<MatId, number>;
export const zeroAmounts = (): Amounts => ({ garam: 0, gula: 0, sirup: 0, kopi: 0, pasir: 0, minyak: 0, susu: 0, tepung: 0 });

export const gramsOf = (id: MatId, sdm: number) => sdm * PROPS[id].gPerSdm;
export const mlOf = (id: MatId, sdm: number) => (PROPS[id].wujud === 'cair' ? sdm * SDM_ML : 0);

export interface Cfg {
  medium: Medium;
  /** takaran in sdm per material */
  sdm: Amounts;
}

/** Liquid volume in the beaker (medium + added liquids), mL. */
export function liquidMl(cfg: Cfg): number {
  return MEDIUM_ML + Object.entries(cfg.sdm).reduce((s, [id, n]) => s + mlOf(id as MatId, n), 0);
}

/** Maximum grams that can dissolve in the medium (Infinity if no limit). */
export function capGrams(id: MatId, medium: Medium, solventMl = MEDIUM_ML): number {
  const b = behaviour(id, medium);
  return b.larut > 0 ? (b.cap * solventMl) / 100 : 0;
}

export type SatStatus = 'tak jenuh' | 'jenuh' | 'lewat jenuh' | 'tidak larut' | 'bercampur' | 'sebagian larut';

export interface Saturation {
  totalG: number;
  /** grams that could ever dissolve (soluble fraction of the total) */
  solubleG: number;
  capG: number;
  /** dissolved at equilibrium */
  eqDissolvedG: number;
  /** undissolved soluble material beyond the limit */
  excessG: number;
  /** concentration of the dissolved part, g / 100 mL medium */
  conc: number;
  /** dissolved / cap (0…1; 0 when there is no limit) */
  frac: number;
  status: SatStatus;
}

export function saturation(id: MatId, medium: Medium, sdm: number, solventMl = MEDIUM_ML): Saturation {
  const b = behaviour(id, medium);
  const totalG = gramsOf(id, sdm);
  const solubleG = totalG * b.larut;
  const capG = capGrams(id, medium, solventMl);
  if (b.larut <= 0) return { totalG, solubleG: 0, capG: 0, eqDissolvedG: 0, excessG: 0, conc: 0, frac: 0, status: 'tidak larut' };
  if (!Number.isFinite(capG)) return { totalG, solubleG, capG, eqDissolvedG: solubleG, excessG: 0, conc: (solubleG / solventMl) * 100, frac: 0, status: PROPS[id].wujud === 'cair' ? 'bercampur' : 'sebagian larut' };
  const eq = Math.min(solubleG, capG);
  const excessG = Math.max(0, solubleG - capG);
  const tol = capG * 0.02;
  const status: SatStatus = solubleG > capG + tol ? 'lewat jenuh' : solubleG >= capG - tol ? 'jenuh' : 'tak jenuh';
  return { totalG, solubleG, capG, eqDissolvedG: eq, excessG, conc: (eq / solventMl) * 100, frac: eq / capG, status };
}

/* ---------------------------------------------------------- classification */

export type Jenis = 'kosong' | 'zat murni' | 'larutan' | 'koloid' | 'suspensi' | 'dua lapisan';

export interface Classification {
  golongan: 'zat murni' | 'homogen' | 'heterogen';
  /** main mixture type */
  jenis: Jenis;
  /** short headline, e.g. "Campuran homogen · Larutan" */
  label: string;
  /** what it looks like */
  tampak: string;
  /** largest particle class present */
  ukuran: SizeClass;
  /** kelebihan zat terlarut mengendap (lewat jenuh) */
  endapanKristal: boolean;
  alasan: string[];
}

export const MAT_NAME: Record<MatId, string> = {
  garam: 'Garam',
  gula: 'Gula',
  sirup: 'Sirup',
  kopi: 'Kopi bubuk',
  pasir: 'Pasir',
  minyak: 'Minyak goreng',
  susu: 'Susu',
  tepung: 'Tepung',
};
export const MEDIUM_NAME: Record<Medium, string> = { air: 'Air', minyak: 'Minyak' };

/** Classification of the mixture at equilibrium (after mixing, before/after settling alike). */
export function classify(cfg: Cfg): Classification {
  const present = MAT_IDS.filter((id) => cfg.sdm[id] > 0);
  const med = MEDIUM_NAME[cfg.medium].toLowerCase();
  if (present.length === 0) {
    return {
      golongan: 'zat murni',
      jenis: 'zat murni',
      label: cfg.medium === 'air' ? 'Zat tunggal · Air (senyawa H₂O)' : 'Zat tunggal · Minyak',
      tampak: 'Bening, satu fase',
      ukuran: 'molekul',
      endapanKristal: false,
      alasan: [`Gelas hanya berisi ${med}; belum ada zat lain yang dicampurkan.`],
    };
  }
  let suspensi = false;
  let lapisan = false;
  let koloid = false;
  let kristal = false;
  const alasan: string[] = [];
  for (const id of present) {
    const b = behaviour(id, cfg.medium);
    const n = MAT_NAME[id];
    if (b.kasar > 0) {
      if (b.cairan) {
        lapisan = true;
        alasan.push(`${n} tidak bercampur dengan ${med} dan ${b.arah === 'apung' ? 'mengapung' : 'tenggelam'} membentuk lapisan sendiri.`);
      } else {
        suspensi = true;
        alasan.push(
          b.larut > 0
            ? `${n} hanya sebagian larut; butiran kasarnya (> 100 nm) ${b.arah === 'endap' ? 'mengendap' : 'mengapung'}.`
            : `${n} tidak larut dalam ${med}; butirannya kasar (> 100 nm) dan ${b.arah === 'endap' ? 'mengendap' : 'mengapung'} bila didiamkan.`,
        );
      }
    }
    if (b.koloid > 0) {
      koloid = true;
      alasan.push(
        b.kasar > 0
          ? `Sebagian butir ${n.toLowerCase()} sangat halus (ukuran koloid 1–100 nm) sehingga cairan tetap keruh.`
          : `${n} terdispersi sebagai partikel koloid (1–100 nm): tampak merata, tetapi menghamburkan cahaya.`,
      );
    }
    if (b.larut > 0 && b.kasar === 0) {
      const sat = saturation(id, cfg.medium, cfg.sdm[id]);
      if (sat.status === 'lewat jenuh') {
        kristal = true;
        alasan.push(`${n} melebihi batas kelarutan; ${sat.excessG.toFixed(0)} g tidak larut dan mengendap sebagai kristal.`);
      } else {
        alasan.push(`${n} ${PROPS[id].wujud === 'cair' ? 'bercampur sempurna' : 'larut'} — partikelnya (< 1 nm) tersebar merata di antara molekul ${med}.`);
      }
    }
  }
  let jenis: Jenis;
  if (suspensi) jenis = 'suspensi';
  else if (lapisan) jenis = 'dua lapisan';
  else if (koloid) jenis = 'koloid';
  else jenis = 'larutan';
  const heterogen = suspensi || lapisan || kristal || koloid;
  const ukuran: SizeClass = suspensi || lapisan || kristal ? 'kasar' : koloid ? 'koloid' : 'molekul';
  const label =
    jenis === 'larutan'
      ? kristal
        ? 'Campuran heterogen · Larutan jenuh + endapan kristal'
        : 'Campuran homogen · Larutan sejati'
      : jenis === 'koloid'
        ? 'Koloid · tampak homogen, sebenarnya heterogen'
        : jenis === 'suspensi'
          ? 'Campuran heterogen · Suspensi'
          : 'Campuran heterogen · Dua lapisan (tidak bercampur)';
  const tampak =
    jenis === 'larutan'
      ? kristal
        ? 'Bening di atas, kristal di dasar'
        : 'Bening & merata, tidak mengendap'
      : jenis === 'koloid'
        ? 'Keruh merata, tidak mengendap'
        : jenis === 'suspensi'
          ? 'Keruh saat diaduk, lalu mengendap'
          : 'Dua lapisan cairan yang jelas';
  return { golongan: heterogen ? 'heterogen' : 'homogen', jenis, label, tampak, ukuran, endapanKristal: kristal, alasan };
}

/* ------------------------------------------------------------- dynamics */

export interface Sim {
  /** grams dissolved (or mixed in) per material */
  dissolved: Amounts;
  /** fraction (0…1) of the coarse / undissolved part still suspended */
  susp: Amounts;
  /** simulated seconds since the last stir / addition */
  t: number;
}

export const emptySim = (): Sim => ({ dissolved: zeroAmounts(), susp: zeroAmounts(), t: 0 });

/** Grams that are coarse right now (insoluble coarse part + undissolved soluble part). */
export function coarseG(id: MatId, cfg: Cfg, sim: Sim): number {
  const b = behaviour(id, cfg.medium);
  const g = gramsOf(id, cfg.sdm[id]);
  return Math.max(0, g * b.kasar + (g * b.larut - sim.dissolved[id]));
}
export const colloidG = (id: MatId, cfg: Cfg) => gramsOf(id, cfg.sdm[id]) * behaviour(id, cfg.medium).koloid;

/** Equilibrium state (everything mixed and settled) — used after reload. */
export function settledSim(cfg: Cfg): Sim {
  const s = emptySim();
  for (const id of MAT_IDS) s.dissolved[id] = saturation(id, cfg.medium, cfg.sdm[id]).eqDissolvedG;
  s.t = MAT_IDS.some((id) => cfg.sdm[id] > 0) ? 3600 : 0;
  return s;
}

/** Dissolving rate constants (1 / simulated s). */
export const K_DISSOLVE = { diam: 0.02, aduk: 1.6 };
/** Re-suspension rate while stirring (1 / real s, applied to real time). */
export const K_STIR = 4;

/**
 * Advance the mixture by `dt` simulated seconds. While stirring, the coarse
 * parts are kept in suspension and dissolving is fast; otherwise the coarse
 * parts settle exponentially with each material's time constant.
 */
export function step(cfg: Cfg, sim: Sim, dt: number, stirring: boolean, dtReal = dt): Sim {
  const dissolved = { ...sim.dissolved };
  const susp = { ...sim.susp };
  for (const id of MAT_IDS) {
    const n = cfg.sdm[id];
    if (n <= 0) {
      dissolved[id] = 0;
      susp[id] = 0;
      continue;
    }
    const b = behaviour(id, cfg.medium);
    const eq = saturation(id, cfg.medium, n).eqDissolvedG;
    if (dissolved[id] > eq) dissolved[id] = eq;
    else {
      const k = stirring ? K_DISSOLVE.aduk : b.cap === Infinity && PROPS[id].wujud === 'cair' ? 0.25 : K_DISSOLVE.diam;
      dissolved[id] += (eq - dissolved[id]) * (1 - Math.exp(-k * dt));
      if (eq - dissolved[id] < 1e-3) dissolved[id] = eq;
    }
    if (stirring) susp[id] += (1 - susp[id]) * (1 - Math.exp(-K_STIR * dtReal));
    else {
      susp[id] *= Math.exp(-dt / b.tau);
      if (susp[id] < 1e-4) susp[id] = 0;
    }
  }
  return { dissolved, susp, t: stirring ? 0 : sim.t + dt };
}

/** After pouring `addSdm` more of `id`, the new portion starts fully suspended. */
export function afterAdd(cfg: Cfg, sim: Sim, id: MatId, addSdm: number): Sim {
  const before = coarseG(id, cfg, sim);
  const cfg2: Cfg = { ...cfg, sdm: { ...cfg.sdm, [id]: cfg.sdm[id] + addSdm } };
  const after = coarseG(id, cfg2, sim);
  const susp = { ...sim.susp };
  susp[id] = after > 0 ? Math.min(1, (before * sim.susp[id] + (after - before)) / after) : 0;
  return { ...sim, susp, t: 0 };
}

/* --------------------------------------------------------------- profile */

export interface Cloud {
  id: MatId;
  /** vertical band as fractions of the column height (0 = bottom, 1 = top) */
  y0: number;
  y1: number;
  /** g / 100 mL inside the band */
  conc: number;
  arah: 'endap' | 'apung';
  cairan: boolean;
}

export interface LayerBand {
  y0: number;
  y1: number;
  ids: MatId[];
}

export interface Profile {
  /** total column (liquid + sediment) in mL */
  columnMl: number;
  liquidMl: number;
  /** settled solids at the bottom */
  sediment: LayerBand & { parts: Array<{ id: MatId; ml: number }> };
  /** immiscible liquid that sank (syrup / milk in oil) */
  bottomLayer: LayerBand;
  /** immiscible liquid that floats (oil on water) */
  topLayer: LayerBand;
  /** the main medium phase */
  main: { y0: number; y1: number; ml: number };
  clouds: Cloud[];
  /** colloid g / 100 mL in the main phase, per material */
  colloid: Array<{ id: MatId; conc: number }>;
  /** dissolved g / 100 mL in the main phase, per material */
  solutes: Array<{ id: MatId; conc: number }>;
}

export function profile(cfg: Cfg, sim: Sim): Profile {
  let sedMl = 0;
  let botMl = 0;
  let topMl = 0;
  const sedParts: Array<{ id: MatId; ml: number }> = [];
  const botIds: MatId[] = [];
  const topIds: MatId[] = [];
  let mainMl = MEDIUM_ML;
  for (const id of MAT_IDS) {
    const n = cfg.sdm[id];
    if (n <= 0) continue;
    const b = behaviour(id, cfg.medium);
    const p = PROPS[id];
    const cg = coarseG(id, cfg, sim);
    const settled = cg * (1 - sim.susp[id]);
    if (p.wujud === 'cair') {
      const ml = mlOf(id, n);
      if (b.cairan) {
        const layer = ml * (1 - sim.susp[id]);
        mainMl += ml - layer;
        if (b.arah === 'apung') {
          topMl += layer;
          if (layer > 0.05) topIds.push(id);
        } else {
          botMl += layer;
          if (layer > 0.05) botIds.push(id);
        }
      } else mainMl += ml;
    } else if (settled > 0.01) {
      const ml = settled / p.bulk;
      sedMl += ml;
      sedParts.push({ id, ml });
    }
  }
  const liquid = mainMl + botMl + topMl;
  const column = liquid + sedMl;
  const fSed = sedMl / column;
  const fBot = fSed + botMl / column;
  const fTop = 1 - topMl / column;
  const span = Math.max(0, fTop - fBot);
  const clouds: Cloud[] = [];
  const colloid: Array<{ id: MatId; conc: number }> = [];
  const solutes: Array<{ id: MatId; conc: number }> = [];
  for (const id of MAT_IDS) {
    if (cfg.sdm[id] <= 0) continue;
    const b = behaviour(id, cfg.medium);
    const cg = coarseG(id, cfg, sim);
    const s = sim.susp[id];
    if (cg > 0.01 && s > 0.002) {
      const conc = (cg / mainMl) * 100;
      if (b.arah === 'endap') clouds.push({ id, y0: fBot, y1: fBot + span * s, conc, arah: b.arah, cairan: b.cairan });
      else clouds.push({ id, y0: fTop - span * s, y1: fTop, conc, arah: b.arah, cairan: b.cairan });
    }
    const cc = colloidG(id, cfg);
    if (cc > 0) colloid.push({ id, conc: (cc / mainMl) * 100 });
    if (sim.dissolved[id] > 0) solutes.push({ id, conc: (sim.dissolved[id] / mainMl) * 100 });
  }
  return {
    columnMl: column,
    liquidMl: liquid,
    sediment: { y0: 0, y1: fSed, ids: sedParts.map((q) => q.id), parts: sedParts },
    bottomLayer: { y0: fSed, y1: fBot, ids: botIds },
    topLayer: { y0: fTop, y1: 1, ids: topIds },
    main: { y0: fBot, y1: fTop, ml: mainMl },
    clouds,
    colloid,
    solutes,
  };
}

/* --------------------------------------------------------------- Tyndall */

export type TyndallVerdict = 'larutan' | 'koloid' | 'suspensi';

export interface TyndallResult {
  verdict: TyndallVerdict;
  /** where the beam passes */
  where: 'endapan' | 'lapisan bawah' | 'lapisan atas' | 'cairan utama';
  /** scattering strength (visible beam path), 0…1 */
  glow: number;
  /** blocking by coarse particles, 0…1 */
  block: number;
  /** fraction of light that comes out the other side, 0…1 */
  transmit: number;
  text: string;
}

export const TYNDALL_LABEL: Record<TyndallVerdict, string> = { larutan: 'Larutan sejati', koloid: 'Koloid', suspensi: 'Suspensi' };

/** Tyndall test with the beam at height `h` (fraction of the column, 0 = bottom). */
export function tyndall(cfg: Cfg, sim: Sim, h: number, pf: Profile = profile(cfg, sim)): TyndallResult {
  let S = 0;
  let B = 0;
  let A = 0;
  let where: TyndallResult['where'] = 'cairan utama';
  if (h < pf.sediment.y1) {
    where = 'endapan';
    B = 3;
  } else if (h < pf.bottomLayer.y1 || h > pf.topLayer.y0) {
    const band = h < pf.bottomLayer.y1 ? pf.bottomLayer : pf.topLayer;
    where = h < pf.bottomLayer.y1 ? 'lapisan bawah' : 'lapisan atas';
    // a separated layer is the pure added liquid (milk stays a colloid, syrup a solution)
    for (const id of band.ids) {
      if (PROPS[id].koloidSendiri) S += 1.2;
      A += PROPS[id].kA * 40;
    }
  } else {
    for (const c of pf.colloid) S += c.conc * PROPS[c.id].kS;
    for (const c of pf.clouds) if (h >= c.y0 && h <= c.y1) B += c.conc * PROPS[c.id].kB;
    for (const c of pf.solutes) A += c.conc * PROPS[c.id].kA;
  }
  let verdict: TyndallVerdict;
  if (B >= 0.35) verdict = 'suspensi';
  else if (S >= 0.08) verdict = 'koloid';
  else if (B >= 0.1) verdict = 'suspensi';
  else verdict = 'larutan';
  const glow = 1 - Math.exp(-S * 1.6);
  const block = 1 - Math.exp(-B * 1.4);
  const transmit = Math.exp(-(S * 0.9 + B * 2.2 + A * 0.6));
  const text =
    where === 'endapan'
      ? 'Berkas terhalang endapan di dasar gelas.'
      : verdict === 'larutan'
        ? 'Berkas cahaya tidak terlihat di dalam cairan — cahaya diteruskan.'
        : verdict === 'koloid'
          ? 'Jalur berkas cahaya terlihat jelas — cahaya dihamburkan partikel koloid (efek Tyndall).'
          : 'Cahaya dihamburkan tidak merata & terhalang butiran kasar — cairan keruh.';
  return { verdict, where, glow, block, transmit, text };
}

/** How far the coarse part of `id` has settled (0 = fully suspended, 1 = all settled). */
export function settledFrac(id: MatId, sim: Sim): number {
  return 1 - sim.susp[id];
}

/** Time for a material's coarse part to settle 95 % (simulated seconds). */
export const settleTime95 = (id: MatId, medium: Medium) => behaviour(id, medium).tau * Math.log(20);
