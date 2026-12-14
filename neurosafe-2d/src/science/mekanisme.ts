/* ============================================================================
 * Modul 1 — model sederhana mekanisme adiksi di sinapsis dopamin.
 *
 *  - Aktivitas sehat melepas dopamin alami (puncak = 100 % "normal"), lalu
 *    transporter mendaur ulang dopamin kembali ke neuron prasinapsis.
 *  - Zat adiktif membanjiri celah sinapsis: pelepasan dipaksa naik dan/atau
 *    transporter dihambat sehingga dopamin menumpuk jauh di atas normal.
 *  - Paparan berulang → TOLERANSI: neuron penerima mengurangi jumlah reseptor
 *    (down-regulation), jadi dosis yang sama terasa makin lemah.
 *  - ADIKSI: dorongan (craving) untuk mengulang tumbuh bersama pemakaian.
 *  - PUTUS ZAT: bila paparan dihentikan, dopamin alami + reseptor yang
 *    tinggal sedikit membuat sinyal di bawah normal → gejala sakau.
 *  - PEMULIHAN: tanpa zat, reseptor perlahan tumbuh kembali (berbulan-bulan).
 * Semua angka relatif dan disederhanakan untuk siswa SMP.
 * ========================================================================== */

export const RECEPTORS_MAX = 8;
export const RECEPTORS_MIN = 3;

export type Phase = 'sehat' | 'paparan' | 'putus';

export interface NeuroInput {
  /** sedang terpapar zat? (false = aktivitas sehat / berhenti) */
  exposed: boolean;
  /** kekuatan paparan 0..1 (slider "Paparan Zat Adiktif") */
  dose: number;
  /** jumlah pemakaian berulang sejauh ini */
  uses: number;
  /** hari tanpa zat sejak berhenti (0 = baru berhenti) */
  cleanDays: number;
  /** pernah memakai lalu berhenti? */
  stopped: boolean;
}

export interface NeuroState {
  phase: Phase;
  /** 0..1 — penurunan reseptor akibat paparan berulang (dipulihkan seiring hari bersih) */
  tolerance: number;
  /** jumlah reseptor aktif (8 = normal) */
  receptors: number;
  /** sensitivitas reseptor 0..1 */
  sensitivity: number;
  /** puncak kadar dopamin di celah sinapsis, % dari normal */
  dopamine: number;
  /** kadar dopamin dasar (tanpa aktivitas), % dari normal dasar */
  baseline: number;
  /** sinyal "rasa senang" yang diterima neuron pascasinapsis, % dari normal */
  signal: number;
  /** fraksi transporter yang dihambat zat 0..1 */
  blocked: number;
  /** dorongan untuk mengulang 0..1 */
  craving: number;
  /** keparahan gejala putus zat 0..1 */
  withdrawal: number;
  /** dosis yang dibutuhkan agar terasa seperti pemakaian pertama (× dosis awal) */
  doseNeeded: number;
}

/** Toleransi dari jumlah pemakaian dan hari bersih. */
export function toleranceOf(uses: number, cleanDays = 0): number {
  const raw = 1 - Math.exp(-Math.max(0, uses) / 10);
  return raw * Math.exp(-Math.max(0, cleanDays) / 45);
}

export function receptorsOf(tol: number): number {
  return Math.round(RECEPTORS_MAX - (RECEPTORS_MAX - RECEPTORS_MIN) * Math.min(1, Math.max(0, tol)));
}

