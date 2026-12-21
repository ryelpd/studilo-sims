/* ============================================================================
 * Solids (bangun ruang) for BentukLab: features (sisi datar / lengkung, rusuk,
 * titik sudut, titik puncak), physical behaviour (menggelinding, ditumpuk)
 * and everyday objects (stickers) of each shape. Pure data, used by every
 * module and by the 3D kit.
 * ========================================================================== */

import type { FlatId } from './shapes';

export type LimasId = 'limas_segitiga' | 'limas_segiempat' | 'limas_segilima' | 'limas_segienam';
export type SolidId = 'kubus' | 'balok' | 'tabung' | 'kerucut' | 'bola' | LimasId;

export interface SolidInfo {
  id: SolidId;
  name: string;
  sisiDatar: number;
  sisiLengkung: number;
  rusuk: number;
  titikSudut: number;
  /** apex (kerucut, limas). For a limas the apex is also one of its titik sudut. */
  titikPuncak: number;
  /** rolls on a ramp (has a curved side) */
  canRoll: boolean;
  /** how it moves on the tilted board */
  onRamp: 'meluncur' | 'menggelinding' | 'menggelinding melingkar';
  /** easy to stack into a tower */
  stack: 'mudah' | 'bila berdiri' | 'tidak';
  /** flat shape it is often confused with in a book */
  flatTwin: FlatId;
  /** model colour (matte satin) */
  color: string;
}

/** The five basic solids of the PRD. */
export const BASIC_SOLIDS: SolidId[] = ['kubus', 'balok', 'tabung', 'kerucut', 'bola'];
/** The pyramid family (limas): a polygon base, triangular sides, one apex. */
export const LIMAS: LimasId[] = ['limas_segitiga', 'limas_segiempat', 'limas_segilima', 'limas_segienam'];
/** Every solid: the five basic ones, then the limas family. */
export const SOLIDS: SolidId[] = [...BASIC_SOLIDS, ...LIMAS];

export const isLimas = (id: SolidId): id is LimasId => id.startsWith('limas_');
/** Number of base corners of a limas (3, 4, 5, 6). */
export const limasN = (id: LimasId): number => ({ limas_segitiga: 3, limas_segiempat: 4, limas_segilima: 5, limas_segienam: 6 })[id];

const limas = (id: LimasId, name: string, n: number, color: string): SolidInfo => ({
  id, name, sisiDatar: n + 1, sisiLengkung: 0, rusuk: 2 * n, titikSudut: n + 1, titikPuncak: 1, canRoll: false, onRamp: 'meluncur', stack: 'tidak', flatTwin: 'segitiga', color,
});

export const SOLID: Record<SolidId, SolidInfo> = {
  kubus: { id: 'kubus', name: 'Kubus', sisiDatar: 6, sisiLengkung: 0, rusuk: 12, titikSudut: 8, titikPuncak: 0, canRoll: false, onRamp: 'meluncur', stack: 'mudah', flatTwin: 'persegi', color: '#60a5fa' },
  balok: { id: 'balok', name: 'Balok', sisiDatar: 6, sisiLengkung: 0, rusuk: 12, titikSudut: 8, titikPuncak: 0, canRoll: false, onRamp: 'meluncur', stack: 'mudah', flatTwin: 'persegi_panjang', color: '#4ade80' },
  tabung: { id: 'tabung', name: 'Tabung', sisiDatar: 2, sisiLengkung: 1, rusuk: 2, titikSudut: 0, titikPuncak: 0, canRoll: true, onRamp: 'menggelinding', stack: 'bila berdiri', flatTwin: 'lingkaran', color: '#fbbf24' },
  kerucut: { id: 'kerucut', name: 'Kerucut', sisiDatar: 1, sisiLengkung: 1, rusuk: 1, titikSudut: 0, titikPuncak: 1, canRoll: true, onRamp: 'menggelinding melingkar', stack: 'tidak', flatTwin: 'segitiga', color: '#f472b6' },
  bola: { id: 'bola', name: 'Bola', sisiDatar: 0, sisiLengkung: 1, rusuk: 0, titikSudut: 0, titikPuncak: 0, canRoll: true, onRamp: 'menggelinding', stack: 'tidak', flatTwin: 'lingkaran', color: '#fb7185' },
  limas_segitiga: limas('limas_segitiga', 'Limas Segitiga', 3, '#a78bfa'),
  limas_segiempat: limas('limas_segiempat', 'Limas Segiempat', 4, '#fb923c'),
  limas_segilima: limas('limas_segilima', 'Limas Segilima', 5, '#2dd4bf'),
  limas_segienam: limas('limas_segienam', 'Limas Segienam', 6, '#a3e635'),
};

/** Colours for face highlighting (PRD 1B): flat faces blue, curved faces orange. */
export const FACE_COLOR = { datar: '#2563eb', lengkung: '#ea580c' } as const;

