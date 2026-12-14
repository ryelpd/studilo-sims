import { PAIR_COLORS } from '../../canvas/notation';
import { ElemKey, PresetId, PRESETS, isSide } from '../../../math/syarat';

/* Notation style of each locked element: colour + number of ticks / arcs. */

export interface ElemStyle {
  color: string;
  count: number;
}

export const SLATE = '#64748b';
export const BAD = '#dc2626';
export const OK = '#16a34a';
export const TRACK = '#0d9488';
export const TARGET = '#7c3aed';

export function lockStyles(id: PresetId): Partial<Record<ElemKey, ElemStyle>> {
  const out: Partial<Record<ElemKey, ElemStyle>> = {};
  let sides = 0;
  let angles = 0;
  PRESETS[id].locked.forEach((k, i) => {
    const count = isSide(k) ? ++sides : ++angles;
    out[k] = { color: PAIR_COLORS[i % PAIR_COLORS.length], count };
  });
  return out;
}

/** Elements that are not locked but follow automatically (shown grey). */
export function derivedElems(id: PresetId): ElemKey[] {
  return id === 'aas' ? ['gamma'] : [];
}
