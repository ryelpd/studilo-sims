import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Diam, sinar } from '../three/alat';
import { Cetak, HURUF, Miring, Sentuh, tulis, useLuncur } from '../three/adegan';
import { G, HALUS, cincin, gradasi, kotak, part, silinder, type Geo, type V3 } from '../three/model';
import { ketukan } from '../three/kertas';
import { MODEL } from '../three/benda';
import { petak, tanda, tempatKe, type BendaId, type Suku, type Tata } from '../../math/pola';

import { diDepan } from './cetakan';

/* What the four scenes share: cabinets full of things, number tiles, jump arcs, the chart from 1 to 100. */

export const WARNA = { tambah: '#23935a', kurang: '#d6457f', beda: '#eba91c', tanya: '#8b93a3', biru: '#3b7bd0', ungu: '#8456c4' };
const PI2 = Math.PI / 2;
/** Things in front of the pattern that stay out of the photo. */
export const TidakDifoto: React.FC<{ aktif?: boolean; children: React.ReactNode }> = ({ aktif = true, children }) => {
  const g = useRef<THREE.Group>(null);
  useEffect(() => { const o = g.current!; if (aktif) diDepan.add(o); return () => void diDepan.delete(o); }, [aktif]);
  return <group ref={g}>{children}</group>;
};

/* ------------------------------------------------- cabinet */
/** Inside width, height and depth of a cabinet. */
export const RAK = { w: 2.26, h: 4.0, d: 0.72 };
/** Boards are thinner where there are many. */
const tebal = (baris: number) => (baris > 8 ? 0.035 : 0.07);
const rangka = (baris: number) => (): Geo => {
  const { w, h, d } = RAK;
  return [
    part(kotak(w + 0.24, h + 0.2, 0.08, 0.03), '#f4ead8', { p: [0, h / 2, -d / 2 - 0.02] }),
    ...[-1, 1].map((s) => part(kotak(0.13, h + 0.24, d + 0.1, 0.045), '#d6a263', { p: [s * (w / 2 + 0.065), h / 2, 0.02] })),
    part(kotak(w + 0.3, 0.13, d + 0.14, 0.05), '#dfae70', { p: [0, h + 0.09, 0.02] }),
    part(kotak(w + 0.3, 0.13, d + 0.14, 0.05), '#cb9557', { p: [0, -0.065, 0.02] }),
    ...Array.from({ length: baris - 1 }, (_, i) => part(kotak(w, tebal(baris) * 0.7, d - 0.04, 0.012), '#e8c491', { p: [0, ((i + 1) * h) / baris - tebal(baris) * 0.65, 0] })),
  ];
};
/** Size of one thing and the place of thing number `k`, seen from the foot of the cabinet. */
function letak(t: Tata) {
  const [cw, ch] = [RAK.w / t.kol, RAK.h / t.baris];
  const s = Math.min(cw * 0.96, (ch - tebal(t.baris)) * 0.98, 0.68);
  // few things on a board stand close together, not spread over its whole width
  const jarak = Math.min(cw, s * 1.12);
  const p = (k: number): V3 => { const [b, c] = tempatKe(t, k); return [(c - (t.kol - 1) / 2) * jarak, b * ch, 0.02]; };
  return { s, p };
}
const halo = () => [part(new THREE.TorusGeometry(0.5, 0.06, 8, 30), '#ffffff')];
/** Dashed ring where a thing has been taken away. */
const bayangan = () => Array.from({ length: 9 }, (_, i) => part(new THREE.TorusGeometry(0.4, 0.034, 6, 5, 0.42), '#ffffff', { r: [0, 0, (i / 9) * Math.PI * 2] }));
const [M4, P3, S3, NOL] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];

/** `n` equal things on the shelves, drawn in one go. New ones drop in, `dari` = where the finger let go of the last one (from the foot of the cabinet).
    With the lens: green rings around what is new since `lalu`, dashed pink rings where something is gone. */
