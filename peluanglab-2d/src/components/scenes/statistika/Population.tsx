import React, { useMemo } from 'react';
import { useFrame } from '../../canvas/Stage';
import type { Dataset, DsId } from '../../../data/statistika';
import { stepAnim, unitsOf, useAnim, type EventInfo, type Unit } from '../../../store/statistikaStore';
import { gridFit, tally } from '../../../math/statistika';
import { fmtNum, type ProbFormat } from '../../../math/fraction';
import { CatIcon, GLOW, GLOW_FILL, INK, LINE, MUTED, MathRow, fitFont, hasIcon, probParts, probValuePart, tint } from './kit';

/* ============================================================================
 * Random sampler: the population as a waffle grid of tokens (students, days,
 * mangoes) coloured by category, the "terambil" tray with a running tally
 * next to the data proportion, and the pick animation (useFrame).
 * ========================================================================== */

export type TokenKind = 'person' | 'day' | 'fruit';

export const TOKEN_KIND: Record<DsId, TokenKind> = {
  transport: 'person',
  cuaca: 'day',
  darah: 'person',
  ekskul: 'person',
  panen: 'fruit',
};

export interface GridLayout {
  x: number;
  y: number;
  size: number;
  cols: number;
  n: number;
  at: (i: number) => [number, number];
}

export function gridLayout(n: number, x: number, y: number, w: number, h: number): GridLayout {
  const g = gridFit(n, w, h);
  const size = Math.min(g.size, 110);
  const rows = Math.ceil(n / g.cols);
  const ox = x + (w - g.cols * size) / 2;
  const oy = y + (h - rows * size) / 2;
  return { x: ox, y: oy, size, cols: g.cols, n, at: (i) => [ox + ((i % g.cols) + 0.5) * size, oy + (Math.floor(i / g.cols) + 0.5) * size] };
}

/** One population token centred at (cx, cy), cell size s. */
export const Token: React.FC<{ u: Unit; kind: TokenKind; cx: number; cy: number; s: number; opacity?: number }> = ({ u, kind, cx, cy, s, opacity }) => {
  if (kind === 'fruit' && hasIcon(u.cat)) return <CatIcon cat={u.cat} x={cx - s * 0.46} y={cy - s * 0.46} size={s * 0.92} opacity={opacity} />;
  if (kind === 'day' || kind === 'fruit') {
    const r = s * 0.44;
    return (
      <g opacity={opacity} style={{ pointerEvents: 'none' }}>
        <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} rx={r * 0.28} fill={tint(u.color, 0.7)} stroke={u.color} strokeWidth={Math.max(1.5, s * 0.05)} />
        {hasIcon(u.cat) ? <CatIcon cat={u.cat} x={cx - r * 0.86} y={cy - r * 0.86} size={r * 1.72} /> : <circle cx={cx} cy={cy} r={r * 0.45} fill={u.color} />}
      </g>
    );
  }
  const sw = Math.max(1.2, s * 0.035);
  const late = u.col?.id === 'terlambat';
  return (
    <g opacity={opacity} style={{ pointerEvents: 'none' }}>
      <circle cx={cx} cy={cy - s * 0.2} r={s * 0.15} fill={tint(u.color, 0.35)} stroke={INK} strokeWidth={sw} />
      <path
        d={`M ${cx - s * 0.27} ${cy + s * 0.38} V ${cy + s * 0.1} Q ${cx - s * 0.27} ${cy - s * 0.03} ${cx - s * 0.13} ${cy - s * 0.03} H ${cx + s * 0.13} Q ${cx + s * 0.27} ${cy - s * 0.03} ${cx + s * 0.27} ${cy + s * 0.1} V ${cy + s * 0.38} Z`}
        fill={u.color}
        stroke={INK}
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      {u.cat.badge && !u.cat.custom && (
        <text x={cx} y={cy + s * 0.2} textAnchor="middle" dominantBaseline="middle" fontSize={s * (u.cat.badge.length > 1 ? 0.17 : 0.22)} fontWeight={800} fill="#fff">
          {u.cat.badge}
        </text>
      )}
      {late && (
        <g>
          <circle cx={cx + s * 0.27} cy={cy - s * 0.27} r={s * 0.13} fill="#dc2626" stroke="#fff" strokeWidth={sw} />
          <path d={`M ${cx + s * 0.27} ${cy - s * 0.34} V ${cy - s * 0.27} H ${cx + s * 0.32}`} fill="none" stroke="#fff" strokeWidth={sw} strokeLinecap="round" />
        </g>
      )}
    </g>
  );
};

