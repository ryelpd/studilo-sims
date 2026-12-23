import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useLoader } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, ketukan } from '../three/kertas';
import { Diam, sinar } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Cetak, Sentuh, Tokoh, tulis, useJam, useLuncur } from '../three/adegan';
import { berdiri, melambai, sentuh } from '../three/gerak';
import { rangkaBaru } from '../three/orang';
import { ANAK_G } from '../three/tokoh';
import { kotak, part, silinder, type Geo, type V3 } from '../three/model';
import { gerakStore, kalimatGerak, ketuk, lihatGerak } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { KETUK, PER_BAGIAN, TERMASUK, sebut, type BagianId } from '../../math/tubuh';
import { foto } from '../hud/foto';
import { PANGGUNG_Y, panggung, useGerak } from './panggung';

/* Module 3: the child touches one part after the other to the beat. The cards in front show what comes next. */

const BINGKAI: Bingkai = { w: 14.6, h: 9.9, at: [0, 2.2, 0.7], iso: [0, 5.9, 13] };
const [S, Y0] = [1.66, PANGGUNG_Y + 0.03];
const [KW, KH] = [1.42, 1.72];
const xKartu = (i: number) => (i - 3.5) * 1.56;
const rel = (): Geo => [part(kotak(12.9, 0.22, 0.62, 0.07), '#b98146', { p: [0, 0.11, 0] }), part(kotak(12.7, 0.04, 0.16, 0.015), '#7c4e25', { p: [0, 0.215, 0.02] })];
const kartu = (): Geo => [part(kotak(KW, KH, 0.07, 0.035), '#ffffff')];
const lampu = (): Geo => [part(silinder(0.2, 0.24, 0.1, 30), '#a8713c', { p: [0, 0.05, 0] })];

