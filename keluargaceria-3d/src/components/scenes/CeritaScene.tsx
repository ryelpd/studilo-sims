import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, ketukan } from '../three/kertas';
import { Benda, useBawa } from '../three/bawa';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau, mantul } from '../three/efek';
import { Cetak, HURUF, PapanDi, Pegang, Sentuh, Tokoh, tanganDi, tulis, tulisMuat, useJam, type Jam, type Tempatan } from '../three/adegan';
import { STIKER_B } from '../three/benda';
import { bolaMain, kompres, selimut, tanaman } from '../three/rumah';
import { boneka, buku, kursi, meja, ranjang, sayur } from '../three/perabot';
import { bunga, pagar, pohon } from '../three/taman';
import { AVATAR_G, KELUARGA_G, UKURAN, kedip, santai, melambai } from '../three/tokoh';
import { batang, bola, kotak, part, pindah, putar, silinder, type Geo, type V3 } from '../three/model';
import { jalan, rangkaBaru, type Gaya, type Pose, type Rangka } from '../three/orang';
import { Hati, berlututPeluk, bolaDi, tangkap } from './RumahScene';
import { ceritaStore, kalimatCerita, kartuStore, keLangkah, pakaiGambar, perbesar } from '../../store/labStore';
import { foto } from '../hud/panels';
import { ANGGOTA, MOMEN, RASA, SEMUA_ANGGOTA, SEMUA_MOMEN, SEMUA_RASA, kalimatPanel, type AnggotaId, type MomenId, type Panel, type RasaId } from '../../math/keluarga';

/* Module 4: a comic of three pop-up panels. People stand in them; pictures from the tray decide who, what and how it felt. */

export const PANEL_X: Record<Panel, number> = { 1: -4.4, 2: 0, 3: 4.4 };
export const [LEBAR, TINGGI] = [4.16, 3.5];
/** the comic stands on a wooden step, so that the tray in front never hides its words */
export const DASAR = 1.25;
export const Z = -2.6;
const BIASA: Bingkai = { w: 13.9, h: 11.2, at: [0, 1.75, 0], iso: [0, 5.4, 13] };
const PENTAS: Bingkai = { w: 13.7, h: 6.6, at: [0, 2.4, -1.2], iso: [0, 3.8, 13] };
const besarnya = (p: Panel): Bingkai => ({ w: 5.0, h: 5.5, at: [PANEL_X[p], 2.45, -1.5], iso: [0, 3.8, 13] });
const WARNA: Record<Panel, string> = { 1: '#93b1cc', 2: '#a3c39a', 3: '#dfbf73' };

/* ------------------------------------------------- who stands where */
type Siapa = AnggotaId | 'aku';
const S = 1.3;
const Pelaku: React.FC<{ siapa: Siapa; jam: Jam; gerak: (t: number) => Tempatan; r?: Rangka; gaya?: Partial<Gaya> }> = ({ siapa, jam, gerak, r, gaya }) => {
  const avatar = kartuStore.use((s) => s.avatar);
  return <Tokoh gaya={{ ...(siapa === 'aku' ? AVATAR_G[avatar] : KELUARGA_G[siapa]), ...gaya }} s={UKURAN[siapa]} r={r} gerak={() => gerak(jam.current)} />;
};
const besar = (a: Siapa) => UKURAN[a] > 0.6;
/** The tallest is the best helper. */
const urut = (a: AnggotaId[]) => [...a].sort((x, y) => UKURAN[y] - UKURAN[x]);
const tepuk = (t: number, f = 0): Pose => { const a = 0.1 + 0.12 * Math.abs(Math.sin(t * 5 + f)); return { ...santai(t, f), tangan: [[a, 1.6, 0.46], [-a, 1.6, 0.46]], siku: [[1, -0.6, 0], [-1, -0.6, 0]], raut: 'senang' }; };
const rangkul = (t: number, f = 0): Pose => ({ ...santai(t, f), miring: 0.04 * Math.sin(t * 1.5 + f), tangan: [[0.52, 1.36, 0.42], [-0.52, 1.36, 0.42]], siku: [[1, -0.6, 0], [-1, -0.6, 0]], tunduk: 0.08, raut: 'senang', mata: kedip(t + f) });

