import React, { useRef } from 'react';
import { useWorldDrag } from '../../canvas/Stage';
import { createStore } from '../../../store/createStore';
import { placeItem, select, shelfInfo, useLaju, type BeakerId, type ShelfItemId } from '../../../store/lajuStore';
import { BENCH } from '../../kit/LabBench';
import { SHELF_SLOT, rigGeom } from './geom';
import { sheetHref } from './Rig';

/* ============================================================================
 * Reagents for the current experiment standing on the wall shelf, each with a
 * label on the shelf's front edge (lock = control variable, VB = independent
 * variable). Drag an item onto Wadah A or B (or tap it and use the inspector
 * buttons). Control reagents fill both flasks at once; the independent
 * variable goes into one flask.
 * ========================================================================== */

export const SHELF_ITEMS: Array<{ id: ShelfItemId; name: string; sub: string; tag: string }> = [
  { id: 'marmer_bongkahan', name: 'Marmer bongkahan', sub: 'CaCO₃ 0,25 g', tag: 'Bongkahan' },
  { id: 'marmer_kepingan', name: 'Marmer kepingan', sub: 'CaCO₃ 0,25 g', tag: 'Kepingan' },
  { id: 'marmer_serbuk', name: 'Marmer serbuk halus', sub: 'CaCO₃ 0,25 g', tag: 'Serbuk halus' },
  { id: 'hcl_0.5', name: 'HCl 0,5 M', sub: '50 mL', tag: 'HCl 0,5 M' },
  { id: 'hcl_1', name: 'HCl 1,0 M', sub: '50 mL', tag: 'HCl 1,0 M' },
  { id: 'hcl_2', name: 'HCl 2,0 M', sub: '50 mL', tag: 'HCl 2,0 M' },
  { id: 'h2o2', name: 'Larutan H₂O₂', sub: '6 mL 3% → 50 mL', tag: 'H₂O₂ 3%' },
  { id: 'mno2', name: 'Katalis MnO₂', sub: 'serbuk hitam', tag: 'MnO₂' },
  { id: 'ki', name: 'Katalis KI', sub: 'kristal putih', tag: 'KI' },
];

interface DragState {
  item: ShelfItemId | null;
  x: number;
  y: number;
  over: BeakerId | null;
}
export const dragStore = createStore<DragState>({ item: null, x: 0, y: 0, over: null });

function overBeaker(x: number, y: number): BeakerId | null {
  for (const id of ['a', 'b'] as const) {
    const h = rigGeom(id).hit;
    if (x >= h.x - 30 && x <= h.x + h.w + 30 && y >= h.y - 30 && y <= h.y + h.h + 30) return id;
  }
  return null;
}

const SHELF_Y = BENCH.shelf;
const EDGE = BENCH.shelfEdge;
const TAG_W = 164;

export const Shelf: React.FC = () => {
  const s = useLaju((st) => st);
  const items = SHELF_ITEMS.filter((it) => shelfInfo(s, it.id).visible);
  // three items (katalis) are spread wider than six
  const dx = items.length <= 3 ? SHELF_SLOT.dx * 1.6 : SHELF_SLOT.dx;
  const x0 = items.length <= 3 ? 800 - dx : SHELF_SLOT.x0;
  return (
    <g>
      {items.map((it, i) => (
        <ShelfItem key={it.id} id={it.id} name={it.name} sub={it.sub} tag={it.tag} cx={x0 + dx * i} />
      ))}
    </g>
  );
};