const Kartu: React.FC<{ b: BagianId; i: number; anak: string }> = ({ b, i, anak }) => {
  const main = gerakStore.use((s) => s.main);
  const on = gerakStore.use((s) => s.i === i);
  const k = useLuncur(on && main ? 1 : 0, 9);
  const g = useRef<THREE.Group>(null);
  const x = useRef(xKartu(i));
  const im = useLoader(THREE.ImageLoader, foto(`bg-${b}-${anak}`));
  useFrame((_, dt) => {
    // shuffled cards slide to their new places
    x.current += (xKartu(i) - x.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 7));
    const jauh = Math.min(1, Math.abs(xKartu(i) - x.current) / 1.5);
    g.current!.position.set(x.current, 0.2 + KH / 2 + 0.34 * k.current + 0.5 * jauh, 0.03 + 0.25 * k.current + 0.3 * jauh);
    g.current!.scale.setScalar(1 + 0.12 * k.current);
  });
  return (
    <group ref={g} rotation={[-0.16, 0, 0]}>
      <Diam n="k3-kartu" b={kartu} />
      <Cetak w={KW - 0.05} h={KH - 0.05} p={210} position={[0, 0, 0.038]} deps={[b, anak, on && main, im]} gambar={(c, W, H, P) => {
        c.fillStyle = on && main ? '#fff0b8' : '#ffffff';
        c.fillRect(0, 0, W, H);
        const q = Math.min((W * 0.9) / im.width, (H * 0.7) / im.height);
        c.drawImage(im, W / 2 - (im.width * q) / 2, H * 0.4 - (im.height * q) / 2, im.width * q, im.height * q);
        tulis(c, sebut(b), W / 2, H - 0.23 * P, 0.38 * P, W * 0.92, '#26477d');
      }} />
      <Sentuh w={KW} h={KH} d={0.3} {...ketukan(() => lihatGerak(i))} />
    </group>
  );
};
const Isi: React.FC = () => {
  const s = gerakStore.use((v) => v);
  const anak = useUi((v) => v.anak);
  const jam = useJam();
  const r = useMemo(() => rangkaBaru(), []);
  /** place in the song, in beats; a change of tempo does not make it jump */
  const lagu = useRef({ b: -1.2, lama: -1, main: false });
  const pernah = useRef({ urutan: s.urutan });
  useFrame((_, raw) => {
    const o = lagu.current;
    if (s.main !== o.main) [o.main, o.b, o.lama] = [s.main, -1.2, -1];
    if (!s.main) return;
    o.b += Math.min(raw, 0.1) / KETUK[s.tempo];
    const n = Math.floor(o.b);
    if (n === o.lama || n < 0) return;
    o.lama = n;
    ketuk(Math.floor(n / PER_BAGIAN) % s.urutan.length, n % PER_BAGIAN);
  }, -5);
  // a touched card shows its move for a moment
  const kunciLihat = `${s.i}|${s.urutan.join()}`;
  const lihat = useRef({ kunci: kunciLihat, sampai: 0 });
  useFrame(() => {
    if (lihat.current.kunci !== kunciLihat) lihat.current = { kunci: kunciLihat, sampai: !s.main && pernah.current.urutan === s.urutan ? jam.current + 2.6 : 0 };
    pernah.current.urutan = s.urutan;
  }, -4);
  const b = s.urutan[s.i];
  const sedang = () => (s.main ? lagu.current.b >= 0 : jam.current < lihat.current.sampai);
  const mau = () => {
    const t = jam.current;
    if (sedang()) return sentuh(b, s.main ? ((lagu.current.b % 1) + 1) % 1 : (t * 1.1) % 1);
    if (s.main) { const d = lagu.current.b * Math.PI * 2; return { ...berdiri(t), p: [0, 1.07 + 0.03 * Math.cos(d), 0] as V3 }; }
    return t < 3 ? melambai(t) : berdiri(t);
  };
  const gerak = useGerak(mau, () => (sedang() ? b : s.main ? 'siap' : jam.current < 3 ? 'hai' : 'diam'), s.tempo === 'sedang' ? 5.2 : 3.8);
  const lampuR = useRef<THREE.Group>(null);
  useFrame(() => lampuR.current!.children.forEach((c, i) => {
    const nyala = s.main && s.k === i && lagu.current.b >= 0;
    const m = c.children[1];
    m.scale.setScalar(0.17 * (nyala ? 1.25 - 0.25 * (lagu.current.b % 1) : 0.8));
    (m as THREE.Mesh).material = nyala ? sinar('#ffbf2a', 1.3) : MATI;
  }));
  return (
    <>
      <Hidupkan />
      <Kertas x={0} z={-0.75} w={6.4} d={4.6} />
      <Diam n="k3-panggung" b={panggung(1.9)} position={[0, 0.03, -0.9]} />
      <Tokoh gaya={ANAK_G[anak]} s={S} y={Y0} r={r} gerak={() => ({ ...gerak(), x: 0, z: -0.9 })} nyala={() => (sedang() ? Object.fromEntries(TERMASUK[b].map((x) => [x, 1])) : {})} />
      <group ref={lampuR}>{[0, 1, 2, 3].map((i) => <group key={i} position={[(i - 1.5) * 0.7, 0.42, 0.72 - Math.abs(i - 1.5) ** 2 * 0.09]}><Diam n="k3-lampu" b={lampu} scale={0.75} /><mesh position={[0, 0.13, 0]} material={MATI}><sphereGeometry args={[1, 20, 14]} /></mesh></group>)}</group>
      <group position={[0, 0.02, 3.0]}><Diam n="k3-rel" b={rel} />{s.urutan.map((x, i) => <Kartu key={x} b={x} i={i} anak={anak} />)}</group>
      <Kilau at={[0, 3.6, 0.4]} no={s.main && s.k === 0 ? s.i + 1 + (s.i % 2) * 20 : 0} r={2.4} s={0.13} />
      <Papan z={5.35} w={11} judul={kalimatGerak(s).judul} />
    </>
  );
};
const MATI = new THREE.MeshStandardMaterial({ color: '#efe3c8', roughness: 0.5 });
export const GerakScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
