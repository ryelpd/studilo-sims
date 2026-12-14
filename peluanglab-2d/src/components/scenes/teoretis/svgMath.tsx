import React from 'react';
import { fmtNum, simplify, type ProbFormat } from '../../../math/fraction';

/* ============================================================================
 * Tiny SVG "math line" for the stage: text tokens, stacked fractions and an
 * F_h subscript laid out left → right with estimated glyph widths, so key
 * numbers stay big and export cleanly to PNG (no HTML / KaTeX in the SVG).
 * ========================================================================== */

export type Tok =
  | string
  | { t: string; fill?: string; italic?: boolean; sub?: string; after?: string; weight?: number }
  | { n: string; d: string; fill?: string };

const NARROW = new Set(['i', 'l', '1', ',', '.', ' ', '(', ')', 'I', 'j', 't', 'f', 'r', '|', ':', '–']);
const WIDE = new Set(['×', '=', '≈', '+', '−', '%', 'm', 'w', 'M', 'W']);

/** Rough rendered width of a string at font size fs. */
export function textW(s: string, fs: number): number {
  let w = 0;
  for (const ch of s) w += NARROW.has(ch) ? 0.3 : WIDE.has(ch) ? 0.72 : ch >= 'A' && ch <= 'Z' ? 0.64 : 0.56;
  return w * fs;
}

const FRAC = 0.78;

/** Pin a token's width to its estimate (letter spacing only) so layout does not depend on the font. */
const fixW = (s: string, w: number) => (s.length > 1 ? { textLength: w, lengthAdjust: 'spacing' as const } : {});

function tokW(t: Tok, fs: number): number {
  if (typeof t === 'string') return textW(t, fs);
  if ('n' in t) return Math.max(textW(t.n, fs * FRAC), textW(t.d, fs * FRAC)) + fs * 0.3;
  return textW(t.t, fs) + (t.sub ? textW(t.sub, fs * 0.62) + fs * 0.04 : 0) + (t.after ? textW(t.after, fs) : 0);
}

export function mathW(tokens: Tok[], fs: number): number {
  const gap = fs * 0.22;
  return tokens.reduce((s, t) => s + tokW(t, fs), 0) + gap * Math.max(0, tokens.length - 1);
}

/** One line of math centred vertically on y (the fraction bar sits on y). */
export const MathLine: React.FC<{ x: number; y: number; fs: number; tokens: Tok[]; anchor?: 'start' | 'middle' | 'end'; fill?: string; weight?: number }> = ({
  x,
  y,
  fs,
  tokens,
  anchor = 'start',
  fill = '#0f172a',
  weight = 800,
}) => {
  const gap = fs * 0.22;
  const total = mathW(tokens, fs);
  let cx = anchor === 'start' ? x : anchor === 'middle' ? x - total / 2 : x - total;
  const els: React.ReactNode[] = [];
  tokens.forEach((t, i) => {
    const w = tokW(t, fs);
    if (typeof t === 'string') {
      els.push(
        <text key={i} x={cx} y={y} dominantBaseline="middle" fontSize={fs} fontWeight={weight} fill={fill} {...fixW(t, w)}>
          {t}
        </text>,
      );
    } else if ('n' in t) {
      const f = fs * FRAC;
      const mid = cx + w / 2;
      const col = t.fill ?? fill;
      els.push(
        <g key={i}>
          <text x={mid} y={y - f * 0.62} textAnchor="middle" dominantBaseline="middle" fontSize={f} fontWeight={weight} fill={col}>
            {t.n}
          </text>
          <line x1={cx + fs * 0.06} y1={y} x2={cx + w - fs * 0.06} y2={y} stroke={col} strokeWidth={Math.max(2, fs * 0.07)} strokeLinecap="round" />
          <text x={mid} y={y + f * 0.68} textAnchor="middle" dominantBaseline="middle" fontSize={f} fontWeight={weight} fill={col}>
            {t.d}
          </text>
        </g>,
      );
    } else {
      els.push(
        <text key={i} x={cx} y={y} dominantBaseline="middle" fontSize={fs} fontWeight={t.weight ?? weight} fill={t.fill ?? fill} fontStyle={t.italic ? 'italic' : undefined} {...(t.sub || t.after ? {} : fixW(t.t, w))}>
          {t.t}
          {t.sub && (
            <tspan fontSize={fs * 0.62} dy={fs * 0.28}>
              {t.sub}
            </tspan>
          )}
          {t.after && (
            <tspan dy={t.sub ? -fs * 0.28 : 0} fontStyle="normal">
              {t.after}
            </tspan>
          )}
        </text>,
      );
    }
    cx += w + gap;
  });
  return <g>{els}</g>;
};

/** Thousands with a dot: 1200 → "1.200". */
export const intText = (n: number) => fmtNum(n, 0);

/** Fraction token, or a plain integer when the denominator is 1. */
export const fracTok = (n: number, d: number, fill?: string): Tok => (d === 1 ? { t: intText(n), fill } : { n: intText(n), d: intText(d), fill });

/** Tokens of the probability n/d in a format; `raw` shows "6/36 = 1/6" in pecahan. */
export function probToks(n: number, d: number, fmt: ProbFormat, raw = false, fill?: string): Tok[] {
  if (d <= 0) return ['–'];
  const v = n / d;
  if (fmt === 'pecahan') {
    const [a, b] = simplify(n, d);
    const simple = fracTok(a, b, fill);
    if (!raw || (a === n && b === d)) return [simple];
    return [{ n: intText(n), d: intText(d), fill }, '=', simple];
  }
  if (fmt === 'desimal') return [{ t: fmtNum(v, 4), fill }];
  return [{ t: `${fmtNum(v * 100, 2)}%`, fill }];
}

/** Is n/d shown exactly in a format (no rounding)? */
export function exactIn(n: number, d: number, fmt: ProbFormat): boolean {
  if (fmt === 'pecahan' || d <= 0) return true;
  const x = (n / d) * 10000;
  return Math.abs(x - Math.round(x)) < 1e-9;
}
