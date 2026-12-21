import React, { useMemo, useState } from 'react';
import { formatNumber, lineWindow } from '../../../math/bilangan';
import { checkOrder, lineHint, spreadX, stackLevels } from '../../../math/banding';
import { CARD_COLORS, CARD_TAPES, panFocus, placeInSlot, putOnLine, setZoom, tapCard, tapLine, tapSlot, toTable, useBanding } from '../../../store/bandingStore';
import { notify } from '../../../store/uiStore';
import { INK, PlaceNumeral } from '../../kit/cards';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { Axis, axisX, useDrag, useTweenWindow } from './common';

/* ============================================================================
 * Sub-Lab 4B — Garis Bilangan 0–100 & Papan Urutkan. Number cards (paper +
 * washi tape) lie on the table. The child hangs them on the 0–100 line (drag,
 * or tap a card and then tap the line; the line zooms into one tens range
 * such as 40–50) and lays them on the order rail (Terkecil → Terbesar or
 * Terbesar → Terkecil). "Cek di Garis Bilangan" ties a string from every rail
 * card to its own point on the line: crossing strings mean the order does not
 * match the line yet. Friendly words only, never a red cross or a score.
 * ========================================================================== */

export const CW = 150;
export const CH = 106;
const HS = 0.8;
const STRIP = { x: 30, y: 232, w: 1340, h: 380, x0: 120, x1: 1280, ly: 500 };
const RAIL = { x: 110, y: 630, w: 1180, h: 244 };
const SLOT = { w: 178, h: 128, gap: 24, y: 646 };
const TABLE = { y: 74, h: 150 };
const TILTS = [-4, 3, -2.5, 4, -3];
const AMBER = '#d97706';
const LEVEL = 96;
const STEM = 46;

/** Left x of rail position p (0 = leftmost). */
const railX = (p: number, n: number) => {
  const total = n * SLOT.w + (n - 1) * SLOT.gap;
  return 700 - total / 2 + p * (SLOT.w + SLOT.gap);
};

const homeOf = (i: number, n: number) => {
  const spacing = Math.min(250, 1260 / n);
  const x0 = 700 - (spacing * n) / 2;
  return { x: x0 + spacing * (i + 0.5), y: 150 + (i % 2 ? 6 : -6), tilt: TILTS[i % TILTS.length], s: 1 };
};

type Pos = { x: number; y: number; tilt: number; s: number };

/** A number card: a white paper slip, coloured digits, a colour strip and its own washi tape. */
export const NumberCard: React.FC<{ value: number; ci: number }> = ({ value, ci }) => {
  const size = 64;
  const nw = String(value).length * size * 0.62;
  const color = CARD_COLORS[ci % CARD_COLORS.length];
  return (
    <PaperSlip x={0} y={0} w={CW} h={CH} tape={CARD_TAPES[ci % CARD_TAPES.length]} seed={ci * 7 + 2}>
      <PlaceNumeral n={value} right={CW / 2 + nw / 2} y={56} size={size} />
      <rect x={CW / 2 - 36} y={CH - 17} width={72} height={7} rx={3.5} fill={color} />
    </PaperSlip>
  );
};

