import React, { useLayoutEffect, useRef, useState } from 'react';
import { PLACE, PLACES, decompose, expandedTerms, type PlaceId } from '../../../math/bilangan';
import { nameParts } from '../../../math/baca';
import { sayNumber } from '../../../math/speech';
import { ArrowCard, usePlaceColor, type CardGeom } from '../../kit/cards';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { useStage } from '../../canvas/Stage';
import { bacaStore, returnCard, setValue, toggleCard, type PickPlace, type Picked } from '../../../store/bacaStore';

/* ============================================================================
 * Modul 2 pieces on the table: the number board (big place-coloured numeral +
 * its name), the odometer (roda angka 0–100), the card-stacking mat and the
 * rack of arrow cards (100 / 10…90 / 1…9). Cards and drums work with a tap
 * and with a drag.
 * ========================================================================== */

/* ------------------------------------------------------- pointer helpers */

/** Pointer event → world units of the current stage. */
export function useToWorld() {
  const map = useStage();
  return (e: React.PointerEvent) => {
    const t = e.currentTarget as SVGElement;
    const svg = t.ownerSVGElement ?? (t as SVGSVGElement);
    const r = svg.getBoundingClientRect();
    const [x, y] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    return { x, y };
  };
}

interface DragInfo<K> {
  k: K;
  id: number;
  sx: number;
  sy: number;
  x: number;
  y: number;
  moved: boolean;
}

/** Tap-or-drag for many items: `bind(key)` gives the pointer handlers; `onEnd` gets the drag (moved = false is a tap). */
export function useTapDrag<K>(onEnd: (d: DragInfo<K>) => void) {
  const toWorld = useToWorld();
  const ref = useRef<DragInfo<K> | null>(null);
  const [drag, setDrag] = useState<DragInfo<K> | null>(null);
  const bind = (k: K) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (ref.current) return;
      e.stopPropagation();
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      const p = toWorld(e);
      const d = { k, id: e.pointerId, sx: p.x, sy: p.y, x: p.x, y: p.y, moved: false };
      ref.current = d;
      setDrag(d);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = ref.current;
      if (!d || d.id !== e.pointerId) return;
      const p = toWorld(e);
      const nd = { ...d, x: p.x, y: p.y, moved: d.moved || Math.hypot(p.x - d.sx, p.y - d.sy) > 16 };
      ref.current = nd;
      setDrag(nd);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const d = ref.current;
      if (!d || d.id !== e.pointerId) return;
      ref.current = null;
      setDrag(null);
      onEnd(d);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      if (ref.current?.id !== e.pointerId) return;
      ref.current = null;
      setDrag(null);
    },
  });
  return { drag, bind };
}

/* ----------------------------------------------------- numerals & names */

/** Big numeral with a place label above every digit. */
export const BigNumber: React.FC<{ n: number; cx: number; y: number; size: number; pop?: boolean }> = ({ n, cx, y, size, pop }) => {
  const color = usePlaceColor();
  const digits = String(n).split('').map(Number);
  const shown = PLACES.slice(PLACES.length - digits.length);
  const cw = size * 0.64;
  const x0 = cx - (digits.length * cw) / 2;
  return (
    <g>
      {digits.map((dg, i) => {
        const p = shown[i];
        const x = x0 + i * cw + cw / 2;
        return (
          <g key={`${digits.length}-${i}`} className={pop ? 'pop-in' : undefined}>
            <rect x={x - cw / 2 + 4} y={y - size * 0.5 - 58} width={cw - 8} height={38} rx={19} fill={PLACE[p.id].tint} />
            <text x={x} y={y - size * 0.5 - 38} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(24, cw * 0.25)} fontWeight={800} fill={PLACE[p.id].color}>
              {p.label}
            </text>
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={800} fill={color(p.id)} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {dg}
            </text>
          </g>
        );
      })}
    </g>
  );
};

