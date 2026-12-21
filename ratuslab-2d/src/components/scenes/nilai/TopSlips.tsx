import React, { useState } from 'react';
import { ArrowLeftRight, Search, Volume2 } from 'lucide-react';
import { PLACE, decompose, digitInfo, expandedTerms, numberToIndonesianWords, type PlaceId } from '../../../math/bilangan';
import { ORDER, flexibleReading, isStandard, totalOf, wordTerms, type Blocks } from '../../../math/nilai';
import { sayNumber } from '../../../math/speech';
import { useFrame } from '../../canvas/Stage';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { INK, PlaceNumeral, usePlaceColor } from '../../kit/cards';
import { setFocus, tukarDigit, useFx } from '../../../store/nilaiStore';
import { useUi } from '../../../store/uiStore';
import { Star } from './parts';

/* Paper slips on the upper and lower edge of the table: the big number (tap
   a digit = Kaca Pembesar; the digits visibly trade places on Tukar), the
   Tukar Posisi Digit card, the Kaca Pembesar card and the live Bentuk
   Panjang strip. */

export const NUM_SLIP = { x: 392, y: 18, w: 488, h: 190 };

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => {
  v = clamp01(v);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};

/** The two digits of a number trading places (Tukar animation). */
const SwapDigits: React.FC<{ from: number; cx: number; y: number; size: number; tau: number }> = ({ from, cx, y, size, tau }) => {
  const color = usePlaceColor();
  const d = decompose(from);
  const cw = size * 0.62;
  const xT = cx - cw / 2;
  const xS = cx + cw / 2;
  const k = ease((tau - 0.12) / 0.42);
  const arc = Math.sin(Math.PI * k) * size * 0.32;
  const glyph = (digit: number, x0: number, x1: number, dy: number, from: PlaceId, faint: boolean) => {
    const x = x0 + (x1 - x0) * k;
    const to: PlaceId = from === 'puluhan' ? 'satuan' : 'puluhan';
    return (
      <text x={x} y={y + dy} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={800} fill={color(k < 0.5 ? from : to)} opacity={faint ? 0.3 : 1} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {digit}
      </text>
    );
  };
  return (
    <g pointerEvents="none">
      {glyph(d.puluhan, xT, xS, -arc, 'puluhan', from < 10)}
      {glyph(d.satuan, xS, xT, arc * 0.45, 'satuan', false)}
    </g>
  );
};

export const NumberSlip: React.FC<{ n: number; focus: PlaceId | null; glow: boolean }> = ({ n, focus, glow }) => {
  const { x, y, w, h } = NUM_SLIP;
  const anim = useFx((s) => s.anim);
  const [, setT] = useState(0);
  const swapping = anim?.kind === 'tukar';
  useFrame(() => setT((v) => v + 1), swapping);
  const tau = swapping ? clamp01((performance.now() - anim.t0) / anim.dur) : 1;
  const midSwap = swapping && tau < 0.6;
  const from = swapping ? totalOf(anim.before) : n;
  const size = 116;
  const digits = String(n).length;
  const width = digits * size * 0.62;
  const right = x + w / 2 + width / 2;
  const words = numberToIndonesianWords(midSwap ? from : n);
  return (
    <PaperSlip x={x} y={y} w={w} h={h} tape={TAPES.biru} seed={4}>
      {glow && <rect x={x + 8} y={y + 8} width={w - 16} height={h - 16} rx={10} fill="#ede9fe" className="pop-in" />}
      {midSwap ? <SwapDigits from={from} cx={x + w / 2} y={y + 84} size={size} tau={tau} /> : <PlaceNumeral n={n} right={right} y={y + 84} size={size} onDigit={(p) => setFocus(p)} active={focus} />}
      <text x={x + w / 2} y={y + 160} textAnchor="middle" dominantBaseline="middle" fontSize={words.length > 26 ? 28 : 32} fontWeight={700} fill="#45433f" opacity={midSwap ? 0.35 : 1} style={{ fontFamily: 'var(--font-hand)' }} pointerEvents="none">
        {words}
      </text>
      <g className="nl-btn" role="button" aria-label="Dengarkan bilangan" onClick={() => sayNumber(n)}>
        <title>Dengarkan cara membacanya</title>
        <circle cx={x + w - 44} cy={y + 50} r={34} fill="#ffffff" stroke="#2563eb" strokeWidth={3} filter="url(#soft-shadow)" />
        <Volume2 x={x + w - 62} y={y + 32} width={36} height={36} color="#2563eb" strokeWidth={2.4} />
      </g>
      {glow && (
        <>
          <Star cx={x + 40} cy={y + 46} r={14} className="nl-twinkle" fill="#f59e0b" />
          <Star cx={x + 70} cy={y + 126} r={9} className="nl-twinkle" fill="#f59e0b" />
        </>
      )}
    </PaperSlip>
  );
};

