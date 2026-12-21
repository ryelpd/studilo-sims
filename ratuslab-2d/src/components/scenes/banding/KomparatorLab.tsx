import React, { useMemo } from 'react';
import { OP_WORD, PLACE, compareStepwise, comparisonSentence, decompose, formatNumber, type PlaceId } from '../../../math/bilangan';
import { spoken, stepChip, stepSentence } from '../../../math/banding';
import { sayNumber } from '../../../math/speech';
import { useBanding } from '../../../store/bandingStore';
import { useUi, type BendaId } from '../../../store/uiStore';
import { BendaItem, bendaFoot } from '../../kit/benda';
import { INK, PlaceNumeral, usePlaceColor } from '../../kit/cards';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { A_COLOR, B_COLOR, LetterTab, MouthBadge, SpeakDot, WordsLine, usePlaceTint } from './common';

/* ============================================================================
 * Sub-Lab 4A — Komparator Puluhan-dulu-baru-Satuan. Two paper panels (A, B)
 * on the table, each with its numeral, its name and the real objects (the
 * global "Ganti Benda": ikat stik, kantong kelereng, kartu kancing or Dienes
 * batang + loose ones). The rows line up across both panels, so "Bandingkan
 * Bertahap" can light up the puluhan row first and, only if they are the
 * same, slide down to the satuan row. The crocodile badge and the sentence
 * appear once the stepper has decided.
 * ========================================================================== */

const PW = 560;
const PY = 84;
const PH = 784;
const PX = { A: 40, B: 800 } as const;
const GAP_X = 700;
const NUM_Y = PY + 148;
const NUM_SIZE = 112;
const ROWS_TOP = PY + 274;
const ROWS_BOTTOM = PY + PH - 14;
const INNER = PW - 48;
const LABEL_H = 54;
const ROW_PAD = 16;

/** Grid of one place for a benda at unit size u (shared by A and B so sizes match). */
const GRID: Record<BendaId, { u: number; cols: Record<PlaceId, number>; gx: number; gy: number }> = {
  stik: { u: 28, cols: { ratusan: 1, puluhan: 4, satuan: 9 }, gx: 12, gy: 12 },
  kelereng: { u: 40, cols: { ratusan: 1, puluhan: 4, satuan: 5 }, gx: 14, gy: 12 },
  kancing: { u: 29, cols: { ratusan: 1, puluhan: 3, satuan: 5 }, gx: 6, gy: 10 },
  blok: { u: 30, cols: { ratusan: 1, puluhan: 9, satuan: 9 }, gx: 16, gy: 12 },
};

function gridSize(benda: BendaId, place: PlaceId, k: number, count: number) {
  const g = GRID[benda];
  const f = bendaFoot(benda, place, g.u * k);
  const cols = Math.min(g.cols[place], Math.max(1, count));
  const rows = Math.max(1, Math.ceil(count / g.cols[place]));
  return { f, cols, rows, gx: g.gx * k, gy: g.gy * k, w: cols * f.w + (cols - 1) * g.gx * k, h: rows * f.h + (rows - 1) * g.gy * k };
}

/**
 * Row heights and the item scale for the shown places: fits the panel for the
 * larger of the two counts in every row, the same for A and B so sizes match.
 */
function useRows(benda: BendaId, places: PlaceId[], counts: Record<PlaceId, number>) {
  const key = places.map((p) => counts[p]).join();
  return useMemo(() => {
    const avail = ROWS_BOTTOM - ROWS_TOP;
    const content = places.reduce((s, p) => s + gridSize(benda, p, 1, counts[p]).h, 0);
    const fixed = places.length * (LABEL_H + ROW_PAD);
    const kH = (avail - fixed - places.length * 10) / content;
    const kW = Math.min(...places.map((p) => INNER / gridSize(benda, p, 1, GRID[benda].cols[p]).w));
    const k = Math.min(1.25, kH, kW);
    const used = fixed + places.reduce((s, p) => s + gridSize(benda, p, k, counts[p]).h, 0);
    const extra = (avail - used) / places.length;
    let y = ROWS_TOP;
    return {
      k,
      rows: places.map((p) => {
        const h = LABEL_H + gridSize(benda, p, k, counts[p]).h + ROW_PAD + extra;
        const r = { place: p, y, h };
        y += h;
        return r;
      }),
    };
  }, [benda, places.join(), key]);
}

