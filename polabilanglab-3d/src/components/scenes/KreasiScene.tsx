import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, ketukan } from '../three/kertas';
import { Hidupkan } from '../three/efek';
import { Diam } from '../three/alat';
import { Cetak, Sentuh, tulis, useLuncur } from '../three/adegan';
import { kotak, part } from '../three/model';
import { kalimatKreasi, kreasiStore, langkahKreasi, sukuKreasi, tutupSuku } from '../../store/labStore';
import { N_KREASI, tata } from '../../math/pola';
import { Alas, Busur, Kumpulan, RAK, Rak, Rel, Seratus, TidakDifoto, Ubin, jenisBusur } from './peraga';

/* Module 4: one own pattern, twice: things in cabinets behind, numbers in front. */

const BINGKAI: Bingkai = { w: 14.4, h: 11.3, at: [0, 3.2, 0.5], iso: [0, 5.0, 13] };
const DENGAN_PAPAN: Bingkai = { w: 14.4, h: 11, at: [0, 3.4, 0.4], iso: [0, 4.4, 13] };
const [PITCH, ALAS, RZ, UZ, RH, SU] = [2.8, 1.75, -1.7, 2.7, 0.32, 0.92];
const x = (i: number) => (i - (N_KREASI - 1) / 2) * PITCH;

const lembar = () => [part(kotak(RAK.w + 0.3, RAK.h + 0.2, 0.05, 0.02), '#fbfaf6', { p: [0, -(RAK.h + 0.2) / 2, 0] })];
/** Sheet of paper that rolls down in front of a cabinet. */
const Tirai: React.FC<{ turun: boolean }> = ({ turun }) => {
  const g = useRef<THREE.Group>(null);
  const t = useLuncur(turun ? 1 : 0, 6);
  useFrame(() => {
    g.current!.visible = t.current > 0.01;
    g.current!.scale.y = Math.max(0.01, t.current);
    g.current!.rotation.x = (1 - t.current) * -0.5;
  });
  return (
    <group ref={g} position={[0, RAK.h + 0.1, RAK.d / 2 + 0.12]} visible={false}>
      <Diam n="tirai" b={lembar} />
      <Cetak w={1.8} h={2.2} p={150} position={[0, -(RAK.h + 0.2) / 2, 0.03]} deps={[]} gambar={(q, W, H) => { q.fillStyle = '#fbfaf6'; q.fillRect(0, 0, W, H); tulis(q, '?', W / 2, H * 0.54, H * 0.8, W, '#8456c4'); }} />
    </group>
  );
};
const Susut: React.FC<{ tampil: boolean; children: React.ReactNode }> = ({ tampil, children }) => {
  const g = useRef<THREE.Group>(null);
  const t = useLuncur(tampil ? 1 : 0, 6);
  useFrame(() => {
    g.current!.visible = t.current > 0.01;
    g.current!.scale.setScalar(Math.max(0.01, t.current));
  });
  return <group ref={g}>{children}</group>;
};
export const KreasiScene: React.FC = () => {
  const s = kreasiStore.use((v) => v);
  const l = langkahKreasi(s);
  const isi = sukuKreasi(s);
  const t = useMemo(() => tata(s.mulai, l, Math.max(...isi)), [s.mulai, l]); // eslint-disable-line
  return (
    <Ruang bingkai={s.papan ? DENGAN_PAPAN : BINGKAI}>
      <Hidupkan />
      <Seratus tampil={s.papan} at={[0, 0, -2.6]} h={1.5} suku={isi.map((v, i) => (s.tutup.includes(i) ? null : v))} langkah={l} />
      <Susut tampil={!s.papan}>
        {isi.map((n, i) => (
          <group key={i} position={[x(i), 0, RZ]}>
            <Alas h={ALAS} lh={0.6} teks={`Gambar ${i + 1}`} />
            <group position={[0, ALAS + 0.13, 0]}>
              <Rak baris={t.baris} />
              <Kumpulan benda={s.benda} t={t} n={n} lalu={i ? isi[i - 1] : null} lensa={s.lensa && !s.tutup.includes(i) && !s.tutup.includes(i - 1)} />
              <Tirai turun={s.tutup.includes(i)} />
              {!s.papan && <Sentuh w={RAK.w + 0.3} h={RAK.h + 0.3} d={0.05} position={[0, RAK.h / 2, RAK.d / 2 + 0.25]} {...ketukan(() => tutupSuku(i))} />}
            </group>
          </group>
        ))}
      </Susut>
      <TidakDifoto>
        <Rel w={14.1} h={RH} d={0.9} at={[0, 0, UZ]} />
        {isi.map((n, i) => {
          const sembunyi = s.tutup.includes(i);
          return <group key={i} position={[x(i), RH - 0.04, UZ]} scale={SU} {...ketukan(() => tutupSuku(i))}><Ubin teks={sembunyi ? '?' : String(n)} rupa={sembunyi ? 'ungu' : 'kayu'} /></group>;
        })}
        {isi.slice(1).map((_, i) => <Busur key={i} x0={x(i) + 0.2} x1={x(i + 1) - 0.2} y={RH + 1.46 * SU + 0.08} z={UZ} h={0.52} s={0.86} d={l} jenis={jenisBusur(l, l)} tampil={s.lensa && !s.tutup.includes(i) && !s.tutup.includes(i + 1)} />)}
        <Papan z={5.2} w={12.4} {...kalimatKreasi(s)} />
      </TidakDifoto>
      <Kertas x={0} z={2.0} w={13.6} d={4.0} />
    </Ruang>
  );
};
