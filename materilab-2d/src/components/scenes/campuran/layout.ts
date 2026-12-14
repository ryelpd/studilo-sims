import { artMap, getManifest, type ArtMap } from '../../canvas/art';
import type { LayerManifest } from '../../canvas/layers';
import type { MatId } from '../../../math/campuran';

/* World layout of the Mixing Bench (artboard 1600 × 1000). */

export const WORLD = { w: 1600, h: 1000 };

const need = (set: string): LayerManifest => {
  const m = getManifest(set);
  if (!m) throw new Error(`layer set ${set} missing`);
  return m;
};

export const M_GELAS = need('alat-gelas');
export const M_KIT = need('alat-kit');
export const M_BAHAN = need('campuran-bahan');
export const M_PELARUT = need('campuran-pelarut');

/** the beaker: canvas 900 px → 600 world units */
export const GELAS: ArtMap = artMap(M_GELAS, 252, 70, 600);
const rongga = GELAS.box(GELAS.layer('rongga'));
const kaca = GELAS.box(GELAS.layer('kaca'));

export const BEAKER = {
  /** inner cavity */
  left: rongga.x,
  right: rongga.x + rongga.width,
  top: rongga.y,
  /** inner bottom (liquid starts here) */
  bottom: rongga.y + rongga.height - 4,
  cx: rongga.x + rongga.width / 2,
  glassLeft: kaca.x,
  glassRight: kaca.x + kaca.width,
  glassTop: kaca.y,
  glassBottom: kaca.y + kaca.height,
  /** mL that would fill the cavity to the rim */
  rimMl: 430,
};
/** world height of the liquid column for `ml` */
export const colHeight = (ml: number) => (ml / BEAKER.rimMl) * (BEAKER.bottom - BEAKER.top - 14);

/** drop zone for drag & drop */
export const DROP = { x0: BEAKER.glassLeft - 30, x1: BEAKER.glassRight + 30, y0: BEAKER.glassTop - 160, y1: BEAKER.glassBottom };

/** the particle lens */
export const LENS = { x: 1240, y: 452, r: 246 };

/** shelf of the eight materials */
export const SHELF = { y0: 760, y1: 994, base: 935, k: 0.4 };
export const SHELF_ORDER: MatId[] = ['garam', 'gula', 'sirup', 'kopi', 'pasir', 'minyak', 'susu', 'tepung'];
export const shelfX = (i: number) => 112 + i * 196;

/** ArtMap that puts a layer's bbox bottom-centre at world (cx, by) with scale k (world / canvas px). */
export function placeLayer(m: LayerManifest, id: string, cx: number, by: number, k: number): ArtMap {
  const l = m.layers.find((q) => q.id === id)!;
  const [bx, byy, bw, bh] = l.bbox;
  return artMap(m, cx - (bx + bw / 2) * k, by - (byy + bh) * k, m.width * k);
}

/** ArtMap that puts a canvas point (px, py) of a set at world (wx, wy) with scale k. */
export function placePoint(m: LayerManifest, px: number, py: number, wx: number, wy: number, k: number): ArtMap {
  return artMap(m, wx - px * k, wy - py * k, m.width * k);
}

export const layerBox = (m: LayerManifest, id: string) => m.layers.find((q) => q.id === id)!.bbox;
