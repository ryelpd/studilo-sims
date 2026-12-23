import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan } from '../three/kertas';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau, mantul } from '../three/efek';
import { Cetak, HURUF, PapanDi, Tokoh, tulis, tulisMuat, useJam, useLuncur, type Jam } from '../three/adegan';
import { titikBagian } from '../three/arus';
import { berdiri, melambai, peragakan } from '../three/gerak';
import { rangkaBaru } from '../three/orang';
import { ANAK_G } from '../three/tokoh';
import type { V3 } from '../three/model';
import { kalimatKenal, kenali, kenalStore } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { BAGIAN, SEMUA_BAGIAN, TERMASUK, eja, type BagianId } from '../../math/tubuh';
import { Garis, PANGGUNG_Y, SentuhTubuh, Titik, bingkaiKertas, kubusHuruf, panggung, useGerak } from './panggung';

/* Module 1: the child on a stage. A touched part shines, does what it can do, and its name is spelled on a card with a line to it. */

const [S, X0, Z0, Y0] = [1.7, -3.1, 0, PANGGUNG_Y];
const BIASA: Bingkai = { w: 13.6, h: 9.4, at: [0.1, 2.45, 0], iso: [0, 4.0, 13] };
const ZOOM: Bingkai = { w: 6.7, h: 3.9, at: [-1.45, 4.12, 0], iso: [0, 2.2, 13] };
const [KW, KH] = [5.7, 3.5];
/** Right hand and fingers of the picture, so that their points lie far apart. */
const SISI = (b: BagianId): 0 | 1 => (b === 'tangan' || b === 'bahu' || b === 'lutut' ? 1 : 0);
const WAJAH = SEMUA_BAGIAN.filter((b) => BAGIAN[b].wajah);

