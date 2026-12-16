import React from 'react';
import { getManifest } from '../../canvas/art';
import type { Cat } from '../../../data/statistika';
import { fmtNum, simplify, type ProbFormat } from '../../../math/fraction';

/* ============================================================================
 * Modul 4 SVG kit (world units): generated icon placed into a box, category
 * badge, formula row with stacked fractions (kept as SVG so it is part of the
 * PNG export), glow filter and colour helpers.
 * ========================================================================== */

export const GLOW = '#f59e0b';
export const GLOW_FILL = '#fef3c7';
export const INK = '#0f172a';
export const MUTED = '#64748b';
export const LINE = '#e2e8f0';

export const StatDefs: React.FC = () => (
  <defs>
    <filter id="stat-glow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx={0} dy={0} stdDeviation={7} floodColor={GLOW} floodOpacity={0.85} />
    </filter>
    <filter id="stat-lift" x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx={0} dy={3} stdDeviation={4} floodColor="#0f172a" floodOpacity={0.22} />
    </filter>
  </defs>
);

/** Hex colour mixed with white (t = 0 → colour, 1 → white). */
export function tint(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const m = (c: number) => Math.round(c + (255 - c) * t);
  return `rgb(${m(r)}, ${m(g)}, ${m(b)})`;
}

/** A generated layer (cropped to its bbox) fitted and centred in a world box. */
export const IconLayer: React.FC<{ set: string; id: string; x: number; y: number; w: number; h: number; opacity?: number }> = ({ set, id, x, y, w, h, opacity }) => {
  const m = getManifest(set);
  const l = m?.layers.find((q) => q.id === id);
  if (!m || !l) return null;
  const [, , bw, bh] = l.bbox;
  const s = Math.min(w / bw, h / bh);
  const iw = bw * s;
  const ih = bh * s;
  return (
    <image
      href={`${import.meta.env.BASE_URL}assets/layers/${m.set}/${l.file}`}
      x={x + (w - iw) / 2}
      y={y + (h - ih) / 2}
      width={iw}
      height={ih}
      opacity={opacity}
      preserveAspectRatio="none"
      style={{ pointerEvents: 'none' }}
    />
  );
};

export const hasIcon = (c: Cat) => {
  if (!c.icon) return false;
  const m = getManifest(c.icon.set);
  return !!m?.layers.some((l) => l.id === c.icon!.id);
};

/** Category picture: generated icon, else a coloured badge (blood type letter / custom row). */
export const CatIcon: React.FC<{ cat: Cat; x: number; y: number; size: number; opacity?: number }> = ({ cat, x, y, size, opacity }) => {
  if (hasIcon(cat)) return <IconLayer set={cat.icon!.set} id={cat.icon!.id} x={x} y={y} w={size} h={size} opacity={opacity} />;
  const text = cat.badge ?? cat.label.slice(0, 2);
  const r = size * 0.42;
  const cx = x + size / 2;
  const cy = y + size / 2;
  return (
    <g opacity={opacity} style={{ pointerEvents: 'none' }}>
      {cat.custom ? (
        <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} rx={r * 0.35} fill={cat.color} stroke={INK} strokeWidth={size * 0.035} />
      ) : (
        // blood drop
        <path
          d={`M ${cx} ${cy - r * 1.12} C ${cx + r * 0.35} ${cy - r * 0.55} ${cx + r * 0.95} ${cy - r * 0.05} ${cx + r * 0.95} ${cy + r * 0.38} A ${r * 0.95} ${r * 0.95} 0 0 1 ${cx - r * 0.95} ${cy + r * 0.38} C ${cx - r * 0.95} ${cy - r * 0.05} ${cx - r * 0.35} ${cy - r * 0.55} ${cx} ${cy - r * 1.12} Z`}
          fill={cat.color}
          stroke={INK}
          strokeWidth={size * 0.035}
          strokeLinejoin="round"
        />
      )}
      <text
        x={cx}
        y={cy + (cat.custom ? 0 : r * 0.3)}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={text.length > 1 ? size * 0.3 : size * 0.4}
        fontWeight={800}
        fill="#fff"
      >
        {text}
      </text>
    </g>
  );
};

/* ------------------------------------------------------------ formulas --- */

export type MPart = string | { f: [string | number, string | number] } | { sub: [string, string] };

const charW = (ch: string) => {
  if (/[0-9]/.test(ch)) return 0.57;
  if (ch === ' ') return 0.27;
  if (/[().,:]/.test(ch)) return 0.3;
  if (/[=×+−]/.test(ch)) return 0.62;
  if (/[il|]/.test(ch)) return 0.26;
  if (/[mwMW%]/.test(ch)) return 0.86;
  if (/[A-Z]/.test(ch)) return 0.66;
  return 0.54;
};
export const textW = (s: string, fs: number) => [...s].reduce((w, ch) => w + charW(ch) * fs, 0);

