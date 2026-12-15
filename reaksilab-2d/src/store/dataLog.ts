import { createStore } from './createStore';
import type { ModuleId } from './uiStore';
import { downloadCsv } from './exportData';

/* ============================================================================
 * "Tabel Laporan Praktikum": one shared, persisted log of observations from
 * every module (PRD §3 M4, §5). Modules call `logData(module, experiment,
 * values)`; the Data modal groups rows by experiment and exports CSV.
 * ========================================================================== */

export interface DataRow {
  id: number;
  module: ModuleId;
  experiment: string;
  time: string;
  values: Record<string, string | number>;
}

interface LogState {
  rows: DataRow[];
}

export const dataLog = createStore<LogState>({ rows: [] }, 'reaksilab2d_datalog_v1');
export const useDataLog = dataLog.use;

let nextId = Date.now();
export function logData(module: ModuleId, experiment: string, values: Record<string, string | number>) {
  const time = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  dataLog.set((s) => ({ rows: [...s.rows, { id: nextId++, module, experiment, time, values }].slice(-400) }));
}

export function clearData(module?: ModuleId) {
  dataLog.set((s) => ({ rows: module ? s.rows.filter((r) => r.module !== module) : [] }));
}

export function removeRow(id: number) {
  dataLog.set((s) => ({ rows: s.rows.filter((r) => r.id !== id) }));
}

/** All rows of one experiment → CSV with the union of their value keys. */
export function exportRows(rows: DataRow[], filename = 'reaksilab-laporan-praktikum.csv') {
  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r.values))));
  downloadCsv(
    filename,
    ['Waktu', 'Modul', 'Percobaan', ...keys],
    rows.map((r) => [r.time, r.module, r.experiment, ...keys.map((k) => r.values[k] ?? '')]),
  );
}
