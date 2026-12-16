import React from 'react';
import { useModuleColor } from './theme';

/* Shared HUD building blocks: colourful notebook paper with big touch targets for SD. */

export const Section: React.FC<{ title: string; accent?: string; right?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  accent,
  right,
  children,
}) => (
  <section className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(20,20,19,0.08)]">
    <header className="mb-2 flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-hand text-[15px] font-bold leading-tight text-slate-800">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: accent ?? 'var(--mod)' }} />
        <span className="hl">{title}</span>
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
}> = ({ active, onClick, children, title, color, disabled, className = '' }) => {
  const mod = useModuleColor();
  return (
  <button
    type="button"
    title={title}
    disabled={disabled}
    onClick={onClick}
    className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
      active ? 'text-white shadow-[0_2px_0_rgba(20,20,19,0.22)]' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
    } ${className}`}
    style={active ? { background: color ?? mod.color } : undefined}
  >
    {children}
  </button>
  );
};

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
}> = ({ onClick, children, primary, active, disabled, title }) => {
  const mod = useModuleColor();
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-40 ${
        primary ? 'text-white shadow-[0_3px_0_rgba(20,20,19,0.28)] hover:brightness-105' : active ? 'text-slate-900' : 'text-slate-700 hover:bg-slate-100'
      }`}
      style={primary ? { background: mod.color } : active ? { background: mod.tint, boxShadow: `inset 0 0 0 2px ${mod.color}` } : undefined}
    >
      {children}
    </button>
  );
};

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
}> = ({ label, leftTag, rightTag, value, min, max, step = 1, unit = '', color: colorProp, onChange }) => {
  const mod = useModuleColor();
  const color = colorProp ?? mod.color;
  return (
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
      style={{ accentColor: color }}
    />
    {(leftTag || rightTag) && (
      <span className="flex justify-between text-[10px] font-medium text-slate-500">
        <span>{leftTag}</span>
        <span>{rightTag}</span>
      </span>
    )}
  </label>
  );
};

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

/** Sticky note with a hand-written title: the live "what is happening" observation. */
export const WhatHappens: React.FC<{ title?: string; children: React.ReactNode }> = ({ title = 'Apa yang Terjadi?', children }) => {
  const mod = useModuleColor();
  return (
    <div className="sticky-note px-3.5 pb-3 pt-2.5" style={{ ['--note' as string]: mod.tint }}>
      <h3 className="font-hand text-lg leading-tight text-slate-900">
        <span className="hl">{title}</span>
      </h3>
      <div className="mt-1 text-[13px] leading-snug text-slate-800">{children}</div>
    </div>
  );
};
