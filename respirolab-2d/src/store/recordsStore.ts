import { createStore } from './createStore';

/* ============================================================================
 * Observation data shared across the app ("Tabel Data Pengamatan"):
 * breathing-rate counts (Modul 2A) and spirometer trials (Modul 2B).
 * Persisted in localStorage; exportable as CSV from the HUD.
 * ========================================================================== */

export type Activity = 'istirahat' | 'bergerak' | 'olahraga';
export type AgeGroup = 'anak' | 'remaja' | 'dewasa';
export type Sex = 'laki-laki' | 'perempuan';
export type Posture = 'berbaring' | 'duduk' | 'berdiri';

export const ACTIVITY_LABEL: Record<Activity, string> = {
  istirahat: 'Istirahat / Duduk Tenang',
  bergerak: 'Sedang Bergerak / Berjalan',
  olahraga: 'Pasca Olahraga / Berlari',
};

export interface FreqRecord {
  id: string;
  at: number;
  activity: Activity;
  age: AgeGroup;
  sex: Sex;
  tempC: number;
  posture: Posture;
  /** counted breaths per minute */
  bpm: number;
  /** seconds actually measured (60 for a full run) */
  seconds: number;
}

export interface SpiroRecord {
  id: string;
  at: number;
  profile: string;
  vt: number;
  vci: number;
  vce: number;
  vr: number;
  kv: number;
  ktp: number;
  interpretation: string;
}

export interface RecordsState {
  freq: FreqRecord[];
  spiro: SpiroRecord[];
}

export const recordsStore = createStore<RecordsState>({ freq: [], spiro: [] }, 'respirolab_records_v1');
export const useRecords = recordsStore.use;
export const getRecords = recordsStore.get;

const uid = () => Math.random().toString(36).slice(2, 9);

export function addFreqRecord(r: Omit<FreqRecord, 'id' | 'at'>) {
  recordsStore.set((s) => ({ freq: [...s.freq, { ...r, id: uid(), at: Date.now() }].slice(-60) }));
}
export function addSpiroRecord(r: Omit<SpiroRecord, 'id' | 'at'>) {
  recordsStore.set((s) => ({ spiro: [...s.spiro, { ...r, id: uid(), at: Date.now() }].slice(-30) }));
}
export function removeRecord(kind: 'freq' | 'spiro', id: string) {
  recordsStore.set((s) => (kind === 'freq' ? { freq: s.freq.filter((r) => r.id !== id) } : { spiro: s.spiro.filter((r) => r.id !== id) }));
}
export function clearRecords(kind: 'freq' | 'spiro') {
  recordsStore.set(kind === 'freq' ? { freq: [] } : { spiro: [] });
}

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function recordsCsv(kind: 'freq' | 'spiro'): string {
  const s = getRecords();
  if (kind === 'freq') {
    const head = ['No', 'Waktu', 'Aktivitas', 'Usia', 'Jenis Kelamin', 'Suhu (°C)', 'Posisi', 'Frekuensi (napas/menit)', 'Durasi (s)'];
    const rows = s.freq.map((r, i) => [i + 1, new Date(r.at).toLocaleString('id-ID'), ACTIVITY_LABEL[r.activity], r.age, r.sex, r.tempC, r.posture, r.bpm, r.seconds]);
    return [head, ...rows].map((row) => row.map(csvCell).join(';')).join('\n');
  }
  const head = ['No', 'Waktu', 'Profil', 'VT (mL)', 'VCI (mL)', 'VCE (mL)', 'VR (mL)', 'KV (mL)', 'KTP (mL)', 'Interpretasi'];
  const rows = s.spiro.map((r, i) => [i + 1, new Date(r.at).toLocaleString('id-ID'), r.profile, r.vt, r.vci, r.vce, r.vr, r.kv, r.ktp, r.interpretation]);
  return [head, ...rows].map((row) => row.map(csvCell).join(';')).join('\n');
}

export function downloadCsv(kind: 'freq' | 'spiro') {
  const blob = new Blob(['﻿' + recordsCsv(kind)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = kind === 'freq' ? 'respirolab-frekuensi-napas.csv' : 'respirolab-spirometer.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
