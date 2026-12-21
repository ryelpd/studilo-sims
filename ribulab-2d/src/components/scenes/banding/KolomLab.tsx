import React, { useMemo } from 'react';
import { PLACE, PLACES, compareStepwise, comparisonSentence, decompose, formatNumber, type PlaceId } from '../../../math/bilangan';
import { stepChip } from '../../../math/banding';
import { useBanding } from '../../../store/bandingStore';
import { Block, blockSize } from '../../kit/blocks';
import { INK, PlaceNumeral, usePlaceColor } from '../../kit/cards';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { A_COLOR, B_COLOR, LetterTab, MouthBadge, SpeakDot, WordsLine, usePlaceTint } from './common';

/* ============================================================================
 * Sub-Lab 3A — Komparator Kolom-demi-Kolom. Two slips (A, B) with the place-
 * coloured numerals and a crocodile-mouth badge between them; underneath, a
 * place-value mat where A's and B's Dienes blocks lie in the same columns, so
 * "Bandingkan Bertahap" can walk from the biggest place down, column by column.
 * ========================================================================== */

const U = 13;
const MAT = { x: 28, y: 330, w: 1224, h: 664 };
const COL_X0 = 168;
const HEAD_Y = 344;
const ROW_A = 398;
const ROW_B = 700;
const ROW_H = 274;
const DIV_Y = 686;
/** blocks area inside a row: A keeps its label on top, B at the bottom (both face the divider) */
const AREA = { a: { dy: 34, label: 16 }, b: { dy: 4, label: 262 } };
const AREA_H = 238;

type Status = 'idle' | 'done' | 'active' | 'skip';

/** Blocks of one place inside a cell (exact counts). */
const CellBlocks: React.FC<{ place: PlaceId; digit: number; x: number; y: number; w: number; dim: boolean; glow: string | null }> = ({ place, digit, x, y, w, dim, glow }) => {
  const areaY = y;
  const areaH = AREA_H;
  const { w: bw, h: bh } = blockSize(place, U);
  const pos: Array<[number, number]> = [];
  if (place === 'ratusan') {
    const cols = Math.min(3, digit);
    const rows = Math.ceil(digit / 3);
    const gx = 12;
    const step = rows > 1 ? Math.min(bh + 8, (areaH - bh) / (rows - 1)) : 0;
    const tw = cols * bw + (cols - 1) * gx;
    const x0 = x + (w - tw) / 2;
    const y0 = areaY + (areaH - (bh + (rows - 1) * step)) / 2;
    for (let i = 0; i < digit; i++) pos.push([x0 + (i % 3) * (bw + gx), y0 + Math.floor(i / 3) * step]);
  } else if (place === 'puluhan') {
    const gx = 12;
    const tw = digit * bw + (digit - 1) * gx;
    const x0 = x + (w - tw) / 2;
    for (let i = 0; i < digit; i++) pos.push([x0 + i * (bw + gx), areaY + (areaH - bh) / 2]);
  } else if (place === 'satuan') {
    const per = 5;
    const gx = 10;
    const gy = 10;
    const rows = Math.ceil(digit / per);
    const tw = Math.min(per, digit) * bw + (Math.min(per, digit) - 1) * gx;
    const x0 = x + (w - tw) / 2;
    const y0 = areaY + (areaH - (rows * bh + (rows - 1) * gy)) / 2;
    for (let i = 0; i < digit; i++) pos.push([x0 + (i % per) * (bw + gx), y0 + Math.floor(i / per) * (bh + gy)]);
  } else {
    for (let i = 0; i < digit; i++) pos.push([x + (w - bw) / 2, areaY + (areaH - bh) / 2]);
  }
  if (!digit) {
    return (
      <Pencil x={x + w / 2} y={areaY + areaH / 2} anchor="middle" size={24} color="#a8a49d">
        kosong
      </Pencil>
    );
  }
  return (
    <g opacity={dim ? 0.3 : 1} style={{ transition: 'opacity 300ms' }}>
      {pos.map(([px, py], i) => (
        <Block key={i} kind={place} x={px} y={py} u={U} glow={glow} />
      ))}
    </g>
  );
};

/** Tinted box behind one digit of a PlaceNumeral (same geometry as PlaceNumeral). */
function digitBox(n: number, place: PlaceId, right: number, size: number) {
  const digits = n >= 1000 ? 4 : String(n).length;
  const order: PlaceId[] = ['ribuan', 'ratusan', 'puluhan', 'satuan'];
  const i = order.indexOf(place) - (4 - digits);
  if (i < 0) return null;
  const cw = size * 0.62;
  const dot = n >= 1000 ? size * 0.24 : 0;
  const fromRight = digits - 1 - i;
  const cx = right - cw / 2 - fromRight * cw - (n >= 1000 && i === 0 ? dot : 0);
  return { x: cx - cw / 2 - 4, w: cw + 8 };
}

