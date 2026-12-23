import React from 'react';
import * as THREE from 'three';
import { sinar } from '../three/alat';
import type { AturanId, LingkunganId } from '../../math/warga';
import * as L from '../three/laku';
import * as A from '../three/alatan';
import { campur } from '../three/tokoh';
import type { Barang, Lakon, Tempat3 } from '../three/panggung';
import { DINDING_Z, Daftar, Papannya, SELOKAN, ZEBRA } from '../three/latar';
import { balokMain, bolaMain, daunKering, mobilMain, sapu, sapuLidi } from '../three/ruangan';
import { SAMPAH_GEO, bunga, lahan, tong } from '../three/taman';
import { pindah, type V3 } from '../three/model';
import { tetangga } from '../three/bangunan';

/* Module 2: every rule twice — kept (a) and ignored (b). The difference is only shown, never judged. */

export const DI_ATURAN: Record<AturanId, V3> = { mainan: [-4.5, 0, 0.4], jadwal: [0, 0, -1.2], hormat: [4.5, 0, 0.3], piket: [-4.6, 0, 0.5], waktu: [0, 0, -0.6], antre: [4.75, 0, -0.9], sampah: [-4.7, 0, 0.4], lalin: [2.6, 0, 1.6], bakti: [-1.5, 0, -1.7], sapa: [3.7, 0, -1.7] };
/** Place of the name, and the area that can be touched [w, h, d, x, z]. */
export const TANDA: Record<AturanId, V3> = { mainan: [-4.4, 2.95, 0], jadwal: [0, 3.2, -1.2], hormat: [4.5, 3.15, 0.3], piket: [-4.7, 2.75, 0.4], waktu: [0, 3.35, -1.2], antre: [4.75, 3.35, -1.4], sampah: [-4.9, 3.3, 0.4], lalin: [2.9, 0.05, 3.2], bakti: [-1.3, 3.35, -1.7], sapa: [3.6, 3.65, -1.7] };
export const AREA: Record<AturanId, [number, number, number, number, number]> = { mainan: [4.0, 2.7, 3.4, -4.6, 0.6], jadwal: [3.6, 3, 2.4, 0, -1.2], hormat: [3.8, 2.9, 3, 4.6, 0.4], piket: [4.0, 2.5, 3.6, -4.7, 0.6], waktu: [4.2, 3, 4, -0.1, -0.6], antre: [3.9, 3, 3.4, 4.8, -0.9], sampah: [3.4, 2.8, 1.8, -5.0, 0.6], lalin: [5.4, 2.4, 1.9, 3.6, 2.2], bakti: [4.0, 2.9, 1.7, -1.2, -1.8], sapa: [4.2, 3.2, 1.9, 4.3, -1.8] };
const serak = (n: number, x: number, z: number, w: number, d: number): Tempat3[] => Array.from({ length: n }, (_, i) => ({ p: [x + (((i * 0.618) % 1) - 0.5) * w, 0.02, z + (((i * 0.414 + 0.2) % 1) - 0.5) * d] as V3, r: [0, i * 1.9, 0] as V3, s: 0.42 }));
const JENIS_SAMPAH = ['kertas', 'gelas', 'botol', 'apel', 'kantong', 'pisang'] as const;
const sampah = (t: Tempat3[], s = 1, mulai = 0): Barang[] => t.map((q, i) => { const j = JENIS_SAMPAH[(i + mulai) % 6]; return { n: `sampah-${j}`, b: SAMPAH_GEO[j], a: null, b2: { ...q, s: (q.s ?? 1) * s } }; });

const [LX, LZ] = [3.05, 1.24];
const LAMPU = (o: THREE.Object3D, y: number, k: number) => { o.position.set(LX - Math.sin(0.5) * 0.17, 0.78 * (2.44 + y), LZ + Math.cos(0.5) * 0.17); o.rotation.set(0, -0.5, 0); o.scale.setScalar(Math.max(0.001, THREE.MathUtils.smoothstep(k, 0.4, 0.6))); };

