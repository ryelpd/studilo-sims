import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { anatomiStore, napas, setFase } from '../../store/labStore';
import { TARIK, faseDi, gerakOtot, momen, volume } from '../../math/napas';
import { Papan } from '../three/kertas';
import type { Gerak } from '../three/patung';

/* What the modules share: the clock of the breath and the sentence card. */

/** Sentence card at the edge of the table, or a small one in front of something the camera is near to. */
export const Kalimat: React.FC<{ judul: string; dekat?: [number, number, number]; s?: number }> = ({ judul, dekat, s = 0.5 }) =>
  dekat ? <group position={dekat} scale={s}><Papan z={0} w={12.4} judul={judul} /></group> : <Papan z={5.45} w={11.6} judul={judul} />;

export interface Napasnya { v: number; masuk: number; g: Gerak; /** muscle that works now */ kerja: { dada: number; perut: number } }
/** Seconds of one calm breath in module 1. */
const LAMA = 5;
/** Module 1: the clock or the finger moves the breath. */
export function useNapasAnatomi(): React.RefObject<Napasnya> {
  const r = useRef<Napasnya & { m: number }>({ v: napas.v, masuk: 1, g: { d: 0, p: 0 }, kerja: { dada: 0, perut: 0 }, m: anatomiStore.get().mode === 'dada' ? 1 : 0 });
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const s = anatomiStore.get();
    const o = r.current;
    if (s.otomatis) {
      napas.u = (napas.u + dt / LAMA) % 1;
      napas.v = volume(napas.u);
      napas.ke = napas.v;
      setFase(faseDi(napas.u));
    } else napas.v += (napas.ke - napas.v) * (1 - Math.exp(-dt * 9));
    o.v = napas.v;
    const masuk = s.fase === 'inspirasi' ? 1 : 0;
    o.masuk += (masuk - o.masuk) * (1 - Math.exp(-dt * 6));
    o.m += ((s.mode === 'dada' ? 1 : 0) - o.m) * (1 - Math.exp(-dt * 5));
    const [a, b] = [gerakOtot('dada', o.v), gerakOtot('perut', o.v)];
    o.g.d = a.rusuk * o.m + b.rusuk * (1 - o.m);
    o.g.p = a.diafragma * o.m + b.diafragma * (1 - o.m);
    o.kerja.dada = o.masuk * o.m;
    o.kerja.perut = o.masuk * (1 - o.m);
  }, -3);
  return r;
}
/** A breath of `n()` breaths per minute; the chest moves more when it is fast. */
export function useNapasLaju(n: () => number): React.RefObject<Napasnya & { u: number }> {
  const r = useRef<Napasnya & { u: number; n: number }>({ u: momen(0, 'inspirasi'), v: 0, masuk: 1, g: { d: 0, p: 0 }, kerja: { dada: 0, perut: 0 }, n: n() });
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const o = r.current;
    o.n += (n() - o.n) * (1 - Math.exp(-dt * 2.2));
    o.u = (o.u + (dt * o.n) / 60) % 1;
    const kuat = 0.72 + 0.28 * Math.min(1, Math.max(0, (o.n - 14) / 24));
    o.v = volume(o.u);
    o.masuk += ((o.u < TARIK ? 1 : 0) - o.masuk) * (1 - Math.exp(-dt * 10));
    o.g.d = kuat * o.v * 0.6;
    o.g.p = kuat * o.v;
  }, -3);
  return r;
}
