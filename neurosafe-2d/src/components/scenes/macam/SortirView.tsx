import React, { useRef, useState } from 'react';
import { useWorldDrag } from '../../canvas/Stage';
import { SheetItem, sheetAspect } from '../../canvas/art';
import { useUi } from '../../../store/uiStore';
import { dropInBin, selectExample, useMacam } from '../../../store/macamStore';
import { CATEGORY_ORDER, EXAMPLES, EXAMPLE_BY_ID, exampleHasEffect, wrapText } from '../../../science/macam';
import { CATEGORY, EFFECT, type Category } from '../../../science/substances';
import { ExampleSprite, Lines } from './common';

/* "Sortir Contoh": drag example objects from the rack into the 3 group bins.
 * No score — each drop lights the bin and the inspector explains why. */

/** fixed mixed order so the rack is not pre-grouped */
const ORDER = ['kopi', 'ganja', 'diazepam', 'lem', 'rokok', 'sabu', 'opium', 'teh', 'ekstasi', 'bensin', 'koka', 'alkohol', 'lsd', 'vape', 'morfin', 'cokelat', 'amfetamin', 'tiner', 'kokain', 'energi', 'jamur', 'tembakau', 'heroin', 'catsemprot'];

const RACK = { x: 18, y: 12, w: 1564, h: 452 };
const COLS = 12;
const CELL_W = (RACK.w - 28) / COLS;
const CELL_H = 186;
const slot = (i: number) => ({ cx: RACK.x + 14 + CELL_W * (i % COLS) + CELL_W / 2, cy: RACK.y + 84 + CELL_H * Math.floor(i / COLS) + 70 });

const BIN_SIZE = 480;
const binW = () => BIN_SIZE / sheetAspect('m2-bin', 'bin_lainnya');
const BINS: Record<Category, { cx: number; cy: number }> = {
  narkotika: { cx: 290, cy: 735 },
  psikotropika: { cx: 800, cy: 735 },
  lainnya: { cx: 1310, cy: 735 },
};
const binRect = (c: Category) => {
  const w = Math.min(BIN_SIZE, binW());
  const h = BIN_SIZE;
  return { x: BINS[c].cx - w / 2, y: BINS[c].cy - h / 2, w, h };
};
const binAt = (p: { x: number; y: number }): Category | null => {
  for (const c of CATEGORY_ORDER) {
    const r = binRect(c);
    if (p.x > r.x - 30 && p.x < r.x + r.w + 30 && p.y > r.y - 60 && p.y < r.y + r.h) return c;
  }
  return null;
};

