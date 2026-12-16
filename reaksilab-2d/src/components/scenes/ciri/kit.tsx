import React, { useRef, useState } from 'react';
import { SheetItem, getSheet, sheetAspect } from '../../canvas/art';
import { useFrame, useWorldDrag } from '../../canvas/Stage';
import { SvgFormula } from '../../chem/Formula';
import { setCiri, useCiri } from '../../../store/ciriStore';
import { BENCH } from '../../kit/LabBench';

/* ============================================================================
 * Small building blocks for the Modul 1 benches (world units):
 *  - DragSprite: a generated sprite that can be dragged onto a target and
 *    clicked to select (fills the inspector);
 *  - Pourer: a sprite tilting at a vessel rim with a liquid stream or falling
 *    grains (the pour animation of a drop);
 *  - Thermo: generated thermometer with a vector column + digital readout;
 *  - Tag / Shadow / NamePill: labels and UI chrome;
 *  - BenchHeader (wall sign), StepsCard (small generated whiteboard), WhiteBoard,
 *    Tray: generated m1-papan props sliced to any width.
 * ========================================================================== */

export type Rect = { x: number; y: number; w: number; h: number };
export const inRect = (p: { x: number; y: number }, r: Rect, pad = 30) => p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad;

/** Width / height of a sheet item fitted into a `size` box. */
export function itemDims(set: string, id: string, size: number) {
  const k = sheetAspect(set, id);
  return k >= 1 ? { w: size / k, h: size } : { w: size, h: size * k };
}

export const easeInOut = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Reagent label printed on a bottle's blank paper label (fractions of the sprite box). */
export interface BottleLabel {
  f: string;
  sub?: string;
  /** label centre (fraction of sprite w/h from top-left) and width fraction */
  at: [number, number, number];
  color?: string;
}

export const LABEL_AT: Record<string, [number, number, number]> = {
  'm1-bahan/botol_bening': [0.5, 0.665, 0.62],
  'm1-bahan/botol_tetes': [0.5, 0.71, 0.62],
  'm1-bahan/sirup': [0.5, 0.63, 0.66],
  'alat/botol': [0.5, 0.66, 0.62],
  'm1-bahan/botol_semprot': [0.5, 0.74, 0.5],
};

const LabelText: React.FC<{ cx: number; cy: number; w: number; label: BottleLabel }> = ({ cx, cy, w, label }) => {
  const fs = Math.max(9, Math.min(w * 0.22, 22));
  return (
    <g pointerEvents="none">
      <text x={cx} y={label.sub ? cy - fs * 0.15 : cy + fs * 0.35} textAnchor="middle" fontSize={fs} fontWeight={800} fill={label.color ?? '#0f172a'}>
        <SvgFormula f={label.f} size={fs} />
      </text>
      {label.sub && (
        <text x={cx} y={cy + fs * 0.95} textAnchor="middle" fontSize={fs * 0.62} fontWeight={700} fill="#475569">
          {label.sub}
        </text>
      )}
    </g>
  );
};

export const Shadow: React.FC<{ cx: number; y: number; w: number; o?: number }> = ({ cx, y, w, o = 0.13 }) => <ellipse cx={cx} cy={y} rx={w * 0.46} ry={Math.max(4, w * 0.07)} fill="#0f172a" opacity={o} />;

/** A sprite standing on `bottom` at x = cx (sheet item), optional bottle label. */
export const Sprite: React.FC<{ set: string; id: string; cx: number; bottom: number; size: number; label?: BottleLabel; shadow?: boolean; opacity?: number; rotate?: number }> = ({ set, id, cx, bottom, size, label, shadow = true, opacity = 1, rotate = 0 }) => {
  const { w, h } = itemDims(set, id, size);
  const cy = bottom - h / 2;
  const at = label?.at ?? LABEL_AT[`${set}/${id}`];
  return (
    <g opacity={opacity}>
      {shadow && <Shadow cx={cx} y={bottom - 2} w={w} />}
      <g transform={rotate ? `rotate(${rotate} ${cx} ${cy})` : undefined}>
        <SheetItem set={set} id={id} cx={cx} cy={cy} size={size} />
        {label && at && <LabelText cx={cx - w / 2 + at[0] * w} cy={cy - h / 2 + at[1] * h} w={w * at[2]} label={label} />}
      </g>
    </g>
  );
};

