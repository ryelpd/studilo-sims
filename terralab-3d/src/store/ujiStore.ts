import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { logData } from './dataLog';
import {
  PERC_MAX_SEC,
  PRACTICES,
  SAMPLES,
  SAMPLE_IDS,
  fmt,
  hoursLabel,
  litmus,
  longTerm,
  nutrients,
  percolation,
  phCategory,
  plantResponse,
  sediment,
  textureClass,
  textureLabel,
  universalColor,
  type Practice,
  type SampleId,
} from '../science/soilTests';

/* Modul 3 — Lab Praktikum Sifat Fisik & Kimia Tanah. */

export type UjiSub = '3a' | '3b';
export type Station3A = 'semua' | 'tekstur' | 'perkolasi' | 'tanaman';
export type Station3B = 'semua' | 'ph' | 'hara' | 'lestari';
export type PhMethod = 'universal' | 'lakmus' | 'meter';
export type Phase = 'idle' | 'run' | 'done';

export interface UjiState {
  sub: UjiSub;
  sample: SampleId;
  st3a: Station3A;
  st3b: Station3B;
  // 3A-1 sedimentation
  sedPhase: 'idle' | 'shake' | 'settle' | 'done';
  sedU: number;
  // 3A-2 percolation
  percPhase: Phase;
  percS: number;
  // 3A-3 plants
  day: number;
  dayPlaying: boolean;
  // 3B-1 pH
  phMethod: PhMethod;
  phTested: Record<PhMethod, SampleId[]>;
  phRunning: { method: PhMethod; sample: SampleId } | null;
  // 3B-2 NPK kit
  npkTested: SampleId[];
  npkRunning: SampleId | null;
  // 3B-3 long-term plots
  year: number;
  yearPlaying: boolean;
}

const initial: UjiState = {
  sub: '3a',
  sample: 'humus',
  st3a: 'tekstur',
  st3b: 'ph',
  sedPhase: 'idle',
  sedU: 0,
  percPhase: 'idle',
  percS: 0,
  day: 0,
  dayPlaying: false,
  phMethod: 'universal',
  phTested: { universal: [], lakmus: [], meter: [] },
  phRunning: null,
  npkTested: [],
  npkRunning: null,
  year: 0,
  yearPlaying: false,
};

export const ujiStore = createStore<UjiState>(initial, 'terralab3d_uji_v1', (s) => ({
  sub: s.sub,
  sample: s.sample,
  st3a: s.st3a,
  st3b: s.st3b,
  phMethod: s.phMethod,
  day: Math.round(s.day),
  year: Math.round(s.year),
}));
export const useUji = ujiStore.use;
export const setUji = ujiStore.set;
export const getUji = ujiStore.get;

/* --------------------------------------------------------------------------
 * High-rate simulation clock. Scenes read `sim` every frame; the store gets a
 * throttled copy (10 Hz) for the HUD.
 * ------------------------------------------------------------------------ */

/** stopwatch seconds per real second (percolation is accelerated) */
export const PERC_SPEED = 8;
export const SHAKE_SEC = 2.2;
export const SETTLE_SEC = 16;
export const POUR_SEC = 2.4;
/** real seconds after pour start when water reaches the funnels */
export const POUR_HIT = 0.9;
export const PH_ANIM_SEC = 2.4;

export const sim = {
  shakeT: 0,
  sedU: 0,
  pourT: 0,
  percS: 0,
  phT: 0,
  npkT: 0,
  /** live pH meter reading */
  meter: 7,
};