export const SortirView: React.FC = () => {
  const effect = useUi((s) => s.effect);
  const sorted = useMacam((s) => s.sorted);
  const feedback = useMacam((s) => s.feedback);
  const sel = useMacam((s) => s.selected);
  const selEx = sel?.kind === 'example' ? sel.id : null;
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; over: Category | null } | null>(null);

  return (
    <g>
      {/* rack */}
      <rect x={RACK.x} y={RACK.y} width={RACK.w} height={RACK.h} rx={26} fill="#ffffff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
      <rect x={RACK.x + 26} y={RACK.y + 28} width={10} height={30} rx={5} fill="#0f172a" />
      <text x={RACK.x + 48} y={RACK.y + 44} dominantBaseline="middle" fontSize={26} fontWeight={800} fill="#0f172a" pointerEvents="none">
        Rak Contoh
      </text>
      <text x={RACK.x + 200} y={RACK.y + 45} dominantBaseline="middle" fontSize={20} fontWeight={600} fill="#64748b" pointerEvents="none">
        Seret setiap benda ke kotak kelompok yang tepat · klik untuk melihat detailnya
      </text>
      {ORDER.map((id, i) => {
        const { cx, cy } = slot(i);
        const done = !!sorted[id];
        return (
          <g key={id}>
            <rect x={cx - CELL_W / 2 + 5} y={cy - 74} width={CELL_W - 10} height={CELL_H - 12} rx={16} fill={done ? '#f8fafc' : '#f1f5f9'} stroke={done ? '#e2e8f0' : 'none'} strokeDasharray={done ? '6 6' : undefined} strokeWidth={2} />
            {!done && <RackItem id={id} cx={cx} cy={cy} dim={!exampleHasEffect(id, effect)} selected={selEx === id} dragging={drag?.id === id} ring={effect && exampleHasEffect(id, effect) ? EFFECT[effect].color : null} onDrag={setDrag} />}
            {done && (
              <text x={cx} y={cy - 10} textAnchor="middle" fontSize={16} fontWeight={700} fill="#94a3b8" pointerEvents="none">
                ✓ di kotak
              </text>
            )}
            {done && (
              <text x={cx} y={cy + 14} textAnchor="middle" fontSize={16} fontWeight={700} fill={CATEGORY[sorted[id]].color} fillOpacity={0.7} pointerEvents="none">
                {CATEGORY[sorted[id]].short}
              </text>
            )}
          </g>
        );
      })}

      {/* bins */}
      {CATEGORY_ORDER.map((c) => {
        const r = binRect(c);
        const fb = feedback && (feedback.bin === c || (!feedback.accepted && feedback.target === c)) ? feedback : null;
        const glowColor = fb ? (fb.bin === c ? (fb.accepted ? '#22c55e' : '#f59e0b') : CATEGORY[c].color) : null;
        const items = EXAMPLES.filter((e) => sorted[e.id] === c);
        const over = drag?.over === c;
        return (
          <g key={c}>
            {glowColor && fb && (
              <rect
                key={`${fb.at}-${c}`}
                x={r.x + 10}
                y={r.y + 20}
                width={r.w - 20}
                height={r.h - 30}
                rx={40}
                fill={glowColor}
                filter="url(#m2-glow)"
                style={{ animation: fb.bin === c ? 'm2-glow 2.6s ease-out forwards' : 'm2-pulse 1.1s ease-in-out 3' }}
                opacity={0}
              />
            )}
            {over && <rect x={r.x - 6} y={r.y - 6} width={r.w + 12} height={r.h + 12} rx={36} fill={CATEGORY[c].color} fillOpacity={0.08} stroke={CATEGORY[c].color} strokeWidth={4} strokeDasharray="12 8" />}
            <SheetItem set="m2-bin" id={`bin_${c}`} cx={BINS[c].cx} cy={BINS[c].cy} size={BIN_SIZE} />
            {/* label on the generated plate (plate ≈ 41 % wide, centred at 51 % height) */}
            <text x={BINS[c].cx} y={r.y + r.h * 0.51} textAnchor="middle" dominantBaseline="middle" fontSize={c === 'psikotropika' ? 21 : 22} fontWeight={800} fill="#ffffff" pointerEvents="none">
              {CATEGORY[c].short}
            </text>
            <text x={BINS[c].cx} y={r.y - 2} textAnchor="middle" fontSize={18} fontWeight={700} fill={CATEGORY[c].color} pointerEvents="none">
              {c === 'narkotika' ? 'Golongan I – III' : c === 'psikotropika' ? 'Golongan I – IV' : 'kafein · nikotin · alkohol · inhalansia'} · {items.length} benda
            </text>
            {(() => {
              // a small pile on the bin floor: back row first, front row overlapping
              const per = Math.max(4, Math.ceil(items.length / 2));
              const cell = (r.w * 0.74) / per;
              const rows = Math.ceil(items.length / per);
              return items
                .map((e, i) => ({ e, row: Math.floor(i / per), k: i % per }))
                .sort((a, b) => b.row - a.row)
                .map(({ e, row, k }) => {
                  const n = row === rows - 1 ? items.length - per * (rows - 1) : per;
                  const cx = BINS[c].cx + (k - (n - 1) / 2) * cell;
                  const cy = r.y + r.h * 0.855 - (rows > 1 && row === 0 ? cell * 0.62 : 0);
                  const on = selEx === e.id;
                  return (
                    <g key={e.id} className="m2-hit" opacity={exampleHasEffect(e.id, effect) ? 1 : 0.25} onClick={() => selectExample(e.id)}>
                      <title>{e.label}</title>
                      {on && <circle cx={cx} cy={cy} r={cell * 0.55} fill="#ffffff" stroke={CATEGORY[c].color} strokeWidth={3} />}
                      <ExampleSprite id={e.id} cx={cx} cy={cy} size={cell * 1.05} filter="url(#soft-shadow)" />
                    </g>
                  );
                });
            })()}
          </g>
        );
      })}

      {/* dragged ghost on top */}
      {drag && (
        <g pointerEvents="none">
          <ExampleSprite id={drag.id} cx={drag.x} cy={drag.y} size={130} opacity={0.95} filter="url(#soft-shadow)" />
          {drag.over && (
            <text x={drag.x} y={drag.y + 84} textAnchor="middle" fontSize={16} fontWeight={800} fill={CATEGORY[drag.over].color}>
              → {CATEGORY[drag.over].short}
            </text>
          )}
        </g>
      )}
    </g>
  );
};

const RackItem: React.FC<{
  id: string;
  cx: number;
  cy: number;
  dim: boolean;
  selected: boolean;
  dragging: boolean;
  ring: string | null;
  onDrag: (d: { id: string; x: number; y: number; over: Category | null } | null) => void;
}> = ({ id, cx, cy, dim, selected, dragging, ring, onDrag }) => {
  const start = useRef<{ x: number; y: number } | null>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const { handlers } = useWorldDrag(
    (p) => {
      if (!start.current) {
        start.current = p;
        moved.current = false;
      }
      last.current = p;
      if (Math.hypot(p.x - start.current.x, p.y - start.current.y) > 8) moved.current = true;
      if (moved.current) onDrag({ id, x: p.x, y: p.y, over: binAt(p) });
    },
    () => {
      const p = last.current;
      const wasMove = moved.current;
      start.current = null;
      last.current = null;
      moved.current = false;
      onDrag(null);
      if (!wasMove) return selectExample(id);
      const bin = p && binAt(p);
      if (bin) dropInBin(id, bin);
    },
  );
  const ex = EXAMPLE_BY_ID[id];
  return (
    <g className="m2-hit" opacity={dragging ? 0.25 : dim ? 0.22 : 1} style={{ transition: 'opacity .2s', touchAction: 'none' }} {...handlers}>
      <title>{ex.label}</title>
      <rect x={cx - CELL_W / 2 + 5} y={cy - 74} width={CELL_W - 10} height={CELL_H - 12} rx={16} fill="transparent" stroke={selected ? '#0f172a' : ring ?? 'none'} strokeWidth={3} />
      <ExampleSprite id={id} cx={cx} cy={cy - 14} size={100} />
      <Lines lines={wrapText(ex.label, 14, 2)} x={cx} y={cy + 60} size={15} lh={1.15} anchor="middle" weight={700} fill="#334155" />
    </g>
  );
};
