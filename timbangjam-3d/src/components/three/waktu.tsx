import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Diam } from './alat';
import { DOF, HALUS, KACA, LOGAM, G, batang, bola, cincin, part, putar, silinder } from './model';
import { papan, type Geo } from './barang';
import { useKanvas } from './kertas';
import { jarum } from '../../math/jam';

/* The big alarm clock, the hourglass and the clock with digits. */

export const [MUKA_R, JAM_Y] = [2.55, 3.35];
const badan = (): Geo => [
  part(putar([[0, -0.5], [2.2, -0.5], [2.78, -0.42], [2.94, -0.1], [2.94, 0.24], [2.8, 0.4], [2.64, 0.36], [2.58, 0.16], [0, 0.14]], 88), '#4fa3a5', { p: [0, JAM_Y, 0], r: [Math.PI / 2, 0, 0] }),
  ...[-1, 1].flatMap((k) => [...batang([1.55 * k, 1.1, 0], [2.05 * k, 0.14, 0], 0.19, '#3d8a8c'), part(bola(20, 14), '#2f6f71', { p: [2.05 * k, 0.17, 0], s: 0.24 })]),
];
const logam = (): Geo => [
  part(cincin(2.6, 0.075, 90), '#f0cb78', { p: [0, JAM_Y, 0.36] }),
  ...[-1, 1].flatMap((k) => [
    part(putar([[0, 0.62], [0.36, 0.56], [0.66, 0.34], [0.8, 0.03], [0.84, 0], [0.76, 0.02], [0, 0.1]], 44), '#f0cb78', { p: [1.42 * k, JAM_Y + 2.62, 0], r: [0, 0, -0.5 * k] }),
    ...batang([1.24 * k, JAM_Y + 2.3, 0], [1.44 * k, JAM_Y + 2.72, 0], 0.07, '#d8a848'),
    part(bola(16, 10), '#d8a848', { p: [1.73 * k, JAM_Y + 3.2, 0], s: 0.11 }),
  ]),
  ...batang([0, JAM_Y + 2.7, 0], [0, JAM_Y + 3.12, 0], 0.05, '#d8a848'),
  part(bola(20, 14), '#f0cb78', { p: [0, JAM_Y + 3.2, 0], s: [0.2, 0.15, 0.15] }),
];
const pendek = (): Geo => [papan([[-0.13, -0.42], [0.13, -0.42], [0.12, 0.95], [0.29, 0.95], [0, 1.48], [-0.29, 0.95], [-0.12, 0.95]], 0.1, 0.03, '#d8413a', {}, true)];
const panjang = (): Geo => [papan([[-0.075, -0.55], [0.075, -0.55], [0.07, 1.72], [0.19, 1.72], [0, 2.16], [-0.19, 1.72], [-0.07, 1.72]], 0.09, 0.028, '#2f74cf', {}, true)];
const paku = (): Geo => [part(silinder(0.17, 0.2, 0.1, 32), '#f0cb78', { r: [Math.PI / 2, 0, 0] }), part(bola(18, 10), '#ffe6a8', { p: [0, 0, 0.05], s: [0.1, 0.1, 0.05] })];