const NumberSlip: React.FC<{ x: number; letter: 'A' | 'B'; n: number; active: PlaceId | null; tape: string; color: string }> = ({ x, letter, n, active, tape, color }) => {
  const tint = usePlaceTint();
  const colorOf = usePlaceColor();
  const y = 76;
  const w = 470;
  const size = 100;
  const digits = n >= 1000 ? 4 : String(n).length;
  const width = digits * size * 0.62 + (n >= 1000 ? size * 0.24 : 0);
  const right = x + w / 2 + width / 2;
  const box = active ? digitBox(n, active, right, size) : null;
  return (
    <PaperSlip x={x} y={y} w={w} h={194} tape={tape} seed={letter === 'A' ? 3 : 9} tilt={letter === 'A' ? -0.6 : 0.6}>
      <LetterTab x={x + 36} y={y + 36} letter={letter} color={color} />
      <Pencil x={x + 68} y={y + 37} size={24} weight={700} color="#45433f">
        Bilangan {letter}
      </Pencil>
      <SpeakDot x={x + w - 36} y={y + 36} n={n} />
      {box && active && <rect x={box.x} y={y + 104 - size * 0.56} width={box.w} height={size * 1.1} rx={12} fill={tint(active)} stroke={colorOf(active)} strokeWidth={3} className="banding-pop" />}
      <PlaceNumeral n={n} right={right} y={y + 106} size={size} />
      <WordsLine n={n} x={x + w / 2} y={y + 168} size={23} />
    </PaperSlip>
  );
};