let acc = 0;
export function tickUji(dt: number) {
  const s = ujiStore.get();
  const d = Math.min(dt, 0.1);
  const patch: Partial<UjiState> = {};
  if (s.sedPhase === 'shake') {
    sim.shakeT += d;
    if (sim.shakeT >= SHAKE_SEC) patch.sedPhase = 'settle';
  } else if (s.sedPhase === 'settle') {
    sim.sedU = Math.min(1, sim.sedU + d / SETTLE_SEC);
    if (sim.sedU >= 1) patch.sedPhase = 'done';
  }
  if (s.percPhase === 'run') {
    sim.pourT += d;
    if (sim.pourT > POUR_HIT) sim.percS = Math.min(PERC_MAX_SEC, sim.percS + d * PERC_SPEED);
    if (sim.percS >= PERC_MAX_SEC) patch.percPhase = 'done';
  }
  if (s.phRunning) {
    sim.phT += d;
    if (s.phRunning.method === 'meter') {
      const target = SAMPLES[s.phRunning.sample].chemical.ph;
      const k = sim.phT < 0.9 ? 0 : 1 - Math.exp(-(sim.phT - 0.9) * 3);
      sim.meter = 7 + (target - 7) * k + (sim.phT < PH_ANIM_SEC ? Math.sin(sim.phT * 23) * 0.04 * (1 - k) : 0);
    }
    if (sim.phT >= PH_ANIM_SEC) {
      const { method, sample } = s.phRunning;
      patch.phRunning = null;
      if (method === 'meter') sim.meter = SAMPLES[sample].chemical.ph;
      patch.phTested = { ...s.phTested, [method]: s.phTested[method].includes(sample) ? s.phTested[method] : [...s.phTested[method], sample] };
    }
  }
  if (s.npkRunning) {
    sim.npkT += d;
    if (sim.npkT >= 2) {
      patch.npkTested = s.npkTested.includes(s.npkRunning) ? s.npkTested : [...s.npkTested, s.npkRunning];
      patch.npkRunning = null;
    }
  }
  if (s.dayPlaying) {
    const day = Math.min(30, s.day + d * 2.5);
    patch.day = day;
    if (day >= 30) patch.dayPlaying = false;
  }
  if (s.yearPlaying) {
    const year = Math.min(10, s.year + d * 0.9);
    patch.year = year;
    if (year >= 10) patch.yearPlaying = false;
  }
  acc += d;
  const throttled = acc > 0.1;
  if (throttled) {
    acc = 0;
    if (s.sedU !== sim.sedU) patch.sedU = sim.sedU;
    if (s.percS !== sim.percS) patch.percS = sim.percS;
  }
  if (patch.sedPhase === 'done') patch.sedU = 1;
  if (patch.percPhase === 'done') patch.percS = PERC_MAX_SEC;
  if (Object.keys(patch).length) setUji(patch);
}

/* -------------------------------------------------------------- actions --- */

export function shakeSediment() {
  sim.shakeT = 0;
  sim.sedU = 0;
  setUji({ sedPhase: 'shake', sedU: 0 });
}

export function pourWater() {
  sim.pourT = 0;
  sim.percS = 0;
  setUji({ percPhase: 'run', percS: 0 });
}

export function resetPercolation() {
  sim.pourT = 0;
  sim.percS = 0;
  setUji({ percPhase: 'idle', percS: 0 });
}

export function runPhTest() {
  const s = ujiStore.get();
  if (s.phRunning) return;
  sim.phT = 0;
  sim.meter = 7;
  setUji({ phRunning: { method: s.phMethod, sample: s.sample } });
}

export function runNpkTest() {
  const s = ujiStore.get();
  if (s.npkRunning) return;
  sim.npkT = 0;
  setUji({ npkRunning: s.sample });
}

export function setPhMethod(m: PhMethod) {
  if (ujiStore.get().phRunning) return;
  setUji({ phMethod: m });
}

/* ------------------------------------------------------- data logging --- */

export function logTekstur() {
  const { sedU, sedPhase } = ujiStore.get();
  const u = sedPhase === 'idle' ? 0 : sedU;
  SAMPLE_IDS.forEach((id) => {
    const smp = SAMPLES[id];
    const r = sediment(smp, u);
    const p = smp.physical;
    logData('uji', 'Uji Tekstur (Sedimentasi)', {
      Sampel: smp.name,
      'Waktu pengendapan': hoursLabel(r.hours),
      'Pasir (%)': Math.round(r.readPct.sand),
      'Debu (%)': Math.round(r.readPct.silt),
      'Liat (%)': Math.round(r.readPct.clay),
      'Bahan organik (%)': p.organicMatterPct,
      'Kelas tekstur': r.complete ? textureLabel(textureClass(p.sandPct, p.siltPct, p.clayPct)) : 'belum mengendap penuh',
    });
  });
}

