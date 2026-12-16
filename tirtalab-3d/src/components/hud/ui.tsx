import React from 'react';

export const Section: React.FC<{ title: string; accent?: string; right?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  accent,
  right,
  children,
}) => (
  <section className="rounded-2xl border border-slate-200/90 bg-white/80 p-3">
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
}> = ({ active, onClick, children, title, color = '#2e5797', disabled, className = '' }) => (
  <button
    type="button"
    title={title}
    disabled={disabled}
    onClick={onClick}
    className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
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
    className={`inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
      primary
        ? 'bg-sky-700 text-white hover:bg-sky-800'
        : active
          ? 'bg-sky-100 text-sky-900'
          : 'text-slate-700 hover:bg-slate-100'
    }`}
  >
    {children}
  </button>
);

export const FactorSlider: React.FC<{
  label: string;
  leftTag?: string;
  rightTag?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  color?: string;
  onChange: (v: number) => void;
}> = ({ label, leftTag, rightTag, value, min, max, step = 1, unit = '', color = '#2e5797', onChange }) => (
  <label className="block space-y-1">
    <span className="flex items-baseline justify-between gap-2">
      <span className="text-xs font-bold text-slate-800">{label}</span>
      <span className="font-mono-tech text-xs font-bold" style={{ color }}>
        {value}
        {unit}
      </span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full cursor-pointer"
    />
    {(leftTag || rightTag) && (
      <span className="flex justify-between text-[10px] font-medium text-slate-500">
        <span>{leftTag}</span>
        <span>{rightTag}</span>
      </span>
    )}
  </label>
);

export const StatusBadge: React.FC<{ tone: 'good' | 'bad' | 'warn' | 'info'; children: React.ReactNode }> = ({
  tone,
  children,
}) => {
  const cls = {
    good: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    bad: 'bg-red-50 text-red-800 ring-red-200',
    warn: 'bg-amber-50 text-amber-800 ring-amber-200',
    info: 'bg-sky-50 text-sky-800 ring-sky-200',
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${cls}`}>{children}</span>;
};