function partW(p: MPart, fs: number): number {
  if (typeof p === 'string') return textW(p, fs);
  if ('f' in p) return Math.max(textW(String(p.f[0]), fs * 0.8), textW(String(p.f[1]), fs * 0.8)) + fs * 0.4;
  return textW(p.sub[0], fs) + textW(p.sub[1], fs * 0.62) + fs * 0.04;
}

/** One line of math with stacked fractions; (x, y) is the left baseline. */
export const MathRow: React.FC<{ parts: MPart[]; x: number; y: number; fs: number; color?: string; weight?: number; anchor?: 'start' | 'middle' | 'end' }> = ({
  parts,
  x,
  y,
  fs,
  color = INK,
  weight = 700,
  anchor = 'start',
}) => {
  const widths = parts.map((p) => partW(p, fs));
  const total = widths.reduce((a, b) => a + b, 0);
  let cx = anchor === 'middle' ? x - total / 2 : anchor === 'end' ? x - total : x;
  const els: React.ReactNode[] = [];
  parts.forEach((p, i) => {
    const w = widths[i];
    if (typeof p === 'string') {
      els.push(
        <text key={i} x={cx} y={y} fontSize={fs} fontWeight={weight} fill={color} style={{ whiteSpace: 'pre' }}>
          {p}
        </text>,
      );
    } else if ('f' in p) {
      const nf = fs * 0.8;
      const mid = cx + w / 2;
      const bar = y - fs * 0.33;
      els.push(
        <g key={i}>
          <text x={mid} y={bar - nf * 0.2} textAnchor="middle" fontSize={nf} fontWeight={weight} fill={color}>
            {p.f[0]}
          </text>
          <line x1={cx + fs * 0.12} x2={cx + w - fs * 0.12} y1={bar} y2={bar} stroke={color} strokeWidth={Math.max(2, fs * 0.06)} strokeLinecap="round" />
          <text x={mid} y={bar + nf * 0.92} textAnchor="middle" fontSize={nf} fontWeight={weight} fill={color}>
            {p.f[1]}
          </text>
        </g>,
      );
    } else {
      els.push(
        <text key={i} x={cx} y={y} fontSize={fs} fontWeight={weight} fill={color}>
          {p.sub[0]}
          <tspan fontSize={fs * 0.62} dy={fs * 0.22}>
            {p.sub[1]}
          </tspan>
        </text>,
      );
    }
    cx += w;
  });
  return <g style={{ pointerEvents: 'none' }}>{els}</g>;
};

/** The probability value in the chosen format as formula parts (after "="). */
export function probParts(nA: number, nS: number, fmt: ProbFormat): MPart[] {
  if (nS <= 0) return ['–'];
  const raw: MPart = { f: [fmtNum(nA, 0), fmtNum(nS, 0)] };
  if (fmt === 'pecahan') {
    const [a, b] = simplify(nA, nS);
    if (a === nA && b === nS) return [raw];
    return [raw, ' = ', b === 1 ? String(a) : { f: [fmtNum(a, 0), fmtNum(b, 0)] }];
  }
  const v = nA / nS;
  return [raw, ' = ', fmt === 'desimal' ? fmtNum(v, 4) : `${fmtNum(v * 100, 2)}%`];
}

/** Just the value of P in the chosen format (simplified fraction / decimal / percent). */
export function probValuePart(nA: number, nS: number, fmt: ProbFormat): MPart {
  if (nS <= 0) return '–';
  if (fmt === 'pecahan') {
    const [a, b] = simplify(nA, nS);
    return b === 1 ? String(a) : { f: [fmtNum(a, 0), fmtNum(b, 0)] };
  }
  const v = nA / nS;
  return fmt === 'desimal' ? fmtNum(v, 4) : `${fmtNum(v * 100, 2)}%`;
}

/** Shrink a font so a plain text fits a width. */
export const fitFont = (s: string, fs: number, maxW: number) => Math.min(fs, (fs * maxW) / Math.max(1, textW(s, fs)));

/** Small pencil glyph (edit affordance) centred at (x, y). */
export const Pencil: React.FC<{ x: number; y: number; s: number; color?: string }> = ({ x, y, s, color = '#64748b' }) => (
  <g transform={`translate(${x - s / 2} ${y - s / 2}) scale(${s / 24})`} style={{ pointerEvents: 'none' }}>
    <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4z M13.5 6.5l4 4" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
  </g>
);
