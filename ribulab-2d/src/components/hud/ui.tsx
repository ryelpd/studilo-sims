import React, { useEffect, useState } from 'react';
import { Minus, Plus, Volume2 } from 'lucide-react';
import { sayNumber, sayText } from '../../math/speech';

/* ============================================================================
 * Shared HUD building blocks: paper slips with handwritten (Kalam) titles,
 * chips, big touch steppers (56 px, PRD §4), speaker button, dock buttons.
 * The active module's colour is in CSS vars --mod / --mod-tint (set on body).
 * ========================================================================== */

export const Section: React.FC<{ title: string; accent?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ title, accent, right, children, className = '' }) => (
  <section className={`rounded-xl border border-slate-200/80 bg-white p-3 ${className}`}>
    <header className="mb-2 flex items-center justify-between gap-2">
      <h3 className="font-hand flex items-center gap-2 text-[17px] font-bold leading-tight text-slate-900">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: accent ?? 'var(--mod)' }} />
        <span className="hl">{title}</span>
      </h3>
      {right}
    </header>
    {children}
  </section>
);

/** Sticky note with the module tint: "what is happening" explanations. */
export const Note: React.FC<{ title?: string; children: React.ReactNode }> = ({ title = 'Apa yang Terjadi?', children }) => (
  <div className="sticky-note rounded-md p-3 text-[13px] leading-relaxed text-slate-800">
    <div className="font-hand mb-1 text-[17px] font-bold text-slate-900">{title}</div>
    {children}
  </div>
);

export const Chip: React.FC<{
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  title?: string;
  color?: string;
  disabled?: boolean;
  className?: string;
}> = ({ active, onClick, children, title, color, disabled, className = '' }) => (
  <button
    type="button"
    title={title}
    disabled={disabled}
    onClick={onClick}
    className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
      active ? 'border-transparent text-white shadow-sm' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
    } ${className}`}
    style={active ? { background: color ?? 'var(--mod)' } : undefined}
  >
    {children}
  </button>
);

export const IconButton: React.FC<{ onClick?: () => void; title: string; active?: boolean; children: React.ReactNode }> = ({ onClick, title, active, children }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    onClick={onClick}
    className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
  >
    {children}
  </button>
);

export const DockButton: React.FC<{
  onClick?: () => void;
  children: React.ReactNode;
  primary?: boolean;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  color?: string;
}> = ({ onClick, children, primary, active, disabled, title, color }) => (
  <button
    type="button"
    title={title}
    disabled={disabled}
    onClick={onClick}
    className={`inline-flex min-h-12 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
      primary ? 'text-white shadow-sm hover:brightness-110' : active ? 'text-slate-900 ring-2 ring-inset' : 'text-slate-700 hover:bg-slate-100'
    }`}
    style={primary ? { background: color ?? 'var(--mod)' } : active ? { background: 'var(--mod-tint)', ['--tw-ring-color' as string]: color ?? 'var(--mod)' } : undefined}
  >
    {children}
  </button>
);

/** Big − value + stepper (56 px buttons). */
export const Stepper: React.FC<{ label?: React.ReactNode; value: number; onChange: (v: number) => void; min?: number; max?: number; color?: string; step?: number; compact?: boolean }> = ({ label, value, onChange, min = 0, max = 9, color = 'var(--mod)', step = 1, compact }) => (
  <div className="flex items-center gap-2">
    {label && <span className="min-w-0 flex-1 text-[13px] font-semibold text-slate-700">{label}</span>}
    <button type="button" aria-label="Kurangi" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} className={`flex ${compact ? 'h-11 w-11' : 'h-14 w-14'} items-center justify-center rounded-xl border-2 bg-white text-slate-800 transition active:scale-95 disabled:opacity-35`} style={{ borderColor: color }}>
      <Minus className="h-5 w-5" />
    </button>
    <span className="w-12 text-center text-2xl font-extrabold tabular-nums" style={{ color }}>
      {value}
    </span>
    <button type="button" aria-label="Tambah" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} className={`flex ${compact ? 'h-11 w-11' : 'h-14 w-14'} items-center justify-center rounded-xl text-white transition active:scale-95 disabled:opacity-35`} style={{ background: color }}>
      <Plus className="h-5 w-5" />
    </button>
  </div>
);

/** Speaker button: reads a number (or a text) aloud in id-ID. */
export const SpeakButton: React.FC<{ n?: number; text?: string; label?: string; className?: string }> = ({ n, text, label = 'Dengarkan', className = '' }) => (
  <button
    type="button"
    title="Dengarkan cara membacanya"
    onClick={() => (text ? sayText(text) : n !== undefined && sayNumber(n))}
    className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border-2 border-[var(--mod)] bg-white px-3 text-[13px] font-bold text-slate-800 transition hover:bg-[var(--mod-tint)] active:scale-95 ${className}`}
  >
    <Volume2 className="h-4 w-4" style={{ color: 'var(--mod)' }} />
    {label}
  </button>
);

/** Number input 0…max that commits on blur / Enter; out-of-range values call onLimit. */
export const NumberField: React.FC<{ value: number; onChange: (v: number) => void; max?: number; onLimit?: () => void; className?: string; ariaLabel?: string }> = ({ value, onChange, max = 1000, onLimit, className = '', ariaLabel }) => {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const v = Number(text.replace(/[.\s]/g, ''));
    if (!Number.isFinite(v) || text.trim() === '') return setText(String(value));
    if (v > max) {
      onLimit?.();
      onChange(max);
      setText(String(max));
      return;
    }
    onChange(Math.max(0, Math.round(v)));
  };
  return (
    <input
      aria-label={ariaLabel}
      inputMode="numeric"
      value={text}
      onChange={(e) => setText(e.target.value.replace(/[^\d.]/g, '').slice(0, 5))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      className={`h-12 w-24 rounded-xl border-2 border-slate-300 bg-white px-2 text-center text-2xl font-extrabold tabular-nums text-slate-900 outline-none focus:border-[var(--mod)] ${className}`}
    />
  );
};