export interface DragSpriteProps {
  /** object id for selection / inspector */
  obj: string;
  set: string;
  id: string;
  /** home: centre x and bottom y (local bench coords) */
  cx: number;
  bottom: number;
  size: number;
  /** bench offset (world x of the bench's local 0) */
  ox: number;
  target?: Rect;
  /** called with the sprite centre (local bench coords) where it was let go */
  onDrop?: (at?: { x: number; y: number }) => void;
  disabled?: boolean;
  hidden?: boolean;
  label?: BottleLabel;
  /** short caption under the item */
  caption?: string;
  /** "seret ke …" hint ring */
  hint?: boolean;
  /** custom drawing instead of the sheet sprite (centre x, bottom y) + its box */
  render?: (cx: number, bottom: number) => React.ReactNode;
  box?: { w: number; h: number };
  /** stands on the wall shelf: caption pill on the shelf's front edge */
  shelf?: boolean;
}

/** Drag a sprite onto a target; a short click selects it instead. */
export const DragSprite: React.FC<DragSpriteProps> = ({ obj, set, id, cx, bottom, size, ox, target, onDrop, disabled, hidden, label, caption, hint, render, box, shelf }) => {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const moved = useRef(0);
  const last = useRef<{ x: number; y: number } | null>(null);
  const selected = useCiri((s) => s.selected === obj);
  const { h } = box ?? itemDims(set, id, size);
  const homeCy = bottom - h / 2;
  const drag = useWorldDrag(
    (p) => {
      const lx = p.x - ox;
      const ly = p.y;
      if (!start.current) {
        start.current = { x: lx, y: ly, dx: lx - cx, dy: ly - homeCy };
        moved.current = 0;
      }
      moved.current = Math.max(moved.current, Math.hypot(lx - start.current.x, ly - start.current.y));
      if (disabled) return;
      if (moved.current > 6) setPos({ x: lx - start.current.dx, y: ly - start.current.dy });
      last.current = { x: lx, y: ly };
    },
    () => {
      const wasClick = moved.current <= 6;
      const p = last.current;
      const s0 = start.current;
      const at = p && s0 ? { x: p.x - s0.dx, y: p.y - s0.dy } : undefined;
      start.current = null;
      setPos(null);
      if (wasClick) {
        setCiri((s) => ({ selected: s.selected === obj ? null : obj }));
        return;
      }
      if (!disabled && p && target && inRect(p, target, 50)) {
        setCiri({ selected: obj });
        onDrop?.(at);
      }
    },
  );
  if (hidden) return null;
  const x = pos?.x ?? cx;
  const yb = pos ? pos.y + h / 2 : bottom;
  const over = pos && target && inRect({ x: pos.x, y: pos.y }, target, 50);
  return (
    <g>
      {pos && <Shadow cx={cx} y={bottom - 2} w={size * 0.5} o={0.07} />}
      {target && pos && <rect x={target.x - 10} y={target.y - 10} width={target.w + 20} height={target.h + 20} rx={22} fill={over ? '#22c55e' : '#38bdf8'} opacity={over ? 0.14 : 0.08} stroke={over ? '#16a34a' : '#0ea5e9'} strokeDasharray="10 8" strokeWidth={3} pointerEvents="none" />}
      <g {...drag.handlers} style={{ cursor: disabled ? 'pointer' : pos ? 'grabbing' : 'grab' }} opacity={disabled && !pos ? 0.55 : 1}>
        <rect x={x - size * 0.42} y={yb - h} width={size * 0.84} height={h} fill="transparent" />
        {(selected || (hint && !disabled && !pos)) && (
          <ellipse cx={x} cy={yb - h / 2} rx={size * 0.5} ry={h * 0.56} fill="none" stroke={selected ? '#7c3aed' : '#0ea5e9'} strokeWidth={3} strokeDasharray={selected ? undefined : '8 8'} opacity={0.75}>
            {!selected && <animate attributeName="opacity" values="0.25;0.85;0.25" dur="1.6s" repeatCount="indefinite" />}
          </ellipse>
        )}
        {render ? (
          <>
            {!pos && <Shadow cx={x} y={yb - 2} w={size * 0.8} />}
            {render(x, yb)}
          </>
        ) : (
          <Sprite set={set} id={id} cx={x} bottom={yb} size={size} label={label} shadow={!pos} />
        )}
      </g>
      {caption && !pos && <NamePill cx={cx} y={shelf ? BENCH.shelfEdge - 25 : bottom + 14} text={caption} on={hint && !disabled} dim={disabled} />}
    </g>
  );
};