const ShelfItem: React.FC<{ id: ShelfItemId; name: string; sub: string; tag: string; cx: number }> = ({ id, name, sub, tag, cx }) => {
  const s = useLaju((st) => st);
  const info = shelfInfo(s, id);
  const locked = info.role === 'terkunci' || s.phase !== 'staging';
  const start = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const last = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragging = dragStore.use((d) => d.item === id);
  const drag = useWorldDrag(
    (p) => {
      if (!start.current) {
        start.current = p;
        moved.current = false;
      }
      last.current = p;
      if (Math.hypot(p.x - start.current.x, p.y - start.current.y) > 8) moved.current = true;
      if (moved.current && !locked) dragStore.set({ item: id, x: p.x, y: p.y, over: overBeaker(p.x, p.y) });
    },
    () => {
      const p = last.current;
      const over = overBeaker(p.x, p.y);
      if (moved.current && over) placeItem(id, over);
      if (!moved.current) select({ kind: 'shelf', item: id });
      dragStore.set({ item: null, over: null });
      start.current = null;
    },
  );
  const sel = s.selected?.kind === 'shelf' && s.selected.item === id;
  const dim = info.role === 'terkunci';
  const isBottle = id.startsWith('hcl') || id === 'h2o2';
  return (
    <g {...drag.handlers} style={{ cursor: locked ? 'not-allowed' : 'grab', touchAction: 'none' }}>
      <title>{`${name} · ${sub}${info.role === 'kontrol' ? ' — variabel kontrol (diisikan ke A & B)' : info.role === 'bebas' ? ' — variabel bebas: seret ke Wadah A atau B' : ' — terkunci (variabel kontrol lain)'}`}</title>
      <rect x={cx - TAG_W / 2} y={SHELF_Y - 150} width={TAG_W} height={150 + EDGE - SHELF_Y} fill="transparent" />
      {sel && <ellipse cx={cx} cy={SHELF_Y - (isBottle ? 64 : 30)} rx={isBottle ? 58 : 82} ry={isBottle ? 76 : 38} fill="#fde68a" opacity={0.55} />}
      <g opacity={dim ? 0.38 : dragging ? 0.3 : 1}>
        <ellipse cx={cx} cy={SHELF_Y - 2} rx={isBottle ? 30 : 60} ry={5} fill="#0f172a" opacity={0.12} />
        <ItemArt id={id} cx={cx} by={SHELF_Y + (isBottle ? 0 : 3)} scale={isBottle ? 1.55 : 1.3} />
      </g>
      {/* label on the shelf's front edge */}
      <g opacity={dim ? 0.55 : 1}>
        <rect x={cx - TAG_W / 2} y={EDGE - 25} width={TAG_W} height={22} rx={5} fill={sel ? '#2563eb' : '#ffffff'} stroke={sel ? '#1d4ed8' : '#cbd5e1'} strokeWidth={1.2} />
        <text x={cx - 10} y={EDGE - 9} textAnchor="middle" fontSize={14} fontWeight={800} fill={sel ? '#ffffff' : '#0f172a'}>
          {tag}
        </text>
        {info.role === 'bebas' ? (
          <g transform={`translate(${cx + TAG_W / 2 - 30} ${EDGE - 22})`}>
            <rect width={26} height={16} rx={5} fill="#7c3aed" />
            <text x={13} y={8.5} textAnchor="middle" dominantBaseline="middle" fontSize={10} fontWeight={900} fill="#fff">
              VB
            </text>
          </g>
        ) : (
          <LockIcon x={cx + TAG_W / 2 - 22} y={EDGE - 23} size={13} color={info.role === 'kontrol' ? (sel ? '#ffffff' : '#0f766e') : '#94a3b8'} />
        )}
      </g>
    </g>
  );
};

/** drawing of a shelf item with its bottom centre at (cx, by) */
export const ItemArt: React.FC<{ id: ShelfItemId; cx: number; by: number; scale?: number }> = ({ id, cx, by, scale = 1 }) => {
  const img = (set: string, item: string, size: number, dy = 0) => {
    const href = sheetHref(set, item);
    if (!href) return null;
    return <image href={href} x={cx - (size * scale) / 2} y={by - size * scale + dy * scale} width={size * scale} height={size * scale} preserveAspectRatio="xMidYMax meet" />;
  };
  if (id.startsWith('hcl') || id === 'h2o2') {
    const isH = id === 'h2o2';
    const h = 84 * scale;
    const label = isH ? ['H₂O₂', '3%'] : ['HCl', id === 'hcl_0.5' ? '0,5 M' : id === 'hcl_1' ? '1,0 M' : '2,0 M'];
    return (
      <g>
        {img(isH ? 'alat' : 'm4-bahan', isH ? 'botol' : 'botol_hcl', 84)}
        <text x={cx} y={by - h * (isH ? 0.36 : 0.42)} textAnchor="middle" fontSize={12 * scale} fontWeight={900} fill={isH ? '#78350f' : '#1e3a8a'}>
          {label[0]}
        </text>
        <text x={cx} y={by - h * (isH ? 0.36 : 0.42) + 13 * scale} textAnchor="middle" fontSize={11 * scale} fontWeight={800} fill={isH ? '#78350f' : '#1e3a8a'}>
          {label[1]}
        </text>
      </g>
    );
  }
  const solid = { marmer_bongkahan: 'marmer_bongkahan', marmer_kepingan: 'marmer_kepingan', marmer_serbuk: 'marmer_serbuk', mno2: 'mno2', ki: 'ki' }[id as string]!;
  const size = id === 'marmer_bongkahan' ? 58 : 66;
  return (
    <g>
      {img('alat', 'kaca_arloji', 112, 8)}
      {img('m4-bahan', solid, size, -6)}
    </g>
  );
};

export const LockIcon: React.FC<{ x: number; y: number; color?: string; size?: number }> = ({ x, y, color = '#0f766e', size = 16 }) => {
  const k = size / 16;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M4 8 V5.5 a4 4 0 0 1 8 0 V8" fill="none" stroke={color} strokeWidth={2.2} />
      <rect x={2} y={8} width={12} height={10} rx={2.5} fill={color} />
      <circle cx={8} cy={13} r={1.6} fill="#fff" />
    </g>
  );
};

/** the dragged item following the pointer + drop highlight on the flasks */
export const DragGhost: React.FC = () => {
  const d = dragStore.use((x) => x);
  if (!d.item) return null;
  return (
    <g pointerEvents="none">
      {(['a', 'b'] as const).map((id) => {
        const h = rigGeom(id).hit;
        return <rect key={id} x={h.x - 14} y={h.y - 14} width={h.w + 28} height={h.h + 28} rx={22} fill={d.over === id ? '#ede9fe' : 'none'} fillOpacity={0.5} stroke="#7c3aed" strokeWidth={d.over === id ? 4 : 2} strokeDasharray="10 8" opacity={d.over === id ? 1 : 0.5} />;
      })}
      <g opacity={0.92}>
        <ItemArt id={d.item} cx={d.x} by={d.y + 40} />
      </g>
    </g>
  );
};