/** Hands turn towards this time (minutes); the scene writes it, the clock follows. */
export type Waktuku = React.RefObject<number>;
/** Coloured slice on the face, clockwise between two moments of the short hand. */
const Juring: React.FC<{ dari: number; sampai: () => number; warna: string; r0: number; r1: number; o?: number }> = ({ dari, sampai, warna, r0, r1, o = 0.75 }) => {
  const N = 240;
  const g = useMemo(() => {
    const v: number[] = [];
    for (let i = 0; i < N; i++) {
      const [a, b] = [i, i + 1].map((k) => Math.PI / 2 - (dari / 720) * Math.PI * 2 - (k / N) * Math.PI * 2);
      const q = [[Math.cos(a) * r0, Math.sin(a) * r0], [Math.cos(a) * r1, Math.sin(a) * r1], [Math.cos(b) * r1, Math.sin(b) * r1], [Math.cos(b) * r0, Math.sin(b) * r0]];
      for (const j of [0, 2, 1, 0, 3, 2]) v.push(q[j][0], q[j][1], 0);
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    return b;
  }, [dari, r0, r1]);
  useFrame(() => g.setDrawRange(0, Math.max(0, Math.min(N, Math.round(((sampai() - dari) / 720) * N))) * 6));
  return (
    <mesh geometry={g} position={[0, 0, 0.012]}>
      <meshBasicMaterial color={warna} transparent opacity={o} depthWrite={false} toneMapped={false} />
    </mesh>
  );
};
export const Jam: React.FC<{
  t: Waktuku;
  /** small numbers of the minutes around the edge */
  menit?: boolean;
  /** colours the piece between two numbers while the short hand is on its way */
  antara?: number | null;
  /** coloured arc of a duration, from a moment to the moving time */
  lama?: { dari: number; sampai: () => number; warna: string };
  pegang?: 'pendek' | 'panjang' | null;
  children?: React.ReactNode;
}> = ({ t, menit, antara, lama, pegang, children }) => {
  const [h, m] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const tex = useKanvas(1024, 1024, (g) => {
    const [C, S] = [512, 512 / MUKA_R];
    g.fillStyle = '#fffdf7';
    g.fillRect(0, 0, 1024, 1024);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const b = i % 5 === 0;
      g.strokeStyle = b ? '#31302d' : '#a3a09a';
      g.lineWidth = b ? 11 : 4;
      g.lineCap = 'round';
      g.beginPath();
      const [r0, r1] = [(menit ? 2.13 : b ? 2.27 : 2.36) * S, (menit ? (b ? 2.03 : 2.08) : 2.44) * S];
      g.moveTo(C + Math.sin(a) * r0, C - Math.cos(a) * r0);
      g.lineTo(C + Math.sin(a) * r1, C - Math.cos(a) * r1);
      g.stroke();
    }
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = (menit ? 1.68 : 1.9) * S;
      g.fillStyle = '#222120';
      g.font = `700 ${(menit ? 0.52 : 0.62) * S}px "Google Sans", Arial, sans-serif`;
      g.fillText(String(i), C + Math.sin(a) * r, C - Math.cos(a) * r + 5);
      if (!menit) continue;
      g.fillStyle = '#2f74cf';
      g.font = `700 ${0.27 * S}px "Google Sans", Arial, sans-serif`;
      g.fillText(String((i * 5) % 60).padStart(2, '0'), C + Math.sin(a) * 2.31 * S, C - Math.cos(a) * 2.31 * S + 2);
    }
  }, [menit]);
  useFrame(() => {
    const j = jarum(((t.current % 1440) + 1440) % 1440);
    h.current!.rotation.z = -THREE.MathUtils.degToRad(j.pendek);
    m.current!.rotation.z = -THREE.MathUtils.degToRad(j.panjang);
  });
  return (
    <group>
      <Diam n="jam-badan" b={badan} />
      <Diam n="jam-logam" b={logam} m={LOGAM} />
      <group position={[0, JAM_Y, 0.17]}>
        <mesh receiveShadow>
          <circleGeometry args={[MUKA_R + 0.05, 80]} />
          <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.16} roughness={0.8} envMapIntensity={0.5} />
        </mesh>
        {antara != null && <Juring key={antara} dari={antara} sampai={() => antara + 60} warna="#ffd23f" r0={0.3} r1={menit ? 1.36 : 1.55} o={0.6} />}
        {lama && <Juring key={lama.dari} dari={lama.dari} sampai={lama.sampai} warna={lama.warna} r0={0} r1={1.55} />}
        <group ref={h} position={[0, 0, 0.12]} scale={pegang === 'pendek' ? 1.06 : 1}><Diam n="jarum-pendek" b={pendek} /></group>
        <group ref={m} position={[0, 0, 0.24]} scale={pegang === 'panjang' ? 1.05 : 1}><Diam n="jarum-panjang" b={panjang} /></group>
        <Diam n="jam-paku" b={paku} m={LOGAM} position={[0, 0, 0.32]} />
        {children}
      </group>
    </group>
  );
};