const Bersama: React.FC<{ a: AnggotaId[]; jam: Jam }> = ({ a, jam }) => {
  const u = urut(a);
  // tallest in the middle, behind the child
  const d: V3[] = u.length === 1 ? [[-0.42, 0, -0.1]] : u.length === 2 ? [[-0.78, 0, -0.15], [0.78, 0, -0.15]] : [[0, 0, -0.62], [-1.05, 0, -0.1], [1.05, 0, -0.1]];
  return (
    <>
      <Pelaku siapa="aku" jam={jam} gerak={(t) => ({ ...melambai(t), x: u.length === 1 ? 0.5 : 0, z: 0.36 })} />
      {u.map((x, i) => <Pelaku key={x} siapa={x} jam={jam} gerak={(t) => ({ ...(i === 0 ? rangkul(t) : i === 1 ? santai(t, 1) : melambai(t, 2)), raut: 'senang', mata: kedip(t + i), x: d[i][0], z: d[i][2], yaw: -d[i][0] * 0.22 })} />)}
      <Hati at={[0, 1.95, 0.1]} jam={jam} />
    </>
  );
};
const duduk = (t: number, y: number, o: Partial<Pose>): Pose => ({ p: [0, y, 0], duduk: true, condong: 0.08, kaki: [[0.15, 0.14, 0.48], [-0.15, 0.14, 0.48]], mata: kedip(t), raut: 'senang', ...o });
const Belajar: React.FC<{ a: AnggotaId[]; jam: Jam }> = ({ a, jam }) => {
  const u = urut(a);
  const x: number[] = [-0.78, 0.86, 0.05];
  return (
    <>
      <Diam n="belajar" b={() => [...pindah(meja(1.7, 0.62, 0.6), { p: [0, 0, 0.42] }), ...pindah(kursi('#4a90e2'), { p: [0, 0, -0.28] }), ...pindah(buku(), { p: [-0.02, 0.63, 0.46], s: 0.82 }), ...pindah([part(silinder(0.07, 0.07, 0.17, 20), '#e8654f', { p: [0, 0.085, 0] }), ...[0, 1, 2].flatMap((i) => batang([0, 0.05, 0], [(i - 1) * 0.05, 0.29, 0.01 * i], 0.012, ['#ffd23f', '#5aa469', '#4a90e2'][i]))], { p: [0.62, 0.63, 0.32] })]} />
      <Pelaku siapa="aku" jam={jam} gerak={(t) => ({ ...duduk(t, 0.88, { tangan: [[0.26, 1.34, 0.86], [-0.2 + 0.03 * Math.sin(t * 6), 1.36, 0.9 + 0.02 * Math.sin(t * 9)]], siku: [[1, -0.6, -0.1], [-1, -0.6, -0.1]], tunduk: 0.22, condong: 0.16 }), x: 0, z: -0.24 })} />
      {u.map((s, i) => {
        const k = x[i];
        const h = 0.98 / UKURAN[s];
        const jauh: V3 = [-Math.sign(k) * 0.18, h, 0.78];
        return <Pelaku key={s} siapa={s} jam={jam} gerak={(t) => ({ ...santai(t, i), ...(i < 2 ? { condong: 0.18, tangan: (k < 0 ? [[0.12 + 0.03 * Math.sin(t * 2.4), h, 0.8], [-0.36, 1.12, 0.24]] : [[0.36, 1.12, 0.24], [jauh[0], h, 0.78 + 0.03 * Math.sin(t * 2.4)]]) as [V3, V3], tunduk: 0.12 } : { tunduk: 0.1 }), raut: 'senang', mata: kedip(t + i), x: k, z: i < 2 ? 0.0 : -0.62, yaw: i < 2 ? -Math.sign(k) * 0.75 : 0 })} />;
      })}
    </>
  );
};
const [A, B, C] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const Main: React.FC<{ a: AnggotaId[]; jam: Jam }> = ({ a, jam }) => {
  const [r, q] = useMemo(() => [rangkaBaru(), rangkaBaru()], []);
  const u = urut(a);
  return (
    <>
      <Pelaku siapa="aku" r={r} jam={jam} gerak={(t) => ({ ...tangkap(t, 0), x: -1.05, z: 0.32, yaw: 1.25 })} />
      <Pelaku siapa={u[0]} r={q} jam={jam} gerak={(t) => ({ ...tangkap(t, 1), x: 1.05, z: 0.32, yaw: -1.25 })} />
      {u.slice(1).map((s, i) => <Pelaku key={s} siapa={s} jam={jam} gerak={(t) => ({ ...tepuk(t, i), x: u.length === 2 ? 0 : i ? 0.42 : -0.42, z: -0.55 })} />)}
      <Pegang n="bolamain" b={bolaMain} di={(o) => {
        const di = (x: Rangka, s: number, out: THREE.Vector3) => { tanganDi(x, 0, s, 0, out).add(tanganDi(x, 1, s, 0, C)).multiplyScalar(0.5); out.y += 0.1; };
        di(r, UKURAN.aku, A);
        di(q, UKURAN[u[0]], B);
        bolaDi(jam.current, A, B, o.position, 0.6);
        o.rotation.x = jam.current * 3;
      }} />
    </>
  );
};
const Peluk: React.FC<{ a: AnggotaId[]; jam: Jam }> = ({ a, jam }) => {
  const u = urut(a);
  // grown-ups kneel; a brother or sister hugs standing
  const peluk = (s: AnggotaId, k: number, t: number, i: number): Tempatan => ({ ...(besar(s) ? berlututPeluk(t, i) : { ...santai(t, i), tangan: [[0.24, 1.5, 0.62], [-0.24, 1.34, 0.62]] as [V3, V3], siku: [[1, -0.35, 0.1], [-1, -0.35, 0.1]] as [V3, V3], raut: 'senang' as const }), x: k * (besar(s) ? 0.66 : 0.54), z: 0.16, yaw: -k * 1.05 });
  return (
    <>
      <Pelaku siapa="aku" jam={jam} gerak={(t) => ({ ...santai(t), miring: 0.04 * Math.sin(t * 1.5), tangan: [[0.6, 1.5, 0.18], [-0.6, 1.5, 0.18]], siku: [[0.6, -1, 0.2], [-0.6, -1, 0.2]], raut: 'senang', mata: kedip(t) * 0.6, x: 0, z: 0.3 })} />
      {u.map((s, i) => <Pelaku key={s} siapa={s} jam={jam} gerak={(t) => (u.length === 3 && i === 0 ? { ...rangkul(t), x: 0, z: -0.3 } : peluk(s, i === u.length - 1 ? -1 : 1, t, i))} />)}
      <Hati at={[0, 1.9, 0.2]} jam={jam} n={4} />
    </>
  );
};
const Masak: React.FC<{ a: AnggotaId[]; jam: Jam }> = ({ a, jam }) => {
  const [r, q] = useMemo(() => [rangkaBaru(), rangkaBaru()], []);
  const u = urut(a);
  const x = u.length === 1 ? [0.62] : u.length === 2 ? [0.82, -0.86] : [0.12, -1.0, 1.05];
  const aku = u.length === 1 ? -0.55 : u.length === 2 ? -0.02 : 0.05;
  return (
    <>
      <Diam n="masak" b={() => [part(kotak(2.7, 0.52, 0.6, 0.05), '#fffaf0', { p: [0, 0.27, 0.5] }), part(kotak(2.8, 0.07, 0.7, 0.02), '#b07c43', { p: [0, 0.56, 0.5] }), ...[-0.88, 0, 0.88].map((p) => part(kotak(0.76, 0.38, 0.03, 0.02), '#dcefe0', { p: [p, 0.28, 0.805] })), ...pindah([part(kotak(0.46, 0.035, 0.3, 0.015), '#d9a765'), ...pindah(sayur(), { p: [0.02, 0.02, 0], s: 1.1 })], { p: [-1.02, 0.615, 0.5] }), ...[0, 1, 2].map((i) => part(bola(14, 10), ['#e8453c', '#e8453c', '#f28b30'][i], { p: [1.12 + (i % 2) * 0.13, 0.65, 0.44 + i * 0.09], s: 0.068 }))]} />
      <Diam n="panci" b={() => [part(putar([[0, 0], [0.2, 0], [0.25, 0.04], [0.26, 0.2], [0.24, 0.2], [0.23, 0.06], [0, 0.05]], 36), '#e8654f'), part(silinder(0.235, 0.235, 0.02, 32), '#ffcf6b', { p: [0, 0.15, 0] }), ...[0, 1, 2, 3, 4].map((i) => part(bola(10, 8), ['#6cb84c', '#f28b30'][i % 2], { p: [Math.cos(i * 1.3) * 0.14, 0.165, Math.sin(i * 1.3) * 0.14], s: 0.036 }))]} position={[aku + 0.02, 0.595, 0.52]} />
      <Pelaku siapa="aku" r={r} jam={jam} gaya={{ celemek: '#ffd86b' }} gerak={(t) => ({ ...santai(t), p: [0, 1.26, 0], kaki: [[0.16, 0.32, 0], [-0.16, 0.32, 0]], condong: 0.1, tangan: [[0.36, 1.32, 0.52], [-0.06 + 0.1 * Math.cos(t * 3), 1.86, 0.62 + 0.09 * Math.sin(t * 3)]], siku: [[1, -0.5, -0.1], [-1, -0.4, 0]], tunduk: 0.18, raut: 'senang', x: aku, z: 0.02 })} />
      <Diam n="bangku" b={() => [part(kotak(0.52, 0.11, 0.42, 0.04), '#d9774f', { p: [0, 0.05, 0] })]} position={[aku, 0, 0.04]} />
      <Pegang n="sendok" b={() => [...batang([0, 0, 0], [0, -0.52, 0], 0.017, '#c58a4a'), part(bola(12, 8), '#c58a4a', { p: [0, -0.54, 0], s: [0.05, 0.065, 0.028] })]} di={(o) => { tanganDi(r, 1, UKURAN.aku, 0, o.position); o.position.y += 0.08; o.rotation.set(0.25 * Math.sin(jam.current * 3), 0, 0.25 * Math.cos(jam.current * 3)); }} />
      {u.map((s, i) => <Pelaku key={s} siapa={s} r={i ? undefined : q} jam={jam} gaya={{ celemek: ['#e8f0e4', '#f7c9d6', '#cfe3f7'][i] }} gerak={(t) => { const h = 0.78 / UKURAN[s]; const pot = i === 1; return { ...santai(t, i), condong: 0.1, tangan: i === 0 && u.length === 3 ? tepuk(t).tangan : [[0.26, h, 0.62], [-0.22, h + (pot ? 0.07 * Math.abs(Math.sin(t * 5)) : 0.02 * Math.sin(t * 2)), 0.62]], siku: [[1, -0.6, -0.1], [-1, -0.6, -0.1]], tunduk: 0.16, toleh: u.length === 1 ? 0.3 : 0, raut: 'senang', mata: kedip(t + i), x: x[i], z: i === 0 && u.length === 3 ? -0.55 : -0.06, yaw: -Math.sign(x[i]) * 0.15 }; }} />)}
    </>
  );
};
const [M, Q, SX] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(1, 0, 0)];
const Rawat: React.FC<{ a: AnggotaId[]; jam: Jam }> = ({ a, jam }) => {
  const r = useMemo(() => rangkaBaru(), []);
  const u = urut(a);
  // behind the bed and at its foot, so that nobody hides the child
  const di: Array<[x: number, z: number, yaw: number]> = u.length === 1 ? [[0.02, -0.66, -0.4]] : [[-0.05, -0.68, -0.4], [1.12, 0.05, -1.35], [0.66, -0.7, -0.5]];
  return (
    <>
      <group position={[-0.32, 0, -0.02]}>
        <Diam n="ranjang" b={() => ranjang(true)} />
        <group position={[0.02, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <Pelaku siapa="aku" r={r} jam={jam} gerak={(t) => ({ x: 0, z: 0, p: [0, 1.24 + 0.012 * Math.sin(t * 1.7), 0], rebah: true, tangan: [[0.36, 1.1, -0.04], [-0.36, 1.1, -0.04]], tunduk: 0.3, toleh: -0.75, mata: kedip(t) * 0.75, raut: 'senang' })} />
        </group>
        <Pegang n="selimut" b={selimut} di={(o) => { o.position.set(0.04, 0.46, 0); o.scale.set(1, 1 + 0.05 * Math.sin(jam.current * 1.7), 1); }} />
        <Pegang n="kompres" b={kompres} di={(o) => { A.set(0, 0.24, 0.36).applyMatrix4(r.kepala).multiplyScalar(UKURAN.aku); o.position.set(A.z + 0.02, A.y, -A.x); o.quaternion.setFromRotationMatrix(M.makeRotationY(Math.PI / 2).multiply(r.kepala)).multiply(Q.setFromAxisAngle(SX, 0.95)); }} />
      </group>
      {u.map((s, i) => <Pelaku key={s} siapa={s} jam={jam} gerak={(t) => { const h = 0.78 / UKURAN[s]; return { ...santai(t, i), condong: i === 0 ? 0.2 : 0.12, tangan: i === 0 ? [[0.3, h + 0.05 * Math.sin(t * 2), 0.6], [-0.3, h, 0.6]] : [[0.24, 1.36, 0.42], [-0.24, 1.36, 0.42]], siku: [[1, -0.5, -0.1], [-1, -0.5, -0.1]], tunduk: 0.2, raut: 'senang', mata: kedip(t + i), x: di[i][0], z: di[i][1], yaw: di[i][2] }; }} />)}
      <Hati at={[-0.75, 1.35, 0.2]} jam={jam} n={2} s={0.14} />
    </>
  );
};
const LAJU = 0.55;
const Jalan: React.FC<{ a: AnggotaId[]; jam: Jam }> = ({ a, jam }) => {
  const g = useRef<THREE.Group>(null);
  // the park glides past behind them
  useFrame(() => g.current?.children.forEach((c, i) => {
    const n = g.current!.children.length;
    const u = (((i / n - (jam.current * LAJU) / 3.4) % 1) + 1) % 1;
    c.position.x = (u - 0.5) * 2.5;
    c.scale.setScalar(Math.max(0.001, THREE.MathUtils.smoothstep(u, 0, 0.1) * (1 - THREE.MathUtils.smoothstep(u, 0.9, 1))));
  }));
  const barisan: Siapa[] = [...urut(a).slice(1), 'aku', urut(a)[0]];
  const n = barisan.length;
  return (
    <>
      <group ref={g}>{[0, 1, 2, 3, 4].map((i) => <group key={i} position={[0, 0, i % 2 ? -0.5 : -0.72]}>{i % 2 ? <Diam n="bunga-jalan" b={() => [...bunga('#f08cc6', 0.8), ...pindah(bunga('#ffd23f', 0.7), { p: [0.24, 0, 0.1] })]} /> : <Diam n="pohon-jalan" b={() => pohon(0.62, i / 2)} />}</group>)}</group>
      {barisan.map((s, i) => <Pelaku key={s} siapa={s} jam={jam} gerak={(t) => ({ ...jalan(t + i * 0.23, 5.2), toleh: 0.25 * Math.sin(t * 0.9 + i) - 0.35, raut: 'senang', mata: kedip(t + i), x: (i - (n - 1) / 2) * (n > 3 ? 0.8 : 0.95), z: 0.28 + (i % 2) * 0.12, yaw: 1.0 })} />)}
    </>
  );
};
const MOMEN_K: Record<MomenId, React.FC<{ a: AnggotaId[]; jam: Jam }>> = { belajar: Belajar, main: Main, peluk: Peluk, masak: Masak, rawat: Rawat, jalan: Jalan };

/* ------------------------------------------------- how it felt */
const lompat = (t: number): Pose => { const u = (t * 1.1) % 1; const y = u < 0.62 ? Math.sin((u / 0.62) * Math.PI) * 0.34 : 0; const j = u >= 0.62 ? Math.sin(((u - 0.62) / 0.38) * Math.PI) * 0.09 : 0; return { p: [0, 1.085 + y - j, 0], kaki: [[0.2, 0.14 + y, y * 0.2], [-0.2, 0.14 + y, -y * 0.3]], jinjit: [y * 1.6, y * 1.6], tangan: [[0.62, 2.3 + y, 0.12], [-0.62, 2.3 + y, 0.12]], siku: [[1, -0.2, 0], [-1, -0.2, 0]], tunduk: -0.12, raut: 'senang', mata: 1 }; };
const RASA_P: Record<RasaId, (t: number) => Pose> = {
  senang: lompat,
  bangga: (t) => ({ ...santai(t), condong: -0.07, kaki: [[0.24, 0.14, 0], [-0.24, 0.14, 0]], tangan: [[0.3, 1.16, 0.12], [-0.3, 1.16, 0.12]], siku: [[1, 0, -0.2], [-1, 0, -0.2]], tunduk: -0.12, toleh: 0.16 * Math.sin(t * 0.9), raut: 'senang', mata: kedip(t) }),
  bersyukur: (t) => ({ ...santai(t), condong: 0.05, tangan: [[0.035, 1.6, 0.38], [-0.035, 1.6, 0.38]], siku: [[1, -0.6, 0], [-1, -0.6, 0]], tunduk: 0.14 + 0.05 * Math.sin(t * 1.1), teleng: 0.05, raut: 'senang', mata: 0.12 }),
  nyaman: (t) => ({ ...santai(t), miring: 0.07 * Math.sin(t * 1.4), putar: 0.1 * Math.sin(t * 0.7), tangan: [[-0.1, 1.38, 0.5], [0.1, 1.26, 0.52]], siku: [[1, -0.4, 0.2], [-1, -0.4, 0.2]], teleng: 0.2 + 0.05 * Math.sin(t * 1.4), tunduk: 0.12, raut: 'senang', mata: 0.14 }),
};
const Rasa: React.FC<{ rasa: RasaId; jam: Jam }> = ({ rasa, jam }) => {
  const r = useMemo(() => rangkaBaru(), []);
  const g = useRef<THREE.Group>(null);
  useFrame(() => g.current?.children.forEach((c, i) => {
    const a = (i / 6) * Math.PI * 2 + jam.current * 0.35;
    c.position.set(Math.cos(a) * 1.25, 1.18 + Math.sin(a) * 0.72, -0.7);
    c.rotation.z = 0.25 * Math.sin(jam.current * 2 + i);
  }));
  const s = 0.82;
  return (
    <>
      <Tokoh gaya={AVATAR_G[kartuStore.use((x) => x.avatar)]} s={s} r={r} gerak={() => ({ ...RASA_P[rasa](jam.current), x: 0, z: 0.12 })} />
      {rasa === 'nyaman' && <Pegang n="boneka" b={boneka} di={(o) => { tanganDi(r, 0, s, 0, A).add(tanganDi(r, 1, s, 0, B)).multiplyScalar(0.5); o.position.copy(A).add(C.set(0, -0.2, 0.02)); o.rotation.z = -0.12 + 0.05 * Math.sin(jam.current * 1.4); o.scale.setScalar(1.15); }} />}
      {rasa === 'bangga' && <Pegang n="medali" b={() => [part(silinder(0.13, 0.13, 0.03, 32), '#ffc83a', { r: [Math.PI / 2, 0, 0] }), part(silinder(0.095, 0.095, 0.036, 32), '#ffe08a', { r: [Math.PI / 2, 0, 0] }), ...[-1, 1].flatMap((k) => batang([k * 0.02, 0.1, 0], [k * 0.16, 0.44, -0.1], 0.022, '#e2453c'))]} di={(o) => { A.set(0, 0.33, 0.27).applyMatrix4(r.m.badan).multiplyScalar(s); o.position.copy(A); }} />}
      {rasa === 'senang' || rasa === 'bangga' ? <group ref={g}>{[0, 1, 2, 3, 4, 5].map((i) => <group key={i} scale={0.3}><group position={[0, -0.5, 0]}><Diam n="stiker-bintang" b={STIKER_B.bintang} bayang={false} /></group></group>)}</group> : <Hati at={[0, 1.55, -0.55]} jam={jam} n={5} s={0.2} />}
    </>
  );
};

/* ------------------------------------------------- the panels */
const LUAR: Array<MomenId | null> = ['main', 'jalan'];
const Latar: React.FC<{ p: Panel }> = ({ p }) => {
  const { momen, rasa } = ceritaStore.use((s) => s);
  const luar = p === 2 && LUAR.includes(momen);
  const w = p === 3 ? (rasa ? { senang: '#ffe49a', bangga: '#ffc9ae', bersyukur: '#c5e6c9', nyaman: '#c6daf6' }[rasa] : '#e9e4d8') : p === 1 ? '#ffd9a8' : luar ? '#a9dcf5' : momen ? { belajar: '#cfdcf7', peluk: '#ffd3d6', masak: '#d3ecd8', rawat: '#dcd6f5', main: '', jalan: '' }[momen] : '#e9e4d8';
  const lantai = luar ? '#8fc768' : p === 3 ? w : '#c98f58';
  return (
    <>
      <mesh position={[0, TINGGI / 2 + 0.1, -0.86]} receiveShadow><planeGeometry args={[LEBAR - 0.3, TINGGI - 0.3]} /><meshStandardMaterial color={w} roughness={0.9} envMapIntensity={0.5} /></mesh>
      <mesh position={[0, 0.102, 0.12]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[LEBAR - 0.3, 1.86]} /><meshStandardMaterial color={lantai} roughness={0.92} envMapIntensity={0.5} /></mesh>
      {luar && momen === 'main' && <Diam n="pagar-c" b={() => pindah(pagar(3.6)(), { s: 0.86 })} position={[0, 0.1, -0.76]} />}
      {!luar && p === 2 && momen && <Diam n="jendela-c" b={() => [part(kotak(1.0, 0.92, 0.05, 0.02), '#ffffff'), part(kotak(0.86, 0.78, 0.055, 0.01), '#a9dcf5', { p: [0, 0, 0.004] }), part(kotak(0.05, 0.8, 0.07, 0.01), '#ffffff', { p: [0, 0, 0.005] }), part(kotak(0.88, 0.05, 0.07, 0.01), '#ffffff', { p: [0, 0, 0.005] })]} position={[-0.95, 2.62, -0.84]} />}
      {(p === 1 || momen === 'belajar' || momen === 'peluk') && p < 3 && <Diam n="tanaman-c" b={() => tanaman(0.8)} position={[1.68, 0.1, -0.5]} />}
    </>
  );
};
const rangka = (w: string) => (): Geo => [
  part(kotak(LEBAR, 0.1, 2.1, 0.03), '#ffffff', { p: [0, 0.05, 0.1] }), part(kotak(LEBAR, TINGGI, 0.09, 0.03), '#ffffff', { p: [0, TINGGI / 2 + 0.1, -0.92] }), part(kotak(LEBAR + 0.12, 0.09, 0.2, 0.03), w, { p: [0, TINGGI + 0.12, -0.9] }),
  // paper stays that hold the pop-up open
  ...[-1, 1].map((s) => part(kotak(0.07, 0.34, 1.5, 0.02), w, { p: [s * (LEBAR / 2 - 0.03), 0.25, -0.1] })),
];
const Muncul: React.FC<{ jam: Jam; children: React.ReactNode }> = ({ jam, children }) => {
  const g = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame(() => {
    t0.current ??= jam.current;
    const t = jam.current - t0.current;
    g.current!.scale.setScalar(S * (t < 1.4 ? Math.max(0.001, mantul(t)) : 1));
  });
  return <group ref={g} position={[0, 0.1, 0]} scale={0.001}>{children}</group>;
};
const JUDUL: Record<Panel, string> = { 1: 'Siapa?', 2: 'Melakukan apa?', 3: 'Perasaanku?' };
const PanelKomik: React.FC<{ p: Panel; jam: Jam; dekat: boolean }> = ({ p, jam, dekat }) => {
  const s = ceritaStore.use((x) => x);
  const kini = s.langkah === p && !s.presentasi;
  const isi = kalimatPanel(p, s);
  const own = p === 3 ? s.kalimat.trim() : '';
  const Momen = p === 2 && s.momen ? MOMEN_K[s.momen] : null;
  return (
    <group position={[PANEL_X[p], DASAR, Z]} {...ketukan(() => (s.presentasi ? perbesar(p) : keLangkah(p)))}>
      <Diam n={`rangka-${p}${kini || dekat ? 'k' : ''}`} b={rangka(kini || dekat ? '#ffcf4a' : WARNA[p])} />
      <Latar p={p} />
      {!isi && <Cetak w={3.6} h={2.9} position={[0, 1.95, -0.84]} bening deps={[p]} gambar={(g, W, H, P) => tulis(g, '?', W / 2, H * 0.52, 2.5 * P, W, '#b9b2a3')} />}
      {p === 1 && isi && <Muncul key={s.anggota.join()} jam={jam}><Bersama a={s.anggota} jam={jam} /></Muncul>}
      {Momen && isi && <Muncul key={`${s.momen}${s.anggota.join()}`} jam={jam}><Momen a={s.anggota} jam={jam} /></Muncul>}
      {p === 3 && s.rasa && <Muncul key={s.rasa} jam={jam}><Rasa rasa={s.rasa} jam={jam} /></Muncul>}
      <Cetak w={LEBAR} h={own ? 1.15 : 0.92} p={200} position={[0, 0.03, 1.72]} rotation={[-0.75, 0, 0]} deps={[isi, own, p]} gambar={(g, W, H, P) => {
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, W, H);
        g.fillStyle = WARNA[p];
        g.fillRect(0, 0, W, 0.06 * P);
        if (!isi) return tulis(g, `${p}. ${JUDUL[p]}`, W / 2, H * 0.55, 0.42 * P, W - 0.4 * P, '#8a857a', 'center', HURUF.biasa);
        tulisMuat(g, own ? `${isi} ${/[.!?]$/.test(own) ? own : `${own}.`}` : isi, W / 2, H * 0.54, W - 0.3 * P, H - 0.16 * P, 0.4 * P, '#26477d');
      }} />
      <Sentuh w={LEBAR} h={TINGGI} d={2} position={[0, TINGGI / 2, 0.1]} />
      <Kilau at={[0, 1.9, 0.6]} no={kini ? s.no : 0} r={1.8} s={0.16} />
    </group>
  );
};

/* ------------------------------------------------- tray of pictures */
const Ubin: React.FC<{ g: string; nama: string; pilih: boolean }> = ({ g, nama, pilih }) => {
  const tex = useLoader(THREE.TextureLoader, foto(g));
  useMemo(() => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; }, [tex]);
  return (
    <group rotation={[-0.42, 0, 0]}>
      <Diam n={`ubin${pilih ? '-k' : ''}`} b={() => [part(kotak(1.8, 1.98, 0.12, 0.06), pilih ? '#ffcf4a' : '#ffffff', { p: [0, 0.99, 0] }), part(kotak(1.66, 1.84, 0.02, 0.01), '#ffffff', { p: [0, 0.99, 0.06] })]} />
      <mesh position={[0, 1.2, 0.076]}><planeGeometry args={[1.38, 1.38]} /><meshStandardMaterial map={tex} transparent roughness={0.9} envMapIntensity={0.55} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.16} /></mesh>
      <Cetak w={1.66} h={0.46} p={240} position={[0, 0.29, 0.076]} bening deps={[nama]} gambar={(c, W, H, P) => tulisMuat(c, nama, W / 2, H * 0.54, W - 0.06 * P, H, 0.25 * P, '#222120', HURUF.biasa)} />
    </group>
  );
};
const PILIHAN: Record<Panel, Array<{ id: string; g: string; nama: string }>> = {
  1: SEMUA_ANGGOTA.map((id) => ({ id, g: `ag-${id}`, nama: ANGGOTA[id] })),
  2: SEMUA_MOMEN.map((id) => ({ id, g: `mo-${id}`, nama: MOMEN[id].nama })),
  3: SEMUA_RASA.map((id) => ({ id, g: `ra-${id}`, nama: RASA[id].nama })),
};
const TEMPAT = ([1, 2, 3] as Panel[]).map((p) => ({ id: String(p), p: [PANEL_X[p], DASAR + 0.7, Z + 0.9] as V3 }));
const Nampan: React.FC = () => {
  const s = ceritaStore.use((x) => x);
  const isi = PILIHAN[s.langkah];
  const ada = (id: string) => s.anggota.includes(id as AnggotaId) || s.momen === id || s.rasa === id;
  const b = useBawa(TEMPAT, [0, 1.5, 0], pakaiGambar, (id, ke) => ke && !(s.langkah === 1 && ada(id)) && pakaiGambar(id), 120);
  return (
    <>
      <Kertas w={12.8} d={2.3} z={2.1} pita="sudut" />
      {isi.map((x, i) => <Benda key={x.id} id={x.id} ke={[(i - (isi.length - 1) / 2) * 2.06, 0.08, 2.25]} b={b} s={0.94} jari={1.05} tinggi={0.9}><Ubin g={x.g} nama={x.nama} pilih={ada(x.id)} /></Benda>)}
    </>
  );
};
const Meja: React.FC = () => {
  const s = ceritaStore.use((x) => x);
  const jam = useJam();
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [s, invalidate]);
  const k = kalimatCerita(s);
  return (
    <>
      <Hidupkan />
      <Diam n="dasar-komik" b={() => [part(kotak(13.3, DASAR - 0.1, 2.3, 0.08), '#c08a53', { p: [0, (DASAR - 0.1) / 2, 0] }), part(kotak(13.5, 0.12, 2.56, 0.05), '#d9a765', { p: [0, DASAR - 0.06, 0] })]} position={[0, 0, Z + 0.35]} />
      {([1, 2, 3] as Panel[]).map((p) => <PanelKomik key={p} p={p} jam={jam} dekat={s.presentasi && s.besar === p} />)}
      {!s.presentasi && <React.Suspense fallback={null}><Nampan /></React.Suspense>}
      {!s.presentasi && <Papan z={4.95} w={12.8} judul={k.judul} sorot={k.sorot} />}
      {s.presentasi && s.baca && <PapanDi at={[s.besar ? PANEL_X[s.besar] : 0, s.besar ? DASAR - 0.45 : 0.1, s.besar ? 0.35 : 1.5]} tegak={s.besar ? 0.3 : 0} s={s.besar ? 0.5 : 0.9} judul={k.judul} sorot={k.sorot} />}
    </>
  );
};
export const CeritaScene: React.FC = () => {
  const { presentasi, besar: b } = ceritaStore.use((s) => s);
  return <Ruang bingkai={presentasi ? (b ? besarnya(b) : PENTAS) : BIASA}><Meja /></Ruang>;
};