const CardView: React.FC<{
  ci: number;
  value: number;
  pos: Pos;
  hidden: boolean;
  selected: boolean;
  glow: boolean;
  animate: boolean;
  /** stem down to the line (world distance from the card centre) and whether the card sits on its own point */
  stem: { len: number; dx: number; exact: boolean } | null;
  out: 'left' | 'right' | null;
  onStart: (ci: number, p: { x: number; y: number }) => void;
  onMove: (ci: number, p: { x: number; y: number }) => void;
  onEnd: (ci: number, p: { x: number; y: number }, moved: boolean) => void;
}> = ({ ci, value, pos, hidden, selected, glow, animate, stem, out, onStart, onMove, onEnd }) => {
  const drag = useDrag({ onStart: (p) => onStart(ci, p), onMove: (p) => onMove(ci, p), onEnd: (p, m) => onEnd(ci, p, m) });
  const color = CARD_COLORS[ci % CARD_COLORS.length];
  const s = pos.s * (selected ? 1.07 : 1);
  return (
    <g
      {...drag.handlers}
      opacity={hidden ? 0 : 1}
      style={{
        transform: `translate(${pos.x - CW / 2}px, ${pos.y - CH / 2}px) rotate(${pos.tilt}deg) scale(${s})`,
        transformOrigin: `${CW / 2}px ${CH / 2}px`,
        transition: animate ? 'transform 380ms cubic-bezier(.2,.8,.2,1)' : 'none',
        cursor: 'grab',
        touchAction: 'none',
      }}
    >
      {stem && (
        <g pointerEvents="none">
          <line x1={CW / 2} y1={CH - 4} x2={CW / 2 + stem.dx / s} y2={CH / 2 + stem.len / s} stroke={color} strokeWidth={4 / s} />
          <circle cx={CW / 2 + stem.dx / s} cy={CH / 2 + stem.len / s} r={(stem.exact ? 10 : 9) / s} fill={stem.exact ? color : '#fff'} stroke={stem.exact ? '#fff' : color} strokeWidth={3.5 / s} />
        </g>
      )}
      {/* generous grab area */}
      <rect x={-14} y={-18} width={CW + 28} height={CH + 30} fill="transparent" />
      {selected && <rect x={-12} y={-12} width={CW + 24} height={CH + 24} rx={14} fill="var(--mod)" fillOpacity={0.12} stroke="var(--mod)" strokeWidth={5} strokeDasharray="14 9" />}
      {glow && <rect x={-10} y={-10} width={CW + 20} height={CH + 20} rx={12} fill="none" stroke={AMBER} strokeWidth={5} strokeDasharray="12 8" />}
      <NumberCard value={value} ci={ci} />
      {out && <path d={out === 'left' ? `M -26 ${CH / 2} l 18 -14 v 28 Z` : `M ${CW + 26} ${CH / 2} l -18 -14 v 28 Z`} fill={color} />}
    </g>
  );
};