export type FaceType = keyof typeof FACE_COLOR;

/** Face groups of the 3D model in geometry-group order (box: +x −x +y −y +z −z; cylinder: side, top, bottom; cone: side, base; limas: the n triangles, then the base). */
export function faceTypes(id: SolidId): FaceType[] {
  if (isLimas(id)) return Array.from({ length: limasN(id) + 1 }, () => 'datar' as FaceType);
  switch (id) {
    case 'kubus':
    case 'balok':
      return ['datar', 'datar', 'datar', 'datar', 'datar', 'datar'];
    case 'tabung':
      return ['lengkung', 'datar', 'datar'];
    case 'kerucut':
      return ['lengkung', 'datar'];
    default:
      return ['lengkung'];
  }
}

export function solidSentence(id: SolidId): string {
  const s = SOLID[id];
  const parts: string[] = [];
  const sisi = s.sisiDatar + s.sisiLengkung;
  if (s.sisiDatar && s.sisiLengkung) parts.push(`${sisi} sisi: ${s.sisiDatar} sisi datar dan ${s.sisiLengkung} sisi lengkung`);
  else if (s.sisiDatar) parts.push(`${s.sisiDatar} sisi datar`);
  else parts.push(`${s.sisiLengkung} sisi lengkung`);
  if (s.rusuk) parts.push(`${s.rusuk} rusuk`);
  if (s.titikSudut && s.titikPuncak) parts.push(`${s.titikSudut} titik sudut (satu di antaranya titik puncak)`);
  else if (s.titikSudut) parts.push(`${s.titikSudut} titik sudut`);
  else if (s.titikPuncak) parts.push(`${s.titikPuncak} titik puncak`);
  const last = parts.pop();
  return `${s.name} punya ${parts.length ? `${parts.join(', ')}, dan ${last}` : last}.`;
}

/* ---------------------------------------------------------- everyday objects */

export type StickerId =
  | 'dadu'
  | 'rubik'
  | 'kotak_susu'
  | 'penghapus'
  | 'buku'
  | 'kaleng'
  | 'baterai'
  | 'topi_ultah'
  | 'contong_es'
  | 'kerucut_jalan'
  | 'bola_sepak'
  | 'kelereng'
  | 'jeruk'
  | 'jam_dinding'
  | 'pizza'
  | 'tenda'
  | 'piramida'
  | 'dadu_limas'
  | 'atap_gazebo'
  | 'maskot';

export interface ThingInfo {
  id: StickerId;
  name: string;
  /** solid it is shaped like (null for flat things) */
  solid: SolidId | null;
  /** flat shape for flat things */
  flat?: FlatId;
}

export const THINGS: Record<Exclude<StickerId, 'maskot'>, ThingInfo> = {
  dadu: { id: 'dadu', name: 'Dadu', solid: 'kubus' },
  rubik: { id: 'rubik', name: 'Kubus Rubik', solid: 'kubus' },
  kotak_susu: { id: 'kotak_susu', name: 'Kotak Susu', solid: 'balok' },
  penghapus: { id: 'penghapus', name: 'Penghapus', solid: 'balok' },
  buku: { id: 'buku', name: 'Buku', solid: 'balok' },
  kaleng: { id: 'kaleng', name: 'Kaleng', solid: 'tabung' },
  baterai: { id: 'baterai', name: 'Baterai', solid: 'tabung' },
  topi_ultah: { id: 'topi_ultah', name: 'Topi Ulang Tahun', solid: 'kerucut' },
  contong_es: { id: 'contong_es', name: 'Contong Es Krim', solid: 'kerucut' },
  kerucut_jalan: { id: 'kerucut_jalan', name: 'Kerucut Lalu Lintas', solid: 'kerucut' },
  bola_sepak: { id: 'bola_sepak', name: 'Bola Sepak', solid: 'bola' },
  kelereng: { id: 'kelereng', name: 'Kelereng', solid: 'bola' },
  jeruk: { id: 'jeruk', name: 'Jeruk', solid: 'bola' },
  jam_dinding: { id: 'jam_dinding', name: 'Jam Dinding', solid: null, flat: 'lingkaran' },
  pizza: { id: 'pizza', name: 'Pizza', solid: null, flat: 'lingkaran' },
  tenda: { id: 'tenda', name: 'Tenda Kemah', solid: 'limas_segiempat' },
  piramida: { id: 'piramida', name: 'Piramida', solid: 'limas_segiempat' },
  dadu_limas: { id: 'dadu_limas', name: 'Dadu Limas', solid: 'limas_segitiga' },
  atap_gazebo: { id: 'atap_gazebo', name: 'Atap Gazebo', solid: 'limas_segienam' },
};

/** Everyday examples of a solid (PRD 1B: Dadu = Kubus, Kotak Susu = Balok, …). */
export const examplesOf = (id: SolidId) => Object.values(THINGS).filter((t) => t.solid === id);