/** The number's name, each part in its place colour ("tujuh puluh" hijau, "tiga" oranye; "dua" oranye + "belas" hijau). */
export const NameLine: React.FC<{ n: number; x: number; y: number; size?: number; maxW?: number; anchor?: 'start' | 'middle' | 'end' }> = ({ n, x, y, size = 40, maxW = 860, anchor = 'middle' }) => {
  const color = usePlaceColor();
  const parts = nameParts(n);
  const len = parts.reduce((s, p) => s + p.text.length + 1, 0);
  const fs = Math.min(size, maxW / (len * 0.48));
  return (
    <text x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize={fs} fontWeight={700} style={{ fontFamily: 'var(--font-hand)' }}>
      {parts.map((p, i) => (
        <tspan key={i} fill={color(p.place)}>
          {i > 0 && !p.glue ? ' ' : ''}
          {p.text}
        </tspan>
      ))}
    </text>
  );
};

/** "40 + 6" with every term in its place colour. */
export const ExpandedText: React.FC<{ n: number; x: number; y: number; size?: number; anchor?: 'start' | 'middle' | 'end'; prefix?: string }> = ({ n, x, y, size = 40, anchor = 'end', prefix }) => {
  const color = usePlaceColor();
  const terms = expandedTerms(n);
  return (
    <text x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize={size} fontWeight={800} fill="#45433f" style={{ fontVariantNumeric: 'tabular-nums' }}>
      {prefix}
      {terms.map((t, i) => (
        <tspan key={i}>
          {i > 0 ? ' + ' : ''}
          <tspan fill={color(t.place)}>{t.value}</tspan>
        </tspan>
      ))}
    </text>
  );
};

/** Round speaker button drawn on the table. */
export const TableSpeaker: React.FC<{ cx: number; cy: number; n: number; r?: number }> = ({ cx, cy, n, r = 44 }) => (
  <g onClick={() => sayNumber(n)} style={{ cursor: 'pointer' }}>
    <title>Dengarkan cara membacanya</title>
    <circle cx={cx} cy={cy} r={r} fill="#ffffff" stroke="var(--mod)" strokeWidth={3.5} filter="url(#soft-shadow)" />
    <g transform={`translate(${cx - r * 0.5} ${cy - r * 0.47}) scale(${r / 23})`} fill="none" stroke="var(--mod)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9v6h4l5 4V5L7 9H3z" fill="var(--mod)" />
      <path d="M16 8.5a5 5 0 0 1 0 7" />
      <path d="M19 5.5a9 9 0 0 1 0 13" />
    </g>
  </g>
);

/** A paper button lying on the table (an in-world twin of a dock button). */
export const PaperButton: React.FC<{ x: number; y: number; w: number; h?: number; label: string; onClick: () => void; active?: boolean }> = ({ x, y, w, h = 84, label, onClick, active }) => (
  <g onClick={onClick} style={{ cursor: 'pointer' }}>
    <rect x={x} y={y} width={w} height={h} rx={16} fill={active ? 'var(--mod-tint)' : 'var(--mod)'} stroke="var(--mod)" strokeWidth={3} filter="url(#soft-shadow)" />
    <text x={x + w / 2} y={y + h / 2 + 2} textAnchor="middle" dominantBaseline="middle" fontSize={30} fontWeight={800} fill={active ? '#45433f' : '#ffffff'}>
      {label}
    </text>
  </g>
);

/* --------------------------------------------------------------- odometer */

const WHEEL_W = 122;
const WHEEL_H = 128;
const ARROW_H = 60;

