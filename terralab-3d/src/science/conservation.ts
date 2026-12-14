/* ============================================================================
 * Modul 4 — Studio Restorasi & Konservasi Tanah Berkelanjutan (TP 8)
 *
 * A small, transparent model of how a problem plot recovers when students
 * combine physical, chemical and biological interventions. Each
 * intervention pushes soil indicators with its own response time
 * r(t, τ) = 1 − e^(−t/τ) (t in months); interactions are explicit
 * (dolomit pulls pH toward 6,5, humus holds fertiliser, an overdose harms
 * organisms, terasering + cover crops cut erosion strongly …).
 *
 * The three balance scores (Fisik, Kimia, Biologis, 0–100) are evidence
 * summaries for a class project, not grades.
 * ========================================================================== */

export type ScenarioId = 'lereng' | 'tandus' | 'halaman';
export type Category = 'fisik' | 'kimia' | 'biologis';
export type ToggleTool = 'terasering' | 'drainase' | 'mulsa' | 'sampah' | 'dolomit' | 'kompos';
export type PlaceTool = 'biopori' | 'cover' | 'legum' | 'cacing';
export type ToolId = ToggleTool | PlaceTool | 'pupuk';

export interface SoilState {
  /** % pore space */
  porosity: number;
  /** erosion resistance index 0–100 */
  erosionRes: number;
  pH: number;
  /** nutrient availability index 0–100 */
  nutrients: number;
  /** soil organism activity index 0–100 */
  organisms: number;
  /** % organic matter (humus) */
  humus: number;
  /** plastic + detergent pollution index 0–100 */
  contamination: number;
}

export interface Scenario {
  id: ScenarioId;
  no: number;
  label: string;
  short: string;
  place: string;
  desc: string;
  /** slope, degrees */
  slope: number;
  init: SoilState;
  /** pH shift caused by detergent (removed when the pollution is cleaned) */
  detergentShift: number;
  /** topsoil thickness, cm */
  topsoilCm: number;
}

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  lereng: {
    id: 'lereng',
    no: 1,
    label: 'Lahan Miring Rawan Erosi & Longsor Dangkal',
    short: 'Lahan Miring Rawan Erosi',
    place: 'Kebun sayur di lereng perbukitan (mis. Dieng, Lembang)',
    desc: 'Lereng ± 25° ditanami sayur tanpa penutup tanah. Saat hujan lebat, air mengalir deras di permukaan dan membawa lapisan atas (topsoil) yang subur ke bawah lereng.',
    slope: 25,
    init: { porosity: 46, erosionRes: 12, pH: 5.8, nutrients: 38, organisms: 34, humus: 1.6, contamination: 0 },
    detergentShift: 0,
    topsoilCm: 15,
  },
  tandus: {
    id: 'tandus',
    no: 2,
    label: 'Lahan Pertanian Tandus, Masam & Keras',
    short: 'Lahan Tandus & Masam',
    place: 'Sawah tadah hujan / ladang bekas pupuk kimia terus-menerus',
    desc: 'Tanah masam (pH 4,8), keras dan retak saat kering, hampir tanpa cacing. Air hujan menggenang di permukaan karena pori tanah tersumbat; tanaman kerdil dan menguning.',
    slope: 3,
    init: { porosity: 34, erosionRes: 48, pH: 4.8, nutrients: 20, organisms: 10, humus: 0.8, contamination: 0 },
    detergentShift: 0,
    topsoilCm: 20,
  },
  halaman: {
    id: 'halaman',
    no: 3,
    label: 'Halaman Sekolah / Pekarangan Padat & Tercemar',
    short: 'Halaman Sekolah Padat & Tercemar',
    place: 'Halaman belakang sekolah yang sering diinjak dan menjadi tempat buang air cucian',
    desc: 'Tanah padat karena sering diinjak, porositas rendah, genangan saat hujan. Sampah plastik menutupi tanah dan air sisa cucian (deterjen) membuat mikroba tanah mati.',
    slope: 2,
    init: { porosity: 27, erosionRes: 42, pH: 7.8, nutrients: 16, organisms: 5, humus: 0.5, contamination: 70 },
    detergentShift: 0.8,
    topsoilCm: 8,
  },
};

