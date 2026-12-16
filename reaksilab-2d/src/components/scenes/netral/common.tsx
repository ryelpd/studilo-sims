import React from 'react';
import { SvgFormula } from '../../chem/Formula';
import { AtomSprite, Molecule, type El, type MolSpec } from '../../kit/Molecule';
import { useStage } from '../../canvas/Stage';
import { SheetItem, getSheet, sheetAspect } from '../../canvas/art';
import { BENCH } from '../../kit/LabBench';
import type { EqTerm } from '../../../science/netral';

/* Shared bits for Modul 3 scenes: equation text, colour tags, ion sprites. */

const a = (el: El, x: number, y: number) => ({ el, x, y });

/** Extra molecule / ion specs used only in Modul 3 (positions in radius units). */
export const M3_MOL: Record<string, MolSpec> = {
  OH: { atoms: [a('O', -0.35, 0), a('H', 0.65, -0.45)], bonds: [[0, 1]] },
  H2O: { atoms: [a('O', 0, 0), a('H', -0.95, 0.75), a('H', 0.95, 0.75)], bonds: [[0, 1], [0, 2]] },
  CO2: { atoms: [a('O', -1.6, 0), a('C', 0, 0), a('O', 1.6, 0)], bonds: [[0, 1, 2], [1, 2, 2]] },
  CO3: { atoms: [a('C', 0, 0), a('O', 0, -1.45), a('O', 1.26, 0.72), a('O', -1.26, 0.72)], bonds: [[0, 1, 2], [0, 2], [0, 3]] },
  SO4: { atoms: [a('S', 0, 0), a('O', 0, -1.5), a('O', 1.45, 0.4), a('O', -1.45, 0.4), a('O', 0, 1.45)], bonds: [[0, 1], [0, 2], [0, 3], [0, 4]] },
  LAKTAT: {
    atoms: [a('C', -1.5, 0.3), a('C', 0, -0.2), a('C', 1.5, 0.3), a('O', 0, -1.6), a('O', 2.7, -0.3), a('O', 1.6, 1.7)],
    bonds: [[0, 1], [1, 2], [1, 3], [2, 4, 2], [2, 5]],
  },
  NH4: { atoms: [a('N', 0, 0), a('H', -0.95, -0.7), a('H', 0.95, -0.7), a('H', -0.8, 0.95), a('H', 0.8, 0.95)], bonds: [[0, 1], [0, 2], [0, 3], [0, 4]] },
  NO3: { atoms: [a('N', 0, 0), a('O', 0, -1.4), a('O', 1.22, 0.7), a('O', -1.22, 0.7)], bonds: [[0, 1, 2], [0, 2], [0, 3]] },
  UREA: {
    atoms: [a('C', 0, 0), a('O', 0, -1.45), a('N', -1.3, 0.75), a('N', 1.3, 0.75), a('H', -2.3, 0.3), a('H', -1.4, 1.8), a('H', 2.3, 0.3), a('H', 1.4, 1.8)],
    bonds: [[0, 1, 2], [0, 2], [0, 3], [2, 4], [2, 5], [3, 6], [3, 7]],
  },
};

/** Particle kinds drawn in the lenses. */
export type Kind = 'H' | 'OH' | 'H2O' | 'Cl' | 'Na' | 'Mg' | 'Ca' | 'CO3' | 'SO4' | 'LAKTAT' | 'CO2' | 'NH4' | 'NO3' | 'UREA' | 'solid';

export const KIND_LABEL: Record<Kind, string> = {
  H: 'H⁺',
  OH: 'OH⁻',
  H2O: 'H₂O',
  Cl: 'Cl⁻',
  Na: 'Na⁺',
  Mg: 'Mg²⁺',
  Ca: 'Ca²⁺',
  CO3: 'CO₃²⁻',
  SO4: 'SO₄²⁻',
  LAKTAT: 'laktat⁻',
  CO2: 'CO₂',
  NH4: 'NH₄⁺',
  NO3: 'NO₃⁻',
  UREA: 'urea',
  solid: 'padatan',
};

