import React, { useMemo, useState } from 'react';
import { formatNumber } from '../../../math/bilangan';
import { checkOrder, fitWindow, stackLevels } from '../../../math/banding';
import { PIN_COLORS, PIN_TAPES, placeCard, tapCard, useBanding } from '../../../store/bandingStore';
import { PlaceNumeral } from '../../kit/cards';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { Axis, axisX, useDrag } from './common';

/* ============================================================================
 * Sub-Lab 3C — Papan Urutkan. Number cards (paper + washi tape) lie on the
 * table; the child drags (or taps) them onto a rail of slots. "Cek di Garis
 * Bilangan" drops a point for every card on a number line under the rail and
 * draws a string from the card to its point: if the strings cross, the order
 * does not match the line yet. Friendly words only, never a red cross.
 * ========================================================================== */

const CW = 170;
const CH = 118;
const RAIL = { x: 60, y: 330, w: 1160, h: 236 };
const SLOT = { w: 184, h: 132, gap: 26, y: 394 };
const LINE = { x: 30, y: 688, w: 1220, h: 208, x0: 112, x1: 1168, ly: 792 };
const TILTS = [-4, 3, -2.5, 4, -3];
const AMBER = '#d97706';

const slotX = (i: number, n: number) => {
  const total = n * SLOT.w + (n - 1) * SLOT.gap;
  return 640 - total / 2 + i * (SLOT.w + SLOT.gap);
};

const homeOf = (i: number, n: number) => {
  const spacing = 1120 / n;
  return { x: 80 + spacing * (i + 0.5) - CW / 2, y: 140 + (i % 2) * 22, tilt: TILTS[i % TILTS.length] };
};

const NumberCard: React.FC<{ value: number; color: string; tape: string; seed: number }> = ({ value, color, tape, seed }) => {
  const size = value >= 1000 ? 54 : 62;
  const digits = value >= 1000 ? 4 : String(value).length;
  const nw = digits * size * 0.62 + (value >= 1000 ? size * 0.24 : 0);
  return (
    <PaperSlip x={0} y={0} w={CW} h={CH} tape={tape} seed={seed}>
      <PlaceNumeral n={value} right={CW / 2 + nw / 2} y={62} size={size} />
      <rect x={CW / 2 - 34} y={CH - 18} width={68} height={7} rx={3.5} fill={color} />
    </PaperSlip>
  );
};

const DraggableCard: React.FC<{
  ci: number;
  value: number;
  pos: { x: number; y: number; tilt: number };
  dragging: boolean;
  glow: boolean;
  onStart: (ci: number, p: { x: number; y: number }) => void;
  onMove: (ci: number, p: { x: number; y: number }) => void;
  onEnd: (ci: number, p: { x: number; y: number }, moved: boolean) => void;
}> = ({ ci, value, pos, dragging, glow, onStart, onMove, onEnd }) => {
  const drag = useDrag({ onStart: (p) => onStart(ci, p), onMove: (p) => onMove(ci, p), onEnd: (p, m) => onEnd(ci, p, m) });
  const color = PIN_COLORS[ci % PIN_COLORS.length];
  return (
    <g
      {...drag.handlers}
      opacity={dragging ? 0 : 1}
      style={{
        transform: `translate(${pos.x}px, ${pos.y}px) rotate(${pos.tilt}deg) scale(${dragging ? 1.06 : 1})`,
        transformOrigin: `${CW / 2}px ${CH / 2}px`,
        transition: dragging ? 'none' : 'transform 340ms cubic-bezier(.2,.8,.2,1)',
        cursor: dragging ? 'grabbing' : 'grab',
        touchAction: 'none',
      }}
    >
      {glow && <rect x={-9} y={-9} width={CW + 18} height={CH + 18} rx={12} fill="none" stroke={AMBER} strokeWidth={5} strokeDasharray="12 8" />}
      <NumberCard value={value} color={color} tape={PIN_TAPES[ci % PIN_TAPES.length]} seed={ci * 7 + 2} />
    </g>
  );
};

