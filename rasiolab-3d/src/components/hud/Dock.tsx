import React from 'react';
import { Info, Minus, Plus, type LucideIcon } from 'lucide-react';

/**
 * Building blocks for the bottom action dock: labelled groups that wrap as a
 * whole (never splitting a control from its label), pill segmented controls,
 * picture steppers and action buttons, plus the live caption chip above it.
 */

type Tone = 'ink' | 'sky' | 'emerald' | 'amber';

const ACTIVE: Record<Tone, string> = {
  ink: 'bg-slate-900 text-white shadow-sm',
  sky: 'bg-sky-600 text-white shadow-sm',
  emerald: 'bg-emerald-700 text-white shadow-sm',
  amber: 'bg-amber-500 text-white shadow-sm',
};

export interface SegOption<T> {
  value: T;
  label: React.ReactNode;
  icon?: LucideIcon;
  /** small sticker picture shown before the label */
  img?: string;
}

/** One-of-many choice drawn as a pill track; the active option is filled. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  tone = 'ink',
  ariaLabel,
}: {
  value: T | null;
  options: readonly SegOption<T>[];
  onChange: (value: T) => void;
  tone?: Tone;
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex max-w-full flex-wrap items-center justify-center gap-0.5 rounded-xl bg-slate-100 p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        const Icon = o.icon;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
              active ? ACTIVE[tone] : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            {o.img && <img src={o.img} alt="" className="-my-1 h-6 w-6 object-contain" draggable={false} />}
            {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * A labelled cluster of controls. The dock wraps between groups first; a group
 * only wraps inside itself when it alone is wider than the screen (phones).
 */
export const DockGroup: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex max-w-full shrink-0 flex-wrap items-center justify-center gap-x-2 gap-y-1">
    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</span>
    {children}
  </div>
);

/** − value + counter with an optional sticker and coloured name. */
export const Stepper: React.FC<{
  name: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  img?: string;
  color?: string;
}> = ({ name, value, min, max, onChange, img, color }) => {
  const step = 'grid h-7 w-7 place-items-center rounded-lg bg-white text-slate-700 shadow-sm transition-colors hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer';
  return (
    <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-0.5 pl-1.5" title={name}>
      {img && <img src={img} alt="" className="h-6 w-6 object-contain" draggable={false} />}
      <span className="max-w-24 truncate text-xs font-bold" style={{ color }}>
        {name}
      </span>
      <button type="button" className={step} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Kurangi ${name}`}>
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="w-6 text-center text-sm font-bold tabular-nums text-slate-900" aria-live="polite">
        {value}
      </span>
      <button type="button" className={step} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`Tambah ${name}`}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

type ButtonVariant = 'primary' | 'success' | 'warn' | 'ghost';

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-sky-600 text-white hover:bg-sky-700 shadow-sm',
  success: 'bg-emerald-700 text-white hover:bg-emerald-600 shadow-sm',
  warn: 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm',
  ghost: 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900',
};

export const DockButton: React.FC<{
  onClick: () => void;
  children: React.ReactNode;
  variant?: ButtonVariant;
  icon?: LucideIcon;
  pressed?: boolean;
}> = ({ onClick, children, variant = 'primary', icon: Icon, pressed }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={pressed}
    className={`flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
      VARIANT[variant]
    } ${pressed ? 'ring-2 ring-sky-500/50' : ''}`}
  >
    {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
    <span>{children}</span>
  </button>
);

/** Live one-line readout of what the 3D table currently shows. */
export const DockCaption: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    className="frosted-hud pointer-events-none flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-slate-700"
    aria-live="polite"
  >
    <Info className="h-3.5 w-3.5 shrink-0 text-sky-600" />
    <span className="truncate">{children}</span>
  </div>
);
