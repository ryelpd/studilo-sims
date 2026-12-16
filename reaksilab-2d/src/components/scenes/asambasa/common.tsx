import React, { useId, useRef, useState } from 'react';
import { ArtLayer, SheetItem, getSheet } from '../../canvas/art';
import { vesselGeom, type VesselKind } from '../../kit/Vessel';
import { useFrame, useWorldDrag } from '../../canvas/Stage';
import { kategori, type SampleId } from '../../../science/asambasa';
import { UNIVERSAL_STOPS } from '../../../science/ph';

/* Shared bits for the Modul 2 scenes. All objects are Nano Banana 3 sprites
 * (sets alat, m2-sampel, m2-benda, m2-organisme); vector only for liquids,
 * particles, scales, labels and UI chrome. */

export const WORLD = { w: 1600, h: 1000 };

export const SampleSprite: React.FC<{ id: SampleId; cx: number; cy: number; size: number } & Omit<React.SVGProps<SVGImageElement>, 'id'>> = ({ id, ...rest }) => <SheetItem set="m2-sampel" id={id} {...rest} />;

/** Size (world) of a sheet item scaled so its longer side = size. */
export function itemBox(set: string, id: string, size: number) {
  const it = getSheet(set)?.items[id];
  if (!it) return { w: size, h: size };
  const k = size / Math.max(it.w, it.h);
  return { w: it.w * k, h: it.h * k };
}

/* ------------------------------------------------- wall boards (m2-meja) --- */

export type BoardId = 'papan_tulis' | 'poster_k3' | 'tv';
/** inner (writing / screen) area of each frame sprite, as fractions [x0, x1, y0, y1] (measured on the art) */
const BOARD_INNER: Record<BoardId, [number, number, number, number]> = {
  papan_tulis: [0.056, 0.953, 0.0826, 0.8962],
  poster_k3: [0.0838, 0.9162, 0.1258, 0.8742],
  tv: [0.0442, 0.9558, 0.0721, 0.9135],
};
export interface BoardGeom {
  x: number;
  y: number;
  w: number;
  h: number;
  /** width of the art at its natural aspect for this height */
  natW: number;
  inner: { x: number; y: number; w: number; h: number };
}
/** Geometry of a board of height h at (x, y); w > natural width widens the middle (3-slice). */
export function boardGeom(id: BoardId, x: number, y: number, h: number, w?: number): BoardGeom {
  const it = getSheet('m2-meja')?.items[id];
  const natW = it ? (h * it.w) / it.h : h * 1.5;
  const W = Math.max(natW, w ?? natW);
  const [fx0, fx1, fy0, fy1] = BOARD_INNER[id];
  const ix = x + fx0 * natW;
  const ix1 = x + W - (1 - fx1) * natW;
  return { x, y, w: W, h, natW, inner: { x: ix, y: y + fy0 * h, w: ix1 - ix, h: (fy1 - fy0) * h } };
}
/**
 * A generated wall board / poster / screen. When wider than its natural
 * aspect, a plain vertical band (split) is stretched so the corners, frame
 * thickness and marker tray keep their proportions.
 */
export const Board: React.FC<{ id: BoardId; g: BoardGeom; split?: [number, number]; onClick?: () => void; className?: string }> = ({ id, g, split = [0.84, 0.9], onClick, className }) => {
  const it = getSheet('m2-meja')?.items[id];
  if (!it) return null;
  const href = `${import.meta.env.BASE_URL}assets/layers/m2-meja/${it.file}`;
  const body =
    g.w - g.natW < 0.5 ? (
      <image href={href} x={g.x} y={g.y} width={g.w} height={g.h} preserveAspectRatio="none" />
    ) : (
      (() => {
        const [s0, s1] = split;
        const extra = g.w - g.natW;
        const parts: Array<[number, number, number, number]> = [
          [0, s0, g.x, s0 * g.natW],
          [s0, s1, g.x + s0 * g.natW, (s1 - s0) * g.natW + extra],
          [s1, 1, g.x + s1 * g.natW + extra, (1 - s1) * g.natW],
        ];
        return parts.map(([a, b, dx, dw], i) => (
          <svg key={i} x={dx - (i ? 0.6 : 0)} y={g.y} width={dw + (i < 2 ? 1.2 : 0.6)} height={g.h} viewBox={`${a * it.w} 0 ${(b - a) * it.w} ${it.h}`} preserveAspectRatio="none" overflow="hidden">
            <image href={href} x={0} y={0} width={it.w} height={it.h} preserveAspectRatio="none" />
          </svg>
        ));
      })()
    );
  return (
    <g onClick={onClick} className={className} pointerEvents={onClick ? undefined : 'none'}>
      <rect x={g.x + 6} y={g.y + 8} width={g.w - 6} height={g.h - 6} rx={10} fill="#0f172a" opacity={0.08} />
      {body}
    </g>
  );
};