export const KolomLab: React.FC = () => {
  const a = useBanding((s) => s.a);
  const b = useBanding((s) => s.b);
  const step = useBanding((s) => s.step);
  const colorOf = usePlaceColor();
  const tint = usePlaceTint();
  const cmp = useMemo(() => compareStepwise(a, b), [a, b]);
  const finished = step >= cmp.steps.length;
  const showRibu = a >= 1000 || b >= 1000;
  const places = showRibu ? PLACES : PLACES.slice(1);
  const widths: Record<PlaceId, number> = showRibu ? { ribuan: 150, ratusan: 430, puluhan: 272, satuan: 220 } : { ribuan: 0, ratusan: 452, puluhan: 340, satuan: 280 };
  const cols = places.reduce<Array<{ place: PlaceId; x: number; w: number }>>((acc, p) => {
    const x = acc.length ? acc[acc.length - 1].x + acc[acc.length - 1].w : COL_X0;
    acc.push({ place: p.id, x, w: widths[p.id] });
    return acc;
  }, []);
  const activeStep = step > 0 ? cmp.steps[step - 1] : null;

  const statusOf = (p: PlaceId): Status => {
    if (step === 0) return 'idle';
    const i = cmp.steps.findIndex((s) => s.place === p);
    if (i < 0) return finished ? 'skip' : 'idle';
    if (i === step - 1) return 'active';
    if (i < step - 1) return 'done';
    return 'idle';
  };

  return (
    <g>
      <HandTitle x={46} y={36} text="Komparator Kolom-demi-Kolom" size={34} />
      <Pencil x={1236} y={38} anchor="end" size={24}>
        Cek mulai dari kolom paling kiri: nilai tempat terbesar
      </Pencil>

      <NumberSlip x={40} letter="A" n={a} active={activeStep?.place ?? null} tape={TAPES.kuning} color={A_COLOR} />
      <NumberSlip x={770} letter="B" n={b} active={activeStep?.place ?? null} tape={TAPES.merah} color={B_COLOR} />
      <MouthBadge cx={640} cy={172} op={cmp.op} r={86} pulse={a * 1001 + b} />

      <HandTitle x={640} y={300} text={comparisonSentence(a, b, cmp.op)} size={36} anchor="middle" />

      {/* place-value mat */}
      <PaperSlip x={MAT.x} y={MAT.y} w={MAT.w} h={MAT.h} tape={TAPES.hijau} tapeAt="corners" seed={21}>
        {cols.map(({ place, x, w }) => {
          const st = statusOf(place);
          const s = cmp.steps.find((q) => q.place === place);
          return (
            <g key={place}>
              {(st === 'active' || st === 'done') && (
                <rect x={x + 6} y={HEAD_Y - 6} width={w - 12} height={ROW_B + ROW_H - HEAD_Y + 4} rx={16} fill={tint(place)} opacity={st === 'active' ? 0.8 : 0.42} stroke={st === 'active' ? colorOf(place) : 'none'} strokeWidth={4} style={{ transition: 'opacity 300ms' }} />
              )}
              {/* header */}
              <rect x={x + 10} y={HEAD_Y} width={w - 20} height={46} rx={10} fill={colorOf(place)} opacity={st === 'skip' ? 0.45 : 1} />
              <circle cx={x + 32} cy={HEAD_Y + 23} r={13} fill="#fff" opacity={0.95} />
              <text x={x + 32} y={HEAD_Y + 24} textAnchor="middle" dominantBaseline="central" fontSize={17} fontWeight={800} fill={colorOf(place)}>
                {places.findIndex((p) => p.id === place) + 1}
              </text>
              <text x={w < 200 ? x + 52 : x + w / 2 + 10} y={HEAD_Y + 24} textAnchor={w < 200 ? 'start' : 'middle'} dominantBaseline="central" fontSize={24} fontWeight={800} fill="#fff">
                {PLACE[place].label}
              </text>
              {/* column rule */}
              {x > COL_X0 && <line x1={x} y1={ROW_A} x2={x} y2={ROW_B + ROW_H - 4} stroke="#141413" strokeOpacity={0.1} strokeWidth={2} />}
              {/* cells A and B */}
              {([
                [a, ROW_A, AREA.a],
                [b, ROW_B, AREA.b],
              ] as const).map(([n, y, ar]) => {
                const digit = decompose(n)[place];
                return (
                  <g key={y}>
                    <text x={x + w / 2} y={y + ar.label} textAnchor="middle" dominantBaseline="middle" fontSize={24} fontWeight={700} fill={colorOf(place)} opacity={st === 'skip' ? 0.5 : 1} style={{ fontFamily: 'var(--font-hand)' }}>
                      {digit} {PLACE[place].label.toLowerCase()}
                    </text>
                    <CellBlocks place={place} digit={digit} x={x} y={y + ar.dy} w={w} dim={st === 'skip'} glow={st === 'active' ? colorOf(place) : null} />
                  </g>
                );
              })}
              {/* the verdict of this column, between A and B */}
              {s && (st === 'active' || st === 'done') && <VerdictChip key={`${place}-${step}`} cx={x + w / 2} text={stepChip(s)} sub={s.same ? 'sama' : 'berbeda!'} color={colorOf(place)} strong={!s.same} />}
              {st === 'skip' && (
                <Pencil x={x + w / 2} y={DIV_Y} anchor="middle" size={21} color="#8a867f">
                  tak perlu dicek
                </Pencil>
              )}
            </g>
          );
        })}

        {/* row labels */}
        {([
          ['A', a, ROW_A, A_COLOR],
          ['B', b, ROW_B, B_COLOR],
        ] as const).map(([l, n, y, c]) => (
          <g key={l}>
            <LetterTab x={100} y={y + 104} letter={l} color={c} r={30} />
            <text x={100} y={y + 172} textAnchor="middle" dominantBaseline="middle" fontSize={32} fontWeight={800} fill={INK} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(n)}
            </text>
          </g>
        ))}
        <line x1={44} y1={DIV_Y} x2={MAT.x + MAT.w - 16} y2={DIV_Y} stroke="#141413" strokeOpacity={0.16} strokeWidth={2} strokeDasharray="10 8" />
        <Pencil x={100} y={HEAD_Y + 24} anchor="middle" size={22} weight={700}>
          kolom
        </Pencil>
      </PaperSlip>
    </g>
  );
};

const VerdictChip: React.FC<{ cx: number; text: string; sub: string; color: string; strong: boolean }> = ({ cx, text, sub, color, strong }) => {
  const w = text.length * 16 + sub.length * 11 + 48;
  return (
    <g className="banding-pop" pointerEvents="none">
      <rect x={cx - w / 2} y={DIV_Y - 22} width={w} height={44} rx={22} fill={strong ? color : '#fff'} stroke={color} strokeWidth={3} filter="url(#soft-shadow)" />
      <text x={cx - w / 2 + 22} y={DIV_Y + 1} dominantBaseline="central" fontSize={28} fontWeight={800} fill={strong ? '#fff' : color} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {text}
        <tspan dx={10} fontSize={21} fontWeight={700} style={{ fontFamily: 'var(--font-hand)' }}>
          {sub}
        </tspan>
      </text>
    </g>
  );
};