export const SCENARIO_IDS: ScenarioId[] = ['lereng', 'tandus', 'halaman'];

/* ------------------------------------------------------------- tools ---- */

export interface ToolInfo {
  id: ToolId;
  label: string;
  cat: Category;
  kind: 'toggle' | 'place' | 'dose';
  color: string;
  /** one-line description of what is done */
  what: string;
  /** why it helps (shown on the action card) */
  reason: string;
}

export const CATEGORY_LABEL: Record<Category, string> = { fisik: 'Fisik', kimia: 'Kimia', biologis: 'Biologis' };
export const CATEGORY_COLOR: Record<Category, string> = { fisik: '#b45309', kimia: '#2563eb', biologis: '#15803d' };

export const TOOLS: Record<ToolId, ToolInfo> = {
  terasering: {
    id: 'terasering',
    label: 'Terasering / Sengkedan',
    cat: 'fisik',
    kind: 'toggle',
    color: '#b45309',
    what: 'Lereng dipotong menjadi teras bertangga dengan bibir teras (guludan).',
    reason: 'Memperpendek dan melandaikan lereng sehingga aliran air melambat, meresap, dan tidak menghanyutkan topsoil.',
  },
  biopori: {
    id: 'biopori',
    label: 'Lubang Resapan Biopori',
    cat: 'fisik',
    kind: 'place',
    color: '#78350f',
    what: 'Lubang tegak Ø 10 cm, dalam ± 100 cm, diisi sampah organik.',
    reason: 'Membuka jalan air hujan masuk ke dalam tanah (mengurangi genangan) dan memberi makan cacing yang membuat pori baru.',
  },
  mulsa: {
    id: 'mulsa',
    label: 'Mulsa Organik',
    cat: 'fisik',
    kind: 'toggle',
    color: '#ca8a04',
    what: 'Jerami / serasah daun menutupi permukaan tanah.',
    reason: 'Melindungi tanah dari pukulan butir hujan, menjaga kelembapan, dan perlahan melapuk menjadi humus.',
  },
  drainase: {
    id: 'drainase',
    label: 'Saluran Drainase Ramah Lingkungan',
    cat: 'fisik',
    kind: 'toggle',
    color: '#0369a1',
    what: 'Saluran berumput berlapis batu dengan saringan (biofilter).',
    reason: 'Mengalirkan kelebihan air dengan aman tanpa menggerus tanah, dan menyaring air cucian sebelum masuk ke tanah.',
  },
  sampah: {
    id: 'sampah',
    label: 'Pungut & Pilah Sampah Plastik',
    cat: 'fisik',
    kind: 'toggle',
    color: '#64748b',
    what: 'Sampah plastik dipungut, dipilah, dan dikirim ke bank sampah.',
    reason: 'Plastik tidak dapat diurai mikroba; lembaran plastik menutup pori tanah sehingga air dan udara tidak bisa masuk.',
  },
  dolomit: {
    id: 'dolomit',
    label: 'Kapur Pertanian (Dolomit)',
    cat: 'kimia',
    kind: 'toggle',
    color: '#94a3b8',
    what: 'Serbuk dolomit CaMg(CO₃)₂ ditabur merata lalu dicampur dengan tanah.',
    reason: 'Menetralkan keasaman tanah (pH naik menuju ± 6,5) sehingga hara fosfor dan kalsium tersedia bagi akar dan cacing dapat hidup.',
  },
  pupuk: {
    id: 'pupuk',
    label: 'Dosis Pupuk Tepat Guna',
    cat: 'kimia',
    kind: 'dose',
    color: '#7c3aed',
    what: 'Pupuk NPK diberikan sesuai dosis anjuran (100% ≈ 250 kg/ha).',
    reason: 'Menambah hara yang kurang secara cepat. Dosis berlebih justru mengasamkan tanah, membunuh organisme, dan mencemari sungai.',
  },
  kompos: {
    id: 'kompos',
    label: 'Kompos / Pupuk Kandang',
    cat: 'biologis',
    kind: 'toggle',
    color: '#3f2a1a',
    what: 'Kompos matang ± 10 ton/ha dicampurkan ke lapisan atas.',
    reason: 'Menambah humus yang mengikat air dan hara, menggemburkan tanah, serta menjadi makanan mikroba dan cacing.',
  },
  cover: {
    id: 'cover',
    label: 'Tanaman Penutup Tanah',
    cat: 'biologis',
    kind: 'place',
    color: '#16a34a',
    what: 'Rumput/kacang penutup tanah (mis. Arachis pintoi) ditanam rapat.',
    reason: 'Daun menahan pukulan hujan dan akar mengikat butir tanah, sehingga erosi turun tajam dan bahan organik bertambah.',
  },
  legum: {
    id: 'legum',
    label: 'Rotasi Kacang-kacangan',
    cat: 'biologis',
    kind: 'place',
    color: '#65a30d',
    what: 'Kacang tanah / kedelai ditanam bergiliran dengan tanaman pokok.',
    reason: 'Bintil akar berisi bakteri Rhizobium mengikat nitrogen dari udara sehingga kesuburan naik tanpa pupuk berlebih.',
  },
  cacing: {
    id: 'cacing',
    label: 'Inokulasi Cacing & Mikroba Pengurai',
    cat: 'biologis',
    kind: 'place',
    color: '#db2777',
    what: 'Cacing tanah dan mikroba pengurai (mis. EM4) dilepas ke tanah.',
    reason: 'Cacing menggali terowongan (biopori alami) dan mikroba mengurai bahan organik serta sisa deterjen menjadi hara.',
  },
};