/** One digit drum (0–9, or 0–1 for ratusan) that rolls; 9 → 0 rolls on forward like a real odometer. */
const Wheel: React.FC<{ x: number; y: number; digit: number; place: PlaceId; dim?: boolean; glow?: boolean; maxDigit?: number; onStep: (d: number) => void }> = ({ x, y, digit, place, dim, glow, maxDigit = 9, onStep }) => {
  const color = usePlaceColor();
  const P = PLACE[place];
  const id = `baca-wheel-${place}`;
  const [st, setSt] = useState({ pos: digit, anim: true });
  const prev = useRef(digit);
  useLayoutEffect(() => {
    const p = prev.current;
    prev.current = digit;
    if (p === digit) return;
    if (maxDigit === 9 && p === 9 && digit === 0) {
      setSt({ pos: 10, anim: true });
      const t = setTimeout(() => setSt({ pos: 0, anim: false }), 560);
      return () => clearTimeout(t);
    }
    if (maxDigit === 9 && p === 0 && digit === 9) {
      setSt({ pos: 10, anim: false });
      let r2 = 0;
      const r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => setSt({ pos: 9, anim: true }));
      });
      return () => {
        cancelAnimationFrame(r1);
        cancelAnimationFrame(r2);
      };
    }
    setSt({ pos: digit, anim: true });
  }, [digit, maxDigit]);

  // drag the drum: up = +1, down = −1 (one step every 52 world units)
  const toWorld = useToWorld();
  const drag = useRef<{ id: number; y0: number; done: number } | null>(null);
  const faces = maxDigit === 9 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0] : [0, 1];

  return (
    <g>
      <g onClick={() => onStep(+1)} style={{ cursor: 'pointer' }}>
        <rect x={x} y={y - ARROW_H - 8} width={WHEEL_W} height={ARROW_H} rx={14} fill={P.tint} stroke={P.color} strokeOpacity={0.55} strokeWidth={2.5} />
        <path d={`M ${x + WHEEL_W / 2} ${y - ARROW_H + 6} l 20 26 h -40 Z`} fill={P.color} />
      </g>
      <g onClick={() => onStep(-1)} style={{ cursor: 'pointer' }}>
        <rect x={x} y={y + WHEEL_H + 8} width={WHEEL_W} height={ARROW_H} rx={14} fill={P.tint} stroke={P.color} strokeOpacity={0.55} strokeWidth={2.5} />
        <path d={`M ${x + WHEEL_W / 2} ${y + WHEEL_H + ARROW_H - 6} l 20 -26 h -40 Z`} fill={P.color} />
      </g>
      <clipPath id={id}>
        <rect x={x} y={y} width={WHEEL_W} height={WHEEL_H} rx={10} />
      </clipPath>
      {glow && <rect x={x - 12} y={y - 12} width={WHEEL_W + 24} height={WHEEL_H + 24} rx={20} fill={P.color} opacity={0.22} className="pop-in" />}
      <rect x={x - 4} y={y - 4} width={WHEEL_W + 8} height={WHEEL_H + 8} rx={13} fill="#2a2724" />
      <g
        clipPath={`url(#${id})`}
        style={{ cursor: 'ns-resize' }}
        onPointerDown={(e) => {
          e.stopPropagation();
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, y0: toWorld(e).y, done: 0 };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const steps = Math.trunc((d.y0 - toWorld(e).y) / 52);
          if (steps !== d.done) {
            onStep(steps - d.done);
            d.done = steps;
          }
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <rect x={x} y={y} width={WHEEL_W} height={WHEEL_H} fill="#fbfaf7" />
        <g style={{ transform: `translateY(${-st.pos * WHEEL_H}px)`, transition: st.anim ? 'transform 540ms cubic-bezier(.3,1.3,.5,1)' : 'none' }}>
          {faces.map((k, i) => (
            <text key={i} x={x + WHEEL_W / 2} y={y + WHEEL_H / 2 + i * WHEEL_H + 4} textAnchor="middle" dominantBaseline="central" fontSize={96} fontWeight={800} fill={color(place)} opacity={dim ? 0.3 : 1} style={{ fontVariantNumeric: 'tabular-nums', transition: 'opacity 300ms' }}>
              {k}
            </text>
          ))}
        </g>
        <rect x={x} y={y} width={WHEEL_W} height={28} fill="url(#baca-drum-top)" pointerEvents="none" />
        <rect x={x} y={y + WHEEL_H - 28} width={WHEEL_W} height={28} fill="url(#baca-drum-bot)" pointerEvents="none" />
      </g>
      <rect x={x} y={y + WHEEL_H - 7} width={WHEEL_W} height={7} fill={P.color} opacity={0.85} pointerEvents="none" />
    </g>
  );
};

