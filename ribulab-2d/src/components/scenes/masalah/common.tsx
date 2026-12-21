import React, { useRef, useState } from 'react';
import { useStage } from '../../canvas/Stage';
import { SheetItem } from '../../canvas/art';
import { PaperSlip, TAPES, Washi, rnd } from '../../kit/paper';
import { INK, usePlaceColor } from '../../kit/cards';
import { formatNumber, type Op } from '../../../math/bilangan';
import { COIN, digitsWithPlace, type CoinId } from '../../../math/masalah';

/* ============================================================================
 * Small pieces shared by the Modul 4 table scenes (world units, SVG): the
 * story photo taped to the table, the question sticky note, place-coloured
 * numerals, paper buttons, toy coins and paper coupons, comparison badges and
 * a tap-or-drag pointer helper.
 * ========================================================================== */

export const HAND = 'var(--font-hand)';

/** Layout of the 1600 × 1000 table: story corner, main work area, tool row. */
export const MAIN = { x: 470, y: 26, w: 1104, h: 566 };
export const TOOLS = { x: 36, y: 624, w: 1536, h: 352 };

/** Cut a label to fit maxW (average glyph width), with an ellipsis. */
export function clip(text: string, maxW: number, fontSize: number, k = 0.5): string {
  const max = Math.max(4, Math.floor(maxW / (fontSize * k)));
  return text.length <= max ? text : text.slice(0, max - 1).trimEnd() + '…';
}

