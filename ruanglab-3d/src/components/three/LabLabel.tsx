import React, { useMemo } from 'react';
import { Html } from '@react-three/drei';
import katex from 'katex';

interface LabLabelProps {
  position: [number, number, number];
  text: string;
  color?: string;
  fontSize?: number;
  outlineColor?: string;
}

function renderTex(tex: string): string {
  try {
    const html = katex.renderToString(tex, { throwOnError: false, strict: false });
    return `<span style="display:inline-block;white-space:nowrap">${html}</span>`;
  } catch {
    return tex;
  }
}

/**
 * Splits a single line into plain text and KaTeX-rendered math segments
 * so exponents (cm^2, s^2, r^3, k^2, k^3), pi, and fractions render in real LaTeX.
 */
function formatLineHtml(line: string): string {
  // Tokenize known math expressions in order of specificity
  const pattern =
    /(Terisi\s+\d+\/\d+|(?:\b\d+\/\d+\s+)?(?:2\.pi\.r|pi\.r\^\d(?:\.t)?)|(?:cm|m)\^[23]|\b[a-zA-Z]\^[23]\b|L_alas|r_juring|\b(?:1\/3|2\/3|3\/3|4\/3|1\/2)\b|\bpi\b|->)/g;

  let result = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      result += escapeHtml(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('Terisi ')) {
      result += escapeHtml(token);
    } else {
      const tex = token
        .replace(/(\d+)\/(\d+)/g, '\\frac{$1}{$2}')
        .replace(/2\.pi\.r/g, '2\\pi r')
        .replace(/pi\.r\^(\d)\.t/g, '\\pi r^{$1}t')
        .replace(/pi\.r\^(\d)/g, '\\pi r^{$1}')
        .replace(/\bpi\b/g, '\\pi ')
        .replace(/^(cm|m)\^([23])$/, '\\text{$1}^{$2}')
        .replace(/^([a-zA-Z])\^([23])$/, '$1^{$2}')
        .replace(/L_alas/g, 'L_{\\text{alas}}')
        .replace(/r_juring/g, 'r_{\\text{juring}}')
        .replace(/->/g, '\\rightarrow ');
      result += renderTex(tex);
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    result += escapeHtml(line.slice(lastIndex));
  }
  return result;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Always camera-facing 3D label rendered with crisp KaTeX LaTeX math and a readable halo.
 */
export const LabLabel: React.FC<LabLabelProps> = ({
  position,
  text,
  color = '#0f172a',
  fontSize = 0.2,
  outlineColor = '#ffffff',
}) => {
  const htmlLines = useMemo(
    () => text.split('\n').map((line) => formatLineHtml(line)),
    [text]
  );

  const pxSize = Math.min(24, Math.max(15, Math.round(fontSize * 96)));
  const shadow = [
    `-1.5px -1.5px 0 ${outlineColor}`,
    `1.5px -1.5px 0 ${outlineColor}`,
    `-1.5px 1.5px 0 ${outlineColor}`,
    `1.5px 1.5px 0 ${outlineColor}`,
    `0 0 6px ${outlineColor}`,
  ].join(', ');

  return (
    <Html
      position={position}
      center
      zIndexRange={[10, 0]}
      style={{ pointerEvents: 'none', userSelect: 'none', whiteSpace: 'nowrap', width: 'max-content' }}
    >
      <div
        style={{
          color,
          fontSize: `${pxSize}px`,
          fontWeight: 700,
          lineHeight: 1.3,
          textAlign: 'center',
          whiteSpace: 'nowrap',
          width: 'max-content',
          textShadow: shadow,
          backgroundColor: 'rgba(255, 255, 255, 0.78)',
          padding: '2px 8px',
          borderRadius: '6px',
          fontFamily: "'Google Sans', 'Inter', system-ui, sans-serif",
        }}
      >
        {htmlLines.map((html, idx) => (
          <div key={idx} dangerouslySetInnerHTML={{ __html: html }} />
        ))}
      </div>
    </Html>
  );
};