export const TOOL_GROUPS: Array<{ cat: Category; tools: ToolId[] }> = [
  { cat: 'fisik', tools: ['terasering', 'biopori', 'mulsa', 'drainase', 'sampah'] },
  { cat: 'kimia', tools: ['dolomit', 'pupuk'] },
  { cat: 'biologis', tools: ['kompos', 'cover', 'legum', 'cacing'] },
];

export const MAX_COUNT: Record<PlaceTool, number> = { biopori: 10, cover: 6, legum: 4, cacing: 4 };

/** Tools that do not apply to a scenario (with the reason shown in the HUD). */
export function toolUnavailable(id: ScenarioId, tool: ToolId): string | null {
  if (tool === 'terasering' && SCENARIOS[id].slope < 8) return 'Lahan datar (lereng < 8°): terasering tidak diperlukan.';
  if (tool === 'sampah' && SCENARIOS[id].init.contamination <= 0) return 'Tidak ada sampah plastik di lahan ini.';
  return null;
}

/* -------------------------------------------------------------- plan ---- */

export interface Plan {
  toggles: Record<ToggleTool, boolean>;
  /** % of the recommended fertiliser dose, 0–200 */
  pupuk: number;
  counts: Record<PlaceTool, number>;
}

export const EMPTY_TOGGLES: Record<ToggleTool, boolean> = { terasering: false, drainase: false, mulsa: false, sampah: false, dolomit: false, kompos: false };
export const EMPTY_COUNTS: Record<PlaceTool, number> = { biopori: 0, cover: 0, legum: 0, cacing: 0 };
export const EMPTY_PLAN: Plan = { toggles: EMPTY_TOGGLES, pupuk: 0, counts: EMPTY_COUNTS };

export function usedTools(plan: Plan): ToolId[] {
  const out: ToolId[] = [];
  TOOL_GROUPS.forEach((g) =>
    g.tools.forEach((t) => {
      if (t === 'pupuk') {
        if (plan.pupuk > 0) out.push(t);
      } else if (TOOLS[t].kind === 'place') {
        if (plan.counts[t as PlaceTool] > 0) out.push(t);
      } else if (plan.toggles[t as ToggleTool]) out.push(t);
    }),
  );
  return out;
}

/* ------------------------------------------------------------- model ---- */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
/** first-order response after t months with time constant tau */
export const resp = (t: number, tau: number) => (t <= 0 ? 0 : 1 - Math.exp(-t / tau));

/** Organism habitat quality 0–1 from pH, humus (food) and pollution. */
export function habitat(pH: number, humus: number, contamination: number) {
  const ph = clamp(1 - Math.max(0, 5.5 - pH) * 0.45 - Math.max(0, pH - 8) * 0.4, 0.2, 1);
  const food = clamp(0.35 + humus / 3, 0.35, 1);
  return ph * food * (1 - contamination / 130);
}

