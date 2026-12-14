import React from 'react';
import type { DsId, OneWayDs } from '../../../data/statistika';
import { openEditor, toggleRow, type EventInfo } from '../../../store/statistikaStore';
import { niceAxis, sum } from '../../../math/statistika';
import { fmtNum } from '../../../math/fraction';
import { CatIcon, GLOW, GLOW_FILL, INK, LINE, MUTED, Pencil, fitFont, tint } from './kit';

/* ============================================================================
 * Case 2–4 charts on the canvas: vertical bars (cuaca), donut + frequency
 * table (golongan darah / ekskul), horizontal bars + stock bar (panen).
 * Click a bar / slice / row label → toggle it in event A. Click a number box
 * → edit the frequency in place.
 * ========================================================================== */

interface OneProps {
  ds: DsId;
  d: OneWayDs;
  ev: EventInfo;
}

/** Editable frequency box (number + pencil). */
const FreqBox: React.FC<{ ds: DsId; id: string; v: number; x: number; y: number; w: number; h: number; on: boolean; dim: boolean }> = ({ ds, id, v, x, y, w, h, on, dim }) => (
  <g onClick={() => openEditor({ ds, key: id, x, y, w, h })} style={{ cursor: 'text' }}>
    <title>Klik untuk mengubah frekuensi</title>
    <rect x={x} y={y} width={w} height={h} rx={12} fill={on ? GLOW_FILL : '#fff'} stroke={on ? GLOW : '#cbd5e1'} strokeWidth={on ? 4 : 2} strokeDasharray={on ? undefined : '0'} />
    <text x={x + w / 2 - (w > 70 ? 8 : 0)} y={y + h / 2 + 2} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(32, h * 0.56)} fontWeight={800} fill={on ? '#92400e' : dim ? '#94a3b8' : INK}>
      {fmtNum(v, 0)}
    </text>
    {w > 70 && <Pencil x={x + w - 16} y={y + 16} s={16} color="#94a3b8" />}
  </g>
);

/* ------------------------------------------------------------ vertical --- */

export const VBarChart: React.FC<OneProps & { x: number; y: number; w: number; h: number; unit: string }> = ({ ds, d, ev, x, y, w, h, unit }) => {
  const n = d.cats.length;
  const axisW = 74;
  const px = x + axisW;
  const pw = w - axisW;
  const top = y + 46;
  const iconBox = Math.min(96, (pw / n) * 0.78);
  const base = y + h - iconBox - 132;
  const { max, step } = niceAxis(Math.max(1, ...d.freq));
  const slot = pw / n;
  const bw = Math.min(110, slot * 0.58);
  const yOf = (v: number) => base - ((base - top) * v) / max;
  const ticks: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += step) ticks.push(v);
  const anySel = !ev.empty;
  return (
    <g>
      <text x={x} y={y + 10} fontSize={22} fontWeight={800} fill={INK}>
        Diagram batang frekuensi
      </text>
      <text x={x + w} y={y + 10} textAnchor="end" fontSize={22} fontWeight={700} fill={MUTED}>
        n(S) = {fmtNum(sum(d.freq), 0)} {unit}
      </text>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={px} x2={x + w} y1={yOf(v)} y2={yOf(v)} stroke={v === 0 ? '#94a3b8' : LINE} strokeWidth={v === 0 ? 3 : 2} />
          <text x={px - 12} y={yOf(v)} textAnchor="end" dominantBaseline="middle" fontSize={20} fontWeight={600} fill={MUTED}>
            {fmtNum(v, 0)}
          </text>
        </g>
      ))}
      <text transform={`translate(${x + 14} ${(top + base) / 2}) rotate(-90)`} textAnchor="middle" fontSize={18} fontWeight={700} fill={MUTED}>
        Frekuensi ({unit})
      </text>
      {d.cats.map((c, i) => {
        const on = ev.rowIdx.includes(i);
        const cx = px + slot * (i + 0.5);
        const v = d.freq[i];
        const yy = yOf(v);
        return (
          <g key={c.id}>
            <g onClick={() => toggleRow(ds, c.id)} style={{ cursor: 'pointer' }}>
              <rect x={cx - slot / 2 + 4} y={top - 10} width={slot - 8} height={base - top + iconBox + 70} rx={16} fill={on ? tint(GLOW, 0.88) : 'transparent'} />
              <rect
                x={cx - bw / 2}
                y={yy}
                width={bw}
                height={Math.max(0, base - yy)}
                rx={10}
                fill={c.color}
                opacity={anySel && !on ? 0.35 : 1}
                stroke={on ? GLOW : INK}
                strokeWidth={on ? 6 : 2.5}
                filter={on ? 'url(#stat-glow)' : undefined}
              />
              <text x={cx} y={yy - 14} textAnchor="middle" fontSize={30} fontWeight={800} fill={on ? '#92400e' : INK}>
                {fmtNum(v, 0)}
              </text>
              <CatIcon cat={c} x={cx - iconBox / 2} y={base + 10} size={iconBox} opacity={anySel && !on ? 0.45 : 1} />
              <text x={cx} y={base + iconBox + 44} textAnchor="middle" fontSize={fitFont(c.label, 22, slot - 10)} fontWeight={800} fill={on ? '#92400e' : INK}>
                {c.label}
              </text>
            </g>
            <FreqBox ds={ds} id={c.id} v={v} x={cx - Math.min(60, slot / 2 - 8)} y={base + iconBox + 66} w={Math.min(120, slot - 16)} h={52} on={on} dim={anySel && !on} />
          </g>
        );
      })}
      <text x={x} y={base + iconBox + 98} fontSize={18} fontWeight={700} fill={MUTED}>
        f
      </text>
    </g>
  );
};

