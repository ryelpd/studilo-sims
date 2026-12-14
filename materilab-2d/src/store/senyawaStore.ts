import { createStore } from './createStore';
import { registerReset } from './uiStore';
import { addObservation } from './recordsStore';
import type { El } from '../chem/elements';
import { COMPOUNDS, COMPOUND_BY_ID, CO2_RANGE, type CompoundId } from '../data/senyawa';
import { buildMolecule, co2Level, compositionOf, formulaUnicode, simplestRatio } from '../math/senyawa';
import { ELEMENTS } from '../chem/elements';

/* ============================================================================
 * Modul 2 state: selected compound, explode ("Urai") / assemble ("Rakit"),
 * highlighted element and the CO₂ level of the cause–effect slider.
 * ========================================================================== */

export interface SenyawaState {
  sel: CompoundId;
  /** true = atoms split into the sorting tray */
  exploded: boolean;
  /** element highlighted in the model (null = all) */
  hiEl: El | null;
  /** atmospheric CO₂ (ppm) for the CO₂ impact card */
  co2ppm: number;
  /** last "Catat ke Tabel" time, for the dock's feedback */
  savedAt: number;
}

const initial: SenyawaState = { sel: 'air', exploded: false, hiEl: null, co2ppm: CO2_RANGE.preindustri, savedAt: 0 };

export const senyawaStore = createStore<SenyawaState>(initial, 'materilab2d_senyawa_v1', (s) => ({ sel: s.sel, co2ppm: s.co2ppm }));
export const useSenyawa = senyawaStore.use;
export const setSenyawa = senyawaStore.set;
export const getSenyawa = senyawaStore.get;

registerReset('senyawa', () => senyawaStore.set({ ...initial }));

export function selectCompound(id: CompoundId) {
  setSenyawa({ sel: id, hiEl: null });
}

export function stepCompound(d: number) {
  const i = COMPOUNDS.findIndex((c) => c.id === getSenyawa().sel);
  const n = COMPOUNDS.length;
  selectCompound(COMPOUNDS[(i + d + n) % n].id);
}

export function toggleExplode() {
  setSenyawa((s) => ({ exploded: !s.exploded }));
}

export function toggleHighlight(el: El) {
  setSenyawa((s) => ({ hiEl: s.hiEl === el ? null : el }));
}

/** Atom counts of a compound in its display order. */
export function compositionList(id: CompoundId): Array<{ el: El; n: number }> {
  const c = COMPOUND_BY_ID[id];
  const comp = compositionOf(buildMolecule(c.structure));
  return c.order.map((el) => ({ el, n: comp[el] ?? 0 }));
}

/** "2 atom H + 1 atom O" */
export function compositionText(id: CompoundId): string {
  return compositionList(id)
    .map((r) => `${r.n} atom ${r.el} (${ELEMENTS[r.el].name})`)
    .join(' + ');
}

/** "C : H : O = 2 : 4 : 2 (paling sederhana 1 : 2 : 1)" */
export function ratioString(id: CompoundId): string {
  const list = compositionList(id);
  const raw = list.map((r) => r.n);
  const simple = simplestRatio(raw);
  const base = `${list.map((r) => r.el).join(' : ')} = ${raw.join(' : ')}`;
  return simple.join() === raw.join() ? base : `${base} (paling sederhana ${simple.join(' : ')})`;
}

export function recordCompound() {
  const s = getSenyawa();
  const c = COMPOUND_BY_ID[s.sel];
  const list = compositionList(s.sel);
  const ratioText = ratioString(s.sel);
  const co2Note = c.id === 'co2' ? ` · Kadar CO₂ dicoba: ${s.co2ppm} ppm (${co2Level(s.co2ppm)})` : '';
  addObservation({
    module: 'senyawa',
    sample: `${c.name} (${formulaUnicode(c.formula)}) — ${c.item.toLowerCase()}`,
    kind: 'Senyawa',
    test: 'Bedah molekul & analisis kegunaan',
    result: `Tersusun atas ${list.map((r) => `${r.n} atom ${r.el}`).join(' + ')}; perbandingan tetap ${ratioText}`,
    verdict: c.bondType === 'ion' ? 'Senyawa ion' : 'Senyawa kovalen (molekul)',
    note: `Manusia: ${c.ringkas.manusia}. Lingkungan: ${c.ringkas.lingkungan}.${co2Note}`,
  });
  setSenyawa({ savedAt: Date.now() });
}