/** Small white panel with a title (world units). */
export const Panel: React.FC<{ x: number; y: number; w: number; h: number; title?: string; hint?: string; accent?: string; children?: React.ReactNode }> = ({ x, y, w, h, title, hint, accent = '#0f172a', children }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={24} fill="#ffffff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
    {title && (
      <g pointerEvents="none">
        <rect x={x + 20} y={y + 20} width={8} height={26} rx={4} fill={accent} />
        <text x={x + 38} y={y + 34} dominantBaseline="middle" fontSize={23} fontWeight={800} fill="#0f172a">
          {title}
        </text>
        {hint && (
          <text x={x + w - 20} y={y + 34} dominantBaseline="middle" textAnchor="end" fontSize={17} fontWeight={600} fill="#64748b">
            {hint}
          </text>
        )}
      </g>
    )}
    {children}
  </g>
);

/** Multi-line SVG text. */
export const Lines: React.FC<{ lines: string[]; x: number; y: number; size?: number; lh?: number; anchor?: 'start' | 'middle' | 'end'; weight?: number; fill?: string }> = ({ lines, x, y, size = 18, lh = 1.3, anchor = 'start', weight = 600, fill = '#334155' }) => (
  <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={weight} fill={fill} pointerEvents="none">
    {lines.map((l, i) => (
      <tspan key={i} x={x} dy={i ? size * lh : 0}>
        {l}
      </tspan>
    ))}
  </text>
);

/** Greedy word wrap by character count. */
export function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(' ')) {
    if ((line + ' ' + w).trim().length > max && line) {
      out.push(line);
      line = w;
    } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  return out;
}

/**
 * Accessibility colour label ("Label Aksesibilitas Warna"): swatch + colour
 * name + category, as a pill anchored at (x, y).
 */
export const ColorTag: React.FC<{ x: number; y: number; hex: string; name: string; ph?: number; category?: string; anchor?: 'start' | 'middle' | 'end'; size?: number }> = ({ x, y, hex, name, ph, category, anchor = 'start', size = 16 }) => {
  const cat = category ?? (ph !== undefined ? kategori(ph) : '');
  const text = cat ? `${name} · ${cat}` : name;
  const w = text.length * size * 0.55 + size * 2.2;
  const h = size * 1.75;
  const x0 = anchor === 'start' ? x : anchor === 'middle' ? x - w / 2 : x - w;
  return (
    <g pointerEvents="none">
      <rect x={x0} y={y - h / 2} width={w} height={h} rx={h / 2} fill="#0f172a" fillOpacity={0.86} />
      <circle cx={x0 + h / 2} cy={y} r={size * 0.45} fill={hex} stroke="#ffffff" strokeWidth={1.5} />
      <text x={x0 + h * 0.95} y={y + 0.5} dominantBaseline="middle" fontSize={size} fontWeight={700} fill="#ffffff">
        {text}
      </text>
    </g>
  );
};

/* ---------------------------------------------------------- pH band ------- */

export interface BandGeom {
  x: number;
  y: number;
  w: number;
  h: number;
  /** world x of a pH value */
  at: (ph: number) => number;
}
export const bandGeom = (x: number, y: number, w: number, h: number): BandGeom => ({ x, y, w, h, at: (ph) => x + (Math.min(14, Math.max(0, ph)) / 14) * w });

