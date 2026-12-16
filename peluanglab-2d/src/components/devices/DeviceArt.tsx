import React from 'react';
import { getManifest } from '../canvas/art';
import type { LayerInfo, LayerManifest } from '../canvas/layers';
import { COLORS, MARBLE_COLORS, marbles, type ColorName, type DeviceCfg, type DiceSides, type SpinnerSector } from '../../math/devices';

/* ============================================================================
 * Generated (Nano Banana 3) device art placed in world units:
 * coins, dice, the spinner (vector wedges inside the art rim, art arrow + hub),
 * marbles and the transparent marble bag. Thumbtack / bottle cap too.
 * ========================================================================== */

function layerOf(set: string, id: string): { m: LayerManifest; l: LayerInfo } | null {
  const m = getManifest(set);
  const l = m?.layers.find((q) => q.id === id);
  return m && l ? { m, l } : null;
}

/** A generated layer fitted (contain) into a world rect centred at (cx, cy). */
export const IconLayer: React.FC<
  { set: string; id: string; cx: number; cy: number; w: number; h: number } & Omit<React.SVGProps<SVGImageElement>, 'x' | 'y' | 'width' | 'height'>
> = ({ set, id, cx, cy, w, h, ...rest }) => {
  const hit = layerOf(set, id);
  if (!hit) return null;
  const [, , bw, bh] = hit.l.bbox;
  const s = Math.min(w / bw, h / bh);
  return (
    <image
      href={`${import.meta.env.BASE_URL}assets/layers/${set}/${hit.l.file}`}
      x={cx - (bw * s) / 2}
      y={cy - (bh * s) / 2}
      width={bw * s}
      height={bh * s}
      preserveAspectRatio="none"
      {...rest}
    />
  );
};

/* ---------------------------------------------------------------- coin --- */

/**
 * Coin seen from the top. `flip` ∈ [0, 1) animates a toss: the coin squashes
 * vertically (cos) and shows the other face on the back half-turn.
 */
export const Coin: React.FC<{ face: 'A' | 'G'; cx: number; cy: number; r: number; flip?: number; dim?: boolean }> = ({ face, cx, cy, r, flip = 0, dim }) => {
  const ph = flip * Math.PI * 2;
  const sy = Math.abs(Math.cos(ph));
  const showOther = flip > 0 && Math.cos(ph) < 0;
  const f = showOther ? (face === 'A' ? 'G' : 'A') : face;
  return (
    <g transform={`translate(${cx} ${cy}) scale(1 ${Math.max(0.06, sy)})`} opacity={dim ? 0.35 : 1}>
      <IconLayer set="alat-koin" id={f === 'A' ? 'koin_angka' : 'koin_gambar'} cx={0} cy={0} w={r * 2} h={r * 2} />
    </g>
  );
};

/* ---------------------------------------------------------------- dice --- */

const POLY_ID: Record<Exclude<DiceSides, 6>, string> = { 4: 'd4', 8: 'd8', 12: 'd12' };

/** Die seen from the top. d6 uses the pip art; d4/d8/d12 show the number on the art body. */
export const Die: React.FC<{ value: number; sides: DiceSides; cx: number; cy: number; size: number; rot?: number; dim?: boolean }> = ({
  value,
  sides,
  cx,
  cy,
  size,
  rot = 0,
  dim,
}) => (
  <g transform={`translate(${cx} ${cy}) rotate(${rot})`} opacity={dim ? 0.35 : 1}>
    {sides === 6 ? (
      <IconLayer set="alat-dadu" id={`dadu${Math.min(6, Math.max(1, value))}`} cx={0} cy={0} w={size} h={size} />
    ) : (
      <>
        <IconLayer set="alat-dadu" id={POLY_ID[sides]} cx={0} cy={0} w={size * 1.05} h={size * 1.05} />
        <text
          x={0}
          y={sides === 4 ? size * 0.16 : size * 0.06}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={size * (value >= 10 ? 0.34 : 0.42)}
          fontWeight={800}
          fill="#ffffff"
          stroke="#1e293b"
          strokeWidth={size * 0.035}
          paintOrder="stroke"
        >
          {value}
        </text>
      </>
    )}
  </g>
);

/* ------------------------------------------------------------- spinner --- */