/** Greedy word wrap by an average glyph width (fontSize × k). */
export function wrapLines(text: string, maxW: number, fontSize: number, k = 0.5): string[] {
  const maxChars = Math.max(6, Math.floor(maxW / (fontSize * k)));
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** A number with each digit in its place colour (ink when colour coding is off). */
export const NumText: React.FC<{ n: number; x: number; y: number; size: number; anchor?: 'start' | 'middle' | 'end'; prefix?: string; suffix?: string; weight?: number; ink?: string; font?: string }> = ({
  n,
  x,
  y,
  size,
  anchor = 'middle',
  prefix,
  suffix,
  weight = 800,
  ink = INK,
  font,
}) => {
  const color = usePlaceColor();
  const digits = digitsWithPlace(n);
  return (
    <text x={x} y={y} textAnchor={anchor} dominantBaseline="central" fontSize={size} fontWeight={weight} fill={ink} style={{ fontVariantNumeric: 'tabular-nums', fontFamily: font }} pointerEvents="none">
      {prefix && <tspan fontSize={size * 0.62} fontWeight={700}>{prefix}</tspan>}
      {digits.map((d, i) => (
        <React.Fragment key={i}>
          {n >= 1000 && i === 1 && <tspan fill={color('ribuan')}>.</tspan>}
          <tspan fill={ink === INK ? color(d.place) : ink}>{d.d}</tspan>
        </React.Fragment>
      ))}
      {suffix && (
        <tspan fontSize={size * 0.5} fontWeight={600} fill="#5b5854" dx={size * 0.12}>
          {suffix}
        </tspan>
      )}
    </text>
  );
};

/** The scenario picture (Nano Banana pastel illustration) printed as a photo and taped to the table. */
export const StoryPhoto: React.FC<{ href: string; caption: string; x: number; y: number; w: number; tilt?: number; tape?: string }> = ({ href, caption, x, y, w, tilt = -2.2, tape = TAPES.ungu }) => {
  const pad = 14;
  const iw = w - pad * 2;
  const ih = (iw * 9) / 16;
  const h = ih + pad + 58;
  const clip = `photo-clip-${Math.round(x)}-${Math.round(y)}`;
  return (
    <g transform={`rotate(${tilt} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x} y={y} width={w} height={h} rx={3} fill="#fdfdfb" stroke="#141413" strokeOpacity={0.08} filter="url(#card-shadow)" />
      <clipPath id={clip}>
        <rect x={x + pad} y={y + pad} width={iw} height={ih} rx={2} />
      </clipPath>
      <image href={href} x={x + pad} y={y + pad} width={iw} height={ih} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} />
      <rect x={x + pad} y={y + pad} width={iw} height={ih} rx={2} fill="none" stroke="#141413" strokeOpacity={0.12} />
      <text x={x + w / 2} y={y + pad + ih + 31} textAnchor="middle" dominantBaseline="middle" fontSize={30} fontWeight={700} fill="#2a2926" style={{ fontFamily: HAND }}>
        {caption}
      </text>
      <Washi cx={x + w * 0.5} cy={y + 2} w={140} h={28} rot={3} color={tape} seed={11} />
    </g>
  );
};

/** Yellow sticky note with the story question, handwritten. */
export const QuestionNote: React.FC<{ x: number; y: number; w: number; h: number; text: string; label?: string; glow?: boolean }> = ({ x, y, w, h, text, label = 'Pertanyaan', glow }) => {
  const lines = wrapLines(text, w - 44, 29, 0.47).slice(0, 5);
  return (
    <g transform={`rotate(1.4 ${x + w / 2} ${y + h / 2})`}>
      {glow && <rect x={x - 8} y={y - 8} width={w + 16} height={h + 16} rx={8} fill="none" stroke="#7c3aed" strokeOpacity={0.55} strokeWidth={4} strokeDasharray="10 8" />}
      <path d={`M ${x} ${y} H ${x + w} V ${y + h - 26} L ${x + w - 26} ${y + h} H ${x} Z`} fill="#fdf1a8" filter="url(#card-shadow)" />
      <path d={`M ${x + w} ${y + h - 26} L ${x + w - 26} ${y + h} L ${x + w - 22} ${y + h - 22} Z`} fill="#e9d877" />
      <text x={x + 22} y={y + 34} fontSize={20} fontWeight={800} fill="#8a6d10" letterSpacing="0.08em" dominantBaseline="middle">
        {label.toUpperCase()}
      </text>
      {lines.map((l, i) => (
        <text key={i} x={x + 22} y={y + 76 + i * 38} fontSize={29} fontWeight={700} fill="#2a2926" dominantBaseline="middle" style={{ fontFamily: HAND }}>
          {l}
        </text>
      ))}
      <Washi cx={x + w - 40} cy={y + 4} w={78} h={22} rot={18} color={TAPES.kuning} seed={4} />
    </g>
  );
};

/** A small slip of paper that works as a button on the table. */
export const PaperButton: React.FC<{ x: number; y: number; w: number; h?: number; label: string; onClick?: () => void; color?: string; primary?: boolean; disabled?: boolean; size?: number }> = ({
  x,
  y,
  w,
  h = 58,
  label,
  onClick,
  color = '#7c3aed',
  primary,
  disabled,
  size = 24,
}) => (
  <g
    role="button"
    onPointerDown={(e) => e.stopPropagation()}
    onClick={disabled ? undefined : onClick}
    style={{ cursor: disabled ? 'default' : 'pointer' }}
    opacity={disabled ? 0.45 : 1}
  >
    <rect x={x} y={y} width={w} height={h} rx={9} fill={primary ? color : '#ffffff'} stroke={color} strokeWidth={primary ? 0 : 3} filter="url(#soft-shadow)" />
    <text x={x + w / 2} y={y + h / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={size} fontWeight={800} fill={primary ? '#ffffff' : '#222120'} pointerEvents="none">
      {label}
    </text>
  </g>
);

/** Round badge with a comparison sign between two things on the table. */
export const SignBadge: React.FC<{ cx: number; cy: number; op: Op | '?'; r?: number; onClick?: () => void }> = ({ cx, cy, op, r = 30, onClick }) => (
  <g onClick={onClick} style={{ cursor: onClick ? 'pointer' : undefined }} onPointerDown={onClick ? (e) => e.stopPropagation() : undefined}>
    <circle cx={cx} cy={cy} r={r} fill="#ffffff" stroke="#222120" strokeOpacity={0.18} strokeWidth={2} filter="url(#soft-shadow)" />
    <text x={cx} y={cy + 2} textAnchor="middle" dominantBaseline="central" fontSize={r * 1.35} fontWeight={800} fill={op === '?' ? '#a3a09a' : '#222120'} pointerEvents="none">
      {op}
    </text>
  </g>
);

/* ------------------------------------------------------- coins & coupons */

const COIN_INK: Record<CoinId, string> = { k500: '#7a5a07', k200: '#4b5563', k100: '#4b5563', p10: '', p1: '' };

/** A toy coin sticker (Nano Banana) with its value stamped on it, centred at (cx, cy). */
export const CoinSticker: React.FC<{ id: Extract<CoinId, 'k500' | 'k200' | 'k100'>; cx: number; cy: number; size: number }> = ({ id, cx, cy, size }) => {
  const color = usePlaceColor();
  const v = COIN[id].value;
  const sticker = id === 'k500' ? 'koin500' : id === 'k200' ? 'koin200' : 'koin100';
  const on = color('ratusan') !== INK;
  return (
    <g pointerEvents="none">
      <ellipse cx={cx + 2} cy={cy + size * 0.42} rx={size * 0.4} ry={size * 0.08} fill="#3b2a14" opacity={0.22} style={{ filter: 'blur(3px)' }} />
      <SheetItem set="stiker" id={sticker} cx={cx} cy={cy} size={size} />
      <text x={cx} y={cy - size * 0.13} textAnchor="middle" dominantBaseline="central" fontSize={size * 0.13} fontWeight={800} fill={COIN_INK[id]} opacity={0.85}>
        Rp
      </text>
      <text x={cx} y={cy + size * 0.06} textAnchor="middle" dominantBaseline="central" fontSize={size * 0.27} fontWeight={800} fill={on && id !== 'k500' ? color('ratusan') : COIN_INK[id]} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {v}
      </text>
      {on && <rect x={cx - size * 0.16} y={cy + size * 0.22} width={size * 0.32} height={size * 0.045} rx={size * 0.02} fill={color('ratusan')} opacity={0.75} />}
    </g>
  );
};

/** A paper coupon (kupon 10 / kupon 1) printed in its place colour. */
export const Kupon: React.FC<{ id: Extract<CoinId, 'p10' | 'p1'>; cx: number; cy: number; w: number; rot?: number }> = ({ id, cx, cy, w, rot = 0 }) => {
  const color = usePlaceColor();
  const place = id === 'p10' ? 'puluhan' : 'satuan';
  const c = color(place);
  const h = w * 0.56;
  const x = cx - w / 2;
  const y = cy - h / 2;
  const notch = h * 0.16;
  return (
    <g transform={rot ? `rotate(${rot} ${cx} ${cy})` : undefined} pointerEvents="none">
      <path
        d={`M ${x} ${y} H ${x + w} V ${cy - notch} a ${notch} ${notch} 0 0 0 0 ${notch * 2} V ${y + h} H ${x} V ${cy + notch} a ${notch} ${notch} 0 0 0 0 ${-notch * 2} Z`}
        fill="#ffffff"
        stroke={c}
        strokeWidth={2.5}
        filter="url(#soft-shadow)"
      />
      <rect x={x + 5} y={y + 5} width={w - 10} height={h * 0.2} rx={2} fill={c} opacity={0.85} />
      <text x={x + w * 0.5} y={y + 5 + h * 0.1} textAnchor="middle" dominantBaseline="central" fontSize={h * 0.15} fontWeight={800} fill="#ffffff" letterSpacing="0.1em">
        KUPON
      </text>
      <text x={cx} y={cy + h * 0.14} textAnchor="middle" dominantBaseline="central" fontSize={h * 0.46} fontWeight={800} fill={c}>
        {id === 'p10' ? 10 : 1}
      </text>
    </g>
  );
};

/** Draw any money piece centred at (cx, cy) with a common footprint `size`. */
export const MoneyPiece: React.FC<{ id: CoinId; cx: number; cy: number; size: number; rot?: number }> = ({ id, cx, cy, size, rot }) =>
  id === 'p10' || id === 'p1' ? <Kupon id={id} cx={cx} cy={cy} w={size * 1.05} rot={rot} /> : <CoinSticker id={id} cx={cx} cy={cy} size={size} />;

/* ------------------------------------------------------------- pointer */

/**
 * Tap-or-drag on an SVG element in world units: a press that moves less than
 * `slop` world units is a tap; otherwise the piece follows the pointer and
 * `onDrop` gets the release point.
 */
export function useTapDrag(opts: { onTap?: () => void; onMove?: (p: { x: number; y: number }) => void; onDrop?: (p: { x: number; y: number }) => void; slop?: number }) {
  const map = useStage();
  const st = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef(opts);
  ref.current = opts;
  const toWorld = (e: React.PointerEvent) => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const r = svg.getBoundingClientRect();
    const [x, y] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    return { x, y };
  };
  const end = (e: React.PointerEvent, cancel: boolean) => {
    const s = st.current;
    if (!s || s.id !== e.pointerId) return;
    st.current = null;
    const p = toWorld(e);
    setDrag(null);
    if (cancel) return;
    if (!s.moved) ref.current.onTap?.();
    else ref.current.onDrop?.(p);
  };
  return {
    drag,
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        e.stopPropagation();
        try {
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
        } catch {
          /* synthetic pointers cannot be captured */
        }
        const p = toWorld(e);
        st.current = { id: e.pointerId, x: p.x, y: p.y, moved: false };
      },
      onPointerMove: (e: React.PointerEvent) => {
        const s = st.current;
        if (!s || s.id !== e.pointerId) return;
        const p = toWorld(e);
        if (!s.moved && Math.hypot(p.x - s.x, p.y - s.y) > (ref.current.slop ?? 12)) s.moved = true;
        if (s.moved) {
          setDrag(p);
          ref.current.onMove?.(p);
        }
      },
      onPointerUp: (e: React.PointerEvent) => end(e, false),
      onPointerCancel: (e: React.PointerEvent) => end(e, true),
    },
  };
}

/** A label tag of paper (label above, big number below), optionally lifted when selected. */
export const NumberTag: React.FC<{ x: number; y: number; w: number; h?: number; label: string; n: number; prefix?: string; suffix?: string; selected?: boolean; accent?: string; seed?: number; onClick?: () => void }> = ({
  x,
  y,
  w,
  h = 118,
  label,
  n,
  prefix,
  suffix,
  selected,
  accent = '#7c3aed',
  seed = 1,
  onClick,
}) => (
  <g onClick={onClick} style={{ cursor: onClick ? 'pointer' : undefined }}>
    <PaperSlip x={x} y={y} w={w} h={h} tape={selected ? TAPES.ungu : null} seed={seed} tilt={(rnd(seed) - 0.5) * 2.4} />
    {selected && <rect x={x - 5} y={y - 5} width={w + 10} height={h + 10} rx={7} fill="none" stroke={accent} strokeWidth={3.5} />}
    <text x={x + w / 2} y={y + 34} textAnchor="middle" dominantBaseline="middle" fontSize={25} fontWeight={700} fill="#45433f" style={{ fontFamily: HAND }} pointerEvents="none">
      {clip(label, w - 20, 25)}
    </text>
    <NumText n={n} x={x + w / 2} y={y + h * 0.66} size={Math.min(52, h * 0.42)} prefix={prefix} suffix={suffix} />
  </g>
);

export const fmt = formatNumber;
