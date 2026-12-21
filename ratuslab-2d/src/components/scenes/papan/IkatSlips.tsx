import React from 'react';
import { Volume2 } from 'lucide-react';
import { numberToIndonesianWords } from '../../../math/bilangan';
import { ikatSummary, countSteps, type Table } from '../../../math/papan';
import { sayNumber } from '../../../math/speech';
import { BENDA, type BendaId } from '../../../store/uiStore';
import type { Play } from '../../../store/papanStore';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { INK, PlaceNumeral, usePlaceColor } from '../../kit/cards';
import { RoundBtn } from './parts';
import { STRIP, SUM } from './layout';

/* The two paper slips along the top edge of the table:
   SUM    "4 ikat + 3 satuan = 43", the coloured number and its name;
   STRIP  Satu-satu (43 hitungan) vs Puluhan (10, 20, 30, 40, 41, 42, 43 = 7 hitungan). */

export const BLUE = '#0284c7';

export const tenWord = (benda: BendaId) => BENDA.find((b) => b.id === benda)!.ten;

export const SumSlip: React.FC<{ t: Table; benda: BendaId }> = ({ t, benda }) => {
  const color = usePlaceColor();
  const { x, y, w, h } = SUM;
  const s = ikatSummary(t);
  const words = numberToIndonesianWords(s.total);
  const big = 50;
  const mid = 32;
  return (
    <PaperSlip x={x} y={y} w={w} h={h} tape={TAPES.biru} tilt={-0.6} seed={4}>
      <text x={x + 30} y={y + 70} dominantBaseline="middle" fontWeight={800} fill={INK} data-pp-sum>
        {s.hundred ? (
          <>
            <tspan fontSize={big} fill={color('ratusan')}>
              1
            </tspan>
            <tspan fontSize={mid} dx={10}>
              ratusan
            </tspan>
          </>
        ) : (
          <>
            <tspan fontSize={big} fill={color('puluhan')}>
              {s.bundles}
            </tspan>
            <tspan fontSize={mid} dx={10}>
              {tenWord(benda)}
            </tspan>
            <tspan fontSize={mid} dx={12} fill="#78756f">
              +
            </tspan>
            <tspan fontSize={big} dx={12} fill={color('satuan')}>
              {s.loose}
            </tspan>
            <tspan fontSize={mid} dx={10}>
              satuan
            </tspan>
          </>
        )}
      </text>
      <text x={x + w - 36 - String(s.total).length * 104 * 0.62 - 34} y={y + 72} textAnchor="middle" dominantBaseline="middle" fontSize={46} fontWeight={800} fill="#78756f">
        =
      </text>
      <PlaceNumeral n={s.total} right={x + w - 36} y={y + 76} size={104} />
      <RoundBtn cx={x + 56} cy={y + 142} r={27} color={BLUE} onClick={() => sayNumber(s.total)} label="Dengarkan bilangan">
        <Volume2 x={x + 56 - 13} y={y + 142 - 13} width={26} height={26} color={BLUE} strokeWidth={2.4} />
      </RoundBtn>
      <text x={x + 98} y={y + 144} dominantBaseline="middle" fontSize={words.length > 26 ? 27 : 31} fontWeight={700} fill="#45433f" style={{ fontFamily: 'var(--font-hand)' }} pointerEvents="none">
        {words}
      </text>
    </PaperSlip>
  );
};

const CHIP_W = 42;
const CHIP_GAP = 4;
const BAR_X = 156;
const BAR_W = 366;

/** Which chips to show (compressed with "…" when there are more than 8 steps). */
function chipPlan(n: number): Array<number | null> {
  if (n <= 8) return Array.from({ length: n }, (_, i) => i);
  return [0, 1, 2, 3, 4, null, n - 2, n - 1];
}

