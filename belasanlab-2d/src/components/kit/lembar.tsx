import React from 'react';
import { Washi } from './paper';
import { ACC, ACC_TINT, FAINT, HAND, INK, LINE, NUMS, ONES, ONES_TINT, SHEET, SOFT, TENS, TENS_TINT, W } from './token';
import { cellOf } from '../../math/belasan';
import { bounceStore } from '../../store/labStore';
import { MODULE, useUi } from '../../store/uiStore';

/* ============================================================================
 * The worksheet: one large sheet of paper on the oak table, taped at its two
 * upper corners. Sub-labs are index tabs cut into its top edge, so there is
 * never a second navigation box. Everything a module shows lies on this sheet.
 * ========================================================================== */

export function Lembar<T extends string>({ tabs, active, onTab }: { tabs: Array<{ id: T; label: string }>; active: T; onTab: (id: T) => void }) {
  const tw = 270;
  const x0 = PADX;
  return (
    <g>
      {tabs.map((t, i) =>
        t.id === active ? null : (
          <g key={t.id} onClick={() => onTab(t.id)} style={{ cursor: 'pointer' }} role="button" aria-label={t.label}>
            <path d={tabPath(x0 + i * (tw + 10), 14, tw, 96)} fill="#ece9e4" stroke="#141413" strokeOpacity={0.08} filter="url(#soft-shadow)" />
            <text x={x0 + i * (tw + 10) + tw / 2} y={56} textAnchor="middle" dominantBaseline="central" fontSize={28} fontWeight={600} fill={SOFT}>
              {t.label}
            </text>
          </g>
        ),
      )}
      <path d={sheetPath(x0 + Math.max(0, tabs.findIndex((t) => t.id === active)) * (tw + 10), tw)} fill="#fff" filter="url(#card-shadow)" />
      {tabs.map((t, i) =>
        t.id === active ? (
          <text key={t.id} x={x0 + i * (tw + 10) + tw / 2} y={54} textAnchor="middle" dominantBaseline="central" fontSize={30} fontWeight={700} fill={ACC}>
            {t.label}
          </text>
        ) : null,
      )}
    </g>
  );
}
/** The two tapes holding the sheet (drawn above its content). */
export const Selotip: React.FC = () => {
  const color = MODULE[useUi((s) => s.activeModule)].tape;
  return (
    <>
      <Washi cx={26} cy={112} w={132} h={34} rot={-40} color={color} seed={2} />
      <Washi cx={W - 26} cy={112} w={132} h={34} rot={40} color={color} seed={5} />
    </>
  );
};
const PADX = 110;
const tabPath = (x: number, y: number, w: number, h: number, r = 16) => `M ${x} ${y + h} V ${y + r} q 0 ${-r} ${r} ${-r} H ${x + w - r} q ${r} 0 ${r} ${r} V ${y + h} Z`;
const sheetPath = (tx: number, tw: number, r = 16) => {
  const { y, w, h } = SHEET;
  return `M 0 ${y + 4} q 0 -4 4 -4 H ${tx} V ${8 + r} q 0 ${-r} ${r} ${-r} H ${tx + tw - r} q ${r} 0 ${r} ${r} V ${y} H ${w - 4} q 4 0 4 4 V ${y + h - 4} q 0 4 -4 4 H 4 q -4 0 -4 -4 Z`;
};

/** Handwritten heading and one short instruction under it. */
export const Judul: React.FC<{ x: number; y: number; text: string; sub?: string }> = ({ x, y, text, sub }) => (
  <g pointerEvents="none">
    <text x={x} y={y} dominantBaseline="central" fontSize={46} fontWeight={700} fill={INK} style={HAND}>
      {text}
    </text>
    {sub && (
      <text x={x} y={y + 48} dominantBaseline="central" fontSize={26} fontWeight={500} fill={SOFT}>
        {sub}
      </text>
    )}
  </g>
);

export const Teks: React.FC<{ x: number; y: number; size?: number; color?: string; weight?: number; anchor?: 'start' | 'middle' | 'end'; hand?: boolean; children: React.ReactNode }> = ({ x, y, size = 26, color = SOFT, weight = 600, anchor = 'middle', hand, children }) => (
  <text x={x} y={y} textAnchor={anchor} dominantBaseline="central" fontSize={size} fontWeight={weight} fill={color} style={hand ? HAND : undefined} pointerEvents="none">
    {children}
  </text>
);

/** A number whose puluhan digit is green and satuan digit orange, everywhere. */
export const Angka: React.FC<{ x: number; y: number; n: number; size: number; anchor?: 'start' | 'middle' | 'end'; plain?: boolean; className?: string }> = ({ x, y, n, size, anchor = 'middle', plain, className }) => {
  const t = String(n);
  return (
    <text x={x} y={y} textAnchor={anchor} dominantBaseline="central" fontSize={size} fontWeight={700} fill={plain ? INK : ONES} style={NUMS} pointerEvents="none" className={className}>
      {t.length > 1 && !plain && <tspan fill={TENS}>{t[0]}</tspan>}
      {t.length > 1 && !plain ? t[1] : t}
    </text>
  );
};

