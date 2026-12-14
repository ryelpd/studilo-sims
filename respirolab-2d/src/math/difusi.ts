/* ============================================================================
 * Modul 3 — Lab Difusi & Pertukaran Gas: pure model.
 *
 *  • Laju difusi (hukum Fick, dinormalkan Normal = 100 %):
 *        laju ∝ A · ΔP / T,   ΔP = PO₂ alveolus − PO₂ darah vena (40 mmHg)
 *  • Kesetimbangan O₂ sepanjang kapiler paru:
 *        P(f) = P_A − (P_A − P_v) · e^(−k·f),   k = K0 · (A/T)^n / aliran
 *    (f = fraksi panjang kontak yang sudah dilewati sel darah merah).
 *  • PaO₂ = P(1) − selisih pirau fisiologis; SpO₂ dari kurva disosiasi
 *    oksigen-hemoglobin (pendekatan Severinghaus).
 *  • Kandungan O₂ darah  CaO₂ = 1,34 · Hb · SaO₂ + 0,003 · PaO₂  (mL/dL),
 *    O₂ terkirim ke jaringan ∝ aliran · CaO₂ (dinormalkan Normal = 100 %).
 *
 * Simplified for SMP; numbers are illustrative but physiologically ordered.
 * ========================================================================== */

export interface DifusiParams {
  /** luas permukaan alveolus, % dari normal (20 … 100) */
  luas: number;
  /** tebal membran + lapisan cairan, µm (0,5 … 3) */
  tebal: number;
  /** tekanan parsial O₂ di alveolus, mmHg (50 … 100) */
  po2: number;
  /** kadar hemoglobin, g/dL (6 … 16) */
  hb: number;
  /** kecepatan aliran darah, % dari normal (50 … 150) */
  aliran: number;
}

export const NORMAL: DifusiParams = { luas: 100, tebal: 0.5, po2: 100, hb: 14, aliran: 100 };

export const RANGES: Record<keyof DifusiParams, { min: number; max: number; step: number }> = {
  luas: { min: 20, max: 100, step: 1 },
  tebal: { min: 0.5, max: 3, step: 0.1 },
  po2: { min: 50, max: 100, step: 1 },
  hb: { min: 6, max: 16, step: 0.5 },
  aliran: { min: 50, max: 150, step: 5 },
};

/** PO₂ darah vena campuran yang masuk ke kapiler paru (mmHg). */
export const PV_O2 = 40;
/** PCO₂ darah vena / alveolus (mmHg) — hanya untuk label. */
export const PV_CO2 = 46;
export const PA_CO2 = 40;
/** selisih PO₂ ujung kapiler → arteri (pirau fisiologis), mmHg */
const SHUNT = 5;
const K0 = 3.5;
const N_EXP = 1.6;

export type PresetId = 'normal' | 'emfisema' | 'edema' | 'dataran' | 'anemia';

export const PRESETS: Array<{ id: PresetId; label: string; short: string; params: DifusiParams; note: string }> = [
  { id: 'normal', label: 'Normal', short: 'Normal', params: { ...NORMAL }, note: 'Paru-paru sehat, udara segar, darah normal.' },
  {
    id: 'emfisema',
    label: 'Emfisema (luas ↓)',
    short: 'Emfisema',
    params: { ...NORMAL, luas: 30 },
    note: 'Dinding antar-alveolus rusak: kantong melebar tetapi luas permukaan difusi menyusut.',
  },
  {
    id: 'edema',
    label: 'Edema / Pneumonia (tebal ↑)',
    short: 'Edema/Pneumonia',
    params: { ...NORMAL, tebal: 1.8 },
    note: 'Alveolus terisi cairan/nanah sehingga jarak difusi O₂ menjadi jauh lebih tebal.',
  },
  {
    id: 'dataran',
    label: 'Dataran Tinggi (ΔP ↓)',
    short: 'Dataran Tinggi',
    params: { ...NORMAL, po2: 68 },
    note: 'Udara tipis: tekanan parsial O₂ di alveolus rendah, selisih tekanan mengecil.',
  },
  {
    id: 'anemia',
    label: 'Anemia (Hb ↓)',
    short: 'Anemia',
    params: { ...NORMAL, hb: 7 },
    note: 'Hemoglobin sedikit: membran normal, tetapi darah hanya mampu mengangkut sedikit O₂.',
  },
];

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Saturasi Hb (0…1) pada PO₂ tertentu (Severinghaus 1979). */
export function saturation(po2: number): number {
  const p = Math.max(0, po2);
  if (p === 0) return 0;
  return 1 / (23400 / (p * p * p + 150 * p) + 1);
}

