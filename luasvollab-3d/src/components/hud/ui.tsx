import React, { useEffect, useRef, useState } from 'react';
import { ChevronUp, Minus, Plus, Volume2 } from 'lucide-react';
import { sayText } from '../../math/speech';

/* HUD controls: one ink accent, one radius, 48 px targets. Three kinds of button only:
   primary (filled ink), quiet (text on paper), segment (choice in a group). */

export const Btn: React.FC<{ onClick?: () => void; primary?: boolean; disabled?: boolean; glow?: boolean; title?: string; className?: string; children: React.ReactNode }> = ({ onClick, primary, disabled, glow, title, className = '', children }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    disabled={disabled}
    onClick={onClick}
    className={`inline-flex h-12 min-w-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-[10px] px-3.5 text-[15px] font-bold transition active:scale-[0.98] disabled:cursor-default disabled:active:scale-100 ${
      primary ? (disabled ? 'bg-slate-100 text-slate-400' : 'bg-[var(--mod)] px-5 text-white hover:brightness-110') : 'text-slate-700 hover:bg-slate-100 disabled:opacity-35'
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
          className={`flex h-12 min-w-12 ${stack ? 'shrink-0' : 'flex-1'} items-center justify-center gap-2 rounded-[9px] px-2.5 text-[15px] font-bold transition ${o.id === value ? 'bg-white text-[var(--mod)] shadow-[0_1px_3px_rgba(20,20,19,0.18)]' : 'text-slate-500 hover:text-slate-800'}`}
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
    <header className="flex min-h-10 items-center justify-between">
      <h3 className="font-hand text-[21px] font-bold leading-none text-slate-900">{title}</h3>
      {say !== undefined && (
        <button type="button" title="Dengarkan" aria-label={`Dengarkan: ${title}`} onClick={() => sayText(say)} className="-mr-2 flex h-12 w-12 items-center justify-center rounded-full text-[var(--mod)] transition hover:bg-slate-100">
          <Volume2 className="h-6 w-6" />
        </button>
      )}
    </header>
    {children}
  </section>
);


/** Picker in the dock: shows the choice, opens a small sheet of paper with the others. */
export function Pilihan<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<{ id: T; label: string; ket?: string }>; onChange: (v: T) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const tutup = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', tutup, true);
    window.addEventListener('keydown', tutup);
    return () => {
      window.removeEventListener('pointerdown', tutup, true);
      window.removeEventListener('keydown', tutup);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${options.find((o) => o.id === value)?.label}`} onClick={() => setOpen(!open)} className={`flex h-12 items-center gap-2.5 whitespace-nowrap rounded-[10px] px-3.5 text-left transition ${open ? 'bg-slate-100' : 'hover:bg-slate-100'}`}>
        <span>
          <span className="block text-[11.5px] font-semibold leading-tight text-slate-500">{label}</span>
          <span className="block text-[15px] font-bold leading-tight text-slate-800">{options.find((o) => o.id === value)?.label}</span>
        </span>
        <ChevronUp className={`h-4 w-4 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="listbox" aria-label={label} className="kertas pop-in absolute bottom-[62px] left-0 z-50 min-w-[210px] p-1.5">
          <span className="washi -top-3 left-1/2 -ml-[52px]" />
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="option"
              aria-selected={o.id === value}
              onClick={() => {
                setOpen(false);
                if (o.id !== value) onChange(o.id);
              }}
              className={`flex h-12 w-full items-center justify-between gap-5 whitespace-nowrap rounded-[9px] px-3.5 text-[15px] font-bold transition ${o.id === value ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-700 hover:bg-slate-100'}`}
            >
              {o.label}
              {o.ket && <span className="text-[13px] font-semibold text-slate-500">{o.ket}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const Langkah: React.FC<{ label: string; value: number; min: number; max: number; onUbah: (d: number) => void }> = ({ label, value, min, max, onUbah }) => (
  <div className="flex items-center justify-between">
    <span className="text-[15px] font-semibold text-slate-700">{label}</span>
    <span className="flex items-center">
      <Btn title={`Kurangi ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onUbah(-1)} className="!px-0">
        <Minus className="h-5 w-5" />
      </Btn>
      <span className="w-7 text-center text-[20px] font-bold tabular-nums text-slate-900">{value}</span>
      <Btn title={`Tambah ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onUbah(1)} className="!px-0">
        <Plus className="h-5 w-5" />
      </Btn>
    </span>
  </div>
);

export const Baris: React.FC<{ label: React.ReactNode; warna?: string; kuat?: boolean; children: React.ReactNode }> = ({ label, warna, kuat, children }) => (
  <div className={`flex min-h-9 items-center justify-between gap-3 text-[15px] ${kuat ? 'font-bold text-[var(--mod)]' : 'text-slate-700'}`}>
    <span className="flex items-center gap-2">
      {warna && <span className="h-4 w-4 rounded-[4px]" style={{ background: warna }} />}
      {label}
    </span>
    <span className={`tabular-nums ${kuat ? 'text-[19px]' : 'font-bold text-slate-900'}`}>{children}</span>
  </div>
);
export const Catatan: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="py-1.5 text-[15px] leading-snug text-slate-700">{children}</p>;
