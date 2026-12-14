import { createStore } from './createStore';
import { registerReset, setOverlaySupport } from './uiStore';
import { downloadCsv, logData } from './dataLog';
import {
  fmt,
  m4Snapshot,
  transformer,
  type AdaptorAsk,
  type KompasAsk,
  type LorentzVar,
  type Source,
  type TransmisiAsk,
} from '../science/trafo';

/* ============================================================================
 * Modul 4 — Transformator & Kasus Nyata.
 *  4A Bengkel Transformator: load-driven transformer + persistent data table
 *     with notes (PRD §5: "localStorage untuk menyimpan tabel data eksperimen
 *     transformator dan catatan eksplorasi siswa").
 *  4B Guided Problem Sandbox: 4 real-life cases, Diketahui / Ditanyakan /
 *     step-by-step reveal (no scoring).
 * Field names of the 4A experiment follow `m4_transformer_experiment`.
 * ========================================================================== */

export type TrafoSub = '4a' | '4b';
export type CaseId = 'transmisi' | 'adaptor' | 'lorentz' | 'kompas';
export type TrafoPart = 'sumber' | 'primer' | 'inti' | 'sekunder' | 'beban' | 'meter';

export interface TableRow {
  id: string;
  time: number;
  source: Source;
  Np: number;
  Ns: number;
  Vp: number;
  Vs: number;
  Ip: number;
  Is: number;
  R: number;
  Pp: number;
  Ps: number;
  eta: number;
  type: string;
  note: string;
}

export interface TrafoState {
  sub: TrafoSub;
  // 4A — m4_transformer_experiment
  source: Source;
  Vp: number;
  Np: number;
  Ns: number;
  /** load_ohm */
  R: number;
  /** efficiency_pct */
  etaPct: number;
  selected: TrafoPart | null;
  table: TableRow[];
  notes: string;
  // 4B
  kase: CaseId;
  revealed: Record<CaseId, number>;
  tx: { P_kW: number; V_kV: number; R: number; Vgen_kV: number; ask: TransmisiAsk };
  ad: { Vp: number; Vs: number; Np: number; Is: number; etaPct: number; ask: AdaptorAsk };
  lo: { B: number; I: number; L: number; F: number; ask: LorentzVar; flipI: boolean; flipB: boolean };
  ko: { bearingMag: number; decl: number; incl: number; B: number; ask: KompasAsk };
}

const initial: TrafoState = {
  sub: '4a',
  source: 'AC',
  Vp: 220,
  Np: 1000,
  Ns: 100,
  R: 10,
  etaPct: 90,
  selected: null,
  table: [],
  notes: '',
  kase: 'transmisi',
  revealed: { transmisi: 0, adaptor: 0, lorentz: 0, kompas: 0 },
  tx: { P_kW: 1000, V_kV: 20, R: 5, Vgen_kV: 11, ask: 'Ploss' },
  ad: { Vp: 220, Vs: 12, Np: 1100, Is: 1, etaPct: 80, ask: 'Ns' },
  lo: { B: 0.5, I: 4, L: 0.1, F: 0.2, ask: 'F', flipI: false, flipB: false },
  ko: { bearingMag: 60, decl: 4, incl: -31.5, B: 45, ask: 'azimut' },
};

export const trafoStore = createStore<TrafoState>(initial, 'magnelab3d_trafo_v1', (s) => ({
  sub: s.sub,
  source: s.source,
  Vp: s.Vp,
  Np: s.Np,
  Ns: s.Ns,
  R: s.R,
  etaPct: s.etaPct,
  table: s.table,
  notes: s.notes,
  kase: s.kase,
  tx: s.tx,
  ad: s.ad,
  lo: s.lo,
  ko: s.ko,
}));
export const useTrafo = trafoStore.use;
export const setTrafo = trafoStore.set;
export const getTrafo = trafoStore.get;

