import React from 'react';
import { EmpiricalPiece } from '../../devices/DeviceArt';
import { fmtNum, type ProbFormat } from '../../../math/fraction';
import { tallyLayout } from '../../../math/relatif';
import { OTHER_FORMATS, frText, type RelatifModel, type Row } from './model';

/* ============================================================================
 * Real-time frequency table: Kejadian · Turus · f · n · fᵣ = f/n (main value in
 * the global format, the other two smaller). Large sample spaces switch to a
 * compact multi-column grid without tally marks.
 * ========================================================================== */

const GREEN_BG = '#dcfce7';
const GREEN_LINE = '#16a34a';

/** Tally marks: groups of four bars crossed by a diagonal, "+…" past the cap. */
const Tally: React.FC<{ f: number; x: number; cy: number; h: number; maxGroups: number }> = ({ f, x, cy, h, maxGroups }) => {
  const { groups, overflow } = tallyLayout(f, maxGroups);
  const gw = h * 1.45;
  const gap = h * 0.36;
  const bar = gw / 4.6;
  return (
    <g stroke="#334155" strokeWidth={2.6} strokeLinecap="round">
      {groups.map((k, gi) => {
        const gx = x + gi * (gw + gap);
        return (
          <g key={gi}>
            {Array.from({ length: Math.min(4, k) }, (_, i) => (
              <line key={i} x1={gx + bar * (i + 0.7)} y1={cy - h / 2} x2={gx + bar * (i + 0.7)} y2={cy + h / 2} />
            ))}
            {k === 5 && <line x1={gx - 2} y1={cy + h * 0.36} x2={gx + bar * 4.4} y2={cy - h * 0.36} stroke="#e11d48" />}
          </g>
        );
      })}
      {overflow > 0 && (
        <text x={x + groups.length * (gw + gap) + 2} y={cy} dominantBaseline="middle" fontSize={17} fontWeight={800} fill="#64748b" stroke="none">
          +{fmtNum(overflow, 0)}
        </text>
      )}
    </g>
  );
};

const RowIcon: React.FC<{ row: Row; cx: number; cy: number; s: number }> = ({ row, cx, cy, s }) => {
  if (row.icon) return <EmpiricalPiece item={row.icon.item} up={row.icon.up} cx={cx} cy={cy} size={s} />;
  if (row.color) return <circle cx={cx} cy={cy} r={s * 0.32} fill={row.color} stroke="#ffffff" strokeWidth={2} />;
  return null;
};

export const FrequencyTable: React.FC<{ model: RelatifModel; fmt: ProbFormat; x: number; y: number; w: number; h: number }> = ({ model, fmt, x, y, w, h }) => {
  const rows = model.rows;
  if (rows.length > 8) return <CompactGrid model={model} fmt={fmt} x={x} y={y} w={w} h={h} />;
  const n = model.log.n;
  const cols = [0, 0.25, 0.53, 0.62, 0.71, 1].map((k) => x + w * k);
  const headH = 46;
  const rowH = Math.min(66, (h - headH - 10) / (rows.length + 1));
  const fs = Math.min(23, rowH * 0.48);
  const anyIcon = rows.some((r) => r.icon || r.color);
  const iconS = Math.min(rowH * 0.9, 54);
  const tallyH = Math.min(rowH * 0.5, 26);
  const maxGroups = Math.floor((cols[2] - cols[1] - 70) / (tallyH * 1.81));
  const yRow = (i: number) => y + headH + 6 + i * rowH;
  const cell = (r: { f: number }, ry: number) => {
    const main = frText(r.f, n, fmt);
    const others = OTHER_FORMATS[fmt].map((k) => frText(r.f, n, k)).join(' · ');
    return (
      <g>
        <text x={cols[4] + 16} y={ry} dominantBaseline="middle" fontSize={fs} fontWeight={800} fill="#1e1b4b">
          {main}
        </text>
        {n > 0 && (
          <text x={cols[4] + 16 + main.length * fs * 0.58 + 14} y={ry + 1} dominantBaseline="middle" fontSize={Math.min(16, fs * 0.75)} fontWeight={600} fill="#64748b">
            {others}
          </text>
        )}
      </g>
    );
  };
  return (
    <g>
      <rect x={x} y={y} width={w} height={headH} rx={14} fill="#f1f5f9" />
      {[
        ['Kejadian', 0],
        ['Turus', 1],
        ['f', 2],
        ['n', 3],
        ['fᵣ = f / n', 4],
      ].map(([t, i]) => (
        <text key={i} x={(i as number) >= 2 && (i as number) <= 3 ? (cols[i as number] + cols[(i as number) + 1]) / 2 : cols[i as number] + 16} y={y + headH / 2 + 1} textAnchor={(i as number) >= 2 && (i as number) <= 3 ? 'middle' : 'start'} dominantBaseline="middle" fontSize={19} fontWeight={800} fill="#475569" fontStyle={t === 'f' || t === 'n' ? 'italic' : undefined}>
          {t}
        </text>
      ))}
      {rows.map((r, i) => {
        const ry = yRow(i);
        const cy = ry + rowH / 2;
        return (
          <g key={r.key}>
            <rect x={x} y={ry + 2} width={w} height={rowH - 4} rx={12} fill={r.inA ? GREEN_BG : i % 2 ? '#f8fafc' : '#ffffff'} stroke={r.inA ? GREEN_LINE : 'none'} strokeWidth={r.inA ? 1.5 : 0} strokeOpacity={0.5} />
            {anyIcon && <RowIcon row={r} cx={cols[0] + 16 + iconS / 2} cy={cy} s={iconS} />}
            <text x={cols[0] + 16 + (anyIcon ? iconS + 10 : 0)} y={cy + 1} dominantBaseline="middle" fontSize={fs} fontWeight={800} fill={r.inA ? '#14532d' : '#0f172a'}>
              {r.label}
            </text>
            <Tally f={r.f} x={cols[1] + 16} cy={cy} h={tallyH} maxGroups={maxGroups} />
            <text x={(cols[2] + cols[3]) / 2} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize={fs + 1} fontWeight={800} fill="#0f172a">
              {fmtNum(r.f, 0)}
            </text>
            <text x={(cols[3] + cols[4]) / 2} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize={fs * 0.85} fontWeight={600} fill="#64748b">
              {fmtNum(n, 0)}
            </text>
            {cell(r, cy + 1)}
          </g>
        );
      })}
      {/* total */}
      {(() => {
        const ry = yRow(rows.length);
        const cy = ry + rowH / 2 + 1;
        return (
          <g>
            <line x1={x} y1={ry + 1} x2={x + w} y2={ry + 1} stroke="#94a3b8" strokeWidth={2} />
            <text x={cols[0] + 16} y={cy} dominantBaseline="middle" fontSize={fs} fontWeight={800} fill="#334155">
              Jumlah
            </text>
            <text x={cols[1] + 16} y={cy} dominantBaseline="middle" fontSize={Math.min(17, fs)} fontWeight={600} fill="#94a3b8">
              (satu turus = satu percobaan)
            </text>
            <text x={(cols[2] + cols[3]) / 2} y={cy} textAnchor="middle" dominantBaseline="middle" fontSize={fs + 1} fontWeight={800} fill="#334155">
              {fmtNum(n, 0)}
            </text>
            <text x={(cols[3] + cols[4]) / 2} y={cy} textAnchor="middle" dominantBaseline="middle" fontSize={fs * 0.85} fontWeight={600} fill="#64748b">
              {fmtNum(n, 0)}
            </text>
            <text x={cols[4] + 16} y={cy} dominantBaseline="middle" fontSize={fs} fontWeight={800} fill="#334155">
              {n > 0 ? (fmt === 'persen' ? '100%' : fmt === 'pecahan' ? `${n}/${n} = 1` : '1') : '–'}
            </text>
          </g>
        );
      })()}
    </g>
  );
};