export const GarisLab: React.FC = () => {
  const cards = useBanding((s) => s.cards);
  const slots = useBanding((s) => s.slots);
  const line = useBanding((s) => s.line);
  const selected = useBanding((s) => s.selected);
  const dir = useBanding((s) => s.dir);
  const checked = useBanding((s) => s.checked);
  const zoom = useBanding((s) => s.zoom);
  const focus = useBanding((s) => s.focus);
  const n = cards.length;
  // Terbesar → Terkecil starts at the big end of the line (the right), so a
  // correct order never crosses the strings in either direction
  const slotX = (i: number, nn: number) => railX(dir === 'turun' ? nn - 1 - i : i, nn);
  const slotCenter = (i: number, nn: number) => ({ x: slotX(i, nn) + SLOT.w / 2, y: SLOT.y + SLOT.h / 2 });
  const target = useMemo(() => lineWindow(zoom, focus), [zoom, focus]);
  const { win, animating } = useTweenWindow(target);
  const [drag, setDrag] = useState<{ ci: number; dx: number; dy: number; x: number; y: number } | null>(null);

  const X = (v: number) => axisX(v, win.from, win.to, STRIP.x0, STRIP.x1);
  const valueAt = (px: number) => {
    const raw = target.from + ((px - STRIP.x0) / (STRIP.x1 - STRIP.x0)) * (target.to - target.from);
    return Math.max(target.from, Math.min(target.to, Math.round(raw)));
  };

  // cards hanging on the line: inside the window (stacked so they do not overlap) or off its ends
  const hung = cards.map((_, ci) => line[ci]).map((at, ci) => ({ ci, at })).filter((h): h is { ci: number; at: number } => h.at !== null);
  const inside = hung.filter((h) => h.at >= win.from - 1e-6 && h.at <= win.to + 1e-6);
  const pts = inside.map((h) => X(h.at));
  const levels = stackLevels(pts, CW * HS + 10, 2);
  // within a level, crowded cards slide apart (their stems lean to the point)
  const cardXs = pts.slice();
  for (const lv of [0, 1]) {
    const idx = pts.map((_, k) => k).filter((k) => levels[k] === lv);
    const xs = spreadX(
      idx.map((k) => pts[k]),
      CW * HS + 12,
      STRIP.x + 70,
      STRIP.x + STRIP.w - 70,
    );
    idx.forEach((k, j) => (cardXs[k] = xs[j]));
  }
  const leftOut = hung.filter((h) => h.at < win.from - 1e-6).sort((p, q) => q.at - p.at);
  const rightOut = hung.filter((h) => h.at > win.to + 1e-6).sort((p, q) => p.at - q.at);

  const restPos = (ci: number): { pos: Pos; stem: { len: number; dx: number; exact: boolean } | null; out: 'left' | 'right' | null } => {
    const s = slots.indexOf(ci);
    if (s >= 0) {
      const c = slotCenter(s, n);
      return { pos: { x: c.x, y: c.y, tilt: 0, s: 1 }, stem: null, out: null };
    }
    const at = line[ci];
    if (at !== null) {
      const k = inside.findIndex((h) => h.ci === ci);
      if (k >= 0) {
        const lift = STEM + levels[k] * LEVEL;
        const bottom = STRIP.ly - lift;
        return { pos: { x: cardXs[k], y: bottom - (CH * HS) / 2, tilt: 0, s: HS }, stem: { len: lift + (CH * HS) / 2, dx: pts[k] - cardXs[k], exact: at === cards[ci] }, out: null };
      }
      const li = leftOut.findIndex((h) => h.ci === ci);
      const ri = rightOut.findIndex((h) => h.ci === ci);
      const side = li >= 0 ? 'left' : 'right';
      const j = li >= 0 ? li : ri;
      return { pos: { x: side === 'left' ? STRIP.x + 70 : STRIP.x + STRIP.w - 70, y: STRIP.ly - 92 - j * 74, tilt: 0, s: 0.56 }, stem: null, out: side };
    }
    return { pos: homeOf(ci, n), stem: null, out: null };
  };

  const onStart = (ci: number, p: { x: number; y: number }) => {
    const r = restPos(ci).pos;
    setDrag({ ci, dx: p.x - r.x, dy: p.y - r.y, x: r.x, y: r.y });
  };
  const onMove = (ci: number, p: { x: number; y: number }) => setDrag((d) => (d && d.ci === ci ? { ...d, x: p.x - d.dx, y: p.y - d.dy } : d));
  const onEnd = (ci: number, p: { x: number; y: number }, moved: boolean) => {
    const d = drag;
    setDrag(null);
    if (!moved) {
      // a card is picked up and another card lying on the rail is tapped: drop it into that slot
      const sl = slots.indexOf(ci);
      if (selected !== null && selected !== ci && sl >= 0) return placeInSlot(selected, sl);
      return tapCard(ci);
    }
    const cx = p.x - (d?.dx ?? 0);
    const cy = p.y - (d?.dy ?? 0);
    if (cy > STRIP.y - 10 && cy < STRIP.y + STRIP.h - 30 && cx > STRIP.x0 - 50 && cx < STRIP.x1 + 50) return putOnLine(ci, valueAt(cx));
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      const c = slotCenter(i, n);
      const dd = Math.hypot(cx - c.x, (cy - c.y) * 1.3);
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    }
    if (bestD < 170 || cy > RAIL.y) return placeInSlot(ci, best);
    toTable(ci);
  };

  // taps on the paper (not on a card)
  const stripTap = useDrag({
    onEnd: (p, moved) => {
      if (moved) return;
      if (!tapLine(valueAt(p.x))) notify('Ketuk sebuah kartu dulu, lalu ketuk garis bilangannya.');
    },
  });

  const values = slots.map((ci) => (ci === null ? null : cards[ci]));
  const res = checkOrder(values, dir);
  const pxs = res.placed.map((q) => X(q.v));

  // the one friendly sentence under everything
  const off = hung.find((h) => h.at !== cards[h.ci]);
  const onTable = cards.filter((_, ci) => line[ci] === null && !slots.includes(ci)).length;
  let message: string;
  if (checked) message = res.text;
  else if (selected !== null) message = `Kartu ${formatNumber(cards[selected])} terangkat. Ketuk garis bilangan, atau ketuk kotak di rel.`;
  else if (off) message = lineHint(cards[off.ci], off.at);
  else if (hung.length && onTable === 0 && !slots.some((q) => q !== null)) message = 'Semua kartu sudah di titiknya! Sekarang susun di rel urutan.';
  else if (slots.every((q) => q !== null)) message = 'Rel sudah penuh. Tekan “Cek di Garis Bilangan”.';
  else message = 'Ketuk atau geser kartu ke garis bilangan, lalu susun di rel.';

  const hintBand = !checked && selected === null && off ? (() => {
    const v = cards[off.ci];
    // a whole ten gets a narrow band round its own tick, others the tens range they lie in
    const [a, b] = v % 10 === 0 ? [v - 0.8, v + 0.8] : [Math.floor(v / 10) * 10, Math.floor(v / 10) * 10 + 10];
    return { from: Math.max(win.from, a), to: Math.min(win.to, b) };
  })() : null;

  const drawOrder = cards.map((_, ci) => ci).sort((p, q) => (p === selected ? 1 : q === selected ? -1 : 0));

  return (
    <g>
      <rect data-banding-world x={0} y={0} width={1400} height={1000} fill="transparent" pointerEvents="none" />
      <HandTitle x={46} y={40} text="Garis Bilangan 0–100 & Papan Urutkan" size={34} />
      <Pencil x={1354} y={42} anchor="end" size={25}>
        Ketuk kartu, lalu ketuk tempatnya (atau geser saja)
      </Pencil>

      {/* the table: tap to put a picked-up card back */}
      <rect x={20} y={TABLE.y} width={1360} height={TABLE.h} fill="transparent" onClick={() => selected !== null && (line[selected] !== null || slots.includes(selected)) && toTable(selected)} />
      {onTable === 0 && (
        <Pencil x={700} y={150} anchor="middle" size={24} color="#6b5a43">
          (meja kosong: semua kartu sudah dipakai)
        </Pencil>
      )}

      {/* the number line */}
      <PaperSlip x={STRIP.x} y={STRIP.y} w={STRIP.w} h={STRIP.h} tape={TAPES.biru} tapeAt="sides" seed={12}>
        <rect x={STRIP.x + 10} y={STRIP.y + 10} width={STRIP.w - 20} height={STRIP.h - 64} fill="transparent" style={{ cursor: selected !== null ? 'copy' : 'default' }} {...stripTap.handlers} />
        {hintBand && hintBand.to > hintBand.from && (
          <rect x={X(hintBand.from)} y={STRIP.ly - 26} width={X(hintBand.to) - X(hintBand.from)} height={52} rx={10} fill={AMBER} opacity={0.16} pointerEvents="none" />
        )}
        <Axis x0={STRIP.x0} x1={STRIP.x1} y={STRIP.ly} from={win.from} to={win.to} />
        <Pencil x={STRIP.x + 36} y={STRIP.y + STRIP.h - 26} size={24} weight={700} color="#45433f">
          {checked ? '' : zoom === 10 ? 'Garis bilangan 0–100 · loncat 10' : `Diperbesar: ${target.from}–${target.to} · loncat 1`}
        </Pencil>
        {zoom === 1 ? (
          <g>
            {target.from > 0 && <LineChip x={STRIP.x + STRIP.w - 520} label={`◀ ${target.from - 10}–${target.from}`} onTap={() => panFocus(-10)} />}
            <LineChip x={STRIP.x + STRIP.w - 360} label="0–100" onTap={() => setZoom(10)} />
            {target.to < 100 && <LineChip x={STRIP.x + STRIP.w - 200} label={`${target.to}–${target.to + 10} ▶`} onTap={() => panFocus(10)} />}
          </g>
        ) : (
          !checked && (
            <Pencil x={STRIP.x + STRIP.w - 34} y={STRIP.y + STRIP.h - 26} anchor="end" size={22} color="#6b6760">
              makin ke kanan, makin besar →
            </Pencil>
          )
        )}
        {hung.length === 0 && !drag && (
          <g data-noprint>
          <Pencil x={700} y={STRIP.y + 96} anchor="middle" size={27} color="#a29d94">
            {selected !== null ? `Ketuk tempat ${formatNumber(cards[selected])} di garis ini` : 'Gantung kartu di atas garis: ketuk kartu, lalu ketuk tempatnya'}
          </Pencil>
          </g>
        )}
        {drag && drag.y > STRIP.y - 10 && drag.y < STRIP.y + STRIP.h - 30 && (
          <line x1={drag.x} y1={drag.y + 40} x2={drag.x} y2={STRIP.ly + 22} stroke="var(--mod)" strokeWidth={3} strokeDasharray="6 7" pointerEvents="none" />
        )}
      </PaperSlip>

      {/* the order rail */}
      <PaperSlip x={RAIL.x} y={RAIL.y} w={RAIL.w} h={RAIL.h} kind="grid" tape={TAPES.ungu} tapeAt="sides" seed={17}>
        {Array.from({ length: n }, (_, i) => {
          const x = slotX(i, n);
          const isWrong = checked && !!res.wrong?.includes(i);
          return (
            <g key={i} style={{ cursor: selected !== null ? 'copy' : 'default' }} onClick={() => tapSlot(i)}>
              <rect x={x} y={SLOT.y} width={SLOT.w} height={SLOT.h} rx={12} fill="#ffffff" fillOpacity={selected !== null ? 0.95 : 0.6} stroke={isWrong ? AMBER : selected !== null ? 'var(--mod)' : '#8a867f'} strokeOpacity={isWrong || selected !== null ? 1 : 0.6} strokeWidth={isWrong || selected !== null ? 4 : 2.5} strokeDasharray="10 8" />
            </g>
          );
        })}
        <text x={RAIL.x + 36} y={RAIL.y + 192} dominantBaseline="middle" fontSize={29} fontWeight={700} fill={INK} style={{ fontFamily: 'var(--font-hand)' }}>
          Terkecil
        </text>
        <text x={RAIL.x + RAIL.w - 36} y={RAIL.y + 192} textAnchor="end" dominantBaseline="middle" fontSize={29} fontWeight={700} fill={INK} style={{ fontFamily: 'var(--font-hand)' }}>
          Terbesar
        </text>
        <line x1={RAIL.x + 170} y1={RAIL.y + 193} x2={RAIL.x + RAIL.w - 184} y2={RAIL.y + 193} stroke="var(--mod)" strokeWidth={5} strokeLinecap="round" />
        {dir === 'naik' ? <path d={`M ${RAIL.x + RAIL.w - 166} ${RAIL.y + 193} l -22 -13 v 26 Z`} fill="var(--mod)" /> : <path d={`M ${RAIL.x + 152} ${RAIL.y + 193} l 22 -13 v 26 Z`} fill="var(--mod)" />}
        <Pencil x={700} y={RAIL.y + 224} anchor="middle" size={24} color="#6b6760">
          {dir === 'naik' ? 'mulai dari kiri: kotak 1 untuk yang terkecil' : 'mulai dari kanan: kotak 1 untuk yang terbesar'}
        </Pencil>
      </PaperSlip>

      {/* strings from every rail card to its own point on the line */}
      {checked &&
        res.placed.map(({ slot, v }, k) => {
          const ci = slots[slot]!;
          const color = CARD_COLORS[ci % CARD_COLORS.length];
          const c = slotCenter(slot, n);
          const sx = c.x;
          const sy = c.y - CH / 2 + 8;
          const px = pxs[k];
          if (v < win.from - 1e-6 || v > win.to + 1e-6) return null;
          const wrong = !!res.wrong?.includes(slot);
          return (
            <g key={slot} pointerEvents="none" className="banding-fade">
              <path d={`M ${sx} ${sy} C ${sx} ${sy - 70}, ${px} ${STRIP.ly + 110}, ${px} ${STRIP.ly + 14}`} fill="none" stroke="#fff" strokeWidth={wrong ? 10 : 8} strokeLinecap="round" opacity={0.85} />
              <path d={`M ${sx} ${sy} C ${sx} ${sy - 70}, ${px} ${STRIP.ly + 110}, ${px} ${STRIP.ly + 14}`} fill="none" stroke={color} strokeWidth={wrong ? 6 : 4.5} strokeLinecap="round" />
              <circle cx={px} cy={STRIP.ly} r={16} fill={color} stroke="#fff" strokeWidth={3} />
              <text x={px} y={STRIP.ly + 1} textAnchor="middle" dominantBaseline="central" fontSize={17} fontWeight={800} fill="#fff">
                {slot + 1}
              </text>
            </g>
          );
        })}

      {/* a soft "tukar?" tag under the first pair that is out of order */}
      {checked && res.wrong && <SwapTag a={slotCenter(res.wrong[0], n).x} b={slotCenter(res.wrong[1], n).x} />}

      {/* cards (stable keys keep the pointer capture; the dragged one is redrawn on top) */}
      {drawOrder.map((ci) => {
        const v = cards[ci];
        const r = restPos(ci);
        const s = slots.indexOf(ci);
        return (
          <CardView
            key={ci}
            ci={ci}
            value={v}
            pos={r.pos}
            stem={r.stem}
            out={r.out}
            hidden={drag?.ci === ci}
            selected={selected === ci}
            glow={checked && s >= 0 && !!res.wrong?.includes(s)}
            animate={!animating}
            onStart={onStart}
            onMove={onMove}
            onEnd={onEnd}
          />
        );
      })}
      {drag && (
        <g pointerEvents="none" style={{ transform: `translate(${drag.x - CW / 2}px, ${drag.y - CH / 2}px) scale(1.06)`, transformOrigin: `${CW / 2}px ${CH / 2}px` }}>
          <NumberCard value={cards[drag.ci]} ci={drag.ci} />
        </g>
      )}

      {/* slot numbers, as little stickers over the card corners */}
      {Array.from({ length: n }, (_, i) => (
        <g key={i} pointerEvents="none">
          <circle cx={slotX(i, n) + 6} cy={SLOT.y + 6} r={16} fill="var(--mod)" stroke="#fff" strokeWidth={3} />
          <text x={slotX(i, n) + 6} y={SLOT.y + 7} textAnchor="middle" dominantBaseline="central" fontSize={18} fontWeight={800} fill="#fff">
            {i + 1}
          </text>
        </g>
      ))}

      {/* friendly message */}
      <PaperSlip x={180} y={892} w={1040} h={84} fill="#fffbe8" tape={TAPES.kuning} seed={27} tilt={-0.3}>
        <text x={700} y={935} textAnchor="middle" dominantBaseline="middle" fontSize={message.length > 62 ? 27 : 30} fontWeight={700} fill={INK} style={{ fontFamily: 'var(--font-hand)' }}>
          {message}
        </text>
      </PaperSlip>
      {checked && res.ordered && res.allPlaced && <Stamp x={1290} y={930} />}
    </g>
  );
};

