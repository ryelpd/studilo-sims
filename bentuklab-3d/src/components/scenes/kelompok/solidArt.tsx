import React from 'react';
import { SOLID, isLimas, limasN, type SolidId } from '../../../math/solids';

/* ============================================================================
 * Small "model solid" tiles for the 2D shelf: a satin toy solid drawn like a
 * textbook picture (shaded faces, ink rusuk), with a thick white sticker edge
 * so it sits next to the everyday stickers. Drawn in a ~100 × 100 box centred
 * on (0, 0).
 * ========================================================================== */

const INK = '#2a2724';

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

interface Part {
  d: string;
  fill: string;
}

/** Limas: base n-gon seen from above-front (one side facing the viewer) and the apex. */
function limasParts(kind: SolidId): { outline: string; faces: Part[]; lines: string[]; hidden: string[] } {
  const n = isLimas(kind) ? limasN(kind) : 4;
  const c = SOLID[kind].color;
  const rx = 42, ry = 14, yb = 30, apex: [number, number] = [0, -42];
  const tw = (Math.PI / n) * 0.55; // a little twist so two sides show
  const vs = Array.from({ length: n }, (_, i) => {
    const t = Math.PI / 2 - Math.PI / n + (i * 2 * Math.PI) / n + tw;
    return [rx * Math.cos(t), yb + ry * Math.sin(t)] as [number, number];
  });
  const faces: Part[] = [];
  const lines: string[] = [];
  const hidden: string[] = [];
  const P = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const a = vs[i], b = vs[(i + 1) % n];
    const mid = Math.PI / 2 + (i * 2 * Math.PI) / n + tw;
    const d = `M${P(apex)} L${P(a)} L${P(b)} Z`;
    if (Math.sin(mid) > 1e-6) {
      faces.push({ d, fill: shade(c, -0.3 * Math.cos(mid) + 0.05) });
      lines.push(d);
    } else hidden.push(`M${P(a)} L${P(b)}`);
  }
  vs.forEach((v, i) => {
    const t = Math.PI / 2 - Math.PI / n + (i * 2 * Math.PI) / n + tw;
    if (Math.sin(t) < -0.2) hidden.push(`M${P(apex)} L${P(v)}`);
  });
  faces.sort((f1, f2) => f1.fill.localeCompare(f2.fill)); // order does not matter: front faces do not overlap
  return { outline: faces.map((f) => f.d).join(' '), faces, lines, hidden };
}

function parts(kind: SolidId, uid: string): { outline: string; faces: Part[]; lines: string[]; hidden?: string[] } {
  if (isLimas(kind)) return limasParts(kind);
  const c = SOLID[kind].color;
  const top = shade(c, 0.38);
  const front = c;
  const side = shade(c, -0.22);
  switch (kind) {
    case 'kubus': {
      // front square 56, depth offset (22, -18)
      const x = -38, y = -20, s = 56, dx = 22, dy = -18;
      const F = `M${x} ${y} h${s} v${s} h${-s} Z`;
      const T = `M${x} ${y} l${dx} ${dy} h${s} l${-dx} ${-dy} Z`;
      const R = `M${x + s} ${y} l${dx} ${dy} v${s} l${-dx} ${-dy} Z`;
      return { outline: `M${x} ${y} l${dx} ${dy} h${s} v${s} l${-dx} ${-dy} h${-s} Z`, faces: [{ d: F, fill: front }, { d: T, fill: top }, { d: R, fill: side }], lines: [F, T, R] };
    }
    case 'balok': {
      const x = -46, y = -6, w = 74, h = 38, dx = 20, dy = -16;
      const F = `M${x} ${y} h${w} v${h} h${-w} Z`;
      const T = `M${x} ${y} l${dx} ${dy} h${w} l${-dx} ${-dy} Z`;
      const R = `M${x + w} ${y} l${dx} ${dy} v${h} l${-dx} ${-dy} Z`;
      return { outline: `M${x} ${y} l${dx} ${dy} h${w} v${h} l${-dx} ${-dy} h${-w} Z`, faces: [{ d: F, fill: front }, { d: T, fill: top }, { d: R, fill: side }], lines: [F, T, R] };
    }
    case 'tabung': {
      const rx = 30, ry = 10, y0 = -30, y1 = 32;
      const body = `M${-rx} ${y0} V${y1} A${rx} ${ry} 0 0 0 ${rx} ${y1} V${y0} Z`;
      const topE = `M${-rx} ${y0} A${rx} ${ry} 0 1 1 ${rx} ${y0} A${rx} ${ry} 0 1 1 ${-rx} ${y0} Z`;
      return { outline: `M${-rx} ${y0} A${rx} ${ry} 0 0 1 ${rx} ${y0} V${y1} A${rx} ${ry} 0 0 1 ${-rx} ${y1} Z`, faces: [{ d: body, fill: `url(#sa-cyl-${uid})` }, { d: topE, fill: top }], lines: [body, topE] };
    }
    case 'kerucut': {
      const rx = 34, ry = 11, yb = 30, ya = -40;
      const side = `M0 ${ya} L${rx} ${yb} A${rx} ${ry} 0 0 1 ${-rx} ${yb} Z`;
      const back = `M${-rx} ${yb} A${rx} ${ry} 0 0 1 ${rx} ${yb}`;
      return { outline: side, faces: [{ d: side, fill: `url(#sa-cyl-${uid})` }], lines: [side, back] };
    }
    default: {
      const r = 38;
      const ball = `M${-r} 0 A${r} ${r} 0 1 1 ${r} 0 A${r} ${r} 0 1 1 ${-r} 0 Z`;
      return { outline: ball, faces: [{ d: ball, fill: `url(#sa-ball-${uid})` }], lines: [ball] };
    }
  }
}