/** Many sample points: columns of (titik sampel, f, fᵣ) without tally marks. */
const CompactGrid: React.FC<{ model: RelatifModel; fmt: ProbFormat; x: number; y: number; w: number; h: number }> = ({ model, fmt, x, y, w, h }) => {
  const rows = model.rows;
  const n = model.log.n;
  const ncol = rows.length <= 16 ? 2 : rows.length <= 27 ? 3 : 4;
  const per = Math.ceil(rows.length / ncol);
  const gapX = 16;
  const cw = (w - gapX * (ncol - 1)) / ncol;
  const headH = 36;
  const footH = 40;
  const rowH = Math.min(46, (h - headH - footH - 8) / per);
  const fs = Math.min(20, rowH * 0.62);
  return (
    <g>
      {Array.from({ length: ncol }, (_, c) => {
        const cx = x + c * (cw + gapX);
        return (
          <g key={c}>
            <rect x={cx} y={y} width={cw} height={headH} rx={12} fill="#f1f5f9" />
            <text x={cx + 12} y={y + headH / 2 + 1} dominantBaseline="middle" fontSize={16} fontWeight={800} fill="#475569">
              Titik sampel
            </text>
            <text x={cx + cw * 0.56} y={y + headH / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={16} fontWeight={800} fontStyle="italic" fill="#475569">
              f
            </text>
            <text x={cx + cw - 12} y={y + headH / 2 + 1} textAnchor="end" dominantBaseline="middle" fontSize={16} fontWeight={800} fill="#475569">
              fᵣ
            </text>
            {rows.slice(c * per, (c + 1) * per).map((r, i) => {
              const ry = y + headH + 4 + i * rowH;
              const cy = ry + rowH / 2 + 1;
              return (
                <g key={r.key}>
                  <rect x={cx} y={ry + 1} width={cw} height={rowH - 2} rx={9} fill={r.inA ? GREEN_BG : i % 2 ? '#f8fafc' : '#ffffff'} />
                  {r.color && <circle cx={cx + 16} cy={cy - 1} r={fs * 0.38} fill={r.color} />}
                  <text x={cx + (r.color ? 30 : 12)} y={cy} dominantBaseline="middle" fontSize={fs} fontWeight={800} fill={r.inA ? '#14532d' : '#0f172a'}>
                    {r.label}
                  </text>
                  <text x={cx + cw * 0.56} y={cy} textAnchor="middle" dominantBaseline="middle" fontSize={fs} fontWeight={800} fill="#0f172a">
                    {fmtNum(r.f, 0)}
                  </text>
                  <text x={cx + cw - 12} y={cy} textAnchor="end" dominantBaseline="middle" fontSize={fs * 0.92} fontWeight={700} fill="#1e1b4b">
                    {frText(r.f, n, fmt)}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
      <rect x={x} y={y + h - footH} width={w} height={footH} rx={12} fill="#eef2ff" />
      <text x={x + w / 2} y={y + h - footH / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={18} fontWeight={700} fill="#3730a3">
        Σf = n = {fmtNum(n, 0)} · Σfᵣ = {n > 0 ? (fmt === 'persen' ? '100%' : '1') : '–'} · hijau = anggota A · turus disembunyikan (titik sampel banyak)
      </text>
    </g>
  );
};