const LineChip: React.FC<{ x: number; label: string; onTap: () => void }> = ({ x, label, onTap }) => (
  <g style={{ cursor: 'pointer' }} onClick={onTap} onPointerDown={(e) => e.stopPropagation()}>
    <rect x={x} y={STRIP.y + STRIP.h - 52} width={146} height={44} rx={12} fill="#fff" stroke="var(--mod)" strokeWidth={3} filter="url(#soft-shadow)" />
    <text x={x + 73} y={STRIP.y + STRIP.h - 29} textAnchor="middle" dominantBaseline="central" fontSize={22} fontWeight={800} fill={INK} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {label}
    </text>
  </g>
);

const SwapTag: React.FC<{ a: number; b: number }> = ({ a, b }) => {
  const y = SLOT.y + SLOT.h + 10;
  const m = (a + b) / 2;
  return (
    <g pointerEvents="none" className="banding-fade">
      <path d={`M ${a} ${y - 10} Q ${m} ${y + 22} ${b} ${y - 10}`} fill="none" stroke={AMBER} strokeWidth={3.5} strokeLinecap="round" strokeDasharray="2 8" />
      <rect x={m - 56} y={y - 2} width={112} height={34} rx={17} fill="#fff7e6" stroke={AMBER} strokeWidth={2.5} />
      <text x={m} y={y + 16} textAnchor="middle" dominantBaseline="central" fontSize={22} fontWeight={700} fill="#92400e" style={{ fontFamily: 'var(--font-hand)' }}>
        ⇄ tukar?
      </text>
    </g>
  );
};

const Stamp: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y}) rotate(-10)`} pointerEvents="none">
    <g className="banding-pop">
    <circle r={50} fill="#f5f3ff" stroke="var(--mod)" strokeWidth={4} />
    <circle r={41} fill="none" stroke="var(--mod)" strokeWidth={1.5} strokeDasharray="3 4" />
    <text y={-6} textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={700} fill="var(--mod)" style={{ fontFamily: 'var(--font-hand)' }}>
      cocok!
    </text>
    <path d="M -15 14 l 9 9 l 19 -18" fill="none" stroke="var(--mod)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </g>
);