export const Kumpulan: React.FC<{ benda: BendaId; t: Tata; n: number; lalu: Suku; lensa: boolean; /** being carried away at this moment */ hilang?: () => number; dari?: React.RefObject<THREE.Vector3 | null> }> = ({ benda, t, n, lalu, lensa, hilang, dari }) => {
  const KAP = t.kol * t.baris;
  const kasar = KAP > 40;
  const g = G(`${benda}-${kasar}`, () => MODEL[benda](kasar));
  const m = useRef<THREE.InstancedMesh>(null);
  const [cb, ch] = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const { s, p } = useMemo(() => letak(t), [t.kol, t.baris, t.r]); // eslint-disable-line
  const st = useRef({ u: new Float32Array(120), tunda: new Float32Array(120), asal: new Map<number, THREE.Vector3>(), n: -1, l: -1, kotor: true });
  const nyala = useLuncur(lensa ? 1 : 0, 6);
  const invalidate = useThree((v) => v.invalidate);
  useLayoutEffect(() => {
    st.current.kotor = true;
    invalidate();
  }, [g, s, KAP, lalu, n, invalidate]);
  useFrame((_, raw) => {
    const o = st.current;
    const dt = Math.min(raw, 0.04);
    const ada = Math.max(0, n - (hilang?.() ?? 0));
    if (ada !== o.n) {
      let k = 0;
      for (let i = 0; i < KAP; i++) {
        const mau = i < ada;
        if (mau && o.u[i] === 0) o.tunda[i] = 0.02 + Math.min(k++, 24) * (kasar ? 0.012 : 0.045);
      }
      if (dari?.current && ada > 0) { o.asal.set(ada - 1, dari.current); dari.current = null; }
      o.n = ada;
    }
    let gerak = o.kotor;
    for (let i = 0; i < KAP; i++) {
      const mau = i < ada ? 1 : 0;
      if (o.u[i] === mau) continue;
      gerak = true;
      if (mau && o.tunda[i] > 0) { o.tunda[i] -= dt; continue; }
      o.u[i] = mau ? Math.min(1, o.u[i] + dt / 0.5) : Math.max(0, o.u[i] - dt / 0.2);
      if (o.u[i] === 1) o.asal.delete(i);
    }
    if (gerak && m.current) {
      for (let i = 0; i < KAP; i++) {
        const u = o.u[i];
        const [x, y, z] = p(i);
        const naik = i < ada;
        // falls with gravity, touches down at 60% and settles with a small hop
        const f = u < 0.6 ? 1 - (u / 0.6) ** 2 : 0.09 * Math.sin(((u - 0.6) / 0.4) * Math.PI);
        const a = o.asal.get(i);
        P3.set(x, y, z);
        if (a && naik) P3.lerp(a, (1 - Math.min(1, u / 0.8)) ** 2);
        else if (naik) P3.add(S3.set(0, f * s * 1.5, u < 0.6 ? (1 - u / 0.6) * 0.5 : 0));
        else P3.z += (1 - u) * 0.5;
        const e = naik ? Math.min(1, u * 5) : u;
        const gepeng = naik && u > 0.55 && u < 0.8 ? 1 - 0.12 * Math.sin(((u - 0.55) / 0.25) * Math.PI) : 1;
        m.current.setMatrixAt(i, M4.compose(P3, NOL, S3.set(s * e, s * e * gepeng, s * e)));
      }
      m.current.instanceMatrix.needsUpdate = true;
    }
    if (gerak || nyala.current !== o.l) {
      const l = (o.l = nyala.current);
      for (let i = 0; i < KAP; i++) {
        const [x, y, z] = p(i);
        const [baru, pergi] = [lalu !== null && i >= lalu && i < ada, lalu !== null && i < lalu && i >= ada];
        P3.set(x, y + s * 0.44, z - s * 0.12);
        cb.current?.setMatrixAt(i, M4.compose(P3, NOL, S3.setScalar(baru ? s * l * Math.min(1, o.u[i] * 1.4) : 0)));
        ch.current?.setMatrixAt(i, M4.compose(P3, NOL, S3.setScalar(pergi ? s * l : 0)));
      }
      cb.current!.instanceMatrix.needsUpdate = ch.current!.instanceMatrix.needsUpdate = true;
    }
    o.kotor = false;
    if (gerak) invalidate();
  });
  return (
    <>
      <instancedMesh key={`${benda}${KAP}`} ref={m} args={[g, HALUS, KAP]} castShadow receiveShadow frustumCulled={false} raycast={() => null} />
      <instancedMesh key={`b${KAP}`} ref={cb} args={[G('halo', halo), sinar(WARNA.tambah, 1.1), KAP]} frustumCulled={false} raycast={() => null} />
      <instancedMesh key={`h${KAP}`} ref={ch} args={[G('hilang', bayangan), sinar(WARNA.kurang, 1.1), KAP]} frustumCulled={false} raycast={() => null} />
    </>
  );
};
/** Empty cabinet; glows when it is the one the child is filling. */
export const Rak: React.FC<{ baris: number; pilih?: boolean; dekat?: boolean }> = ({ baris, pilih, dekat }) => {
  const { w, h, d } = RAK;
  const sisi: Array<[V3, V3]> = [[[0, h + 0.17, 0], [w + 0.42, 0.055, 0.055]], [[0, -0.12, 0], [w + 0.42, 0.055, 0.055]], [[-w / 2 - 0.18, h / 2, 0], [0.055, h + 0.34, 0.055]], [[w / 2 + 0.18, h / 2, 0], [0.055, h + 0.34, 0.055]]];
  return (
    <>
      <Diam n={`rangka-${baris}`} b={rangka(baris)} />
      <TidakDifoto>{(pilih || dekat) && sisi.map(([p, s], i) => <mesh key={i} position={[p[0], p[1], d / 2 + 0.06]} scale={s} material={sinar(dekat ? '#ffc93c' : '#4f8fe6', 1.15)}><boxGeometry /></mesh>)}</TidakDifoto>
    </>
  );
};
/** Wooden block with a paper label: the foot of a cabinet. */
export const Alas: React.FC<{ h: number; w?: number; d?: number; kecil?: string; teks: string; warna?: string; redup?: boolean; /** height of the label, at the top of the block */ lh?: number }> = ({ lh, h, w = RAK.w + 0.2, d = 1.1, kecil, teks, warna = '#26477d', redup }) => (
  <group>
    <Diam n={`alas-${w}-${h}-${d}`} b={() => [part(kotak(w, h, d, 0.06), (v) => gradasi('#b98146', '#cf9c5f', v.y / h + 0.5), { p: [0, h / 2, 0] })]} />
    <Cetak w={w - 0.24} h={lh ?? h - 0.2} p={210} position={[0, lh ? h - lh / 2 - 0.1 : h / 2, d / 2 + 0.012]} deps={[kecil, teks, warna, redup]} gambar={(g, W, H) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, W, H);
      if (kecil) tulis(g, kecil, H * 0.28, H * 0.54, H * 0.4, W * 0.62, '#5b5852', 'left', HURUF.biasa);
      tulis(g, teks, kecil ? W - H * 0.3 : W / 2, H * 0.56, H * 0.78, W * (kecil ? 0.4 : 0.86), redup ? '#aab0bb' : warna, kecil ? 'right' : 'center');
    }} />
  </group>
);