/** Share of nutrients plants can take up at a given pH (best near 6,5). */
export function phAvailability(pH: number) {
  return 1 - Math.min(0.4, Math.abs(pH - 6.5) * 0.15);
}

function intensities(id: ScenarioId, plan: Plan) {
  const sc = SCENARIOS[id];
  const on = (k: ToggleTool) => (plan.toggles[k] && !toolUnavailable(id, k) ? 1 : 0);
  const d = clamp(plan.pupuk / 100, 0, 2);
  return {
    cov: 1 - Math.exp(-0.35 * plan.counts.cover),
    leg: 1 - Math.exp(-0.45 * plan.counts.legum),
    bio: Math.min(1, plan.counts.biopori / 8),
    worm: 1 - Math.exp(-0.6 * plan.counts.cacing),
    d,
    over: clamp((d - 1.2) / 0.8, 0, 1),
    K: on('kompos'),
    M: on('mulsa'),
    Dr: on('drainase'),
    S: on('sampah'),
    Dol: on('dolomit'),
    Tr: on('terasering'),
    slopeRel: clamp(sc.slope / 25, 0, 1.2),
  };
}

/** Soil indicators `month` months after the plan starts (Bulan 0 = initial). */
export function stateAt(id: ScenarioId, plan: Plan, month: number): SoilState {
  const sc = SCENARIOS[id];
  const s0 = sc.init;
  const t = clamp(month, 0, 24);
  const { cov, leg, bio, worm, d, over, K, M, Dr, S, Dol, Tr, slopeRel } = intensities(id, plan);
  const r = (tau: number) => resp(t, tau);

  // pollution: plastic picked up fast, detergent diverted / degraded slowly
  const cont = s0.contamination * (1 - 0.7 * S * r(0.3)) * (1 - 0.55 * Dr * r(1.5)) * (1 - 0.25 * K * r(4)) * (1 - 0.2 * worm * r(3));
  const cleaned = s0.contamination > 0 ? 1 - cont / s0.contamination : 0;

  // pH
  let pH = s0.pH - sc.detergentShift * cleaned;
  if (Dol) pH += s0.pH < 6.5 ? (6.5 - s0.pH) * 0.85 * r(3) : 0.2 * r(3);
  if (K) pH += (6.8 - pH) * 0.25 * r(4);
  pH -= 0.1 * leg * r(6);
  pH -= (0.2 * Math.max(0, d - 0.7) + 0.5 * over) * r(1.5);
  pH = clamp(pH, 3.5, 9);

  // humus (organic matter, %)
  const protect = Math.min(1, 0.6 * Tr + 0.5 * M + cov);
  let hum = s0.humus + 1.2 * K * r(5) + 0.4 * M * r(7) + 0.5 * cov * r(6) + 0.25 * leg * r(6) + 0.25 * bio * r(4) + 0.2 * worm * r(5);
  hum -= 0.3 * slopeRel * (1 - protect) * (t / 12); // topsoil + humus washed away on slopes
  hum = clamp(hum, 0.2, 6);

  // organisms
  const hab0 = habitat(s0.pH, s0.humus, s0.contamination);
  const hab = habitat(pH, hum, cont) * (1 - 0.6 * over * r(1));
  const gains = 28 * worm * r(4) + 16 * K * r(3.5) + 10 * M * r(4) + 12 * cov * r(5) + 6 * leg * r(5) + 5 * bio * r(3);
  const org = clamp((s0.organisms * hab) / hab0 + gains * hab, 0, 100);
  const wormEff = worm * r(5) * hab;

  // porosity (%)
  const por = clamp(
    s0.porosity + 6 * bio * r(1.5) + 4 * K * r(5) + 2 * M * r(6) + 3 * cov * r(6) + 1.5 * leg * r(6) + 6 * wormEff + (s0.contamination > 0 ? 3 * S * r(1) : 0) + 0.05 * Math.max(0, org - s0.organisms),
    20,
    58,
  );

  // erosion resistance
  const aggr = clamp01((hum - s0.humus) / 2.5);
  let ero = s0.erosionRes + 45 * Tr * r(0.3) + 24 * M * r(0.3) + 32 * cov * r(3) + 9 * leg * r(4) + 10 * Dr * slopeRel * r(0.3) + 10 * aggr + 4 * bio * r(1);
  if (Tr && cov > 0) ero += 10 * cov * r(3); // synergy: protected terrace risers
  ero = clamp(ero, 0, 98);

  // nutrients (availability)
  const retention = 0.55 + 0.45 * clamp01((hum - 0.5) / 2.5);
  const adds = 25 * Math.min(d, 1.3) * r(0.5) * retention + 15 * K * r(3) + 14 * leg * r(5) + 4 * M * r(6) + 3 * bio * r(3) + 6 * cov * r(6);
  const washed = 1 - 0.15 * slopeRel * (1 - ero / 100) * (t / 12);
  const nut = clamp(((s0.nutrients + adds) * phAvailability(pH)) / phAvailability(s0.pH) * washed, 0, 100);

  return { porosity: por, erosionRes: ero, pH, nutrients: nut, organisms: org, humus: hum, contamination: cont };
}