export const ODO_W = 3 * WHEEL_W + 2 * 24 + 66;
export const ODO_H = 346;

/**
 * Roda angka 0–100: ratusan (0–1, only ever 100), puluhan and satuan drums.
 * Leading zeros are drawn faint; 99 ▲ rolls every drum on to 100.
 */
export const Odometer: React.FC<{ x: number; y: number; n: number; glow?: boolean }> = ({ x, y, n, glow }) => {
  const d = decompose(n);
  const gap = 24;
  const wx = (i: number) => x + 33 + i * (WHEEL_W + gap);
  const drumY = y + 140;
  const step = (place: PlaceId) => (dir: number) => {
    if (place === 'ratusan') return setValue(dir > 0 ? 100 : n >= 100 ? 0 : n);
    setValue(n + dir * PLACE[place].value);
  };
  return (
    <g>
      <defs>
        <linearGradient id="baca-drum-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity={0.35} />
          <stop offset="1" stopColor="#000" stopOpacity={0} />
        </linearGradient>
        <linearGradient id="baca-drum-bot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity={0} />
          <stop offset="1" stopColor="#000" stopOpacity={0.35} />
        </linearGradient>
      </defs>
      <PaperSlip x={x} y={y} w={ODO_W} h={ODO_H} tape={TAPES.ungu} seed={11} tilt={0.6} />
      <HandTitle x={x + 32} y={y + 42} text="Roda Angka" size={34} color="#c4b5fd" />
      <Pencil x={x + ODO_W - 26} y={y + 44} size={23} anchor="end" color="#78756f">
        ketuk ▲▼ atau geser
      </Pencil>
      {PLACES.map((p, i) => (
        <Wheel
          key={p.id}
          x={wx(i)}
          y={drumY}
          digit={d[p.id]}
          place={p.id}
          maxDigit={p.id === 'ratusan' ? 1 : 9}
          dim={(p.id === 'ratusan' && n < 100) || (p.id === 'puluhan' && n < 10)}
          glow={p.id === 'ratusan' && glow}
          onStep={step(p.id)}
        />
      ))}
    </g>
  );
};

/* ---------------------------------------------------- card mat & rack ---- */

/* d ≈ 0.38 h: the one-cell satuan card then covers exactly the 0 of the puluhan card (and not the tens digit). */
export const CARD_G: CardGeom = { d: 58, h: 152 };
export const RACK_G: CardGeom = { d: 26, h: 66 };

const cellsOfPlace = (place: PlaceId) => (place === 'ratusan' ? 3 : place === 'puluhan' ? 2 : 1);

export interface MatItem {
  place: PickPlace;
  v: number;
  right: number;
  y: number;
  ghost: boolean;
}