type Status = 'idle' | 'done' | 'active' | 'skip';

const RowItems: React.FC<{ benda: BendaId; place: PlaceId; count: number; k: number; x: number; y: number; seed: number }> = ({ benda, place, count, k, x, y, seed }) => {
  if (!count) {
    return (
      <Pencil x={x + 6} y={y + 26} size={26} color="#a8a49d">
        kosong (0)
      </Pencil>
    );
  }
  const g = gridSize(benda, place, k, count);
  const cols = GRID[benda].cols[place];
  return (
    <g>
      {Array.from({ length: count }, (_, i) => (
        <BendaItem key={i} benda={benda} kind={place} x={x + (i % cols) * (g.f.w + g.gx)} y={y + Math.floor(i / cols) * (g.f.h + g.gy)} u={GRID[benda].u * k} seed={seed + i * 3} />
      ))}
    </g>
  );
};

const NumberPanel: React.FC<{ letter: 'A' | 'B'; n: number; active: PlaceId | null; statusOf: (p: PlaceId) => Status; rows: Array<{ place: PlaceId; y: number; h: number }>; k: number }> = ({ letter, n, active, statusOf, rows, k }) => {
  const benda = useUi((s) => s.benda);
  const colorOf = usePlaceColor();
  const tint = usePlaceTint();
  const x = PX[letter];
  const color = letter === 'A' ? A_COLOR : B_COLOR;
  const digits = String(n).length;
  const cw = NUM_SIZE * 0.62;
  const right = x + PW / 2 + (digits * cw) / 2;
  const d = decompose(n);
  const placeIdx: Record<PlaceId, number> = { satuan: 0, puluhan: 1, ratusan: 2 };
  const box = active && placeIdx[active] < digits ? { x: right - cw * (placeIdx[active] + 1) - 5, w: cw + 10 } : null;
  return (
    <PaperSlip x={x} y={PY} w={PW} h={PH} tape={letter === 'A' ? TAPES.kuning : TAPES.merah} tapeAt="top" seed={letter === 'A' ? 3 : 9} tilt={letter === 'A' ? -0.4 : 0.4}>
      <LetterTab x={x + 44} y={PY + 44} letter={letter} color={color} />
      <Pencil x={x + 80} y={PY + 45} size={27} weight={700} color="#45433f">
        Bilangan {letter}
      </Pencil>
      <SpeakDot x={x + PW - 44} y={PY + 44} n={n} />
      {/* the numeral (tap to hear it) */}
      <g style={{ cursor: 'pointer' }} onClick={() => sayNumber(n)}>
        <rect x={x + 120} y={NUM_Y - 64} width={PW - 240} height={128} fill="transparent" />
        {box && active && <rect key={`${active}-${n}`} x={box.x} y={NUM_Y - NUM_SIZE * 0.56} width={box.w} height={NUM_SIZE * 1.1} rx={14} fill={tint(active)} stroke={colorOf(active)} strokeWidth={3.5} className="banding-pop" />}
        <PlaceNumeral n={n} right={right} y={NUM_Y + 4} size={NUM_SIZE} />
      </g>
      <WordsLine n={n} x={x + PW / 2} y={PY + 228} size={28} />
      <line x1={x + 28} y1={PY + 258} x2={x + PW - 28} y2={PY + 258} stroke="#141413" strokeOpacity={0.12} strokeWidth={2} strokeDasharray="8 8" />

      {rows.map(({ place, y, h }) => {
        const st = statusOf(place);
        const digit = d[place];
        const c = colorOf(place);
        return (
          <g key={place} opacity={st === 'skip' ? 0.38 : 1} style={{ transition: 'opacity 300ms' }}>
            {(st === 'active' || st === 'done') && (
              <rect x={x + 12} y={y - 6} width={PW - 24} height={h - 4} rx={16} fill={tint(place)} opacity={st === 'active' ? 0.85 : 0.45} stroke={st === 'active' ? c : 'none'} strokeWidth={4} />
            )}
            <rect x={x + 24} y={y + 6} width={136} height={38} rx={10} fill={c} />
            <text x={x + 92} y={y + 26} textAnchor="middle" dominantBaseline="central" fontSize={22} fontWeight={800} fill="#fff">
              {PLACE[place].label}
            </text>
            <text x={x + 176} y={y + 26} dominantBaseline="middle" fontSize={28} fontWeight={700} fill={c} style={{ fontFamily: 'var(--font-hand)' }}>
              {`${digit} ${PLACE[place].label.toLowerCase()} = ${digit * PLACE[place].value}`}
            </text>
            <RowItems benda={benda} place={place} count={digit} k={k} x={x + 26} y={y + LABEL_H} seed={letter === 'A' ? 1 : 40} />
          </g>
        );
      })}
    </PaperSlip>
  );
};

