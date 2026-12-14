import { describe, expect, it } from 'vitest';
import {
  COMPARE,
  DANGER_DOSE,
  HARIAN,
  ORGANS,
  PROFILE,
  PSYCH,
  SOCIAL,
  THERAPEUTIC,
  WEEKS,
  catalogImpacts,
  comparePoint,
  compareSeries,
  damagePlates,
  doseZone,
  expressionWeights,
  healthIndex,
  impactTable,
  infectionRisk,
  keyAt,
  organDamage,
  plateAlphas,
  psychIndex,
  psychLevel,
  socialLevel,
  stageAt,
  systemLevel,
  type ProfileId,
} from './dampak';

const PROFILES = Object.keys(PROFILE) as ProfileId[];
const ts = Array.from({ length: 21 }, (_, i) => i / 20);

describe('interpolasi titik kunci', () => {
  it('melewati ketiga titik kunci dan tetap di antaranya', () => {
    const k = [0.1, 0.4, 0.9] as const;
    expect(keyAt(k, 0)).toBeCloseTo(0.1);
    expect(keyAt(k, 0.5)).toBeCloseTo(0.4);
    expect(keyAt(k, 1)).toBeCloseTo(0.9);
    expect(keyAt(k, -1)).toBeCloseTo(0.1);
    expect(keyAt(k, 2)).toBeCloseTo(0.9);
  });
  it('tahap mengikuti posisi slider', () => {
    expect(stageAt(0)).toBe('pendek');
    expect(stageAt(0.5)).toBe('menengah');
    expect(stageAt(0.9)).toBe('panjang');
  });
});

describe('kerusakan organ', () => {
  it('selalu 0…1 dan tidak pernah membaik seiring waktu paparan', () => {
    for (const p of PROFILES)
      for (const o of ORGANS) {
        let prev = -1;
        for (const t of ts) {
          const d = organDamage(p, o.id, t);
          expect(d).toBeGreaterThanOrEqual(0);
          expect(d).toBeLessThanOrEqual(1);
          expect(d).toBeGreaterThanOrEqual(prev - 1e-9);
          prev = d;
        }
      }
  });
  it('organ sasaran utama sesuai zatnya', () => {
    const top = (p: ProfileId) => ORGANS.map((o) => o.id).sort((a, b) => organDamage(p, b, 1) - organDamage(p, a, 1))[0];
    expect(top('nikotin')).toBe('paru');
    expect(top('alkohol')).toBe('hati');
    expect(top('inhalansia')).toBe('otak');
    expect(organDamage('nikotin', 'paru', 1)).toBeGreaterThan(organDamage('alkohol', 'paru', 1));
  });
  it('indeks kesehatan turun dari jangka pendek ke panjang', () => {
    for (const p of PROFILES) expect(healthIndex(p, 1)).toBeLessThan(healthIndex(p, 0));
  });
  it('plate kerusakan: sehat → menengah → panjang', () => {
    expect(damagePlates(0)).toEqual({ menengah: 0, panjang: 0 });
    expect(damagePlates(0.5)).toEqual({ menengah: 1, panjang: 0 });
    expect(damagePlates(1)).toEqual({ menengah: 1, panjang: 1 });
    expect(damagePlates(0.75).panjang).toBeCloseTo(0.5);
  });
});

describe('infeksi menular', () => {
  it('hanya muncul pada jalur narkotika (jarum suntik bergantian)', () => {
    for (const p of HARIAN) expect(infectionRisk(p, 1)).toBe(0);
    expect(infectionRisk('narkotika', 0)).toBeGreaterThan(0);
    expect(infectionRisk('narkotika', 1)).toBeGreaterThan(infectionRisk('narkotika', 0));
    expect(systemLevel('narkotika', 'infeksi', 1)).toBe(infectionRisk('narkotika', 1));
  });
});

