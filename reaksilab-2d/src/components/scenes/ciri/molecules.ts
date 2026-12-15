import { ATOM_SIZE, MOLECULES, type El, type MolSpec } from '../../kit/Molecule';

/* Molecule specs for Modul 1 (on top of the shared MOLECULES library). */

const a = (el: El, x: number, y: number) => ({ el, x, y });

/** NO₃ group around N at (x, y); returns atoms + bonds offset by `base` */
function no3(x: number, y: number, base: number, two = false): Pick<MolSpec, 'atoms' | 'bonds'> {
  const atoms = two ? [a('N', x, y), a('O', x, y - 1.25), a('O', x + 1.1, y + 0.65)] : [a('N', x, y), a('O', x, y - 1.25), a('O', x - 1.1, y + 0.65), a('O', x + 1.1, y + 0.65)];
  const bonds: Array<[number, number, (1 | 2)?]> = two
    ? [
        [base, base + 1, 2],
        [base, base + 2],
      ]
    : [
        [base, base + 1, 2],
        [base, base + 2],
        [base, base + 3],
      ];
  return { atoms, bonds };
}

function join(parts: Array<Pick<MolSpec, 'atoms' | 'bonds'>>): MolSpec {
  return { atoms: parts.flatMap((p) => p.atoms), bonds: parts.flatMap((p) => p.bonds ?? []) };
}

const g1 = no3(-3.3, 0.5, 1);
const g2 = no3(3.3, 0.5, 5);
const n1 = no3(-3.0, 0.5, 1, true);
const n2 = no3(3.0, 0.5, 4, true);

export const M1_MOLECULES: Record<string, MolSpec> = {
  ...MOLECULES,
  Mg: { atoms: [a('Mg', 0, 0)] },
  CH4: {
    atoms: [a('C', 0, 0), a('H', -1.15, -0.75), a('H', 1.15, -0.75), a('H', -1.0, 1.0), a('H', 1.0, 1.0)],
    bonds: [
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
    ],
  },
  KNO3: join([{ atoms: [a('K', -2.6, 0.2)] }, no3(0.7, 0.2, 1)]),
  KNO2: join([{ atoms: [a('K', -2.4, 0.2)] }, no3(0.7, 0.2, 1, true)]),
  'Pb(NO3)2': join([{ atoms: [a('Pb', 0, 0.3)] }, g1, g2]),
  'Pb(NO2)2': join([{ atoms: [a('Pb', 0, 0.3)] }, n1, n2]),
  O3: {
    atoms: [a('O', -1.3, 0.5), a('O', 0, -0.25), a('O', 1.3, 0.5)],
    bonds: [
      [0, 1, 2],
      [1, 2],
    ],
  },
  CO: { atoms: [a('C', -0.8, 0), a('O', 0.8, 0)], bonds: [[0, 1, 2]] },
  KI3: {
    atoms: [a('K', 0, -2.4), a('I', -2.4, 0.5), a('I', 0, 0.5), a('I', 2.4, 0.5)],
    bonds: [
      [1, 2],
      [2, 3],
    ],
  },
  CaO2: { atoms: [a('Ca', -1.4, 0), a('O', 0.8, -0.8), a('O', 0.8, 0.8)], bonds: [[1, 2]] },
  PbI4: { atoms: [a('Pb', 0, 0), a('I', -2.4, 0), a('I', 2.4, 0), a('I', 0, -2.4), a('I', 0, 2.4)] },
};

/** bounding box of a spec in radius units (including the sphere radii) */
export function specExtent(spec: MolSpec) {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const at of spec.atoms) {
    const r = ATOM_SIZE[at.el];
    x0 = Math.min(x0, at.x - r);
    x1 = Math.max(x1, at.x + r);
    y0 = Math.min(y0, at.y - r);
    y1 = Math.max(y1, at.y + r);
  }
  return { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}