/* ------------------------------------------------- jump arcs */
export type JenisBusur = 'tambah' | 'kurang' | 'beda' | 'tanya';
export const jenisBusur = (d: Suku, langkah: number): JenisBusur => (d === null ? 'tanya' : d !== langkah ? 'beda' : langkah < 0 ? 'kurang' : 'tambah');
const mataPanah = () => [part(new THREE.ConeGeometry(0.13, 0.27, 16), '#ffffff', { r: [Math.PI, 0, 0], p: [0, 0.12, 0] })];
/** Height of the arc at `u` from 0 to 1. */
export const lengkung = (u: number, h: number) => Math.sin(Math.PI * u) ** 0.8 * h;
/** Arc from x0 to x1 with the size of the jump on a tag. It draws itself from left to right. */
export const Busur: React.FC<{ x0: number; x1: number; y: number; z: number; h: number; d: Suku; jenis: JenisBusur; tampil: boolean; s?: number }> = ({ x0, x1, y, z, h, d, jenis, tampil, s = 1 }) => {
  const tabung = useRef<THREE.Mesh>(null);
  const [kepala, label] = [useRef<THREE.Mesh>(null), useRef<THREE.Group>(null)];
  const g = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => new THREE.Vector3(x0 + (x1 - x0) * (i / 24), lengkung(i / 24, h), 0))), 40, 0.045 * s, 8), [x0, x1, h, s]);
  useEffect(() => () => g.dispose(), [g]);
  const t = useLuncur(tampil ? 1 : 0, 4.5);
  const bahan = sinar(WARNA[jenis], 1);
  useFrame(() => {
    const u = t.current;
    tabung.current!.visible = u > 0.01;
    const n = Math.floor(u * 40) * 48;
    g.setDrawRange(0, n);
    kepala.current!.visible = u > 0.9;
    label.current!.visible = u > 0.3;
    label.current!.scale.setScalar(Math.min(1, Math.max(0.01, (u - 0.3) / 0.6)));
  });
  const teks = d === null ? '?' : d === 0 ? '0' : tanda(d);
  return (
    <group position={[0, y, z]}>
      <mesh ref={tabung} geometry={g} material={bahan} />
      <mesh ref={kepala} geometry={G('panah', mataPanah)} material={bahan} position={[x1, 0, 0]} scale={s} />
      <group ref={label} position={[(x0 + x1) / 2, h, 0.08]}>
        <Cetak w={1.06 * s} h={0.62 * s} p={220 / s} bening deps={[teks, jenis]} gambar={(q, W, H) => {
          q.clearRect(0, 0, W, H);
          q.fillStyle = WARNA[jenis];
          q.beginPath(); q.roundRect(2, 2, W - 4, H - 4, H * 0.3); q.fill();
          tulis(q, teks, W / 2, H * 0.55, H * 0.76, W * 0.86, jenis === 'beda' ? '#3a2a00' : '#ffffff', 'center', HURUF.biasa);
        }} />
      </group>
    </group>
  );
};

