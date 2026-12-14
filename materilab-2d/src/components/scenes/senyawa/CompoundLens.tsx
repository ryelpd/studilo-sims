import React, { useMemo, useRef, useState } from 'react';
import { Atom } from '../../../chem/Molecule';
import { ELEMENTS } from '../../../chem/elements';
import { useFrame } from '../../canvas/Stage';
import { COMPOUND_BY_ID, type Compound, type CompoundId } from '../../../data/senyawa';
import { buildMolecule, type StructureDef } from '../../../math/senyawa';

/* ============================================================================
 * Lensa Partikel for Modul 2 — same look as the shared MicroLens, but it can
 * show this module's own particles (sucrose, HCO₃⁻, acetic acid) and a true
 * alternating ionic lattice for NaCl / NaHCO₃. Each particle kind is drawn
 * once in <defs> and placed with <use>, so the frame cost stays low.
 * ========================================================================== */

type GlyphId = CompoundId | 'hco3' | 'na' | 'cl';

/** compact (space-filling-ish) glyph scale: positions × POS_K, radius × RAD_K (bond units) */
const POS_K = 0.82;
const RAD_K = 0.5;

const HCO3: StructureDef = (() => {
  const s = COMPOUND_BY_ID.sodakue.structure;
  return { atoms: s.atoms.slice(0, 4).map((a) => ({ ...a })), bonds: s.bonds.slice(0, 3) };
})();

const Glyph: React.FC<{ def: StructureDef; u: number }> = ({ def, u }) => {
  const m = buildMolecule(def);
  const cx = (m.box.x0 + m.box.x1) / 2;
  const cy = (m.box.y0 + m.box.y1) / 2;
  const atoms = m.atoms.map((a) => ({ ...a, x: (a.x - cx) * POS_K * u, y: (a.y - cy) * POS_K * u })).sort((p, q) => ELEMENTS[q.el].r - ELEMENTS[p.el].r);
  return (
    <>
      {atoms.map((a, i) => (
        <Atom key={i} el={a.el} x={a.x} y={a.y} r={ELEMENTS[a.el].r * RAD_K * u} label={ELEMENTS[a.el].r * RAD_K * u >= 7} charge={u >= 12 ? a.charge : undefined} />
      ))}
    </>
  );
};

interface Particle {
  g: GlyphId;
  x: number;
  y: number;
  ph: number;
  vx: number;
  vy: number;
  ang: number;
  spin: number;
  halo?: boolean;
}