/* ---------------------------------------------------------------- pour --- */

export interface PourAnim {
  id: string | null;
  p: number;
}

/** One pour / drop animation at a time; `start(id, seconds, onDone)`. */
export function usePour() {
  const [st, setSt] = useState<PourAnim>({ id: null, p: 0 });
  const job = useRef<{ id: string; p: number; dur: number; done?: () => void; mid?: () => void; midFired: boolean } | null>(null);
  useFrame(
    (dt) => {
      const j = job.current;
      if (!j) return;
      j.p = Math.min(1, j.p + dt / j.dur);
      if (j.p >= 0.5 && !j.midFired) {
        j.midFired = true;
        j.mid?.();
      }
      if (j.p >= 1) {
        job.current = null;
        setSt({ id: null, p: 0 });
        j.done?.();
        return;
      }
      setSt({ id: j.id, p: j.p });
    },
    st.id !== null,
  );
  return {
    ...st,
    start: (id: string, dur: number, opts: { mid?: () => void; done?: () => void } = {}) => {
      job.current = { id, p: 0, dur, done: opts.done, mid: opts.mid, midFired: false };
      setSt({ id, p: 0 });
    },
  };
}

/** Tilting sprite whose mouth stays at the rim point R while it pours. */
export const Pourer: React.FC<{
  set: string;
  id: string;
  size: number;
  /** rim point the mouth sits on */
  R: [number, number];
  p: number;
  /** pour from the left (tilt clockwise) or right */
  side?: 'left' | 'right';
  /** mouth position relative to the sprite centre (local, unrotated); default: top centre */
  mouth?: [number, number];
  angle?: number;
  stream?: { color: string; toY: number; kind?: 'liquid' | 'grains'; opacity?: number };
  label?: BottleLabel;
}> = ({ set, id, size, R, p, side = 'left', mouth, angle = 105, stream, label }) => {
  const { w, h } = itemDims(set, id, size);
  const v = mouth ?? [0, -h * 0.47];
  const tilt = p < 0.22 ? easeInOut(p / 0.22) : p > 0.8 ? 1 - easeInOut((p - 0.8) / 0.2) : 1;
  const a = ((side === 'left' ? 1 : -1) * (15 + (angle - 15) * tilt) * Math.PI) / 180;
  const mx = v[0] * Math.cos(a) - v[1] * Math.sin(a);
  const my = v[0] * Math.sin(a) + v[1] * Math.cos(a);
  const cx = R[0] - mx;
  const cy = R[1] - my;
  const flowing = tilt > 0.75 && p > 0.2 && p < 0.86;
  const fade = p < 0.06 ? p / 0.06 : 1;
  return (
    <g opacity={fade} pointerEvents="none">
      {stream && flowing && (stream.kind === 'grains' ? (
        <g>
          {Array.from({ length: 26 }, (_, i) => {
            const k = (i / 26 + p * 7) % 1;
            return <circle key={i} cx={R[0] + Math.sin(i * 2.3) * 7 + k * 6} cy={R[1] + k * (stream.toY - R[1])} r={2.4 + (i % 3)} fill={stream.color} stroke="#64748b" strokeWidth={0.6} />;
          })}
        </g>
      ) : (
        <path d={`M ${R[0]} ${R[1]} C ${R[0] + 14} ${R[1] + 10}, ${R[0] + 10} ${R[1] + 40}, ${R[0] + 9} ${stream.toY}`} fill="none" stroke={stream.color} strokeOpacity={stream.opacity ?? 0.75} strokeWidth={8} strokeLinecap="round" />
      ))}
      <g transform={`rotate(${(a * 180) / Math.PI} ${cx} ${cy})`}>
        <SheetItem set={set} id={id} cx={cx} cy={cy} size={size} />
        {label && (LABEL_AT[`${set}/${id}`] || label.at) && (() => {
          const at = label.at ?? LABEL_AT[`${set}/${id}`];
          return <LabelText cx={cx - w / 2 + at[0] * w} cy={cy - h / 2 + at[1] * h} w={w * at[2]} label={label} />;
        })()}
      </g>
    </g>
  );
};