/* ------------------------------------------------- number tiles */
export type RupaUbin = 'kayu' | 'biru' | 'ungu' | 'tanda' | 'kosong';
const RUPA: Record<RupaUbin, [tepi: string, muka: string, tinta: string]> = { kayu: ['#cf9c5f', '#fffdf8', '#26477d'], biru: ['#3b7bd0', '#eaf2fd', '#1f4f93'], ungu: ['#8456c4', '#f3ecfc', '#5c35a0'], tanda: ['#d9d4c9', '#ffffff', '#3a3733'], kosong: ['#b9bfca', '#f4f5f8', '#8b93a3'] };
/** Standing tile with a number; its foot is at y = 0. */
export const Ubin: React.FC<{ teks: string; rupa: RupaUbin; w?: number; h?: number; pilih?: boolean }> = ({ teks, rupa, w = 1.36, h = 1.46, pilih }) => {
  const [tepi, muka, tinta] = RUPA[rupa];
  return (
    <group>
      <Diam n={`ubin-${rupa}-${w}-${h}`} b={() => [part(kotak(w, h, 0.3, 0.1), tepi, { p: [0, h / 2, 0] })]} />
      <Cetak w={w - 0.18} h={h - 0.18} p={200} position={[0, h / 2, 0.153]} deps={[teks, rupa]} gambar={(g, W, H) => {
        g.fillStyle = muka;
        g.fillRect(0, 0, W, H);
        if (rupa === 'kosong') { g.strokeStyle = tinta; g.lineWidth = W * 0.03; g.setLineDash([W * 0.09, W * 0.06]); g.beginPath(); g.roundRect(W * 0.09, W * 0.09, W * 0.82, H - W * 0.18, W * 0.1); g.stroke(); }
        tulis(g, teks, W / 2, H * 0.55, H * 0.66, W * 0.86, tinta);
      }} />
      <TidakDifoto>{pilih && <group position={[0, h / 2, 0.02]}>{[[0, h / 2 + 0.06, w + 0.2, 0.06], [0, -h / 2 - 0.04, w + 0.2, 0.06], [-w / 2 - 0.07, 0.01, 0.06, h + 0.1], [w / 2 + 0.07, 0.01, 0.06, h + 0.1]].map(([x, y, a, b], i) => <mesh key={i} position={[x, y, 0.1]} scale={[a, b, 0.06]} material={sinar('#4f8fe6', 1.15)}><boxGeometry /></mesh>)}</group>}</TidakDifoto>
    </group>
  );
};
/** Long wooden bar with a groove in which tiles stand. */
export const Rel: React.FC<{ w: number; h?: number; d?: number; at: V3 }> = ({ w, h = 0.34, d = 0.95, at }) => (
  <Diam n={`rel-${w.toFixed(2)}-${h}-${d}`} position={at} b={() => [part(kotak(w, h, d, 0.08), (v) => gradasi('#b98146', '#dcaa6c', v.y / h + 0.5), { p: [0, h / 2, 0] }), part(new THREE.BoxGeometry(w - 0.3, 0.012, 0.36), '#8a5a2c', { p: [0, h + 0.002, 0] })]} />
);