function rnd(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
const tri = (v: number) => {
  const m = ((v % 2) + 2) % 2;
  return m < 1 ? m : 2 - m;
};

interface LensPlan {
  fill: string;
  glyphs: Array<{ id: GlyphId; def: StructureDef; u: number; ionR?: number }>;
  particles: Particle[];
  motion: 'liquid' | 'gas' | 'lattice';
  fps: number;
}

function planFor(c: Compound, r: number): LensPlan {
  const scatter = (g: GlyphId, n: number, seed: number, halo = false): Particle[] =>
    Array.from({ length: n }, (_, k) => {
      const a = rnd(seed + k * 7.31) * Math.PI * 2;
      const d = Math.sqrt(rnd(seed + k * 3.17)) * r * 0.86;
      return { g, x: Math.cos(a) * d, y: Math.sin(a) * d, ph: rnd(seed + k) * 6.28, vx: rnd(seed + k * 1.9) - 0.5, vy: rnd(seed + k * 2.3) - 0.5, ang: rnd(seed + k * 5.1) * 360, spin: rnd(seed + k * 4.4) - 0.5, halo };
    });
  const lattice = (pitchX: number, pitchY: number, pick: (i: number, j: number) => GlyphId): Particle[] => {
    const out: Particle[] = [];
    const nx = Math.ceil(r / pitchX) + 1;
    const ny = Math.ceil(r / pitchY) + 1;
    for (let j = -ny; j <= ny; j++)
      for (let i = -nx; i <= nx; i++) {
        const x = i * pitchX;
        const y = j * pitchY;
        if (Math.hypot(x, y) > r + Math.max(pitchX, pitchY) * 0.6) continue;
        out.push({ g: pick(i, j), x, y, ph: rnd(i * 31 + j * 17) * 6.28, vx: 0, vy: 0, ang: 0, spin: 0 });
      }
    return out;
  };
  const water = { id: 'air' as GlyphId, def: COMPOUND_BY_ID.air.structure, u: 16 };
  switch (c.lens.mode) {
    case 'liquid':
      return { fill: '#e0f2fe', glyphs: [water], particles: scatter('air', 22, 11), motion: 'liquid', fps: 40 };
    case 'gas':
      return { fill: '#f8fafc', glyphs: [{ id: 'co2', def: c.structure, u: 15 }], particles: scatter('co2', 10, 23), motion: 'gas', fps: 50 };
    case 'solution':
      return {
        fill: '#fefce8',
        glyphs: [water, { id: 'cuka', def: c.structure, u: 15 }],
        particles: [...scatter('air', 17, 41), ...scatter('cuka', 3, 77, true)],
        motion: 'liquid',
        fps: 40,
      };
    case 'crystal':
      return {
        fill: '#f8fafc',
        glyphs: [{ id: 'gula', def: c.structure, u: 11 }],
        particles: lattice(86, 68, () => 'gula'),
        motion: 'lattice',
        fps: 20,
      };
    case 'ionic':
    default:
      if (c.id === 'sodakue')
        return {
          fill: '#fff7ed',
          glyphs: [
            { id: 'na', def: { atoms: [{ el: 'Na', x: 0, y: 0, charge: '+' }], bonds: [] }, u: 0, ionR: 12 },
            { id: 'hco3', def: HCO3, u: 12 },
          ],
          particles: lattice(50, 50, (i, j) => ((i + j) % 2 === 0 ? 'hco3' : 'na')),
          motion: 'lattice',
          fps: 24,
        };
      return {
        fill: '#f1f5f9',
        glyphs: [
          { id: 'na', def: { atoms: [{ el: 'Na', x: 0, y: 0, charge: '+' }], bonds: [] }, u: 0, ionR: 12 },
          { id: 'cl', def: { atoms: [{ el: 'Cl', x: 0, y: 0, charge: '−' }], bonds: [] }, u: 0, ionR: 17.5 },
        ],
        particles: lattice(36, 36, (i, j) => ((i + j) % 2 === 0 ? 'cl' : 'na')),
        motion: 'lattice',
        fps: 24,
      };
  }
}

export const CompoundLens: React.FC<{ c: Compound; x: number; y: number; r: number }> = ({ c, x, y, r }) => {
  const plan = useMemo(() => planFor(c, r), [c, r]);
  const [t, setT] = useState(0);
  const acc = useRef(0);
  const clock = useRef(0);
  useFrame((dt) => {
    clock.current += dt;
    acc.current += dt;
    if (acc.current >= 1 / plan.fps) {
      acc.current = 0;
      setT(clock.current);
    }
  });
  const pre = `snw-${c.id}`;
  const clip = `${pre}-clip`;
  const glyphDefs = useMemo(
    () =>
      plan.glyphs.map((g) => (
        <g key={g.id} id={`${pre}-${g.id}`}>
          {g.ionR ? <Atom el={g.def.atoms[0].el} x={0} y={0} r={g.ionR} label charge={g.def.atoms[0].charge} /> : <Glyph def={g.def} u={g.u} />}
        </g>
      )),
    [plan, pre],
  );
  return (
    <g pointerEvents="none">
      <defs>
        <clipPath id={clip}>
          <circle cx={x} cy={y} r={r} />
        </clipPath>
        {glyphDefs}
      </defs>
      <circle cx={x} cy={y} r={r + 10} fill="#fff" filter="url(#card-shadow)" />
      <g clipPath={`url(#${clip})`}>
        <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill={plan.fill} />
        {plan.particles.map((p, k) => {
          let px = p.x;
          let py = p.y;
          let ang = p.ang;
          if (plan.motion === 'lattice') {
            px += Math.sin(t * 9 + p.ph) * 1.4;
            py += Math.cos(t * 11 + p.ph * 1.3) * 1.4;
          } else if (plan.motion === 'liquid') {
            px += Math.sin(t * 0.8 + p.ph) * 22 * (0.6 + Math.abs(p.vx)) + Math.sin(t * 2.1 + p.ph * 2) * 4;
            py += Math.cos(t * 0.7 + p.ph * 1.7) * 14 * (0.6 + Math.abs(p.vy));
            ang += t * 50 * p.spin;
          } else {
            const w = 2 * r * 0.84;
            px = -w / 2 + w * tri((p.x + w / 2) / w + (t * 0.45 * r * p.vx * 2) / w);
            py = -w / 2 + w * tri((p.y + w / 2) / w + (t * 0.45 * r * p.vy * 2) / w);
            ang += t * 120 * p.spin;
          }
          return (
            <g key={k}>
              {p.halo && <circle cx={x + px} cy={y + py} r={34} fill="#fde68a" opacity={0.55} stroke="#d97706" strokeWidth={2} strokeDasharray="5 4" />}
              <use href={`#${pre}-${p.g}`} transform={`translate(${x + px} ${y + py}) rotate(${ang})`} />
            </g>
          );
        })}
        <ellipse cx={x - r * 0.42} cy={y - r * 0.5} rx={r * 0.32} ry={r * 0.14} fill="#fff" opacity={0.35} transform={`rotate(-35 ${x - r * 0.42} ${y - r * 0.5})`} />
      </g>
      <circle cx={x} cy={y} r={r} fill="none" stroke="#0f766e" strokeWidth={6} />
      <circle cx={x} cy={y} r={r + 7} fill="none" stroke="#e2e8f0" strokeWidth={3} />
    </g>
  );
};
