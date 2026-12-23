import type { InteraksiId } from '../../math/warga';
import * as L from '../three/laku';
import * as A from '../three/alatan';
import type { Lakon } from '../three/panggung';
import { daunKering, sapu, sapuLidi, bolaMain } from '../three/ruangan';
import { SAMPAH_GEO, tong } from '../three/taman';
import { campur } from '../three/tokoh';
import { KE_KANAN as KA, KE_KIRI as KI } from './bersama';

/* Module 3: nine meetings, each in harmony (a) and in a quarrel (b). The stage is 4.3 × 3.2; one party left, the other right. */

const pinggang = (t: number) => [[0.42, 1.04, 0.1], [-0.4, 1.5 + 0.05 * Math.sin(t * 5), 0.45]] as [[number, number, number], [number, number, number]];
const marahSila = L.bersila({ raut: 'marah', tangan: [[0.42, 0.75, 0.42], [-0.3, 0.95, 0.6]], jari: ['kepal', 'tunjuk'], tunduk: 0 });
const kesalSila = L.bersila({ raut: 'sedih', tangan: [[0.3, 0.5, 0.42], [-0.3, 0.5, 0.42]], tunduk: 0.3 });
const usulSila = L.bersila({ tangan: [[0.4, 0.42, 0.4], [-0.42, 1.55, 0.14]], siku: [[1, -0.6, -0.1], [-1, 0, 0.2]] });
const bicaraSila = L.bersila({ tangan: [[0.44, 0.78, 0.44], [-0.44, 0.72, 0.46]], telapak: [[-0.4, 0.9, 0.3], [0.4, 0.9, 0.3]] });
export const LAKON_INTERAKSI: Record<InteraksiId, Lakon> = {
  'rumah-ii': {
    orang: [
      { siapa: 'aku', a: { x: -0.72, z: 0.1, yaw: KA, laku: L.bicara }, b: { x: -1.05, z: 0.35, yaw: -0.5, laku: L.bersedekap, over: { toleh: -0.5 } } },
      { siapa: 'ibu', f: 1.6, a: { x: 0.72, z: 0, yaw: KI, laku: L.dengar }, b: { x: 0.95, z: 0, yaw: KI, laku: L.murung } },
    ],
  },
  'rumah-ik': {
    orang: [
      { siapa: 'ayah2', a: { x: -1.25, z: -0.1, yaw: KA, laku: bicaraSila }, b: { x: -1.25, z: -0.1, yaw: KA, laku: marahSila } },
      { siapa: 'ibu', f: 1, a: { x: 0.35, z: -0.95, yaw: -0.4, laku: L.bersila() }, b: { x: 0.35, z: -0.95, yaw: -0.4, laku: marahSila } },
      { siapa: 'kakak', f: 2, a: { x: 1.35, z: -0.35, yaw: -0.8, laku: usulSila }, b: { x: 1.35, z: -0.35, yaw: -0.8, laku: marahSila } },
      { siapa: 'aku', f: 3, a: { x: 1.0, z: 0.75, yaw: -1.0, laku: L.bersila() }, b: { x: 1.05, z: 0.75, yaw: 0.3, laku: kesalSila } },
    ],
    barang: [{ n: 'tikar', b: () => A.tikar(3.9, 2.7), a: { p: [0, 0, 0] } }, { n: 'mejakecil', b: () => A.mejaKayu(1.05, 0.75, 0.36), a: { p: [-0.1, 0.02, 0.25] } }, { n: 'kuemeja', b: A.piringKue, a: { p: [-0.1, 0.38, 0.25], s: 0.75 } }],
  },
  'rumah-kk': {
    orang: [
      { siapa: 'ayah2', a: { x: -0.95, z: -0.35, yaw: KA, laku: L.beri }, b: { x: -0.95, z: -0.35, yaw: KA, laku: L.marah }, pegang: [{ n: 'kuemeja', b: A.piringKue, cara: 'dua', p: [0, 0.04, 0.05], s: 0.85, di: 'a' }] },
      { siapa: 'aku', f: 1, a: { x: -1.55, z: 0.65, yaw: KA, laku: L.melambai }, b: { x: -1.6, z: 0.65, yaw: 0.2, laku: L.murung } },
      { siapa: 'warga2', f: 2, a: { x: 0.9, z: -0.35, yaw: KI, laku: L.beri }, b: { x: 0.95, z: -0.35, yaw: KI, laku: L.marah } },
      { siapa: 'tetangga', f: 3, a: { x: 1.5, z: 0.65, yaw: KI, laku: L.melambai }, b: { x: 1.55, z: 0.65, yaw: -0.2, laku: L.tutupTelinga } },
    ],
  },
  'sekolah-ii': {
    orang: [
      { siapa: 'aku', a: { x: -0.62, z: 0.1, yaw: 1.3, laku: L.ulur }, b: { x: -0.62, z: 0.1, yaw: 1.5, laku: L.menarik } },
      { siapa: 'teman2', f: Math.PI, a: { x: 0.62, z: 0.1, yaw: -1.3, laku: L.beri }, b: { x: 0.62, z: 0.1, yaw: -1.5, laku: L.menarik }, pegang: [{ n: 'buku-b', b: A.bukuTutup('#4a90e2'), cara: 'dua', p: [0, 0.03, 0.12], r: [-0.9, 0, 0], di: 'a' }] },
    ],
    barang: [{ n: 'buku-b', b: A.bukuTutup('#4a90e2'), a: { p: [0.1, 1.05, 0.1], s: 0.01 }, b2: { p: [0, 1.0, 0.1], r: [-0.3, 0, 0], s: 1 }, gerak: (t, k, o) => void (o.position.x = campur(0.1, 0.045 * Math.sin(t * 4), k)) }, { n: 'tumpuk4', b: () => A.tumpukBuku(4), a: { p: [1.55, 0, -0.9] } }],
  },
  'sekolah-ik': {
    orang: [
      { siapa: 'guru', a: { x: -1.3, z: -0.3, yaw: KA, laku: L.jelaskan }, b: { x: -1.3, z: -0.3, yaw: 0.7, laku: L.keluh } },
      { siapa: 'aku', f: 1, a: { x: 0.4, z: -0.6, yaw: -0.8, laku: usulSila }, b: { x: 0.4, z: -0.6, yaw: 0.7, laku: L.bersila({ tangan: [[0.3, 0.95, 0.5], [-0.3, 0.95, 0.5]], telapak: [[0, 0, 1], [0, 0, 1]] }) } },
      { siapa: 'teman3', f: 2, a: { x: 1.45, z: -0.5, yaw: -0.9, laku: L.bersila() }, b: { x: 1.45, z: -0.5, yaw: -0.9, laku: L.bersila({ tangan: [[0.3, 0.95, 0.5], [-0.3, 0.95, 0.5]], telapak: [[0, 0, 1], [0, 0, 1]], raut: 'kuat' }) } },
      { siapa: 'teman2', f: 3, a: { x: 0.95, z: 0.65, yaw: -1.0, laku: L.bersila() }, b: { x: 0.95, z: 0.65, yaw: 0.2, laku: L.bersila({ tangan: [[0.13, 0.72, 0.42], [-0.13, 0.72, 0.42]], tunduk: 0.35, raut: 'biasa' }) }, pegang: [{ n: 'gawai', b: A.gawai, cara: 'dua', p: [0, 0.06, 0.02], r: [-0.6, 0, 0], di: 'b' }] },
    ],
    barang: [{ n: 'papankecil', b: () => A.papanWarga(1.5, 0.9), a: { p: [-1.25, 0, -1.15], r: [0, 0.35, 0] } }],
  },
  'sekolah-kk': {
    orang: [
      { siapa: 'merah1', a: { x: -0.85, z: 0.35, yaw: 1.2, laku: L.berlari }, b: { x: -0.62, z: 0.2, yaw: 1.2, laku: L.marah } },
      { siapa: 'merah2', f: 1, a: { x: -1.55, z: -0.7, yaw: 0.9, laku: L.berlari }, b: { x: -1.45, z: -0.5, yaw: 1.0, laku: L.bersedekap, over: { toleh: 0 } } },
      { siapa: 'biru1', f: 2, a: { x: 0.85, z: 0.3, yaw: -1.2, laku: L.berlari }, b: { x: 0.62, z: 0.2, yaw: -1.2, laku: L.marah } },
      { siapa: 'biru2', f: 3, a: { x: 1.5, z: -0.7, yaw: -0.9, laku: L.berlari }, b: { x: 1.45, z: -0.5, yaw: -1.0, laku: L.keluh } },
    ],
    barang: [{ n: 'bolamain', b: bolaMain, a: { p: [0, 0, 0.55], s: 0.72 }, b2: { p: [0.1, 0, 1.15], s: 0.72 }, gerak: (t, k, o) => { const u = 1 - k; o.position.x += 0.34 * Math.sin(t * 2.4) * u; o.rotation.z = -1.5 * Math.sin(t * 2.4) * u; } }],
  },
  'masyarakat-ii': {
    orang: [
      { siapa: 'warga', a: { x: -1.15, z: 0.45, yaw: KA, laku: L.usul }, b: { x: -1.15, z: 0.45, yaw: KA, laku: L.marah }, pegang: [{ n: 'kantongbelanja', b: A.kantongBelanja, cara: 'satu', tangan: 0 }] },
      { siapa: 'pedagang', f: 2, a: { x: 0.85, z: -0.75, yaw: -0.45, laku: L.bicara }, b: { x: 0.85, z: -0.75, yaw: -0.55, laku: L.marah, over: { tangan: pinggang(0) } } },
    ],
    barang: [{ n: 'gerobak', b: A.gerobak, a: { p: [0.85, 0, -0.05], s: 0.94 } }],
  },
  'masyarakat-ik': {
    orang: [
      { siapa: 'rt', a: { x: -1.3, z: -0.1, yaw: KA, laku: L.bicara }, b: { x: -1.3, z: -0.1, yaw: KA, laku: L.tahan } },
      { siapa: 'warga2', f: 1, a: { x: 0.25, z: -0.7, yaw: -0.8, laku: L.usul }, b: { x: 0.4, z: -0.65, yaw: 0.9, laku: L.marah } },
      { siapa: 'warga', f: 2, a: { x: 1.6, z: -0.75, yaw: -0.8, laku: L.dengar }, b: { x: 1.45, z: -0.5, yaw: -0.9, laku: L.marah } },
      { siapa: 'pedagang', f: 3, a: { x: 1.05, z: 0.6, yaw: -1.0, laku: L.dengar }, b: { x: 1.0, z: 0.65, yaw: -0.3, laku: L.keluh } },
    ],
  },
  'masyarakat-kk': {
    orang: [
      { siapa: 'warga', a: { x: -0.95, z: 0.15, yaw: 0.7, laku: L.menyapu }, b: { x: -0.85, z: 0.15, yaw: KA, laku: L.marah }, pegang: [{ n: 'sapu', b: sapu, cara: 'tongkat', di: 'a' }] },
      { siapa: 'rt', f: 1, a: { x: -1.7, z: -0.6, yaw: 0.6, laku: L.memungut }, b: { x: -1.6, z: -0.6, yaw: 0.9, laku: L.bersedekap, over: { toleh: 0 } } },
      { siapa: 'warga2', f: 2, a: { x: 0.95, z: 0.1, yaw: -0.7, laku: L.menyapu }, b: { x: 0.85, z: 0.15, yaw: KI, laku: L.marah }, pegang: [{ n: 'sapulidi', b: sapuLidi, cara: 'tongkat', di: 'a' }] },
      { siapa: 'warga3', f: 3, a: { x: 1.65, z: -0.6, yaw: -0.6, laku: L.memungut }, b: { x: 1.6, z: -0.6, yaw: -0.9, laku: L.keluh } },
    ],
    barang: [{ n: 'tong', b: tong, a: { p: [0, 0, -0.95], s: 0.6 } }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ n: `daun-${i % 4}`, b: () => daunKering(i % 4), a: { p: [((i * 0.618) % 1) * 0.7 - 0.35, 0.02, 0.95 + ((i * 0.414) % 1) * 0.3] as [number, number, number], r: [0, i, 0] as [number, number, number] }, b2: { p: [((i * 0.618) % 1) * 3.4 - 1.7, 0.02, 0.5 + ((i * 0.414) % 1) * 0.9] as [number, number, number], r: [0, i, 0] as [number, number, number] } })), { n: 'sampah-kantong', b: SAMPAH_GEO.kantong, a: { p: [0.15, 0, 0.9], s: 0.01 }, b2: { p: [0.05, 0, 0.7], s: 0.55 } }],
  },
};
/** Middle and half width of each party (left, right), for the rings on the floor. */
export const PIHAK: Record<InteraksiId, [[number, number, number], [number, number, number]]> = Object.fromEntries(Object.entries(LAKON_INTERAKSI).map(([id, l]) => {
  const ring = (kiri: boolean): [number, number, number] => {
    const o = l.orang.filter((q) => (kiri ? q.a.x < 0 : q.a.x > 0));
    const [x0, x1, z0, z1] = [Math.min(...o.map((q) => q.a.x)), Math.max(...o.map((q) => q.a.x)), Math.min(...o.map((q) => q.a.z)), Math.max(...o.map((q) => q.a.z))];
    return [(x0 + x1) / 2, (z0 + z1) / 2, 0.52 + Math.hypot(x1 - x0, z1 - z0) / 2];
  };
  return [id, [ring(true), ring(false)]];
})) as Record<InteraksiId, [[number, number, number], [number, number, number]]>;
