/* ============================================================================
 * Modul 4 — Transformator & Kasus Nyata (pure, tested).
 *
 *  - transformer(): load-driven model (PRD §3 Modul 4A)
 *      Vs = Vp·Ns/Np,  Is = Vs/R,  Ps = Vs·Is,  Pp = Ps/η,  Ip = Pp/Vp
 *    DC source: the flux is constant (ΔΦ/Δt = 0) → Vs = 0; the primary current
 *    is then limited only by the winding resistance.
 *  - transmission(): P_hilang = I²R with I = P/V (PLN line losses)
 *  - adaptor(), lorentz(), compass(): the Guided Problem Sandbox cases (4B)
 *  - *Steps(): "Diketahui / Ditanyakan / Langkah" cards, recomputed from the
 *    givens. No scoring anywhere.
 * ========================================================================== */

export type Source = 'AC' | 'DC';
export type TrafoType = 'Step-Up' | 'Step-Down' | 'Isolasi 1:1';

export interface TrafoInput {
  Vp: number;
  Np: number;
  Ns: number;
  /** load resistance (Ω) */
  R: number;
  /** efficiency 0..1 */
  eta: number;
  source: Source;
}

export interface TrafoResult {
  Vs: number;
  Is: number;
  Ps: number;
  Pp: number;
  Ip: number;
  /** power turned into heat inside the transformer (Pp − Ps) */
  Ploss: number;
  type: TrafoType;
  /** Ns / Np */
  ratio: number;
}

/** Resistance of the primary winding used for the DC test (Ω per turn). */
export const WIRE_OHM_PER_TURN = 0.02;

export function classify(Np: number, Ns: number): TrafoType {
  if (Ns > Np) return 'Step-Up';
  if (Ns < Np) return 'Step-Down';
  return 'Isolasi 1:1';
}

export function transformer(i: TrafoInput): TrafoResult {
  const Np = Math.max(1, i.Np);
  const Ns = Math.max(1, i.Ns);
  const R = Math.max(1e-6, i.R);
  const eta = Math.min(1, Math.max(0.01, i.eta));
  const type = classify(Np, Ns);
  const ratio = Ns / Np;
  if (i.source === 'DC') {
    const Ip = i.Vp / (WIRE_OHM_PER_TURN * Np);
    return { Vs: 0, Is: 0, Ps: 0, Pp: i.Vp * Ip, Ip, Ploss: i.Vp * Ip, type, ratio };
  }
  const Vs = (i.Vp * Ns) / Np;
  const Is = Vs / R;
  const Ps = Vs * Is;
  const Pp = Ps / eta;
  const Ip = i.Vp > 0 ? Pp / i.Vp : 0;
  return { Vs, Is, Ps, Pp, Ip, Ploss: Pp - Ps, type, ratio };
}

/* ------------------------------------------------------------------------- */
/* Number formatting (Indonesian decimal comma)                               */
/* ------------------------------------------------------------------------- */

