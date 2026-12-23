import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Tanda } from '../three/kertas';
import { Hidupkan } from '../three/efek';
import { Diam } from '../three/alat';
import { Cetak, HURUF, tulis, tulisMuat, useJam } from '../three/adegan';
import { G, HALUS, batang, kotak, part, type Geo } from '../three/model';
import { ParuSaja } from '../three/patung';
import { Panggung, tiang } from '../three/orangNapas';
import { MAKS_UJI, faktorStore, kalimatFaktor, type Uji } from '../../store/labStore';
import { AKTIVITAS, KONDISI, POSISI, USIA, frekuensi } from '../../math/napas';
import { Kalimat, useNapasLaju } from './bersama';

/* Module 2: a person, a monitor with lungs that beat at the same rate, and one column for every noted test. */

const [BW, BH] = [6.7, 4.5];
const papanMonitor = (): Geo => [part(kotak(BW + 0.24, BH + 0.24, 0.16, 0.08), '#26477d'), part(kotak(BW, BH, 0.18, 0.04), '#ffffff'), ...[-1, 1].flatMap((k) => batang([k * 2.6, -BH / 2, -0.05], [k * 2.6, -BH / 2 - 2.0, -0.05], 0.09, '#8a5a2c')), ...[-1, 1].map((k) => part(kotak(0.5, 0.12, 1.5, 0.05), '#a8743f', { p: [k * 2.6, -BH / 2 - 1.96, 0.1] }))];
const [N, LEBAR, TINGGI, DETIK] = [180, 3.05, 1.15, 12];
/** The last 12 seconds of breathing as a line that moves to the left. */
const Gelombang: React.FC<{ v: () => number }> = ({ v }) => {
  const g = useMemo(() => {
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    b.setIndex(Array.from({ length: N - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
    return b;
  }, []);
  useEffect(() => () => g.dispose(), [g]);
  const ujung = useRef<THREE.Mesh>(null);
  const rekam = useRef<Array<[number, number]>>([]);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    const r = rekam.current;
    r.push([t.current, v()]);
    while (r.length > 2 && r[1][0] < t.current - DETIK) r.shift();
    const p = g.attributes.position as THREE.BufferAttribute;
    let j = 0;
    const y = (i: number) => { const w = t.current - DETIK * (1 - i / (N - 1)); while (j < r.length - 2 && r[j + 1][0] < w) j++; const [a, b] = [r[j], r[Math.min(j + 1, r.length - 1)]]; const k = b[0] > a[0] ? THREE.MathUtils.clamp((w - a[0]) / (b[0] - a[0]), 0, 1) : 0; return (a[1] + (b[1] - a[1]) * k) * TINGGI; };
    const ys = Array.from({ length: N }, (_, i) => y(i));
    const dx = LEBAR / (N - 1);
    for (let i = 0; i < N; i++) {
      // the ribbon keeps its width on steep parts
      const m = (ys[Math.min(N - 1, i + 1)] - ys[Math.max(0, i - 1)]) / (dx * (i === 0 || i === N - 1 ? 1 : 2));
      const l = 0.024 / Math.hypot(1, m);
      p.setXYZ(i * 2, i * dx - m * l, ys[i] + l, 0);
      p.setXYZ(i * 2 + 1, i * dx + m * l, ys[i] - l, 0);
    }
    p.needsUpdate = true;
    ujung.current!.position.set(LEBAR, ys[N - 1], 0.02);
  });
  return <><mesh geometry={g} frustumCulled={false}><meshBasicMaterial color="#26477d" side={THREE.DoubleSide} /></mesh><mesh ref={ujung}><sphereGeometry args={[0.075, 20, 14]} /><meshBasicMaterial color="#e2653f" /></mesh></>;
};
const Monitor: React.FC<{ n: number; napas: ReturnType<typeof useNapasLaju> }> = ({ n, napas }) => (
  <group position={[2.95, 4.35, -1.7]}>
    <Diam n="mn-papan" b={papanMonitor} />
    <Cetak w={BW} h={BH} position={[0, 0, 0.1]} deps={[n]} gambar={(g, W, H, P) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, W, H);
      tulis(g, 'Monitor Napas', 0.32 * P, 0.42 * P, 0.42 * P, 3 * P, '#222120', 'left');
      const x = W - 1.95 * P;
      tulis(g, String(n), x, 0.95 * P, 1.25 * P, 2 * P, '#26477d', 'center', HURUF.biasa);
      tulis(g, 'napas per menit', x, 1.68 * P, 0.29 * P, 3.2 * P, '#5b5852', 'center', HURUF.biasa);
      // quiet frame of the wave
      const [x0, y0, y1] = [W - (LEBAR + 0.35) * P, H - 0.72 * P, H - (0.72 + TINGGI) * P];
      g.strokeStyle = '#dcdfe5';
      g.lineWidth = 2;
      for (const y of [y0, y1]) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + LEBAR * P, y); g.stroke(); }
      tulis(g, 'udara masuk', x0, y1 - 0.18 * P, 0.21 * P, 2 * P, '#6b6862', 'left', HURUF.biasa);
      tulis(g, 'udara keluar', x0, y0 + 0.2 * P, 0.21 * P, 2 * P, '#6b6862', 'left', HURUF.biasa);
      tulis(g, '12 detik terakhir', x0 + LEBAR * P, y0 + 0.2 * P, 0.21 * P, 2 * P, '#6b6862', 'right', HURUF.biasa);
    }} />
    <group position={[-2.02, -2.42, 0.42]} scale={0.56}><ParuSaja gerak={() => napas.current.g} /></group>
    <group position={[BW / 2 - LEBAR - 0.35, -BH / 2 + 0.72, 0.13]}><Gelombang v={() => napas.current.v} /></group>
  </group>
);
const SKALA = 0.024;
/** Height of the block that carries a column and its card. */
const UMPAK = 0.86;
const umpak = (): Geo => [part(kotak(1.22, UMPAK, 0.86, 0.05), '#c4925a', { p: [0, UMPAK / 2, 0] })];
const X = (i: number) => 0.35 + i * 1.3;
const Z = 1.35;
const Kolom: React.FC<{ u: Uji; i: number; baru: boolean }> = ({ u, i, baru }) => {
  const m = useRef<THREE.Mesh>(null);
  const t = useRef(baru ? 0 : 9);
  useFrame((_, dt) => { t.current += Math.min(dt, 0.05); const k = 1 - Math.exp(-6 * t.current) * Math.cos(9 * t.current); m.current!.scale.set(1, Math.max(0.001, k), 1); });
  const f = u.faktor;
  return (
    <group position={[X(i), 0.05, Z]}>
      <Diam n="kolom-umpak" b={umpak} />
      <mesh ref={m} position={[0, UMPAK, 0]} geometry={G(`kolom-${u.n}`, tiang(u.n * SKALA))} material={HALUS} castShadow receiveShadow />
      <Tanda at={[0, UMPAK + u.n * SKALA + 0.24, 0]} kuat={baru}>{u.n}</Tanda>
      <Cetak w={1.12} h={0.76} position={[0, UMPAK / 2, 0.436]} deps={[u]} gambar={(g, W, H, P) => {
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, W, H);
        const b = [USIA[f.usia].nama, f.aktivitas === 'santai' ? POSISI[f.posisi].nama : AKTIVITAS[f.aktivitas].nama, KONDISI[f.kondisi].nama];
        b.forEach((x, j) => tulisMuat(g, x, W / 2, (0.15 + j * 0.23) * P, W - 0.08 * P, 0.24 * P, 0.21 * P, j === 1 ? '#26477d' : '#475569', HURUF.biasa));
      }} />
    </group>
  );
};
const Isi: React.FC = () => {
  const s = faktorStore.use((q) => q);
  const n = frekuensi(s.faktor);
  const jam = useJam();
  const napas = useNapasLaju(() => frekuensi(faktorStore.get().faktor));
  return (
    <>
      <Hidupkan />
      <group position={[-3.95, 0.02, 0]}><Panggung f={s.faktor} jam={jam} v={() => napas.current.v} u={() => napas.current.u} /></group>
      <Monitor n={n} napas={napas} />
      <Kertas x={X(2)} z={1.5} w={7.0} d={2.2} pita="tanpa" />
      {s.uji.map((u, i) => <Kolom key={JSON.stringify(u.faktor)} u={u} i={i} baru={s.no > 0 && i === s.uji.length - 1} />)}
      {!s.uji.length && <Tanda at={[X(2), 0.1, 1.5]}>Catat hasil uji untuk membandingkan</Tanda>}
      {s.uji.length > 0 && s.uji.length < MAKS_UJI && <Tanda at={[X(s.uji.length), 0.1, 1.5]} kecil>berikutnya</Tanda>}
      <Kalimat judul={kalimatFaktor(s.faktor)} />
    </>
  );
};
const LAYAR: Bingkai = { w: 13.6, h: 8.9, at: [-0.05, 3.0, 0.6], iso: [0, 3.9, 13] };
export const FaktorScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
