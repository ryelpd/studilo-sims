import React from 'react';
import { getManifest } from '../../canvas/art';
import { COMPOUNDS, type Compound, type CompoundId } from '../../../data/senyawa';
import { selectCompound } from '../../../store/senyawaStore';
import { Card, FormulaText, Heading } from './svgText';

/* ============================================================================
 * "Meja Inspeksi Molekul": the six everyday items (Nano Banana 3 layered row
 * `senyawa-benda`) standing on one bench, all at the same scale and floor line.
 * ========================================================================== */

const SET = 'senyawa-benda';

/** Draw one isolated item layer fitted into a box (bottom-centre aligned). */
export const ItemArt: React.FC<{ layer: string; cx: number; bottom: number; maxW: number; maxH: number; uniform?: boolean; opacity?: number }> = ({ layer, cx, bottom, maxW, maxH, uniform, opacity = 1 }) => {
  const m = getManifest(SET);
  const l = m?.layers.find((q) => q.id === layer);
  if (!m || !l) {
    return <rect x={cx - maxW / 2} y={bottom - maxH} width={maxW} height={maxH} rx={16} fill="#e2e8f0" />;
  }
  const tallest = uniform ? Math.max(...m.layers.map((q) => q.bbox[3])) : l.bbox[3];
  const widest = uniform ? Math.max(...m.layers.map((q) => q.bbox[2])) : l.bbox[2];
  const s = Math.min(maxH / tallest, maxW / widest);
  const w = l.bbox[2] * s;
  const h = l.bbox[3] * s;
  return <image href={`${import.meta.env.BASE_URL}assets/layers/${SET}/${l.file}`} x={cx - w / 2} y={bottom - h} width={w} height={h} preserveAspectRatio="none" opacity={opacity} pointerEvents="none" />;
};

export const Shelf: React.FC<{ sel: CompoundId; x: number; y: number; w: number; h: number }> = ({ sel, x, y, w, h }) => {
  const slotW = (w - 32) / COMPOUNDS.length;
  const floor = y + h - 72;
  return (
    <g>
      <Card x={x} y={y} w={w} h={h} />
      <Heading x={x + 28} y={y + 36} text="MEJA INSPEKSI MOLEKUL" />
      <text x={x + 310} y={y + 36} fontSize={19} fontWeight={500} fill="#64748b" pointerEvents="none">
        · klik sebuah benda untuk membedah senyawanya
      </text>
      {/* bench top */}
      <rect x={x + 18} y={floor - 2} width={w - 36} height={10} rx={5} fill="#e2e8f0" />
      {COMPOUNDS.map((c, i) => (
        <Slot key={c.id} c={c} active={c.id === sel} x={x + 16 + i * slotW} y={y + 46} w={slotW} floor={floor} bottom={y + h} />
      ))}
    </g>
  );
};

const Slot: React.FC<{ c: Compound; active: boolean; x: number; y: number; w: number; floor: number; bottom: number }> = ({ c, active, x, y, w, floor, bottom }) => {
  const cx = x + w / 2;
  return (
    <g onClick={() => selectCompound(c.id)} style={{ cursor: 'pointer' }} role="button">
      <title>{`${c.name} (${c.item}) — klik untuk membedah`}</title>
      <rect x={x + 6} y={y} width={w - 12} height={bottom - y - 10} rx={20} fill={active ? '#f0fdfa' : '#ffffff'} stroke={active ? '#0d9488' : 'transparent'} strokeWidth={3} opacity={active ? 1 : 0.001} />
      <ItemArt layer={c.layer} cx={cx} bottom={floor + 2} maxW={w - 40} maxH={floor - y - 8} uniform />
      <FormulaText f={c.formula} x={cx} y={floor + 36} size={26} anchor="middle" fill={active ? '#0f766e' : '#0f172a'} />
      <text x={cx} y={floor + 60} fontSize={18} fontWeight={600} fill="#475569" textAnchor="middle" pointerEvents="none">
        {c.name}
      </text>
      {active && <path d={`M${cx - 12} ${bottom - 12} L${cx + 12} ${bottom - 12} L${cx} ${bottom + 2} Z`} fill="#0d9488" />}
    </g>
  );
};
