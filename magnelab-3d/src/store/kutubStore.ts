import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { logData } from './dataLog';
import {
  BAR_MATERIALS,
  MATERIALS,
  CLASS_INFO,
  METHOD_INFO,
  PLACES,
  barPoles,
  clipsHeld,
  createDomains,
  endMagnetization,
  fmt,
  netMagnetization,
  probe,
  type BarMaterial,
  type DomainSet,
  type MagnetKind,
  type MagnetPose,
  type MaterialId,
  type Method,
  type PairReport,
  type PoleLabel,
} from '../science/kutub';

/* ============================================================================
 * Modul 1 — Kutub & Bumi. Persisted state follows the PRD m1 JSON schema
 * (material_type, magnetization_method, domain_alignment_pct, poles,
 * earth_probe). Fast-changing physics (sliding magnets, domains, swinging
 * magnet) lives in the scene; the scene mirrors a few readouts into the
 * non-persisted `kutubLive` store a few times per second for the inspector.
 * ========================================================================== */

export type KutubSub = '1a' | '1b' | '1c';
export type Mode1A = 'interaksi' | 'gantung' | 'potong' | 'bahan';
export type FieldView = 'serbuk' | 'garis' | 'keduanya';

export interface KutubState {
  sub: KutubSub;
  mode: Mode1A;
  // 1A interaksi
  magA: MagnetPose;
  magB: MagnetPose;
  fieldView: FieldView;
  compasses: boolean;
  selected: 'A' | 'B' | null;
  // 1A gantung
  hangKick: number;
  // 1A potong
  pieces: 1 | 2 | 4 | 8;
  // 1A bahan
  sample: MaterialId;
  tested: MaterialId[];
  // 1B
  material: BarMaterial;
  method: Method;
  domains: Record<BarMaterial, number[]>;
  rubPole: 'U' | 'S';
  autoRub: number;
  inducerGap: number;
  inducerPole: 'U' | 'S';
  dcOn: boolean;
  dcReverse: boolean;
  heatOn: boolean;
  acOn: boolean;
  /** solenoid centre offset from the bar centre (world units) */
  solenoidX: number;
  acPulling: boolean;
  hammerNonce: number;
  // 1C
  place: string;
  lat: number;
  lon: number;
  wind: boolean;
}

export const MAG_A0: MagnetPose = { kind: 'batang', x: -1.5, z: 0.15, rot: 0 };
export const MAG_B0: MagnetPose = { kind: 'batang', x: 1.5, z: 0.15, rot: Math.PI };

const initial: KutubState = {
  sub: '1a',
  mode: 'interaksi',
  magA: MAG_A0,
  magB: MAG_B0,
  fieldView: 'serbuk',
  compasses: true,
  selected: null,
  hangKick: 0,
  pieces: 1,
  sample: 'besi',
  tested: [],
  material: 'besi_lunak',
  method: 'gosok',
  domains: { besi_lunak: [], baja: [] },
  rubPole: 'U',
  autoRub: 0,
  inducerGap: 1.4,
  inducerPole: 'U',
  dcOn: false,
  dcReverse: false,
  heatOn: false,
  acOn: false,
  solenoidX: 0,
  acPulling: false,
  hammerNonce: 0,
  place: 'jakarta',
  lat: PLACES[0].lat,
  lon: PLACES[0].lon,
  wind: true,
};

export const kutubStore = createStore<KutubState>(initial, 'magnelab3d_kutub_v1', (s) => ({
  sub: s.sub,
  mode: s.mode,
  magA: s.magA,
  magB: s.magB,
  fieldView: s.fieldView,
  compasses: s.compasses,
  pieces: s.pieces,
  sample: s.sample,
  tested: s.tested,
  material: s.material,
  method: s.method,
  domains: s.domains,
  rubPole: s.rubPole,
  inducerPole: s.inducerPole,
  dcReverse: s.dcReverse,
  place: s.place,
  lat: s.lat,
  lon: s.lon,
  wind: s.wind,
}));
export const useKutub = kutubStore.use;
export const setKutub = kutubStore.set;
export const getKutub = kutubStore.get;

/* ---------------------------------------------------------- live readouts --- */

export interface KutubLive {
  pair: PairReport | null;
  hangDeg: number;
  hangSettled: boolean;
  net: number;
  endL: number;
  endR: number;
  temp: number;
  /** applied field along the bar (for the inspector gauge) */
  hApplied: number;
  /** strongest sample deflection right now (material, signed deg) */
  nearSample: { id: MaterialId; deg: number; stuck: boolean } | null;
}

export const kutubLive = createStore<KutubLive>({ pair: null, hangDeg: 0, hangSettled: false, net: 0, endL: 0, endR: 0, temp: 28, hApplied: 0, nearSample: null });
export const useKutubLive = kutubLive.use;

/* --------------------------------------------------------- domain sets --- */

const sets: Partial<Record<BarMaterial, DomainSet>> = {};

/** The live domain set for a bar material (restored from the persisted state). */
export function domainsOf(m: BarMaterial): DomainSet {
  let d = sets[m];
  if (!d) {
    d = createDomains(24, 2, 3, m === 'baja' ? 11 : 7);
    const saved = getKutub().domains[m];
    if (saved?.length === d.n) saved.forEach((v, i) => (d!.a[i] = v));
    sets[m] = d;
  }
  return d;
}