/** One particle of a lens: atom sprite or molecule, optional label below. */
export const Particle: React.FC<{ kind: Kind; x: number; y: number; r: number; rot?: number; label?: boolean; opacity?: number }> = ({ kind, x, y, r, rot = 0, label, opacity = 1 }) => {
  let body: React.ReactNode;
  switch (kind) {
    case 'H':
      body = <AtomSprite el="H" cx={x} cy={y} r={r * 1.15} />;
      break;
    case 'Cl':
    case 'Na':
    case 'Mg':
    case 'Ca':
      body = <AtomSprite el={kind} cx={x} cy={y} r={r} />;
      break;
    case 'solid':
      body = (
        <g>
          <AtomSprite el="Ca" cx={x - r * 0.7} cy={y} r={r * 0.7} />
          <Molecule spec={M3_MOL.CO3} cx={x + r * 0.7} cy={y - r * 0.2} r={r * 0.45} rotate={rot} />
        </g>
      );
      break;
    default:
      body = <Molecule spec={M3_MOL[kind]} cx={x} cy={y} r={kind === 'UREA' || kind === 'LAKTAT' || kind === 'SO4' ? r * 0.55 : r * 0.62} rotate={rot} />;
  }
  return (
    <g opacity={opacity}>
      {body}
      {label && (
        <text x={x} y={y + r * 1.9} textAnchor="middle" fontSize={Math.max(11, r * 0.95)} fontWeight={800} fill="#0f172a" stroke="#ffffff" strokeWidth={3} style={{ paintOrder: 'stroke' }}>
          {KIND_LABEL[kind]}
        </text>
      )}
    </g>
  );
};

/** Chemical equation as one SVG <text> (single chunk → text-anchor works). */
export const SvgEquation: React.FC<{ reactants: EqTerm[]; products: EqTerm[]; x: number; y: number; size?: number; anchor?: 'start' | 'middle' | 'end'; fill?: string }> = ({
  reactants,
  products,
  x,
  y,
  size = 30,
  anchor = 'middle',
  fill = '#0f172a',
}) => {
  const side = (terms: EqTerm[], key: string) =>
    terms.map((t, i) => (
      <React.Fragment key={key + i}>
        {i > 0 && <tspan fill="#64748b"> + </tspan>}
        <SvgFormula f={t.f} coef={t.coef} state={t.state} size={size} />
      </React.Fragment>
    ));
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={700} fill={fill}>
      {side(reactants, 'r')}
      <tspan fill="#334155" fontWeight={800}>
        {'  →  '}
      </tspan>
      {side(products, 'p')}
    </text>
  );
};

/** Small pill with a colour name for "Label Aksesibilitas Warna". */
export const ColorTag: React.FC<{ x: number; y: number; color: string; text: string; anchor?: 'start' | 'end' | 'middle' }> = ({ x, y, color, text, anchor = 'start' }) => {
  const w = text.length * 10.5 + 40;
  const x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return (
    <g pointerEvents="none">
      <rect x={x0} y={y - 16} width={w} height={32} rx={16} fill="#ffffff" stroke="#cbd5e1" strokeWidth={1.5} />
      <circle cx={x0 + 17} cy={y} r={9} fill={color} stroke="#0f172a" strokeWidth={1.5} />
      <text x={x0 + 32} y={y + 6} fontSize={18} fontWeight={700} fill="#0f172a">
        {text}
      </text>
    </g>
  );
};

/** Pointer → world coordinates for elements inside <Stage>. */
export function useWorldPointer() {
  const map = useStage();
  return (e: React.PointerEvent) => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement ?? (e.currentTarget as unknown as SVGSVGElement);
    const r = svg.getBoundingClientRect();
    const [x, y] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    return { x, y };
  };
}

