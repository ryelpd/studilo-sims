import React from 'react';
import type { Bingkai } from '../three/Ruang';
import { Papan } from '../three/kertas';
import type { SlotId } from '../../math/warga';

/* What the modules share: the view of the whole table, the near view of one place, and the sentence card that follows it. */

export const PENUH: Bingkai = { w: 14.6, h: 9.2, at: [0, 1.35, 0.2], iso: [0, 5.2, 13] };
const tengah = (x: number) => Math.max(-4.1, Math.min(4.1, x));
export const dekat = (x: number): Bingkai => ({ w: 6.9, h: 5.9, at: [tengah(x), 1.22, 0.1], iso: [0, 3.9, 13] });
export const Kalimat: React.FC<{ judul: string; /** place the camera is near to */ x: number | null; z?: number; /** front edge of what lies behind the card in the near view */ tepi?: number }> = ({ judul, x, z = 5.35, tepi = 3.95 }) =>
  x === null ? <Papan z={z} w={12.4} judul={judul} /> : <group position={[tepi === 3.95 ? tengah(x) : x, 0, tepi - 5.35 * 0.44]} scale={0.44}><Papan z={5.35} w={12.4} judul={judul} /></group>;
/** Turned towards something at the right (+) or the left (−). */
export const KE_KANAN = 0.95;
export const KE_KIRI = -0.95;
/** Finds the stand under a point of the window; set by the scene of module 4. */
export const sasaran: { cari: ((x: number, y: number) => SlotId | null) | null } = { cari: null };
