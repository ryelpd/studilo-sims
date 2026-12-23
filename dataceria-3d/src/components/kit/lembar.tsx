import React from 'react';
import { Washi } from './paper';
import { ACC, FAINT, HAND, INK, LINE, NUMS, SHEET, SOFT } from './token';
import { MODULE, useUi } from '../../store/uiStore';

/* ============================================================================
 * The worksheet: one large sheet of paper on the oak table, taped at its two
 * upper corners. Sub-labs are index tabs cut into its top edge, so there is
 * never a second navigation box. Everything a module shows lies on this sheet.
 * ========================================================================== */

export function Lembar<T extends string>({ tabs, active, onTab }: { tabs: Array<{ id: T; label: string }>; active: T; onTab: (id: T) => void }) {
  const tw = tabs.length > 2 ? 232 : 260;
  const x0 = SHEET.x + 64;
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
      <Washi cx={SHEET.x + 22} cy={112} w={132} h={34} rot={-40} color={color} seed={2} />
      <Washi cx={SHEET.x + SHEET.w - 22} cy={112} w={132} h={34} rot={40} color={color} seed={5} />
    </>
  );
};
const tabPath = (x: number, y: number, w: number, h: number, r = 16) => `M ${x} ${y + h} V ${y + r} q 0 ${-r} ${r} ${-r} H ${x + w - r} q ${r} 0 ${r} ${r} V ${y + h} Z`;
const sheetPath = (tx: number, tw: number, r = 16) => {
  const { x, y, w, h } = SHEET;
  return `M ${x} ${y + 4} q 0 -4 4 -4 H ${tx} V ${8 + r} q 0 ${-r} ${r} ${-r} H ${tx + tw - r} q ${r} 0 ${r} ${r} V ${y} H ${x + w - 4} q 4 0 4 4 V ${y + h - 4} q 0 4 -4 4 H ${x + 4} q -4 0 -4 -4 Z`;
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

/** Tabular number in ink. */
export const Angka: React.FC<{ x: number; y: number; n: number; size: number; anchor?: 'start' | 'middle' | 'end'; color?: string; className?: string }> = ({ x, y, n, size, anchor = 'middle', color = INK, className }) => (
  <text x={x} y={y} textAnchor={anchor} dominantBaseline="central" fontSize={size} fontWeight={700} fill={color} style={NUMS} pointerEvents="none" className={className}>
    {n}
  </text>
);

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

