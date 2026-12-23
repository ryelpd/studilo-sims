import React, { useMemo } from 'react';
import { Ruang, type Bingkai } from '../three/Ruang';
import { KartuPecah, Kertas, Papan } from '../three/kertas';
import { Hangat, PIRING_Y, Piring, type Rupa } from '../three/makanan';
import { Irisan } from '../three/potongan';
import type { V3 } from '../three/model';
import { BENDA, garisPotong, potong } from '../../math/pecahan';
import { kalimat4, mendarat4, useBanding } from '../../store/labStore';

/* Modul 4: a half and a quarter of the same whole; the quarters are laid on the half. */

const BINGKAI: Bingkai = { w: 15.2, h: 10.2, at: [0, 0.5, 0.35], iso: [0, 1.12, 1], samping: { w: 12, at: [0, 0.8, 0] } };
const [X, Z] = [3.75, -1.3];

const Isi: React.FC = () => {
  const s = useBanding((v) => v);
  const b = s.benda;
  const dua = useMemo(() => potong(b, garisPotong(b, 'tegak', 2)), [b]);
  const empat = useMemo(() => potong(b, garisPotong(b, 'tegak', 4)), [b]);
  const kiri: V3 = [-X, PIRING_Y, Z];
  const kanan: V3 = [X, PIRING_Y, Z];
  const atas: V3 = [-X, PIRING_Y + BENDA[b].tinggi + 0.02, Z];
  // the two quarters that together make the left half; the one nearest to the child goes first
  const per = empat.filter((q) => q.id.startsWith(dua[0].id)).sort((p, q) => q.pusat[1] - p.pusat[1]);
  const sudah = s.atas - (s.terbang ? 1 : 0);
  const pas = sudah === 2;
  const rupa = (i: number): Rupa => (pas ? 'hijau' : i < s.atas ? 'tembus' : i === 0 ? 'padat' : 'hantu');
  return (
    <>
      <Kertas z={-0.7} w={16.6} d={9.6} />
      <Papan z={5.7} w={13} judul={kalimat4(s).judul} />
      {[kiri, kanan].map((p, i) => <group key={i} position={[p[0], 0, p[2]]}><Piring R={3.3} warna={i ? '#d98f6c' : '#5f8fc9'} /></group>)}
      <Irisan key={`${b}setengah`} b={b} p={dua[0]} at={kiri} rupa={pas ? 'hijau' : 'padat'} />
      <Irisan key={`${b}kosong`} b={b} p={dua[1]} at={kiri} rupa="hantu" />
      {empat.filter((q) => !per.includes(q)).map((q) => <Irisan key={b + q.id} b={b} p={q} at={kanan} rupa="hantu" />)}
      {per.map((q, i) => (
        <React.Fragment key={b + q.id}>
          <Irisan b={b} p={q} at={i < s.atas ? atas : kanan} rupa={rupa(i)} onTiba={s.terbang && i === s.atas - 1 ? mendarat4 : undefined} />
          {i < s.atas && <Irisan b={b} p={q} at={kanan} rupa="hantu" />}
        </React.Fragment>
      ))}
      <KartuPecah at={[-X, 0.04, 3.6]} n={2} nyala={pas ? '#e3f5e8' : '#ffffff'} />
      <KartuPecah at={[0, 0.04, 3.5]} tanda={pas ? '=' : '>'} ada={sudah > 0} nyala={pas ? '#e3f5e8' : '#fff6d8'} />
      <KartuPecah at={[pas ? X - 0.82 : X, 0.04, 3.6]} n={4} s={pas ? 0.98 : 1} nyala={pas ? '#e3f5e8' : '#ffffff'} />
      <KartuPecah at={[X + 0.82, 0.04, 3.6]} n={4} ada={pas} nyala="#e3f5e8" />
    </>
  );
};
export const BandingScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /><Hangat /></Ruang>;
