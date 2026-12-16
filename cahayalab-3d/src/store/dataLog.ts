import { createStore } from './createStore';
import type { ModuleId } from './uiStore';

/* ============================================================================
 * "Tabel Data Praktikum": every module can append observation rows. The modal
 * (top-right cluster) lists them per module and exports CSV.
 * ========================================================================== */

export interface DataRow {
  id: string;
  module: ModuleId;
  /** short experiment name, e.g. "Uji Perkolasi" */
  experiment: string;
  /** column → value; columns are free-form per experiment */
  values: Record<string, string | number>;
  time: number;
}

interface LogState {
  rows: DataRow[];
}

export const dataLog = createStore<LogState>({ rows: [] }, 'cahayalab3d_datalog_v1');
export const useDataLog = dataLog.use;

let seq = 0;
export function logData(module: ModuleId, experiment: string, values: Record<string, string | number>) {
  const row: DataRow = { id: `${Date.now().toString(36)}-${(seq++).toString(36)}`, module, experiment, values, time: Date.now() };
  dataLog.set((s) => ({ rows: [...s.rows, row].slice(-400) }));
  return row;
}

export function clearData(module?: ModuleId) {
  dataLog.set((s) => ({ rows: module ? s.rows.filter((r) => r.module !== module) : [] }));
}

function csvCell(v: unknown) {
  const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? '');
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Download rows as a semicolon CSV (Excel-ID friendly, UTF-8 BOM). */
export function downloadCsv(filename: string, header: string[], rows: Array<Array<string | number>>) {
  const text = '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportDataLog(rows: DataRow[], filename = 'cahayalab-catatan-percobaan.csv') {
  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r.values))));
  downloadCsv(
    filename,
    ['Waktu', 'Modul', 'Percobaan', ...cols],
    rows.map((r) => [new Date(r.time).toLocaleString('id-ID'), r.module, r.experiment, ...cols.map((c) => r.values[c] ?? '')]),
  );
}

/** PNG of the WebGL canvas (needs preserveDrawingBuffer, set in Viewport). */
export function downloadCanvasPng(filename: string) {
  const c = document.querySelector<HTMLCanvasElement>('[data-viewport] canvas');
  if (!c) return;
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = filename;
  a.click();
}