/** The big universal-colour pH 0–14 band with ticks, numbers and acid/base arrows. */
export const PhBand: React.FC<{ g: BandGeom; labels?: boolean; colorLabels?: boolean }> = ({ g, labels = true, colorLabels }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <g pointerEvents="none">
      <defs>
        <linearGradient id={`band-${uid}`} x1={0} x2={1} y1={0} y2={0}>
          {UNIVERSAL_STOPS.map(([p, hex]) => (
            <stop key={p} offset={p / 14} stopColor={hex} />
          ))}
        </linearGradient>
      </defs>
      <rect x={g.x - 4} y={g.y - 4} width={g.w + 8} height={g.h + 8} rx={14} fill="#ffffff" stroke="#cbd5e1" strokeWidth={2} />
      <rect x={g.x} y={g.y} width={g.w} height={g.h} rx={10} fill={`url(#band-${uid})`} />
      {Array.from({ length: 15 }, (_, p) => (
        <g key={p}>
          <line x1={g.at(p)} x2={g.at(p)} y1={g.y + g.h} y2={g.y + g.h + 10} stroke="#475569" strokeWidth={2} />
          {labels && (
            <text x={g.at(p)} y={g.y + g.h + 32} textAnchor="middle" fontSize={22} fontWeight={800} fill={p === 7 ? '#15803d' : '#334155'}>
              {p}
            </text>
          )}
        </g>
      ))}
      {colorLabels &&
        [1, 4, 7, 10, 13].map((p) => (
          <text key={p} x={g.at(p)} y={g.y + g.h / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={14} fontWeight={800} fill="#ffffff" style={{ paintOrder: 'stroke' }} stroke="#0f172a" strokeWidth={3} strokeOpacity={0.55}>
            {UNIVERSAL_STOPS[p][2]}
          </text>
        ))}
    </g>
  );
};

/* ---------------------------------------------------- strip & meter art --- */

export type ToolKind = 'lakmus_merah' | 'lakmus_biru' | 'universal' | 'meter';
const TOOL_SPRITE: Record<ToolKind, string> = { lakmus_merah: 'lakmus_merah', lakmus_biru: 'lakmus_biru', universal: 'strip_universal', meter: 'ph_meter' };
/** fraction of the sprite height that gets wet / coloured (from the bottom) */
const WET: Record<ToolKind, [number, number]> = { lakmus_merah: [0.58, 1], lakmus_biru: [0.58, 1], universal: [0.765, 0.91], meter: [1, 1] };

export const toolSize = (kind: ToolKind, h: number) => {
  const it = getSheet('alat')?.items[TOOL_SPRITE[kind]];
  return { w: it ? (it.w / it.h) * h : h * 0.25, h };
};

/** A strip / meter sprite centred at (cx, cy) with height h; `wet` colours the dipped end. */
export const ToolArt: React.FC<{ kind: ToolKind; cx: number; cy: number; h: number; wet?: string | null; wetAmount?: number; reading?: string | null; rotate?: number }> = ({ kind, cx, cy, h, wet, wetAmount = 1, reading, rotate = 0 }) => {
  const uid = useId().replace(/:/g, '');
  const it = getSheet('alat')?.items[TOOL_SPRITE[kind]];
  if (!it) return null;
  const { w } = toolSize(kind, h);
  const x = cx - w / 2;
  const y = cy - h / 2;
  const href = `${import.meta.env.BASE_URL}assets/layers/alat/${it.file}`;
  const [f0, f1] = WET[kind];
  return (
    <g transform={rotate ? `rotate(${rotate} ${cx} ${cy})` : undefined}>
      <image href={href} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />
      {wet && kind !== 'meter' && (
        <g>
          <mask id={`wet-${uid}`} maskUnits="userSpaceOnUse" x={x} y={y} width={w} height={h} style={{ maskType: 'alpha' }}>
            <image href={href} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />
          </mask>
          <g mask={`url(#wet-${uid})`} opacity={wetAmount}>
            <rect x={x} y={y + h * f0} width={w} height={h * (f1 - f0)} fill={wet} opacity={0.94} />
            {kind !== 'universal' && <rect x={x} y={y + h * f0} width={w} height={h * 0.03} fill="#ffffff" opacity={0.25} />}
          </g>
          {kind === 'universal' && <rect x={x + w * 0.19} y={y + h * f0} width={w * 0.62} height={h * (f1 - f0)} fill="none" stroke="#0f172a" strokeOpacity={0.55} strokeWidth={1.2} rx={2} />}
        </g>
      )}
      {kind === 'meter' && (
        <g pointerEvents="none">
          <rect x={x + w * 0.285} y={y + h * 0.175} width={w * 0.415} height={h * 0.12} rx={3} fill="#c6d6c4" />
          <text x={cx - w * 0.005} y={y + h * 0.24} textAnchor="middle" dominantBaseline="middle" fontSize={h * 0.062} fontWeight={800} fill="#0f2a1c" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {reading ?? '--.-'}
          </text>
          <text x={x + w * 0.66} y={y + h * 0.283} textAnchor="end" fontSize={h * 0.022} fontWeight={800} fill="#1f3d2c">
            pH
          </text>
        </g>
      )}
    </g>
  );
};

