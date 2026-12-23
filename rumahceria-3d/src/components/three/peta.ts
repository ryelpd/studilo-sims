import type { StempelId, TempatId } from '../../math/rumah';
import type { Geo } from './model';
import * as B from './bangunan';

/** The model of every place and sticker, its size on the drawing, and how high it is. */
export const STEMPEL_M: Record<StempelId, { b: () => Geo; s: number }> = {
  rumahku: { b: B.rumahku, s: 0.64 }, sekolah: { b: B.sekolah, s: 0.52 }, tetangga: { b: B.tetangga, s: 0.62 }, taman: { b: B.taman, s: 0.56 }, toko: { b: B.toko, s: 0.6 }, pohon: { b: B.pohonBesar, s: 0.55 }, bunga: { b: B.petakBunga, s: 0.72 },
  masjid: { b: B.masjid, s: 0.56 }, gereja: { b: B.gereja, s: 0.54 }, pura: { b: B.pura, s: 0.58 }, wihara: { b: B.wihara, s: 0.56 }, kelenteng: { b: B.kelenteng, s: 0.56 },
};
export const TEMPAT_T: Record<TempatId, { t: number; r: [number, number]; kotak: [number, number, number] }> = {
  rumahku: { t: 2.35, r: [1.4, 1.05], kotak: [2.3, 2, 1.7] }, jalan: { t: 0.3, r: [6.9, 0.8], kotak: [14, 0.4, 1.3] }, rumput: { t: 0.42, r: [0.75, 0.42], kotak: [1.4, 0.5, 0.75] }, taman: { t: 1.6, r: [1.38, 1.05], kotak: [2.6, 1.6, 1.8] }, warung: { t: 1.75, r: [1.3, 1.0], kotak: [2.3, 1.7, 1.6] },
  tetangga: { t: 2.0, r: [1.28, 0.98], kotak: [2.2, 1.9, 1.6] }, sekolah: { t: 2.25, r: [1.5, 1.1], kotak: [2.8, 2, 1.7] }, pohon: { t: 2.6, r: [0.85, 0.6], kotak: [1.6, 2.6, 0.9] }, sungai: { t: 0.3, r: [6.9, 0.66], kotak: [14, 0.35, 1.1] }, jembatan: { t: 1.0, r: [0.8, 0.85], kotak: [1.2, 0.9, 1.6] },
};
