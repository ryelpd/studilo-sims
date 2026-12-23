import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, ketukan } from '../three/kertas';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Benda, useBawa, type Tempat } from '../three/bawa';
import { Cetak, Sentuh, Tokoh, tulis, useJam } from '../three/adegan';
import { titikBagian } from '../three/arus';
import { berdiri } from '../three/gerak';
import { rangkaBaru } from '../three/orang';
import { ANAK_G } from '../three/tokoh';
import { kotak, part, type Geo, type V3 } from '../three/model';
import { kalimatPoster, ketukKotak, pilihKartu, posterStore, tempelkan } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { BAGIAN, POSTER, TERMASUK, kartuPoster, labelPoster, type BagianId, type PosterId } from '../../math/tubuh';
import { Garis, bingkaiKertas } from './panggung';
import { PAPAN, nampan } from './cetakan';

/* Module 4: a standing poster with the child in front of it. Name cards click into the frames whose line points to that part. */

const BINGKAI: Bingkai = { w: 14.2, h: 10.5, at: [0, 2.25, 0.9], iso: [0, 5.7, 13] };
const { w: PW, h: PH, z: PZ } = PAPAN;
const [SW, SH] = [2.45, 0.82];
const letak = (p: PosterId, b: BagianId): { p: V3; kiri: boolean } => {
  const { kiri, kanan } = POSTER[p];
  const k = kiri.includes(b);
  const deret = k ? kiri : kanan;
  const jarak = deret.length === 4 ? 1.22 : 1.5;
  return { p: [(k ? -1 : 1) * (PW / 2 - 0.38 - SW / 2), 0.32 + (PH - 1.0) / 2 + ((deret.length - 1) / 2 - deret.indexOf(b)) * jarak, PZ + 0.1], kiri: k };
};
const kartu = (): Geo => [part(kotak(SW - 0.08, SH - 0.08, 0.08, 0.035), '#ffffff')];
const rak = (): Geo => [part(kotak(10.7, 0.2, 0.5, 0.06), '#b98146', { p: [0, 0.1, 0] }), part(kotak(10.5, 0.03, 0.14, 0.012), '#7c4e25', { p: [0, 0.195, 0.02] })];
const birai = (): Geo => [part(kotak(5.0, 0.62, 0.9, 0.09), (v) => (v.y > 0.28 ? '#efc684' : '#cb9557')), part(kotak(4.7, 0.3, 0.02, 0.008), '#fffaf0', { p: [0, 0, 0.45] })];
const NamaKartu: React.FC<{ b: BagianId; pilih: boolean }> = ({ b, pilih }) => (
  <group>
    <Diam n="k4-kartu" b={kartu} />
    <Cetak w={SW - 0.12} h={SH - 0.12} p={230} position={[0, 0, 0.043]} deps={[b, pilih]} gambar={(g, W, H) => { g.fillStyle = pilih ? '#fff0b8' : '#ffffff'; g.fillRect(0, 0, W, H); tulis(g, BAGIAN[b].nama, W / 2, H * 0.56, H * 0.74, W * 0.92, '#26477d'); }} />
  </group>
);
const Isi: React.FC<{ p: PosterId }> = ({ p }) => {
  const s = posterStore.use((v) => v);
  const isi = s.isi[p];
  const anak = useUi((v) => v.anak);
  const jam = useJam();
  const r = useMemo(() => rangkaBaru(), []);
  const wajah = p === 'wajah';
  // the face is the same child, larger, standing behind a ledge that hides the rest
  const [S, Y, Z] = wajah ? [3.05, -3.95, 0.35] : [1.56, 0.5, 0.2];
  const potong = useMemo(() => (wajah ? [new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.62)] : undefined), [wajah]);
  const label = labelPoster(p);
  const urut = useMemo(() => kartuPoster(p), [p]);
  const baki = (b: BagianId): V3 => { const i = urut.indexOf(b); const n = Math.ceil(urut.length / 2); const baris = i < n ? 0 : 1; return [((i % n) - (n - 1) / 2) * 2.62, baris ? 0.6 : 0.74, baris ? 3.65 : 2.3]; };
  const tempat = useMemo<Tempat[]>(() => labelPoster(p).map((b) => { const q = letak(p, b).p; return { id: b, p: [q[0], q[1] - 0.4, q[2] + 0.25] }; }), [p]);
  const b = useBawa(tempat, [0, 2.6, 0.9], (id) => (isi.includes(id as BagianId) ? ketukKotak(id as BagianId) : pilihKartu(id as BagianId)), (id, ke) => (isi.includes(id as BagianId) ? undefined : tempelkan(id as BagianId, ke as BagianId | null)), 78);
  const g = useRef<THREE.Group>(null);
  useEffect(() => { nampan.isi = g.current; return () => void (nampan.isi = null); }, []);
  // the part shines for a moment when its name clicks in
  const kena = useRef({ no: s.no, t: -9 });
  const terang = () => {
    if (kena.current.no !== s.no) kena.current = { no: s.no, t: jam.current };
    return s.akhir && isi.includes(s.akhir) && jam.current - kena.current.t < 1.7 ? Object.fromEntries(TERMASUK[s.akhir].map((x) => [x, 0.8])) : {};
  };
  const pa = s.akhir ? letak(p, s.akhir).p : ([0, 0, 0] as V3);
  return (
    <>
      <Hidupkan />
      <group position={[0, 0, PZ]}>
        <Diam n="k4-papan" b={bingkaiKertas(PW, PH)} />
        <Cetak w={PW} h={PH} p={180} position={[0, PH / 2 + 0.32, 0.036]} deps={[p]} gambar={(c, W, H, P) => {
          c.fillStyle = '#ffffff';
          c.fillRect(0, 0, W, H);
          c.fillStyle = '#e6eef8';
          c.beginPath();
          c.roundRect(W / 2 - 2.35 * P, 1.02 * P, 4.7 * P, H - 1.24 * P, 0.3 * P);
          c.fill();
          tulis(c, POSTER[p].judul, W / 2, 0.58 * P, 0.78 * P, W * 0.8, '#222120');
          c.setLineDash([0.12 * P, 0.1 * P]);
          c.lineWidth = 0.035 * P;
          c.strokeStyle = '#7f98bd';
          labelPoster(p).forEach((x) => { const q = letak(p, x).p; c.beginPath(); c.roundRect(W / 2 + (q[0] - SW / 2) * P, H - (q[1] - 0.32 + SH / 2) * P, SW * P, SH * P, 0.1 * P); c.stroke(); });
        }} />
      </group>
      {wajah ? <Diam n="k4-birai" b={birai} position={[0, 0.7, 0.85]} /> : <Diam n="k4-alas" b={() => [part(kotak(3.1, 0.5, 1.7, 0.1), (v) => (v.y > 0.22 ? '#fbf8f0' : '#d9a55c'))]} position={[0, 0.25, 0.2]} />}
      <Tokoh key={p} gaya={ANAK_G[anak]} s={S} y={Y} r={r} potongan={potong} gerak={() => ({ ...berdiri(jam.current), x: 0, z: Z })} nyala={terang} />
      {label.map((x) => {
        const { p: q, kiri } = letak(p, x);
        const ada = isi.includes(x);
        return (
          <React.Fragment key={x}>
            <Garis dari={(o) => o.set(q[0] + (kiri ? 1 : -1) * (SW / 2), q[1], q[2])} ke={(o) => titikBagian(r, x, S, Y, kiri ? 1 : 0, o)} warna={ada ? '#2f8f57' : '#26477d'} tebal={0.024} />
            <Sentuh w={SW + 0.2} h={SH + 0.25} d={0.1} position={[q[0], q[1], q[2] - 0.04]} {...ketukan(() => ketukKotak(x))} />
          </React.Fragment>
        );
      })}
      <Kertas x={0} z={3.0} w={11.6} d={2.7} />
      <group ref={g}>
        <Diam n="k4-rak" b={rak} position={[0, 0.15, 2.3]} /><Diam n="k4-rak" b={rak} position={[0, 0.02, 3.65]} />
        {urut.filter((x) => !isi.includes(x)).map((x) => <Benda key={`${p}${x}`} id={x} b={b} ke={baki(x)} pilih={s.pilih === x} kotak={[SW + 0.12, SH + 0.2, 0.4]} tinggi={0}><group rotation={[-0.2, 0, 0]}><NamaKartu b={x} pilih={s.pilih === x} /></group></Benda>)}
      </group>
      {isi.map((x) => <Benda key={`${p}${x}`} id={x} b={b} ke={letak(p, x).p} dari={x === s.akhir ? baki(x) : undefined} kaku tinggi={0}><NamaKartu b={x} pilih={false} /></Benda>)}
      <Kilau at={[pa[0], pa[1], pa[2] + 0.5]} no={s.akhir ? s.no : 0} r={1.5} s={0.14} />
      <Papan z={5.75} w={11.6} {...kalimatPoster(s, p)} />
    </>
  );
};
export const PosterScene: React.FC = () => {
  const p = useUi((s) => s.sub.poster) as PosterId;
  return <Ruang bingkai={BINGKAI}><Isi key={p} p={p} /></Ruang>;
};
