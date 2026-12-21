import React from 'react';
import { KASUS_PENTING } from '../../../math/baca';
import { numberToIndonesianWords } from '../../../math/bilangan';
import { useStage } from '../../canvas/Stage';
import { HandTitle, PaperSlip, Pencil, TAPES, rnd } from '../../kit/paper';
import { setNamaOf } from '../../../store/bacaStore';
import { NameLine } from './parts';
import { FingerPad } from './FingerPad';

/* ============================================================================
 * Modul 2B pieces: the rack of name cards (Kasus Penting: 11, 12, 19, 20, 40,
 * 58, 99, 100 — only the NAME is shown, the child writes the numeral) and the
 * Papan Tulis Jari slip whose HTML canvas sits over the table.
 * ========================================================================== */

export const NameCardRack: React.FC<{ x: number; y: number; w: number; h: number; current: number }> = ({ x, y, w, h, current }) => {
  const cols = 4;
  const padX = 56;
  const gapX = 26;
  const chh = 100;
  const top = y + 70;
  const inner = w - padX * 2 - gapX * (cols - 1);
  // card widths follow the length of the name, so "sembilan puluh sembilan" stays big
  const rows = [KASUS_PENTING.slice(0, cols), KASUS_PENTING.slice(cols)];
  const boxes = rows.flatMap((row, ri) => {
    const lens = row.map((k) => Math.max(9, numberToIndonesianWords(k.n).length));
    const sum = lens.reduce((a, b) => a + b, 0);
    let cx = x + padX;
    return row.map((k, i) => {
      const cw = (inner * lens[i]) / sum;
      const b = { k, cx, cy: top + ri * (chh + 22), cw };
      cx += cw + gapX;
      return b;
    });
  });
  return (
    <g>
      <PaperSlip x={x} y={y} w={w} h={h} kind="lined" tape={TAPES.oranye} tapeAt="corners" seed={5} />
      <HandTitle x={x + 64} y={y + 36} text="Kartu Nama: Kasus Penting" size={32} color="#fdba74" />
      <Pencil x={x + w - 36} y={y + 38} size={26} anchor="end" color="#78756f">
        ketuk satu kartu, atau susun sendiri di buku catatan
      </Pencil>
      {boxes.map(({ k, cx, cy, cw }, i) => {
        const on = k.n === current;
        const tilt = (rnd(i + 3) - 0.5) * 2.4;
        return (
          <g key={k.n} onClick={() => setNamaOf(k.n)} style={{ cursor: 'pointer' }} transform={`rotate(${on ? 0 : tilt} ${cx + cw / 2} ${cy + chh / 2})`}>
            <title>{`Pilih kartu nama ini`}</title>
            <rect x={cx} y={cy} width={cw} height={chh} rx={10} fill={on ? 'var(--mod-tint)' : '#ffffff'} stroke={on ? 'var(--mod)' : '#141413'} strokeOpacity={on ? 1 : 0.12} strokeWidth={on ? 4 : 1.4} filter={on ? 'url(#card-shadow)' : 'url(#soft-shadow)'} />
            <NameLine n={k.n} x={cx + cw / 2} y={cy + chh / 2 + 2} size={40} maxW={cw - 24} />
          </g>
        );
      })}
    </g>
  );
};

/** The writing slip drawn on the table (the pad itself is the HTML overlay below). */
export const WritingSlip: React.FC<{ x: number; y: number; w: number; h: number; guide: boolean }> = ({ x, y, w, h, guide }) => (
  <g>
    <PaperSlip x={x} y={y} w={w} h={h} tape={TAPES.biru} seed={21} />
    <HandTitle x={x + 40} y={y + 44} text="Papan Tulis Jari" size={34} color="#93c5fd" />
    <Pencil x={x + w - 30} y={y + 46} size={24} anchor="end" color="#78756f">
      {guide ? 'tebalkan titik-titiknya' : 'tulis dengan jarimu'}
    </Pencil>
  </g>
);

/** The finger pad placed over a world rectangle of the stage (HTML canvas). */
export const PadOverlay: React.FC<{ x: number; y: number; w: number; h: number; guide: string; showGuide: boolean; clearKey: string }> = ({ x, y, w, h, guide, showGuide, clearKey }) => {
  const map = useStage();
  const [l, t] = map.toScreen(x, y);
  const [r, b] = map.toScreen(x + w, y + h);
  return <FingerPad id="meja" guide={guide} showGuide={showGuide} clearKey={clearKey} className="absolute rounded-md" style={{ left: l, top: t, width: r - l, height: b - t }} />;
};
