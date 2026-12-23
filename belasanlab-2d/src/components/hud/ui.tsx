import React from 'react';
import { Volume2 } from 'lucide-react';
import { sayText } from '../../math/speech';

/* HUD controls: one ink accent, one radius, 64 px targets. Three kinds of button only:
   primary (filled ink), quiet (text on paper), segment (choice in a group). */

export const Btn: React.FC<{ onClick?: () => void; primary?: boolean; disabled?: boolean; glow?: boolean; title?: string; className?: string; children: React.ReactNode }> = ({ onClick, primary, disabled, glow, title, className = '', children }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    disabled={disabled}
    onClick={onClick}
    className={`inline-flex h-16 min-w-16 items-center justify-center gap-2.5 whitespace-nowrap rounded-[10px] px-4 text-[16px] font-bold transition active:scale-[0.98] disabled:cursor-default disabled:active:scale-100 ${
      primary ? (disabled ? 'bg-slate-100 text-slate-400' : 'bg-[var(--mod)] px-6 text-white hover:brightness-110') : 'text-slate-700 hover:bg-slate-100 disabled:opacity-35'
    } ${glow && !disabled ? 'ajak' : ''} ${className}`}
  >
    {children}
  </button>
);

export function Segment<T extends string | number>({ value, options, onChange, stack }: { value: T; options: Array<{ id: T; label: React.ReactNode; title?: string }>; onChange: (v: T) => void; stack?: boolean }) {
  return (
    <div className={`flex gap-1 rounded-[12px] bg-slate-100 p-1 ${stack ? 'flex-col' : ''}`}>
      {options.map((o) => (
        <button
          key={String(o.id)}
          type="button"
          title={o.title}
          aria-label={o.title}
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className={`flex h-16 min-w-16 ${stack ? 'shrink-0' : 'flex-1'} items-center justify-center gap-2 rounded-[9px] px-2 text-[16px] font-bold transition ${o.id === value ? 'bg-white text-[var(--mod)] shadow-[0_1px_3px_rgba(20,20,19,0.18)]' : 'text-slate-500 hover:text-slate-800'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A block of the notebook page: handwritten heading, optional speaker at the right. */
export const Blok: React.FC<{ title: string; say?: string; children: React.ReactNode }> = ({ title, say, children }) => (
  <section className="border-t border-slate-200 pt-2 first:border-t-0 first:pt-0">
    <header className="flex min-h-12 items-center justify-between">
      <h3 className="font-hand text-[21px] font-bold leading-none text-slate-900">{title}</h3>
      {say !== undefined && (
        <button type="button" title="Dengarkan" aria-label={`Dengarkan: ${title}`} onClick={() => sayText(say)} className="-mr-2 flex h-16 w-16 items-center justify-center rounded-full text-[var(--mod)] transition hover:bg-slate-100">
          <Volume2 className="h-6 w-6" />
        </button>
      )}
    </header>
    {children}
  </section>
);

export const N: React.FC<{ n: number; className?: string }> = ({ n, className = '' }) => {
  const t = String(n);
  return (
    <span className={`font-bold tabular-nums ${className}`}>
      {t.length > 1 && <span className="text-[var(--tens)]">{t[0]}</span>}
      <span className="text-[var(--ones)]">{t[t.length - 1]}</span>
    </span>
  );
};