/** One coloured run of text. */
type Run = { t: string; c?: string; w?: number };

const Runs: React.FC<{ x: number; y: number; runs: Run[]; size: number; hand?: boolean; anchor?: 'start' | 'middle' }> = ({ x, y, runs, size, hand, anchor = 'start' }) => (
  <text x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize={size} fontWeight={hand ? 400 : 800} style={{ fontVariantNumeric: 'tabular-nums', fontFamily: hand ? 'var(--font-hand)' : undefined }} pointerEvents="none">
    {runs.map((r, i) => (
      <tspan key={i} fill={r.c ?? INK} fontWeight={r.w}>
        {r.t}
      </tspan>
    ))}
  </text>
);

/** "38 = 3 puluhan + 8 satuan" as coloured runs. */
function tensOnesRuns(n: number, color: (p: PlaceId) => string): Run[] {
  const d = decompose(n);
  return [{ t: `${n} = ` }, { t: `${d.puluhan} puluhan`, c: color('puluhan') }, { t: ' + ', c: '#78756f' }, { t: `${d.satuan} satuan`, c: color('satuan') }];
}

export const TukarSlip: React.FC<{ n: number; swap: { from: number; to: number } | null; busy: boolean }> = ({ n, swap, busy }) => {
  const color = usePlaceColor();
  const x = 25;
  const y = 22;
  const w = 350;
  const h = 192;
  const can = n < 100;
  const d = decompose(n);
  const to = can ? d.satuan * 10 + d.puluhan : null;
  const shown = swap && swap.to === n ? swap : null;
  const bx = x + 20;
  const by = y + 62;
  const bw = w - 40;
  const bh = 66;
  return (
    <PaperSlip x={x} y={y} w={w} h={h} tape={TAPES.kuning} tilt={-1.2} seed={9}>
      <ArrowLeftRight x={x + 20} y={y + 22} width={30} height={30} color="#2563eb" strokeWidth={2.6} />
      <HandTitle x={x + 62} y={y + 38} text="Tukar Posisi Digit" color="#60a5fa" size={28} />
      <g
        className="nl-btn"
        role="button"
        aria-label="Tukar posisi digit"
        data-nl-tukar
        opacity={can && !busy ? 1 : 0.45}
        style={{ cursor: can && !busy ? 'pointer' : 'not-allowed' }}
        onClick={() => can && tukarDigit()}
      >
        <rect x={bx} y={by} width={bw} height={bh} rx={18} fill={can ? '#2563eb' : '#94a3b8'} filter="url(#soft-shadow)" />
        {can ? (
          <>
            <text x={bx + bw / 2 - 56} y={by + bh / 2 + 2} textAnchor="middle" dominantBaseline="middle" fontSize={38} fontWeight={800} fill="#ffffff" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {n < 10 ? `0${n}` : n}
            </text>
            <ArrowLeftRight x={bx + bw / 2 - 20} y={by + bh / 2 - 20} width={40} height={40} color="#fde68a" strokeWidth={3} />
            <text x={bx + bw / 2 + 56} y={by + bh / 2 + 2} textAnchor="middle" dominantBaseline="middle" fontSize={38} fontWeight={800} fill="#ffffff" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {to! < 10 ? `0${to}` : to}
            </text>
          </>
        ) : (
          <text x={bx + bw / 2} y={by + bh / 2 + 2} textAnchor="middle" dominantBaseline="middle" fontSize={25} fontWeight={800} fill="#ffffff">
            100 punya 3 angka
          </text>
        )}
      </g>
      {shown ? (
        <g className="pop-in" key={shown.to}>
          <g opacity={0.55}>
            <Runs x={x + 22} y={y + 150} size={22} runs={tensOnesRuns(shown.from, color)} />
          </g>
          <Runs x={x + 22} y={y + 177} size={22} runs={tensOnesRuns(shown.to, color)} />
        </g>
      ) : (
        <>
          <Pencil x={x + 22} y={y + 150} size={23}>
            Tukar puluhan dan satuan.
          </Pencil>
          <Pencil x={x + 22} y={y + 177} size={23}>
            Apa yang berubah di meja?
          </Pencil>
        </>
      )}
    </PaperSlip>
  );
};

