/** Design tokens for the SVG worksheet (world units; the HUD uses the same values through CSS vars). */
export const INK = '#222120';
export const SOFT = '#6b6862';
export const LINE = '#dedbd6';
export const FAINT = '#f6f5f3';
export const ACC = '#26477d';
export const ACC_TINT = '#e9eff8';
/** Light behind whatever the Lensa points at (the only yellow). */
export const SOROT = '#ffe9a3';

/** The bare table with the 3D objects is at the left, the sheet of paper at the right. */
export const W = 1400;
export const H = 960;
export const MEJA_W = 530;
export const SHEET = { x: 560, y: 92, w: 840, h: H - 92 };
/** Content box of the sheet. */
export const ISI = { x: 604, w: 752 };
export const HAND = { fontFamily: 'var(--font-hand)' } as const;
export const NUMS = { fontVariantNumeric: 'tabular-nums' } as const;
