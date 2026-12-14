import React, { useLayoutEffect, useRef, useState } from 'react';
import { TilePart, TileTok, TileTone } from '../../../math/methodSteps';
import { Rect } from './layout';

/* ============================================================================
 * Friendly flat algebra blocks (HTML, sized in em so a whole workspace can be
 * scaled to the free area by changing one font size).
 * ========================================================================== */

export const TONES: Record<TileTone, { bg: string; fg: string; edge: string }> = {
  eq1: { bg: '#dbeafe', fg: '#1d4ed8', edge: '#93c5fd' },
  eq2: { bg: '#ffedd5', fg: '#c2410c', edge: '#fdba74' },
  sub: { bg: '#ede9fe', fg: '#6d28d9', edge: '#c4b5fd' },
  ink: { bg: '#ffffff', fg: '#0f172a', edge: '#cbd5e1' },
  good: { bg: '#dcfce7', fg: '#15803d', edge: '#86efac' },
  warn: { bg: '#fee2e2', fg: '#b91c1c', edge: '#fca5a5' },
  mult: { bg: '#fef3c7', fg: '#b45309', edge: '#fcd34d' },
};

export const PartsView: React.FC<{ parts: TilePart[] }> = ({ parts }) => (
  <>
    {parts.map((p, i) =>
      typeof p === 'string' ? (
        <span key={i} className="whitespace-pre">
          {p}
        </span>
      ) : (
        <span key={i} className="mx-[0.08em] inline-flex flex-col items-center align-middle text-[0.6em] leading-[1.05]">
          <span className="px-[0.15em]">{p.n}</span>
          <span className="h-[0.12em] min-h-[2px] w-full rounded bg-current" />
          <span className="px-[0.15em]">{p.d}</span>
        </span>
      ),
    )}
  </>
);

export interface TileProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  tok: Pick<TileTok, 'kind' | 'parts' | 'tone'>;
  /** extra ring (drop target highlight etc.) */
  ring?: string;
  dim?: boolean;
  ref?: React.Ref<HTMLDivElement>;
}

/** One block. Operators and "=" are bare glyphs, everything else a rounded tile. */
export const Tile: React.FC<TileProps> = ({ tok, ring, dim, className = '', style, ref, ...rest }) => {
  if (tok.kind === 'op' || tok.kind === 'eq') {
    return (
      <div
        ref={ref}
        className={`flex h-[1.9em] min-w-[0.9em] items-center justify-center px-[0.1em] font-bold text-slate-500 ${className}`}
        style={{ opacity: dim ? 0.45 : 1, ...style }}
        {...rest}
      >
        {tok.parts.join('')}
      </div>
    );
  }
  const t = TONES[tok.tone];
  const isVar = tok.kind === 'var';
  return (
    <div
      ref={ref}
      className={`flex h-[1.9em] min-w-[1.6em] select-none items-center justify-center whitespace-nowrap rounded-[0.42em] px-[0.42em] font-bold tabular-nums transition-[box-shadow,opacity,background-color] duration-300 ${
        isVar ? 'italic' : ''
      } ${className}`}
      style={{
        background: t.bg,
        color: t.fg,
        boxShadow: `inset 0 -0.14em 0 ${t.edge}, 0 0.06em 0.18em rgba(15,23,42,0.10)${ring ? `, 0 0 0 0.14em ${ring}` : ''}`,
        opacity: dim ? 0.45 : 1,
        ...style,
      }}
      {...rest}
    >
      <PartsView parts={tok.parts} />
    </div>
  );
};

/** Row label pill on the left of a tile row. */
export const RowLabel: React.FC<{ text: string; color: string }> = ({ text, color }) => (
  <div
    className="flex h-[1.6em] w-[10.5em] shrink-0 whitespace-nowrap items-center justify-center rounded-full text-[0.62em] font-bold uppercase tracking-wide text-white"
    style={{ background: color }}
  >
    {text}
  </div>
);

/**
 * Absolutely positioned box at `rect` whose content font size shrinks (down to
 * `min`) so the content always fits the free area.
 */
export const FitBox: React.FC<{ rect: Rect; base?: number; min?: number; children: React.ReactNode; className?: string }> = ({
  rect,
  base = 28,
  min = 12,
  children,
  className = '',
}) => {
  const inner = useRef<HTMLDivElement>(null);
  const [fs, setFs] = useState(base);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const fit = () => {
      const cur = parseFloat(el.style.fontSize) || base;
      const w = el.scrollWidth;
      const h = el.scrollHeight;
      if (!w || !h) return;
      const k = Math.min(rect.w / w, rect.h / h);
      const next = Math.max(min, Math.min(base, cur * k));
      if (Math.abs(next - cur) / cur > 0.015) setFs(next);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rect.w, rect.h, base, min]);
  return (
    <div className="absolute flex justify-center" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}>
      <div ref={inner} className={`h-max w-max ${className}`} style={{ fontSize: fs }}>
        {children}
      </div>
    </div>
  );
};

/** Keyframes used by the Modul 2 boards (scoped names). */
export const MetodeStyles: React.FC = () => (
  <style>{`
@keyframes metode-rise { from { opacity: 0; transform: translateY(0.6em); } to { opacity: 1; transform: none; } }
@keyframes metode-shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-0.3em); } 40% { transform: translateX(0.3em); } 60% { transform: translateX(-0.2em); } 80% { transform: translateX(0.2em); } }
@keyframes metode-pulse-ring { 0%,100% { box-shadow: 0 0 0 0.12em rgba(124,58,237,0.55); } 50% { box-shadow: 0 0 0 0.32em rgba(124,58,237,0.18); } }
@keyframes metode-bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-0.12em); } }
@keyframes metode-pop { 0% { transform: scale(0.6); opacity: 0; } 70% { transform: scale(1.08); opacity: 1; } 100% { transform: scale(1); } }
@keyframes metode-collapse { 0% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(0.3); } }
@keyframes metode-glow { 0% { box-shadow: 0 0 0 0 rgba(22,163,74,0.6); } 100% { box-shadow: 0 0 0 0.8em rgba(22,163,74,0); } }
.metode-rise { animation: metode-rise 420ms cubic-bezier(.2,.8,.2,1) both; }
.metode-shake { animation: metode-shake 420ms ease both; }
.metode-target { animation: metode-pulse-ring 1.2s ease-in-out infinite; border-radius: 0.42em; }
.metode-bob { animation: metode-bob 1.6s ease-in-out infinite; }
.metode-pop { animation: metode-pop 360ms cubic-bezier(.2,.9,.3,1.3) both; }
.metode-glow { animation: metode-glow 900ms ease-out 1; }
`}</style>
);

/** Large instruction banner at the top of a workspace. */
export const Banner: React.FC<{ step?: string; text: React.ReactNode; tone?: 'info' | 'warn' | 'good' }> = ({ step, text, tone = 'info' }) => {
  const c = tone === 'warn' ? 'bg-red-50 text-red-700 ring-red-200' : tone === 'good' ? 'bg-green-50 text-green-700 ring-green-200' : 'bg-white text-slate-700 ring-slate-200';
  return (
    <div className={`metode-rise inline-flex max-w-[36em] items-center gap-[0.5em] rounded-[0.8em] px-[0.8em] py-[0.45em] text-[0.62em] font-semibold shadow-sm ring-1 ${c}`}>
      {step && <span className="shrink-0 rounded-full bg-slate-900 px-[0.6em] py-[0.15em] text-[0.85em] font-bold text-white">{step}</span>}
      <span>{text}</span>
    </div>
  );
};
