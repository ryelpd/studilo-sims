import React, { useMemo } from 'react';
import katex from 'katex';

interface KatexMathProps {
  tex: string;
  displayMode?: boolean;
  className?: string;
}

/**
 * Converts plain-text / Unicode math formula strings into clean KaTeX LaTeX.
 */
export function formulaToLatex(raw: string): string {
  return raw
    .replace(/L_alas/g, 'L_{\\text{alas}}')
    .replace(/L_selimut/g, 'L_{\\text{selimut}}')
    .replace(/1\/3/g, '\\frac{1}{3}')
    .replace(/2\/3/g, '\\frac{2}{3}')
    .replace(/4\/3/g, '\\frac{4}{3}')
    .replace(/1\/2/g, '\\frac{1}{2}')
    .replace(/π/g, '\\pi ')
    .replace(/×/g, '\\times ')
    .replace(/·/g, '\\cdot ')
    .replace(/²/g, '^{2}')
    .replace(/³/g, '^{3}')
    .replace(/\^2/g, '^{2}')
    .replace(/\^3/g, '^{3}')
    .replace(/√/g, '\\sqrt{}');
}

export const KatexMath: React.FC<KatexMathProps> = ({ tex, displayMode = false, className = '' }) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return tex;
    }
  }, [tex, displayMode]);

  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
};

/**
 * A worked step mixing words and math (e.g. "Luas 1 sisi = 4^2 = 16 cm^2"):
 * words become upright \text{…} with their spaces kept, single letters stay
 * italic variables, units are upright. "a | b" splits into separate lines.
 */
export function stepToLatex(raw: string): string[] {
  return raw.split(/\s*\|\s*/).map((part) => {
    const slots: string[] = [];
    const keep = (tex: string) => {
      slots.push(tex);
      return `\u0000${slots.length - 1}\u0000`;
    };
    // √(…) with balanced parentheses → \sqrt{…}
    let src = part;
    for (let at = src.indexOf('√('); at >= 0; at = src.indexOf('√(')) {
      let depth = 0;
      let end = at + 1;
      for (; end < src.length; end++) {
        if (src[end] === '(') depth++;
        else if (src[end] === ')' && --depth === 0) break;
      }
      src = `${src.slice(0, at)}\u0001${src.slice(at + 2, end)}\u0002${src.slice(end + 1)}`;
    }
    let s = src
      .replace(/%/g, () => keep('\\%'))
      .replace(/\s\(/g, () => keep('\\;('))
      .replace(/L_alas/g, () => keep('L_{\\text{alas}}'))
      .replace(/L_selimut/g, () => keep('L_{\\text{selimut}}'))
      .replace(/\b(cm|mL|m|dm)\^([23])/g, (_, u, n) => keep(`\\,\\text{${u}}^{${n}}`))
      .replace(/\b(cm|mL|dm)\b/g, (_, u) => keep(`\\,\\text{${u}}`))
      .replace(/√\s*(\d+)/g, (_, n) => keep(`\\sqrt{${n}}`))
      .replace(/≈/g, () => keep('\\approx '))
      .replace(/\s[x×]\s/g, () => keep(' \\times '))
      .replace(/(\d+)\/(\d+)/g, (_, a, b) => keep(`\\tfrac{${a}}{${b}}`))
      .replace(/π|\bpi\b/g, () => keep('\\pi '));
    // runs of words (2+ letters), with numbers between words, become one \text{…}
    s = s.replace(/[A-Za-zÀ-ÿ]{2,}(?:\s+(?:[A-Za-zÀ-ÿ]{2,}|\d+(?=\s+[A-Za-zÀ-ÿ]{2,})))*/g, (w, at: number, all: string) =>
      keep(at > 0 && /\s/.test(all[at - 1]) ? `\\text{ ${w} }` : `\\text{${w} }`),
    );
    s = s.replace(/\^(\d+)/g, '^{$1}').replace(/,/g, '{,}');
    s = s.replace(/\u0001/g, '\\sqrt{').replace(/\u0002/g, '}');
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => slots[Number(i)]);
  });
}