const Huruf: React.FC<{ h: string; f: number; jam: Jam; di: V3; s: number }> = ({ h, f, jam, di, s }) => {
  const g = useRef<THREE.Group>(null);
  const awal = useRef(-1);
  useFrame(() => {
    if (awal.current < 0) awal.current = jam.current;
    const t = jam.current - awal.current - 0.12 - f * 0.085;
    const m = mantul(t);
    g.current!.visible = t > 0;
    g.current!.scale.setScalar(Math.max(0.001, m) * s);
    g.current!.position.set(di[0], di[1] + 0.5 * (1 - Math.min(1, Math.max(0, t) * 5)) ** 2, di[2]);
    g.current!.rotation.z = 0.05 * Math.sin(jam.current * 1.6 + f * 1.3);
  });
  return (
    <group ref={g} visible={false}>
      <Diam n="k1-kubus" b={kubusHuruf} />
      <Cetak w={0.6} h={0.66} p={190} position={[0, 0, 0.135]} deps={[h]} gambar={(c, W, H) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, W, H); tulis(c, h, W / 2, H * 0.55, H * 0.98, W * 0.92, '#26477d', 'center', HURUF.biasa); }} />
    </group>
  );
};
const KartuKata: React.FC<{ jam: Jam; zoom: React.RefObject<number> }> = ({ jam, zoom }) => {
  const { pilih, no } = kenalStore.use((s) => s);
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const q = zoom.current;
    g.current!.position.set(3.75 + (0.62 - 3.75) * q, 0.05 + 3.1 * q, -0.6 + 1.0 * q);
    g.current!.scale.setScalar(1 - 0.56 * q);
  });
  const kata = pilih ? eja(pilih) : [];
  const dua = kata.length > 1;
  const s = Math.min(dua ? 0.98 : 1.13, (KW - 0.45) / (0.8 * Math.max(1, ...kata.map((k) => k.length))));
  return (
    <group ref={g}>
      <Diam n="k1-bingkai" b={bingkaiKertas(KW, KH)} />
      <Cetak w={KW} h={KH} p={190} position={[0, KH / 2 + 0.32, 0.036]} deps={[pilih]} gambar={(c, W, H, P) => {
        c.fillStyle = '#ffffff';
        c.fillRect(0, 0, W, H);
        c.strokeStyle = '#dbe5f1';
        c.lineWidth = 0.02 * P;
        for (let y = 0.62; y < 3.4; y += 0.56) { c.beginPath(); c.moveTo(0.25 * P, y * P); c.lineTo(W - 0.25 * P, y * P); c.stroke(); }
        if (!pilih) {
          tulis(c, 'Tubuhku', W / 2, H * 0.4, 1.35 * P, W * 0.86, '#26477d');
          return tulisMuat(c, 'Ada 12 bagian untuk dikenal.', W / 2, H * 0.74, W * 0.84, 0.9 * P, 0.46 * P, '#4a4740');
        }
        tulis(c, BAGIAN[pilih].contoh.join('  ·  '), W / 2, H - 0.42 * P, 0.44 * P, W * 0.9, '#4a4740');
      }} />
      <group key={`${pilih}-${no}`}>
        {kata.map((k, b) => k.map((h, i) => <Huruf key={`${b}${i}`} h={h} f={i + b * 4} jam={jam} s={s} di={[(i - (k.length - 1) / 2) * 0.8 * s, KH / 2 + 0.32 + (dua ? (b ? -0.24 : 0.78) : 0.32), 0.2]} />))}
      </group>
      <Kilau at={[0, KH / 2 + 0.6, 0.6]} no={pilih ? no : 0} r={2.7} s={0.17} />
    </group>
  );
};
const Isi: React.FC = () => {
  const s = kenalStore.use((v) => v);
  const anak = useUi((v) => v.anak);
  const jam = useJam();
  const r = useMemo(() => rangkaBaru(), []);
  const zoom = useLuncur(s.zoom ? 1 : 0, 3.2);
  const garis = useLuncur(s.pilih ? 1 : 0, 4.5);
  const mulai = useRef({ no: 0, t: 0 });
  const mau = () => {
    if (mulai.current.no !== s.no) mulai.current = { no: s.no, t: jam.current };
    if (s.pilih) return peragakan(s.pilih, jam.current - mulai.current.t);
    return !s.zoom && jam.current < 3.2 ? melambai(jam.current) : berdiri(jam.current);
  };
  const gerak = useGerak(mau, () => `${s.pilih}${s.no}${jam.current < 3.2 && !s.pilih}`);
  const titik = (b: BagianId) => (o: THREE.Vector3) => void titikBagian(r, b, S, Y0, SISI(b), o);
  const ujung = useMemo(() => new THREE.Vector3(), []);
  return (
    <>
      <Hidupkan />
      <Kertas x={X0} z={0.15} w={5.4} d={5.2} />
      <Diam n="k1-panggung" b={panggung(1.85)} position={[X0, 0.03, Z0]} />
      <group position={[0, 0.03, 0]}>
        <Tokoh gaya={ANAK_G[anak]} s={S} y={Y0} r={r} gerak={() => ({ ...gerak(), x: X0, z: Z0, yaw: 0.06 })} nyala={() => (s.pilih ? Object.fromEntries(TERMASUK[s.pilih].map((b) => [b, 1])) : {})} />
        {SEMUA_BAGIAN.map((b) => {
          const w = !!BAGIAN[b].wajah && b !== 'leher';
          return <Titik key={b} di={titik(b)} r={w ? 0.062 : 0.1} k={() => (s.pilih ? 0 : (w ? 1 - 0.35 * zoom.current : BAGIAN[b].wajah ? 1 - 0.55 * zoom.current : 1 - zoom.current) * (s.dikenal.includes(b) ? 0.72 : 1))} warna={s.dikenal.includes(b) ? '#5bb36f' : undefined} />;
        })}
        {s.pilih && <Garis key={s.pilih} dari={(o) => { const q = zoom.current; o.set(3.75 - 2.95 + (0.62 - 1.3 - 0.62) * q, 0.05 + 2.4 + (3.1 + 1.06 - 2.4) * q, -0.5 + 1.0 * q); ujung.copy(o); }} ke={titik(s.pilih)} k={() => garis.current} tebal={0.034 - 0.018 * zoom.current} />}
        <SentuhTubuh r={r} s={S} y={Y0} at={[X0, Y0 + 2.5, 0.1]} w={3.2} h={5.4} bagian={(s.zoom ? WAJAH : SEMUA_BAGIAN).map((b) => [b, SISI(b)])} onKetuk={kenali} />
      </group>
      <KartuKata jam={jam} zoom={zoom} />
      {s.zoom ? <PapanDi at={[-1.45, 2.72, 1.7]} s={0.45} w={11.4} tegak={0.35} judul={kalimatKenal(s).judul} /> : <Papan z={4.8} w={11.6} judul={kalimatKenal(s).judul} />}
    </>
  );
};
export const KenaliScene: React.FC = () => {
  const zoom = kenalStore.use((s) => s.zoom);
  return <Ruang bingkai={zoom ? ZOOM : BIASA}><Isi /></Ruang>;
};