/** Reset keeps the student's data table and notes (they are their record). */
registerReset('trafo', () => {
  const { table, notes, sub, kase } = getTrafo();
  trafoStore.set({ ...initial, table, notes, sub, kase, revealed: { ...initial.revealed } });
});

export const CASES: Array<{ id: CaseId; label: string; short: string }> = [
  { id: 'transmisi', label: 'Transmisi Listrik PLN', short: 'Transmisi PLN' },
  { id: 'adaptor', label: 'Adaptor & Charger', short: 'Adaptor' },
  { id: 'lorentz', label: 'Eksplorator Gaya Lorentz', short: 'Gaya Lorentz' },
  { id: 'kompas', label: 'Navigasi Kompas', short: 'Kompas' },
];

export function trafoInput(s: TrafoState = getTrafo()) {
  return { Vp: s.Vp, Np: s.Np, Ns: s.Ns, R: s.R, eta: s.etaPct / 100, source: s.source };
}

/* ---------------- overlays per sub-lab (top-right cluster) ---------------- */

export function syncOverlays(s: TrafoState = getTrafo()) {
  if (s.sub === '4a')
    setOverlaySupport('trafo', {
      fieldLines: 'Fluks magnet bolak-balik di dalam inti besi berlapis',
      xray: 'Kumparan tembus pandang: lihat inti berlapis dan jumlah lilitan',
    });
  else if (s.kase === 'transmisi') setOverlaySupport('trafo', { fieldLines: 'Aliran arus di kabel transmisi (lebih rapat = arus lebih besar)', xray: 'Buka tangki trafo gardu: inti & kumparan di dalamnya' });
  else if (s.kase === 'adaptor') setOverlaySupport('trafo', { fieldLines: 'Fluks bolak-balik di inti trafo adaptor', xray: 'Rumah adaptor tembus pandang' });
  else if (s.kase === 'lorentz') setOverlaySupport('trafo', { fieldLines: 'Garis medan magnet B di antara kutub U–S', rightHand: 'Kaidah tangan kanan: ibu jari I, empat jari B, telapak F' });
  else setOverlaySupport('trafo', { fieldLines: 'Arah utara magnet vs utara geografis dan medan Bumi' });
}
let overlayKey = '';
trafoStore.subscribe(() => {
  const s = getTrafo();
  const k = `${s.sub}:${s.kase}`;
  if (k !== overlayKey) {
    overlayKey = k;
    syncOverlays(s);
  }
});
syncOverlays();

/* ---------------------------- 4A actions ---------------------------------- */

export function recordRow() {
  const s = getTrafo();
  const i = trafoInput(s);
  const r = transformer(i);
  const row: TableRow = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    time: Date.now(),
    source: s.source,
    Np: s.Np,
    Ns: s.Ns,
    Vp: s.Vp,
    Vs: r.Vs,
    Ip: r.Ip,
    Is: r.Is,
    R: s.R,
    Pp: r.Pp,
    Ps: r.Ps,
    eta: s.etaPct,
    type: s.source === 'DC' ? 'DC (tidak bekerja)' : r.type,
    note: '',
  };
  setTrafo((st) => ({ table: [...st.table, row].slice(-60) }));
  logData('trafo', 'Bengkel Transformator', {
    Sumber: s.source,
    Np: s.Np,
    Ns: s.Ns,
    'Vp (V)': +fmtNum(s.Vp),
    'Ip (A)': +r.Ip.toFixed(4),
    'Vs (V)': +r.Vs.toFixed(3),
    'Is (A)': +r.Is.toFixed(4),
    'R beban (Ω)': s.R,
    'Pp (W)': +r.Pp.toFixed(3),
    'Ps (W)': +r.Ps.toFixed(3),
    'η (%)': s.etaPct,
    Jenis: row.type,
  });
  return row;
}
const fmtNum = (v: number) => v.toFixed(3);