/* ---------------------------------------------------------- thermometer --- */

/** Generated glass thermometer with a vector liquid column (0–110 °C) and a digital tag. */
export const Thermo: React.FC<{ x: number; top: number; height: number; T: number; tagSide?: 'left' | 'right'; onClick?: () => void; obj?: string }> = ({ x, top, height, T, tagSide = 'right', obj }) => {
  const it = getSheet('m1-bahan')?.items.termometer;
  const k = it ? it.h / it.w : 7.9;
  const w = height / k;
  // capillary in sprite fractions (measured on the generated art)
  const capX = x + (27.6 / 55 - 0.5) * w;
  const capTop = top + (52 / 433) * height;
  const capBot = top + (384 / 433) * height;
  const frac = Math.max(0, Math.min(1, (T + 5) / 115));
  const colTop = capBot - (capBot - capTop) * frac;
  const cw = Math.max(2.2, w * 0.09);
  const selected = useCiri((s) => (obj ? s.selected === obj : false));
  const tagX = tagSide === 'right' ? x + w / 2 + 12 : x - w / 2 - 12 - 132;
  const tagY = top + 4;
  return (
    <g onClick={obj ? (e) => (e.stopPropagation(), setCiri((s) => ({ selected: s.selected === obj ? null : obj }))) : undefined} style={obj ? { cursor: 'pointer' } : undefined}>
      <SheetItem set="m1-bahan" id="termometer" cx={x} cy={top + height / 2} size={height} />
      <rect x={capX - cw / 2 - 0.6} y={capTop} width={cw + 1.2} height={capBot - capTop} rx={cw / 2} fill="#eef6fb" />
      <rect x={capX - cw / 2} y={colTop} width={cw} height={capBot - colTop + 4} rx={cw / 2} fill="#dc2626" />
      <circle cx={capX} cy={top + (404 / 433) * height} r={w * 0.2} fill="#dc2626" opacity={0.85} />
      {selected && <rect x={x - w} y={top - 6} width={w * 2} height={height + 12} rx={w} fill="none" stroke="#7c3aed" strokeWidth={3} />}
      <g pointerEvents="none">
        <path d={`M ${tagSide === 'right' ? tagX : tagX + 132} ${tagY + 20} H ${capX} V ${colTop}`} fill="none" stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="4 4" />
        <rect x={tagX} y={tagY} width={132} height={40} rx={12} fill="#0f172a" />
        <text x={tagX + 66} y={tagY + 28} textAnchor="middle" fontSize={23} fontWeight={800} fill={T >= 45 ? '#fca5a5' : '#e2e8f0'} style={{ fontVariantNumeric: 'tabular-nums' }}>
          {T.toFixed(1).replace('.', ',')} °C
        </text>
      </g>
    </g>
  );
};

/* ---------------------------------------------------------- labels / UI --- */

/** Callout tag with an optional leader line to (lx, ly). */
export const Tag: React.FC<{ x: number; y: number; text: React.ReactNode; lx?: number; ly?: number; tone?: 'navy' | 'green' | 'amber' | 'violet' | 'white' | 'red'; size?: number; anchor?: 'start' | 'middle' | 'end'; w?: number }> = ({ x, y, text, lx, ly, tone = 'navy', size = 20, anchor = 'middle', w }) => {
  const pal = { navy: ['#0f172a', '#ffffff'], green: ['#15803d', '#ffffff'], amber: ['#b45309', '#ffffff'], violet: ['#6d28d9', '#ffffff'], white: ['#ffffff', '#0f172a'], red: ['#b91c1c', '#ffffff'] }[tone];
  const width = w ?? (typeof text === 'string' ? text.length * size * 0.55 + 28 : 180);
  const x0 = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2;
  return (
    <g pointerEvents="none">
      {lx !== undefined && ly !== undefined && (
        <>
          <line x1={x} y1={y} x2={lx} y2={ly} stroke={pal[0]} strokeWidth={1.6} opacity={0.6} />
          <circle cx={lx} cy={ly} r={3.5} fill={pal[0]} />
        </>
      )}
      <rect x={x0} y={y - size * 0.95} width={width} height={size * 1.9} rx={size * 0.95} fill={pal[0]} stroke={tone === 'white' ? '#cbd5e1' : 'none'} strokeWidth={1.5} />
      <text x={x0 + width / 2} y={y + size * 0.36} textAnchor="middle" fontSize={size} fontWeight={700} fill={pal[1]}>
        {text}
      </text>
    </g>
  );
};

