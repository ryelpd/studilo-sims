import React, { useEffect, useState } from 'react';

/* Shared HUD building blocks (frosted light-mode, Tailwind). */

export const Section: React.FC<{ title: string; accent?: string; right?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  accent,
  right,
  children,
}) => (
  <section className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
    <header className="mb-2 flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
        {accent && <span className="h-2.5 w-2.5 rounded-full" style={{ background: accent }} />}
        {title}
      </h3>
      {right}
    </header>
    {children}
  </section>
);

export const Chip: React.FC<{
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  title?: string;
  color?: string;
  disabled?: boolean;
  className?: string;
}> = ({ active, onClick, children, title, color = '#2563eb', disabled, className = '' }) => (
  <button
    type="button"
    title={title}
    disabled={disabled}
    onClick={onClick}
    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
      active ? 'text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
    } ${className}`}
    style={active ? { background: color } : undefined}
  >
    {children}
  </button>
);

export const IconButton: React.FC<{
  onClick?: () => void;
  title: string;
  active?: boolean;
  children: React.ReactNode;
}> = ({ onClick, title, active, children }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    onClick={onClick}
    className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
      active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    {children}
  </button>
);

/** Number input that accepts "-1,5" / "2/3"-free decimals and commits on blur / Enter. */
export const NumberInput: React.FC<{
  value: number;
  onChange: (v: number) => void;
  className?: string;
  width?: string;
  ariaLabel?: string;
}> = ({ value, onChange, className = '', width = 'w-16', ariaLabel }) => {
  const [text, setText] = useState(String(value).replace('.', ','));
  useEffect(() => setText(String(value).replace('.', ',')), [value]);
  const commit = () => {
    const v = Number(text.replace(/\s/g, '').replace(',', '.'));
    if (Number.isFinite(v)) onChange(v);
    else setText(String(value).replace('.', ','));
  };
  return (
    <input
      aria-label={ariaLabel}
      inputMode="decimal"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      className={`${width} rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-sm font-semibold tabular-nums text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100 ${className}`}
    />
  );
};

/** Slider + exact input for one coefficient. */
export const CoefSlider: React.FC<{
  label: React.ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  color: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step = 1, color, onChange }) => (
  <div className="flex items-center gap-2">
    <span className="w-6 text-center text-sm font-bold italic text-slate-700">{label}</span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={Math.min(max, Math.max(min, value))}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-1.5 flex-1 cursor-pointer"
      style={{ accentColor: color }}
    />
    <NumberInput value={value} onChange={onChange} ariaLabel={typeof label === 'string' ? label : undefined} />
  </div>
);

export const StatusBadge: React.FC<{ tone: 'good' | 'bad' | 'warn' | 'info'; children: React.ReactNode }> = ({ tone, children }) => {
  const cls = {
    good: 'bg-green-50 text-green-700 ring-green-200',
    bad: 'bg-red-50 text-red-700 ring-red-200',
    warn: 'bg-amber-50 text-amber-700 ring-amber-200',
    info: 'bg-sky-50 text-sky-700 ring-sky-200',
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${cls}`}>{children}</span>;
};

export const DockButton: React.FC<{
  onClick?: () => void;
  children: React.ReactNode;
  primary?: boolean;
  active?: boolean;
  disabled?: boolean;
  title?: string;
}> = ({ onClick, children, primary, active, disabled, title }) => (
  <button
    type="button"
    title={title}
    disabled={disabled}
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
      primary
        ? 'bg-slate-900 text-white hover:bg-slate-800'
        : active
          ? 'bg-sky-100 text-sky-800'
          : 'text-slate-700 hover:bg-slate-100'
    }`}
  >
    {children}
  </button>
);

/** Named slider with value + unit readout (CLORPT tuas etc.). */
export const FactorSlider: React.FC<{
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  color?: string;
  format?: (v: number) => string;
  onChange: (v: number) => void;
}> = ({ label, hint, value, min, max, step = 1, unit = '', color = '#b45309', format, onChange }) => (
  <label className="block">
    <span className="flex items-baseline justify-between gap-2">
      <span className="text-xs font-bold text-slate-800">{label}</span>
      <span className="text-xs font-bold tabular-nums" style={{ color }}>
        {format ? format(value) : value.toLocaleString('id-ID')}
        {unit && <span className="ml-0.5 font-semibold text-slate-500">{unit}</span>}
      </span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={Math.min(max, Math.max(min, value))}
      onChange={(e) => onChange(Number(e.target.value))}
      className="mt-1 h-1.5 w-full cursor-pointer"
      style={{ accentColor: color }}
    />
    {hint && <span className="block text-[11px] leading-snug text-slate-500">{hint}</span>}
  </label>
);

/** Frosted row of sub-lab / case tabs under the module pill. */
export function SubTabs<T extends string>({ tabs, value, onChange, children }: { tabs: Array<{ id: T; label: string }>; value: T; onChange: (v: T) => void; children?: React.ReactNode }) {
  return (
    <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${value === t.id ? 'bg-amber-700 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          {t.label}
        </button>
      ))}
      {children && <span className="mx-1 h-5 w-px bg-slate-200" />}
      {children}
    </div>
  );
}

/** Horizontal share bar with label (e.g. weathering types, scores). */
export const ShareBar: React.FC<{ label: string; value: number; color: string; text?: string }> = ({ label, value, color, text }) => (
  <div>
    <div className="flex justify-between text-[11px] font-semibold text-slate-600">
      <span>{label}</span>
      <span className="tabular-nums">{text ?? `${Math.round(value * 100)}%`}</span>
    </div>
    <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full transition-all duration-300" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} />
    </div>
  </div>
);