/* --------------------------------------------------------------- donut --- */

/** Is a hex colour light enough for dark text? */
const light = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150;
};

const arc = (cx: number, cy: number, R: number, r: number, a0: number, a1: number) => {
  const p = (a: number, rad: number) => `${cx + rad * Math.cos(a)} ${cy + rad * Math.sin(a)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${p(a0, R)} A ${R} ${R} 0 ${large} 1 ${p(a1, R)} L ${p(a1, r)} A ${r} ${r} 0 ${large} 0 ${p(a0, r)} Z`;
};

export const Donut: React.FC<OneProps & { cx: number; cy: number; R: number; unit: string }> = ({ ds, d, ev, cx, cy, R, unit }) => {
  const total = sum(d.freq);
  const r = R * 0.54;
  const anySel = !ev.empty;
  let a = -Math.PI / 2;
  const slices = d.cats.map((c, i) => {
    const v = d.freq[i];
    const da = total > 0 ? (v / total) * Math.PI * 2 : 0;
    const s = { c, i, v, a0: a, a1: a + da };
    a += da;
    return s;
  });
  return (
    <g>
      {total === 0 && <circle cx={cx} cy={cy} r={(R + r) / 2} fill="none" stroke={LINE} strokeWidth={R - r} />}
      {slices.map(({ c, i, v, a0, a1 }) => {
        if (v <= 0) return null;
        const on = ev.rowIdx.includes(i);
        const mid = (a0 + a1) / 2;
        const off = on ? 16 : 0;
        const dx = Math.cos(mid) * off;
        const dy = Math.sin(mid) * off;
        const full = a1 - a0 >= Math.PI * 2 - 1e-6;
        const pct = (v / total) * 100;
        const lr = (R + r) / 2;
        return (
          <g key={c.id} transform={`translate(${dx} ${dy})`} onClick={() => toggleRow(ds, c.id)} style={{ cursor: 'pointer' }}>
            {full ? (
              <circle cx={cx} cy={cy} r={(R + r) / 2} fill="none" stroke={c.color} strokeWidth={R - r} />
            ) : (
              <path
                d={arc(cx, cy, R, r, a0, a1)}
                fill={c.color}
                opacity={anySel && !on ? 0.3 : 1}
                stroke={on ? GLOW : '#fff'}
                strokeWidth={on ? 6 : 3}
                strokeLinejoin="round"
                filter={on ? 'url(#stat-glow)' : undefined}
              />
            )}
            {a1 - a0 > 0.32 && (
              <text x={cx + Math.cos(mid) * lr} y={cy + Math.sin(mid) * lr} textAnchor="middle" dominantBaseline="middle" fontSize={a1 - a0 > 0.6 ? 26 : 20} fontWeight={800} fill={(anySel && !on) || light(c.color) ? INK : '#fff'} style={{ pointerEvents: 'none' }}>
                {fmtNum(pct, 1)}%
              </text>
            )}
          </g>
        );
      })}
      <text x={cx} y={cy - 26} textAnchor="middle" fontSize={22} fontWeight={700} fill={MUTED}>
        n(S)
      </text>
      <text x={cx} y={cy + 16} textAnchor="middle" fontSize={50} fontWeight={800} fill={INK}>
        {fmtNum(total, 0)}
      </text>
      <text x={cx} y={cy + 48} textAnchor="middle" fontSize={22} fontWeight={700} fill={MUTED}>
        {unit}
      </text>
    </g>
  );
};

