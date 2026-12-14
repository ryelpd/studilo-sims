import React, { useMemo } from 'react';
import { Molecule } from './Molecule';
import { molRadius, type MolId } from './elements';

/* ============================================================================
 * Lensa Partikel — a circular micro-view of atoms/molecules.
 *
 * Motion is a pure function of time (no stored physics), so it is cheap and
 * deterministic: solids vibrate on a lattice, liquids wander in their cell,
 * gases and dissolved particles fly and bounce, settled grains rest on the
 * floor, floating layers stay on top, suspensions move as clumps.
 * Each species may be confined to a vertical band `region` (0 = top, 1 = bottom).
 * ========================================================================== */

export type LensPhase = 'solid' | 'liquid' | 'gas' | 'dissolved' | 'settled' | 'float' | 'clump';

export interface LensSpecies {
  mol: MolId;
  count: number;
  phase: LensPhase;
  /** vertical band inside the lens, fractions of the diameter */
  region?: [number, number];
  /** O-atom radius in world units (default: from the lens radius) */
  size?: number;
  /** draw element symbols on the atoms */
  label?: boolean;
  opacity?: number;
  /**
   * Solid/settled only: a second particle sharing the lattice.
   * grain 0 → strict alternation (a compound lattice, e.g. Na⁺/Cl⁻, FeS);
   * grain > 0 → separate patches of about `grain` cells (a mixture of grains, e.g. Fe + S),
   * `frac` = share of cells given to `alt`.
   */
  mix?: { alt: MolId; frac: number; grain?: number; hide?: number };
}

export interface MicroLensProps {
  x: number;
  y: number;
  r: number;
  species: LensSpecies[];
  /** seconds */
  t: number;
  /** motion multiplier (temperature, stirring) */
  speed?: number;
  /** background tint inside the lens (e.g. liquid colour) */
  fill?: string;
  /** optional bands painted behind particles: [y0, y1, colour] fractions */
  bands?: Array<[number, number, string]>;
  title?: string;
  ringColor?: string;
  id: string;
}

const DEFAULT_REGION: Record<LensPhase, [number, number]> = {
  solid: [0.1, 0.92],
  liquid: [0.06, 0.94],
  gas: [0.04, 0.96],
  dissolved: [0.06, 0.94],
  settled: [0.7, 0.95],
  float: [0.05, 0.3],
  clump: [0.1, 0.9],
};

/** deterministic pseudo-random in [0, 1) */
function rand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
const tri = (v: number) => {
  const m = ((v % 2) + 2) % 2;
  return m < 1 ? m : 2 - m;
};

interface Slot {
  bx: number;
  by: number;
  /** use the species' `mix.alt` particle in this cell */
  alt?: boolean;
  /** per-cell key in [0, 1): alt cells below `mix.hide` are removed (e.g. pulled out by a magnet) */
  key?: number;
  ph: number;
  vx: number;
  vy: number;
  ang: number;
}

function slotsFor(sp: LensSpecies, si: number, r: number, size: number): Slot[] {
  const [y0, y1] = sp.region ?? DEFAULT_REGION[sp.phase];
  const top = -r + 2 * r * y0;
  const bot = -r + 2 * r * y1;
  const pitch = size * molRadius(sp.mol) * (sp.phase === 'solid' || sp.phase === 'settled' ? 2.05 : 2.4);
  const out: Slot[] = [];
  if (sp.phase === 'solid' || sp.phase === 'settled') {
    // hexagonal lattice filling the band from the bottom up, inside the circle
    const cells: Array<[number, number, number, number]> = [];
    const compound = sp.mix && !sp.mix.grain;
    // a compound lattice is square so neighbours alternate cleanly
    const rowStep = compound ? pitch : pitch * 0.87;
    for (let row = 0; ; row++) {
      const yy = bot - pitch * 0.55 - row * rowStep;
      if (yy < top + pitch * 0.4) break;
      const half = Math.sqrt(Math.max(0, r * r - yy * yy)) - pitch * 0.55;
      const x0 = compound ? -Math.floor(half / pitch) * pitch : -half + ((row % 2) * pitch) / 2;
      for (let xx = x0; xx <= half; xx += pitch) cells.push([xx, yy, row, Math.round(xx / pitch)]);
    }
    cells.sort((p, q) => q[1] - p[1] || Math.abs(p[0]) - Math.abs(q[0]));
    for (let k = 0; k < Math.min(sp.count, cells.length); k++) {
      const [cx, cy, row, col] = cells[k];
      let alt = false;
      if (sp.mix) {
        if (!sp.mix.grain) alt = (row + col) % 2 === 1;
        else {
          const g = pitch * sp.mix.grain;
          alt = rand(Math.floor(cx / g + 50) * 17.1 + Math.floor(cy / g + 50) * 5.3 + si) < sp.mix.frac;
        }
      }
      out.push({ bx: cx, by: cy, alt, key: rand(k * 3.7 + si * 11.3), ph: rand(si * 97 + k) * 6.28, vx: 0, vy: 0, ang: sp.phase === 'solid' ? 0 : rand(si * 13 + k) * 360 });
    }
    return out;
  }
  for (let k = 0; k < sp.count; k++) {
    const u = rand(si * 1000 + k * 7.3);
    const v = rand(si * 2000 + k * 3.1);
    const yy = top + (bot - top) * v;
    const half = Math.sqrt(Math.max(0, r * r - yy * yy)) * 0.92;
    out.push({
      bx: -half + 2 * half * u,
      by: yy,
      ph: rand(si * 31 + k) * 6.28,
      vx: (rand(si * 41 + k) - 0.5) * 2,
      vy: (rand(si * 53 + k) - 0.5) * 2,
      ang: rand(si * 61 + k) * 360,
    });
  }
  return out;
}