export function sanitize(p: DifusiParams): DifusiParams {
  const c = (k: keyof DifusiParams) => clamp(Number.isFinite(p[k]) ? p[k] : NORMAL[k], RANGES[k].min, RANGES[k].max);
  return { luas: c('luas'), tebal: c('tebal'), po2: c('po2'), hb: c('hb'), aliran: c('aliran') };
}

export type SpO2Status = 'normal' | 'waspada' | 'rendah';
export function spo2Status(spo2: number): SpO2Status {
  if (spo2 >= 95) return 'normal';
  if (spo2 >= 90) return 'waspada';
  return 'rendah';
}

export interface DifusiResult {
  params: DifusiParams;
  /** luas relatif terhadap normal (0,2 … 1) */
  aRel: number;
  /** tebal relatif terhadap normal (1 … 6) */
  tRel: number;
  /** selisih tekanan parsial O₂ alveolus − darah vena (mmHg) */
  dP: number;
  dPRel: number;
  /** laju difusi O₂ melintasi membran, % dari normal */
  laju: number;
  /** konstanta kesetimbangan kapiler (tanpa satuan) */
  k: number;
  /** fraksi kesetimbangan yang tercapai di ujung kapiler (0…1) */
  equil: number;
  /** PO₂ ujung kapiler paru dan PO₂ arteri (mmHg) */
  pc: number;
  pao2: number;
  /** saturasi O₂ darah arteri, % */
  spo2: number;
  status: SpO2Status;
  /** kandungan O₂ darah arteri, mL O₂ per dL darah */
  cao2: number;
  /** O₂ yang terkirim ke jaringan, % dari normal */
  delivery: number;
  /** saturasi darah vena yang kembali dari jaringan (0…1) */
  svo2: number;
}

function core(raw: DifusiParams): Omit<DifusiResult, 'delivery' | 'svo2'> {
  const p = sanitize(raw);
  const aRel = p.luas / NORMAL.luas;
  const tRel = p.tebal / NORMAL.tebal;
  const dP = Math.max(0, p.po2 - PV_O2);
  const dPRel = dP / (NORMAL.po2 - PV_O2);
  const laju = (100 * aRel * dPRel) / tRel;
  const flowRel = p.aliran / NORMAL.aliran;
  const k = (K0 * Math.pow(aRel / tRel, N_EXP)) / flowRel;
  const equil = 1 - Math.exp(-k);
  const pc = p.po2 - (p.po2 - PV_O2) * (1 - equil);
  const pao2 = Math.max(PV_O2, pc - SHUNT * (p.po2 / NORMAL.po2));
  const spo2 = 100 * saturation(pao2);
  const cao2 = 1.34 * p.hb * (spo2 / 100) + 0.003 * pao2;
  return { params: p, aRel, tRel, dP, dPRel, laju, k, equil, pc, pao2, spo2, status: spo2Status(spo2), cao2 };
}

const NORMAL_CORE = core(NORMAL);
/** O₂ yang dipakai jaringan saat istirahat ≈ 25 % dari kandungan arteri normal. */
const VO2_PER_FLOW = 0.25 * NORMAL_CORE.cao2;

export function computeDifusi(raw: DifusiParams): DifusiResult {
  const c = core(raw);
  const flowRel = c.params.aliran / NORMAL.aliran;
  const delivery = (100 * flowRel * c.cao2) / NORMAL_CORE.cao2;
  const cv = Math.max(0, c.cao2 - VO2_PER_FLOW / flowRel);
  const svo2 = clamp((cv - 0.003 * PV_O2) / (1.34 * c.params.hb), 0.05, 1);
  return { ...c, delivery, svo2 };
}

/**
 * PO₂ darah di titik f (0…1) sepanjang daerah kontak kapiler paru.
 * f < 0 → belum menyentuh membran (darah vena), f > 1 → sudah lewat.
 */
export function capillaryPO2(r: DifusiResult, f: number): number {
  if (f <= 0) return PV_O2;
  const ff = Math.min(1, f);
  return r.params.po2 - (r.params.po2 - PV_O2) * Math.exp(-r.k * ff);
}

const SAT_V = saturation(PV_O2);
const SAT_N = NORMAL_CORE.spo2 / 100;

/**
 * Tingkat "merah" sel darah untuk gambar (0 = darah vena paru, 1 = darah
 * arteri normal). Dipakai untuk warna sel dan jumlah titik O₂ di Hb.
 */
export function visualOxy(sat: number): number {
  return clamp((sat - SAT_V) / (SAT_N - SAT_V), 0, 1);
}

/** Jumlah molekul O₂ yang ditampilkan menempel pada satu Hb (1…4). */
export function boundDots(vis: number): number {
  return Math.round(1 + 3 * clamp(vis, 0, 1));
}