/* --- hourglass ------------------------------------------------------------------- */
/** half height of the glass; its inner radius at a distance u (0 neck … 1 end) */
const [PS_H, PS_ISI] = [1.12, 0.66];
const jari = (u: number) => 0.05 + 0.6 * Math.sin(Math.min(1, u * 1.22) * (Math.PI / 2)) ** 1.5 * (u > 0.86 ? Math.sqrt(Math.max(0, 1 - ((u - 0.86) / 0.17) ** 2 * 0.5)) : 1);
/** volume from the neck up to u, and from the far end back to u */
const VOL = Array.from({ length: 101 }, (_, i) => i / 100).reduce<number[]>((a, u, i) => [...a, i ? a[i - 1] + jari(u) ** 2 : 0], []);
const cari = (v: number) => {
  const i = VOL.findIndex((x) => x >= v);
  return i <= 0 ? 0 : (i - 1 + (v - VOL[i - 1]) / (VOL[i] - VOL[i - 1])) / 100;
};
const ISI = PS_ISI * VOL[100];
const kerangka = (): Geo => [
  ...[-1, 1].flatMap((k) => [part(putar([[0, 0], [0.92, 0], [0.98, 0.06], [0.96, 0.14], [0.82, 0.2], [0, 0.2]], 48), '#a86f3d', { p: [0, k * (PS_H + 0.02), 0], r: [k < 0 ? Math.PI : 0, 0, 0] }), part(cincin(0.62, 0.05, 40), '#8a5629', { p: [0, k * (PS_H + 0.0), 0], r: [Math.PI / 2, 0, 0] })]),
  ...[0, 1, 2].flatMap((i) => {
    const a = Math.PI / 2 + ((i + 0.5) * Math.PI * 2) / 3;
    const [x, z] = [Math.cos(a) * 0.8, Math.sin(a) * 0.8];
    return [...batang([x, -PS_H, z], [x, PS_H, z], 0.055, '#c08a53'), part(bola(14, 10), '#c08a53', { p: [x, 0, z], s: [0.1, 0.14, 0.1] })];
  }),
];
const kaca = (): Geo => [part(new THREE.LatheGeometry(Array.from({ length: 61 }, (_, i) => new THREE.Vector2(jari(Math.abs(i / 30 - 1)) + 0.035, (i / 30 - 1) * PS_H)), 48), '#ffffff')];
const pasir = (atas: boolean) => (): Geo => [part(new THREE.LatheGeometry(Array.from({ length: 41 }, (_, i) => new THREE.Vector2(Math.max(0.001, jari(atas ? i / 40 : 1 - i / 40) - 0.012), (atas ? i / 40 : i / 40 - 1) * PS_H)), 40), '#ffffff')];
export const PASIR_T = PS_H + 0.22;
/** `k`: how much has run through (0…1). `putaran`: half turns so far, so that turning it over starts it. */
export const JamPasir: React.FC<{ k: () => number; warna: string; putaran?: () => number }> = ({ k, warna, putaran }) => {
  const g = useRef<THREE.Group>(null);
  const alir = useRef<THREE.Mesh>(null);
  const [ta, tb] = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const { ma, mb, mt, pa, pb } = useMemo(() => {
    const [pa, pb] = [new THREE.Plane(), new THREE.Plane()];
    const o = { color: warna, roughness: 0.95, envMapIntensity: 0.6 };
    return { pa, pb, ma: new THREE.MeshStandardMaterial({ ...o, clippingPlanes: [pa] }), mb: new THREE.MeshStandardMaterial({ ...o, clippingPlanes: [pb] }), mt: new THREE.MeshStandardMaterial(o) };
  }, [warna]);
  useFrame(() => {
    const u = Math.max(0, Math.min(1, k()));
    const p = putaran?.() ?? 0;
    g.current!.rotation.z = Math.PI * p;
    g.current!.updateWorldMatrix(true, false);
    const w = g.current!.matrixWorld;
    const atas = cari(ISI * (1 - u)) * PS_H;
    const bawah = -cari(VOL[100] - ISI * u) * PS_H;
    pa.setComponents(0, -1, 0, atas).applyMatrix4(w);
    pb.setComponents(0, -1, 0, bawah).applyMatrix4(w);
    const ra = jari(atas / PS_H) - 0.012;
    const rb = jari(-bawah / PS_H) - 0.012;
    ta.current!.position.y = atas;
    ta.current!.scale.set(ra, 1, ra);
    ta.current!.visible = u < 0.995;
    tb.current!.position.y = bawah;
    tb.current!.scale.set(rb, Math.min(1, u * 6) * 0.16, rb);
    tb.current!.visible = u > 0.004;
    alir.current!.visible = u > 0 && u < 1 && p % 1 === 0;
    const h = -bawah - 0.06;
    alir.current!.scale.y = Math.max(0.01, h);
    alir.current!.position.y = -h / 2;
  });
  return (
    <group ref={g}>
      <Diam n="pasir-kerangka" b={kerangka} m={HALUS} />
      <mesh geometry={G('pasir-atas', pasir(true))} material={ma} />
      <mesh geometry={G('pasir-bawah', pasir(false))} material={mb} />
      <mesh ref={ta} material={mt} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1, 36]} /></mesh>
      <mesh ref={tb} material={mt}><coneGeometry args={[1, 1, 36]} /></mesh>
      <mesh ref={alir} material={mt}><cylinderGeometry args={[0.03, 0.035, 1, 10]} /></mesh>
      <Diam n="pasir-kaca" b={kaca} m={KACA} bayang={false} renderOrder={2} />
    </group>
  );
};

