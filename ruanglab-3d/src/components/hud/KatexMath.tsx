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