export const KomparatorLab: React.FC = () => {
  const a = useBanding((s) => s.a);
  const b = useBanding((s) => s.b);
  const step = useBanding((s) => s.step);
  const benda = useUi((s) => s.benda);
  const colorOf = usePlaceColor();
  const cmp = useMemo(() => compareStepwise(a, b), [a, b]);
  const finished = step >= cmp.steps.length;
  const showRatus = a >= 100 || b >= 100;
  const places: PlaceId[] = showRatus ? ['ratusan', 'puluhan', 'satuan'] : ['puluhan', 'satuan'];
  const da = decompose(a);
  const db = decompose(b);
  const counts = { ratusan: 1, puluhan: Math.max(1, da.puluhan, db.puluhan), satuan: Math.max(1, da.satuan, db.satuan) };
  const { rows, k } = useRows(benda, places, counts);
  const activeStep = step > 0 ? cmp.steps[step - 1] : null;

  const statusOf = (p: PlaceId): Status => {
    if (step === 0) return 'idle';
    const i = cmp.steps.findIndex((s) => s.place === p);
    if (i < 0) return finished ? 'skip' : 'idle';
    if (i === step - 1) return 'active';
    if (i < step - 1) return 'done';
    return 'idle';
  };

  const sentence = comparisonSentence(a, b, cmp.op);

  return (
    <g>
      <HandTitle x={46} y={40} text="Komparator: Puluhan dulu, baru Satuan" size={34} />
      <Pencil x={1354} y={42} anchor="end" size={25}>
        Mulut buaya terbuka ke bilangan yang lebih besar
      </Pencil>

      <NumberPanel letter="A" n={a} active={activeStep?.place ?? null} statusOf={statusOf} rows={rows} k={k} />
      <NumberPanel letter="B" n={b} active={activeStep?.place ?? null} statusOf={statusOf} rows={rows} k={k} />

      <MouthBadge cx={GAP_X} cy={NUM_Y} op={finished && step > 0 ? cmp.op : null} r={84} pulse={a * 1001 + b} />
      {!(finished && step > 0) && (
        <Pencil x={GAP_X} y={NUM_Y + 112} anchor="middle" size={24} color="#5b5854">
          {step === 0 ? 'siapa lebih besar?' : 'lanjut…'}
        </Pencil>
      )}

      {/* the verdict of every checked row, in the gap between A and B */}
      {rows.map(({ place, y, h }) => {
        const st = statusOf(place);
        const s = cmp.steps.find((q) => q.place === place);
        const cy = y + h / 2 - 4;
        const i = cmp.steps.findIndex((q) => q.place === place);
        if (s && (st === 'active' || st === 'done')) return <VerdictChip key={`${place}-${step}-${a}-${b}`} cx={GAP_X} cy={cy} no={i + 1} text={stepChip(s)} sub={s.same ? 'sama' : 'berbeda!'} color={colorOf(place)} strong={!s.same} />;
        if (st === 'skip')
          return (
            <g key={place}>
              <Pencil x={GAP_X} y={cy - 15} anchor="middle" size={24} color="#78756f">
                tidak perlu
              </Pencil>
              <Pencil x={GAP_X} y={cy + 15} anchor="middle" size={24} color="#78756f">
                dicek
              </Pencil>
            </g>
          );
        if (step === 0 && i === 0)
          return (
            <g key={place}>
              <Pencil x={GAP_X} y={cy - 14} anchor="middle" size={23} weight={700} color={colorOf(place)}>
                cek ini
              </Pencil>
              <Pencil x={GAP_X} y={cy + 14} anchor="middle" size={23} weight={700} color={colorOf(place)}>
                dulu!
              </Pencil>
            </g>
          );
        return null;
      })}

      {/* the sentence */}
      <PaperSlip x={240} y={886} w={920} h={92} fill="#fffbe8" tape={TAPES.ungu} seed={27} tilt={-0.3}>
        {finished && step > 0 ? (
          <g key={`${a}-${b}`} className="banding-fade">
            <text x={668} y={933} textAnchor="middle" dominantBaseline="middle" fontSize={44} fontWeight={700} fill={INK} style={{ fontFamily: 'var(--font-hand)' }}>
              <tspan fill={A_COLOR} fontWeight={800} style={{ fontFamily: 'var(--font-sans)' }}>
                {formatNumber(a)}
              </tspan>
              <tspan dx={14}>{OP_WORD[cmp.op]}</tspan>
              <tspan dx={14} fill={B_COLOR} fontWeight={800} style={{ fontFamily: 'var(--font-sans)' }}>
                {formatNumber(b)}
              </tspan>
            </text>
            <g transform="translate(300 932)">
              <circle r={30} fill="var(--mod)" />
              <text y={2} textAnchor="middle" dominantBaseline="central" fontSize={40} fontWeight={800} fill="#fff">
                {cmp.op}
              </text>
            </g>
            <SpeakDot x={1100} y={932} text={spoken(sentence)} />
          </g>
        ) : (
          <text x={700} y={933} textAnchor="middle" dominantBaseline="middle" fontSize={step === 0 ? 31 : stepSentence(cmp, step - 1, a, b).length > 64 ? 25 : 27} fontWeight={700} fill={INK} style={{ fontFamily: 'var(--font-hand)' }}>
            {step === 0 ? 'Tekan “Bandingkan Bertahap”: cek puluhan dulu, baru satuan.' : stepSentence(cmp, step - 1, a, b)}
          </text>
        )}
      </PaperSlip>
    </g>
  );
};

const VerdictChip: React.FC<{ cx: number; cy: number; no: number; text: string; sub: string; color: string; strong: boolean }> = ({ cx, cy, no, text, sub, color, strong }) => {
  const w = 156;
  return (
    <g className="banding-pop" pointerEvents="none">
      <Pencil x={cx} y={cy - 54} anchor="middle" size={24} color="#5b5854">
        {`langkah ${no}`}
      </Pencil>
      <rect x={cx - w / 2} y={cy - 30} width={w} height={60} rx={30} fill={strong ? color : '#fff'} stroke={color} strokeWidth={3.5} filter="url(#soft-shadow)" />
      <text x={cx} y={cy + 2} textAnchor="middle" dominantBaseline="central" fontSize={36} fontWeight={800} fill={strong ? '#fff' : color} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {text}
      </text>
      <Pencil x={cx} y={cy + 54} anchor="middle" size={25} weight={700} color={color}>
        {sub}
      </Pencil>
    </g>
  );
};
