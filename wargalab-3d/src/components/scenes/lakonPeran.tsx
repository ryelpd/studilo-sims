import React from 'react';
import type { LingkunganId, TokohId } from '../../math/warga';
import * as L from '../three/laku';
import * as A from '../three/alatan';
import { mondar, type Lakon } from '../three/panggung';
import { DINDING_Z, Daftar, Papannya } from '../three/latar';
import { karpet, potTanah, sapu, sofa } from '../three/ruangan';
import { SAMPAH_GEO, bunga, tong } from '../three/taman';
import { pindah, type V3 } from '../three/model';
import { tetangga } from '../three/bangunan';

/* Module 1: everybody at work, each in the role he or she has there. The order of the people follows TOKOH. */

export const TOKOH: Record<LingkunganId, TokohId[]> = {
  rumah: ['ayah', 'ibu', 'adik', 'kakak', 'aku-rumah'],
  sekolah: ['guru', 'kepsek', 'pustakawan', 'aku-sekolah', 'kebersihan'],
  masyarakat: ['ronda', 'rt', 'dokter', 'pedagang', 'warga', 'aku-masyarakat'],
};
/** Middle of everybody, for the name tag, the ring and the camera. */
export const DI: Record<TokohId, V3> = {
  ayah: [-4.75, 0, -2.0], ibu: [-0.5, 0, -1.55], adik: [0.62, 0, -1.5], kakak: [4.55, 0, -1.75], 'aku-rumah': [-2.1, 0, 1.2],
  guru: [-5.75, 0, -1.9], kepsek: [0.45, 0, -1.7], pustakawan: [5.5, 0, -1.5], 'aku-sekolah': [-2.3, 0, 0.55], kebersihan: [2.7, 0, 1.0],
  ronda: [-3.55, 0, -1.35], rt: [-1.35, 0, -1.3], dokter: [1.35, 0, -1.2], pedagang: [5.05, 0, -1.55], warga: [-5.2, 0, 1.8], 'aku-masyarakat': [2.75, 0, 1.2],
};
/** Height at which the name hangs. */
export const TINGGI: Partial<Record<TokohId, number>> = { ibu: 2.3, adik: 2.35, 'aku-sekolah': 1.95, 'aku-rumah': 2.25, 'aku-masyarakat': 2.25, kakak: 2.45 };
const di = (t: TokohId) => ({ x: DI[t][0], z: DI[t][2] });
export const LAKON: Record<LingkunganId, Lakon> = {
  rumah: {
    orang: [
      { siapa: 'ayah', a: { ...di('ayah'), laku: L.mengaduk(1.32) }, pegang: [{ n: 'spatula', b: A.spatula, cara: 'satu', r: [0.25, 0, 0.1] }] },
      { siapa: 'ibu', f: 1, a: { ...di('ibu'), yaw: 0.1, laku: L.duduk(0.88, { tangan: [[0.27, 1.34, 0.5], [-0.27, 1.34, 0.5]], tunduk: 0.2 }) }, pegang: [{ n: 'bukuibu', b: A.bukuBuka('#e2653f'), cara: 'dua', p: [0, 0.12, 0], r: [-0.42, 0, 0] }] },
      { siapa: 'adik', f: 2, a: { ...di('adik'), yaw: -0.3, laku: L.duduk(1.2, { kaki: [[0.15, 0.5, 0.66], [-0.15, 0.5, 0.66]], toleh: -0.4 }) } },
      { siapa: 'kakak', f: 0.7, a: { ...di('kakak'), laku: L.mengelap(1.12) }, pegang: [{ n: 'lap', b: A.lap, cara: 'satu' }] },
      { siapa: 'aku', a: { ...di('aku-rumah'), yaw: 0.35, laku: L.menyapu }, pegang: [{ n: 'sapu', b: sapu, cara: 'tongkat' }] },
    ],
    barang: [
      { n: 'kompor', b: A.kompor, a: { p: [-4.55, 0, -1.25] } }, { n: 'sofa', b: () => sofa(2.7, '#5a9fb0'), a: { p: [0.05, 0, -2.2], s: 1.2 } }, { n: 'karpet', b: () => karpet(2.0, 1.05, '#f7dcc0', '#d9774f'), a: { p: [0.1, 0, -0.35] } },
      { n: 'mejamakan', b: () => A.mejaKayu(2.7, 1.15, 0.86), a: { p: [4.5, 0, -0.95] } }, { n: 'kuemeja', b: A.piringKue, a: { p: [5.35, 0.86, -0.85], s: 1.1 } }, { n: 'kursia', b: () => A.kursiKayu('#e8659c'), a: { p: [3.0, 0, -0.2], r: [0, -0.9, 0] } },
      { n: 'kotakmainan', b: A.kotakMainan, a: { p: [4.7, 0, 1.75], r: [0, -0.3, 0], s: 0.95 } }, { n: 'boneka', b: A.bonekaBeruang, a: { p: [4.5, 0.42, 1.75], r: [0, -0.2, 0], s: 1.15 } }, { n: 'pot', b: () => [...potTanah(), ...[0, 1, 2, 3, 4, 5].flatMap((i) => pindah(bunga(['#f08cc6', '#ffd23f', '#e8453c'][i % 3], 1.1), { p: [Math.cos(i * 1.05) * 0.18, 0.44, Math.sin(i * 1.05) * 0.18], r: [Math.sin(i * 1.05) * 0.3, 0, -Math.cos(i * 1.05) * 0.3] }))], a: { p: [-6.1, 0, 1.9] } },
    ],
  },
  sekolah: {
    orang: [
      { siapa: 'guru', a: { ...di('guru'), yaw: 0.25, laku: (t, f) => ({ ...L.jelaskan(t, f), tangan: [[0.86, 1.8 + 0.06 * Math.sin(t * 1.4), -0.02], [-0.42, 1.4 + 0.08 * Math.sin(t * 2.1), 0.38]], siku: [[0.6, -1, -0.2], [-1, -0.6, -0.1]], jari: ['tunjuk', 'buka'], telapak: [[0, 0, 1], [0.4, 0.9, 0.3]], ujung: [[1.7, 2.0, -0.3, 0.8], [0, 0, 0, 0]] }) } },
      { siapa: 'kepsek', f: 1, a: { ...di('kepsek'), laku: L.melambai, lintas: mondar(-0.5, 1.7, -1.7, 0.8) }, pegang: [{ n: 'klip', b: A.klipbord, cara: 'satu', tangan: 0, p: [0.02, 0.05, 0.1], r: [0.1, 0, 0] }] },
      { siapa: 'pustakawan', a: { ...di('pustakawan'), yaw: -0.45, laku: L.meraih }, pegang: [{ n: 'bukub', b: A.bukuTutup('#4a90e2'), cara: 'satu', p: [0, 0.12, 0.08], r: [0, 0.2, 0], s: 0.8 }, { n: 'bukuk', b: A.bukuTutup('#5aa469'), cara: 'satu', tangan: 0, p: [-0.06, 0.1, 0.06], r: [0, 0, 0.1], s: 0.8 }] },
      { siapa: 'aku', a: { ...di('aku-sekolah'), yaw: 0, laku: L.menulis(0.86, 1.2) }, pegang: [{ n: 'pensil', b: A.pensil, cara: 'satu', p: [0, 0, 0.05], r: [-0.5, 0, -0.35], s: 1.2 }] },
      { siapa: 'kebersihan', a: { ...di('kebersihan'), yaw: -0.3, laku: L.mengepel }, pegang: [{ n: 'pel', b: A.kainPel, cara: 'tongkat' }] },
    ],
    barang: [
      { n: 'whiteboard', b: () => A.papanTulis(3.5, 1.6), a: { p: [-3.3, 2.2, DINDING_Z + 0.08] } }, { n: 'mejasiswa', b: () => A.mejaKayu(1.55, 0.8, 0.86), a: { p: [-2.3, 0, 1.12] } }, { n: 'kursisiswa', b: () => A.kursiKayu('#4a90e2'), a: { p: [-2.3, 0, 0.45] } },
      { n: 'bukubuka-m', b: () => pindah(A.bukuBuka('#5aa469')(), { r: [Math.PI / 2, 0, 0] }), a: { p: [-2.36, 0.9, 1.06], r: [0, Math.PI, 0], s: 0.86 } }, { n: 'tumpuk3', b: () => A.tumpukBuku(3), a: { p: [-1.78, 0.86, 1.2], s: 0.7 } },
      { n: 'mejasiswa', b: () => A.mejaKayu(1.55, 0.8, 0.86), a: { p: [-4.7, 0, 1.12] } }, { n: 'kursisiswa', b: () => A.kursiKayu('#4a90e2'), a: { p: [-4.7, 0, 0.45] } }, { n: 'tumpuk2', b: () => A.tumpukBuku(2), a: { p: [-4.9, 0.86, 1.1], s: 0.7 } },
      { n: 'rakbuku', b: () => A.rakBuku(3.1, 3), a: { p: [4.75, 0, -2.75] } }, { n: 'pintu', b: A.pintuKelas, a: { p: [1.0, 0, DINDING_Z + 0.06] } }, { n: 'jam', b: A.jamDinding, a: { p: [-0.55, 2.75, DINDING_Z + 0.07] } }, { n: 'jam-m', b: A.jarum(0.24, 0.022), a: { p: [-0.55, 2.75, DINDING_Z + 0.1] } }, { n: 'jam-j', b: A.jarum(0.17, 0.032), a: { p: [-0.55, 2.75, DINDING_Z + 0.105], r: [0, 0, 2.62] } },
      { n: 'tumpuk4', b: () => A.tumpukBuku(4), a: { p: [6.1, 0, 0.5], s: 1.0 } }, { n: 'kerucut', b: A.kerucut, a: { p: [5.0, 0, 1.9] } },
    ],
  },
  masyarakat: {
    orang: [
      { siapa: 'ronda', a: { ...di('ronda'), laku: L.santai, lintas: mondar(-4.0, -3.0, -1.35, 0.6) }, pegang: [{ n: 'senter', b: A.senter, cara: 'satu', p: [0, 0, 0.08] }] },
      { siapa: 'rt', f: 1.4, a: { ...di('rt'), laku: L.melambai }, pegang: [{ n: 'klip', b: A.klipbord, cara: 'satu', tangan: 0, p: [0.0, 0.05, 0.1], r: [0.1, 0, 0] }] },
      { siapa: 'dokter', f: 2, a: { ...di('dokter'), laku: L.bicara, over: { tangan: [[0.44, 1.04, 0.1], [-0.44, 1.42, 0.42]] } }, pegang: [{ n: 'tasdokter', b: A.tasDokter, cara: 'satu', tangan: 0 }] },
      { siapa: 'pedagang', f: 0.4, a: { ...di('pedagang'), laku: L.bicara, over: { p: [0, 1.09, 0] } } },
      { siapa: 'warga', a: { ...di('warga'), yaw: 0.35, laku: L.menyapu }, pegang: [{ n: 'sapu', b: sapu, cara: 'tongkat' }] },
      { siapa: 'aku', a: { ...di('aku-masyarakat'), yaw: 0.95, laku: L.membuang(1.35) }, pegang: [{ n: 'bolakertas', b: A.bolaKertas, cara: 'satu', p: [0, -0.06, 0.06], ada: (t) => L.putaran(t) < 0.45 }] },
    ],
    barang: [
      { n: 'pos', b: A.posRonda, a: { p: [-5.3, 0, -2.25], s: 0.98 } }, { n: 'kentongan', b: A.kentongan, a: { p: [-4.05, 2.2, -1.42] }, gerak: (t, _k, o) => void (o.rotation.z = 0.06 * Math.sin(t * 1.7)) }, { n: 'klinik', b: A.klinik, a: { p: [1.45, 0, -2.6], s: 0.95 } },
      { n: 'rumahtetangga', b: tetangga, a: { p: [-1.5, 0, -2.65], s: 1.25 } }, { n: 'gerobak', b: A.gerobak, a: { p: [5.05, 0, -0.8], s: 0.96 } }, { n: 'timbangan', b: A.timbangan, a: { p: [5.85, 1.06, -0.55] } }, { n: 'tong', b: tong, a: { p: [3.6, 0, 1.62], s: 0.66 } },
      { n: 'daunkering-a', b: SAMPAH_GEO.kertas, a: { p: [-4.6, 0, 2.5], s: 0.5 } },
    ],
  },
};
export const Tulisan: React.FC<{ di: LingkunganId }> = ({ di: d }) =>
  d === 'rumah' ? <Daftar judul="Jadwal Belajar" isi={['Senin   19.00', 'Selasa   19.00', 'Rabu   19.00', 'Kamis   19.00']} w={0.95} h={1.1} position={[2.15, 2.3, DINDING_Z + 0.06]} />
  : d === 'sekolah' ? <><Papannya teks="Peran dan Tanggung Jawab" w={3.1} h={0.42} warna="#26477d" position={[-3.3, 2.72, DINDING_Z + 0.16]} /><Papannya teks="Rumah · Sekolah · Masyarakat" w={2.9} h={0.32} warna="#2f7a4f" position={[-3.3, 2.24, DINDING_Z + 0.16]} /><Papannya teks="PERPUSTAKAAN" w={2.2} h={0.36} dasar="#2f7a4f" position={[4.75, 2.86, DINDING_Z + 0.06]} /></>
  : <><Papannya teks="POS RONDA" w={1.4} h={0.3} position={[-5.3, 2.12, -1.37]} /><Papannya teks="KLINIK" w={0.95} h={0.32} position={[1.75, 2.28, -1.9]} /></>;
