import React from 'react';

/* ============================================================================
 * Chemical notation without a TeX engine (light, offline): a formula string
 * such as "Pb(NO3)2", "CaMg(CO3)2", "H+", "OH-", "Ca2+", "SO4^2-" is parsed
 * into element / digit / charge tokens. Digits after an element or ")" are
 * subscripts (indices), a trailing +/- (optionally ^n±) is a superscript
 * charge. Use <Formula> in HTML (HUD, inspector) and <SvgFormula> inside the
 * stage SVG. `coef` prints a coefficient, `state` prints (s)/(l)/(g)/(aq).
 * ========================================================================== */

export type State = 's' | 'l' | 'g' | 'aq';
export type Tok = { t: 'el' | 'sub' | 'sup' | 'txt'; v: string };

export function parseFormula(f: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  // explicit charge: X^2- / X^+  or trailing + / - (e.g. H+, OH-, Ca2+ → 2+ as charge when it ends the string)
  let charge = '';
  const m = f.match(/\^(\d*[+-])$/) ?? f.match(/(\d[+-])$/) ?? f.match(/([+-])$/);
  if (m) {
    charge = m[1];
    f = f.slice(0, f.length - m[0].length);
  }
  while (i < f.length) {
    const c = f[i];
    if (/[A-Z]/.test(c)) {
      let el = c;
      while (i + 1 < f.length && /[a-z]/.test(f[i + 1])) el += f[++i];
      out.push({ t: 'el', v: el });
    } else if (/\d/.test(c)) {
      let n = c;
      while (i + 1 < f.length && /\d/.test(f[i + 1])) n += f[++i];
      const prev = out[out.length - 1];
      out.push({ t: prev && (prev.t === 'el' || prev.v === ')' || prev.v === ']') ? 'sub' : 'txt', v: n });
    } else out.push({ t: 'txt', v: c === '·' || c === '*' ? '·' : c });
    i++;
  }
  if (charge) out.push({ t: 'sup', v: charge.replace('-', '−') });
  return out;
}

/** Count atoms of each element in a formula (with parentheses), e.g. Pb(NO3)2 → {Pb:1,N:2,O:6}. */
export function countAtoms(f: string): Record<string, number> {
  return countExact(f);
}

// recursive-descent counter
function countExact(f: string): Record<string, number> {
  const s = f.replace(/\^?\d*[+-]$/, '');
  let i = 0;
  const num = () => {
    let n = '';
    while (i < s.length && /\d/.test(s[i])) n += s[i++];
    return n ? Number(n) : 1;
  };
  const group = (): Record<string, number> => {
    const acc: Record<string, number> = {};
    while (i < s.length && s[i] !== ')' && s[i] !== ']') {
      if (s[i] === '(' || s[i] === '[') {
        i++;
        const g = group();
        i++; // closing
        const k = num();
        for (const [e, n] of Object.entries(g)) acc[e] = (acc[e] ?? 0) + n * k;
      } else if (/[A-Z]/.test(s[i])) {
        let el = s[i++];
        while (i < s.length && /[a-z]/.test(s[i])) el += s[i++];
        const k = num();
        acc[el] = (acc[el] ?? 0) + k;
      } else i++;
    }
    return acc;
  };
  return group();
}

export interface FormulaProps {
  f: string;
  coef?: number | string;
  state?: State;
  className?: string;
}

/** HTML formula. */
export const Formula: React.FC<FormulaProps> = ({ f, coef, state, className }) => (
  <span className={`whitespace-nowrap ${className ?? ''}`}>
    {coef !== undefined && coef !== 1 && coef !== '' && <span>{coef}</span>}
    {parseFormula(f).map((tk, i) =>
      tk.t === 'sub' ? (
        <sub key={i} className="text-[0.72em]">
          {tk.v}
        </sub>
      ) : tk.t === 'sup' ? (
        <sup key={i} className="text-[0.72em]">
          {tk.v}
        </sup>
      ) : (
        <span key={i}>{tk.v}</span>
      ),
    )}
    {state && <span className="text-[0.8em] opacity-70">({state})</span>}
  </span>
);

/** SVG formula (inside <text>): returns tspans; wrap in <text x y>. */
export const SvgFormula: React.FC<FormulaProps & { size?: number }> = ({ f, coef, state, size = 18 }) => {
  const toks = parseFormula(f);
  const out: React.ReactNode[] = [];
  if (coef !== undefined && coef !== 1 && coef !== '') out.push(<tspan key="c">{coef}</tspan>);
  let shift = 0;
  toks.forEach((tk, i) => {
    const want = tk.t === 'sub' ? size * 0.3 : tk.t === 'sup' ? -size * 0.42 : 0;
    const dy = want - shift;
    shift = want;
    out.push(
      <tspan key={i} dy={dy || undefined} fontSize={tk.t === 'sub' || tk.t === 'sup' ? size * 0.68 : undefined}>
        {tk.v}
      </tspan>,
    );
  });
  // return to the baseline: empty tspans are dropped by browsers, so carry the shift on real text
  if (state)
    out.push(
      <tspan key="s" dy={-shift || undefined} fontSize={size * 0.75} opacity={0.7}>
        ({state})
      </tspan>,
    );
  else if (shift) out.push(<tspan key="r" dy={-shift}>{'\u200B'}</tspan>);
  return <>{out}</>;
};