/** Vertical frequency table: picture · category · f (editable) + total row. */
export const FreqTable: React.FC<OneProps & { x: number; y: number; w: number; bottom: number; header: string }> = ({ ds, d, ev, x, y, w, bottom, header }) => {
  const n = d.cats.length;
  const headH = 54;
  const rowH = Math.min(76, (bottom - y - headH) / (n + 1));
  const fw = 104;
  const anySel = !ev.empty;
  return (
    <g>
      <rect x={x} y={y} width={w} height={headH} rx={12} fill="#f1f5f9" />
      <text x={x + 16} y={y + headH / 2 + 1} dominantBaseline="middle" fontSize={fitFont(header, 21, w - fw - 40)} fontWeight={800} fill={MUTED}>
        {header}
      </text>
      <text x={x + w - fw / 2} y={y + headH / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={800} fill={MUTED}>
        Frekuensi
      </text>
      {d.cats.map((c, i) => {
        const on = ev.rowIdx.includes(i);
        const yy = y + headH + i * rowH;
        const icon = Math.min(56, rowH - 12);
        return (
          <g key={c.id}>
            <line x1={x} x2={x + w} y1={yy + rowH} y2={yy + rowH} stroke={LINE} strokeWidth={2} />
            <g onClick={() => toggleRow(ds, c.id)} style={{ cursor: 'pointer' }}>
              <rect x={x + 2} y={yy + 5} width={w - fw - 14} height={rowH - 10} rx={12} fill={on ? tint(c.color, 0.84) : '#fff'} stroke={on ? GLOW : 'transparent'} strokeWidth={4} />
              <CatIcon cat={c} x={x + 10} y={yy + (rowH - icon) / 2} size={icon} />
              <text x={x + 20 + icon} y={yy + rowH / 2 + 1} dominantBaseline="middle" fontSize={fitFont(c.label, 23, w - fw - icon - 40)} fontWeight={800} fill={INK}>
                {c.label}
              </text>
            </g>
            <FreqBox ds={ds} id={c.id} v={d.freq[i]} x={x + w - fw} y={yy + 8} w={fw} h={rowH - 16} on={on} dim={anySel && !on} />
          </g>
        );
      })}
      {(() => {
        const yy = y + headH + n * rowH;
        return (
          <g>
            <rect x={x} y={yy + 4} width={w} height={rowH - 4} rx={12} fill="#f1f5f9" />
            <text x={x + 16} y={yy + rowH / 2 + 3} dominantBaseline="middle" fontSize={23} fontWeight={800} fill={MUTED}>
              Jumlah n(S)
            </text>
            <text x={x + w - fw / 2} y={yy + rowH / 2 + 3} textAnchor="middle" dominantBaseline="middle" fontSize={28} fontWeight={800} fill={INK}>
              {fmtNum(sum(d.freq), 0)}
            </text>
          </g>
        );
      })()}
    </g>
  );
};

/* ---------------------------------------------------------- horizontal --- */

export const HBarChart: React.FC<OneProps & { x: number; y: number; w: number; bottom: number; unit: string }> = ({ ds, d, ev, x, y, w, bottom, unit }) => {
  const n = d.cats.length;
  const headH = 40;
  const rowH = Math.min(100, (bottom - y - headH - 50) / n);
  const labelW = 290;
  const fw = 104;
  const bx = x + labelW + fw + 24;
  const bwMax = x + w - bx - 70;
  const { max } = niceAxis(Math.max(1, ...d.freq), 4);
  const anySel = !ev.empty;
  return (
    <g>
      <text x={x} y={y + 18} fontSize={22} fontWeight={800} fill={INK}>
        Hasil sortir sampel
      </text>
      <text x={x + labelW + fw / 2} y={y + 18} textAnchor="middle" fontSize={19} fontWeight={700} fill={MUTED}>
        Frekuensi
      </text>
      <text x={bx} y={y + 18} fontSize={19} fontWeight={700} fill={MUTED}>
        Diagram batang
      </text>
      {d.cats.map((c, i) => {
        const on = ev.rowIdx.includes(i);
        const yy = y + headH + i * rowH;
        const icon = Math.min(84, rowH - 10);
        const v = d.freq[i];
        const bl = (bwMax * v) / max;
        return (
          <g key={c.id}>
            <g onClick={() => toggleRow(ds, c.id)} style={{ cursor: 'pointer' }}>
              <rect x={x} y={yy + 4} width={w} height={rowH - 8} rx={16} fill={on ? tint(GLOW, 0.86) : 'transparent'} />
              <CatIcon cat={c} x={x + 8} y={yy + (rowH - icon) / 2} size={icon} />
              <text x={x + 22 + icon} y={yy + rowH / 2 + 1} dominantBaseline="middle" fontSize={fitFont(c.label, 25, labelW - icon - 30)} fontWeight={800} fill={INK}>
                {c.label}
              </text>
              <rect x={bx} y={yy + rowH * 0.22} width={Math.max(0, bl)} height={rowH * 0.56} rx={10} fill={c.color} opacity={anySel && !on ? 0.35 : 1} stroke={on ? GLOW : INK} strokeWidth={on ? 6 : 2.5} filter={on ? 'url(#stat-glow)' : undefined} />
              <text x={bx + bl + 12} y={yy + rowH / 2 + 1} dominantBaseline="middle" fontSize={26} fontWeight={800} fill={on ? '#92400e' : INK}>
                {fmtNum(v, 0)}
              </text>
            </g>
            <FreqBox ds={ds} id={c.id} v={v} x={x + labelW} y={yy + rowH / 2 - Math.min(54, rowH - 8) / 2} w={fw} h={Math.min(54, rowH - 8)} on={on} dim={anySel && !on} />
          </g>
        );
      })}
      <line x1={bx} x2={bx} y1={y + headH} y2={y + headH + n * rowH} stroke="#94a3b8" strokeWidth={3} />
      {(() => {
        const yy = y + headH + n * rowH + 6;
        return (
          <g>
            <rect x={x} y={yy} width={labelW + fw + 10} height={48} rx={12} fill="#f1f5f9" />
            <text x={x + 16} y={yy + 26} dominantBaseline="middle" fontSize={22} fontWeight={800} fill={MUTED}>
              Jumlah sampel n(S)
            </text>
            <text x={x + labelW + fw / 2} y={yy + 26} textAnchor="middle" dominantBaseline="middle" fontSize={28} fontWeight={800} fill={INK}>
              {fmtNum(sum(d.freq), 0)}
            </text>
            <text x={bx} y={yy + 26} dominantBaseline="middle" fontSize={19} fontWeight={600} fill={MUTED}>
              {unit} disortir
            </text>
          </g>
        );
      })()}
    </g>
  );
};

/** Stock bar: N fruits, the share P(A) shaded → estimated count. */
export const StockBar: React.FC<{ x: number; y: number; w: number; N: number; p: number; est: number; label: string; color: string; empty: boolean }> = ({ x, y, w, N, p, est, label, color, empty }) => {
  const h = 56;
  const fill = Math.max(0, Math.min(1, p)) * w;
  return (
    <g>
      <text x={x} y={y + 2} fontSize={22} fontWeight={800} fill={INK}>
        Stok di gudang: N = {fmtNum(N, 0)} buah
      </text>
      <rect x={x} y={y + 20} width={w} height={h} rx={14} fill="#f1f5f9" stroke="#cbd5e1" strokeWidth={2} />
      {!empty && fill > 0 && <rect x={x} y={y + 20} width={fill} height={h} rx={14} fill={color} stroke={GLOW} strokeWidth={4} />}
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={x + w * f} x2={x + w * f} y1={y + 20} y2={y + 20 + h} stroke="#fff" strokeWidth={2} opacity={0.7} />
      ))}
      <text x={x + w} y={y + 2} textAnchor="end" fontSize={22} fontWeight={800} fill="#92400e">
        {empty ? 'Pilih kejadian A' : `≈ ${fmtNum(Math.round(est), 0)} buah ${label}`}
      </text>
    </g>
  );
};
