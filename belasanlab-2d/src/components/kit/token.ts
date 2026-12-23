/** Design tokens for the SVG worksheet (world units; the HUD uses the same values through CSS vars). */
export const INK = '#222120';
export const SOFT = '#6b6862';
export const LINE = '#dedbd6';
export const FAINT = '#f6f5f3';
export const ACC = '#26477d';
export const ACC_TINT = '#e9eff8';
export const TENS = '#16a34a';
export const TENS_TINT = '#ecf8f0';
export const ONES = '#ea580c';
export const ONES_TINT = '#fdf1ea';

/** The worksheet: every module draws inside these margins. */
export const W = 1400;
export const H = 960;
export const SHEET = { x: 0, y: 92, w: W, h: H - 92 };
export const PAD = 76;
export const HAND = { fontFamily: 'var(--font-hand)' } as const;
export const NUMS = { fontVariantNumeric: 'tabular-nums' } as const;