/* --- clock with digits --------------------------------------------------------------- */
const kotakAngka = (): Geo => [
  papan([[-1.86, 0], [1.86, 0], [1.9, 0.2], [1.72, 1.42], [1.6, 1.52], [-1.6, 1.52], [-1.72, 1.42], [-1.9, 0.2]], 0.9, 0.09, '#a86f3d', {}, true),
];
/** `isi`: "07.30", or "07" with a gap for what the child has not written yet. */
export const JamAngka: React.FC<{ isi: string; nyala?: 'biasa' | 'hijau' }> = ({ isi, nyala = 'biasa' }) => {
  const tex = useKanvas(640, 236, (g) => {
    g.fillStyle = nyala === 'hijau' ? '#e2f6e6' : '#20262d';
    g.fillRect(0, 0, 640, 236);
    g.fillStyle = nyala === 'hijau' ? '#1d7a43' : '#ffe08a';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = '700 208px "Google Sans", Arial, sans-serif';
    const [j, m] = isi.split('.');
    g.fillText(j, 166, 130);
    g.fillText(m, 474, 130);
    g.beginPath();
    g.arc(320, 184, 17, 0, 7);
    g.fill();
  }, [isi, nyala]);
  return (
    <group rotation={[-0.32, 0, 0]}>
      <Diam n="angka-kotak" b={kotakAngka} m={DOF} />
      <mesh position={[0, 0.8, 0.462]}>
        <planeGeometry args={[3.12, 1.15]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};
/** Keeps the scene drawing while `aktif` is true. */
export const Terus: React.FC<{ aktif: boolean }> = ({ aktif }) => {
  const invalidate = useThree((s) => s.invalidate);
  useFrame(() => void (aktif && invalidate()));
  return null;
};