export const StripSlip: React.FC<{ t: Table; play: Play | null }> = ({ t, play }) => {
  const color = usePlaceColor();
  const colorOn = color('puluhan') !== INK;
  const { x, y, w, h } = STRIP;
  const s = ikatSummary(t);
  const steps = countSteps(t, 'puluhan');
  const nSatu = s.stepsSatu;
  const live = play && !play.done ? play : null;
  const satuI = live?.mode === 'satu' ? live.i : -1;
  const pulI = live?.mode === 'puluhan' ? live.i : -1;
  const dotStep = Math.min(12, BAR_W / nSatu);
  const dotR = Math.max(1.6, Math.min(4.4, dotStep * 0.36));
  const plan = chipPlan(steps.length);
  const hint = s.hundred ? '10 puluhan = 1 ratusan!' : s.canTieMore ? 'Ada 10 benda lepas atau lebih: ikat lagi!' : s.bundles === 0 ? 'Hitung satu-satu dulu, ya.' : 'Puluhan dulu, lalu satuan.';
  const rowA = y + 96;
  const rowB = y + 150;
  return (
    <PaperSlip x={x} y={y} w={w} h={h} tape={TAPES.kuning} tilt={0.5} seed={12}>
      <HandTitle x={x + 26} y={y + 40} text="Cara Menghitung" color="#7dd3fc" size={29} />
      <Pencil x={x + w - 24} y={y + 42} size={21} anchor="end" color={BLUE} weight={700}>
        {hint}
      </Pencil>

      {/* satu-satu: one dot per object */}
      {live?.mode === 'satu' && <rect x={x + 12} y={rowA - 24} width={w - 24} height={48} rx={12} fill="#e0f2fe" />}
      <Pencil x={x + 26} y={rowA + 1} size={23} weight={700} color="#31302d">
        Satu-satu
      </Pencil>
      {Array.from({ length: nSatu }, (_, i) => (
        <circle key={i} cx={x + BAR_X + dotStep * (i + 0.5)} cy={rowA} r={dotR} fill={satuI >= i ? BLUE : '#a8a29e'} opacity={satuI >= i ? 1 : 0.7} />
      ))}
      <text x={x + w - 24} y={rowA + 1} textAnchor="end" dominantBaseline="middle" fontSize={25} fontWeight={800} fill="#31302d">
        <tspan fill={BLUE}>{satuI >= 0 ? satuI + 1 : nSatu}</tspan> hitungan
      </text>

      {/* puluhan: 10, 20, 30, 40, 41, 42, 43 */}
      {live?.mode === 'puluhan' && <rect x={x + 12} y={rowB - 26} width={w - 24} height={52} rx={12} fill="#e0f2fe" />}
      <Pencil x={x + 26} y={rowB + 1} size={23} weight={700} color="#31302d">
        Puluhan
      </Pencil>
      {plan.map((si, k) => {
        const cx = x + BAR_X + k * (CHIP_W + CHIP_GAP);
        if (si === null)
          return (
            <text key={`gap${k}`} x={cx + CHIP_W / 2} y={rowB} textAnchor="middle" dominantBaseline="middle" fontSize={26} fontWeight={800} fill={pulI > 4 && pulI < steps.length - 2 ? BLUE : '#a8a29e'}>
              …
            </text>
          );
        const st = steps[si];
        const on = pulI === si;
        const past = pulI > si;
        const place = st.ten ? 'puluhan' : 'satuan';
        const c = color(st.ten ? 'puluhan' : 'satuan');
        return (
          <g key={k}>
            <rect x={cx} y={rowB - 20} width={CHIP_W} height={40} rx={9} fill={on ? BLUE : colorOn ? (place === 'puluhan' ? '#dcfce7' : '#ffedd5') : '#f1f0ee'} stroke={on ? BLUE : c} strokeOpacity={on ? 1 : 0.45} strokeWidth={on ? 3 : 1.5} opacity={live?.mode === 'puluhan' && !on && !past ? 0.55 : 1} />
            <text x={cx + CHIP_W / 2} y={rowB + 1} textAnchor="middle" dominantBaseline="middle" fontSize={st.value >= 100 ? 17 : 21} fontWeight={800} fill={on ? '#ffffff' : c} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {st.value}
            </text>
          </g>
        );
      })}
      <text x={x + w - 24} y={rowB + 1} textAnchor="end" dominantBaseline="middle" fontSize={25} fontWeight={800} fill="#31302d">
        <tspan fill={colorOn ? '#16A34A' : BLUE}>{pulI >= 0 ? pulI + 1 : steps.length}</tspan> hitungan
      </text>
    </PaperSlip>
  );
};