export function neuro(i: NeuroInput): NeuroState {
  const dose = Math.min(1, Math.max(0, i.dose));
  const tolerance = toleranceOf(i.uses, i.stopped ? i.cleanDays : 0);
  // receptor count steps, sensitivity follows smoothly
  const receptors = receptorsOf(tolerance);
  const sensitivity = 1 - ((RECEPTORS_MAX - RECEPTORS_MIN) / RECEPTORS_MAX) * tolerance;
  const phase: Phase = i.exposed && dose > 0 ? 'paparan' : i.stopped && i.uses > 0 ? 'putus' : 'sehat';

  // brain compensates for repeated flooding: own dopamine output drops
  const baseline = 100 - 55 * tolerance;
  let dopamine: number;
  let blocked = 0;
  if (phase === 'paparan') {
    blocked = 0.9 * dose;
    dopamine = 100 + 900 * dose; // hingga 10× normal
  } else {
    dopamine = baseline; // aktivitas sehat dengan otak yang sudah beradaptasi
  }
  const signal = dopamine * sensitivity;
  const craving = Math.min(1, tolerance * 1.15 + (phase === 'putus' ? 0.15 : 0)) * (i.uses > 0 ? 1 : 0);
  const withdrawal = phase === 'putus' ? Math.max(0, Math.min(1, (100 - signal) / 70)) : 0;
  // to reach the first-use feeling (signal at dose 1 with full receptors) the dose has to grow
  const doseNeeded = 1 / Math.max(0.2, sensitivity);
  return { phase, tolerance, receptors, sensitivity, dopamine, baseline, signal, blocked, craving, withdrawal, doseNeeded };
}

/** "Efek yang terasa" per pemakaian ke-n pada dosis tetap — kurva toleransi. */
export function feltPerUse(dose: number, maxUses = 30): Array<{ use: number; felt: number; doseNeeded: number }> {
  const out = [];
  for (let n = 1; n <= maxUses; n++) {
    const s = neuro({ exposed: true, dose, uses: n - 1, cleanDays: 0, stopped: false });
    out.push({ use: n, felt: s.signal, doseNeeded: s.doseNeeded });
  }
  return out;
}

export type Feeling = 'netral' | 'senang' | 'euforia' | 'craving' | 'sakau' | 'lesu';

/** Ekspresi tokoh yang cocok untuk keadaan sinapsis. */
export function feelingOf(s: NeuroState, activityOn: boolean): Feeling {
  if (s.phase === 'paparan') return s.signal > 240 ? 'euforia' : s.tolerance > 0.35 ? 'craving' : 'senang';
  if (s.phase === 'putus') return s.withdrawal > 0.45 ? 'sakau' : s.withdrawal > 0.15 ? 'lesu' : activityOn ? 'senang' : 'netral';
  if (s.tolerance > 0.35) return 'lesu';
  return activityOn ? 'senang' : 'netral';
}

export const PHENOMENA = [
  {
    id: 'adiksi',
    title: 'Adiksi / Ketergantungan',
    text: 'Keinginan kuat yang sulit dikendalikan untuk terus mengonsumsi zat. Otak "mengingat" lonjakan dopamin buatan sehingga jalur penghargaan terus mendorong pemakaian ulang.',
  },
  {
    id: 'toleransi',
    title: 'Toleransi',
    text: 'Paparan berlebih membuat neuron penerima mengurangi jumlah reseptornya (down-regulation). Dosis yang sama tidak lagi memberi efek seperti awal sehingga pemakai terdorong menaikkan dosis.',
  },
  {
    id: 'putus',
    title: 'Gejala Putus Zat (Sakau)',
    text: 'Saat paparan dihentikan mendadak, kadar dopamin alami berada di bawah normal dan reseptor masih sedikit: muncul rasa cemas, gelisah, gemetar, nyeri tubuh, dan sulit berkonsentrasi.',
  },
] as const;

export type ActivityId = 'olahraga' | 'belajar' | 'makan' | 'teman';
export const ACTIVITIES: Array<{ id: ActivityId; label: string; note: string }> = [
  { id: 'olahraga', label: 'Berolahraga', note: 'Gerak tubuh memicu pelepasan dopamin & endorfin secara alami dan seimbang.' },
  { id: 'belajar', label: 'Belajar & berhasil', note: 'Rasa puas saat memahami sesuatu adalah hadiah dopamin alami dari otak.' },
  { id: 'makan', label: 'Makan bersama', note: 'Makanan enak dan suasana hangat melepas dopamin dalam jumlah wajar.' },
  { id: 'teman', label: 'Berkumpul teman', note: 'Tertawa dan kebersamaan memberi rasa senang yang sehat dan tahan lama.' },
];