export const LAKON_ATURAN: Record<LingkunganId, Lakon> = {
  rumah: {
    orang: [
      // toys
      { siapa: 'adik', a: { x: -4.05, z: 0.75, yaw: -0.75, laku: L.membuang(1.0) }, b: { x: -3.7, z: 1.5, yaw: -0.5, laku: L.bersila({ tunduk: 0.2 }) }, pegang: [{ n: 'boneka', b: A.bonekaBeruang, cara: 'satu', p: [0, -0.34, 0.05], s: 1.1, di: 'a', ada: (t) => L.putaran(t) < 0.45 }] },
      { siapa: 'ibu', f: 1, a: { x: -5.7, z: -1.3, yaw: 0.35, laku: L.tepuk }, b: { x: -5.4, z: -1.2, yaw: 0.5, laku: L.keluh } },
      // timetable
      { siapa: 'kakak', f: 0.4, a: { x: 0, z: -1.75, laku: L.menulis(0.86, 1.1) }, b: { x: 0, z: -1.75, laku: L.duduk(0.86, { tangan: [[0.13, 1.42, 0.46], [-0.13, 1.42, 0.46]], jari: ['kepal', 'kepal'], tunduk: 0.3, raut: 'biasa', condong: -0.06 }) }, pegang: [{ n: 'pensil', b: A.pensil, cara: 'satu', p: [0, 0, 0.05], r: [-0.5, 0, -0.35], s: 1.2, di: 'a' }, { n: 'gawai', b: A.gawai, cara: 'dua', p: [0, 0.06, 0.03], r: [-0.5, 0, 0], di: 'b' }] },
      // grandfather
      { siapa: 'kakek', f: 2, a: { x: 5.35, z: -0.1, yaw: -0.35, laku: L.melambai }, b: { x: 5.35, z: 0.2, yaw: -0.35, laku: (t, f) => ({ ...L.lelah(t, f), condong: 0.24, tangan: [[0.36, 1.08, 0.5], [-0.36, 1.08, 0.5]] }) }, pegang: [{ n: 'kardus', b: A.kardus, cara: 'dua', di: 'b' }] },
      { siapa: 'aku', a: { x: 3.75, z: 0.35, yaw: 0.35, laku: L.bawa }, b: { x: 3.4, z: 0.7, yaw: -0.55, laku: L.mainHp }, pegang: [{ n: 'kardus', b: A.kardus, cara: 'dua', di: 'a' }, { n: 'gawai', b: A.gawai, cara: 'dua', p: [0, 0.06, 0.02], r: [-0.5, 0, 0], di: 'b' }] },
    ],
    barang: [
      { n: 'kotakmainan', b: A.kotakMainan, a: { p: [-5.05, 0, 1.0], r: [0, 0.2, 0], s: 0.95 } },
      { n: 'boneka', b: A.bonekaBeruang, a: { p: [-5.35, 0.4, 0.95], s: 1.1 }, b2: { p: [-4.1, 0.02, 2.55], r: [0, 0.5, 0], s: 1.1 } }, { n: 'bolamain', b: bolaMain, a: { p: [-4.8, 0.5, 1.0], s: 0.6 }, b2: { p: [-2.7, 0.02, 0.7], s: 0.75 } },
      { n: 'mobilmain', b: mobilMain, a: { p: [-6.2, 0.02, -0.1], r: [0, 0.6, 0], s: 0.01 }, b2: { p: [-5.8, 0.02, 2.3], r: [0, 0.6, 0], s: 0.95 } }, { n: 'balokmain', b: () => balokMain(), a: { p: [-5.1, 0.3, 1.0], s: 0.6 }, b2: { p: [-2.7, 0.02, 2.2], r: [0, 0.4, 0], s: 0.95 } }, { n: 'balokrapi', b: () => balokMain(true), a: { p: [-6.3, 0, -0.4], s: 0.01 }, b2: { p: [-3.5, 0.02, 0.1], r: [0, -0.5, 0], s: 0.9 } },
      { n: 'mejabelajar', b: () => A.mejaKayu(2.3, 0.95, 0.92), a: { p: [0, 0, -1.1] } }, { n: 'kursibelajar', b: () => A.kursiKayu('#58b7c9', 0.62), a: { p: [0, 0, -1.82] } }, { n: 'lampumeja', b: A.lampuMeja, a: { p: [-0.85, 0.92, -1.2] } },
      { n: 'bukubelajar', b: () => pindah(A.bukuBuka('#e2653f')(), { r: [Math.PI / 2, 0, 0] }), a: { p: [-0.06, 0.96, -1.12], r: [0, Math.PI, 0], s: 0.95 }, b2: { p: [-0.06, 0.96, -1.12], r: [0, Math.PI, 0], s: 0.01 } }, { n: 'tumpuk3', b: () => A.tumpukBuku(3), a: { p: [0.78, 0.92, -1.15], s: 0.75 } }, { n: 'tumpuk2', b: () => A.tumpukBuku(2), a: { p: [0.2, 0.92, -1.1], s: 0.01 }, b2: { p: [0.15, 0.92, -0.95], r: [0, 0.3, 0], s: 0.75 } },
    ],
  },
  sekolah: {
    orang: [
      { siapa: 'teman1', a: { x: -5.6, z: 0.1, yaw: 0.35, laku: L.menyapu }, b: { x: -5.5, z: -0.7, yaw: 0.7, laku: L.bicara }, pegang: [{ n: 'sapu', b: sapu, cara: 'tongkat', di: 'a' }] },
      { siapa: 'aku', a: { x: -4.25, z: 0.45, yaw: 0.85, laku: L.membuang(1.35) }, b: { x: -4.3, z: -0.7, yaw: -0.7, laku: L.mainHp }, pegang: [{ n: 'bolakertas', b: A.bolaKertas, cara: 'satu', p: [0, -0.06, 0.06], di: 'a', ada: (t) => L.putaran(t) < 0.45 }, { n: 'gawai', b: A.gawai, cara: 'dua', p: [0, 0.06, 0.02], r: [-0.5, 0, 0], di: 'b' }] },
      { siapa: 'guru', f: 1, a: { x: -1.5, z: -2.2, yaw: 0.4, laku: L.jelaskan }, b: { x: -1.5, z: -2.2, yaw: 0.7, laku: L.bersedekap } },
      { siapa: 'teman3', f: 0.6, a: { x: -0.9, z: -0.35, laku: L.menulis(0.86, 1.2) }, b: { x: -0.9, z: -0.35, laku: L.duduk(0.86, { toleh: 0.7, raut: 'kuat', tunduk: 0 }) } },
      { siapa: 'teman4', f: 2.1, a: { x: 0.95, z: -0.35, laku: L.menulis(0.86, 1.2) }, b: { x: 1.95, z: -0.75, yaw: -0.55, laku: (t, f) => ({ ...L.berlari(t, f), raut: 'kuat' }) } },
      { siapa: 'warga3', f: 1.5, a: { x: 4.3, z: -2.75, laku: L.bicara }, b: { x: 4.3, z: -2.75, laku: L.keluh } },
      { siapa: 'teman5', a: { x: 4.0, z: -1.15, yaw: -2.5, laku: L.beri }, b: { x: 3.9, z: -1.1, yaw: 2.2, laku: L.mendorong } },
      { siapa: 'teman2', f: 1, a: { x: 5.0, z: -0.75, yaw: -1.25, laku: L.santai }, b: { x: 4.75, z: -1.0, yaw: -1.35, laku: L.menarik } },
      { siapa: 'teman6', f: 2, a: { x: 5.95, z: -0.4, yaw: -1.1, laku: L.santai }, b: { x: 5.5, z: -0.45, yaw: -1.1, laku: L.marah } },
    ],
    barang: [
      { n: 'tong', b: tong, a: { p: [-3.35, 0, 0.95], s: 0.62 } }, ...sampah(serak(7, -4.8, 0.9, 3.4, 2.8), 0.92),
      { n: 'mejasiswa', b: () => A.mejaKayu(1.55, 0.8, 0.86), a: { p: [-0.9, 0, 0.22] } }, { n: 'kursisiswa', b: () => A.kursiKayu('#4a90e2'), a: { p: [-0.9, 0, -0.45] } }, { n: 'mejasiswa', b: () => A.mejaKayu(1.55, 0.8, 0.86), a: { p: [0.95, 0, 0.22] } }, { n: 'kursisiswa', b: () => A.kursiKayu('#4a90e2'), a: { p: [0.95, 0, -0.45] } },
      { n: 'tumpuk2', b: () => A.tumpukBuku(2), a: { p: [-1.35, 0.86, 0.25], s: 0.7 } }, { n: 'tumpuk2', b: () => A.tumpukBuku(2), a: { p: [1.42, 0.86, 0.25], s: 0.7 } }, { n: 'whiteboard-k', b: () => A.papanTulis(2.6, 1.4), a: { p: [0.2, 2.25, DINDING_Z + 0.08] } }, { n: 'pintu', b: A.pintuKelas, a: { p: [2.35, 0, DINDING_Z + 0.06], s: 0.98 } },
      { n: 'kantin', b: A.kantin, a: { p: [4.75, 0, -2.15] } }, { n: 'kuemeja', b: A.piringKue, a: { p: [5.4, 1.1, -1.95], s: 0.8 }, b2: { p: [4.2, 0.02, 0.25], r: [0.1, 0.5, 0], s: 0.95 } },
    ],
  },
  masyarakat: {
    orang: [
      { siapa: 'warga2', a: { x: -5.35, z: 0.25, yaw: 0.8, laku: L.membuang(1.35) }, b: { x: -5.35, z: 0.3, yaw: 0.2, laku: L.membuang(0.75) }, pegang: [{ n: 'sampah-kantong', b: SAMPAH_GEO.kantong, cara: 'satu', p: [0, -0.4, 0.05], s: 0.6, ada: (t) => L.putaran(t) < 0.45 }] },
      { siapa: 'tetangga', f: 0.5, a: { x: ZEBRA, z: 2.3, yaw: 0, laku: L.santai, over: { raut: 'senang' }, lintas: (t) => { const u = (t % 7) / 7; const jalan = u < 0.8; return { x: ZEBRA + 0.1, z: campur(1.25, 3.05, Math.min(1, u / 0.8)), yaw: 0.25, laju: jalan ? 0.5 : 0 }; } }, b: { x: 1.95, z: 2.35, yaw: -0.9, laku: L.kaget } },
      { siapa: 'warga', f: 0, a: { x: -2.7, z: -1.6, yaw: 0.5, laku: L.menyapu }, b: { x: -2.6, z: -1.6, yaw: 0.4, laku: L.lelah }, pegang: [{ n: 'sapulidi', b: sapuLidi, cara: 'tongkat', di: 'a' }] },
      { siapa: 'rt', f: 1.4, a: { x: -1.25, z: -1.9, yaw: 0.2, laku: L.memungut }, b: { x: -1.0, z: -2.1, yaw: 0.6, laku: L.bicara } },
      { siapa: 'pedagang', f: 2.6, a: { x: 0.25, z: -1.6, yaw: -0.6, laku: L.memungut }, b: { x: 0.35, z: -1.9, yaw: -0.7, laku: L.mainHp }, pegang: [{ n: 'gawai', b: A.gawai, cara: 'dua', p: [0, 0.06, 0.02], r: [-0.5, 0, 0], di: 'b' }] },
      { siapa: 'aku', f: 0.8, a: { x: 2.55, z: -1.2, yaw: 0.6, laku: L.melambai }, b: { x: 2.2, z: -1.0, yaw: -0.8, laku: L.mainHp }, pegang: [{ n: 'gawai', b: A.gawai, cara: 'dua', p: [0, 0.06, 0.02], r: [-0.5, 0, 0], di: 'b' }] },
      { siapa: 'warga3', f: 2, a: { x: 4.6, z: -1.55, yaw: -0.5, laku: L.melambai }, b: { x: 4.6, z: -1.55, yaw: -0.3, laku: L.murung } },
    ],
    barang: [
      { n: 'tong', b: tong, a: { p: [-4.35, 0, 0.3], s: 0.66 } }, { n: 'air', b: A.air, bayang: false, a: { p: [0, 0, 0] }, gerak: (t, k, o) => { const { x0, x1, z } = SELOKAN; o.position.set((x0 + x1) / 2, campur(-0.13, 0.04, k) + 0.006 * Math.sin(t * 2.2), campur(z, z + 0.1, k)); o.scale.set(x1 - x0 + k * 0.5, 1, campur(0.55, 1.75, k)); } },
      ...sampah([[-5.9, 1.0], [-5.1, 1.25], [-4.2, 1.05], [-3.3, 1.3], [-2.3, 1.05], [-1.2, 1.25], [-0.1, 1.1]].map(([x, z], i) => ({ p: [x, 0.05, z] as V3, r: [0, i * 1.7, 0] as V3, s: 0.46 }))),
      // the street: the car waits at the crossing, or has to brake hard
      { n: 'mobilmerah', b: A.mobilBesar('#e8453c'), a: { p: [1.75, -0.03, 2.42] }, b2: { p: [0.35, -0.03, 2.42], r: [0, 0.14, 0] } }, { n: 'lampulalin', b: A.lampuLalin, a: { p: [LX, 0, LZ], r: [0, -0.5, 0], s: 0.78 } },
      { n: 'bulatan', b: A.bulatan, m: sinar('#ff3b30', 1.3), bayang: false, a: { p: [3.05, 0, 1.3] }, gerak: (_t, k, o) => LAMPU(o, 0.31, 1 - k) }, { n: 'bulatan', b: A.bulatan, m: sinar('#3ddc6a', 1.2), bayang: false, a: { p: [3.05, 0, 1.3] }, gerak: (_t, k, o) => LAMPU(o, -0.31, k) },
      { n: 'lahan', b: lahan(3.4, 0.62), a: { p: [-1.2, 0, -2.85] } }, { n: 'bunga6', b: () => Array.from({ length: 9 }, (_, i) => pindah(bunga(['#f08cc6', '#ffd23f', '#e8453c'][i % 3], 1.1), { p: [-1.4 + i * 0.35, 0, (i % 2) * 0.24 - 0.12] })).flat(), a: { p: [-1.2, 0.18, -2.85] }, b2: { p: [-1.2, 0.18, -2.85], s: 0.72 } },
      ...serak(9, -1.2, -1.2, 3.8, 1.5).map((q, i): Barang => ({ n: `daun-${i % 4}`, b: () => daunKering(i % 4), a: null, b2: { ...q, s: 1.15 } })), { n: 'karungdaun', b: SAMPAH_GEO.kantong, a: { p: [-2.0, 0, -1.0], s: 0.8 }, b2: { p: [-2.0, 0, -1.0], s: 0.01 } },
      { n: 'rumahtetangga', b: tetangga, a: { p: [5.0, 0, -2.75], s: 1.25 } }, { n: 'papanwarga', b: () => A.papanWarga(1.8, 1.0), a: { p: [-6.0, 0, -0.95], r: [0, 0.15, 0], s: 0.95 } },
    ],
  },
};
export const TulisanAturan: React.FC<{ di: LingkunganId }> = ({ di }) =>
  di === 'rumah' ? <Daftar judul="Jadwal Belajar" isi={['Senin   19.00', 'Selasa   19.00', 'Rabu   19.00', 'Kamis   19.00']} w={1.0} h={1.15} position={[1.45, 2.3, DINDING_Z + 0.06]} />
  : di === 'sekolah' ? <><Daftar judul="Daftar Piket" isi={['Senin: Raka, Nisa', 'Selasa: Tio, Ani', 'Rabu: Beni, Sari']} w={1.45} h={1.15} position={[-5.3, 2.25, DINDING_Z + 0.06]} /><Daftar judul="Tata Tertib" isi={['Datang tepat waktu', 'Berpakaian rapi', 'Menjaga kebersihan']} w={1.45} h={1.15} warna="#a8473a" position={[-3.3, 2.25, DINDING_Z + 0.06]} /><Papannya teks="Masuk pukul 07.00" w={2.2} h={0.4} warna="#26477d" position={[0.35, 2.45, DINDING_Z + 0.16]} /><Papannya teks="KANTIN" w={1.3} h={0.34} dasar="#e8654f" position={[4.75, 3.15, DINDING_Z + 0.06]} /></>
  : <Daftar judul="Peraturan Warga" isi={['Buang sampah di tong', 'Tamu wajib lapor']} w={1.6} h={0.84} warna="#2f7a4f" position={[-5.98, 1.43, -0.84]} rotation={[0, 0.15, 0]} />;
