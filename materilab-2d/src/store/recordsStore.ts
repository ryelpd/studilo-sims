import { createStore } from './createStore';
import { MODULES, type ModuleId } from './uiStore';

/* ============================================================================
 * "Tabel Data Pengamatan": one row per observation any module logs with
 * `addObservation` (sample/case, classification, method, result, note).
 * Persisted in localStorage; exportable as CSV and printable to PDF.
 * ========================================================================== */

export interface Observation {
  id: string;
  at: number;
  module: ModuleId;
  /** sample / case, e.g. "Air Garam (H₂O + NaCl)" */
  sample: string;
  /** e.g. "Campuran homogen", "Senyawa", "Unsur" */
  kind: string;
  /** what was done, e.g. "Uji magnet", "Filtrasi", "Senter Tyndall" */
  test: string;
  /** what happened */
  result: string;
  /** optional verdict, e.g. "Efektif" / "Tidak efektif" */
  verdict?: string;
  note?: string;
}

export interface RecordsState {
  rows: Observation[];
}

export const recordsStore = createStore<RecordsState>({ rows: [] }, 'materilab2d_records_v1');
export const useRecords = recordsStore.use;
export const getRecords = recordsStore.get;

const uid = () => Math.random().toString(36).slice(2, 9);

export function addObservation(r: Omit<Observation, 'id' | 'at'>) {
  recordsStore.set((s) => ({ rows: [...s.rows, { ...r, id: uid(), at: Date.now() }].slice(-200) }));
}
export function removeObservation(id: string) {
  recordsStore.set((s) => ({ rows: s.rows.filter((r) => r.id !== id) }));
}
export function clearObservations(module?: ModuleId) {
  recordsStore.set((s) => ({ rows: module ? s.rows.filter((r) => r.module !== module) : [] }));
}

const MODULE_LABEL = Object.fromEntries(MODULES.map((m) => [m.id, `Modul ${m.no} · ${m.label}`])) as Record<ModuleId, string>;
export const moduleLabel = (m: ModuleId) => MODULE_LABEL[m];

const HEAD = ['No', 'Waktu', 'Modul', 'Sampel / Kasus', 'Klasifikasi', 'Uji / Metode', 'Hasil Pengamatan', 'Kesimpulan', 'Catatan'];
const toRow = (r: Observation, i: number) => [i + 1, new Date(r.at).toLocaleString('id-ID'), MODULE_LABEL[r.module], r.sample, r.kind, r.test, r.result, r.verdict ?? '', r.note ?? ''];

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function observationsCsv(module?: ModuleId): string {
  const rows = getRecords().rows.filter((r) => !module || r.module === module);
  return [HEAD, ...rows.map(toRow)].map((row) => row.map(csvCell).join(';')).join('\n');
}

export function downloadCsv(module?: ModuleId) {
  const blob = new Blob(['﻿' + observationsCsv(module)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `materilab-pengamatan${module ? `-${module}` : ''}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Opens a printable page of the table; the browser's print dialog can save it as PDF. */
export function printObservations(module?: ModuleId) {
  const rows = getRecords().rows.filter((r) => !module || r.module === module);
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>MateriLab 2D — Tabel Pengamatan</title>
<style>body{font-family:system-ui,sans-serif;margin:24px;color:#0f172a}h1{font-size:18px;margin:0 0 4px}p{color:#475569;font-size:12px;margin:0 0 16px}
table{border-collapse:collapse;width:100%;font-size:11px}th,td{border:1px solid #cbd5e1;padding:5px 6px;text-align:left;vertical-align:top}th{background:#f1f5f9}</style></head>
<body><h1>MateriLab 2D — Tabel Data Pengamatan</h1><p>${esc(module ? MODULE_LABEL[module] : 'Semua modul')} · dicetak ${esc(new Date().toLocaleString('id-ID'))}</p>
<table><thead><tr>${HEAD.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>
${rows.map((r, i) => `<tr>${toRow(r, i).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('\n')}
</tbody></table><script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}