/* ------------------------------------------------- the ball that jumps from term to term */
const bolaku = () => [part(new THREE.SphereGeometry(0.26, 28, 20), (v) => (Math.abs(v.y) < 0.055 ? '#ffffff' : v.y > 0 ? '#f2633c' : '#ef7f2f'))];
const LAMA = 0.62;
/** Whenever `no` changes the ball jumps over the points; `tiba` is told every landing. */
export const Bola: React.FC<{ no: number; titik: V3[]; h: number; tiba: (i: number) => void }> = ({ no, titik, h, tiba }) => {
  const g = useRef<THREE.Group>(null);
  const st = useRef({ t: -1, i: -1 });
  const kini = useRef({ titik, tiba });
  kini.current = { titik, tiba };
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => {
    st.current = { t: no ? 0 : -1, i: -1 };
    invalidate();
  }, [no, invalidate]);
  useFrame((_, dt) => {
    const o = st.current;
    const { titik: q, tiba: lapor } = kini.current;
    g.current!.visible = o.t >= 0;
    if (o.t < 0) return;
    o.t += Math.min(dt, 0.04);
    const t = o.t / LAMA;
    const akhir = q.length - 1;
    const i = Math.min(akhir, Math.floor(t));
    if (i !== o.i) { o.i = i; lapor(i); }
    const u = i >= akhir ? 0 : t - i;
    const [a, b] = [q[i], q[Math.min(akhir, i + 1)]];
    // squashed for a moment at every landing, stretched in flight
    const pepet = i >= akhir ? Math.exp(-(t - akhir) * 6) * Math.cos((t - akhir) * 20) * 0.2 : u < 0.14 ? (1 - u / 0.14) * 0.24 : u > 0.9 ? 0 : -0.07;
    g.current!.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + 4 * u * (1 - u) * h + 0.26 * (1 - pepet), a[2] + (b[2] - a[2]) * u);
    g.current!.rotation.z = -t * 1.9;
    const s = t > akhir + 1.7 ? Math.max(0, 1 - (t - akhir - 1.7) * 3) : Math.min(1, t * 9);
    g.current!.scale.set(s * (1 + pepet * 0.6), s * (1 - pepet), s * (1 + pepet * 0.6));
    if (t > akhir + 2.1) o.t = -1;
    invalidate();
  });
  return <group ref={g} visible={false}><Diam n="bolaku" b={bolaku} /></group>;
};

