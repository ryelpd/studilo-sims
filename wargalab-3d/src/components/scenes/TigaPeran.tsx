import React from 'react';
import { Diam } from '../three/alat';
import { useJam } from '../three/adegan';
import { Kilau } from '../three/efek';
import { Tanda } from '../three/kertas';
import { Main, type Pemain } from '../three/panggung';
import { kotak, part, putar, type Geo } from '../three/model';
import * as L from '../three/laku';
import { peranStore } from '../../store/labStore';
import { LINGKUNGAN, SEMUA_LINGKUNGAN, type LingkunganId } from '../../math/warga';

/* The end of the spotlight: the same child three times, once in every role. */

const WARNA: Record<LingkunganId, [string, string]> = { rumah: ['#d9774f', '#f7dcc0'], sekolah: ['#3f8f76', '#e3f1ea'], masyarakat: ['#5f9a45', '#a9d684'] };
/** Round stand with a coloured edge. */
export const tatakan = (r: number, [a, b]: [string, string]) => (): Geo => [part(putar([[0, 0], [r * 0.96, 0], [r, 0.06], [r * 0.99, 0.24], [r * 0.93, 0.3], [0, 0.3]], 64), (v) => (v.y > 0.285 && Math.hypot(v.x, v.z) < r * 0.93 ? b : a))];
export const TATAKAN_Y = 0.3;
const TIGA: Record<LingkunganId, Pemain> = {
  rumah: { siapa: 'aku', a: { x: 0, z: 0, laku: L.melambai } },
  sekolah: { siapa: 'aku', f: 1, a: { x: 0, z: 0, laku: L.santai, over: { raut: 'senang' } } },
  masyarakat: { siapa: 'aku', f: 2, a: { x: 0, z: 0, laku: L.salam } },
};
export const TigaPeran: React.FC = () => {
  const jam = useJam();
  const no = peranStore.use((s) => s.no);
  return (
    <>
      <Diam n="jembatanperan" b={() => [part(kotak(9.4, 0.12, 0.5, 0.05), '#c98a52', { p: [0, 0.06, 0] })]} />
      {SEMUA_LINGKUNGAN.map((l, i) => (
        <group key={l} position={[(i - 1) * 4.6, 0, 0]}>
          <Diam n={`tatakan-${l}`} b={tatakan(1.75, WARNA[l])} />
          <group position={[0, TATAKAN_Y, 0]} scale={1.45}><Main o={TIGA[l]} jam={jam} di={l} /></group>
          <Tanda at={[0, 0.16, 1.9]} kuat>{LINGKUNGAN[l].peran}</Tanda>
          <Tanda at={[0, 3.75, 0]}>{LINGKUNGAN[l].nama}</Tanda>
          <Kilau at={[0, 2.2, 0.8]} no={no} r={1.6} s={0.16} />
        </group>
      ))}
    </>
  );
};
