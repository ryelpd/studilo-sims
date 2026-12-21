import React from 'react';
import { PLACE, PLACES, decompose, formatNumber, wordParts, type PlaceId } from '../../../math/bilangan';
import { sayNumber } from '../../../math/speech';
import { ArrowCard, usePlaceColor, type CardGeom } from '../../kit/cards';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { setValue, toggleCard, type Picked } from '../../../store/bacaStore';

/* ============================================================================
 * Modul 1 pieces on the table: the number board (big place-coloured numeral +
 * its name), the odometer (roda angka), the card-stacking mat and the rack of
 * arrow cards.
 * ========================================================================== */

/** Big numeral with place labels above every digit; returns the centre x of each digit. */
export const BigNumber: React.FC<{ n: number; cx: number; y: number; size: number; glowDot?: boolean }> = ({ n, cx, y, size, glowDot }) => {
  const color = usePlaceColor();
  const places = n >= 1000 ? PLACES : PLACES.slice(1);
  const d = decompose(n);
  // show the digits the number really has (no leading zeros), at least one
  const digits = n >= 1000 ? [1, 0, 0, 0] : String(n).split('').map(Number);
  const shown = places.slice(places.length - digits.length);
  const cw = size * 0.6;
  const dotW = n >= 1000 ? size * 0.28 : 0;
  const total = digits.length * cw + dotW;
  const x0 = cx - total / 2;
  void d;
  return (
    <g>
      {digits.map((dg, i) => {
        const p = shown[i];
        const x = x0 + i * cw + (n >= 1000 && i > 0 ? dotW : 0) + cw / 2;
        return (
          <g key={`${digits.length}-${i}`}>
            <rect x={x - cw / 2 + 2} y={y - size * 0.98} width={cw - 4} height={34} rx={17} fill={PLACE[p.id].tint} />
            <text x={x} y={y - size * 0.98 + 18} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(21, cw * 0.24)} fontWeight={800} fill={PLACE[p.id].color}>
              {p.label}
            </text>
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={800} fill={color(p.id)} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {dg}
            </text>
          </g>
        );
      })}
      {n >= 1000 && (
        <g>
          {glowDot && <circle cx={x0 + cw + dotW / 2} cy={y + size * 0.3} r={size * 0.16} fill="#7C3AED" opacity={0.25} className="pop-in" />}
          <circle cx={x0 + cw + dotW / 2} cy={y + size * 0.3} r={size * 0.065} fill={color('ribuan')} />
        </g>
      )}
    </g>
  );
};

/** The number's name, each part in its place colour, centred. */
export const NameLine: React.FC<{ n: number; cx: number; y: number; size?: number; maxW?: number }> = ({ n, cx, y, size = 40, maxW = 860 }) => {
  const color = usePlaceColor();
  const parts = wordParts(n);
  const len = parts.reduce((s, p) => s + p.text.length + 1, 0);
  const fs = Math.min(size, maxW / (len * 0.5));
  return (
    <text x={cx} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={fs} fontWeight={700} style={{ fontFamily: 'var(--font-hand)' }}>
      {parts.map((p, i) => (
        <tspan key={i} fill={color(p.place)}>
          {i > 0 ? ' ' : ''}
          {p.text}
        </tspan>
      ))}
    </text>
  );
};

/** Round speaker button drawn on the table. */
export const TableSpeaker: React.FC<{ cx: number; cy: number; n: number; r?: number }> = ({ cx, cy, n, r = 30 }) => (
  <g onClick={() => sayNumber(n)} style={{ cursor: 'pointer' }}>
    <title>Dengarkan cara membacanya</title>
    <circle cx={cx} cy={cy} r={r} fill="#ffffff" stroke="var(--mod)" strokeWidth={3} filter="url(#soft-shadow)" />
    <g transform={`translate(${cx - 13} ${cy - 12}) scale(1.05)`} fill="none" stroke="var(--mod)" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9v6h4l5 4V5L7 9H3z" fill="var(--mod)" />
      <path d="M16 8.5a5 5 0 0 1 0 7" />
      <path d="M19 5.5a9 9 0 0 1 0 13" />
    </g>
  </g>
);

/* --------------------------------------------------------------- odometer */

const WHEEL_W = 84;
const WHEEL_H = 112;

