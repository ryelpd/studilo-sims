import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { waktu } from '../../store/labStore';
import { getUi } from '../../store/uiStore';
import { Papan } from '../three/kertas';
import type { Detak } from '../three/jantungHidup';

/* What the modules share: the clock of the heart and the sentence card. */

/** Sentence card at the edge of the table, or a small one in front of something the camera is near to. */
export const Kalimat: React.FC<{ judul: string; dekat?: [number, number, number]; s?: number }> = ({ judul, dekat, s = 0.5 }) =>
  dekat ? <group position={dekat} scale={s}><Papan z={0} w={12.4} judul={judul} /></group> : <Papan z={5.45} w={11.6} judul={judul} />;

/** The heart beats `bpm()` times per minute; it changes its pace gently and stands still with the pause button. */
export function useDetak(bpm: () => number): Detak {
  const r = useRef(waktu.n);
  const laju = useRef(bpm());
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    laju.current += (bpm() - laju.current) * (1 - Math.exp(-dt * 1.8));
    if (getUi().jalan) waktu.n += (dt * laju.current) / 60;
    r.current = waktu.n;
  }, -3);
  return r;
}
