import React from 'react';
import { getSheet } from '../canvas/art';

/* ============================================================================
 * Ball-and-stick molecules from Nano Banana atom spheres (sheets `atom`,
 * `atom2`). Bonds are drawn as thin rods under the spheres; positions are in
 * units of the atom radius so one molecule scales with `r`.
 *   <Molecule spec={MOLECULES.H2O} cx cy r={12} rotate={30} />
 *   <AtomSprite el="Na" cx cy r={10} label="Na⁺" />
 * ========================================================================== */

export type El = 'H' | 'O' | 'Cl' | 'Mg' | 'C' | 'N' | 'Na' | 'Ca' | 'K' | 'Pb' | 'I' | 'Mn' | 'S' | 'Fe' | 'Cu' | 'Al' | 'Zn' | 'Ag' | 'Br';

/** relative sphere size per element (approx. van der Waals feel) */
export const ATOM_SIZE: Record<El, number> = { H: 0.62, O: 0.9, Cl: 1.08, Mg: 1.15, C: 0.92, N: 0.88, Na: 1.2, Ca: 1.25, K: 1.32, Pb: 1.3, I: 1.25, Mn: 1.12, S: 1.05, Fe: 1.1, Cu: 1.08, Al: 1.1, Zn: 1.08, Ag: 1.15, Br: 1.12 };

export function atomHref(el: El): string | null {
  for (const set of ['atom', 'atom2']) {
    const it = getSheet(set)?.items[el];
    if (it) return `${import.meta.env.BASE_URL}assets/layers/${set}/${it.file}`;
  }
  return null;
}

export const AtomSprite: React.FC<{ el: El; cx: number; cy: number; r: number; label?: string | boolean; opacity?: number }> = ({ el, cx, cy, r, label, opacity = 1 }) => {
  const href = atomHref(el);
  const rr = r * ATOM_SIZE[el];
  const text = label === true ? el : label;
  return (
    <g opacity={opacity}>
      {href ? <image href={href} x={cx - rr} y={cy - rr} width={rr * 2} height={rr * 2} /> : <circle cx={cx} cy={cy} r={rr} fill="#cbd5e1" />}
      {text && (
        <text x={cx} y={cy + rr * 0.32} textAnchor="middle" fontSize={Math.max(8, rr * 0.9)} fontWeight={800} fill={el === 'H' || el === 'Ag' || el === 'Mg' || el === 'S' || el === 'Al' || el === 'Zn' ? '#0f172a' : '#ffffff'} style={{ paintOrder: 'stroke' }} stroke={el === 'H' || el === 'Ag' || el === 'Mg' || el === 'S' || el === 'Al' || el === 'Zn' ? '#ffffff' : '#0f172a'} strokeWidth={rr * 0.12}>
          {text}
        </text>
      )}
    </g>
  );
};

export interface MolSpec {
  /** atoms: element + position in radius units */
  atoms: Array<{ el: El; x: number; y: number }>;
  /** bonds by atom index; order 2 = double bond */
  bonds?: Array<[number, number, (1 | 2)?]>;
}

export const Molecule: React.FC<{ spec: MolSpec; cx: number; cy: number; r: number; rotate?: number; labels?: boolean; opacity?: number; bondColor?: string }> = ({ spec, cx, cy, r, rotate = 0, labels, opacity = 1, bondColor = '#475569' }) => {
  const rad = (rotate * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const pts = spec.atoms.map((a) => ({ ...a, X: cx + (a.x * c - a.y * s) * r, Y: cy + (a.x * s + a.y * c) * r }));
  return (
    <g opacity={opacity}>
      {spec.bonds?.map(([i, j, o = 1], k) => {
        const A = pts[i];
        const B = pts[j];
        const dx = B.X - A.X;
        const dy = B.Y - A.Y;
        const L = Math.hypot(dx, dy) || 1;
        const nx = (-dy / L) * r * 0.16;
        const ny = (dx / L) * r * 0.16;
        const offs = o === 2 ? [-1, 1] : [0];
        return offs.map((f) => <line key={`${k}${f}`} x1={A.X + nx * f} y1={A.Y + ny * f} x2={B.X + nx * f} y2={B.Y + ny * f} stroke={bondColor} strokeWidth={r * 0.2} strokeLinecap="round" />);
      })}
      {pts
        .map((p, i) => ({ p, i }))
        .sort((u, v) => ATOM_SIZE[u.p.el] - ATOM_SIZE[v.p.el])
        .map(({ p, i }) => (
          <AtomSprite key={i} el={p.el} cx={p.X} cy={p.Y} r={r} label={labels ? true : undefined} />
        ))}
    </g>
  );
};

const a = (el: El, x: number, y: number) => ({ el, x, y });

/** A small library of common molecules / formula units used across modules. */
export const MOLECULES: Record<string, MolSpec> = {
  H2: { atoms: [a('H', -0.55, 0), a('H', 0.55, 0)], bonds: [[0, 1]] },
  O2: { atoms: [a('O', -0.8, 0), a('O', 0.8, 0)], bonds: [[0, 1, 2]] },
  Cl2: { atoms: [a('Cl', -0.95, 0), a('Cl', 0.95, 0)], bonds: [[0, 1]] },
  H2O: { atoms: [a('O', 0, 0), a('H', -0.95, 0.75), a('H', 0.95, 0.75)], bonds: [[0, 1], [0, 2]] },
  HCl: { atoms: [a('H', -0.95, 0), a('Cl', 0.55, 0)], bonds: [[0, 1]] },
  CO2: { atoms: [a('O', -1.6, 0), a('C', 0, 0), a('O', 1.6, 0)], bonds: [[0, 1, 2], [1, 2, 2]] },
  NaOH: { atoms: [a('Na', -1.3, 0), a('O', 0.45, 0), a('H', 1.4, 0.6)], bonds: [[1, 2]] },
  NaCl: { atoms: [a('Na', -1.1, 0), a('Cl', 1.1, 0)] },
  MgCl2: { atoms: [a('Cl', -2.1, 0), a('Mg', 0, 0), a('Cl', 2.1, 0)] },
  CaO: { atoms: [a('Ca', -1.05, 0), a('O', 1.05, 0)] },
  'Ca(OH)2': { atoms: [a('O', -1.9, 0), a('Ca', 0, 0), a('O', 1.9, 0), a('H', -2.8, -0.6), a('H', 2.8, -0.6)], bonds: [[0, 3], [2, 4]] },
  H2O2: { atoms: [a('O', -0.8, 0), a('O', 0.8, 0), a('H', -1.5, -0.8), a('H', 1.5, 0.8)], bonds: [[0, 1], [0, 2], [1, 3]] },
  KI: { atoms: [a('K', -1.25, 0), a('I', 1.25, 0)] },
  PbI2: { atoms: [a('I', -2.3, 0), a('Pb', 0, 0), a('I', 2.3, 0)] },
  CaCO3: { atoms: [a('Ca', -2.3, 0), a('C', 0.3, 0), a('O', 0.3, -1.5), a('O', 1.6, 0.8), a('O', -1.0, 0.8)], bonds: [[1, 2, 2], [1, 3], [1, 4]] },
  CaCl2: { atoms: [a('Cl', -2.2, 0), a('Ca', 0, 0), a('Cl', 2.2, 0)] },
  NH3: { atoms: [a('N', 0, 0), a('H', -0.95, 0.6), a('H', 0.95, 0.6), a('H', 0, -1.05)], bonds: [[0, 1], [0, 2], [0, 3]] },
};