/** Mirror domain alignment into the persisted store (called throttled by the scene). */
export function persistDomains(m: BarMaterial) {
  const d = domainsOf(m);
  const arr = Array.from(d.a, (v) => Math.round(v * 100) / 100);
  setKutub((s) => ({ domains: { ...s.domains, [m]: arr } }));
}

export function resetDomains(m?: BarMaterial) {
  (m ? [m] : (['besi_lunak', 'baja'] as BarMaterial[])).forEach((k) => {
    domainsOf(k).a.fill(0);
    persistDomains(k);
  });
}

/* ----------------------------------------------------------- actions --- */

export function setSub(sub: KutubSub) {
  setKutub({ sub, selected: null });
}

export function setMagnetKind(which: 'A' | 'B', kind: MagnetKind) {
  setKutub((s) => (which === 'A' ? { magA: { ...s.magA, kind } } : { magB: { ...s.magB, kind } }));
}

export function rotateMagnet(which: 'A' | 'B', by: number) {
  setKutub((s) => {
    const m = which === 'A' ? s.magA : s.magB;
    const next = { ...m, rot: (m.rot + by) % (Math.PI * 2) };
    return which === 'A' ? { magA: next } : { magB: next };
  });
}

export function resetMagnets() {
  setKutub({ magA: MAG_A0, magB: MAG_B0 });
}

export function cutMore() {
  setKutub((s) => ({ pieces: (s.pieces >= 8 ? 8 : s.pieces * 2) as KutubState['pieces'] }));
  const n = getKutub().pieces;
  logData('kutub', 'Potong magnet', { 'Jumlah potongan': n, 'Kutub tiap potongan': 'U dan S', Keterangan: 'Setiap potongan tetap memiliki kutub U dan S' });
}

export function placeTo(id: string) {
  const p = PLACES.find((q) => q.id === id);
  if (p) setKutub({ place: p.id, lat: p.lat, lon: p.lon });
}

export function setMethod(method: Method) {
  setKutub({ method, dcOn: false, heatOn: false, acOn: false, acPulling: false, autoRub: 0, solenoidX: 0, inducerGap: method === 'induksi' ? 1.4 : getKutub().inducerGap });
}

/* ------------------------------------------------------------- logging --- */

export function markTested(id: MaterialId, reactionDeg: number, stuck: boolean) {
  const s = getKutub();
  if (s.tested.includes(id)) return;
  setKutub({ tested: [...s.tested, id] });
  const m = MATERIALS[id];
  logData('kutub', 'Uji sifat bahan', {
    Bahan: m.name,
    Golongan: CLASS_INFO[m.cls].label,
    Reaksi: stuck ? 'menempel pada magnet' : m.reaction,
    'Simpangan (°)': fmt(reactionDeg, 1),
  });
}

export function logMagnetState() {
  const s = getKutub();
  const d = domainsOf(s.material);
  const net = netMagnetization(d);
  const p = barPoles(net);
  logData('kutub', 'Membuat / menghilangkan magnet', {
    Bahan: BAR_MATERIALS[s.material].name,
    Cara: METHOD_INFO[s.method].name,
    'Kelurusan magnet elementer (%)': Math.round(Math.abs(net) * 100),
    'Kutub kiri': p.left,
    'Kutub kanan': p.right,
    'Klip di ujung kanan': clipsHeld(endMagnetization(d, 'right')),
  });
}

export function logProbe() {
  const s = getKutub();
  const pr = probe(s.lat, s.lon);
  const place = PLACES.find((p) => p.id === s.place);
  logData('kutub', 'Kompas & inklinometer', {
    Lokasi: place && Math.abs(place.lat - s.lat) < 0.01 && Math.abs(place.lon - s.lon) < 0.01 ? place.name : 'Lokasi pilihan',
    'Lintang (°)': fmt(s.lat, 1),
    'Bujur (°)': fmt(s.lon, 1),
    'Deklinasi (°)': fmt(pr.declination, 1),
    'Inklinasi (°)': fmt(pr.inclination, 1),
  });
}

/** PRD m1 JSON snapshot. */
export function m1Snapshot() {
  const s = getKutub();
  const d = domainsOf(s.material);
  const net = netMagnetization(d);
  const poles = barPoles(net);
  const pr = probe(s.lat, s.lon);
  const pole = (p: PoleLabel) => (p === '–' ? null : p);
  return {
    m1_magnetism_earth: {
      material_type: s.material,
      magnetization_method: { gosok: 'menggosok_searah', induksi: 'induksi_magnetik', dc: 'arus_searah', pukul: 'dipukul', panas: 'dipanaskan', ac: 'arus_bolak_balik' }[s.method],
      domain_alignment_pct: Math.round(Math.abs(net) * 100),
      poles: { left: pole(poles.left), right: pole(poles.right) },
      earth_probe: { latitude_deg: +s.lat.toFixed(1), declination_deg: +pr.declination.toFixed(1), inclination_deg: +pr.inclination.toFixed(1) },
    },
  };
}

registerReset('kutub', () => {
  const keep = getKutub().sub;
  kutubStore.set({ ...initial, sub: keep, domains: { besi_lunak: [], baja: [] } });
  resetDomains();
});