export interface Scores {
  fisik: number;
  kimia: number;
  biologis: number;
}

export function scoreParts(st: SoilState) {
  return {
    porosity: clamp01((st.porosity - 25) / 25) * 100,
    erosion: st.erosionRes,
    pH: clamp01(1 - Math.abs(st.pH - 6.5) / 2) * 100,
    nutrients: st.nutrients,
    organisms: st.organisms,
    humus: clamp01(st.humus / 3.5) * 100,
  };
}

/** Balance scores 0–100 (evidence summary, not a grade). */
export function scores(st: SoilState, plan: Plan): Scores {
  const p = scoreParts(st);
  const over = clamp((plan.pupuk / 100 - 1.2) / 0.8, 0, 1);
  return {
    fisik: Math.round(clamp(0.5 * p.porosity + 0.5 * p.erosion, 0, 100)),
    kimia: Math.round(clamp(0.5 * p.pH + 0.5 * p.nutrients - 25 * over - 0.25 * st.contamination, 0, 100)),
    biologis: Math.round(clamp(0.5 * p.organisms + 0.5 * p.humus, 0, 100)),
  };
}

export interface Derived {
  /** soil loss, ton per hectare per year (rate at this moment) */
  soilLoss: number;
  /** share of heavy rain that runs off the surface 0–1 */
  runoff: number;
  /** ponding / puddle extent on flat land 0–1 */
  ponding: number;
  /** earthworms per m² */
  worms: number;
  /** cover crop canopy 0–1 */
  canopy: number;
  /** overall plant health 0–1 */
  plantHealth: number;
  /** habitat quality for organisms 0–1 */
  habitat: number;
  scores: Scores;
}

export function derive(id: ScenarioId, plan: Plan, month: number, st = stateAt(id, plan, month)): Derived {
  const sc = SCENARIOS[id];
  const { cov, M, Dr, Tr, bio } = intensities(id, plan);
  const t = clamp(month, 0, 24);
  const canopy = cov * resp(t, 3);
  const soilLoss = 110 * Math.pow(sc.slope / 25, 1.3) * Math.pow((100 - st.erosionRes) / 100, 1.6) + 0.3;
  const runoff = clamp(0.15 + (46 - st.porosity) * 0.03 + sc.slope * 0.008 - 0.22 * canopy - 0.12 * M * resp(t, 0.3) - 0.18 * Tr * resp(t, 0.3), 0.03, 0.9);
  const ponding = sc.slope < 8 ? clamp(((40 - st.porosity) / 12) * (1 - 0.5 * Dr * resp(t, 0.3)) - 0.1 * bio * resp(t, 1), 0, 1) : 0;
  const sc3 = scores(st, plan);
  return {
    soilLoss,
    runoff,
    ponding,
    worms: Math.round(st.organisms * 1.5),
    canopy,
    plantHealth: clamp01((sc3.fisik + sc3.kimia + sc3.biologis) / 300),
    habitat: habitat(st.pH, st.humus, st.contamination),
    scores: sc3,
  };
}

/** Soil lost (t/ha) from Bulan 0 up to `month`. */
export function cumulativeLoss(id: ScenarioId, plan: Plan, month: number, step = 0.25) {
  let total = 0;
  for (let m = 0; m < month - 1e-9; m += step) {
    const dm = Math.min(step, month - m);
    total += (derive(id, plan, m + dm / 2).soilLoss / 12) * dm;
  }
  return total;
}

