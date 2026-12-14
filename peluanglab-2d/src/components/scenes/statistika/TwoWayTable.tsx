import React from 'react';
import type { DsId, TwoWayDs } from '../../../data/statistika';
import { cellKey, openEditor, pickCell, setSel, toggleCol, toggleRow, type EventInfo } from '../../../store/statistikaStore';
import { twoWayTotals } from '../../../math/statistika';
import { fmtNum } from '../../../math/fraction';
import { CatIcon, GLOW, GLOW_FILL, INK, LINE, MUTED, Pencil, fitFont, tint } from './kit';

/* ============================================================================
 * Case 1 — two-way frequency table on the canvas. Click a cell → "baris dan
 * kolom" (irisan); click a row / column header → toggle it; ✎ or double-click
 * → edit the number in place.
 * ========================================================================== */

export const TwoWayTable: React.FC<{ ds: DsId; d: TwoWayDs; ev: EventInfo; x: number; y: number; w: number; bottom: number }> = ({ ds, d, ev, x, y, w, bottom }) => {
  const tot = twoWayTotals(d.cells);
  const nR = d.rows.length;
  const nC = d.cols.length;
  const w0 = 300;
  const wT = 150;
  const wc = (w - w0 - wT) / nC;
  const headH = 66;
  const rowH = Math.min(96, (bottom - y - headH) / (nR + 1));
  const colX = (j: number) => x + w0 + j * wc;
  const rowY = (i: number) => y + headH + i * rowH;
  const fsNum = Math.min(40, rowH * 0.44);
  const rowsSel = new Set(ev.rowIdx);
  const colsSel = new Set(ev.colIdx);
  const anySel = !ev.empty;
  const compact = rowH < 80;
  const ps = compact ? Math.min(32, rowH - 22) : 36;

  const edit = (i: number, j: number) => openEditor({ ds, key: cellKey(d.rows[i].id, d.cols[j].id), x: colX(j) + 10, y: rowY(i) + 8, w: wc - 20, h: rowH - 16 });

  return (
    <g>
      {/* header row */}
      <rect x={x} y={y} width={w} height={headH} rx={14} fill="#f1f5f9" />
      <text x={x + 18} y={y + headH / 2} dominantBaseline="middle" fontSize={21} fontWeight={800} fill={MUTED}>
        Moda \ Kedatangan
      </text>
      {d.cols.map((c, j) => {
        const on = colsSel.has(j);
        return (
          <g key={c.id} onClick={() => toggleCol(ds, c.id)} style={{ cursor: 'pointer' }}>
            <rect
              x={colX(j) + 4}
              y={y + 5}
              width={wc - 8}
              height={headH - 10}
              rx={12}
              fill={on ? tint(c.color, 0.82) : '#fff'}
              stroke={on ? c.color : LINE}
              strokeWidth={on ? 4 : 2}
            />
            <circle cx={colX(j) + 26} cy={y + headH / 2} r={8} fill={c.color} />
            <text x={colX(j) + wc / 2 + 10} y={y + headH / 2} textAnchor="middle" dominantBaseline="middle" fontSize={fitFont(c.label, 24, wc - 60)} fontWeight={800} fill={on ? c.color : INK}>
              {c.label}
            </text>
          </g>
        );
      })}
      <text x={x + w - wT / 2} y={y + headH / 2} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={800} fill={MUTED}>
        Jumlah
      </text>

      {/* data rows */}
      {d.rows.map((r, i) => {
        const on = rowsSel.has(i);
        const yy = rowY(i);
        const icon = Math.min(78, rowH - 12);
        return (
          <g key={r.id}>
            <line x1={x} x2={x + w} y1={yy + rowH} y2={yy + rowH} stroke={LINE} strokeWidth={2} />
            <g onClick={() => toggleRow(ds, r.id)} style={{ cursor: 'pointer' }}>
              <rect x={x + 2} y={yy + 5} width={w0 - 8} height={rowH - 10} rx={14} fill={on ? tint(r.color, 0.84) : '#fff'} stroke={on ? r.color : 'transparent'} strokeWidth={4} />
              <rect x={x + 2} y={yy + 12} width={8} height={rowH - 24} rx={4} fill={r.color} />
              <CatIcon cat={r} x={x + 18} y={yy + (rowH - icon) / 2} size={icon} />
              <text x={x + 26 + icon} y={yy + rowH / 2} dominantBaseline="middle" fontSize={fitFont(r.label, 24, w0 - icon - 40)} fontWeight={800} fill={INK}>
                {r.label}
              </text>
            </g>
            {d.cols.map((c, j) => {
              const inA = !!ev.mask?.[i]?.[j];
              const v = d.cells[i][j];
              const cx = colX(j);
              return (
                <g key={c.id}>
                  <g onClick={() => pickCell(ds, r.id, c.id)} onDoubleClick={() => edit(i, j)} style={{ cursor: 'pointer' }}>
                    <rect
                      x={cx + 6}
                      y={yy + 6}
                      width={wc - 12}
                      height={rowH - 12}
                      rx={14}
                      fill={inA ? GLOW_FILL : anySel ? '#fbfcfd' : '#fff'}
                      stroke={inA ? GLOW : LINE}
                      strokeWidth={inA ? 5 : 2}
                      filter={inA ? 'url(#stat-glow)' : undefined}
                    />
                    <text x={cx + (wc - (compact ? ps + 10 : 0)) / 2} y={yy + rowH / 2 + 2} textAnchor="middle" dominantBaseline="middle" fontSize={fsNum} fontWeight={800} fill={inA ? '#92400e' : anySel ? '#94a3b8' : INK}>
                      {fmtNum(v, 0)}
                    </text>
                  </g>
                  <g onClick={() => edit(i, j)} style={{ cursor: 'pointer' }}>
                    <title>Ubah angka</title>
                    <rect x={cx + wc - 14 - ps} y={compact ? yy + (rowH - ps) / 2 : yy + 12} width={ps} height={ps} rx={ps * 0.28} fill="#fff" stroke={LINE} strokeWidth={2} />
                    <Pencil x={cx + wc - 14 - ps / 2} y={compact ? yy + rowH / 2 : yy + 12 + ps / 2} s={ps * 0.6} />
                  </g>
                </g>
              );
            })}
            <g onClick={() => setSel(ds, { rows: [r.id], cols: [], mode: ev.mode })} style={{ cursor: 'pointer' }}>
              <rect x={x + w - wT + 8} y={yy + 8} width={wT - 16} height={rowH - 16} rx={12} fill="#f8fafc" />
              <text x={x + w - wT / 2} y={yy + rowH / 2 + 2} textAnchor="middle" dominantBaseline="middle" fontSize={fsNum * 0.85} fontWeight={700} fill={MUTED}>
                {fmtNum(tot.rowTot[i], 0)}
              </text>
            </g>
          </g>
        );
      })}

      {/* totals row */}
      {(() => {
        const yy = rowY(nR);
        return (
          <g>
            <rect x={x} y={yy + 4} width={w} height={rowH - 4} rx={14} fill="#f1f5f9" />
            <text x={x + 22} y={yy + rowH / 2 + 2} dominantBaseline="middle" fontSize={24} fontWeight={800} fill={MUTED}>
              Jumlah
            </text>
            {d.cols.map((c, j) => (
              <g key={c.id} onClick={() => setSel(ds, { rows: [], cols: [c.id], mode: ev.mode })} style={{ cursor: 'pointer' }}>
                <text x={colX(j) + wc / 2} y={yy + rowH / 2 + 2} textAnchor="middle" dominantBaseline="middle" fontSize={fsNum * 0.85} fontWeight={700} fill={c.color}>
                  {fmtNum(tot.colTot[j], 0)}
                </text>
              </g>
            ))}
            <rect x={x + w - wT + 8} y={yy + 10} width={wT - 16} height={rowH - 16} rx={12} fill={INK} />
            <text x={x + w - wT / 2} y={yy + rowH / 2 + 3} textAnchor="middle" dominantBaseline="middle" fontSize={fsNum * 0.8} fontWeight={800} fill="#fff">
              {fmtNum(tot.total, 0)}
            </text>
            {!compact && (
              <text x={x + w - wT / 2} y={yy - 4 + rowH + 22} textAnchor="middle" fontSize={17} fontWeight={700} fill={MUTED}>
                n(S)
              </text>
            )}
          </g>
        );
      })()}
    </g>
  );
};