/* ------------------------------------------------- the chart from 1 to 100 */
const SEL = 0.56;
const besarnya = SEL * 10;
export const TINGGI_PAPAN = besarnya + 0.7;
const papanKayu = () => [part(kotak(besarnya + 0.5, besarnya + 0.5, 0.14, 0.06), '#c48c4c', { p: [0, 0, -0.09] })];
const kaki = (h: number) => (): Geo => [part(kotak(besarnya + 0.9, h, 1, 0.08), (v) => gradasi('#b98146', '#cf9c5f', v.y / h + 0.5), { p: [0, h / 2, 0] }), ...[-1, 1].map((s) => part(silinder(0.06, 0.06, 0.05, 16), '#8a5a2c', { p: [s * (besarnya / 2), h / 2, 0.51], r: [PI2, 0, 0] })), ...[-1, 1].map((s) => part(cincin(0.09, 0.02, 20), '#8a5a2c', { p: [s * (besarnya / 2), h / 2, 0.51] }))];
const xy = (n: number): [number, number] => { const [k, b] = petak(n); return [(k - 4.5) * SEL, (4.5 - b) * SEL]; };
/** Hundred chart on a wooden block; it folds up when it is switched on. The terms are raised plates joined by a line, in the order of the pattern. */
export const Seratus: React.FC<{ tampil: boolean; at: V3; h: number; suku: Suku[]; langkah: number; anak?: number[]; onKetuk?: (n: number) => void }> = ({ tampil, at, h, suku, langkah, anak = [], onKetuk }) => {
  const g = useRef<THREE.Group>(null);
  const t = useLuncur(tampil ? 1 : 0, 3.4);
  useFrame(() => {
    g.current!.visible = t.current > 0.01;
    g.current!.scale.setScalar(Math.max(0.01, t.current));
    g.current!.rotation.x = -(1 - t.current) * 1.1;
  });
  const warna = langkah < 0 ? WARNA.kurang : WARNA.tambah;
  const kena = suku.map((v, i) => ({ v, i })).filter((q): q is { v: number; i: number } => q.v !== null && q.v >= 1);
  return (
    <group ref={g} position={at} visible={false}>
      <Diam n={`kaki-${h}`} b={kaki(h)} />
      <group position={[0, h + besarnya / 2 + 0.24, 0]}>
        <Diam n="papan100" b={papanKayu} />
        <Cetak w={besarnya} h={besarnya} p={200} position={[0, 0, 0]} deps={[]} gambar={(q, W) => {
          const c = W / 10;
          q.fillStyle = '#ffffff';
          q.fillRect(0, 0, W, W);
          for (let n = 1; n <= 100; n++) {
            const [k, b] = petak(n);
            if ((k + b) % 2) { q.fillStyle = '#f3f6fb'; q.fillRect(k * c, b * c, c, c); }
            tulis(q, String(n), (k + 0.5) * c, (b + 0.54) * c, c * 0.46, c * 0.9, '#56616f', 'center', HURUF.biasa);
          }
          q.strokeStyle = '#cfd8e5';
          q.lineWidth = 3;
          for (let i = 0; i <= 10; i++) { q.beginPath(); q.moveTo(i * c, 0); q.lineTo(i * c, W); q.moveTo(0, i * c); q.lineTo(W, i * c); q.stroke(); }
        }} />
        {kena.map(({ v, i }, k) => {
          const [x, y] = xy(v);
          const l = kena[k + 1];
          const [x2, y2] = l ? xy(l.v) : [x, y];
          const nyambung = l && l.i === i + 1 && Math.max(Math.abs(x2 - x), Math.abs(y2 - y)) < SEL * 1.1; // only between neighbours, never across other numbers
          return (
            <React.Fragment key={i}>
              <group position={[x, y, 0.04]}>
                <Miring s={1}>
                  <mesh material={sinar(anak.includes(i) ? WARNA.biru : warna, 1)}><boxGeometry args={[SEL * 0.94, SEL * 0.94, 0.09]} /></mesh>
                  <Cetak w={SEL * 0.86} h={SEL * 0.86} p={260} position={[0, 0, 0.05]} deps={[v, warna, anak.includes(i)]} gambar={(q, W) => { q.fillStyle = anak.includes(i) ? WARNA.biru : warna; q.fillRect(0, 0, W, W); tulis(q, String(v), W / 2, W * 0.55, W * 0.6, W * 0.94, '#ffffff', 'center', HURUF.biasa); }} />
                </Miring>
              </group>
              {nyambung && <mesh position={[(x + x2) / 2, (y + y2) / 2, 0.03]} rotation={[0, 0, Math.atan2(y2 - y, x2 - x)]} scale={[Math.hypot(x2 - x, y2 - y), 0.05, 0.03]} material={sinar('#f0a63a', 1)}><boxGeometry /></mesh>}
            </React.Fragment>
          );
        })}
        {onKetuk && tampil && <Sentuh w={besarnya} h={besarnya} d={0.02} position={[0, 0, 0.12]} {...ketukan((e) => {
          const p = g.current!.worldToLocal(e.point.clone());
          const [k, b] = [Math.floor(p.x / SEL + 5), Math.floor(5 - (p.y - (h + besarnya / 2 + 0.24)) / SEL)];
          if (k >= 0 && k < 10 && b >= 0 && b < 10) onKetuk(b * 10 + k + 1);
        })} />}
      </group>
    </group>
  );
};
