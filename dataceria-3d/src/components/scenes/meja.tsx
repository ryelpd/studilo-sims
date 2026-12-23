import React from 'react';
import { Teks } from '../kit/lembar';
import { Washi, rnd } from '../kit/paper';
import { MEJA_W } from '../kit/token';
import { MODULE, useUi } from '../../store/uiStore';
import type { Pose3 } from '../three/Benda3D';

/* The bare table at the left: where the mixed objects lie, and the strip of paper with one instruction. */

/** Mixed places of `n` objects between y0 and y1 (four in a row, shaken a little). */
export function tersebar(n: number, i: number, y0: number, y1: number): Pose3 {
  const rows = Math.ceil(n / 4);
  const row = Math.floor(i / 4);
  const inRow = row === rows - 1 ? n - row * 4 : 4;
  const dx = MEJA_W / 4;
  const dy = Math.min(168, (y1 - y0) / rows);
  return {
    x: 8 + dx / 2 + (i % 4) * dx + ((4 - inRow) * dx) / 2 + (rnd(i * 3 + n) - 0.5) * 26,
    y: (y0 + y1) / 2 + (row - (rows - 1) / 2) * dy + 34 + (rnd(i * 5 + 7) - 0.5) * 26,
    s: 0.98,
    yaw: (rnd(i * 11 + 3) - 0.5) * 0.9,
  };
}

export const Petunjuk: React.FC<{ text: string }> = ({ text }) => {
  const tape = MODULE[useUi((s) => s.activeModule)].tape;
  return (
    <g pointerEvents="none">
      <rect x={34} y={34} width={MEJA_W - 68} height={72} rx={4} fill="#fff" filter="url(#kartu-shadow)" />
      <Washi cx={MEJA_W / 2} cy={34} w={104} h={28} rot={-1.5} color={tape} seed={3} />
      <Teks x={MEJA_W / 2} y={74} size={31} weight={700} hand color="#222120">
        {text}
      </Teks>
    </g>
  );
};