/** Text pill on the sheet (a label, not a button). */
export const Label: React.FC<{ x: number; y: number; text: string; color?: string; tint?: string; size?: number }> = ({ x, y, text, color = SOFT, tint = FAINT, size = 26 }) => {
  const w = text.length * size * 0.55 + 40;
  return (
    <g pointerEvents="none">
      <rect x={x - w / 2} y={y - 24} width={w} height={48} rx={24} fill={tint} />
      <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={700} fill={color}>
        {text}
      </text>
    </g>
  );
};

/** Round − / + button, 96 units (≥ 64 px on a 1308 px screen). */
export const Bulat: React.FC<{ x: number; y: number; sign: '+' | '−'; onClick: () => void; disabled?: boolean; label: string; r?: number }> = ({ x, y, sign, onClick, disabled, label, r = 44 }) => (
  <g onClick={disabled ? undefined : onClick} style={{ cursor: disabled ? 'default' : 'pointer' }} opacity={disabled ? 0.35 : 1} role="button" aria-label={label}>
    <circle cx={x} cy={y} r={r + 6} fill="transparent" />
    <circle cx={x} cy={y} r={r} fill="#fff" stroke={LINE} strokeWidth={2.5} filter="url(#soft-shadow)" />
    <path d={sign === '+' ? `M ${x - 15} ${y} H ${x + 15} M ${x} ${y - 15} V ${y + 15}` : `M ${x - 15} ${y} H ${x + 15}`} stroke={ACC} strokeWidth={6} strokeLinecap="round" />
  </g>
);

/** Number with − and + on either side. `x` is the centre. */
export const Pengatur: React.FC<{ x: number; y: number; n: number; onChange: (n: number) => void; min?: number; name: string; gap?: number }> = ({ x, y, n, onChange, min = 0, name, gap = 118 }) => (
  <g>
    <Bulat x={x - gap} y={y} sign="−" label={`Kurangi ${name}`} disabled={n <= min} onClick={() => onChange(n - 1)} />
    <Angka x={x} y={y + 2} n={n} size={84} />
    <Bulat x={x + gap} y={y} sign="+" label={`Tambah ${name}`} onClick={() => onChange(n + 1)} />
  </g>
);

/* ------------------------------------------------ Bingkai Sepuluh Ganda */
export interface FrameLayout {
  x: number;
  y: number;
  cw: number;
  ch: number;
  gap: number;
  /** second frame below the first instead of beside it */
  stacked?: boolean;
}
export const framePos = (f: FrameLayout, i: number) => {
  const c = cellOf(i);
  return {
    x: f.x + (f.stacked ? 0 : c.frame * (5 * f.cw + f.gap)) + (c.col + 0.5) * f.cw,
    y: f.y + (f.stacked ? c.frame * (2 * f.ch + f.gap) : 0) + (c.row + 0.5) * f.ch,
  };
};
export const frameBox = (f: FrameLayout) => ({ x: f.x, y: f.y, w: f.stacked ? 5 * f.cw : 10 * f.cw + f.gap, h: f.stacked ? 4 * f.ch + f.gap : 2 * f.ch });

/** The double ten-frame. `tied` frames are held by a green band (1 puluhan). */
export const Bingkai: React.FC<{ f: FrameLayout; n?: number; tied?: number; numbers?: boolean }> = ({ f, n = 0, tied = 0, numbers }) => {
  const at = bounceStore.use((s) => s.at);
  return (
    <g key={at} className={at && Date.now() - at < 900 ? 'pantul' : undefined}>
      {[0, 1].map((k) => {
        const x = f.x + (f.stacked ? 0 : k * (5 * f.cw + f.gap));
        const y = f.y + (f.stacked ? k * (2 * f.ch + f.gap) : 0);
        const w = 5 * f.cw;
        const h = 2 * f.ch;
        const on = tied > k;
        return (
          <g key={k}>
            {on && <rect x={x - 11} y={y - 11} width={w + 22} height={h + 22} rx={26} fill={TENS_TINT} stroke={TENS} strokeWidth={6} className="pop-in" />}
            <rect x={x} y={y} width={w} height={h} rx={16} fill={on ? '#fff' : FAINT} fillOpacity={on ? 0.65 : 1} stroke={on ? 'none' : '#c9c5be'} strokeWidth={2.5} />
            <path d={[1, 2, 3, 4].map((c) => `M ${x + c * f.cw} ${y + 10} V ${y + h - 10}`).join(' ') + ` M ${x + 10} ${y + f.ch} H ${x + w - 10}`} stroke={LINE} strokeWidth={2.5} strokeLinecap="round" />
            {numbers &&
              Array.from({ length: 10 }, (_, i) => k * 10 + i)
                .filter((i) => i < n)
                .map((i) => {
                  const p = framePos(f, i);
                  return (
                    <text key={i} x={p.x - f.cw / 2 + 12} y={p.y - f.ch / 2 + 22} dominantBaseline="central" fontSize={22} fontWeight={700} fill={SOFT} style={NUMS}>
                      {i + 1}
                    </text>
                  );
                })}
          </g>
        );
      })}
    </g>
  );
};

export { ONES, ONES_TINT, TENS, TENS_TINT, ACC_TINT };