/** Wrapped SVG text (simple word wrap by character budget). */
export const WrapText: React.FC<{ x: number; y: number; text: string; width: number; size?: number; lh?: number; fill?: string; weight?: number; anchor?: 'start' | 'middle' }> = ({
  x,
  y,
  text,
  width,
  size = 20,
  lh = 1.3,
  fill = '#334155',
  weight = 600,
  anchor = 'start',
}) => {
  const per = Math.max(8, Math.floor(width / (size * 0.52)));
  const lines: string[] = [];
  let cur = '';
  for (const w of text.split(' ')) {
    if ((cur + ' ' + w).trim().length > per) {
      lines.push(cur.trim());
      cur = w;
    } else cur += ' ' + w;
  }
  if (cur.trim()) lines.push(cur.trim());
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} fill={fill} textAnchor={anchor}>
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 0 : size * lh}>
          {l}
        </tspan>
      ))}
    </text>
  );
};

/* ---------------------------------------------------------------- bench props
 * Realistic-bench helpers (shared LabBench backdrop). Props come from the Nano
 * Banana sheets `m3-meja` (whiteboard, monitor, laptop, benchtop pH meter,
 * tile, poster frame), `m3-papan` (wide whiteboard / cork board) and `m3-rak` (reagent containers for the wall shelf).
 * Inner screen / board fractions were measured on the generated art.
 * ------------------------------------------------------------------------- */

/** Inner (writable / screen) area of a prop as fractions of its sprite box. */
export const PROP_INNER: Record<string, [number, number, number, number]> = {
  papan_tulis: [0.047, 0.065, 0.906, 0.827],
  papan_lebar: [0.021, 0.063, 0.959, 0.833],
  papan_gabus: [0.031, 0.086, 0.944, 0.84],
  monitor: [0.05, 0.066, 0.899, 0.664],
  laptop: [0.164, 0.086, 0.672, 0.625],
  bingkai: [0.075, 0.178, 0.862, 0.742],
  ph_meja: [0.248, 0.204, 0.5, 0.298],
};

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A sheet sprite drawn into an explicit rectangle (flat props may be stretched a little). */
export const PropRect: React.FC<{ set?: string; id: string; r: Rect; opacity?: number }> = ({ set = 'm3-meja', id, r, opacity }) => {
  const it = getSheet(set)?.items[id];
  if (!it) return null;
  return <image href={`${import.meta.env.BASE_URL}assets/layers/${set}/${it.file}`} x={r.x} y={r.y} width={r.w} height={r.h} preserveAspectRatio="none" opacity={opacity} pointerEvents="none" />;
};

/** Natural rectangle of a sheet prop standing with its bottom at `bottom`. */
export function propRect(id: string, cx: number, bottom: number, w: number, set = 'm3-meja', hScale = 1): Rect {
  const h = w * sheetAspect(set, id) * hScale;
  return { x: cx - w / 2, y: bottom - h, w, h };
}

/** Inner area (screen / board surface) of a prop rectangle. */
export function innerOf(id: string, r: Rect): Rect {
  const f = PROP_INNER[id] ?? [0, 0, 1, 1];
  return { x: r.x + f[0] * r.w, y: r.y + f[1] * r.h, w: f[2] * r.w, h: f[3] * r.h };
}