export const UrutLab: React.FC = () => {
  const cards = useBanding((s) => s.cards);
  const slots = useBanding((s) => s.slots);
  const dir = useBanding((s) => s.dir);
  const checked = useBanding((s) => s.checked);
  const n = cards.length;
  const [drag, setDrag] = useState<{ ci: number; dx: number; dy: number; x: number; y: number } | null>(null);
  const win = useMemo(() => fitWindow(cards), [cards]);
  const values = slots.map((ci) => (ci === null ? null : cards[ci]));
  const res = checkOrder(values, dir);
  const pxs = res.placed.map((p) => axisX(p.v, win.from, win.to, LINE.x0, LINE.x1));
  const lv = stackLevels(pxs, 34, 3);

  const restPos = (ci: number) => {
    const s = slots.indexOf(ci);
    if (s >= 0) return { x: slotX(s, n) + (SLOT.w - CW) / 2, y: SLOT.y + (SLOT.h - CH) / 2, tilt: 0 };
    return homeOf(ci, n);
  };

  const onStart = (ci: number, p: { x: number; y: number }) => {
    const r = restPos(ci);
    setDrag({ ci, dx: p.x - r.x, dy: p.y - r.y, x: r.x, y: r.y });
  };
  const onMove = (ci: number, p: { x: number; y: number }) => setDrag((d) => (d && d.ci === ci ? { ...d, x: p.x - d.dx, y: p.y - d.dy } : d));
  const onEnd = (ci: number, p: { x: number; y: number }, moved: boolean) => {
    const d = drag;
    setDrag(null);
    if (!moved) return tapCard(ci);
    const cx = p.x - (d?.dx ?? CW / 2) + CW / 2;
    const cy = p.y - (d?.dy ?? CH / 2) + CH / 2;
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      const sx = slotX(i, n) + SLOT.w / 2;
      const sy = SLOT.y + SLOT.h / 2;
      const dd = Math.hypot(cx - sx, (cy - sy) * 1.3);
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    }
    placeCard(ci, bestD < 150 ? best : null);
  };

  const [lo, hi] = dir === 'naik' ? ['Terkecil', 'Terbesar'] : ['Terbesar', 'Terkecil'];

  return (
    <g>
      <HandTitle x={46} y={42} text="Papan Urutkan Bilangan" size={34} />
      <Pencil x={1236} y={44} anchor="end" size={24}>
        Geser kartu ke rel, atau ketuk kartunya
      </Pencil>
      <Pencil x={60} y={104} size={22} color="#5b5854">
        kartu di meja:
      </Pencil>

      {/* the rail */}
      <PaperSlip x={RAIL.x} y={RAIL.y} w={RAIL.w} h={RAIL.h} kind="grid" tape={TAPES.hijau} tapeAt="sides" seed={17}>
        <text x={RAIL.x + 40} y={RAIL.y + 34} dominantBaseline="middle" fontSize={27} fontWeight={700} fill="#222120" style={{ fontFamily: 'var(--font-hand)' }}>
          {lo}
        </text>
        <text x={RAIL.x + RAIL.w - 40} y={RAIL.y + 34} textAnchor="end" dominantBaseline="middle" fontSize={27} fontWeight={700} fill="#222120" style={{ fontFamily: 'var(--font-hand)' }}>
          {hi}
        </text>
        <line x1={RAIL.x + 180} y1={RAIL.y + 35} x2={RAIL.x + RAIL.w - 190} y2={RAIL.y + 35} stroke="var(--mod)" strokeWidth={5} strokeLinecap="round" />
        <path d={`M ${RAIL.x + RAIL.w - 176} ${RAIL.y + 35} l -20 -12 v 24 Z`} fill="var(--mod)" />
        {Array.from({ length: n }, (_, i) => {
          const x = slotX(i, n);
          const isWrong = checked && res.wrong?.includes(i);
          return (
            <g key={i}>
              <rect x={x} y={SLOT.y} width={SLOT.w} height={SLOT.h} rx={12} fill="#ffffff" fillOpacity={0.6} stroke={isWrong ? AMBER : '#8a867f'} strokeOpacity={isWrong ? 1 : 0.6} strokeWidth={isWrong ? 4 : 2.5} strokeDasharray="10 8" />
              <circle cx={x + SLOT.w / 2} cy={SLOT.y + SLOT.h + 20} r={15} fill="var(--mod)" />
              <text x={x + SLOT.w / 2} y={SLOT.y + SLOT.h + 21} textAnchor="middle" dominantBaseline="central" fontSize={17} fontWeight={800} fill="#fff">
                {i + 1}
              </text>
            </g>
          );
        })}
      </PaperSlip>

      {/* number line under the rail */}
      <PaperSlip x={LINE.x} y={LINE.y} w={LINE.w} h={LINE.h} tape={TAPES.biru} tapeAt="sides" seed={8}>
        <Pencil x={LINE.x + 34} y={LINE.y + LINE.h - 24} size={21} weight={700} color="#45433f">
          {`Garis bilangan ${formatNumber(win.from)}–${formatNumber(win.to)}`}
        </Pencil>
        <Pencil x={LINE.x + LINE.w - 30} y={LINE.y + LINE.h - 24} anchor="end" size={21} color="#6b6760">
          {dir === 'naik' ? 'baca dari kiri ke kanan →' : '← baca dari kanan ke kiri'}
        </Pencil>
        <Axis x0={LINE.x0} x1={LINE.x1} y={LINE.ly} from={win.from} to={win.to} />
      </PaperSlip>

      {/* strings from every card to its point */}
      {checked &&
        res.placed.map(({ slot }, k) => {
          const ci = slots[slot]!;
          const color = PIN_COLORS[ci % PIN_COLORS.length];
          const sx = slotX(slot, n) + SLOT.w / 2;
          const sy = SLOT.y + SLOT.h + 36;
          const px = pxs[k];
          const by = LINE.ly - 42 - lv[k] * 36;
          const wrong = !!res.wrong?.includes(slot);
          return (
            <g key={slot} pointerEvents="none" className="banding-fade">
              <path d={`M ${sx} ${sy} C ${sx} ${sy + 80}, ${px} ${by - 110}, ${px} ${by - 15}`} fill="none" stroke={color} strokeWidth={wrong ? 6 : 4} strokeLinecap="round" opacity={0.9} />
              <line x1={px} y1={by} x2={px} y2={LINE.ly} stroke={color} strokeWidth={3} />
              <circle cx={px} cy={LINE.ly} r={7} fill={color} stroke="#fff" strokeWidth={2.5} />
              <circle cx={px} cy={by} r={15} fill={color} stroke="#fff" strokeWidth={3} />
              <text x={px} y={by + 1} textAnchor="middle" dominantBaseline="central" fontSize={16} fontWeight={800} fill="#fff">
                {slot + 1}
              </text>
            </g>
          );
        })}

      {/* a soft "swap?" arc under the first pair that is out of order */}
      {checked && res.wrong && <SwapArc a={slotX(res.wrong[0], n) + SLOT.w / 2} b={slotX(res.wrong[1], n) + SLOT.w / 2} />}

      {/* cards (stable DOM order keeps the pointer capture; the dragged one is redrawn on top) */}
      {cards.map((v, ci) => {
        const isDrag = drag?.ci === ci;
        const pos = isDrag ? { x: drag.x, y: drag.y, tilt: 0 } : restPos(ci);
        const s = slots.indexOf(ci);
        return <DraggableCard key={`${ci}-${v}`} ci={ci} value={v} pos={pos} dragging={isDrag} glow={checked && s >= 0 && !!res.wrong?.includes(s)} onStart={onStart} onMove={onMove} onEnd={onEnd} />;
      })}
      {drag && (
        <g pointerEvents="none" style={{ transform: `translate(${drag.x}px, ${drag.y}px) scale(1.06)`, transformOrigin: `${CW / 2}px ${CH / 2}px` }}>
          <NumberCard value={cards[drag.ci]} color={PIN_COLORS[drag.ci % PIN_COLORS.length]} tape={PIN_TAPES[drag.ci % PIN_TAPES.length]} seed={drag.ci * 7 + 2} />
        </g>
      )}

      {/* friendly message */}
      <PaperSlip x={200} y={912} w={880} h={80} fill="#fffbe8" tape={TAPES.kuning} seed={27} tilt={-0.3}>
        <text x={640} y={953} textAnchor="middle" dominantBaseline="middle" fontSize={30} fontWeight={700} fill="#222120" style={{ fontFamily: 'var(--font-hand)' }}>
          {checked ? res.text : 'Susun kartunya, lalu tekan “Cek di Garis Bilangan”.'}
        </text>
      </PaperSlip>
      {checked && res.ordered && res.allPlaced && <Stamp x={1150} y={946} />}
    </g>
  );
};