/** Spinner geometry in canvas px of the art set (rim centre & inner radius, hub pivot). */
function spinnerGeom() {
  const rim = layerOf('alat-spinner', 'rim');
  const hub = layerOf('alat-spinner', 'hub');
  if (!rim || !hub) return null;
  const [rx, ry, rw, rh] = rim.l.bbox;
  const [hx, hy, hw, hh] = hub.l.bbox;
  return { m: rim.m, cx: rx + rw / 2, cy: ry + rh / 2 + rh * 0.012, rOuter: rw / 2, rInner: (rw / 2) * 0.9, pivot: [hx + hw / 2, hy + hh / 2] as const };
}

/** Wedge path from angle a0 to a1 (degrees clockwise from 12 o'clock). */
export function wedgePath(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p = (a: number) => [cx + r * Math.sin((a * Math.PI) / 180), cy - r * Math.cos((a * Math.PI) / 180)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  const large = a1 - a0 > 180 ? 1 : 0;
  if (a1 - a0 >= 359.999) return `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
  return `M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1} Z`;
}

/**
 * Spinner centred at (cx, cy) with outer radius r. Sectors are equal unless
 * `weights` (relative angles) is given. `angle` = arrow heading in degrees
 * clockwise from 12 o'clock. `highlight` outlines sector indices.
 */
export const SpinnerWheel: React.FC<{
  sectors: SpinnerSector[];
  cx: number;
  cy: number;
  r: number;
  angle: number;
  weights?: number[];
  highlight?: number[];
  glow?: number;
}> = ({ sectors, cx, cy, r, angle, weights, highlight = [], glow }) => {
  const g = spinnerGeom();
  if (!g) return null;
  const s = r / g.rOuter;
  const ox = cx - g.cx * s;
  const oy = cy - g.cy * s;
  const rIn = g.rInner * s;
  const ws = weights ?? sectors.map(() => 1);
  const total = ws.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  const wedges = sectors.map((sec, i) => {
    const a0 = (acc / total) * 360;
    acc += ws[i];
    const a1 = (acc / total) * 360;
    return { sec, i, a0, a1 };
  });
  const href = (id: string) => `${import.meta.env.BASE_URL}assets/layers/alat-spinner/${g.m.layers.find((l) => l.id === id)!.file}`;
  const box = (id: string) => {
    const l = g.m.layers.find((q) => q.id === id)!;
    return { x: ox + l.bbox[0] * s, y: oy + l.bbox[1] * s, width: l.bbox[2] * s, height: l.bbox[3] * s };
  };
  const [px, py] = [ox + g.pivot[0] * s, oy + g.pivot[1] * s];
  return (
    <g>
      <circle cx={cx} cy={cy + r * 0.04} r={r * 0.98} fill="#0f172a" opacity={0.08} />
      {wedges.map(({ sec, i, a0, a1 }) => {
        const mid = (a0 + a1) / 2;
        const lr = rIn * 0.66;
        const lx = cx + lr * Math.sin((mid * Math.PI) / 180);
        const ly = cy - lr * Math.cos((mid * Math.PI) / 180);
        const hl = highlight.includes(i);
        return (
          <g key={i}>
            <path d={wedgePath(cx, cy, rIn, a0, a1)} fill={COLORS[sec.color].hex} stroke="#ffffff" strokeWidth={r * 0.018} opacity={glow !== undefined && glow !== i ? 0.45 : 1} />
            {hl && <path d={wedgePath(cx, cy, rIn * 0.985, a0, a1)} fill="none" stroke="#16a34a" strokeWidth={r * 0.04} strokeLinejoin="round" />}
            <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize={r * 0.17} fontWeight={800} fill="#ffffff" stroke="#0f172a" strokeOpacity={0.35} strokeWidth={r * 0.012} paintOrder="stroke">
              {sec.num}
            </text>
          </g>
        );
      })}
      <image href={href('rim')} {...box('rim')} preserveAspectRatio="none" />
      <g transform={`rotate(${angle} ${px} ${py})`}>
        <image href={href('panah')} {...box('panah')} preserveAspectRatio="none" />
      </g>
      <image href={href('hub')} {...box('hub')} preserveAspectRatio="none" />
    </g>
  );
};

/** Sector index the arrow points at for an arrow heading (degrees). */
export function sectorAt(angle: number, n: number, weights?: number[]): number {
  const a = ((angle % 360) + 360) % 360;
  const ws = weights ?? Array.from({ length: n }, () => 1);
  const total = ws.reduce((x, y) => x + y, 0);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += (ws[i] / total) * 360;
    if (a < acc) return i;
  }
  return n - 1;
}

/** A heading inside sector i (random offset within the middle 70 %). */
export function angleInSector(i: number, n: number, u: number, weights?: number[]): number {
  const ws = weights ?? Array.from({ length: n }, () => 1);
  const total = ws.reduce((x, y) => x + y, 0);
  const a0 = (ws.slice(0, i).reduce((x, y) => x + y, 0) / total) * 360;
  const span = (ws[i] / total) * 360;
  return a0 + span * (0.15 + 0.7 * u);
}

/* ------------------------------------------------------------- marbles --- */

export const Marble: React.FC<{ color: ColorName; cx: number; cy: number; r: number; dim?: boolean; label?: string }> = ({ color, cx, cy, r, dim, label }) => (
  <g opacity={dim ? 0.3 : 1}>
    {MARBLE_COLORS.includes(color) ? (
      <IconLayer set="alat-kantong" id={`kelereng_${color}`} cx={cx} cy={cy} w={r * 2} h={r * 2} />
    ) : (
      <circle cx={cx} cy={cy} r={r} fill={COLORS[color].hex} stroke="#1e293b" strokeWidth={r * 0.06} />
    )}
    {label && (
      <text x={cx} y={cy + r * 0.04} textAnchor="middle" dominantBaseline="middle" fontSize={r * 0.72} fontWeight={800} fill="#ffffff" stroke="#0f172a" strokeWidth={r * 0.12} paintOrder="stroke">
        {label}
      </text>
    )}
  </g>
);

/** Deterministic packed positions (unit box: x ∈ [-1, 1], y ∈ [0, 1] from the bottom) for n marbles. */
export function bagSlots(n: number): Array<[number, number]> {
  const perRow = n <= 6 ? 3 : n <= 12 ? 4 : 5;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const inRow = Math.min(perRow, n - row * perRow);
    const x = ((col - (inRow - 1) / 2) / perRow) * 1.7 + (row % 2 ? 0.07 : -0.03);
    return [Math.max(-0.85, Math.min(0.85, x)), row];
  });
}

/**
 * Transparent bag at (cx, cy) (centre) and width w with the configured
 * marbles inside. `hidden` marble indices are drawn faded (already drawn out).
 */
export const MarbleBag: React.FC<{ cfg: DeviceCfg; cx: number; cy: number; w: number; hidden?: number[]; showLabels?: boolean; shake?: number }> = ({
  cfg,
  cx,
  cy,
  w,
  hidden = [],
  showLabels = true,
  shake = 0,
}) => {
  const bag = layerOf('alat-kantong', 'kantong');
  const list = marbles(cfg);
  if (!bag) return null;
  const [, , bw, bh] = bag.l.bbox;
  const h = (w * bh) / bw;
  const slots = bagSlots(list.length);
  const rows = Math.max(1, Math.ceil(list.length / (list.length <= 6 ? 3 : list.length <= 12 ? 4 : 5)));
  const mr = Math.min(w * 0.11, (h * 0.5) / (rows * 2.1));
  const floor = cy + h * 0.36;
  return (
    <g transform={`rotate(${shake * 4} ${cx} ${cy + h / 2})`}>
      {list.map((m, i) => {
        const [ux, row] = slots[i];
        return (
          <Marble
            key={m.label}
            color={m.color!}
            cx={cx + ux * w * 0.32}
            cy={floor - mr - row * mr * 1.85}
            r={mr}
            dim={hidden.includes(Number(m.v))}
            label={showLabels ? m.label : undefined}
          />
        );
      })}
      <IconLayer set="alat-kantong" id="kantong" cx={cx} cy={cy} w={w} h={h} opacity={0.62} />
    </g>
  );
};

/* ----------------------------------------------- thumbtack / bottle cap --- */

export type EmpiricalItem = 'paku' | 'tutup';
export const EMPIRICAL_ART: Record<EmpiricalItem, { up: string; down: string; upLabel: string; downLabel: string }> = {
  paku: { up: 'paku_telentang', down: 'paku_miring', upLabel: 'Telentang', downLabel: 'Miring' },
  tutup: { up: 'tutup_telentang', down: 'tutup_telungkup', upLabel: 'Telentang', downLabel: 'Telungkup' },
};

export const EmpiricalPiece: React.FC<{ item: EmpiricalItem; up: boolean; cx: number; cy: number; size: number; rot?: number }> = ({ item, up, cx, cy, size, rot = 0 }) => (
  <g transform={`rotate(${rot} ${cx} ${cy})`}>
    <IconLayer set="alat-empiris" id={up ? EMPIRICAL_ART[item].up : EMPIRICAL_ART[item].down} cx={cx} cy={cy} w={size} h={size} />
  </g>
);