export const KacaSlip: React.FC<{ n: number; blocks: Blocks; focus: PlaceId | null }> = ({ n, blocks, focus }) => {
  const color = usePlaceColor();
  const x = 897;
  const y = 26;
  const w = 418;
  const h = 182;
  return (
    <PaperSlip x={x} y={y} w={w} h={h} tape={focus ? TAPES.oranye : TAPES.kuning} tapeAt="corners" tilt={1.1} seed={13}>
      <Search x={x + 20} y={y + 22} width={30} height={30} color="#45433f" strokeWidth={2.6} />
      <HandTitle x={x + 60} y={y + 38} text="Kaca Pembesar" size={29} color={focus ? PLACE[focus].color : '#f1d678'} />
      {focus ? (
        (() => {
          const d = digitInfo(n, focus);
          const onTable = blocks[focus];
          const c = color(focus);
          return (
            <g className="pop-in" key={focus}>
              <Pencil x={x + 22} y={y + 84} size={24} color="#5b5854">
                Nilai Tempat:
              </Pencil>
              <text x={x + 186} y={y + 84} dominantBaseline="middle" fontSize={28} fontWeight={800} fill={c} pointerEvents="none">
                {PLACE[focus].label}
              </text>
              <Pencil x={x + 22} y={y + 122} size={24} color="#5b5854">
                Nilai Angka:
              </Pencil>
              <text x={x + 186} y={y + 122} dominantBaseline="middle" fontSize={30} fontWeight={800} fill={c} style={{ fontVariantNumeric: 'tabular-nums' }} pointerEvents="none">
                {d.value}
              </text>
              <Pencil x={x + 22} y={y + 158} size={23} color="#78756f">
                {onTable !== d.digit ? `Di meja: ${onTable} ${focus} = ${onTable * PLACE[focus].value}` : `angka ${d.digit} × ${PLACE[focus].value} = ${d.value}`}
              </Pencil>
            </g>
          );
        })()
      ) : (
        <g>
          <Pencil x={x + 22} y={y + 88} size={24}>
            Ketuk satu angka pada
          </Pencil>
          <Pencil x={x + 22} y={y + 120} size={24}>
            bilangan di tengah untuk
          </Pencil>
          <Pencil x={x + 22} y={y + 152} size={24}>
            melihat nilainya.
          </Pencil>
        </g>
      )}
    </PaperSlip>
  );
};

export const ExpandedStrip: React.FC<{ blocks: Blocks }> = ({ blocks }) => {
  const color = usePlaceColor();
  const tool = useUi((s) => (s.benda === 'blok' ? 'palu' : 'gunting'));
  const n = totalOf(blocks);
  const x = 25;
  const y = 880;
  const w = 1290;
  const h = 106;
  const plus: Run = { t: ' + ', c: '#78756f' };
  const join = (items: Run[]) => items.flatMap((r, i) => (i ? [plus, r] : [r]));

  const runs: Run[] = [{ t: `${n} = ` }];
  if (n >= 100) {
    runs.push({ t: '1 ratusan', c: color('ratusan') }, { t: ' = ' }, { t: '10 puluhan', c: color('puluhan') }, { t: ' = ' }, { t: '100 satuan', c: color('satuan') });
  } else if (n < 10) {
    runs.push({ t: `${n} satuan`, c: color('satuan') }, { t: ' = ' }, { t: '0 puluhan', c: color('puluhan') }, plus, { t: `${n} satuan`, c: color('satuan') });
  } else {
    runs.push(...join(expandedTerms(n, true).map((t) => ({ t: String(t.value), c: color(t.place) }))));
    runs.push({ t: ' = ' });
    runs.push(...join(wordTerms(n).map((t) => ({ t: `${t.digit} ${t.place}`, c: color(t.place) }))));
  }

  const std = isStandard(blocks);
  const used = ORDER.filter((p) => blocks[p] > 0);
  const line2: Run[] = [];
  if (!std) {
    line2.push({ t: 'Cara lain (di meja): ', c: '#5b5854' });
    line2.push(...join(used.map((p) => ({ t: `${blocks[p]} ${p}`, c: color(p), w: 700 }))));
    line2.push({ t: ' = ', c: '#5b5854' });
    line2.push(...join(used.map((p) => ({ t: String(blocks[p] * PLACE[p].value), c: color(p), w: 700 }))));
    line2.push({ t: ` = ${n}`, c: INK, w: 700 });
    line2.push({ t: '   · Rapikan untuk bentuk baku', c: '#a3a09a' });
  } else {
    const flex = n >= 100 ? '100 = 9 puluhan + 10 satuan = 90 + 10' : flexibleReading(n);
    if (flex) line2.push({ t: 'Cara lain: ', c: '#5b5854' }, { t: flex, c: color('puluhan'), w: 700 }, { t: `   · ketuk ${tool} untuk memecah`, c: '#a3a09a' });
    else line2.push({ t: n === 0 ? 'Tambah benda untuk membentuk bilangan.' : `Tambah ${10 - n} satuan lagi, lalu gabung jadi 1 puluhan.`, c: '#5b5854' });
  }

  return (
    <PaperSlip x={x} y={y} w={w} h={h} kind="lined" tape={TAPES.hijau} tapeAt="sides" seed={31}>
      <Pencil x={x + 64} y={y + 20} size={19} color="#a3a09a">
        Bentuk panjang
      </Pencil>
      <Runs x={x + 64} y={y + 52} size={36} runs={runs} />
      <Runs x={x + 64} y={y + 88} size={25} hand runs={line2} />
    </PaperSlip>
  );
};