export const MicroLens: React.FC<MicroLensProps> = ({ x, y, r, species, t, speed = 1, fill = '#f8fafc', bands, title, ringColor = '#0f766e', id }) => {
  const sizes = species.map((sp) => sp.size ?? r * 0.055);
  const slots = useMemo(() => species.map((sp, i) => slotsFor(sp, i, r, sizes[i])), [JSON.stringify(species.map((s) => [s.mol, s.count, s.phase, s.region, s.size, s.mix])), r]); // eslint-disable-line react-hooks/exhaustive-deps
  const clip = `lens-${id}`;
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <circle cx={x} cy={y} r={r} />
        </clipPath>
      </defs>
      <circle cx={x} cy={y} r={r + 10} fill="#fff" filter="url(#card-shadow)" />
      <g clipPath={`url(#${clip})`}>
        <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill={fill} />
        {bands?.map(([b0, b1, c], i) => (
          <rect key={i} x={x - r} y={y - r + 2 * r * b0} width={2 * r} height={2 * r * (b1 - b0)} fill={c} />
        ))}
        {species.map((sp, si) => {
          const size = sizes[si];
          const [y0, y1] = sp.region ?? DEFAULT_REGION[sp.phase];
          const top = -r + 2 * r * y0;
          const bot = -r + 2 * r * y1;
          const m = size * molRadius(sp.mol);
          return slots[si].map((s, k) => {
            let px = s.bx;
            let py = s.by;
            let ang = s.ang;
            const tt = t * speed;
            switch (sp.phase) {
              case 'solid':
              case 'settled': {
                const amp = size * (sp.phase === 'solid' ? 0.12 : 0.08) * Math.min(2.5, speed);
                px += Math.sin(tt * 9 + s.ph) * amp;
                py += Math.cos(tt * 11 + s.ph * 1.3) * amp;
                break;
              }
              case 'liquid':
              case 'float': {
                px += Math.sin(tt * 0.9 + s.ph) * size * 2.2 + Math.sin(tt * 2.3 + s.ph * 2) * size * 0.6;
                py += Math.cos(tt * 0.8 + s.ph * 1.7) * size * 1.4;
                ang += tt * 40 * s.vx;
                break;
              }
              case 'clump': {
                const cx = s.bx * 0.4 + Math.sin(tt * 0.25 + Math.floor(k / 6)) * r * 0.25;
                const cy = s.by * 0.4 + Math.cos(tt * 0.2 + Math.floor(k / 6) * 1.7) * r * 0.2;
                const kk = k % 6;
                px = cx + Math.cos(kk * 1.05) * m * 1.7 * (kk ? 1 : 0);
                py = cy + Math.sin(kk * 1.05) * m * 1.7 * (kk ? 1 : 0);
                break;
              }
              case 'gas':
              case 'dissolved': {
                const v = (sp.phase === 'gas' ? 0.32 : 0.09) * r;
                const w = 2 * r - 2 * m;
                const h = Math.max(1, bot - top - 2 * m);
                px = -r + m + w * tri((s.bx + r) / w + (tt * v * s.vx) / w);
                py = top + m + h * tri((s.by - top) / h + (tt * v * s.vy) / h);
                ang += tt * 90 * s.vy;
                break;
              }
            }
            if (s.alt && sp.mix?.hide && (s.key ?? 1) < sp.mix.hide) return null;
            return <Molecule key={`${si}-${k}`} id={s.alt && sp.mix ? sp.mix.alt : sp.mol} x={x + px} y={y + py} size={size} angle={ang} label={sp.label} opacity={sp.opacity} />;
          });
        })}
        {/* glass glare */}
        <ellipse cx={x - r * 0.42} cy={y - r * 0.5} rx={r * 0.32} ry={r * 0.14} fill="#fff" opacity={0.35} transform={`rotate(-35 ${x - r * 0.42} ${y - r * 0.5})`} />
      </g>
      <circle cx={x} cy={y} r={r} fill="none" stroke={ringColor} strokeWidth={6} />
      <circle cx={x} cy={y} r={r + 7} fill="none" stroke="#e2e8f0" strokeWidth={3} />
      {title && (
        <g>
          <rect x={x - title.length * 4.6 - 14} y={y - r - 26} width={title.length * 9.2 + 28} height={30} rx={15} fill={ringColor} />
          <text x={x} y={y - r - 5} fontSize={16} fontWeight={800} fill="#fff" textAnchor="middle">
            {title}
          </text>
        </g>
      )}
    </g>
  );
};
