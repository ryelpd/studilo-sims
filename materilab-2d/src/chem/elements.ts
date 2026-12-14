/* ============================================================================
 * Elements and molecule templates for particle views. Colours follow the CPK
 * convention; radii are relative (H small, metals/Cl large). Molecule atoms
 * are given in units of one O-atom radius, centred on (0, 0).
 * ========================================================================== */

export type El = 'H' | 'C' | 'N' | 'O' | 'Na' | 'Cl' | 'Fe' | 'Cu' | 'S';

export const ELEMENTS: Record<El, { name: string; color: string; dark: string; r: number; text: string }> = {
  H: { name: 'Hidrogen', color: '#f8fafc', dark: '#94a3b8', r: 0.62, text: '#334155' },
  C: { name: 'Karbon', color: '#475569', dark: '#0f172a', r: 0.92, text: '#ffffff' },
  N: { name: 'Nitrogen', color: '#3b82f6', dark: '#1e3a8a', r: 0.95, text: '#ffffff' },
  O: { name: 'Oksigen', color: '#ef4444', dark: '#991b1b', r: 1, text: '#ffffff' },
  Na: { name: 'Natrium', color: '#a855f7', dark: '#581c87', r: 1.15, text: '#ffffff' },
  Cl: { name: 'Klorin', color: '#22c55e', dark: '#14532d', r: 1.25, text: '#ffffff' },
  Fe: { name: 'Besi', color: '#ea7a3c', dark: '#7c2d12', r: 1.1, text: '#ffffff' },
  Cu: { name: 'Tembaga', color: '#d97745', dark: '#7c3a12', r: 1.08, text: '#ffffff' },
  S: { name: 'Belerang', color: '#facc15', dark: '#a16207', r: 1.15, text: '#422006' },
};

export type MolId = 'H2' | 'H2O' | 'O2' | 'N2' | 'CO2' | 'Cl2' | 'NaCl' | 'Na' | 'Fe' | 'Cu' | 'C' | 'S' | 'Na+' | 'Cl-' | 'FeS' | 'C2H5OH';

export interface AtomPlace {
  el: El;
  x: number;
  y: number;
  charge?: '+' | '−';
}

export interface MoleculeDef {
  formula: string;
  name: string;
  atoms: AtomPlace[];
}

const a = (el: El, x = 0, y = 0, charge?: '+' | '−'): AtomPlace => ({ el, x, y, charge });

export const MOLECULES: Record<MolId, MoleculeDef> = {
  H2: { formula: 'H₂', name: 'Hidrogen', atoms: [a('H', -0.45), a('H', 0.45)] },
  H2O: { formula: 'H₂O', name: 'Air', atoms: [a('O'), a('H', -0.95, 0.62), a('H', 0.95, 0.62)] },
  O2: { formula: 'O₂', name: 'Oksigen', atoms: [a('O', -0.62), a('O', 0.62)] },
  N2: { formula: 'N₂', name: 'Nitrogen', atoms: [a('N', -0.6), a('N', 0.6)] },
  CO2: { formula: 'CO₂', name: 'Karbon dioksida', atoms: [a('O', -1.35), a('C'), a('O', 1.35)] },
  Cl2: { formula: 'Cl₂', name: 'Klorin', atoms: [a('Cl', -0.8), a('Cl', 0.8)] },
  NaCl: { formula: 'NaCl', name: 'Natrium klorida', atoms: [a('Na', -0.9, 0, '+'), a('Cl', 0.95, 0, '−')] },
  'Na+': { formula: 'Na⁺', name: 'Ion natrium', atoms: [a('Na', 0, 0, '+')] },
  'Cl-': { formula: 'Cl⁻', name: 'Ion klorida', atoms: [a('Cl', 0, 0, '−')] },
  Na: { formula: 'Na', name: 'Natrium', atoms: [a('Na')] },
  Fe: { formula: 'Fe', name: 'Besi', atoms: [a('Fe')] },
  Cu: { formula: 'Cu', name: 'Tembaga', atoms: [a('Cu')] },
  C: { formula: 'C', name: 'Karbon', atoms: [a('C')] },
  S: { formula: 'S', name: 'Belerang', atoms: [a('S')] },
  FeS: { formula: 'FeS', name: 'Besi(II) sulfida', atoms: [a('Fe', -0.75), a('S', 0.8)] },
  C2H5OH: {
    formula: 'C₂H₅OH',
    name: 'Etanol (alkohol)',
    atoms: [a('C', -0.75, 0), a('C', 0.75, 0), a('O', 1.6, -0.7), a('H', 2.35, -0.35), a('H', -1.2, -0.85), a('H', -1.2, 0.85), a('H', -1.55, 0), a('H', 0.75, 0.95), a('H', 0.75, -0.95)],
  },
};

/** Rough radius of a molecule's footprint, in O-radius units. */
export function molRadius(id: MolId): number {
  return Math.max(...MOLECULES[id].atoms.map((p) => Math.hypot(p.x, p.y) + ELEMENTS[p.el].r));
}