/** One digit wheel: digits 0–9 on a drum that rolls to the current digit. */
const Wheel: React.FC<{ x: number; y: number; digit: number; place: PlaceId; disabled?: boolean; onStep: (d: number) => void; maxDigit?: number }> = ({ x, y, digit, place, disabled, onStep, maxDigit = 9 }) => {
  const color = usePlaceColor();
  const id = `wheel-${place}`;
  const P = PLACE[place];
  return (
    <g opacity={disabled ? 0.55 : 1}>
      {/* up / down tap targets (56 px tall on screen at typical scale) */}
      <g onClick={() => onStep(+1)} style={{ cursor: 'pointer' }}>
        <rect x={x} y={y - 64} width={WHEEL_W} height={56} rx={12} fill={P.tint} stroke={P.color} strokeOpacity={0.5} strokeWidth={2} />
        <path d={`M ${x + WHEEL_W / 2} ${y - 50} l 16 20 h -32 Z`} fill={P.color} />
      </g>
      <g onClick={() => onStep(-1)} style={{ cursor: 'pointer' }}>
        <rect x={x} y={y + WHEEL_H + 8} width={WHEEL_W} height={56} rx={12} fill={P.tint} stroke={P.color} strokeOpacity={0.5} strokeWidth={2} />
        <path d={`M ${x + WHEEL_W / 2} ${y + WHEEL_H + 50} l 16 -20 h -32 Z`} fill={P.color} />
      </g>
      <clipPath id={id}>
        <rect x={x} y={y} width={WHEEL_W} height={WHEEL_H} rx={10} />
      </clipPath>
      <rect x={x - 3} y={y - 3} width={WHEEL_W + 6} height={WHEEL_H + 6} rx={12} fill="#2a2724" />
      <g clipPath={`url(#${id})`}>
        <rect x={x} y={y} width={WHEEL_W} height={WHEEL_H} fill="#fbfaf7" />
        <g style={{ transform: `translateY(${-digit * WHEEL_H}px)`, transition: 'transform 520ms cubic-bezier(.3,1.35,.5,1)' }}>
          {Array.from({ length: maxDigit + 1 }, (_, k) => (
            <text key={k} x={x + WHEEL_W / 2} y={y + WHEEL_H / 2 + k * WHEEL_H} textAnchor="middle" dominantBaseline="central" fontSize={78} fontWeight={800} fill={color(place)} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {k}
            </text>
          ))}
        </g>
        {/* drum shading */}
        <rect x={x} y={y} width={WHEEL_W} height={26} fill="url(#drum-top)" />
        <rect x={x} y={y + WHEEL_H - 26} width={WHEEL_W} height={26} fill="url(#drum-bot)" />
      </g>
      <rect x={x} y={y + WHEEL_H - 6} width={WHEEL_W} height={6} fill={P.color} opacity={0.8} />
    </g>
  );
};

/** Roda angka (odometer) with four wheels; the ribuan wheel only shows 0 or 1. */
export const Odometer: React.FC<{ x: number; y: number; n: number; glowDot?: boolean; onSet?: (n: number) => void; title?: string }> = ({ x, y, n, glowDot, onSet = setValue, title = 'Roda Angka' }) => {
  const d = decompose(n);
  const gap = 18;
  const wx = (i: number) => x + 36 + i * (WHEEL_W + gap) + (i > 0 ? 22 : 0);
  const step = (place: PlaceId) => (dir: number) => onSet(n + dir * PLACE[place].value);
  return (
    <g>
      <defs>
        <linearGradient id="drum-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity={0.35} />
          <stop offset="1" stopColor="#000" stopOpacity={0} />
        </linearGradient>
        <linearGradient id="drum-bot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity={0} />
          <stop offset="1" stopColor="#000" stopOpacity={0.35} />
        </linearGradient>
      </defs>
      <PaperSlip x={x} y={y} w={4 * WHEEL_W + 3 * gap + 22 + 72} h={330} tape={TAPES.ungu} seed={11} tilt={0.6} />
      <HandTitle x={x + 32} y={y + 42} text={title} size={32} color="#c4b5fd" />
      <Pencil x={x + 32} y={y + 78} size={22} color="#78756f">
        ketuk ▲ / ▼ untuk memutar
      </Pencil>
      {PLACES.map((p, i) => (
        <Wheel key={p.id} x={wx(i)} y={y + 150} digit={d[p.id]} place={p.id} maxDigit={p.id === 'ribuan' ? 1 : 9} disabled={p.id === 'ribuan' && n < 1000} onStep={step(p.id)} />
      ))}
      {/* thousands dot between the ribuan and ratusan wheels */}
      <circle cx={wx(1) - gap / 2 - 11} cy={y + 150 + WHEEL_H - 16} r={glowDot ? 13 : 7} fill={n >= 1000 ? '#7C3AED' : '#cbc8c3'} style={{ transition: 'r 400ms' }} />
    </g>
  );
};

/* ---------------------------------------------------- card mat & rack ---- */

export const CARD_G: CardGeom = { d: 46, h: 92 };
export const RACK_G: CardGeom = { d: 21, h: 46 };

