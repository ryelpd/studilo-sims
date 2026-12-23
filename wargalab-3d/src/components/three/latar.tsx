import React from 'react';
import { Diam } from './alat';
import { Cetak, HURUF, tulis } from './adegan';
import { DOF, batang, gradasi, kotak, part, pindah, silinder, type Geo } from './model';
import { jendela } from './bangunan';
import { lukisan } from './ruangan';
import { HIJAU, HIJAU_MUDA, Rimbun, daunPohon, kayuPohon, semak } from './pohon';
import type { LingkunganId } from '../../math/warga';

/* The three settings: floor and back wall of a house, of a school, and a street with grass. Floor at y = 0. */

export const [LW, LD] = [13.8, 6.7];
/** Height of the floor above the table. */
export const LY = 0.36;
const Z0 = -LD / 2;
export const TEMBOK = 3.5;
const lantai = (a: string, papanKayu: boolean): Geo => [
  part(kotak(LW + 0.24, 0.3, LD + 0.24, 0.06), '#b0a697', { p: [0, -0.2, 0] }), part(kotak(LW, 0.08, LD, 0.01), a, { p: [0, -0.04, 0] }),
  ...(papanKayu
    ? Array.from({ length: 13 }, (_, i) => part(kotak(LW, 0.012, 0.022, 0.003), gradasi(a, '#7a5230', 0.45), { p: [0, 0.002, Z0 + ((i + 1) * LD) / 14] }))
    : [...Array.from({ length: 13 }, (_, i) => part(kotak(0.02, 0.012, LD, 0.003), gradasi(a, '#8b8577', 0.35), { p: [-LW / 2 + ((i + 1) * LW) / 14, 0.002, 0] })), ...Array.from({ length: 6 }, (_, i) => part(kotak(LW, 0.012, 0.02, 0.003), gradasi(a, '#8b8577', 0.35), { p: [0, 0.002, Z0 + ((i + 1) * LD) / 7] }))]),
];
const tembok = (a: string, bawah: string, lis: string): Geo => [
  part(kotak(LW + 0.1, TEMBOK, 0.14, 0.02), a, { p: [0, TEMBOK / 2, Z0 + 0.02] }), part(kotak(LW, 1.0, 0.05, 0.01), bawah, { p: [0, 0.5, Z0 + 0.1] }), part(kotak(LW, 0.08, 0.1, 0.02), lis, { p: [0, 1.03, Z0 + 0.12] }), part(kotak(LW, 0.16, 0.08, 0.02), lis, { p: [0, 0.08, Z0 + 0.14] }), part(kotak(LW + 0.24, 0.12, 0.26, 0.03), lis, { p: [0, TEMBOK, Z0 + 0.02] }),
  ...[-1, 1].flatMap((s) => [part(kotak(0.14, TEMBOK, 2.0, 0.02), gradasi(a, '#b98a5a', 0.14), { p: [s * (LW / 2 + 0.02), TEMBOK / 2, Z0 + 1.0] }), part(kotak(0.26, 0.12, 2.1, 0.03), lis, { p: [s * (LW / 2 + 0.02), TEMBOK, Z0 + 1.0] })]),
];
const tirai = (x: number, w: number, c: string): Geo => [part(silinder(0.035, 0.035, w + 0.9, 12), '#a86f3d', { p: [x, 2.98, Z0 + 0.24], r: [0, 0, Math.PI / 2] }), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => part(silinder(0.06, 0.095, 1.7, 12), i % 2 ? c : gradasi(c, '#ffffff', 0.22), { p: [x + s * (w / 2 + 0.28 - i * 0.11), 2.12, Z0 + 0.24 + (i % 2) * 0.03] })))];
const rumah = (): Geo => [...lantai('#d3a06a', true), ...tembok('#fbe9cf', '#f3d3a8', '#fffaf0'), ...jendela(-4.7, 2.2, Z0 + 0.12, 1.5, 1.2), ...tirai(-4.7, 1.5, '#5aa58c'), ...jendela(4.7, 2.2, Z0 + 0.12, 1.5, 1.2), ...tirai(4.7, 1.5, '#e58a5b'), ...pindah(lukisan(1.05, 0.8), { p: [-1.9, 2.35, Z0 + 0.14] })];
const sekolah = (): Geo => [...lantai('#e9e3d4', false), ...tembok('#fdf6e3', '#8ec5b0', '#ffffff')];