export function setRowNote(id: string, note: string) {
  setTrafo((s) => ({ table: s.table.map((r) => (r.id === id ? { ...r, note } : r)) }));
}
export function deleteRow(id: string) {
  setTrafo((s) => ({ table: s.table.filter((r) => r.id !== id) }));
}
export function clearTable() {
  setTrafo({ table: [] });
}

export function exportTableCsv() {
  const { table, notes } = getTrafo();
  const rows: Array<Array<string | number>> = table.map((r, i) => [
    i + 1,
    new Date(r.time).toLocaleString('id-ID'),
    r.source,
    r.Np,
    r.Ns,
    +r.Vp.toFixed(3),
    +r.Ip.toFixed(4),
    +r.Vs.toFixed(3),
    +r.Is.toFixed(4),
    r.R,
    +r.Pp.toFixed(3),
    +r.Ps.toFixed(3),
    r.eta,
    r.type,
    r.note,
  ]);
  if (notes.trim()) rows.push([], ['Catatan eksplorasi', notes.trim()]);
  downloadCsv(
    'magnelab-transformator.csv',
    ['No', 'Waktu', 'Sumber', 'Np', 'Ns', 'Vp (V)', 'Ip (A)', 'Vs (V)', 'Is (A)', 'R beban (Ω)', 'Pp (W)', 'Ps (W)', 'η (%)', 'Jenis', 'Catatan'],
    rows,
  );
}

/** PRD §5 JSON block for the current experiment. */
export function exportJson() {
  const data = { module_id: 'IPA-SMP-KEMAGNETAN-INDUKSI-3D', m4_transformer_experiment: m4Snapshot(trafoInput()) };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'magnelab-m4-transformator.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/* ---------------------------- 4B actions ---------------------------------- */

export function setCase(kase: CaseId) {
  setTrafo({ kase, sub: '4b' });
}
export function revealNext(total: number) {
  setTrafo((s) => ({ revealed: { ...s.revealed, [s.kase]: Math.min(total, s.revealed[s.kase] + 1) } }));
}
export function revealAll(total: number) {
  setTrafo((s) => ({ revealed: { ...s.revealed, [s.kase]: total } }));
}
export function hideSteps() {
  setTrafo((s) => ({ revealed: { ...s.revealed, [s.kase]: 0 } }));
}

export function setTx(p: Partial<TrafoState['tx']>) {
  setTrafo((s) => ({ tx: { ...s.tx, ...p } }));
}
export function setAd(p: Partial<TrafoState['ad']>) {
  setTrafo((s) => ({ ad: { ...s.ad, ...p } }));
}
export function setLo(p: Partial<TrafoState['lo']>) {
  setTrafo((s) => ({ lo: { ...s.lo, ...p } }));
}
export function setKo(p: Partial<TrafoState['ko']>) {
  setTrafo((s) => ({ ko: { ...s.ko, ...p } }));
}

/** Log the current 4B case into the shared "Tabel Data" modal. */
export function logCase(answer: string) {
  const s = getTrafo();
  const label = CASES.find((c) => c.id === s.kase)!.label;
  const g: Record<string, string | number> =
    s.kase === 'transmisi'
      ? { 'P (kW)': s.tx.P_kW, 'V (kV)': s.tx.V_kV, 'R (Ω)': s.tx.R, 'V gen (kV)': s.tx.Vgen_kV }
      : s.kase === 'adaptor'
        ? { 'Vp (V)': s.ad.Vp, 'Vs (V)': s.ad.Vs, Np: s.ad.Np, 'Is (A)': s.ad.Is, 'η (%)': s.ad.etaPct }
        : s.kase === 'lorentz'
          ? { 'B (T)': s.lo.B, 'I (A)': s.lo.I, 'L (m)': s.lo.L, 'F (N)': s.lo.F, Ditanya: s.lo.ask }
          : { 'θm (°)': s.ko.bearingMag, 'D (°)': s.ko.decl, 'I (°)': s.ko.incl, 'B (μT)': s.ko.B };
  logData('trafo', `Kasus: ${label}`, { ...g, Hasil: answer });
}

export { fmt };
