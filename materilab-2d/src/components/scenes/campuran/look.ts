import { MATS, MEDIA, type RGB } from '../../../data/campuran';
import { PROPS, type Cloud, type Medium, type Profile, type MatId } from '../../../math/campuran';

/* Colours of the liquid phases, clouds and sediments (vector fills inside the beaker mask). */

export interface Fill {
  c: RGB;
  a: number;
}

const lerp = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (f: Fill) => `rgba(${f.c[0] | 0},${f.c[1] | 0},${f.c[2] | 0},${f.a.toFixed(3)})`;

/** Colour strength of a dissolved material at `conc` g/100 mL. */
const TINT_K: Partial<Record<MatId, number>> = { sirup: 0.05, kopi: 0.9, gula: 0.004, minyak: 0 };
/** Turbidity per g/100 mL of colloid. */
const COLLOID_K: Partial<Record<MatId, number>> = { susu: 0.16, tepung: 0.9 };
/** Cloud opacity per g/100 mL of suspended coarse material. */
const CLOUD_K: Record<MatId, number> = { garam: 0.03, gula: 0.02, sirup: 0.05, kopi: 0.55, pasir: 0.06, minyak: 0.05, susu: 0.09, tepung: 0.2 };

export function mainFill(medium: Medium, pf: Profile): Fill {
  const m = MEDIA[medium];
  let c: RGB = m.base;
  let a = m.alpha;
  for (const s of pf.solutes) {
    const tint = MATS[s.id].tint;
    const k = TINT_K[s.id] ?? 0;
    if (!tint || !k) continue;
    const t = 1 - Math.exp(-s.conc * k);
    c = lerp(c, tint, Math.min(0.95, t));
    a = 1 - (1 - a) * (1 - t * 0.85);
  }
  for (const s of pf.colloid) {
    const t = 1 - Math.exp(-s.conc * (COLLOID_K[s.id] ?? 0.1));
    c = lerp(c, MATS[s.id].cloud, t);
    a = 1 - (1 - a) * (1 - t * 0.92);
  }
  return { c, a: Math.min(0.97, a) };
}

export function cloudFill(cl: Cloud): Fill {
  const t = 1 - Math.exp(-cl.conc * CLOUD_K[cl.id]);
  return { c: MATS[cl.id].cloud, a: Math.min(0.9, t) };
}

export function layerFill(ids: MatId[]): Fill {
  if (!ids.length) return { c: [255, 255, 255], a: 0 };
  const id = ids[0];
  if (id === 'minyak') return { c: [245, 190, 20], a: 0.85 };
  if (id === 'sirup') return { c: [220, 38, 38], a: 0.85 };
  if (PROPS[id].koloidSendiri) return { c: [238, 236, 224], a: 0.95 };
  return { c: MATS[id].sediment, a: 0.9 };
}

export const sedimentFill = (id: MatId): Fill => ({ c: MATS[id].sediment, a: 1 });

/** 0…1 how opaque / cloudy the main phase is (for the inner shading of turbid liquids) */
export function turbidity(pf: Profile): number {
  let k = 0;
  for (const s of pf.colloid) k += s.conc * (COLLOID_K[s.id] ?? 0.1);
  return 1 - Math.exp(-k);
}
