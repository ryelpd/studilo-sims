import { createStore } from './createStore';
import { registerReset } from './uiStore';
import type { Clarity } from '../science/optics';

/* ============================================================================
 * Modul 1 — Lab Penglihatan & Pembuktian Sifat Cahaya (TP 1 & TP 2)
 *  1A Bagaimana mata melihat benda (kotak gelap, lampu, jejak sinar)
 *  1B Empat stasiun: merambat lurus · menembus benda bening · dipantulkan ·
 *     dibiaskan (pensil di gelas air)
 * ========================================================================== */

export type SifatSub = '1a' | '1b';
export type Station = 'lurus' | 'tembus' | 'pantul' | 'bias';
export type SeeObject = 'apel' | 'robot' | 'bebek';
export type Sample = 'gelas' | 'plastik' | 'kalkir' | 'kacaEs' | 'karton' | 'kayu' | 'buku';
export type Surface = 'cermin' | 'kertas' | 'kayu';

export const SAMPLES: Record<Sample, { name: string; clarity: Clarity; swatch: string }> = {
  gelas: { name: 'Gelas kaca', clarity: 'bening', swatch: 'linear-gradient(135deg,#e0f2fe,#ffffff)' },
  plastik: { name: 'Plastik bening', clarity: 'bening', swatch: 'linear-gradient(135deg,#f0f9ff,#dbeafe)' },
  kalkir: { name: 'Kertas kalkir', clarity: 'buram', swatch: '#f4f1ea' },
  kacaEs: { name: 'Kaca es (buram)', clarity: 'buram', swatch: 'linear-gradient(135deg,#e5e7eb,#f8fafc)' },
  karton: { name: 'Karton tebal', clarity: 'gelap', swatch: '#a8957a' },
  kayu: { name: 'Balok kayu', clarity: 'gelap', swatch: '#d9b57c' },
  buku: { name: 'Buku', clarity: 'gelap', swatch: '#3b82f6' },
};

export const SURFACES: Record<Surface, { name: string; sub: string; swatch: string }> = {
  cermin: { name: 'Cermin datar', sub: 'Permukaan halus mengilap', swatch: 'linear-gradient(135deg,#cbd5e1,#ffffff 45%,#94a3b8)' },
  kertas: { name: 'Kertas kusut', sub: 'Permukaan tidak rata', swatch: '#f1f1ee' },
  kayu: { name: 'Kayu kasar', sub: 'Permukaan kasar', swatch: '#e2c896' },
};

export interface SifatState {
  sub: SifatSub;
  station: Station;
  /* 1A */
  lamp: boolean;
  seeObject: SeeObject;
  /* 1B torch (shared by the stations) */
  torch: boolean;
  /** lurus: sideways shift of each card's hole from the torch axis (m) */
  cards: [number, number, number];
  /** tembus */
  sample: Sample;
  /** pantul */
  surface: Surface;
  /** angle between the torch and the surface's normal (deg, −60…60) */
  torchAngle: number;
  /** bias: pencil sideways position in the glass (m, −0.03…0.03) and how deep it is dipped (0…1) */
  pencilX: number;
  pencilDip: number;
}

const initial: SifatState = {
  sub: '1a',
  station: 'lurus',
  lamp: false,
  seeObject: 'apel',
  torch: true,
  cards: [0, 0, 0],
  sample: 'gelas',
  surface: 'cermin',
  torchAngle: 35,
  pencilX: 0.018,
  pencilDip: 1,
};

export const sifatStore = createStore<SifatState>(initial, 'cahayalab3d_sifat_v1');
export const useSifat = sifatStore.use;
export const setSifat = sifatStore.set;
export const getSifat = sifatStore.get;
registerReset('sifat', () => sifatStore.set({ ...initial, sub: sifatStore.get().sub, station: sifatStore.get().station }));

/** Hole radius of the cards and the beam radius that must fit through (m). */
export const HOLE_R = 0.022;
export const PIN_BEAM_R = 0.008;
