import React from 'react';
import type { Frac } from '../../../math/fraction';
import type { Quantity } from '../../../math/scenarios';
import type { Var } from '../../../math/spldv';
import { COLORS } from '../../canvas/planeParts';
import { ArtState, RowStrip, approxWidth, valueOk, valueText } from './artModel';

/* ============================================================================
 * Flat-vector building blocks for the Modul 3 story illustrations. Everything
 * is drawn in the virtual 1000 × 620 space (see artModel.ART_W / ART_H).
 * ========================================================================== */

export const INK = '#0f172a';
export const MUTED = '#64748b';
export const LINE = '#e2e8f0';
export const GOOD = COLORS.solution;
export const BAD = '#dc2626';
export const WARN = '#d97706';
export const EQ_COLOR = [COLORS.eq1, COLORS.eq2] as const;
export const VAR_COLOR: Record<Var, string> = { x: COLORS.eq1, y: COLORS.eq2 };

/** Shared gradients and shadows (ids are prefixed "ma-"). */
export const ArtDefs: React.FC = () => (
  <defs>
    <filter id="ma-shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx={0} dy={6} stdDeviation={9} floodColor="#0f172a" floodOpacity={0.1} />
      <feDropShadow dx={0} dy={1} stdDeviation={1.2} floodColor="#0f172a" floodOpacity={0.1} />
    </filter>
    <filter id="ma-shadow-sm" x="-20%" y="-20%" width="140%" height="160%">
      <feDropShadow dx={0} dy={2} stdDeviation={2.2} floodColor="#0f172a" floodOpacity={0.16} />
    </filter>
    <linearGradient id="ma-paper" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#ffffff" />
      <stop offset="1" stopColor="#f8fafc" />
    </linearGradient>
    <linearGradient id="ma-receipt" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#ffffff" />
      <stop offset="1" stopColor="#fbfaf6" />
    </linearGradient>
    <linearGradient id="ma-asphalt" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#4b5563" />
      <stop offset="1" stopColor="#374151" />
    </linearGradient>
    <linearGradient id="ma-gloss" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#ffffff" stopOpacity={0.55} />
      <stop offset="0.5" stopColor="#ffffff" stopOpacity={0} />
    </linearGradient>
    <linearGradient id="ma-shade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#000000" stopOpacity={0} />
      <stop offset="1" stopColor="#000000" stopOpacity={0.16} />
    </linearGradient>
    <linearGradient id="ma-wood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#0e7490" />
      <stop offset="1" stopColor="#155e75" />
    </linearGradient>
    <radialGradient id="ma-portrait" cx="0.5" cy="0.4" r="0.7">
      <stop offset="0" stopColor="#e0f2fe" />
      <stop offset="1" stopColor="#bae6fd" />
    </radialGradient>
    <radialGradient id="ma-portrait2" cx="0.5" cy="0.4" r="0.7">
      <stop offset="0" stopColor="#fef3c7" />
      <stop offset="1" stopColor="#fde68a" />
    </radialGradient>
  </defs>
);

/* ------------------------------------------------------------- cards */

export const Card: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  fill?: string;
  stroke?: string;
  dashed?: boolean;
  children?: React.ReactNode;
}> = ({ x, y, w, h, r = 22, fill = 'url(#ma-paper)', stroke = LINE, dashed, children }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={stroke} strokeWidth={1.5} filter="url(#ma-shadow)" strokeDasharray={dashed ? '8 6' : undefined} />
    {children}
  </g>
);

/** Header band of a card in the equation colour, with a numbered badge. */
export const CardHeader: React.FC<{ x: number; y: number; w: number; color: string; n?: 1 | 2; title: string; right?: string; h?: number }> = ({
  x,
  y,
  w,
  color,
  n,
  title,
  right,
  h = 46,
}) => (
  <g>
    <path d={`M${x} ${y + 22}a22 22 0 0 1 22 -22h${w - 44}a22 22 0 0 1 22 22v${h - 22}h${-w}z`} fill={color} />
    <rect x={x} y={y} width={w} height={h} rx={22} fill="url(#ma-gloss)" opacity={0.5} />
    {n && (
      <g>
        <circle cx={x + 30} cy={y + h / 2} r={14} fill="#ffffff" />
        <text x={x + 30} y={y + h / 2 + 6} fontSize={17} fontWeight={800} fill={color} textAnchor="middle">
          {n}
        </text>
      </g>
    )}
    <text x={x + (n ? 54 : 22)} y={y + h / 2 + 7} fontSize={19} fontWeight={800} fill="#ffffff" letterSpacing={0.3}>
      {title}
    </text>
    {right && (
      <text x={x + w - 20} y={y + h / 2 + 6} fontSize={14} fontWeight={700} fill="#ffffff" opacity={0.85} textAnchor="end">
        {right}
      </text>
    )}
  </g>
);

