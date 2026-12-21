import React, { useState } from 'react';
import { SheetItem } from '../../canvas/art';
import { Pencil, TAPES, Washi } from '../../kit/paper';
import { neighbourSigns, orderOf } from '../../../math/masalah';
import { moveShelf, setFocus, shelfCount, useMasalah, type ShelfId } from '../../../store/masalahStore';
import { SHELVES, focusItem } from './data';
import { HAND, MAIN, NumberTag, SignBadge, useTapDrag } from './common';

/* ============================================================================
 * Skenario 2 — Perpustakaan Kelas: four shelves (Buku Cerita 245, Sains 310,
 * Komik Edukasi 290, Kamus 185) side by side with live comparison signs
 * between neighbours. Drag a shelf to reorder; tap to inspect it with the
 * tools. Donated books appear as a "+n baru" note (never above 1.000).
 * ========================================================================== */

const COL_W = 236;
const GAP = (MAIN.w - COL_W * 4) / 3;
const colX = (i: number) => MAIN.x + i * (COL_W + GAP);

export const PerpusScene: React.FC = () => {
  const order = useMasalah((s) => s.shelfOrder);
  const books = useMasalah((s) => s.books);
  const donasi = useMasalah((s) => s.donasi);
  const focus = useMasalah((s) => focusItem(s)?.id);
  const [drag, setDrag] = useState<{ id: ShelfId; x: number } | null>(null);
  const values = order.map((id) => shelfCount({ books, donasi }, id));
  const signs = neighbourSigns(values);
  const ord = orderOf(values);

  return (
    <g>
      {order.map((id, i) => (
        <Shelf key={id} id={id} x={colX(i)} index={i} selected={focus === id} faded={drag?.id === id} onDrag={setDrag} />
      ))}
      {signs.map((op, i) => (
        <SignBadge key={i} cx={colX(i) + COL_W + GAP / 2} cy={440} op={op} r={27} />
      ))}
      {drag && <Shelf id={drag.id} x={drag.x - COL_W / 2} index={order.indexOf(drag.id)} selected lifted onDrag={setDrag} />}
      {drag && (
        <rect x={colX(dropIndex(drag.x)) - 6} y={24} width={COL_W + 12} height={492} rx={12} fill="none" stroke="#7c3aed" strokeWidth={3} strokeDasharray="12 9" opacity={0.6} pointerEvents="none" />
      )}
      <g pointerEvents="none">
        {ord ? (
          <>
            <rect x={MAIN.x + MAIN.w / 2 - 300} y={530} width={600} height={50} rx={25} fill="#dcfce7" opacity={0.92} />
            <Pencil x={MAIN.x + MAIN.w / 2} y={556} anchor="middle" size={27} weight={700} color="#166534">
              {ord === 'naik' ? 'Rak berjajar dari yang paling sedikit ke paling banyak' : 'Rak berjajar dari yang paling banyak ke paling sedikit'}
            </Pencil>
          </>
        ) : (
          <Pencil x={MAIN.x + MAIN.w / 2} y={556} anchor="middle" size={26} color="#45433f">
            Seret rak ke kiri atau kanan untuk mengurutkan. Lihat tanda di antaranya!
          </Pencil>
        )}
      </g>
    </g>
  );
};

const dropIndex = (x: number) => Math.max(0, Math.min(3, Math.round((x - MAIN.x - COL_W / 2) / (COL_W + GAP))));

const Shelf: React.FC<{ id: ShelfId; x: number; index: number; selected: boolean; lifted?: boolean; faded?: boolean; onDrag: (d: { id: ShelfId; x: number } | null) => void }> = ({ id, x, index, selected, lifted, faded, onDrag }) => {
  const count = useMasalah((s) => shelfCount(s, id));
  const gift = useMasalah((s) => s.donasi[id]);
  const td = useTapDrag({
    onTap: () => setFocus(id),
    onMove: (p) => onDrag({ id, x: p.x }),
    onDrop: (p) => {
      onDrag(null);
      const to = dropIndex(p.x);
      if (to !== index) moveShelf(id, to);
      setFocus(id);
    },
    slop: 14,
  });
  const cx = x + COL_W / 2;
  const sh = SHELVES[id];
  return (
    <g {...(lifted ? {} : td.handlers)} pointerEvents={lifted ? 'none' : undefined} style={{ cursor: 'grab', touchAction: 'none' }} transform={lifted ? `translate(0 -14)` : undefined} opacity={faded ? 0.3 : 1}>
      <rect x={x} y={30} width={COL_W} height={480} fill="transparent" />
      <ellipse cx={cx} cy={352} rx={COL_W * 0.44} ry={lifted ? 18 : 12} fill="#3b2a14" opacity={lifted ? 0.16 : 0.22} style={{ filter: 'blur(5px)' }} />
      <SheetItem set="stiker" id="rak_buku" cx={cx - 14} cy={196} size={312} />
      <ellipse cx={cx + 62} cy={360} rx={58} ry={9} fill="#3b2a14" opacity={0.22} style={{ filter: 'blur(3px)' }} />
      <SheetItem set="stiker" id={sh.sticker} cx={cx + 62} cy={318} size={124} />
      <NumberTag x={x + 4} y={384} w={COL_W - 8} h={116} label={sh.name} n={count} suffix="buku" selected={selected} seed={index + 11} />
      {gift > 0 && (
        <g pointerEvents="none" transform={`rotate(6 ${x + COL_W - 30} 372)`}>
          <rect x={x + COL_W - 100} y={352} width={112} height={44} rx={4} fill="#fdf1a8" filter="url(#soft-shadow)" />
          <text x={x + COL_W - 44} y={375} textAnchor="middle" dominantBaseline="middle" fontSize={23} fontWeight={700} fill="#7a5a07" style={{ fontFamily: HAND }}>
            +{gift} baru
          </text>
          <Washi cx={x + COL_W - 44} cy={352} w={50} h={16} rot={-4} color={TAPES.merah} seed={index + 2} />
        </g>
      )}
    </g>
  );
};