describe('dampak psikologis & sosial', () => {
  it('naik seiring waktu dan lebih berat pada narkotika', () => {
    for (const p of PROFILES) {
      for (const x of PSYCH) expect(psychLevel(p, x.id, 1)).toBeGreaterThanOrEqual(psychLevel(p, x.id, 0));
      for (const x of SOCIAL) expect(socialLevel(p, x.id, 1)).toBeGreaterThanOrEqual(socialLevel(p, x.id, 0));
    }
    for (const p of HARIAN) expect(psychIndex('narkotika', 1)).toBeGreaterThan(psychIndex(p, 1));
    expect(socialLevel('narkotika', 'hukum', 0)).toBeGreaterThan(socialLevel('nikotin', 'hukum', 1));
  });
  it('bobot ekspresi berjumlah 1 dan bergeser tenang → cemas → murung', () => {
    for (let m = 0; m <= 1.0001; m += 0.05) {
      const w = expressionWeights(m);
      expect(w.tenang + w.cemas + w.murung).toBeCloseTo(1);
      for (const v of Object.values(w)) expect(v).toBeGreaterThanOrEqual(-1e-9);
    }
    expect(expressionWeights(0).tenang).toBe(1);
    expect(expressionWeights(0.4).cemas).toBeCloseTo(1);
    expect(expressionWeights(1).murung).toBe(1);
  });
  it('opasitas plate menghasilkan campuran sesuai bobot', () => {
    for (const m of [0.1, 0.3, 0.5, 0.6, 0.9]) {
      const w = expressionWeights(m);
      const a = plateAlphas(w);
      const cemas = a.cemas * (1 - a.murung);
      const murung = a.cemas * a.murung;
      expect(cemas).toBeCloseTo(w.cemas);
      expect(murung).toBeCloseTo(w.murung);
      expect(1 - a.cemas).toBeCloseTo(w.tenang);
    }
  });
});

describe('tabel dampak', () => {
  it('memuat semua aspek PRD; baris infeksi hanya untuk narkotika', () => {
    const n = impactTable('narkotika');
    const k = impactTable('nikotin');
    expect(n.length).toBe(ORGANS.length + 1 + PSYCH.length + SOCIAL.length);
    expect(k.length).toBe(ORGANS.length + PSYCH.length + SOCIAL.length);
    expect(new Set(n.map((r) => r.aspek))).toEqual(new Set(['Fisiologis', 'Psikologis', 'Sosial & Masa Depan']));
  });
  it('mengambil contoh zat dari katalog', () => {
    for (const p of PROFILES) expect(catalogImpacts(p).length).toBeGreaterThan(0);
  });
});

describe('komparator dosis & risiko', () => {
  it('penggunaan medis tetap di dosis terapi lalu berhenti bertahap', () => {
    for (let w = 1; w <= 8; w++) {
      const d = comparePoint('medis', w).dose;
      expect(d).toBeGreaterThanOrEqual(THERAPEUTIC.lo);
      expect(d).toBeLessThanOrEqual(THERAPEUTIC.hi);
    }
    expect(comparePoint('medis', 9.5).dose).toBeLessThan(1);
    expect(comparePoint('medis', 9.5).dose).toBeGreaterThan(0);
    expect(comparePoint('medis', WEEKS).dose).toBe(0);
  });
  it('penyalahgunaan mengalami eskalasi dan memasuki zona bahaya', () => {
    expect(comparePoint('tanpa', 8).dose).toBeGreaterThan(comparePoint('tanpa', 2).dose);
    expect(Math.max(...compareSeries('tanpa').map((p) => p.dose))).toBeGreaterThan(DANGER_DOSE);
    expect(Math.max(...compareSeries('medis').map((p) => p.dose))).toBeLessThanOrEqual(THERAPEUTIC.hi);
    expect(doseZone(4).tone).toBe('bad');
    expect(doseZone(1).tone).toBe('good');
  });
  it('risiko ketergantungan jauh lebih tinggi tanpa pengawasan', () => {
    for (const w of [4, 8, 12]) expect(comparePoint('tanpa', w).dependence).toBeGreaterThan(comparePoint('medis', w).dependence * 2);
    expect(comparePoint('tanpa', WEEKS).dependence).toBeGreaterThan(0.9);
    expect(comparePoint('medis', WEEKS).dependence).toBeLessThan(0.2);
    expect(COMPARE.medis.points).toHaveLength(4);
    expect(COMPARE.tanpa.points).toHaveLength(4);
  });
});
