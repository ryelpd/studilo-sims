import React from 'react';
import { Stage } from '../canvas/Stage';
import { Atom } from '../../chem/Molecule';
import { ELEMENTS, type El } from '../../chem/elements';
import { useUi } from '../../store/uiStore';
import { COMPOUND_BY_ID } from '../../data/senyawa';
import { compositionList, toggleHighlight, useSenyawa } from '../../store/senyawaStore';
import { Shelf, ItemArt } from './senyawa/Shelf';
import { Dissect } from './senyawa/Dissect';
import { CompoundLens } from './senyawa/CompoundLens';
import { ImpactCards } from './senyawa/ImpactCards';
import { Card, FormulaText, Heading, WrapText } from './senyawa/svgText';

/* ============================================================================
 * Modul 2 — Bedah Senyawa Sehari-hari (TP 2).
 * Artboard 1600 × 1000:
 *   row 1  Meja Inspeksi Molekul (six everyday items, layered art)
 *   row 2  Bedah: ball-and-stick model + Urai/Rakit, composition chips & ratio
 *          bar · Lensa Partikel (micro) or macro picture of the item
 *   row 3  Kartu Analisis Kegunaan: people | environment (CO₂ slider)
 * ========================================================================== */

const WORLD = { w: 1600, h: 1000 };
const ROW2 = { y: 252, h: 428 };
const ROW3 = { y: 696, h: 304 };

export const SenyawaScene: React.FC = () => {
  const sel = useSenyawa((s) => s.sel);
  const exploded = useSenyawa((s) => s.exploded);
  const hiEl = useSenyawa((s) => s.hiEl);
  const co2ppm = useSenyawa((s) => s.co2ppm);
  const micro = useUi((s) => s.microView);
  const c = COMPOUND_BY_ID[sel];

  return (
    <Stage world={WORLD}>
      <Shelf sel={sel} x={0} y={0} w={1600} h={236} />
      <BedahCard key={sel} sel={sel} exploded={exploded} hiEl={hiEl} />
      <ViewCard sel={sel} micro={micro} />
      <ImpactCards c={c} x={0} y={ROW3.y} w={1600} h={ROW3.h} co2ppm={co2ppm} />
    </Stage>
  );
};

/* ---------------------------------------------------------- Bedah card ---- */

const BedahCard: React.FC<{ sel: keyof typeof COMPOUND_BY_ID; exploded: boolean; hiEl: El | null }> = ({ sel, exploded, hiEl }) => {
  const c = COMPOUND_BY_ID[sel];
  const y = ROW2.y;
  const list = compositionList(sel);
  const total = list.reduce((s, r) => s + r.n, 0);
  const cx = 650;
  const barX = cx;
  const barW = 370;
  let acc = 0;
  const ion = c.bondType === 'ion';
  return (
    <g>
      <Card x={0} y={y} w={1050} h={ROW2.h} />
      <Heading x={24} y={y + 36} text="BEDAH SENYAWA" />
      <g pointerEvents="none">
        <rect x={210} y={y + 14} width={ion ? 172 : 214} height={30} rx={15} fill={ion ? '#f5f3ff' : '#fef2f2'} stroke={ion ? '#7c3aed' : '#dc2626'} strokeWidth={2} />
        <text x={210 + (ion ? 86 : 107)} y={y + 35} fontSize={18} fontWeight={800} fill={ion ? '#6d28d9' : '#b91c1c'} textAnchor="middle">
          {ion ? 'Senyawa ion' : 'Senyawa kovalen'}
        </text>
      </g>

      <Dissect c={c} box={{ x: 24, y: y + 52, w: 600, h: 300 }} exploded={exploded} hiEl={hiEl} />
      <WrapText text={exploded ? 'Atom-atom penyusun dipisah dan dikelompokkan per unsur — hitung jumlahnya! Tekan "Rakit" untuk menyusunnya kembali.' : c.structureNote} x={28} y={y + 382} width={600} size={19} fill="#334155" maxLines={2} />

      {/* composition */}
      <line x1={cx - 18} y1={y + 60} x2={cx - 18} y2={y + ROW2.h - 24} stroke="#e2e8f0" strokeWidth={2} />
      <text x={cx} y={y + 74} fontSize={26} fontWeight={800} fill="#0f172a" pointerEvents="none">
        {c.name}
      </text>
      <FormulaText f={c.formula} x={cx} y={y + 128} size={48} fill={c.accent} />
      <text x={cx} y={y + 160} fontSize={19} fontWeight={600} fill="#64748b" pointerEvents="none">
        {total} atom · {list.length} jenis unsur
      </text>
      {list.map((r, i) => {
        const ry = y + 196 + i * 42;
        const on = hiEl === r.el;
        return (
          <g key={r.el} onClick={() => toggleHighlight(r.el)} style={{ cursor: 'pointer' }}>
            <title>Klik untuk menyorot atom {ELEMENTS[r.el].name} pada model</title>
            <rect x={cx - 8} y={ry - 20} width={barW + 16} height={40} rx={12} fill={on ? '#ecfeff' : 'transparent'} stroke={on ? '#0891b2' : 'transparent'} strokeWidth={2} />
            <Atom el={r.el} x={cx + 16} y={ry} r={16} label />
            <text x={cx + 44} y={ry + 8} fontSize={24} fontWeight={800} fill="#0f172a" pointerEvents="none">
              {r.n} atom {r.el}
            </text>
            <text x={cx + 200} y={ry + 7} fontSize={19} fontWeight={500} fill="#475569" pointerEvents="none">
              {ELEMENTS[r.el].name}
              {ion && (r.el === 'Na' ? ' (ion +)' : r.el === 'Cl' ? ' (ion −)' : '')}
            </text>
          </g>
        );
      })}
      {/* ratio bar */}
      <g pointerEvents="none">
        {list.map((r) => {
          const w = (r.n / total) * barW;
          const x0 = barX + acc;
          acc += w;
          const e = ELEMENTS[r.el];
          return (
            <g key={r.el}>
              <rect x={x0} y={y + 362} width={w} height={26} fill={e.color} stroke={e.dark} strokeWidth={1.5} />
              {w > 30 && (
                <text x={x0 + w / 2} y={y + 382} fontSize={18} fontWeight={800} fill={e.text} textAnchor="middle">
                  {r.n}
                </text>
              )}
            </g>
          );
        })}
        <rect x={barX} y={y + 362} width={barW} height={26} rx={4} fill="none" stroke="#334155" strokeWidth={2} />
        <text x={barX} y={y + 412} fontSize={20} fontWeight={800} fill="#0f172a">
          {list.map((r) => r.el).join(' : ')} = {list.map((r) => r.n).join(' : ')}
          <tspan fontSize={18} fontWeight={600} fill="#64748b">
            {'  '}(selalu tetap)
          </tspan>
        </text>
      </g>
    </g>
  );
};