/** The whole population, grouped by category (a waffle chart). */
export const PopulationGrid: React.FC<{ ds: DsId; d: Dataset; tokens: string[]; layout: GridLayout; ev: EventInfo; area: { x: number; y: number; w: number; h: number } }> = ({
  ds,
  d,
  tokens,
  layout,
  ev,
  area,
}) => {
  const byKey = useMemo(() => new Map(unitsOf(d).map((u) => [u.key, u])), [d]);
  const kind = TOKEN_KIND[ds];
  const anySel = !ev.empty;
  const s = layout.size;
  return (
    <g>
      {anySel &&
        tokens.map((k, i) => {
          if (!ev.has(k)) return null;
          const [cx, cy] = layout.at(i);
          return <rect key={`h${i}`} x={cx - s / 2 + 1} y={cy - s / 2 + 1} width={s - 2} height={s - 2} rx={s * 0.2} fill={GLOW_FILL} stroke={GLOW} strokeWidth={Math.max(1.5, s * 0.04)} />;
        })}
      {tokens.map((k, i) => {
        const u = byKey.get(k);
        if (!u) return null;
        const [cx, cy] = layout.at(i);
        return <Token key={i} u={u} kind={kind} cx={cx} cy={cy} s={s} opacity={anySel && !ev.has(k) ? 0.22 : 1} />;
      })}
      {tokens.length === 0 && (
        <text x={area.x + area.w / 2} y={area.y + area.h / 2} textAnchor="middle" fontSize={24} fontWeight={700} fill={MUTED}>
          Populasi kosong — isi frekuensi data dulu.
        </text>
      )}
    </g>
  );
};

/* ---------------------------------------------------------------- tray --- */

export interface TrayBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const slotOf = (b: TrayBox) => ({ x: b.x, y: b.y + 44, size: 150 });