/** Significant-figure format with id-ID separators: 0,244 · 48,4 · 1.250. */
export function fmt(v: number, sig = 3): string {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return '0';
  const a = Math.abs(v);
  const digits = a >= 1000 ? 0 : Math.max(0, Math.min(6, sig - 1 - Math.floor(Math.log10(a))));
  return v.toLocaleString('id-ID', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

/** Value with a metric prefix: 48 400 W → "48,4 kW". */
export function fmtUnit(v: number, unit: string, sig = 3): string {
  const a = Math.abs(v);
  const pre: Array<[number, string]> = [
    [1e9, 'G'],
    [1e6, 'M'],
    [1e3, 'k'],
    [1, ''],
    [1e-3, 'm'],
    [1e-6, 'μ'],
  ];
  if (a === 0 || !Number.isFinite(v)) return `${fmt(v, sig)} ${unit}`;
  for (const [f, p] of pre) if (a >= f) return `${fmt(v / f, sig)} ${p}${unit}`;
  return `${fmt(v / 1e-6, sig)} μ${unit}`;
}

/** Compact number for 7-segment LCDs ("220.0", "0.244", "1250"). */
export function lcd(v: number, width = 5): string {
  if (!Number.isFinite(v)) return '----';
  const a = Math.abs(v);
  if (a >= 10 ** width) return (v / 1000).toFixed(0) + 'k';
  const intDigits = a < 1 ? 1 : Math.floor(Math.log10(a)) + 1;
  const dec = Math.max(0, Math.min(3, width - 1 - intDigits));
  return v.toFixed(dec);
}

/* ------------------------------------------------------------------------- */
/* 4B — case maths                                                            */
/* ------------------------------------------------------------------------- */

export interface TransmissionInput {
  /** power sent from the plant (W) */
  P: number;
  /** transmission voltage (V) */
  V: number;
  /** total line resistance (Ω) */
  R: number;
  /** generator voltage (V) */
  Vgen: number;
  /** household voltage after the step-down (V) */
  Vhome?: number;
}

export interface TransmissionResult {
  I: number;
  Ploss: number;
  /** 0..1 (capped at 1 — the simple model breaks when the loss exceeds P) */
  lossFrac: number;
  Pdelivered: number;
  /** step-up turns ratio Ns/Np = V/Vgen */
  stepUp: number;
  /** step-down turns ratio Np/Ns = V/Vhome */
  stepDown: number;
}

export function transmission(t: TransmissionInput): TransmissionResult {
  const I = t.P / Math.max(1e-9, t.V);
  const Ploss = I * I * t.R;
  const lossFrac = Math.min(1, Ploss / Math.max(1e-9, t.P));
  return { I, Ploss, lossFrac, Pdelivered: Math.max(0, t.P - Ploss), stepUp: t.V / t.Vgen, stepDown: t.V / (t.Vhome ?? 220) };
}

/** Standard PLN voltages (kV): distribusi 20 kV, SUTT 70/150 kV, SUTET 275/500 kV. */
export const PLN_KV = [20, 70, 150, 275, 500] as const;

export interface AdaptorInput {
  Vp: number;
  Vs: number;
  Np: number;
  /** output current (A) */
  Is: number;
  /** 0..1 */
  eta: number;
}

export function adaptor(a: AdaptorInput) {
  const Ns = (a.Np * a.Vs) / a.Vp;
  const Ps = a.Vs * a.Is;
  const Pp = Ps / a.eta;
  const Ip = Pp / a.Vp;
  return { Ns, Ps, Pp, Ip };
}

export type LorentzVar = 'F' | 'B' | 'I' | 'L';
export interface LorentzInput {
  B: number;
  I: number;
  L: number;
  F: number;
}

/** Solve F = B·I·L for the asked variable; the other three are givens. */
export function lorentz(v: LorentzInput, ask: LorentzVar): LorentzInput {
  const o = { ...v };
  if (ask === 'F') o.F = v.B * v.I * v.L;
  if (ask === 'B') o.B = v.F / (v.I * v.L);
  if (ask === 'I') o.I = v.F / (v.B * v.L);
  if (ask === 'L') o.L = v.F / (v.B * v.I);
  return o;
}

export interface CompassInput {
  /** azimuth read on the compass, degrees clockwise from magnetic north */
  bearingMag: number;
  /** declination, degrees (+ = east: magnetic north lies east of true north) */
  decl: number;
  /** inclination, degrees (+ = north end dips down; negative in Indonesia south of the magnetic equator) */
  incl: number;
  /** total field strength (μT) */
  B: number;
}

export const wrap360 = (a: number) => ((a % 360) + 360) % 360;

export function compass(c: CompassInput) {
  const rad = (c.incl * Math.PI) / 180;
  return {
    bearingTrue: wrap360(c.bearingMag + c.decl),
    Bh: c.B * Math.cos(rad),
    Bv: c.B * Math.sin(rad),
  };
}

/* ------------------------------------------------------------------------- */
/* Step-by-step reveal cards                                                  */
/* ------------------------------------------------------------------------- */

export interface Given {
  sym: string;
  label: string;
  value: string;
}
export interface Step {
  title: string;
  /** formula line, e.g. "I = P / V" */
  formula: string;
  /** substituted line, e.g. "I = 1 000 000 / 20 000" */
  work: string;
  /** result line, e.g. "I = 50 A" */
  result: string;
  note?: string;
}
export interface Solution {
  given: Given[];
  asked: string;
  steps: Step[];
  answer: string;
}

const n = (v: number, sig = 4) => fmt(v, sig);

export type TransmisiAsk = 'I' | 'Ploss' | 'persen' | 'rasio';
export const TRANSMISI_ASK: Array<{ id: TransmisiAsk; label: string }> = [
  { id: 'I', label: 'Arus di kabel (I)' },
  { id: 'Ploss', label: 'Daya hilang (P hilang)' },
  { id: 'persen', label: 'Persentase daya hilang' },
  { id: 'rasio', label: 'Rasio lilitan trafo step-up' },
];

export function transmisiSteps(t: TransmissionInput, ask: TransmisiAsk): Solution {
  const r = transmission(t);
  const given: Given[] = [
    { sym: 'P', label: 'Daya yang dikirim', value: fmtUnit(t.P, 'W') },
    { sym: 'V', label: 'Tegangan transmisi', value: fmtUnit(t.V, 'V') },
    { sym: 'R', label: 'Hambatan total kabel', value: `${n(t.R)} Ω` },
    { sym: 'V gen', label: 'Tegangan generator', value: fmtUnit(t.Vgen, 'V') },
  ];
  const sI: Step = { title: 'Hitung arus di kabel transmisi', formula: 'I = P / V', work: `I = ${n(t.P)} / ${n(t.V)}`, result: `I = ${n(r.I)} A` };
  const sP: Step = {
    title: 'Hitung daya yang hilang menjadi panas di kabel',
    formula: 'P hilang = I² · R',
    work: `P hilang = (${n(r.I)})² · ${n(t.R)}`,
    result: `P hilang = ${fmtUnit(r.Ploss, 'W', 4)}`,
    note: r.Ploss >= t.P ? 'Rugi daya melebihi daya kirim: pada tegangan ini hampir seluruh daya habis menjadi panas, jadi tegangan harus dinaikkan.' : undefined,
  };
  const sPct: Step = {
    title: 'Bandingkan dengan daya yang dikirim',
    formula: '% hilang = (P hilang / P) × 100%',
    work: `% hilang = (${n(r.Ploss)} / ${n(t.P)}) × 100%`,
    result: `% hilang = ${n(r.lossFrac * 100, 3)}%`,
    note: `Daya yang sampai ke gardu ≈ ${fmtUnit(r.Pdelivered, 'W')}. Jika V dinaikkan k kali, I turun k kali dan P hilang turun k² kali.`,
  };
  const sR: Step = {
    title: 'Rasio lilitan trafo step-up',
    formula: 'Ns / Np = Vs / Vp',
    work: `Ns / Np = ${n(t.V)} / ${n(t.Vgen)}`,
    result: `Ns : Np = ${n(r.stepUp, 3)} : 1`,
    note: r.stepUp > 1 ? 'Ns > Np, jadi trafo ini menaikkan tegangan (step-up).' : 'Ns ≤ Np: tegangan tidak dinaikkan.',
  };
  const map: Record<TransmisiAsk, { steps: Step[]; answer: string; asked: string }> = {
    I: { steps: [sI], answer: sI.result, asked: 'Arus listrik di kabel transmisi (I)' },
    Ploss: { steps: [sI, sP], answer: sP.result, asked: 'Daya yang hilang di kabel (P hilang)' },
    persen: { steps: [sI, sP, sPct], answer: sPct.result, asked: 'Persentase daya yang hilang' },
    rasio: { steps: [sR], answer: sR.result, asked: 'Perbandingan lilitan trafo step-up (Ns : Np)' },
  };
  return { given, ...map[ask] };
}

export type AdaptorAsk = 'Ns' | 'Ps' | 'Pp' | 'Ip';
export const ADAPTOR_ASK: Array<{ id: AdaptorAsk; label: string }> = [
  { id: 'Ns', label: 'Lilitan sekunder (Ns)' },
  { id: 'Ps', label: 'Daya keluaran (Ps)' },
  { id: 'Pp', label: 'Daya masukan (Pp)' },
  { id: 'Ip', label: 'Arus primer (Ip)' },
];

export function adaptorSteps(a: AdaptorInput, ask: AdaptorAsk): Solution {
  const r = adaptor(a);
  const given: Given[] = [
    { sym: 'Vp', label: 'Tegangan PLN (primer)', value: `${n(a.Vp)} V` },
    { sym: 'Vs', label: 'Tegangan keluaran (sekunder)', value: `${n(a.Vs)} V` },
    { sym: 'Np', label: 'Lilitan primer', value: `${n(a.Np)} lilitan` },
    { sym: 'Is', label: 'Arus keluaran ke perangkat', value: `${n(a.Is)} A` },
    { sym: 'η', label: 'Efisiensi adaptor', value: `${n(a.eta * 100)}%` },
  ];
  const sNs: Step = {
    title: 'Gunakan perbandingan tegangan dan lilitan',
    formula: 'Vp / Vs = Np / Ns  →  Ns = Np · Vs / Vp',
    work: `Ns = ${n(a.Np)} · ${n(a.Vs)} / ${n(a.Vp)}`,
    result: `Ns = ${n(r.Ns)} lilitan`,
    note: Math.abs(r.Ns - Math.round(r.Ns)) > 0.05 ? `Dalam praktik dibulatkan menjadi ${Math.round(r.Ns)} lilitan.` : 'Ns < Np, jadi adaptor memakai trafo step-down.',
  };
  const sPs: Step = { title: 'Hitung daya keluaran (sekunder)', formula: 'Ps = Vs · Is', work: `Ps = ${n(a.Vs)} · ${n(a.Is)}`, result: `Ps = ${n(r.Ps)} W` };
  const sPp: Step = {
    title: 'Hitung daya masukan dari efisiensi',
    formula: 'η = Ps / Pp  →  Pp = Ps / η',
    work: `Pp = ${n(r.Ps)} / ${n(a.eta, 3)}`,
    result: `Pp = ${n(r.Pp)} W`,
    note: `Sebanyak ${n(r.Pp - r.Ps)} W berubah menjadi panas di dalam adaptor.`,
  };
  const sIp: Step = { title: 'Hitung arus yang ditarik dari stopkontak', formula: 'Ip = Pp / Vp', work: `Ip = ${n(r.Pp)} / ${n(a.Vp)}`, result: `Ip = ${n(r.Ip)} A` };
  const map: Record<AdaptorAsk, { steps: Step[]; answer: string; asked: string }> = {
    Ns: { steps: [sNs], answer: sNs.result, asked: 'Jumlah lilitan sekunder (Ns)' },
    Ps: { steps: [sPs], answer: sPs.result, asked: 'Daya keluaran adaptor (Ps)' },
    Pp: { steps: [sPs, sPp], answer: sPp.result, asked: 'Daya masukan adaptor (Pp)' },
    Ip: { steps: [sPs, sPp, sIp], answer: sIp.result, asked: 'Kuat arus primer (Ip)' },
  };
  return { given, ...map[ask] };
}

export const LORENTZ_ASK: Array<{ id: LorentzVar; label: string }> = [
  { id: 'F', label: 'Gaya Lorentz (F)' },
  { id: 'B', label: 'Kuat medan magnet (B)' },
  { id: 'I', label: 'Kuat arus (I)' },
  { id: 'L', label: 'Panjang kawat (L)' },
];
const L_INFO: Record<LorentzVar, { label: string; unit: string }> = {
  F: { label: 'Gaya Lorentz', unit: 'N' },
  B: { label: 'Kuat medan magnet', unit: 'T' },
  I: { label: 'Kuat arus listrik', unit: 'A' },
  L: { label: 'Panjang kawat dalam medan', unit: 'm' },
};

/** flipI: current toward −X ("ke kiri"); flipB: north pole on top (B downward). */
export function lorentzSteps(v: LorentzInput, ask: LorentzVar, dirs: { flipI?: boolean; flipB?: boolean } = {}): Solution {
  const r = lorentz(v, ask);
  const given: Given[] = (['B', 'I', 'L', 'F'] as LorentzVar[]).filter((k) => k !== ask).map((k) => ({ sym: k, label: L_INFO[k].label, value: `${n(v[k])} ${L_INFO[k].unit}` }));
  const formula: Record<LorentzVar, [string, string]> = {
    F: ['F = B · I · L', `F = ${n(v.B)} · ${n(v.I)} · ${n(v.L)}`],
    B: ['B = F / (I · L)', `B = ${n(v.F)} / (${n(v.I)} · ${n(v.L)})`],
    I: ['I = F / (B · L)', `I = ${n(v.F)} / (${n(v.B)} · ${n(v.L)})`],
    L: ['L = F / (B · I)', `L = ${n(v.F)} / (${n(v.B)} · ${n(v.I)})`],
  };
  const steps: Step[] = [
    { title: 'Tulis rumus gaya Lorentz', formula: 'F = B · I · L', work: ask === 'F' ? 'Kawat tegak lurus medan magnet, jadi rumus dipakai langsung.' : `Ubah rumus untuk mencari ${ask}.`, result: formula[ask][0] },
    { title: 'Masukkan nilai yang diketahui', formula: formula[ask][0], work: formula[ask][1], result: `${ask} = ${n(r[ask])} ${L_INFO[ask].unit}` },
    {
      title: 'Tentukan arah gaya (kaidah tangan kanan)',
      formula: 'ibu jari = I, empat jari = B, telapak = F',
      work: `Arus ${dirs.flipI ? 'ke kiri' : 'ke kanan'}, medan magnet ${dirs.flipB ? 'ke bawah' : 'ke atas'} (dari kutub U ke kutub S).`,
      result: !dirs.flipI === !dirs.flipB ? 'F mendorong kawat keluar dari celah magnet (ke arah pengamat).' : 'F menarik kawat masuk ke celah magnet (menjauhi pengamat).',
    },
  ];
  return { given, asked: `${L_INFO[ask].label} (${ask})`, steps, answer: steps[1].result };
}

export type KompasAsk = 'azimut' | 'utara' | 'Bh' | 'Bv';
export const KOMPAS_ASK: Array<{ id: KompasAsk; label: string }> = [
  { id: 'azimut', label: 'Azimut sebenarnya ke tujuan' },
  { id: 'utara', label: 'Arah utara sebenarnya' },
  { id: 'Bh', label: 'Komponen mendatar medan (Bh)' },
  { id: 'Bv', label: 'Komponen tegak medan (Bv)' },
];

export const dirName = (d: number) => (d >= 0 ? 'timur' : 'barat');

export function kompasSteps(c: CompassInput, ask: KompasAsk): Solution {
  const r = compass(c);
  const given: Given[] = [
    { sym: 'θm', label: 'Azimut terbaca di kompas', value: `${n(c.bearingMag)}°` },
    { sym: 'D', label: 'Sudut deklinasi setempat', value: `${n(Math.abs(c.decl))}° ${dirName(c.decl)}` },
    { sym: 'I', label: 'Sudut inklinasi setempat', value: `${n(c.incl)}°` },
    { sym: 'B', label: 'Kuat medan magnet Bumi', value: `${n(c.B)} μT` },
  ];
  const sNorth: Step = {
    title: 'Cari utara sebenarnya dari jarum kompas',
    formula: 'Jarum menunjuk utara magnet, bergeser D dari utara geografis',
    work: `D = ${n(Math.abs(c.decl))}° ${dirName(c.decl)}: jarum condong ${n(Math.abs(c.decl))}° ke ${dirName(c.decl)}.`,
    result: c.decl === 0 ? 'Utara sebenarnya tepat searah jarum kompas.' : `Utara sebenarnya = ${n(Math.abs(c.decl))}° ke ${dirName(-c.decl)} dari arah jarum.`,
  };
  const sAz: Step = {
    title: 'Koreksi azimut dengan deklinasi',
    formula: 'θ sebenarnya = θm + D   (D timur bernilai +, barat bernilai −)',
    work: `θ = ${n(c.bearingMag)}° + (${n(c.decl)}°)`,
    result: `θ sebenarnya = ${n(r.bearingTrue)}°`,
  };
  const sBh: Step = {
    title: 'Uraikan medan Bumi dengan sudut inklinasi',
    formula: 'Bh = B · cos I',
    work: `Bh = ${n(c.B)} · cos(${n(c.incl)}°) = ${n(c.B)} · ${n(Math.cos((c.incl * Math.PI) / 180), 3)}`,
    result: `Bh = ${n(r.Bh)} μT`,
    note: 'Komponen mendatar inilah yang memutar jarum kompas biasa.',
  };
  const sBv: Step = {
    title: 'Hitung komponen tegak',
    formula: 'Bv = B · sin I',
    work: `Bv = ${n(c.B)} · sin(${n(c.incl)}°) = ${n(c.B)} · ${n(Math.sin((c.incl * Math.PI) / 180), 3)}`,
    result: `Bv = ${n(r.Bv)} μT`,
    note: c.incl < 0 ? 'Tanda negatif: medan mengarah ke atas, jadi ujung utara jarum inklinasi terangkat (khas belahan Bumi selatan seperti sebagian besar Indonesia).' : 'Tanda positif: medan mengarah ke bawah, ujung utara jarum inklinasi menunduk.',
  };
  const map: Record<KompasAsk, { steps: Step[]; answer: string; asked: string }> = {
    utara: { steps: [sNorth], answer: sNorth.result, asked: 'Arah utara geografis (sebenarnya)' },
    azimut: { steps: [sNorth, sAz], answer: sAz.result, asked: 'Azimut sebenarnya menuju tujuan' },
    Bh: { steps: [sBh], answer: sBh.result, asked: 'Komponen mendatar medan magnet Bumi (Bh)' },
    Bv: { steps: [sBv], answer: sBv.result, asked: 'Komponen tegak medan magnet Bumi (Bv)' },
  };
  return { given, ...map[ask] };
}

/* ------------------------------------------------------------------------- */
/* PRD §5 JSON schema snapshot                                                */
/* ------------------------------------------------------------------------- */

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** The `m4_transformer_experiment` block of the PRD data schema. */
export function m4Snapshot(i: TrafoInput) {
  const r = transformer(i);
  return {
    source_type: i.source,
    primary: { turns_Np: i.Np, voltage_Vp: i.Vp, current_Ip: r3(r.Ip), power_Pp: r2(r.Pp) },
    secondary: { turns_Ns: i.Ns, load_ohm: i.R, voltage_Vs: r2(r.Vs), current_Is: r3(r.Is), power_Ps: r2(r.Ps) },
    transformer_type: r.type,
    efficiency_pct: r2(i.eta * 100),
  };
}