/* ----------------------------------------------------- micro / macro card ---- */

const ViewCard: React.FC<{ sel: keyof typeof COMPOUND_BY_ID; micro: boolean }> = ({ sel, micro }) => {
  const c = COMPOUND_BY_ID[sel];
  const x = 1066;
  const y = ROW2.y;
  const w = 534;
  const lens = { x: 1438, y: y + 210, r: 140 };
  return (
    <g>
      <Card x={x} y={y} w={w} h={ROW2.h} />
      <Heading x={x + 24} y={y + 36} text={micro ? 'LENSA PARTIKEL' : 'TAMPILAN MAKRO'} color={micro ? '#0f766e' : '#64748b'} dot={micro ? '#14b8a6' : undefined} />
      {micro ? (
        <>
          <ItemArt layer={c.layer} cx={x + 94} bottom={y + 250} maxW={130} maxH={170} />
          <text x={x + 94} y={y + 280} fontSize={18} fontWeight={700} fill="#475569" textAnchor="middle" pointerEvents="none">
            makro
          </text>
          {/* magnifier cone from the item to the lens */}
          <path d={`M${x + 150} ${y + 120} L${lens.x - 60} ${lens.y - lens.r + 8} M${x + 150} ${y + 230} L${lens.x - 60} ${lens.y + lens.r - 8}`} stroke="#14b8a6" strokeWidth={2.5} strokeDasharray="7 6" fill="none" pointerEvents="none" />
          <circle cx={x + 94} cy={y + 170} r={26} fill="none" stroke="#14b8a6" strokeWidth={3} pointerEvents="none" />
          <CompoundLens key={sel} c={c} x={lens.x} y={lens.y} r={lens.r} />
          <WrapText text={c.lens.note} x={x + w / 2} y={y + 384} width={w - 40} size={19} anchor="middle" fill="#0f172a" weight={600} maxLines={2} />
        </>
      ) : (
        <>
          <ItemArt layer={c.layer} cx={x + w / 2} bottom={y + 330} maxW={w - 80} maxH={270} />
          <text x={x + w / 2} y={y + 368} fontSize={22} fontWeight={800} fill="#0f172a" textAnchor="middle" pointerEvents="none">
            {c.item}
          </text>
          <text x={x + w / 2} y={y + 398} fontSize={18} fontWeight={500} fill="#64748b" textAnchor="middle" pointerEvents="none">
            Nyalakan Lensa Partikel untuk melihat partikelnya.
          </text>
        </>
      )}
    </g>
  );
};
