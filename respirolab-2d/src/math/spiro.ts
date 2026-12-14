import type { Activity, AgeGroup, Posture, Sex } from '../store/recordsStore';

/* ============================================================================
 * Modul 2 — pure models.
 *  2A: breathing rate (napas/menit) from age, activity, fever, sex, posture.
 *  2B: lung volumes (VT, VCI, VCE, VR), capacities (KV, KTP), the spirogram
 *      test scripts (lung volume vs time) and the interpretation.
 * ========================================================================== */

/* ---------------------------------------------------------------- format -- */

/** id-ID number format without relying on ICU: 1500 → "1.500", 36.5 → "36,5". */
export function fmtId(n: number, decimals = 0): string {
  const neg = n < 0;
  const fixed = Math.abs(n).toFixed(decimals);
  const [int, frac] = fixed.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${neg ? '−' : ''}${grouped}${frac ? `,${frac}` : ''}`;
}
export const fmtMl = (n: number) => `${fmtId(Math.round(n))} mL`;

/* ------------------------------------------------------- 2A: breath rate -- */

export interface FreqInput {
  activity: Activity;
  age: AgeGroup;
  sex: Sex;
  tempC: number;
  posture: Posture;
}

export const AGE_BASE: Record<AgeGroup, number> = { anak: 24, remaja: 18, dewasa: 15 };
export const AGE_LABEL: Record<AgeGroup, string> = { anak: 'Anak (8–10 th)', remaja: 'Remaja (13–15 th)', dewasa: 'Dewasa (25–40 th)' };
export const ACTIVITY_MULT: Record<Activity, number> = { istirahat: 1, bergerak: 1.45, olahraga: 2.1 };
export const POSTURE_DELTA: Record<Posture, number> = { berbaring: -2, duduk: 0, berdiri: 1 };
export const SEX_DELTA: Record<Sex, number> = { 'laki-laki': 0, perempuan: 1 };
/** extra breaths/min per °C above 37 °C */
export const FEVER_PER_C = 3.5;
export const FEVER_FROM_C = 37;

export interface FactorEffect {
  key: 'usia' | 'aktivitas' | 'suhu' | 'kelamin' | 'posisi' | 'variasi';
  label: string;
  /** breaths/min added by this factor */
  delta: number;
  text: string;
}

export interface FreqResult {
  /** rounded breaths per minute (what the stopwatch should find) */
  bpm: number;
  raw: number;
  factors: FactorEffect[];
}

/** Deterministic pseudo-random in [-1, 1] from an integer seed. */
export function naturalVariation(seed: number): number {
  let x = (Math.imul(seed | 0, 2654435761) ^ 0x5bd1e995) >>> 0;
  x = (x ^ (x >>> 15)) >>> 0;
  x = Math.imul(x, 0x2c1b3c6d) >>> 0;
  x = (x ^ (x >>> 12)) >>> 0;
  return ((x % 2001) / 1000) - 1;
}

/**
 * Breaths per minute. Without a seed there is no natural variation (pure
 * model); with a seed a small ±1 breath/min deterministic wobble is added.
 */
export function breathRate(inp: FreqInput, seed?: number): FreqResult {
  const base = AGE_BASE[inp.age];
  const sex = SEX_DELTA[inp.sex];
  const posture = POSTURE_DELTA[inp.posture];
  const rest = base + sex + posture;
  const activity = rest * (ACTIVITY_MULT[inp.activity] - 1);
  const fever = Math.max(0, inp.tempC - FEVER_FROM_C) * FEVER_PER_C;
  const vary = seed === undefined ? 0 : naturalVariation(seed);
  const raw = Math.max(6, rest + activity + fever + vary);

  const factors: FactorEffect[] = [
    {
      key: 'usia',
      label: 'Usia',
      delta: base,
      text:
        inp.age === 'anak'
          ? 'Anak-anak bernapas lebih cepat: paru-parunya kecil dan metabolismenya tinggi.'
          : inp.age === 'remaja'
            ? 'Remaja: laju dasar sedang, paru-paru hampir sebesar paru orang dewasa.'
            : 'Dewasa: paru-paru besar sehingga cukup bernapas lebih lambat.',
    },
    {
      key: 'aktivitas',
      label: 'Aktivitas',
      delta: activity,
      text:
        inp.activity === 'istirahat'
          ? 'Saat istirahat otot hanya butuh sedikit O₂.'
          : inp.activity === 'bergerak'
            ? 'Berjalan membuat otot memakai lebih banyak O₂ dan menghasilkan lebih banyak CO₂.'
            : 'Setelah berlari otot butuh banyak O₂ dan kadar CO₂ darah naik, sehingga napas jauh lebih cepat.',
    },
    {
      key: 'suhu',
      label: 'Suhu tubuh',
      delta: fever,
      text: fever > 0 ? 'Demam mempercepat metabolisme tubuh, sehingga kebutuhan O₂ dan frekuensi napas naik.' : 'Suhu tubuh normal, tidak menambah frekuensi napas.',
    },
    {
      key: 'kelamin',
      label: 'Jenis kelamin',
      delta: sex,
      text: sex > 0 ? 'Perempuan rata-rata bernapas sedikit lebih cepat karena volume parunya sedikit lebih kecil.' : 'Laki-laki rata-rata memiliki volume paru sedikit lebih besar.',
    },
    {
      key: 'posisi',
      label: 'Posisi tubuh',
      delta: posture,
      text:
        inp.posture === 'berbaring'
          ? 'Berbaring: tubuh paling santai, otot butuh energi paling sedikit.'
          : inp.posture === 'duduk'
            ? 'Duduk: posisi acuan.'
            : 'Berdiri: otot kaki dan punggung bekerja menahan tubuh, perlu sedikit lebih banyak O₂.',
    },
  ];
  if (seed !== undefined) {
    factors.push({ key: 'variasi', label: 'Variasi alami', delta: vary, text: 'Setiap orang dan setiap pengukuran sedikit berbeda.' });
  }
  return { bpm: Math.round(raw), raw, factors };
}

/** Fraction of a breath cycle spent inhaling. */
export const INHALE_FRAC = 0.4;

/** Lung fill 0..1 for a breath phase 0..1 (smooth inhale then slower exhale). */
export function breathFill(phase: number): number {
  const p = phase - Math.floor(phase);
  if (p < INHALE_FRAC) return 0.5 - 0.5 * Math.cos((Math.PI * p) / INHALE_FRAC);
  return 0.5 + 0.5 * Math.cos((Math.PI * (p - INHALE_FRAC)) / (1 - INHALE_FRAC));
}

/**
 * Number of inhalation peaks (chest fully risen) between phase0 and phase1
 * (phase counted in cycles, may exceed 1).
 */
export function peaksBetween(phase0: number, phase1: number): number {
  return Math.max(0, Math.floor(phase1 - INHALE_FRAC) - Math.floor(phase0 - INHALE_FRAC));
}

/** Breaths/min from a count over `seconds` of measurement. */
export function perMinute(count: number, seconds: number): number {
  if (seconds <= 0) return 0;
  return Math.round((count * 60) / seconds);
}

/* --------------------------------------------------------- 2B: volumes -- */

export type ProfileId = 'remaja' | 'anak' | 'dewasa' | 'atlet' | 'pasif' | 'obstruktif';

export interface Volumes {
  vt: number;
  vci: number;
  vce: number;
  vr: number;
}

export interface SpiroProfile {
  id: ProfileId;
  label: string;
  short: string;
  desc: string;
  ageYears: number;
  activity: Activity;
  bpm: number;
  vol: Volumes;
  /** normal KV range of the reference group (mL) */
  kvRange: [number, number];
  refGroup: string;
}

export const PROFILES: SpiroProfile[] = [
  {
    id: 'remaja',
    label: 'Remaja 14 tahun',
    short: 'Remaja 14 th',
    desc: 'Siswa SMP sehat, aktif sewajarnya.',
    ageYears: 14,
    activity: 'istirahat',
    bpm: 16,
    vol: { vt: 500, vci: 1500, vce: 1500, vr: 1000 },
    kvRange: [3000, 4200],
    refGroup: 'remaja usia 14 tahun',
  },
  {
    id: 'atlet',
    label: 'Atlet remaja (renang)',
    short: 'Atlet',
    desc: 'Remaja 15 tahun yang rutin berlatih renang.',
    ageYears: 15,
    activity: 'istirahat',
    bpm: 12,
    vol: { vt: 600, vci: 2200, vce: 1800, vr: 1100 },
    kvRange: [3000, 4200],
    refGroup: 'remaja usia 15 tahun',
  },
  {
    id: 'pasif',
    label: 'Remaja jarang berolahraga',
    short: 'Jarang Olahraga',
    desc: 'Remaja 14 tahun yang jarang bergerak dan banyak duduk.',
    ageYears: 14,
    activity: 'istirahat',
    bpm: 18,
    vol: { vt: 450, vci: 1200, vce: 1100, vr: 1000 },
    kvRange: [3000, 4200],
    refGroup: 'remaja usia 14 tahun',
  },
  {
    id: 'obstruktif',
    label: 'Gangguan obstruktif (asma)',
    short: 'Obstruktif',
    desc: 'Remaja 14 tahun dengan saluran napas menyempit; udara sulit dikeluarkan.',
    ageYears: 14,
    activity: 'istirahat',
    bpm: 22,
    vol: { vt: 450, vci: 1300, vce: 600, vr: 1600 },
    kvRange: [3000, 4200],
    refGroup: 'remaja usia 14 tahun',
  },
  {
    id: 'anak',
    label: 'Anak 10 tahun',
    short: 'Anak 10 th',
    desc: 'Anak sekolah dasar yang sehat.',
    ageYears: 10,
    activity: 'istirahat',
    bpm: 22,
    vol: { vt: 300, vci: 900, vce: 700, vr: 700 },
    kvRange: [1600, 2400],
    refGroup: 'anak usia 10 tahun',
  },
  {
    id: 'dewasa',
    label: 'Dewasa 25 tahun',
    short: 'Dewasa 25 th',
    desc: 'Orang dewasa muda yang sehat.',
    ageYears: 25,
    activity: 'istirahat',
    bpm: 14,
    vol: { vt: 500, vci: 2000, vce: 1500, vr: 1200 },
    kvRange: [3500, 4800],
    refGroup: 'orang dewasa usia 25 tahun',
  },
];

export const profileById = (id: ProfileId): SpiroProfile => PROFILES.find((p) => p.id === id) ?? PROFILES[0];

/** Kapasitas vital KV = VT + VCI + VCE. */
export const vitalCapacity = (v: Pick<Volumes, 'vt' | 'vci' | 'vce'>) => v.vt + v.vci + v.vce;
/** Kapasitas total paru KTP = KV + VR. */
export const totalCapacity = (v: Volumes) => vitalCapacity(v) + v.vr;
/** Kapasitas residu fungsional (level at the end of a normal exhale). */
export const frc = (v: Volumes) => v.vr + v.vce;

export type Tone = 'good' | 'warn' | 'bad';

export interface Interpretation {
  tone: Tone;
  badge: string;
  /** one sentence, stored with the trial */
  summary: string;
  /** longer paragraph for the inspector */
  detail: string;
  /** KV as a percentage of the lower bound of the normal range */
  pctOfMin: number;
}

export function interpretSpiro(profile: SpiroProfile, v: Volumes): Interpretation {
  const kv = vitalCapacity(v);
  const [lo, hi] = profile.kvRange;
  const pctOfMin = Math.round((kv / lo) * 100);
  const range = `${fmtId(lo)}–${fmtId(hi)} mL`;
  const lowVce = v.vce < 0.6 * v.vci && v.vr > 1.3 * Math.min(v.vce, 1000);

  if (kv >= lo && kv <= hi) {
    return {
      tone: 'good',
      badge: 'Normal',
      pctOfMin,
      summary: `Kapasitas vital berada dalam rentang normal untuk ${profile.refGroup}.`,
      detail: `KV ${fmtMl(kv)} masuk rentang normal ${range}. Otot antartulang rusuk dan diafragma bekerja baik sehingga paru-paru dapat mengembang dan mengempis penuh.`,
    };
  }
  if (kv > hi) {
    return {
      tone: 'good',
      badge: 'Di atas rata-rata',
      pctOfMin,
      summary: `Kapasitas vital di atas rentang normal untuk ${profile.refGroup}, ciri paru-paru yang terlatih.`,
      detail: `KV ${fmtMl(kv)} melebihi rentang normal ${range}. Latihan rutin (misalnya renang) melatih otot pernapasan sehingga lebih banyak udara dapat dihirup dan diembuskan.`,
    };
  }
  if (lowVce) {
    return {
      tone: 'bad',
      badge: 'Di bawah normal',
      pctOfMin,
      summary: `Kapasitas vital di bawah rentang normal untuk ${profile.refGroup}; udara sulit diembuskan (pola obstruktif).`,
      detail: `KV ${fmtMl(kv)} hanya ${pctOfMin}% dari batas bawah normal (${range}). VCE sangat kecil dan VR membesar: saluran napas menyempit sehingga udara terperangkap di paru-paru. Perlu pemeriksaan dokter.`,
    };
  }
  if (kv >= 0.8 * lo) {
    return {
      tone: 'warn',
      badge: 'Sedikit di bawah normal',
      pctOfMin,
      summary: `Kapasitas vital sedikit di bawah rentang normal untuk ${profile.refGroup}.`,
      detail: `KV ${fmtMl(kv)} sedikit di bawah rentang normal ${range}. Otot pernapasan kurang terlatih; olahraga teratur seperti lari, renang, atau bersepeda dapat meningkatkannya.`,
    };
  }
  return {
    tone: 'bad',
    badge: 'Di bawah normal',
    pctOfMin,
    summary: `Kapasitas vital jauh di bawah rentang normal untuk ${profile.refGroup}.`,
    detail: `KV ${fmtMl(kv)} hanya ${pctOfMin}% dari batas bawah normal (${range}). Fungsi paru-paru perlu diperiksa lebih lanjut.`,
  };
}

/** Same shape as the PRD JSON `spirometry_trial`. */
export function spirometryTrial(profile: SpiroProfile, v: Volumes = profile.vol) {
  return {
    subject_profile: { age_years: profile.ageYears, activity_state: profile.activity, respiratory_rate_bpm: profile.bpm },
    volumes_ml: {
      tidal_volume: v.vt,
      inspiratory_reserve: v.vci,
      expiratory_reserve: v.vce,
      residual_volume: v.vr,
      vital_capacity: vitalCapacity(v),
      total_lung_capacity: totalCapacity(v),
    },
    interpretation: interpretSpiro(profile, v).summary,
  };
}

/* ------------------------------------------------- 2B: spirogram tests -- */

export type TestId = 'vt' | 'vci' | 'vce' | 'vr';

export const TESTS: Array<{ id: TestId; label: string; measures: string; hint: string }> = [
  { id: 'vt', label: 'Napas Biasa', measures: 'Volume Tidal (VT)', hint: 'Tarik napas biasa, lalu tiup biasa ke selang.' },
  { id: 'vci', label: 'Tarik Napas Maksimal', measures: 'Volume Cadangan Inspirasi (VCI)', hint: 'Setelah tarik napas biasa, hirup lagi sekuat-kuatnya, lalu tiup udara tambahan itu.' },
  { id: 'vce', label: 'Embus Napas Maksimal', measures: 'Volume Cadangan Ekspirasi (VCE)', hint: 'Setelah embus napas biasa, tiup lagi sekuat-kuatnya sampai habis.' },
  { id: 'vr', label: 'Sisa Udara', measures: 'Volume Residu (VR)', hint: 'Setelah embus maksimal, coba tiup lagi: tidak ada udara yang keluar.' },
];

type Level = 'F' | 'T' | 'M' | 'R';
interface Key {
  t: number;
  v: Level;
  /** the segment ending at this key is blown into the bottle */
  blow?: boolean;
  /** a blow attempt with no air (VR test) */
  attempt?: boolean;
}

/** Keyframes of lung volume for each test (F = akhir ekspirasi biasa, T = akhir inspirasi biasa, M = maksimal, R = residu). */
const SCRIPTS: Record<TestId, Key[]> = {
  vt: [
    { t: 0, v: 'F' },
    { t: 1.6, v: 'T' },
    { t: 4, v: 'F' },
    { t: 5.6, v: 'T' },
    { t: 8, v: 'F' },
    { t: 9.6, v: 'T' },
    { t: 12.4, v: 'F', blow: true },
    { t: 13.2, v: 'F' },
  ],
  vci: [
    { t: 0, v: 'F' },
    { t: 1.6, v: 'T' },
    { t: 4.6, v: 'M' },
    { t: 5.3, v: 'M' },
    { t: 8.5, v: 'T', blow: true },
    { t: 10.5, v: 'F' },
    { t: 11.2, v: 'F' },
  ],
  vce: [
    { t: 0, v: 'F' },
    { t: 1.6, v: 'T' },
    { t: 4, v: 'F' },
    { t: 4.5, v: 'F' },
    { t: 8.7, v: 'R', blow: true },
    { t: 9.3, v: 'R' },
    { t: 11.8, v: 'F' },
    { t: 12.4, v: 'F' },
  ],
  vr: [
    { t: 0, v: 'F' },
    { t: 3.6, v: 'R' },
    { t: 4.2, v: 'R' },
    { t: 7.4, v: 'R', attempt: true },
    { t: 10, v: 'F' },
    { t: 10.6, v: 'F' },
  ],
};

export const testDuration = (id: TestId) => SCRIPTS[id][SCRIPTS[id].length - 1].t;

const levelMl = (lv: Level, v: Volumes) => {
  const f = frc(v);
  return lv === 'F' ? f : lv === 'T' ? f + v.vt : lv === 'M' ? f + v.vt + v.vci : v.vr;
};

const ease = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));

export interface TestSample {
  /** lung volume (mL) */
  lung: number;
  /** air collected in the bottle so far in this test (mL) */
  bottle: number;
  /** air flow into the bottle (mL/s, ≥ 0) */
  flow: number;
  /** blowing phase (with or without air) */
  blowing: boolean;
  attempt: boolean;
  inhaling: boolean;
}

/** Lung volume, bottle reading and flow at time t of a test. */
export function sampleTest(id: TestId, v: Volumes, t: number): TestSample {
  const keys = SCRIPTS[id];
  let bottle = 0;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    const va = levelMl(a.v, v);
    const vb = levelMl(b.v, v);
    if (t < b.t || i === keys.length - 1) {
      const span = b.t - a.t;
      const u = span > 0 ? (Math.min(t, b.t) - a.t) / span : 1;
      const lung = va + (vb - va) * ease(u);
      const dv = span > 0 && u > 0 && u < 1 ? ((vb - va) * Math.PI * 0.5 * Math.sin(Math.PI * u)) / span : 0;
      const inSeg = t >= a.t && t <= b.t;
      if (b.blow) bottle += Math.max(0, va - lung);
      return {
        lung,
        bottle,
        flow: b.blow && inSeg ? Math.max(0, -dv) : 0,
        blowing: !!(b.blow || b.attempt) && inSeg && u < 1,
        attempt: !!b.attempt && inSeg && u < 1,
        inhaling: dv > 0,
      };
    }
    if (b.blow) bottle += Math.max(0, va - vb);
  }
  return { lung: levelMl(keys[0].v, v), bottle, flow: 0, blowing: false, attempt: false, inhaling: false };
}

/** What the bottle (or the lab) reports at the end of a test. */
export function testResult(id: TestId, v: Volumes): number {
  if (id === 'vr') return v.vr;
  return Math.round(sampleTest(id, v, testDuration(id)).bottle);
}

/** Polyline samples [t, lung] of a whole test (for the spirogram). */
export function testCurve(id: TestId, v: Volumes, upTo = testDuration(id), step = 0.1): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const end = Math.min(upTo, testDuration(id));
  for (let t = 0; t < end; t += step) out.push([t, sampleTest(id, v, t).lung]);
  out.push([end, sampleTest(id, v, end).lung]);
  return out;
}

/** Time inside a test where the curve reaches its characteristic extreme (for labels). */
export function testMarkTime(id: TestId): number {
  const keys = SCRIPTS[id];
  if (id === 'vt') return keys[5].t;
  if (id === 'vci') return keys[2].t;
  if (id === 'vce') return keys[4].t;
  return keys[3].t - 1.6;
}