/** Preset yang cocok persis dengan parameter (atau null). */
export function matchPreset(p: DifusiParams): PresetId | null {
  for (const pr of PRESETS) {
    const q = pr.params;
    if (
      Math.abs(q.luas - p.luas) < 1e-6 &&
      Math.abs(q.tebal - p.tebal) < 1e-6 &&
      Math.abs(q.po2 - p.po2) < 1e-6 &&
      Math.abs(q.hb - p.hb) < 1e-6 &&
      Math.abs(q.aliran - p.aliran) < 1e-6
    )
      return pr.id;
  }
  return null;
}

/** Angka gaya Indonesia (koma desimal). */
export function fmt(v: number, digits = 0): string {
  return v.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Penjelasan singkat "Apa yang terjadi?" (berubah mengikuti slider). */
export function explain(r: DifusiResult): string[] {
  const p = r.params;
  const out: string[] = [];
  const allNormal = matchPreset(p) === 'normal';
  if (allNormal) {
    out.push(
      'Udara di alveolus kaya O₂ (PO₂ ≈ 100 mmHg), sedangkan darah dari arteri pulmonalis miskin O₂ (≈ 40 mmHg). O₂ berdifusi dari konsentrasi tinggi ke rendah, menembus dinding alveolus dan kapiler yang sangat tipis.',
    );
    out.push('O₂ berikatan dengan hemoglobin: Hb + O₂ → HbO₂. CO₂ bergerak berlawanan arah — dari darah ke alveolus — lalu diembuskan.');
    out.push('Di jaringan, HbO₂ melepas O₂ ke sel untuk respirasi seluler (menghasilkan energi); CO₂ sisa metabolisme masuk ke darah dan dibawa kembali ke paru-paru.');
    return out;
  }
  if (p.luas < 85) {
    out.push(
      `Luas permukaan tinggal ${fmt(p.luas)} % dari normal: lebih sedikit dinding alveolus yang bersentuhan dengan kapiler, sehingga lebih sedikit O₂ yang dapat menyeberang tiap detik.`,
    );
  }
  if (p.tebal > 0.7) {
    out.push(
      `Membran menebal menjadi ${fmt(p.tebal, 1)} µm (normal 0,5 µm) karena cairan/lendir. Jarak tempuh O₂ makin jauh sehingga laju difusi turun ≈ ${fmt(r.tRel, 1)} kali lipat.`,
    );
  }
  if (p.po2 < 92) {
    out.push(
      `PO₂ alveolus hanya ${fmt(p.po2)} mmHg (udara pengap/dataran tinggi). Selisih tekanan dengan darah vena tinggal ${fmt(r.dP)} mmHg, sehingga "dorongan" difusi melemah dan darah tidak bisa jenuh penuh.`,
    );
  }
  if (p.hb < 12) {
    out.push(
      `Hb ${fmt(p.hb, 1)} g/dL (anemia): membran dan SpO₂ tetap normal (${fmt(r.spo2, 0)} %), karena Hb yang ada tetap jenuh O₂. Namun jumlah Hb sedikit, sehingga O₂ yang diangkut ke jaringan hanya ≈ ${fmt(r.delivery)} % — tubuh cepat lelah dan pucat.`,
    );
  } else if (p.hb > 15.5) {
    out.push(`Hb ${fmt(p.hb, 1)} g/dL sedikit di atas rata-rata: darah dapat membawa lebih banyak O₂ ke jaringan.`);
  }
  if (p.aliran < 85) {
    out.push(`Aliran darah lambat (${fmt(p.aliran)} %): darah lebih lama di kapiler sehingga sempat jenuh, tetapi O₂ yang dikirim ke jaringan per menit berkurang.`);
  } else if (p.aliran > 115) {
    out.push(`Aliran darah cepat (${fmt(p.aliran)} %): O₂ lebih cepat dikirim ke jaringan, tetapi waktu kontak di kapiler paru makin singkat.`);
  }
  if (out.length === 0) out.push('Perubahannya kecil — pertukaran gas masih hampir sama dengan kondisi normal.');
  if (r.status === 'rendah') out.push(`Akibatnya SpO₂ turun ke ${fmt(r.spo2, 0)} % (rendah, < 90 %): tubuh kekurangan O₂ (hipoksemia) — sesak napas, bibir/ujung jari kebiruan.`);
  else if (r.status === 'waspada') out.push(`Akibatnya SpO₂ ${fmt(r.spo2, 0)} % (waspada, 90–94 %): masih cukup saat istirahat, tetapi mudah sesak saat beraktivitas.`);
  return out;
}