export function logPerkolasi() {
  const { percPhase, percS } = ujiStore.get();
  const s = percPhase === 'idle' ? 0 : percS;
  SAMPLE_IDS.forEach((id) => {
    const smp = SAMPLES[id];
    const r = percolation(smp, s);
    logData('uji', 'Uji Perkolasi (100 mL)', {
      Sampel: smp.name,
      'Stopwatch (s)': Number(s.toFixed(1)),
      'Air lolos (mL)': Math.round(r.passed),
      'Air tertahan (mL)': Math.round(r.retained + r.head),
      'Waktu lolos (s)': r.done ? smp.physical.percolationSec : '—',
      'Daya simpan air (%)': r.done ? smp.physical.waterRetainedMl : '—',
    });
  });
}

export function logTanaman() {
  const day = Math.round(ujiStore.get().day);
  SAMPLE_IDS.forEach((id) => {
    const smp = SAMPLES[id];
    const r = plantResponse(smp, day);
    logData('uji', 'Daya Dukung Tanaman', {
      Sampel: smp.name,
      Hari: day,
      'Tinggi tanaman (cm)': Math.round(r.heightCm),
      'Kedalaman akar (cm)': Math.round(r.rootDepthCm),
      'Kebugaran (%)': Math.round(r.vigor * 100),
      'Stres (%)': Math.round(r.stress * 100),
      Kondisi: r.status,
    });
  });
}

const METHOD_LABEL: Record<PhMethod, string> = { universal: 'Indikator Universal', lakmus: 'Kertas Lakmus', meter: 'pH Meter Digital' };
export { METHOD_LABEL };

export function logPh() {
  const { phTested } = ujiStore.get();
  let n = 0;
  (Object.keys(phTested) as PhMethod[]).forEach((m) =>
    phTested[m].forEach((id) => {
      const smp = SAMPLES[id];
      const ph = smp.chemical.ph;
      const lm = litmus(ph);
      const result =
        m === 'meter'
          ? `pH ${fmt(ph)}`
          : m === 'universal'
            ? `warna ${universalColor(ph)} ≈ pH ${Math.round(ph)}`
            : `lakmus biru→${lm.blueChanged ? 'merah' : 'tetap'}, merah→${lm.redChanged ? 'biru' : 'tetap'}`;
      logData('uji', 'Pengukuran pH', {
        Sampel: smp.name,
        Metode: METHOD_LABEL[m],
        Hasil: result,
        Kesimpulan: m === 'lakmus' ? lm.conclusion : phCategory(ph),
      });
      n++;
    }),
  );
  return n;
}

export function logHara() {
  const id = ujiStore.get().sample;
  const smp = SAMPLES[id];
  const n = nutrients(smp);
  logData('uji', 'Ketersediaan Hara NPK', {
    Sampel: smp.name,
    pH: smp.chemical.ph,
    'Kategori pH': phCategory(smp.chemical.ph),
    Nitrogen: n.N.level,
    Fosfor: n.P.level,
    Kalium: n.K.level,
    'Bahan organik (%)': smp.physical.organicMatterPct,
  });
}

export function logLestari() {
  const year = Math.round(ujiStore.get().year);
  (['kimia', 'organik'] as Practice[]).forEach((p) => {
    const r = longTerm(p, year);
    logData('uji', 'Evaluasi Keberlanjutan', {
      Lahan: PRACTICES[p].label,
      Tahun: year,
      pH: Number(r.ph.toFixed(1)),
      'Bahan organik (%)': Number(r.organicPct.toFixed(1)),
      Struktur: r.structure,
      'Cacing (ekor/m²)': r.worms,
      'Hasil panen (ton/ha)': Number(r.yieldTon.toFixed(1)),
    });
  });
}

registerReset('uji', () => {
  const s = ujiStore.get();
  sim.shakeT = sim.sedU = sim.pourT = sim.percS = sim.phT = sim.npkT = 0;
  sim.meter = 7;
  ujiStore.set({ ...initial, sub: s.sub, sample: s.sample, st3a: s.st3a, st3b: s.st3b, phMethod: s.phMethod });
});