/** A model solid tile centred at (cx, cy), `size` world units across. */
export const SolidTile: React.FC<{ kind: SolidId; cx?: number; cy?: number; size?: number; uid?: string; shadow?: boolean }> = ({ kind, cx = 0, cy = 0, size = 100, uid = kind, shadow = true }) => {
  const k = size / 100;
  const p = parts(kind, uid);
  const c = SOLID[kind].color;
  return (
    <g transform={`translate(${cx} ${cy}) scale(${k})`}>
      <defs>
        <linearGradient id={`sa-cyl-${uid}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={shade(c, -0.18)} />
          <stop offset="0.38" stopColor={shade(c, 0.34)} />
          <stop offset="1" stopColor={shade(c, -0.3)} />
        </linearGradient>
        <radialGradient id={`sa-ball-${uid}`} cx="0.36" cy="0.32" r="0.75">
          <stop offset="0" stopColor={shade(c, 0.62)} />
          <stop offset="0.45" stopColor={c} />
          <stop offset="1" stopColor={shade(c, -0.35)} />
        </radialGradient>
      </defs>
      {shadow && <ellipse cx={4} cy={44} rx={40} ry={7} fill="#3b2a14" opacity={0.18} style={{ filter: 'blur(3px)' }} />}
      <path d={p.outline} fill="#fff" stroke="#fff" strokeWidth={14} strokeLinejoin="round" style={{ filter: 'drop-shadow(0 2px 2px rgba(60,40,20,0.25))' }} />
      {p.faces.map((f, i) => (
        <path key={i} d={f.d} fill={f.fill} />
      ))}
      {p.lines.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={INK} strokeWidth={2.4} strokeLinejoin="round" strokeDasharray={kind === 'kerucut' && i === 1 ? '5 5' : undefined} opacity={kind === 'kerucut' && i === 1 ? 0.5 : 1} />
      ))}
      {p.hidden?.map((d, i) => (
        <path key={`h${i}`} d={d} fill="none" stroke={INK} strokeWidth={2} strokeDasharray="5 5" opacity={0.45} strokeLinecap="round" />
      ))}
      {kind === 'bola' && <ellipse cx={-12} cy={-16} rx={9} ry={6} fill="#fff" opacity={0.55} transform="rotate(-30 -12 -16)" />}
    </g>
  );
};

/** SolidTile as a standalone <svg> for the HUD. */
export const SolidTileImg: React.FC<{ kind: SolidId; className?: string }> = ({ kind, className = 'h-12 w-12' }) => (
  <svg viewBox="-56 -56 112 112" className={className}>
    <SolidTile kind={kind} uid={`hud-${kind}`} shadow={false} />
  </svg>
);