/** Positions of the picked cards on the mat: stacked (one right edge) or spread (with "+"). */
export function matLayout(picked: Picked, stacked: boolean, cx: number, y: number): { items: MatItem[]; plus: number[] } {
  const places: PickPlace[] = picked.ratusan ? ['ratusan'] : ['puluhan', 'satuan'];
  const first = places.findIndex((p) => picked[p] > 0);
  const list = first < 0 ? [] : places.slice(first).map((p) => ({ place: p, v: picked[p] }));
  const widthOf = (place: PlaceId) => cellsOfPlace(place) * CARD_G.d + CARD_G.d * 0.28;
  if (stacked) {
    const w = list.length ? widthOf(list[0].place) : 0;
    const right = cx + w / 2;
    return { items: list.map((it, i) => ({ ...it, right, y: y + i * 5, ghost: it.v === 0 })), plus: [] };
  }
  const gap = 84;
  const tab = CARD_G.d * 0.32;
  const ws = list.map((it) => widthOf(it.place) + tab);
  const total = ws.reduce((s, w) => s + w, 0) + gap * Math.max(0, list.length - 1);
  let x = cx - total / 2;
  const items = list.map((it, i) => {
    const right = x + ws[i] - tab;
    x += ws[i] + gap;
    return { ...it, right, y, ghost: it.v === 0 };
  });
  const plus = items.slice(0, -1).map((o) => o.right + tab + gap / 2);
  return { items, plus };
}

/** A ghost card for an empty place: dashed outline with a 0 (shows "40 + 0"). */
export const GhostCard: React.FC<{ place: PlaceId; right: number; y: number; g: CardGeom }> = ({ place, right, y, g }) => {
  const color = usePlaceColor();
  const w = cellsOfPlace(place) * g.d + g.d * 0.28;
  return (
    <g opacity={0.85}>
      <rect x={right - w} y={y} width={w} height={g.h} rx={4} fill="#ffffff" fillOpacity={0.55} stroke={color(place)} strokeWidth={2.5} strokeDasharray="8 6" />
      <text x={right - g.d * 0.12} y={y + g.h * 0.6} textAnchor="end" dominantBaseline="middle" fontSize={g.h * 0.56} fontWeight={800} fill={color(place)} opacity={0.6}>
        0
      </text>
    </g>
  );
};

/**
 * The cards on the mat. Tap a card: stack / spread. Drag the satuan card onto
 * the puluhan card to stack it (and away to spread); drag a card down to the
 * rack to put it back.
 */
export const MatCards: React.FC<{ picked: Picked; stacked: boolean; cx: number; y: number; interactive?: boolean; onToggle?: () => void }> = ({ picked, stacked, cx, y, interactive = true, onToggle }) => {
  const { items, plus } = matLayout(picked, stacked, cx, y);
  const toggle = onToggle ?? (() => bacaStore.set({ stacked: !stacked }));
  const { drag, bind } = useTapDrag<PickPlace>((d) => {
    const dx = d.x - d.sx;
    const dy = d.y - d.sy;
    if (!d.moved) return toggle();
    if (!interactive) return;
    if (dy > 110) return returnCard(d.k);
    const toward = (d.k === 'satuan' && dx < -30) || (d.k === 'puluhan' && dx > 30);
    const away = (d.k === 'satuan' && dx > 30) || (d.k === 'puluhan' && dx < -30);
    if (!stacked && toward) bacaStore.set({ stacked: true });
    else if (stacked && away) bacaStore.set({ stacked: false });
  });
  const real = items.filter((it) => !it.ghost);
  return (
    <g>
      {!stacked &&
        plus.map((px, i) => (
          <text key={`p${i}`} x={px} y={y + CARD_G.h / 2 + 4} textAnchor="middle" dominantBaseline="middle" fontSize={64} fontWeight={800} fill="#45433f" className="pop-in">
            +
          </text>
        ))}
      {items.map((it) => {
        const dragging = drag?.k === it.place && !it.ghost;
        const ox = dragging ? drag.x - drag.sx : 0;
        const oy = dragging ? drag.y - drag.sy : 0;
        return (
          <g
            key={it.place}
            {...(it.ghost ? {} : bind(it.place))}
            style={{
              transform: `translate(${it.right + ox}px, ${it.y + oy}px)`,
              transition: dragging ? 'none' : 'transform 620ms cubic-bezier(.2,.9,.25,1.05)',
              cursor: it.ghost ? undefined : dragging ? 'grabbing' : 'grab',
            }}
          >
            {it.ghost ? stacked ? null : <GhostCard place={it.place} right={0} y={0} g={CARD_G} /> : <ArrowCard value={it.v} right={0} y={0} g={CARD_G} lifted />}
          </g>
        );
      })}
      {real.length === 0 && null}
    </g>
  );
};