/* ------------------------------------------------- generated boards / tray --- */

const PAPAN = 'm1-papan';

/**
 * A sheet sprite drawn into (x, y, w, h) with horizontal "slices": the source
 * x-cuts split it into segments that alternate fixed (kept at the vertical
 * scale, e.g. frame corners, markers) and stretched (fill the rest), so a
 * generated board/tray can take any width without distorting its corners.
 */
export const Sliced: React.FC<{ set: string; id: string; x: number; y: number; w: number; h: number; cuts: number[]; srcY?: [number, number]; opacity?: number }> = ({ set, id, x, y, w, h, cuts, srcY, opacity }) => {
  const it = getSheet(set)?.items[id];
  if (!it) return null;
  const [sy0, sy1] = srcY ?? [0, it.h];
  const k = h / (sy1 - sy0);
  const xs = [0, ...cuts, it.w];
  const segs = xs.slice(0, -1).map((a, i) => ({ a, b: xs[i + 1], fixed: i % 2 === 0 }));
  const fixedW = segs.filter((s) => s.fixed).reduce((t, s) => t + (s.b - s.a) * k, 0);
  const strSrc = segs.filter((s) => !s.fixed).reduce((t, s) => t + (s.b - s.a), 0);
  const ks = strSrc > 0 ? Math.max(0, w - fixedW) / strSrc : k;
  let cx = x;
  const href = `${import.meta.env.BASE_URL}assets/layers/${set}/${it.file}`;
  return (
    <g pointerEvents="none" opacity={opacity}>
      {segs.map((s, i) => {
        const dw = (s.b - s.a) * (s.fixed ? k : ks);
        const el = (
          <svg key={i} x={cx - 0.4} y={y} width={dw + 0.8} height={h} viewBox={`${s.a} ${sy0} ${s.b - s.a} ${sy1 - sy0}`} preserveAspectRatio="none" overflow="hidden">
            <image href={href} x={0} y={0} width={it.w} height={it.h} />
          </svg>
        );
        cx += dw;
        return el;
      })}
    </g>
  );
};

export type Box = { x: number; y: number; w: number; h: number };

/** Big wall whiteboard (m1-papan/papan_tulis) at (x, y, w, h); returns its writing area via `inner`. */
export const WhiteBoard: React.FC<Box> = (b) => <Sliced set={PAPAN} id="papan_tulis" {...b} cuts={[60, 280, 830, 964]} />;
export function whiteBoardInner(b: Box): Box {
  const k = b.h / 463;
  return { x: b.x + 36 * k, y: b.y + 30 * k, w: b.w - 72 * k, h: 384 * k };
}

/** Small wall whiteboard (hook cropped off) at (x, y, w, h). */
export const SmallBoard: React.FC<Box> = (b) => <Sliced set={PAPAN} id="papan_kecil" {...b} cuts={[60, 584]} srcY={[44, 538]} />;
export function smallBoardInner(b: Box): Box {
  const k = b.h / 494;
  return { x: b.x + 36 * k, y: b.y + 30 * k, w: b.w - 72 * k, h: 428 * k };
}
/** natural height of a small board of width w */
export const smallBoardH = (w: number) => (w * 494) / 644;

/** Long shallow white lab tray standing on the bench with its bottom at `bottom`. */
export const Tray: React.FC<{ x: number; bottom: number; w: number; h: number; opacity?: number }> = ({ x, bottom, w, h, opacity }) => <Sliced set={PAPAN} id="baki" x={x} y={bottom - h} w={w} h={h} cuts={[120, 904]} opacity={opacity} />;

/* ---------------------------------------------------------------- signs --- */