/* ---------------------------------------------------------------- glass --- */

const rnd = (k: number) => {
  const v = Math.sin(k * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Static glassware with liquid (same art & look as the shared Vessel), with an
 * explicit mask region: a userSpaceOnUse mask without x/y/width/height is
 * limited to −10 %…120 % of the screen viewport in the scaled world units, so
 * liquids far right / low in the world vanished on small screens.
 */
export const Glass: React.FC<{ kind: VesselKind; x: number; y: number; w: number; level?: number; color?: string; opacity?: number; cloudy?: number; precipitate?: { amount: number; color: string }; onClick?: () => void }> = ({ kind, x, y, w, level = 0, color = '#cfe8ff', opacity = 0.55, cloudy = 0, precipitate, onClick }) => {
  const uid = useId().replace(/:/g, '');
  const g = vesselGeom(kind, x, y, w);
  if (!g) return null;
  const { a, cav } = g;
  const l = a.layer('rongga');
  const b = a.box(l);
  const surf = g.surface(level);
  const precH = precipitate ? Math.max(0, Math.min(1, precipitate.amount)) * cav.h * 0.16 : 0;
  return (
    <g onClick={onClick} style={onClick ? { cursor: 'pointer' } : undefined}>
      <mask id={`gl-${uid}`} maskUnits="userSpaceOnUse" x={b.x - 2} y={b.y - 2} width={b.width + 4} height={b.height + 4} style={{ maskType: 'alpha' }}>
        <image href={a.href(l)} {...b} preserveAspectRatio="none" />
      </mask>
      <g mask={`url(#gl-${uid})`}>
        {level > 0 && (
          <>
            <rect x={cav.x - 4} y={surf} width={cav.w + 8} height={cav.y + cav.h - surf + 4} fill={color} opacity={opacity} />
            {cloudy > 0 && <rect x={cav.x - 4} y={surf} width={cav.w + 8} height={cav.y + cav.h - surf + 4} fill="#f8fafc" opacity={cloudy * 0.55} />}
            <rect x={cav.x - 4} y={surf - 1.5} width={cav.w + 8} height={3.5} fill={color} opacity={Math.min(1, opacity + 0.25)} />
            <rect x={cav.x - 4} y={surf + 2} width={cav.w + 8} height={2} fill="#ffffff" opacity={0.35} />
          </>
        )}
        {precH > 0 && (
          <g>
            <rect x={cav.x - 4} y={cav.y + cav.h - precH} width={cav.w + 8} height={precH + 4} fill={precipitate!.color} />
            {Array.from({ length: 40 }, (_, i) => (
              <circle key={i} cx={cav.x + rnd(i) * cav.w} cy={cav.y + cav.h - rnd(i + 50) * precH} r={1.2 + rnd(i + 90) * 1.8} fill="#000" opacity={0.12} />
            ))}
          </g>
        )}
      </g>
      <ArtLayer a={a} id="kaca" />
    </g>
  );
};

/* -------------------------------------------------------------- dipping --- */

export interface DipTarget {
  /** horizontal centre of the liquid */
  x: number;
  /** cavity x range (drop zone) */
  x0: number;
  x1: number;
  /** top of the glass (drop zone upper edge) */
  top: number;
  /** liquid surface y */
  surface: number;
  /** cavity bottom y */
  bottom: number;
}

type Phase = { kind: 'idle' } | { kind: 'drag'; x: number; y: number; over: boolean } | { kind: 'dip'; t: number; from: { x: number; y: number } } | { kind: 'parked' };

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/**
 * A draggable strip (litmus / universal) or pH meter. Drop it on the beaker →
 * it dips (strips return home with a coloured wet end; the meter stays in the
 * liquid and shows the reading). Click without moving = select.
 */
export const DipTool: React.FC<{
  kind: ToolKind;
  home: { x: number; y: number };
  h: number;
  target: DipTarget | null;
  /** colour the dipped end gets (strips) */
  wetColor?: string | null;
  /** has it been dipped in the current sample */
  dipped: boolean;
  /** meter reading text when in the liquid */
  reading?: string | null;
  onDipped: () => void;
  onSelect?: () => void;
  /** liquid colour, to draw the submerged part behind a film of liquid */
  liquid?: string;
  /** label under the home spot */
  label?: string;
  /** extra content drawn after the tool (e.g. accessibility tag) */
  after?: (pos: { x: number; y: number }) => React.ReactNode;
}> = ({ kind, home, h, target, wetColor, dipped, reading, onDipped, onSelect, liquid, label, after }) => {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const start = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const grab = useRef({ dx: 0, dy: 0 });
  const doneRef = useRef(false);
  const tip = h / 2;
  const isMeter = kind === 'meter';
  const inZone = (p: { x: number; y: number }) => !!target && p.x > target.x0 - 30 && p.x < target.x1 + 30 && p.y + tip > target.top - 40 && p.y - tip < target.bottom;

  const parkedPos = target ? { x: target.x + (isMeter ? (target.x1 - target.x0) * 0.18 : 0), y: Math.min(target.bottom - 14, target.surface + 70) - tip } : home;

  const { handlers } = useWorldDrag(
    (p) => {
      if (phase.kind === 'dip') return;
      if (!start.current) {
        start.current = p;
        moved.current = false;
        const cur = phase.kind === 'parked' ? parkedPos : home;
        grab.current = { dx: cur.x - p.x, dy: cur.y - p.y };
      }
      last.current = p;
      if (Math.hypot(p.x - start.current.x, p.y - start.current.y) > 8) moved.current = true;
      if (moved.current) {
        const q = { x: p.x + grab.current.dx, y: p.y + grab.current.dy };
        setPhase({ kind: 'drag', ...q, over: inZone(q) });
      }
    },
    () => {
      const wasMove = moved.current;
      const p = last.current;
      start.current = null;
      last.current = null;
      moved.current = false;
      if (!wasMove || !p) {
        onSelect?.();
        return;
      }
      const q = { x: p.x + grab.current.dx, y: p.y + grab.current.dy };
      if (inZone(q)) {
        doneRef.current = false;
        setPhase({ kind: 'dip', t: 0, from: q });
        onSelect?.();
      } else setPhase({ kind: 'idle' });
    },
  );

  // dip timeline (seconds): 0–0.35 move above, 0.35–0.75 descend, 0.75–1.35 hold, 1.35–1.7 rise, 1.7–2.1 return (strips)
  const T = isMeter ? 0.75 : 2.1;
  useFrame(
    (dt) => {
      if (phase.kind !== 'dip') return;
      const t = phase.t + dt;
      if (!doneRef.current && t > (isMeter ? 0.6 : 0.9)) {
        doneRef.current = true;
        onDipped();
      }
      if (t >= T) setPhase(isMeter ? { kind: 'parked' } : { kind: 'idle' });
      else setPhase({ ...phase, t });
    },
    phase.kind === 'dip',
  );

  let pos = home;
  let wetAmount = dipped ? 1 : 0;
  let submerged = 0; // world depth of the tip below the surface
  if (phase.kind === 'drag') pos = { x: phase.x, y: phase.y };
  else if (phase.kind === 'parked') pos = parkedPos;
  else if (phase.kind === 'dip' && target) {
    const above = { x: parkedPos.x, y: target.top - tip - 20 };
    const inside = parkedPos;
    const t = phase.t;
    const lerp = (a: { x: number; y: number }, b: { x: number; y: number }, k: number) => ({ x: a.x + (b.x - a.x) * ease(k), y: a.y + (b.y - a.y) * ease(k) });
    if (t < 0.35) pos = lerp(phase.from, above, t / 0.35);
    else if (t < 0.75) pos = lerp(above, inside, (t - 0.35) / 0.4);
    else if (isMeter || t < 1.35) pos = inside;
    else if (t < 1.7) pos = lerp(inside, above, (t - 1.35) / 0.35);
    else pos = lerp(above, home, (t - 1.7) / 0.4);
    if (!isMeter) wetAmount = dipped ? 1 : Math.min(1, Math.max(0, (t - 0.6) / 0.4));
  }
  if (target && (phase.kind === 'dip' || phase.kind === 'parked')) submerged = Math.max(0, pos.y + tip - target.surface);
  const lifted = phase.kind === 'drag';

  return (
    <g>
      {label && (
        <text x={home.x} y={home.y + tip + 28} textAnchor="middle" fontSize={15} fontWeight={700} fill="#334155" pointerEvents="none">
          {label}
        </text>
      )}
      {phase.kind !== 'idle' && (
        <g opacity={0.35} pointerEvents="none">
          <rect x={home.x - toolSize(kind, h).w / 2 - 4} y={home.y - tip - 4} width={toolSize(kind, h).w + 8} height={h + 8} rx={10} fill="none" stroke="#94a3b8" strokeWidth={2} strokeDasharray="8 6" />
        </g>
      )}
      {lifted && phase.over && target && <rect x={target.x0 - 10} y={target.top - 16} width={target.x1 - target.x0 + 20} height={target.bottom - target.top + 26} rx={18} fill="#0ea5e9" fillOpacity={0.06} stroke="#0ea5e9" strokeWidth={3} strokeDasharray="10 8" pointerEvents="none" />}
      <g className="m2-hit" style={{ cursor: lifted ? 'grabbing' : 'grab', touchAction: 'none' }} {...handlers} filter={lifted ? 'url(#soft-shadow)' : undefined}>
        <rect x={pos.x - toolSize(kind, h).w / 2 - 10} y={pos.y - tip - 6} width={toolSize(kind, h).w + 20} height={h + 12} fill="transparent" />
        <ToolArt kind={kind} cx={pos.x} cy={pos.y} h={h} wet={wetColor} wetAmount={wetAmount} reading={isMeter && (phase.kind === 'parked' || (phase.kind === 'dip' && phase.t > 0.6)) ? reading : null} />
      </g>
      {/* liquid film over the submerged part */}
      {submerged > 0 && target && liquid && (
        <rect x={pos.x - toolSize(kind, h).w / 2 - 2} y={target.surface} width={toolSize(kind, h).w + 4} height={Math.min(submerged, target.bottom - target.surface)} fill={liquid} opacity={0.4} pointerEvents="none" />
      )}
      {after?.(pos)}
    </g>
  );
};

/* ----------------------------------------------------------- ion lens ----- */

interface Ion {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * Lensa Ion: a round magnifier with H⁺ (red, +) and OH⁻ (blue, −) ions in
 * Brownian motion. Counts follow ionCounts(); the DOM is updated directly in
 * the rAF loop (no React re-render per frame).
 */
export const IonLens: React.FC<{ cx: number; cy: number; r: number; h: number; oh: number; tint?: string }> = ({ cx, cy, r, h, oh, tint = '#e0f2fe' }) => {
  const uid = useId().replace(/:/g, '');
  const n = h + oh;
  const ions = useRef<Ion[]>([]);
  const nodes = useRef<Array<SVGGElement | null>>([]);
  if (ions.current.length !== n) {
    const prev = ions.current;
    ions.current = Array.from({ length: n }, (_, i) => {
      if (prev[i]) return prev[i];
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * (r - 14);
      const s = 30 + Math.random() * 40;
      const b = Math.random() * Math.PI * 2;
      return { x: Math.cos(a) * d, y: Math.sin(a) * d, vx: Math.cos(b) * s, vy: Math.sin(b) * s };
    });
  }
  useFrame((dt) => {
    const R = r - 12;
    ions.current.forEach((p, i) => {
      p.vx += (Math.random() - 0.5) * 140 * dt;
      p.vy += (Math.random() - 0.5) * 140 * dt;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 80) {
        p.vx *= 80 / sp;
        p.vy *= 80 / sp;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const d = Math.hypot(p.x, p.y);
      if (d > R) {
        const nx = p.x / d;
        const ny = p.y / d;
        p.x = nx * R;
        p.y = ny * R;
        const dot = p.vx * nx + p.vy * ny;
        p.vx -= 2 * dot * nx;
        p.vy -= 2 * dot * ny;
      }
      const el = nodes.current[i];
      if (el) el.setAttribute('transform', `translate(${(cx + p.x).toFixed(1)} ${(cy + p.y).toFixed(1)})`);
    });
  });
  const ir = n > 120 ? 8 : 10;
  return (
    <g pointerEvents="none">
      <defs>
        <clipPath id={`lens-${uid}`}>
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
      </defs>
      <circle cx={cx} cy={cy} r={r + 12} fill="#334155" />
      <circle cx={cx} cy={cy} r={r + 5} fill="#94a3b8" />
      <circle cx={cx} cy={cy} r={r} fill={tint} />
      <g clipPath={`url(#lens-${uid})`}>
        {ions.current.map((p, i) => {
          const isH = i < h;
          return (
            <g key={i} ref={(el) => void (nodes.current[i] = el)} transform={`translate(${cx + p.x} ${cy + p.y})`}>
              <circle r={ir} fill={isH ? '#ef4444' : '#2563eb'} stroke="#ffffff" strokeWidth={1.5} />
              <text y={ir * 0.36} textAnchor="middle" fontSize={ir * 1.25} fontWeight={900} fill="#ffffff">
                {isH ? '+' : '−'}
              </text>
            </g>
          );
        })}
        <ellipse cx={cx - r * 0.35} cy={cy - r * 0.45} rx={r * 0.35} ry={r * 0.16} fill="#ffffff" opacity={0.35} transform={`rotate(-30 ${cx - r * 0.35} ${cy - r * 0.45})`} />
      </g>
    </g>
  );
};

/** Ion legend chip (H⁺ red, OH⁻ blue). */
export const IonKey: React.FC<{ x: number; y: number; kind: 'h' | 'oh'; text: string }> = ({ x, y, kind, text }) => (
  <g pointerEvents="none">
    <circle cx={x} cy={y} r={10} fill={kind === 'h' ? '#ef4444' : '#2563eb'} stroke="#fff" strokeWidth={1.5} />
    <text x={x} y={y + 4} textAnchor="middle" fontSize={13} fontWeight={900} fill="#fff">
      {kind === 'h' ? '+' : '−'}
    </text>
    <text x={x + 18} y={y + 1} dominantBaseline="middle" fontSize={18} fontWeight={700} fill="#334155">
      {text}
    </text>
  </g>
);

/** Global CSS for the module (hover outline etc.). */
export const AsamBasaDefs: React.FC = () => (
  <defs>
    <style>{`
      .m2-hit { cursor: pointer; }
      .m2-hit:hover > image { filter: drop-shadow(0 0 4px rgba(14,165,233,.55)); }
      @keyframes m2-blink { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
      @keyframes m2-pop { 0% { transform: scale(.6); opacity: 0 } 100% { transform: scale(1); opacity: 1 } }
    `}</style>
    <filter id="m2-glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation={14} />
    </filter>
  </defs>
);

/** Simple helper: lerp toward a target, dt-based (for smooth sliding). */
export function approach(cur: number, target: number, dt: number, rate = 8) {
  return cur + (target - cur) * (1 - Math.exp(-rate * dt));
}

export { SheetItem };