const RACK_ROWS: Array<{ place: PickPlace; values: number[] }> = [
  { place: 'ratusan', values: [100] },
  { place: 'puluhan', values: [10, 20, 30, 40, 50, 60, 70, 80, 90] },
  { place: 'satuan', values: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
];

export const RACK_ROW_H = 76;

/** The rack: one row per place. Tap a card to take / put it back, or drag it up onto the mat. */
export const CardRack: React.FC<{ x: number; y: number; w: number; picked: Picked }> = ({ x, y, w, picked }) => {
  const labelW = 160;
  const cellW = (w - labelW - 50) / 9;
  const top = y + 66;
  const { drag, bind } = useTapDrag<{ place: PickPlace; v: number }>((d) => {
    if (!d.moved) return toggleCard(d.k.place, d.k.v);
    if (d.y < y - 6) toggleCard(d.k.place, d.k.v, true);
  });
  const rightOf = (i: number, v: number) => x + labelW + 40 + i * cellW + cellW * 0.5 + (String(v).length * RACK_G.d) / 2;
  return (
    <g>
      <PaperSlip x={x} y={y} w={w} h={RACK_ROW_H * 3 + 82} kind="lined" tape={TAPES.oranye} tapeAt="corners" seed={5} />
      <HandTitle x={x + 64} y={y + 36} text="Rak Kartu" size={32} color="#fdba74" />
      <Pencil x={x + w - 36} y={y + 38} size={24} anchor="end" color="#78756f">
        ketuk kartu, atau seret ke meja di atas
      </Pencil>
      {RACK_ROWS.map((r, ri) => {
        const ry = top + ri * RACK_ROW_H;
        const P = PLACE[r.place];
        return (
          <g key={r.place}>
            <rect x={x + 58} y={ry + 6} width={labelW - 24} height={RACK_G.h} rx={10} fill={P.tint} />
            <text x={x + 58 + (labelW - 24) / 2} y={ry + 6 + RACK_G.h / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={24} fontWeight={800} fill={P.color}>
              {P.label}
            </text>
            {r.values.map((v, i) => {
              const taken = picked[r.place] === v;
              const right = rightOf(i, v);
              const cells = String(v).length;
              const lifted = drag?.k.v === v && drag.moved;
              return (
                <g key={v} {...bind({ place: r.place, v })} style={{ cursor: 'pointer' }}>
                  <rect x={x + labelW + 40 + i * cellW} y={ry} width={cellW} height={RACK_ROW_H - 4} fill="transparent" />
                  {taken || lifted ? (
                    <rect x={right - cells * RACK_G.d - 6} y={ry + 6} width={cells * RACK_G.d + 18} height={RACK_G.h} rx={5} fill="none" stroke={P.color} strokeWidth={2.2} strokeDasharray="6 6" opacity={0.7} />
                  ) : (
                    <ArrowCard value={v} right={right} y={ry + 6} g={RACK_G} />
                  )}
                </g>
              );
            })}
            {r.place === 'ratusan' && (
              <Pencil x={x + labelW + 40 + cellW * 1.15} y={ry + 6 + RACK_G.h / 2} size={25} color="#78756f">
                kartu 100 dipakai sendiri: seratus
              </Pencil>
            )}
          </g>
        );
      })}
      {/* the card being dragged follows the finger, at the mat's size */}
      {drag?.moved && (
        <g pointerEvents="none" style={{ transform: `translate(${drag.x + (String(drag.k.v).length * CARD_G.d) / 2}px, ${drag.y - CARD_G.h / 2}px)` }}>
          <ArrowCard value={drag.k.v} right={0} y={0} g={CARD_G} lifted />
        </g>
      )}
    </g>
  );
};
