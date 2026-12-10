import React, { useMemo } from 'react';
import { GLOSSARY_TERMS } from '../../data/glossary';
import { useLab } from '../../store/LabContext';

interface GlossaryTextProps {
  text: string;
  className?: string;
}

const SORTED_MATCHES = GLOSSARY_TERMS.flatMap((t) => {
  const forms = [t.term, ...(t.aliases ?? [])];
  return forms.map((form) => ({ form, term: t }));
}).sort((a, b) => b.form.length - a.form.length);

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const TERM_REGEX = new RegExp(
  `\\b(${SORTED_MATCHES.map((m) => escapeRegex(m.form)).join('|')})\\b`,
  'gi'
);

export const GlossaryText: React.FC<GlossaryTextProps> = ({ text, className = '' }) => {
  const { openGlossary } = useLab();

  const parts = useMemo(() => {
    const tokens: { text: string; termName?: string; definition?: string }[] = [];
    let lastIdx = 0;
    const regex = new RegExp(TERM_REGEX.source, 'gi');
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIdx) {
        tokens.push({ text: text.slice(lastIdx, match.index) });
      }
      const matchedStr = match[0];
      const found = SORTED_MATCHES.find(
        (m) => m.form.toLowerCase() === matchedStr.toLowerCase()
      );
      if (found) {
        tokens.push({
          text: matchedStr,
          termName: found.term.term,
          definition: found.term.definition,
        });
      } else {
        tokens.push({ text: matchedStr });
      }
      lastIdx = regex.lastIndex;
    }

    if (lastIdx < text.length) {
      tokens.push({ text: text.slice(lastIdx) });
    }
    return tokens;
  }, [text]);

  return (
    <span className={className}>
      {parts.map((part, idx) =>
        part.termName ? (
          <button
            key={idx}
            type="button"
            data-no-pan="true"
            title={`${part.termName}: ${part.definition}`}
            onClick={(e) => {
              e.stopPropagation();
              openGlossary(part.termName);
            }}
            className="inline border-b border-dashed border-emerald-600/70 font-medium text-emerald-800 hover:bg-emerald-50 hover:text-emerald-950 rounded-sm px-0.5 transition-colors cursor-pointer"
          >
            {part.text}
          </button>
        ) : (
          <React.Fragment key={idx}>{part.text}</React.Fragment>
        )
      )}
    </span>
  );
};