/** Positions of the picked cards on the mat: stacked (one right edge) or spread (with "+"). */
export function matLayout(picked: Picked, stacked: boolean, cx: number, y: number) {
  const places: PlaceId[] = picked.ribuan ? ['ribuan'] : ['ratusan', 'puluhan', 'satuan'];
  // the leading place: the biggest one with a card
  const first = places.findIndex((p) => picked[p] > 0);
  const items = first < 0 ? [] : places.slice(first).map((p) => ({ place: p, v: picked[p] }));
  const widthOf = (v: number, place: PlaceId) => (v > 0 ? String(v).length : place === 'ratusan' ? 3 : place === 'puluhan' ? 2 : 1) * CARD_G.d + CARD_G.d * 0.28;
  if (stacked) {
    const w = items.length ? widthOf(items[0].v, items[0].place) : 0;
    const right = cx + w / 2;
    return { items: items.map((it, i) => ({ ...it, right, y: y + i * 4, ghost: it.v === 0 })), plus: [] as number[] };
  }
  const gap = 58;
  const ws = items.map((it) => widthOf(it.v, it.place) + CARD_G.d * 0.32);
  const total = ws.reduce((s, w) => s + w, 0) + gap * Math.max(0, items.length - 1);
  let x = cx - total / 2;
  const out = items.map((it, i) => {
    const right = x + ws[i] - CARD_G.d * 0.32;
    x += ws[i] + gap;
    return { ...it, right, y, ghost: it.v === 0 };
  });
  const plus = out.slice(0, -1).map((o, i) => o.right + CARD_G.d * 0.32 + (gap - 0) / 2 + i * 0);
  return { items: out, plus };
}

/** A ghost card for an empty place: dashed outline with a 0 (shows "300 + 0 + 5"). */
export const GhostCard: React.FC<{ place: PlaceId; right: number; y: number; g: CardGeom }> = ({ place, right, y, g }) => {
  const color = usePlaceColor();
  const cells = place === 'puluhan' ? 2 : place === 'ratusan' ? 3 : 1;
  const w = cells * g.d + g.d * 0.28;
  return (
    <g opacity={0.85}>
      <rect x={right - w} y={y} width={w} height={g.h} rx={4} fill="#ffffff" fillOpacity={0.55} stroke={color(place)} strokeWidth={2.5} strokeDasharray="8 6" />
      <text x={right - g.d * 0.12} y={y + g.h * 0.6} textAnchor="end" dominantBaseline="middle" fontSize={g.h * 0.56} fontWeight={800} fill={color(place)} opacity={0.6}>
        0
      </text>
    </g>
  );
};

/** The rack: one row of cards per place. Taking a card moves it to the mat. */
export const CardRack: React.FC<{ x: number; y: number; w: number; picked: Picked }> = ({ x, y, w, picked }) => {
  const rowH = 66;
  const rows: Array<{ place: PlaceId; values: number[] }> = [
    { place: 'ribuan', values: [1000] },
    { place: 'ratusan', values: [100, 200, 300, 400, 500, 600, 700, 800, 900] },
    { place: 'puluhan', values: [10, 20, 30, 40, 50, 60, 70, 80, 90] },
    { place: 'satuan', values: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
  ];
  const labelW = 150;
  const cellW = (w - labelW - 40) / 9;
  return (
    <g>
      <PaperSlip x={x} y={y} w={w} h={rowH * 4 + 78} kind="lined" tape={TAPES.oranye} tapeAt="corners" seed={5} />
      <HandTitle x={x + 60} y={y + 36} text="Rak Kartu Nilai Tempat" size={31} color="#fdba74" />
      <Pencil x={x + w - 30} y={y + 36} size={22} anchor="end" color="#78756f">
        ketuk kartu untuk mengambil / mengembalikan
      </Pencil>
      {rows.map((r, ri) => {
        const ry = y + 66 + ri * rowH;
        const P = PLACE[r.place];
        return (
          <g key={r.place}>
            <rect x={x + 54} y={ry + 8} width={labelW - 26} height={RACK_G.h - 4} rx={8} fill={P.tint} />
            <text x={x + 54 + (labelW - 26) / 2} y={ry + 8 + (RACK_G.h - 4) / 2} textAnchor="middle" dominantBaseline="middle" fontSize={20} fontWeight={800} fill={P.color}>
              {P.label}
            </text>
            {r.values.map((v, i) => {
              const taken = picked[r.place] === v;
              const right = x + labelW + 40 + i * cellW + cellW * 0.5 + (String(v).length * RACK_G.d) / 2;
              return (
                <g key={v} onClick={() => toggleCard(r.place, v)} style={{ cursor: 'pointer' }}>
                  <rect x={x + labelW + 30 + i * cellW} y={ry} width={cellW} height={rowH - 6} fill="transparent" />
                  {taken ? (
                    <rect x={right - String(v).length * RACK_G.d - 6} y={ry + 6} width={String(v).length * RACK_G.d + 12} height={RACK_G.h} rx={4} fill="none" stroke={P.color} strokeWidth={2} strokeDasharray="5 5" opacity={0.7} />
                  ) : (
                    <ArrowCard value={v} right={right} y={ry + 6} g={RACK_G} />
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
};

export { formatNumber };
