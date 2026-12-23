import type { AksiId } from '../../math/warga';
import * as L from '../three/laku';
import * as A from '../three/alatan';
import type { Lakon } from '../three/panggung';
import { balokMain, bolaMain, daunKering, gembor, mobilMain, potTanah, sapu, sapuLidi } from '../three/ruangan';
import { SAMPAH_GEO, bunga, lahan, tong } from '../three/taman';
import { batang, kotak, part, pindah, type Geo, type V3 } from '../three/model';
import { KE_KANAN as KA, KE_KIRI as KI } from './bersama';

/* The stickers of module 4: one small scene for every good deed, on a round stand of radius 1.6. */

const R90 = Math.PI / 2;
const WARNA = ['#f08cc6', '#ffd23f', '#e8453c', '#ffffff'];
const bungaPot = (): Geo => [...potTanah(), ...[0, 1, 2, 3, 4].flatMap((i) => pindah(bunga(WARNA[i % 4], 1.15), { p: [Math.cos(i * 1.26) * 0.17, 0.44, Math.sin(i * 1.26) * 0.17], r: [Math.sin(i * 1.26) * 0.3, 0, -Math.cos(i * 1.26) * 0.3] }))];
const kebun = (): Geo => [...lahan(1.9, 0.62)(), ...Array.from({ length: 7 }, (_, i) => pindah(bunga(WARNA[i % 4], 1.15), { p: [-0.72 + i * 0.24, 0.18, (i % 2) * 0.24 - 0.12] })).flat()];
const zebra = (): Geo => [part(kotak(2.3, 0.04, 2.0, 0.02), '#7b8088', { p: [0, 0.02, 0] }), ...[-0.8, -0.4, 0, 0.4, 0.8].map((x) => part(kotak(0.22, 0.012, 1.7, 0.003), '#ffffff', { p: [x, 0.044, 0] }))];
const tiangJam = (): Geo => [...batang([0, 0, 0], [0, 1.75, 0], 0.05, '#5b6470'), ...pindah(A.jamDinding(), { p: [0, 2.05, 0], s: 1.15 }), ...pindah(A.jarum(0.27, 0.026)(), { p: [0, 2.05, 0.04] }), ...pindah(A.jarum(0.19, 0.036)(), { p: [0, 2.05, 0.045], r: [0, 0, 2.62] })];
const gemborMiring = (): Geo => pindah(pindah(gembor(), { p: [0, -0.78, 0], r: [0, 0, -0.5] }), { r: [0, -R90, 0], s: 0.62 });
const buka = (w: string) => (): Geo => pindah(A.bukuBuka(w)(), { r: [R90, 0, 0] });
const daun = [0, 1, 2, 3, 4].map((i) => ({ n: `daun-${i % 4}`, b: () => daunKering(i % 4), a: { p: [((i * 0.618) % 1) * 1.6 - 0.8, 0.02, 0.7 + ((i * 0.414) % 1) * 0.5] as V3, r: [0, i, 0] as V3 } }));
export const LAKON_AKSI: Record<AksiId, Lakon> = {
  sapu: { orang: [{ siapa: 'aku', a: { x: 0, z: -0.2, yaw: 0.35, laku: L.menyapu }, pegang: [{ n: 'sapu', b: sapu, cara: 'tongkat' }] }] },
  mainan: { orang: [{ siapa: 'aku', a: { x: 0.7, z: 0.1, yaw: -0.95, laku: L.membuang(1.0) }, pegang: [{ n: 'boneka', b: A.bonekaBeruang, cara: 'satu', p: [0, -0.34, 0.05], ada: (t) => L.putaran(t) < 0.45 }] }], barang: [{ n: 'kotakmainan', b: A.kotakMainan, a: { p: [-0.55, 0, 0.35], r: [0, 0.15, 0], s: 0.85 } }, { n: 'bolamain', b: bolaMain, a: { p: [-0.75, 0.4, 0.3], s: 0.6 } }] },
  adik: { orang: [{ siapa: 'aku', a: { x: -0.7, z: 0, yaw: 0.8, laku: L.bersila({ tunduk: 0.15 }) } }, { siapa: 'adik', f: 1, a: { x: 0.75, z: 0, yaw: -0.8, laku: L.bersila({ tunduk: 0.15 }) } }], barang: [{ n: 'balokrapi', b: () => balokMain(true), a: { p: [0, 0, 0.55], s: 1.05 } }] },
  siram: { orang: [{ siapa: 'aku', a: { x: -0.65, z: -0.15, yaw: 1.15, laku: L.menyiram }, pegang: [{ n: 'gembormiring', b: gemborMiring, cara: 'dua' }] }], barang: [{ n: 'potbunga', b: bungaPot, a: { p: [0.72, 0, 0.42], s: 1.05 } }, { n: 'tetesan', b: A.tetesBanyak, a: { p: [0.42, 0.98, 0.32], s: 0.5 }, bayang: false, gerak: (t, _k, o) => void (o.position.y = 1.0 - ((t * 1.6) % 0.13)) }] },
  cerita: { orang: [{ siapa: 'aku', a: { x: -0.62, z: 0.15, yaw: KA, laku: L.bicara } }, { siapa: 'ibu', f: 1.6, a: { x: 0.6, z: 0, yaw: KI, laku: L.dengar } }] },
  pamit: { orang: [{ siapa: 'aku', a: { x: -0.62, z: 0.2, yaw: 1.35, laku: L.cium } }, { siapa: 'ayah2', f: 1, a: { x: 0.55, z: 0.1, yaw: -1.25, laku: L.ulur } }] },
  berbagi: { orang: [{ siapa: 'aku', a: { x: -0.6, z: 0, yaw: 1.05, laku: L.beri }, pegang: [{ n: 'kuemeja', b: A.piringKue, cara: 'dua', p: [0, 0.04, 0.05], s: 0.85 }] }, { siapa: 'adik', f: 1, a: { x: 0.7, z: 0.1, yaw: -1.05, laku: L.tepuk } }] },
  kakek: { orang: [{ siapa: 'aku', a: { x: -0.62, z: 0.25, yaw: 0.35, laku: L.bawa }, pegang: [{ n: 'kardus', b: () => A.kardus(), cara: 'dua' }] }, { siapa: 'kakek', f: 1, a: { x: 0.65, z: -0.1, yaw: -0.4, laku: L.melambai } }] },
  piket: { orang: [{ siapa: 'aku', a: { x: -0.25, z: -0.35, yaw: 0.25, laku: L.mengepel }, pegang: [{ n: 'pel', b: A.kainPel, cara: 'tongkat' }] }], barang: [{ n: 'kursisiswa', b: () => A.kursiKayu('#4a90e2'), a: { p: [0.98, 0, -0.3], r: [0, -0.6, 0] } }] },
  belajar: { orang: [{ siapa: 'aku', a: { x: 0, z: -0.55, laku: L.menulis(0.86, 1.2) }, pegang: [{ n: 'pensil', b: A.pensil, cara: 'satu', p: [0, 0, 0.05], r: [-0.5, 0, -0.35], s: 1.2 }] }], barang: [{ n: 'mejasiswa', b: () => A.mejaKayu(1.55, 0.8, 0.86), a: { p: [0, 0, 0.05] } }, { n: 'kursisiswa', b: () => A.kursiKayu('#4a90e2'), a: { p: [0, 0, -0.65] } }, { n: 'bukudatar-h', b: buka('#5aa469'), a: { p: [-0.05, 0.9, 0], r: [0, Math.PI, 0], s: 0.86 } }, { n: 'tumpuk2', b: () => A.tumpukBuku(2), a: { p: [0.52, 0.86, 0.08], s: 0.7 } }] },
  buku: { orang: [{ siapa: 'aku', a: { x: 0.1, z: 0.55, yaw: -0.5, laku: L.bawa }, pegang: [{ n: 'tumpuk3', b: () => A.tumpukBuku(3), cara: 'dua', p: [0, -0.1, 0.12], s: 0.85 }] }], barang: [{ n: 'rakkecil', b: () => A.rakBuku(2.1, 3), a: { p: [0, 0, -0.62] } }] },
  tepat: { orang: [{ siapa: 'aku', a: { x: -0.35, z: 0.2, yaw: 0.3, laku: L.melambai } }], barang: [{ n: 'tiangjam', b: tiangJam, a: { p: [0.8, 0, -0.25] } }] },
  pinjam: { orang: [{ siapa: 'aku', a: { x: -0.62, z: 0.1, yaw: 1.3, laku: L.beri }, pegang: [{ n: 'buku-b', b: A.bukuTutup('#4a90e2'), cara: 'dua', p: [0, 0.03, 0.12], r: [-0.9, 0, 0] }] }, { siapa: 'teman2', f: 1, a: { x: 0.62, z: 0.1, yaw: -1.3, laku: L.ulur } }] },
  salam: { orang: [{ siapa: 'aku', a: { x: -0.65, z: 0.15, yaw: KA, laku: L.salam } }, { siapa: 'guru', f: 1, a: { x: 0.62, z: 0, yaw: KI, laku: L.salam } }] },
  kelompok: { orang: [{ siapa: 'aku', a: { x: -0.95, z: 0.05, yaw: 0.9, laku: L.bersila({ tunduk: 0.2 }) } }, { siapa: 'teman1', f: 1, a: { x: 0, z: -0.75, laku: L.bersila({ tunduk: 0.15 }) } }, { siapa: 'teman4', f: 2, a: { x: 0.95, z: 0.05, yaw: -0.9, laku: L.bersila({ tunduk: 0.2 }) } }], barang: [{ n: 'mejakecil', b: () => A.mejaKayu(1.05, 0.75, 0.36), a: { p: [0, 0, 0.35] } }, { n: 'bukudatar-j', b: buka('#e2653f'), a: { p: [0, 0.4, 0.38], r: [0, Math.PI, 0], s: 0.9 } }] },
  bola: { orang: [{ siapa: 'aku', a: { x: -0.75, z: -0.1, yaw: 1.0, laku: L.berlari } }, { siapa: 'biru2', f: 1, a: { x: 0.75, z: -0.2, yaw: -1.0, laku: L.berlari } }], barang: [{ n: 'bolamain', b: bolaMain, a: { p: [0, 0, 0.6], s: 0.8 }, gerak: (t, _k, o) => { o.position.x = 0.3 * Math.sin(t * 2.4); o.rotation.z = -1.3 * Math.sin(t * 2.4); } }] },
  buang: { orang: [{ siapa: 'aku', a: { x: -0.6, z: -0.15, yaw: 1.0, laku: L.membuang(1.35) }, pegang: [{ n: 'bolakertas', b: A.bolaKertas, cara: 'satu', p: [0, -0.06, 0.06], ada: (t) => L.putaran(t) < 0.45 }] }], barang: [{ n: 'tong', b: tong, a: { p: [0.42, 0, 0.35], s: 0.64 } }] },
  bakti: { orang: [{ siapa: 'aku', a: { x: -0.6, z: -0.1, yaw: 0.6, laku: L.menyapu }, pegang: [{ n: 'sapulidi', b: sapuLidi, cara: 'tongkat' }] }, { siapa: 'warga2', f: 1, a: { x: 0.8, z: -0.4, yaw: -0.5, laku: L.memungut } }], barang: [...daun, { n: 'sampah-kantong', b: SAMPAH_GEO.kantong, a: { p: [1.0, 0, 0.55], s: 0.7 } }] },
  seberang: { orang: [{ siapa: 'aku', a: { x: -0.2, z: 0.1, yaw: 0.4, laku: L.usul, over: { raut: 'senang' } } }], barang: [{ n: 'zebra', b: zebra, a: { p: [-0.1, 0, 0.1] } }, { n: 'lampulalin', b: A.lampuLalin, a: { p: [1.05, 0, -0.5], r: [0, -0.3, 0], s: 0.78 } }] },
  taman: { orang: [{ siapa: 'aku', a: { x: 0, z: -0.65, laku: L.memungut } }], barang: [{ n: 'kebun', b: kebun, a: { p: [0, 0, 0.55] } }] },
  tetangga: { orang: [{ siapa: 'aku', a: { x: -0.65, z: 0.15, yaw: 0.75, laku: L.melambai } }, { siapa: 'warga', f: 1, a: { x: 0.65, z: 0, yaw: -0.7, laku: L.melambai } }] },
  bawakan: { orang: [{ siapa: 'aku', a: { x: -0.6, z: 0.25, yaw: 0.4, laku: L.santai, over: { raut: 'senang' } }, pegang: [{ n: 'kantongbelanja', b: A.kantongBelanja, cara: 'satu', tangan: 0 }] }, { siapa: 'warga3', f: 1, a: { x: 0.65, z: -0.05, yaw: -0.5, laku: L.bicara } }] },
  jajan: { orang: [{ siapa: 'aku', a: { x: -1.0, z: 0.5, yaw: 1.0, laku: L.ulur } }, { siapa: 'pedagang', f: 1, a: { x: 0.4, z: -0.8, yaw: -0.4, laku: L.bicara } }], barang: [{ n: 'gerobak', b: A.gerobak, a: { p: [0.42, 0, -0.1], s: 0.86 } }] },
  rukun: { orang: [{ siapa: 'aku', a: { x: -0.72, z: 0, yaw: 0.8, laku: L.bersila({ tunduk: 0.12 }) } }, { siapa: 'tetangga', f: 1, a: { x: 0.75, z: 0, yaw: -0.8, laku: L.bersila({ tunduk: 0.12, tangan: [[0.4, 0.42, 0.4], [-0.3, 0.6, 0.55]] }) } }], barang: [{ n: 'mobilmain', b: mobilMain, a: { p: [0, 0, 0.65], s: 0.95 }, gerak: (t, _k, o) => void (o.position.x = 0.22 * Math.sin(t * 1.6)) }] },
};
/** The child waves when it wrote its own words. */
export const LAKON_TULIS: Lakon = { orang: [{ siapa: 'aku', a: { x: 0, z: 0, laku: L.melambai } }] };