export const Tray: React.FC<{ ds: DsId; d: Dataset; ev: EventInfo; draws: string[]; box: TrayBox; fmt: ProbFormat }> = ({ ds, d, ev, draws, box, fmt }) => {
  const units = useMemo(() => unitsOf(d), [d]);
  const byKey = useMemo(() => new Map(units.map((u) => [u.key, u])), [units]);
  const t = useMemo(() => tally(draws), [draws]);
  const n = draws.length;
  const slot = slotOf(box);
  const lastKey = n ? draws[n - 1] : '';
  const last = n ? byKey.get(lastKey) : undefined;
  const kind = TOKEN_KIND[ds];

  // per-row tally (two-way: summed over the columns)
  const rows = (d.kind === 'one' ? d.cats : d.rows).map((c) => {
    const keys = units.filter((u) => u.cat.id === c.id);
    const count = keys.reduce((s, u) => s + (t[u.key] ?? 0), 0);
    const pop = keys.reduce((s, u) => s + u.n, 0);
    return { c, count, pop };
  });
  const total = units.reduce((s, u) => s + u.n, 0);
  const kA = Object.entries(t).reduce((s, [k, v]) => (ev.has(k) ? s + v : s), 0);

  const tx = slot.x + slot.size + 26;
  const tw = box.x + box.w - tx;
  const rowH = Math.min(34, 176 / Math.max(1, rows.length));
  const barX = tx + 150;
  const barW = tw - 150 - 64;
  const recent = draws.slice(-14);
  const lastInA = !!last && ev.has(lastKey);

  return (
    <g>
      <line x1={box.x} x2={box.x + box.w} y1={box.y - 14} y2={box.y - 14} stroke={LINE} strokeWidth={2} />
      <text x={box.x} y={box.y + 20} fontSize={24} fontWeight={800} fill={INK}>
        Sampel acak
      </text>
      <text x={box.x + 150} y={box.y + 20} fontSize={18} fontWeight={600} fill={MUTED}>
        (satu per satu, dengan pengembalian)
      </text>
      <text x={box.x + box.w} y={box.y + 20} textAnchor="end" fontSize={22} fontWeight={800} fill={INK}>
        n = {fmtNum(n, 0)}
      </text>

      {/* the "terambil" slot */}
      <rect
        x={slot.x}
        y={slot.y}
        width={slot.size}
        height={slot.size}
        rx={22}
        fill={lastInA ? GLOW_FILL : '#f8fafc'}
        stroke={lastInA ? GLOW : '#cbd5e1'}
        strokeWidth={3}
        strokeDasharray={last ? undefined : '10 8'}
      />
      {last ? (
        <Token u={last} kind={kind} cx={slot.x + slot.size / 2} cy={slot.y + slot.size / 2} s={slot.size * 0.86} />
      ) : (
        <text x={slot.x + slot.size / 2} y={slot.y + slot.size / 2} textAnchor="middle" dominantBaseline="middle" fontSize={20} fontWeight={700} fill="#94a3b8">
          Terambil
        </text>
      )}
      <text x={slot.x + slot.size / 2} y={slot.y + slot.size + 26} textAnchor="middle" fontSize={fitFont(last?.label ?? '', 19, slot.size + 20)} fontWeight={800} fill={last ? last.color : MUTED}>
        {last ? last.label : 'belum ada'}
      </text>

      {/* running tally per category vs the data proportion */}
      <text x={tx} y={slot.y + 4} fontSize={16} fontWeight={700} fill={MUTED}>
        Kategori
      </text>
      <text x={barX} y={slot.y + 4} fontSize={16} fontWeight={700} fill={MUTED}>
        frek. relatif ▮ vs proporsi data ┃
      </text>
      {rows.map(({ c, count, pop }, i) => {
        const yy = slot.y + 16 + i * rowH;
        const rel = n ? count / n : 0;
        const p = total ? pop / total : 0;
        return (
          <g key={c.id}>
            <circle cx={tx + 8} cy={yy + rowH / 2} r={7} fill={c.color} />
            <text x={tx + 22} y={yy + rowH / 2 + 1} dominantBaseline="middle" fontSize={fitFont(c.label, 18, 124)} fontWeight={700} fill={INK}>
              {c.label}
            </text>
            <rect x={barX} y={yy + rowH * 0.2} width={barW} height={rowH * 0.6} rx={5} fill="#f1f5f9" />
            <rect x={barX} y={yy + rowH * 0.2} width={barW * rel} height={rowH * 0.6} rx={5} fill={c.color} />
            <line x1={barX + barW * p} x2={barX + barW * p} y1={yy + 2} y2={yy + rowH - 2} stroke={INK} strokeWidth={3} strokeLinecap="round" />
            <text x={box.x + box.w} y={yy + rowH / 2 + 1} textAnchor="end" dominantBaseline="middle" fontSize={18} fontWeight={800} fill={INK}>
              {fmtNum(count, 0)}×
            </text>
          </g>
        );
      })}

      {/* last draws */}
      <text x={box.x} y={box.y + 258} dominantBaseline="middle" fontSize={18} fontWeight={700} fill={MUTED}>
        Terakhir:
      </text>
      {recent.map((k, i) => {
        const u = byKey.get(k);
        if (!u) return null;
        const cx = box.x + 110 + i * 37;
        return (
          <g key={`${n}-${i}`}>
            {ev.has(k) && <rect x={cx - 17} y={box.y + 241} width={34} height={34} rx={8} fill={GLOW_FILL} stroke={GLOW} strokeWidth={2} />}
            <Token u={u} kind={kind} cx={cx} cy={box.y + 258} s={32} />
          </g>
        );
      })}
      {n === 0 && (
        <text x={box.x + 110} y={box.y + 258} dominantBaseline="middle" fontSize={18} fill="#94a3b8">
          Tekan “Ambil 1 Sampel Acak” di dock bawah.
        </text>
      )}

      {/* event A: relative frequency of the draws vs P(A) */}
      {ev.empty ? (
        <text x={box.x} y={box.y + 320} fontSize={20} fontWeight={700} fill={MUTED}>
          Pilih kejadian A untuk membandingkan hasil sampel dengan P(A).
        </text>
      ) : (
        <g>
          <text x={box.x} y={box.y + 306} fontSize={20} fontWeight={700} fill={INK}>
            A terambil {fmtNum(kA, 0)} kali dari {fmtNum(n, 0)} pengambilan
          </text>
          <MathRow
            x={box.x}
            y={box.y + 350}
            fs={22}
            parts={n ? ['Frekuensi relatif A = ', ...probParts(kA, n, fmt), '   vs   P(A) = ', probValuePart(ev.nA, ev.nS, fmt)] : ['P(A) = ', probValuePart(ev.nA, ev.nS, fmt)]}
          />
        </g>
      )}
    </g>
  );
};