/** Station header as a small wall sign: kind chip + title + one line. */
export const BenchHeader: React.FC<{ x: number; y: number; w: number; kind: 'kimia' | 'fisika'; title: string; sub: string }> = ({ x, y, w, kind, title, sub }) => {
  const c = kind === 'kimia' ? '#7c3aed' : '#0284c7';
  const chipW = kind === 'kimia' ? 128 : 150;
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={74} rx={14} fill="#ffffff" fillOpacity={0.95} stroke="#cbd5e1" strokeWidth={1.5} filter="url(#soft-shadow)" />
      <rect x={x + 12} y={y + 11} width={chipW} height={26} rx={13} fill={c} />
      <text x={x + 12 + chipW / 2} y={y + 29} textAnchor="middle" fontSize={14} fontWeight={800} fill="#fff" letterSpacing={0.6}>
        {kind === 'kimia' ? 'REAKSI KIMIA' : 'PERUBAHAN FISIKA'}
      </text>
      <text x={x + chipW + 24} y={y + 31} fontSize={20} fontWeight={800} fill="#0f172a">
        {title}
      </text>
      <text x={x + 16} y={y + 61} fontSize={16} fontWeight={600} fill="#475569">
        {sub}
      </text>
    </g>
  );
};

export interface Step {
  text: string;
  done: boolean;
}

/** "Langkah kerja" written on a small wall whiteboard (top-left x, y; width w). */
export const StepsCard: React.FC<{ x: number; y: number; w: number; h?: number; steps: Step[]; note?: string }> = ({ x, y, w, h, steps, note }) => {
  const b = { x, y, w, h: h ?? smallBoardH(w) };
  const inn = smallBoardInner(b);
  const next = steps.findIndex((s) => !s.done);
  const x0 = inn.x + 8;
  return (
    <g pointerEvents="none">
      <ellipse cx={x + w / 2} cy={y + b.h - 2} rx={w * 0.42} ry={5} fill="#0f172a" opacity={0.06} />
      <SmallBoard {...b} />
      <text x={x0} y={inn.y + 22} fontSize={14} fontWeight={800} fill="#64748b" letterSpacing={1}>
        LANGKAH KERJA
      </text>
      {steps.map((s, i) => (
        <g key={i} transform={`translate(${x0} ${inn.y + 52 + i * 30})`}>
          <circle cx={10} cy={-6} r={10.5} fill={s.done ? '#16a34a' : i === next ? '#0ea5e9' : '#e2e8f0'} />
          {s.done ? <path d="M 5 -6 l 3.6 3.6 l 6.4 -7.2" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /> : <text x={10} y={-1} textAnchor="middle" fontSize={14} fontWeight={800} fill={i === next ? '#fff' : '#64748b'}>{i + 1}</text>}
          <text x={27} y={0} fontSize={15} fontWeight={i === next ? 800 : 600} fill={s.done ? '#64748b' : '#0f172a'}>
            {s.text}
          </text>
        </g>
      ))}
      {note && (
        <text x={x0} y={inn.y + 52 + steps.length * 30 + 2} fontSize={15} fontWeight={800} fill="#7c3aed">
          {note}
        </text>
      )}
    </g>
  );
};

/** Small white name pill (shelf front edge / bench lip). */
export const NamePill: React.FC<{ cx: number; y: number; text: string; on?: boolean; dim?: boolean }> = ({ cx, y, text, on, dim }) => {
  const w = text.length * 8.6 + 22;
  return (
    <g pointerEvents="none" opacity={dim ? 0.6 : 1}>
      <rect x={cx - w / 2} y={y} width={w} height={22} rx={6} fill={on ? '#0ea5e9' : '#ffffff'} stroke={on ? '#0284c7' : '#cbd5e1'} strokeWidth={1.2} />
      <text x={cx} y={y + 16} textAnchor="middle" fontSize={14} fontWeight={800} fill={on ? '#ffffff' : '#0f172a'}>
        {text}
      </text>
    </g>
  );
};

/** Name + category of a colour cue for "Label Aksesibilitas Warna". */
export const ColorTag: React.FC<{ x: number; y: number; name: string; swatch: string; anchor?: 'start' | 'end' | 'middle' }> = ({ x, y, name, swatch, anchor = 'start' }) => {
  const w = name.length * 11 + 52;
  const x0 = anchor === 'start' ? x : anchor === 'middle' ? x - w / 2 : x - w;
  return (
    <g pointerEvents="none">
      <rect x={x0} y={y - 19} width={w} height={38} rx={10} fill="#ffffff" stroke="#334155" strokeWidth={1.5} />
      <rect x={x0 + 9} y={y - 11} width={22} height={22} rx={5} fill={swatch} stroke="#334155" strokeWidth={1} />
      <text x={x0 + 40} y={y + 7} fontSize={19} fontWeight={700} fill="#0f172a">
        {name}
      </text>
    </g>
  );
};