/** Ditch along the road: between these x, at this z. */
export const SELOKAN = { x0: -LW / 2 + 0.1, x1: 1.5, z: 1.12, l: 0.62 };
export const JALAN = { z: 2.42, l: 1.86 };
export const ZEBRA = 4.3;
const masyarakat = (): Geo => {
  const { x0, x1, z, l } = SELOKAN;
  const [a, b] = [z - l / 2, z + l / 2];
  const W = LW;
  return [
    part(kotak(W + 0.24, 0.16, LD + 0.24, 0.05), '#9a8a72', { p: [0, -0.27, 0] }),
    // grass, with the ditch left open
    part(kotak(W, 0.2, a - Z0, 0.01), '#8fc768', { p: [0, -0.1, (Z0 + a) / 2] }), part(kotak(W / 2 - x1, 0.2, l, 0.01), '#8fc768', { p: [(W / 2 + x1) / 2, -0.1, z] }), part(kotak(W / 2 + x0, 0.2, l, 0.01), '#cfc9bd', { p: [(x0 - W / 2) / 2, -0.1, z] }),
    ...[a, b].map((q) => part(kotak(x1 - x0 + 0.1, 0.23, 0.09, 0.02), '#cfc9bd', { p: [(x0 + x1) / 2, -0.075, q] })), part(kotak(0.09, 0.23, l, 0.02), '#cfc9bd', { p: [x1, -0.075, z] }), part(kotak(x1 - x0, 0.03, l, 0.005), '#8f877a', { p: [(x0 + x1) / 2, -0.185, z] }),
    // pavement and road
    part(kotak(W, 0.2, JALAN.z - JALAN.l / 2 - b, 0.01), '#d9d4ca', { p: [0, -0.1, (JALAN.z - JALAN.l / 2 + b) / 2] }), part(kotak(W, 0.17, LD / 2 - JALAN.z + JALAN.l / 2, 0.01), '#7b8088', { p: [0, -0.115, (LD / 2 + JALAN.z - JALAN.l / 2) / 2] }),
    ...Array.from({ length: 9 }, (_, i) => -W / 2 + 0.75 + i * 1.5).filter((x) => Math.abs(x - ZEBRA) > 1.4).map((x) => part(kotak(0.8, 0.012, 0.09, 0.003), '#ffffff', { p: [x, -0.028, JALAN.z] })),
    ...Array.from({ length: 6 }, (_, i) => part(kotak(0.26, 0.012, JALAN.l - 0.12, 0.003), '#ffffff', { p: [ZEBRA + (i - 2.5) * 0.44, -0.028, JALAN.z] })),
    ...Array.from({ length: 70 }, (_, i) => { const r = (k: number) => { const q = Math.sin(i * 73.1 * k + k * 19.7) * 43758.5; return q - Math.floor(q); }; const [x, q] = [(r(1) - 0.5) * (W - 0.6), Z0 + 0.3 + r(2) * (a - Z0 - 0.6)]; return batang([x, 0, q], [x + 0.03, 0.12 + r(3) * 0.06, q], 0.012, i % 2 ? '#6fae4b' : '#7dbb56'); }).flat(),
  ];
};
/** A list with a title, as it hangs on a wall. */
export const Daftar: React.FC<{ judul: string; isi: string[]; w: number; h: number; warna?: string } & Omit<React.JSX.IntrinsicElements['mesh'], 'ref' | 'args'>> = ({ judul, isi, w, h, warna = '#26477d', ...rest }) => (
  <Cetak w={w} h={h} p={260} deps={[judul, isi.join('|'), warna]} gambar={(g, W, H) => {
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, W, H);
    const k = H / (isi.length + 1.9);
    g.fillStyle = warna; g.fillRect(0, 0, W, k * 1.35);
    tulis(g, judul, W / 2, k * 0.72, k * 0.86, W * 0.9, '#ffffff');
    isi.forEach((t, i) => tulis(g, t, W * 0.08, k * (2 + i), k * 0.68, W * 0.86, '#31302d', 'left', HURUF.biasa));
    g.strokeStyle = warna; g.lineWidth = W * 0.02; g.strokeRect(0, 0, W, H);
  }} {...rest} />
);
export const Papannya: React.FC<{ teks: string; w: number; h: number; warna?: string; dasar?: string } & Omit<React.JSX.IntrinsicElements['mesh'], 'ref' | 'args'>> = ({ teks, w, h, warna = '#ffffff', dasar, ...rest }) => (
  <Cetak w={w} h={h} p={260} bening={!dasar} deps={[teks, warna, dasar]} gambar={(g, W, H) => { g.clearRect(0, 0, W, H); if (dasar) { g.fillStyle = dasar; g.fillRect(0, 0, W, H); } tulis(g, teks, W / 2, H / 2, H * 0.72, W * 0.92, warna); }} {...rest} />
);
export const DINDING_Z = Z0 + 0.1;
const Pohonnya: React.FC<{ x: number; z: number; s: number }> = ({ x, z, s }) => <Rimbun n={`pohon-${s}`} kayu={kayuPohon(s)} daun={daunPohon(s, HIJAU_MUDA, 0.17)} position={[x, 0, z]} />;
export const Latar: React.FC<{ di: LingkunganId }> = ({ di }) => (
  <>
    <Diam n={`latar-${di}`} b={{ rumah, sekolah, masyarakat }[di]} m={DOF} />
    {di === 'masyarakat' && <><Pohonnya x={-6.0} z={-2.7} s={1.2} /><Pohonnya x={6.05} z={-2.75} s={1.25} />{[[-1.6, -3.0], [-0.7, -3.1], [4.3, -3.05]].map(([x, z]) => <Rimbun key={x} n="semak-1" daun={semak(1, HIJAU)} position={[x, 0, z]} />)}</>}
  </>
);