export const Pill: React.FC<{
  x: number;
  y: number;
  text: string;
  color: string;
  filled?: boolean;
  size?: number;
  anchor?: 'start' | 'middle' | 'end';
  icon?: string;
}> = ({ x, y, text, color, filled = true, size = 16, anchor = 'start', icon }) => {
  const label = icon ? `${icon}  ${text}` : text;
  const w = approxWidth(label, size) + size * 1.4;
  const h = size + 16;
  const left = anchor === 'start' ? x : anchor === 'middle' ? x - w / 2 : x - w;
  return (
    <g filter="url(#ma-shadow-sm)">
      <rect x={left} y={y - h / 2} width={w} height={h} rx={h / 2} fill={filled ? color : '#ffffff'} stroke={color} strokeWidth={filled ? 0 : 2} />
      <text x={left + w / 2} y={y + size * 0.36} fontSize={size} fontWeight={800} fill={filled ? '#ffffff' : color} textAnchor="middle">
        {label}
      </text>
    </g>
  );
};

/** Round x / y badge linking an object to a variable. */
export const VarBadge: React.FC<{ x: number; y: number; v: Var; r?: number }> = ({ x, y, v, r = 17 }) => (
  <g filter="url(#ma-shadow-sm)">
    <circle cx={x} cy={y} r={r} fill={VAR_COLOR[v]} stroke="#ffffff" strokeWidth={3} />
    <text x={x} y={y + r * 0.36} fontSize={r * 1.25} fontWeight={800} fontStyle="italic" fontFamily="Georgia, 'Times New Roman', serif" fill="#ffffff" textAnchor="middle">
      {v}
    </text>
  </g>
);

/**
 * Price-tag shaped value label for an unknown story quantity:
 * "?" until solved, then the exact value (green when sensible, red otherwise).
 */
export const ValueTag: React.FC<{
  x: number;
  y: number;
  q: Quantity;
  value: Frac | null;
  v?: Var;
  unit?: string;
  w?: number;
  size?: number;
  /** pulse the outline (waiting for a variable) */
  waiting?: boolean;
}> = ({ x, y, q, value, v, unit, w: wIn, size = 22, waiting }) => {
  const text = value ? valueText(q, value) : '?';
  const ok = value ? valueOk(q, value) : true;
  const color = value ? (ok ? GOOD : BAD) : v ? VAR_COLOR[v] : '#94a3b8';
  const unitW = unit ? approxWidth(unit, 14) + 8 : 0;
  const badgeW = v ? 34 : 0;
  const w = wIn ?? Math.max(96, approxWidth(text, size) + unitW + badgeW + 44);
  const h = size + 24;
  const notch = h / 2;
  const d = `M${x + notch} ${y - h / 2}h${w - notch - 10}a10 10 0 0 1 10 10v${h - 20}a10 10 0 0 1 -10 10h${-(w - notch - 10)}l${-notch} ${-h / 2}z`;
  const textX = x + notch + badgeW + (w - notch - badgeW - unitW) / 2;
  return (
    <g>
      <path
        d={d}
        fill={value ? (ok ? '#f0fdf4' : '#fef2f2') : '#ffffff'}
        stroke={color}
        strokeWidth={2.5}
        strokeDasharray={!value && !v ? '6 5' : undefined}
        filter="url(#ma-shadow-sm)"
      >
        {waiting && !value && !v && <animate attributeName="stroke-dashoffset" values="0;22" dur="1.2s" repeatCount="indefinite" />}
      </path>
      <circle cx={x + notch * 0.8} cy={y} r={4.5} fill="#ffffff" stroke={color} strokeWidth={2} />
      {v && <VarBadge x={x + notch + 18} y={y} v={v} r={14} />}
      <text x={textX} y={y + size * 0.36} fontSize={size} fontWeight={800} fill={value ? color : v ? VAR_COLOR[v] : '#94a3b8'} textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {text}
      </text>
      {unit && (
        <text x={x + w - 12} y={y + 5} fontSize={14} fontWeight={700} fill={MUTED} textAnchor="end">
          {unit}
        </text>
      )}
    </g>
  );
};

