import React from 'react';
import { ELEMENTS, MOLECULES, type El, type MolId } from './elements';

/* ============================================================================
 * Atom / molecule glyphs (shaded spheres) for the particle lens and molecule
 * tables. <ChemDefs/> must be rendered once inside the SVG (Stage does it).
 * ========================================================================== */

export const ChemDefs: React.FC = () => (
  <>
    {(Object.keys(ELEMENTS) as El[]).map((el) => (
      <radialGradient key={el} id={`atom-${el}`} cx="0.35" cy="0.32" r="0.75">
        <stop offset="0" stopColor="#ffffff" stopOpacity={0.95} />
        <stop offset="0.28" stopColor={ELEMENTS[el].color} />
        <stop offset="1" stopColor={ELEMENTS[el].dark} />
      </radialGradient>
    ))}
  </>
);

/** One atom of element `el` with radius r (world units). */
export const Atom: React.FC<{ el: El; x: number; y: number; r: number; label?: boolean; charge?: '+' | '−'; opacity?: number }> = ({ el, x, y, r, label, charge, opacity = 1 }) => {
  const e = ELEMENTS[el];
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={r} fill={`url(#atom-${el})`} stroke={e.dark} strokeWidth={Math.max(0.6, r * 0.08)} />
      {label && r >= 7 && (
        <text x={x} y={y + r * 0.36} fontSize={r * 0.95} fontWeight={800} fill={e.text} textAnchor="middle" pointerEvents="none">
          {el}
        </text>
      )}
      {charge && r >= 5 && (
        <text x={x + r * 0.7} y={y - r * 0.5} fontSize={r * 0.9} fontWeight={900} fill={e.dark} textAnchor="middle" pointerEvents="none">
          {charge}
        </text>
      )}
    </g>
  );
};

/**
 * A molecule glyph. `size` is the world radius of one O atom; `angle` in degrees.
 * Atoms are drawn back-to-front by y so overlaps read as 3D.
 */
export const Molecule: React.FC<{ id: MolId; x: number; y: number; size: number; angle?: number; label?: boolean; opacity?: number }> = ({ id, x, y, size, angle = 0, label, opacity = 1 }) => {
  const def = MOLECULES[id];
  const c = Math.cos((angle * Math.PI) / 180);
  const s = Math.sin((angle * Math.PI) / 180);
  const atoms = def.atoms
    .map((p) => ({ ...p, wx: x + (p.x * c - p.y * s) * size, wy: y + (p.x * s + p.y * c) * size }))
    .sort((p, q) => ELEMENTS[p.el].r - ELEMENTS[q.el].r === 0 ? p.wy - q.wy : ELEMENTS[q.el].r - ELEMENTS[p.el].r);
  return (
    <g opacity={opacity} pointerEvents="none">
      {atoms.map((p, i) => (
        <Atom key={i} el={p.el} x={p.wx} y={p.wy} r={ELEMENTS[p.el].r * size} label={label} charge={p.charge} />
      ))}
    </g>
  );
};