/** t/ha → mm of topsoil (bulk density 1,3 t/m³). */
export const lossToMm = (tPerHa: number) => tPerHa / 13;

/** Monthly evaluation 0…12 (for the card's trend chart / CSV). */
export function series(id: ScenarioId, plan: Plan, months = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
  return months.map((m) => {
    const state = stateAt(id, plan, m);
    return { month: m, state, derived: derive(id, plan, m, state) };
  });
}

/* --------------------------------------------------------- calendar ---- */

/** Bulan 0 = awal musim hujan (Oktober). */
export const MONTH_NAMES = ['Okt', 'Nov', 'Des', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt'];
/** typical monthly rainfall (mm) for a monsoon region of Java */
export const MONTH_RAIN = [160, 260, 330, 360, 320, 290, 210, 140, 90, 60, 50, 80, 160];

export function rainAt(month: number) {
  return MONTH_RAIN[clamp(Math.floor(month), 0, 12)];
}
export function isRainy(month: number) {
  return rainAt(month) >= 200;
}

/* ---------------------------------------------------- interpretation ---- */

export interface Note {
  tone: 'good' | 'warn' | 'bad' | 'info';
  text: string;
}

/** Problems found in a soil state (diagnosis chips). */
export function diagnose(id: ScenarioId, st: SoilState, d = derive(id, EMPTY_PLAN, 0, st)): Note[] {
  const sc = SCENARIOS[id];
  const out: Note[] = [];
  if (sc.slope >= 8 && st.erosionRes < 50) out.push({ tone: 'bad', text: `Rawan erosi (± ${fmt(d.soilLoss, 0)} t/ha/th)` });
  if (st.porosity < 38) out.push({ tone: st.porosity < 32 ? 'bad' : 'warn', text: 'Tanah padat, pori sedikit' });
  if (d.ponding > 0.25) out.push({ tone: 'warn', text: 'Air menggenang' });
  if (st.pH < 5.5) out.push({ tone: 'bad', text: `Masam (pH ${fmt(st.pH, 1)})` });
  else if (st.pH > 7.5) out.push({ tone: 'warn', text: `Cenderung basa (pH ${fmt(st.pH, 1)})` });
  if (st.nutrients < 35) out.push({ tone: 'warn', text: 'Hara rendah' });
  if (st.humus < 1.5) out.push({ tone: 'warn', text: `Humus rendah (${fmt(st.humus, 1)}%)` });
  if (st.organisms < 25) out.push({ tone: 'bad', text: 'Organisme tanah sedikit' });
  if (st.contamination > 25) out.push({ tone: 'bad', text: 'Tercemar plastik & deterjen' });
  if (!out.length) out.push({ tone: 'good', text: 'Tanah sehat & seimbang' });
  return out;
}

/** Feedback on the chosen plan (interactions, side effects). */
export function planNotes(id: ScenarioId, plan: Plan, month: number): Note[] {
  const sc = SCENARIOS[id];
  const st = stateAt(id, plan, month);
  const out: Note[] = [];
  if (plan.pupuk > 120) out.push({ tone: 'bad', text: 'Pupuk berlebih: tanah makin masam, organisme tanah terganggu, dan kelebihan hara tercuci ke sungai (eutrofikasi).' });
  else if (plan.pupuk >= 80) out.push({ tone: 'good', text: 'Dosis pupuk tepat guna (sesuai anjuran).' });
  if (plan.pupuk > 0 && st.humus < 1.5 && !plan.toggles.kompos) out.push({ tone: 'warn', text: 'Humus rendah: sebagian pupuk tercuci hujan. Kompos membantu tanah menahan hara.' });
  if (plan.toggles.dolomit && sc.init.pH >= 6.8) out.push({ tone: 'warn', text: 'Tanah tidak masam: dolomit tidak diperlukan dan membuat tanah makin basa.' });
  if (plan.toggles.dolomit && sc.init.pH < 6.5) out.push({ tone: 'good', text: `Dolomit menaikkan pH menuju ± 6,5 (sekarang ${fmt(st.pH, 1)}).` });
  if (plan.counts.cacing > 0 && habitat(st.pH, st.humus, st.contamination) < 0.6)
    out.push({ tone: 'warn', text: 'Cacing sulit bertahan: tanah masih masam, tercemar, atau miskin bahan organik. Perbaiki pH dan beri kompos/mulsa.' });
  if (plan.toggles.terasering && plan.counts.cover === 0) out.push({ tone: 'info', text: 'Tanami tebing teras (talud) dengan tanaman penutup agar teras tidak longsor.' });
  if (plan.toggles.terasering && plan.counts.cover > 0) out.push({ tone: 'good', text: 'Terasering + tanaman penutup: erosi turun sangat tajam.' });
  if (sc.init.contamination > 0 && !plan.toggles.sampah) out.push({ tone: 'warn', text: 'Sampah plastik masih menutupi tanah dan tidak dapat diurai mikroba.' });
  if (sc.init.contamination > 0 && !plan.toggles.drainase) out.push({ tone: 'info', text: 'Air cucian berdeterjen masih mengalir langsung ke tanah.' });
  if (plan.counts.legum > 0) out.push({ tone: 'good', text: 'Bintil akar (Rhizobium) mengikat nitrogen dari udara.' });
  if (sc.init.contamination > 0 && plan.toggles.sampah) out.push({ tone: 'good', text: 'Sampah plastik dipungut: permukaan tanah terbuka, air dan udara bisa masuk lagi.' });
  if (plan.toggles.drainase) out.push({ tone: 'good', text: sc.init.contamination > 0 ? 'Saluran berumput + biofilter menyaring air cucian dan mengalirkan kelebihan air.' : 'Saluran berumput mengalirkan kelebihan air hujan tanpa menggerus tanah.' });
  if (plan.counts.biopori > 0) out.push({ tone: 'good', text: `${plan.counts.biopori} lubang biopori membantu air hujan meresap ke dalam tanah.` });
  // weakest aspect after 12 months → which toolbox group could still help
  const s12 = derive(id, plan, 12).scores;
  const weakest = (['fisik', 'kimia', 'biologis'] as Category[]).sort((a, b) => s12[a] - s12[b])[0];
  if (s12[weakest] < 55) {
    const unused = TOOL_GROUPS.flatMap((g) => g.tools)
      .filter((t) => !usedTools(plan).includes(t) && !toolUnavailable(id, t))
      .filter((t) => (weakest === 'kimia' ? ['dolomit', 'pupuk', 'kompos', 'legum'] : weakest === 'fisik' ? ['terasering', 'biopori', 'mulsa', 'cover', 'cacing'] : ['kompos', 'mulsa', 'cover', 'cacing']).includes(t))
      .filter((t) => !(t === 'dolomit' && sc.init.pH >= 6.8))
      .map((t) => TOOLS[t].label.toLowerCase());
    out.push({ tone: 'info', text: `Aspek ${CATEGORY_LABEL[weakest]} masih lemah (${s12[weakest]}/100 di Bulan 12)${unused.length ? `. Alat yang belum dicoba: ${unused.slice(0, 3).join(', ')}.` : '.'}` });
  }
  return out;
}

/* -------------------------------------------------------- formatting ---- */

export function fmt(v: number, digits = 0) {
  return v.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export interface IndicatorInfo {
  key: keyof SoilState;
  label: string;
  unit: string;
  digits: number;
  /** higher is better? */
  better: 'up' | 'down' | 'mid';
}

export const INDICATORS: IndicatorInfo[] = [
  { key: 'porosity', label: 'Porositas', unit: '%', digits: 0, better: 'up' },
  { key: 'erosionRes', label: 'Ketahanan erosi', unit: '/100', digits: 0, better: 'up' },
  { key: 'pH', label: 'pH tanah', unit: '', digits: 1, better: 'mid' },
  { key: 'nutrients', label: 'Ketersediaan hara', unit: '/100', digits: 0, better: 'up' },
  { key: 'organisms', label: 'Aktivitas organisme', unit: '/100', digits: 0, better: 'up' },
  { key: 'humus', label: 'Bahan organik (humus)', unit: '%', digits: 1, better: 'up' },
  { key: 'contamination', label: 'Pencemaran', unit: '/100', digits: 0, better: 'down' },
];