/* ------------------------------------------------- equation strip (P1/P2) */

const TOKEN_FILL: Record<string, string> = { num: INK, op: '#475569', blank: '#94a3b8', x: COLORS.eq1, y: COLORS.eq2 };

/**
 * The student's typed row under a story card: "(1) 3x + 2y = 19000 ✓".
 * Mirrors the inspector's Visual-to-Algebra Mapper live.
 */
export const EqStrip: React.FC<{ x: number; y: number; w: number; i: 0 | 1; strip: RowStrip; size?: number }> = ({ x, y, w, i, strip, size: maxSize = 22 }) => {
  const color = EQ_COLOR[i];
  // shrink long rows (e.g. 25000x + 20000y = 390000) to fit between the badges
  const chars = strip.tokens.reduce((n, t) => n + t.t.length + (t.k === 'op' ? 2 : 0), 0);
  const h = maxSize + 22;
  const size = Math.max(12, Math.min(maxSize, (w - 2 * h - 8) / (chars * 0.6)));
  const st = strip.status;
  const ok = st === 'benar' || st === 'setara';
  const border = ok ? GOOD : st === 'salah' ? BAD : color;
  const bg = ok ? '#f0fdf4' : st === 'salah' ? '#fef2f2' : '#ffffff';
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={bg} stroke={border} strokeWidth={2} strokeDasharray={st === 'empty' ? '6 5' : undefined} />
      <circle cx={x + h / 2} cy={y + h / 2} r={h / 2 - 7} fill={color} />
      <text x={x + h / 2} y={y + h / 2 + 5} fontSize={14} fontWeight={800} fill="#ffffff" textAnchor="middle">
        {i + 1}
      </text>
      <text x={x + w / 2} y={y + h / 2 + size * 0.36} fontSize={size} fontWeight={700} textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {strip.tokens.map((t, k) => (
          <tspan
            key={k}
            fill={TOKEN_FILL[t.k]}
            fontStyle={t.k === 'x' || t.k === 'y' ? 'italic' : undefined}
            fontFamily={t.k === 'x' || t.k === 'y' ? "Georgia, 'Times New Roman', serif" : undefined}
            fontWeight={t.k === 'x' || t.k === 'y' ? 800 : 700}
          >
            {(t.k === 'op' ? ` ${t.t} ` : t.t)}
          </tspan>
        ))}
      </text>
      {st !== 'empty' && (
        <g>
          <circle cx={x + w - h / 2} cy={y + h / 2} r={h / 2 - 8} fill={ok ? GOOD : BAD} />
          <path
            d={ok ? `M${x + w - h / 2 - 7} ${y + h / 2}l5 5l9 -10` : `M${x + w - h / 2 - 6} ${y + h / 2 - 6}l12 12m0 -12l-12 12`}
            stroke="#ffffff"
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </g>
  );
};

/** Placeholder under a story card in step 1 ("kartu cerita 1"). */
export const StripPlaceholder: React.FC<{ x: number; y: number; w: number; i: 0 | 1; text?: string }> = ({ x, y, w, i, text }) => (
  <g opacity={0.8}>
    <rect x={x} y={y} width={w} height={44} rx={22} fill="#f8fafc" stroke={EQ_COLOR[i]} strokeOpacity={0.35} strokeWidth={1.5} strokeDasharray="5 5" />
    <text x={x + w / 2} y={y + 28} fontSize={15} fontWeight={700} fill={MUTED} textAnchor="middle">
      {text ?? `Kartu cerita ${i + 1} → Persamaan ${i + 1}`}
    </text>
  </g>
);

/** Strip, placeholder or nothing, depending on the step. */
export const StatementFooter: React.FC<{ art: ArtState; i: 0 | 1; x: number; y: number; w: number; size?: number }> = ({ art, i, x, y, w, size }) =>
  art.strips ? <EqStrip x={x} y={y} w={w} i={i} strip={art.strips[i]} size={size} /> : <StripPlaceholder x={x} y={y} w={w} i={i} />;

/** Small check / cross used to confirm a story total after solving. */
export const CheckMark: React.FC<{ x: number; y: number; ok: boolean; r?: number }> = ({ x, y, ok, r = 13 }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={ok ? GOOD : BAD} />
    <path
      d={ok ? `M${x - r * 0.45} ${y}l${r * 0.32} ${r * 0.34}l${r * 0.6} ${-r * 0.7}` : `M${x - r * 0.4} ${y - r * 0.4}l${r * 0.8} ${r * 0.8}m0 ${-r * 0.8}l${-r * 0.8} ${r * 0.8}`}
      stroke="#ffffff"
      strokeWidth={r * 0.24}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </g>
);

/* ------------------------------------------------------------ header */

const STEP_TEXT = ['Langkah 1 · Misalkan x dan y untuk tanda "?"', 'Langkah 2 · Ubah tiap kartu jadi persamaan', 'Langkah 3 · Selesaikan sistemnya'];

export const ArtHeader: React.FC<{ title: string; glyph: React.ReactNode; art: ArtState }> = ({ title, glyph, art }) => {
  const v = art.verdict;
  let text = STEP_TEXT[art.step - 1];
  let color = '#334155';
  let icon = '';
  if (v) {
    color = v === 'masuk-akal' ? GOOD : v === 'kurang-realistis' ? WARN : BAD;
    icon = v === 'masuk-akal' ? '✓' : v === 'kurang-realistis' ? '!' : '✗';
    text = {
      'masuk-akal': 'Masuk akal · sesuai cerita',
      'kurang-realistis': 'Kurang realistis',
      'tidak-masuk-akal': 'Tidak masuk akal',
      'tidak-tentu': 'Tidak dapat ditentukan',
    }[v];
    if (art.reason) text += ` · ${art.reason}`;
  }
  const titleW = approxWidth(title, 24) + 78;
  const maxPill = 1000 - titleW - 24;
  const size = approxWidth(text, 16) + 40 > maxPill ? 14 : 16;
  return (
    <g>
      <g filter="url(#ma-shadow-sm)">
        <rect x={0} y={0} width={titleW} height={48} rx={24} fill="#ffffff" stroke={LINE} />
      </g>
      <circle cx={24} cy={24} r={17} fill="#0f172a" />
      <g transform="translate(24 24)">{glyph}</g>
      <text x={50} y={32} fontSize={24} fontWeight={800} fill={INK}>
        {title}
      </text>
      <Pill x={1000} y={24} text={text} color={color} filled={!!v} anchor="end" size={size} icon={icon || undefined} />
    </g>
  );
};

/* ------------------------------------------------------------- icons */

/** Notebook (buku tulis), top-left at (x, y), size w × h. */
export const Notebook: React.FC<{ x: number; y: number; w?: number; h?: number; color?: string; ghost?: boolean }> = ({ x, y, w = 28, h = 36, color = '#2563eb', ghost }) => (
  <g opacity={ghost ? 0.35 : 1}>
    <rect x={x + 2} y={y + 2} width={w} height={h} rx={4} fill="#0f172a" opacity={0.12} />
    <rect x={x} y={y} width={w} height={h} rx={4} fill={color} />
    <rect x={x} y={y} width={w} height={h} rx={4} fill="url(#ma-shade)" />
    <rect x={x + w * 0.28} y={y + h * 0.22} width={w * 0.6} height={h * 0.2} rx={2} fill="#ffffff" opacity={0.92} />
    {[0.18, 0.4, 0.62, 0.84].map((t) => (
      <circle key={t} cx={x + 2} cy={y + h * t} r={1.9} fill="#e2e8f0" stroke="#475569" strokeWidth={0.8} />
    ))}
  </g>
);

/** Upright pencil, top-left at (x, y). */
export const Pencil: React.FC<{ x: number; y: number; w?: number; h?: number; ghost?: boolean }> = ({ x, y, w = 12, h = 42, ghost }) => {
  const body = h * 0.66;
  return (
    <g opacity={ghost ? 0.35 : 1}>
      <rect x={x} y={y} width={w} height={h * 0.12} rx={3} fill="#f472b6" />
      <rect x={x} y={y + h * 0.1} width={w} height={h * 0.07} fill="#cbd5e1" />
      <rect x={x} y={y + h * 0.17} width={w} height={body} fill="#facc15" />
      <rect x={x + w * 0.55} y={y + h * 0.17} width={w * 0.45} height={body} fill="#eab308" />
      <path d={`M${x} ${y + h * 0.17 + body}L${x + w / 2} ${y + h}L${x + w} ${y + h * 0.17 + body}z`} fill="#fde68a" />
      <path d={`M${x + w * 0.36} ${y + h * 0.94}L${x + w / 2} ${y + h}L${x + w * 0.64} ${y + h * 0.94}z`} fill="#334155" />
    </g>
  );
};

/** Top-down car inside the box (x, y, w, h), nose up. */
export const CarTop: React.FC<{ x: number; y: number; w: number; h: number; color?: string }> = ({ x, y, w, h, color = '#2563eb' }) => {
  const r = Math.min(w, h) * 0.28;
  return (
    <g>
      <rect x={x + 2} y={y + 4} width={w} height={h} rx={r} fill="#000000" opacity={0.25} />
      {/* wheels */}
      {[0.2, 0.72].map((t) => (
        <g key={t}>
          <rect x={x - w * 0.06} y={y + h * t} width={w * 0.14} height={h * 0.16} rx={2} fill="#111827" />
          <rect x={x + w * 0.92} y={y + h * t} width={w * 0.14} height={h * 0.16} rx={2} fill="#111827" />
        </g>
      ))}
      <rect x={x} y={y} width={w} height={h} rx={r} fill={color} />
      <rect x={x} y={y} width={w} height={h} rx={r} fill="url(#ma-shade)" />
      {/* windshield, roof, rear window */}
      <path d={`M${x + w * 0.14} ${y + h * 0.3}Q${x + w / 2} ${y + h * 0.18} ${x + w * 0.86} ${y + h * 0.3}L${x + w * 0.8} ${y + h * 0.42}H${x + w * 0.2}z`} fill="#bfdbfe" />
      <rect x={x + w * 0.2} y={y + h * 0.43} width={w * 0.6} height={h * 0.3} rx={w * 0.08} fill={color} stroke="#ffffff" strokeOpacity={0.35} />
      <path d={`M${x + w * 0.2} ${y + h * 0.75}H${x + w * 0.8}L${x + w * 0.84} ${y + h * 0.86}Q${x + w / 2} ${y + h * 0.92} ${x + w * 0.16} ${y + h * 0.86}z`} fill="#93c5fd" />
      {/* headlights */}
      <circle cx={x + w * 0.24} cy={y + h * 0.06} r={w * 0.07} fill="#fef9c3" />
      <circle cx={x + w * 0.76} cy={y + h * 0.06} r={w * 0.07} fill="#fef9c3" />
    </g>
  );
};

/** Top-down motorbike with rider (nose up). */
export const MotorTop: React.FC<{ x: number; y: number; w: number; h: number; color?: string }> = ({ x, y, w, h, color = '#ea580c' }) => {
  const cx = x + w / 2;
  return (
    <g>
      <ellipse cx={cx + 2} cy={y + h / 2 + 4} rx={w * 0.22} ry={h * 0.46} fill="#000000" opacity={0.22} />
      <rect x={cx - w * 0.09} y={y} width={w * 0.18} height={h * 0.22} rx={w * 0.08} fill="#111827" />
      <rect x={cx - w * 0.09} y={y + h * 0.78} width={w * 0.18} height={h * 0.22} rx={w * 0.08} fill="#111827" />
      <rect x={cx - w * 0.17} y={y + h * 0.14} width={w * 0.34} height={h * 0.7} rx={w * 0.16} fill={color} />
      <rect x={cx - w * 0.17} y={y + h * 0.14} width={w * 0.34} height={h * 0.7} rx={w * 0.16} fill="url(#ma-shade)" />
      <rect x={cx - w * 0.42} y={y + h * 0.22} width={w * 0.84} height={h * 0.05} rx={2} fill="#334155" />
      {/* rider: shoulders + helmet */}
      <ellipse cx={cx} cy={y + h * 0.5} rx={w * 0.3} ry={h * 0.12} fill="#475569" />
      <circle cx={cx} cy={y + h * 0.46} r={w * 0.17} fill="#f8fafc" stroke="#cbd5e1" strokeWidth={1} />
      <rect x={cx - w * 0.1} y={y + h * 0.38} width={w * 0.2} height={h * 0.04} rx={2} fill="#1e293b" />
    </g>
  );
};

/** Covered vehicle with a "?" (the split is still unknown). */
export const MysteryVehicle: React.FC<{ x: number; y: number; w: number; h: number }> = ({ x, y, w, h }) => (
  <g>
    <rect x={x + 2} y={y + 4} width={w} height={h} rx={Math.min(w, h) * 0.3} fill="#000000" opacity={0.2} />
    <rect x={x} y={y} width={w} height={h} rx={Math.min(w, h) * 0.3} fill="#cbd5e1" />
    <path d={`M${x + w * 0.2} ${y + h * 0.1}Q${x + w * 0.35} ${y + h * 0.5} ${x + w * 0.2} ${y + h * 0.9}`} stroke="#94a3b8" strokeWidth={1.5} fill="none" />
    <path d={`M${x + w * 0.8} ${y + h * 0.1}Q${x + w * 0.65} ${y + h * 0.5} ${x + w * 0.8} ${y + h * 0.9}`} stroke="#94a3b8" strokeWidth={1.5} fill="none" />
    <text x={x + w / 2} y={y + h / 2 + Math.min(w, h) * 0.22} fontSize={Math.min(w, h) * 0.62} fontWeight={900} fill="#64748b" textAnchor="middle">
      ?
    </text>
  </g>
);

/** Standing person, feet at (x, y), total height h. */
export const Person: React.FC<{ x: number; y: number; h: number; shirt: string; hair?: string; skin?: string; ticket?: string; mystery?: boolean; long?: boolean }> = ({
  x,
  y,
  h,
  shirt,
  hair = '#1f2937',
  skin = '#f2c29b',
  ticket,
  mystery,
  long,
}) => {
  const head = h * 0.13;
  const bw = h * 0.3;
  const top = y - h;
  return (
    <g>
      <ellipse cx={x} cy={y} rx={bw * 0.7} ry={h * 0.035} fill="#0f172a" opacity={0.15} />
      {/* legs */}
      <rect x={x - bw * 0.36} y={top + h * 0.62} width={bw * 0.3} height={h * 0.38} rx={bw * 0.12} fill={mystery ? '#94a3b8' : '#334155'} />
      <rect x={x + bw * 0.06} y={top + h * 0.62} width={bw * 0.3} height={h * 0.38} rx={bw * 0.12} fill={mystery ? '#94a3b8' : '#334155'} />
      {/* body */}
      <rect x={x - bw / 2} y={top + head * 2 + h * 0.02} width={bw} height={h * 0.42} rx={bw * 0.38} fill={shirt} />
      <rect x={x - bw / 2} y={top + head * 2 + h * 0.02} width={bw} height={h * 0.42} rx={bw * 0.38} fill="url(#ma-shade)" />
      {/* head */}
      <circle cx={x} cy={top + head} r={head} fill={mystery ? '#cbd5e1' : skin} />
      {!mystery && (
        <path d={`M${x - head} ${top + head}a${head} ${head} 0 0 1 ${head * 2} 0q${-head * 0.4} ${-head * 0.45} ${-head} ${-head * 0.35}q${-head * 0.6} ${head * 0.1} ${-head} ${head * 0.35}z`} fill={hair} />
      )}
      {!mystery && long && <path d={`M${x - head} ${top + head}q${-head * 0.1} ${head * 1.4} ${head * 0.25} ${head * 1.5}v${-head * 1.2}z`} fill={hair} />}
      {mystery && (
        <text x={x} y={top + head + head * 0.45} fontSize={head * 1.3} fontWeight={900} fill="#64748b" textAnchor="middle">
          ?
        </text>
      )}
      {ticket && (
        <g transform={`translate(${x + bw * 0.42} ${top + h * 0.42}) rotate(-12)`}>
          <rect x={0} y={0} width={h * 0.16} height={h * 0.1} rx={2} fill={ticket} stroke="#ffffff" strokeWidth={1.2} />
        </g>
      )}
    </g>
  );
};

/** Ticket stub with notches and perforation; top-left at (x, y). */
export const TicketStub: React.FC<{ x: number; y: number; w: number; h: number; color: string; title: string; price: string }> = ({ x, y, w, h, color, title, price }) => {
  const n = h * 0.16;
  const cut = w * 0.7;
  const d = `M${x + 8} ${y}H${x + cut - n}a${n} ${n} 0 0 0 ${2 * n} 0H${x + w - 8}a8 8 0 0 1 8 8V${y + h - 8}a8 8 0 0 1 -8 8H${x + cut + n}a${n} ${n} 0 0 0 ${-2 * n} 0H${x + 8}a8 8 0 0 1 -8 -8V${y + 8}a8 8 0 0 1 8 -8z`;
  return (
    <g filter="url(#ma-shadow-sm)">
      <path d={d} fill={color} />
      <path d={d} fill="url(#ma-gloss)" opacity={0.6} />
      <line x1={x + cut} y1={y + n + 4} x2={x + cut} y2={y + h - n - 4} stroke="#ffffff" strokeWidth={2} strokeDasharray="4 4" opacity={0.8} />
      <text x={x + 16} y={y + h * 0.42} fontSize={h * 0.22} fontWeight={800} fill="#ffffff" opacity={0.9} letterSpacing={1}>
        {title}
      </text>
      <text x={x + 16} y={y + h * 0.78} fontSize={h * 0.3} fontWeight={900} fill="#ffffff" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {price}
      </text>
      <text x={x + cut + (w - cut) / 2} y={y + h * 0.62} fontSize={h * 0.36} fill="#ffffff" textAnchor="middle" opacity={0.9}>
        ★
      </text>
    </g>
  );
};

export const Coin: React.FC<{ x: number; y: number; r?: number }> = ({ x, y, r = 14 }) => (
  <g>
    <circle cx={x} cy={y + 2} r={r} fill="#b45309" />
    <circle cx={x} cy={y} r={r} fill="#fbbf24" />
    <circle cx={x} cy={y} r={r * 0.7} fill="none" stroke="#f59e0b" strokeWidth={2} />
    <text x={x} y={y + r * 0.35} fontSize={r * 0.9} fontWeight={900} fill="#b45309" textAnchor="middle">
      Rp
    </text>
  </g>
);

export const Wheel: React.FC<{ x: number; y: number; r?: number }> = ({ x, y, r = 16 }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#1f2937" />
    <circle cx={x} cy={y} r={r * 0.55} fill="#cbd5e1" />
    <circle cx={x} cy={y} r={r * 0.18} fill="#475569" />
  </g>
);

/** Little glyphs drawn inside the header's dark circle (centred at 0,0). */
export const GLYPH = {
  basket: (
    <g stroke="#ffffff" strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M-9 -2h18l-2.5 10h-13z" />
      <path d="M-5 -2l3 -7M5 -2l-3 -7" />
    </g>
  ),
  car: (
    <g fill="#ffffff">
      <path d="M-10 3v-4l3 -6h14l3 6v4z" />
      <circle cx={-5} cy={5} r={2.6} />
      <circle cx={5} cy={5} r={2.6} />
    </g>
  ),
  ticket: (
    <g fill="#ffffff">
      <path d="M-10 -6h20v4a2.5 2.5 0 0 0 0 5v4h-20v-4a2.5 2.5 0 0 0 0 -5z" />
    </g>
  ),
  puzzle: (
    <text x={0} y={6} fontSize={17} fontWeight={900} fill="#ffffff" textAnchor="middle">
      ?
    </text>
  ),
};