/** A container standing on the wall shelf with a label on the shelf's front edge (as in 2B). */
export const ShelfStock: React.FC<{ set: string; id: string; cx: number; size: number; label: string; on?: boolean; taken?: boolean; tw?: number }> = ({ set, id, cx, size, label, on, taken, tw = 118 }) => {
  const k = size / Math.max(getSheet(set)?.items[id]?.w ?? size, getSheet(set)?.items[id]?.h ?? size);
  const h = (getSheet(set)?.items[id]?.h ?? size) * k;
  const w = (getSheet(set)?.items[id]?.w ?? size) * k;
  const shelf = BENCH.shelf;
  const edge = BENCH.shelfEdge;
  return (
    <g pointerEvents="none">
      {!taken && <ellipse cx={cx} cy={shelf - 2} rx={w * 0.4} ry={5} fill="#0f172a" opacity={0.12} />}
      <SheetItem set={set} id={id} cx={cx} cy={shelf - h / 2} size={size} opacity={taken ? 0.18 : 1} />
      <rect x={cx - tw / 2} y={edge - 25} width={tw} height={22} rx={5} fill={on ? '#2563eb' : '#ffffff'} stroke={on ? '#1d4ed8' : '#cbd5e1'} strokeWidth={1.2} />
      <text x={cx} y={edge - 9} textAnchor="middle" fontSize={14} fontWeight={800} fill={on ? '#ffffff' : '#0f172a'}>
        {label}
      </text>
    </g>
  );
};

/** Equation broken into lines: reactants, then "→ products" (at most `per` product terms a line). */
export const SvgEqLines: React.FC<{ reactants: EqTerm[]; products: EqTerm[]; x: number; y: number; size?: number; lh?: number; per?: number; anchor?: 'start' | 'middle'; fill?: string }> = ({
  reactants,
  products,
  x,
  y,
  size = 20,
  lh = 1.35,
  per = 2,
  anchor = 'start',
  fill = '#0f172a',
}) => {
  const lines: Array<{ terms: EqTerm[]; lead: string }> = [{ terms: reactants, lead: '' }];
  for (let i = 0; i < products.length; i += per) lines.push({ terms: products.slice(i, i + per), lead: i === 0 ? '→ ' : '+ ' });
  return (
    <g>
      {lines.map((l, li) => (
        <text key={li} x={x + (anchor === 'start' && li > 0 ? size * 0.9 : 0)} y={y + li * size * lh} textAnchor={anchor} fontSize={size} fontWeight={700} fill={fill}>
          {l.lead && (
            <tspan fill="#334155" fontWeight={800}>
              {l.lead}
            </tspan>
          )}
          {l.terms.map((t, i) => (
            <React.Fragment key={i}>
              {i > 0 && <tspan fill="#64748b"> + </tspan>}
              <SvgFormula f={t.f} coef={t.coef} state={t.state} size={size} />
            </React.Fragment>
          ))}
        </text>
      ))}
    </g>
  );
};

/** Read-out pill on the bench front / cabinet strip (like 2B's universal read-out). */
export const BenchPill: React.FC<{ r: Rect; accent: string; n?: string; title?: string; children?: React.ReactNode; onClick?: () => void }> = ({ r, accent, n, title, children, onClick }) => (
  <g onClick={onClick} style={onClick ? { cursor: 'pointer' } : undefined} pointerEvents={onClick ? undefined : 'none'}>
    <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={14} fill="#ffffff" fillOpacity={0.95} stroke={accent} strokeOpacity={0.55} strokeWidth={2} filter="url(#soft-shadow)" />
    {n && (
      <g>
        <circle cx={r.x + 24} cy={r.y + 22} r={13} fill={accent} />
        <text x={r.x + 24} y={r.y + 27} textAnchor="middle" fontSize={15} fontWeight={900} fill="#ffffff">
          {n}
        </text>
      </g>
    )}
    {title && (
      <text x={r.x + (n ? 46 : 18)} y={r.y + 28} fontSize={17} fontWeight={800} fill="#0f172a">
        {title}
      </text>
    )}
    {children}
  </g>
);

/** Number of lines WrapText will produce (same rule). */
export function wrapCount(text: string, width: number, size: number) {
  const per = Math.max(8, Math.floor(width / (size * 0.52)));
  let n = 0;
  let cur = '';
  for (const w of text.split(' ')) {
    if ((cur + ' ' + w).trim().length > per) {
      n++;
      cur = w;
    } else cur += ' ' + w;
  }
  return n + (cur.trim() ? 1 : 0);
}