const SwapArc: React.FC<{ a: number; b: number }> = ({ a, b }) => {
  const y = SLOT.y + SLOT.h + 40;
  const m = (a + b) / 2;
  return (
    <g pointerEvents="none" className="banding-fade">
      <path d={`M ${a + 22} ${y} Q ${m} ${y + 70} ${b - 22} ${y}`} fill="none" stroke={AMBER} strokeWidth={4.5} strokeLinecap="round" />
      <path d={`M ${a + 22} ${y} l 3 16 M ${a + 22} ${y} l 15 6`} stroke={AMBER} strokeWidth={4.5} strokeLinecap="round" />
      <path d={`M ${b - 22} ${y} l -3 16 M ${b - 22} ${y} l -15 6`} stroke={AMBER} strokeWidth={4.5} strokeLinecap="round" />
      <rect x={m - 46} y={y + 40} width={92} height={32} rx={16} fill="#fff7e6" stroke={AMBER} strokeWidth={2.5} />
      <text x={m} y={y + 57} textAnchor="middle" dominantBaseline="central" fontSize={20} fontWeight={700} fill="#92400e" style={{ fontFamily: 'var(--font-hand)' }}>
        tukar?
      </text>
    </g>
  );
};

const Stamp: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y}) rotate(-10)`} className="banding-pop" pointerEvents="none">
    <circle r={46} fill="#f0fdf4" stroke="var(--mod)" strokeWidth={4} />
    <circle r={38} fill="none" stroke="var(--mod)" strokeWidth={1.5} strokeDasharray="3 4" />
    <text y={-4} textAnchor="middle" dominantBaseline="central" fontSize={22} fontWeight={700} fill="var(--mod)" style={{ fontFamily: 'var(--font-hand)' }}>
      sejajar!
    </text>
    <path d="M -14 14 l 8 8 l 18 -16" fill="none" stroke="var(--mod)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
  </g>
);
