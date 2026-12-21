/* ============================================================================
 * Modul 1 artboard (world units, 1600 × 960 on the oak table).
 * 1A: sentence slip on top, two baskets left / right, the Bingkai Sepuluh in
 * the middle, the supply tray (nampan) at the bottom.
 * 1B: top circle, two branch circles, sentence + pairs slips in the corners.
 * ========================================================================== */

export const WORLD = { w: 1600, h: 960 };

/* ----- 1A Gabung Bersama */
export const BASKET = { size: 400, y: 462, xs: [275, 1325] as const };
/** centre of the bottom pile row (relative to the basket centre) */
export const PILE = { dy: -8, unit: 82, size: 88 };
export const TAG_Y = 748;
export const FRAME = { cx: 800, cy: 478, cell: 110, obj: 88 };
export const TRAY = { cx: 800, cy: 806, size: 510 };
/** supply clusters on the tray (A left half, B right half) */
export const SUPPLY = { dx: 124, y: 798, size: 86 };
export const SENTENCE = { y: 22, h: 150 };

/* ----- 1B Pohon Pasangan */
export const TREE = {
  top: { x: 800, y: 262, r: 200 },
  left: { x: 425, y: 718, r: 218 },
  right: { x: 1175, y: 718, r: 218 },
  unit: 96,
  obj: 90,
};
/** ‹ › buttons: centre y (world) and offset from the middle (screen px) */
export const ARROWS = { y: 800, dx: 50 };