/* ----------------------------------------------------------- animation --- */

/** Drives the sampler animation while something is queued. */
export const SamplerRunner: React.FC = () => {
  const running = useAnim((a) => a.cur !== null);
  useFrame(() => stepAnim(), running);
  return null;
};

const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

/** Scanning ring, the chosen token's pulse and its flight to the tray. */
export const SamplerFx: React.FC<{ ds: DsId; d: Dataset; tokens: string[]; layout: GridLayout; tray: TrayBox }> = ({ ds, d, tokens, layout, tray }) => {
  const cur = useAnim((a) => (a.ds === ds ? a.cur : null));
  const byKey = useMemo(() => new Map(unitsOf(d).map((u) => [u.key, u])), [d]);
  if (!cur || cur.token < 0 || cur.token >= tokens.length) return null;
  const u = byKey.get(cur.unit);
  if (!u) return null;
  const s = layout.size;
  const kind = TOKEN_KIND[ds];
  const p = cur.t / cur.dur;
  const scanEnd = cur.fast ? 0 : 0.42;
  const flyStart = cur.fast ? 0.3 : 0.64;
  const ring = (i: number, pulse: number) => {
    const [cx, cy] = layout.at(i);
    const r = s * (0.56 + 0.08 * pulse);
    return <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} rx={r * 0.3} fill="none" stroke={GLOW} strokeWidth={Math.max(4, s * 0.1)} filter="url(#stat-glow)" />;
  };
  if (p < scanEnd) {
    const hop = Math.floor(cur.t * 12);
    const i = (hop * 7919 + cur.token * 31 + 13) % tokens.length;
    return <g style={{ pointerEvents: 'none' }}>{ring(i, 0)}</g>;
  }
  const [x0, y0] = layout.at(cur.token);
  const slot = slotOf(tray);
  const x1 = slot.x + slot.size / 2;
  const y1 = slot.y + slot.size / 2;
  if (p < flyStart) {
    const pulse = Math.sin(((p - scanEnd) / (flyStart - scanEnd)) * Math.PI * 2);
    return <g style={{ pointerEvents: 'none' }}>{ring(cur.token, pulse)}</g>;
  }
  const q = ease((p - flyStart) / (1 - flyStart));
  const x = x0 + (x1 - x0) * q;
  const y = y0 + (y1 - y0) * q - Math.sin(q * Math.PI) * 120;
  const size = s + (slot.size * 0.86 - s) * q;
  return (
    <g style={{ pointerEvents: 'none' }}>
      {ring(cur.token, 0)}
      <circle cx={x} cy={y} r={size * 0.62} fill="#fff" stroke={GLOW} strokeWidth={5} filter="url(#stat-lift)" />
      <Token u={u} kind={kind} cx={x} cy={y} s={size} />
    </g>
  );
};
