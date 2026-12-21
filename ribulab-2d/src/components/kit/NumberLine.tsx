import React from 'react';
import { formatNumber, ticks, type LineWindow } from '../../math/bilangan';
import { PaperSlip, TAPES } from './paper';

/* ============================================================================
 * Number line 0–1.000 printed on a long paper strip taped to the table.
 * The window decides the scale (100-an, 10-an, 1-an). Pins outside the window
 * show as arrows at the ends.
 * ========================================================================== */

export interface Pin {
  v: number;
  color: string;
  label?: string;
  id?: string;
}

export function lineX(w: LineWindow, v: number, x0: number, x1: number) {
  return x0 + ((v - w.from) / (w.to - w.from)) * (x1 - x0);
}

export const NumberLine: React.FC<{
  x: number;
  y: number;
  w: number;
  win: LineWindow;
  pins?: Pin[];
  tape?: string;
  height?: number;
  /** click on the line → value (snapped to the window's step / 1) */
  onPick?: (v: number) => void;
  highlight?: { from: number; to: number; color: string } | null;
}> = ({ x, y, w, win, pins = [], tape = TAPES.biru, height = 150, onPick, highlight }) => {
  const x0 = x + 50;
  const x1 = x + w - 50;
  const ly = y + height * 0.48;
  const ts = ticks(win);
  const minor = win.step === 100 ? 10 : win.step === 10 ? 1 : 0;
  const minorTicks: number[] = [];
  if (minor) for (let v = win.from; v <= win.to; v += win.step === 100 ? 50 : 5) if (v % win.step) minorTicks.push(v);
  return (
    <g>
      <PaperSlip x={x} y={y} w={w} h={height} tape={tape} tapeAt="sides" seed={7} />
      {highlight && (
        <rect x={lineX(win, Math.max(win.from, highlight.from), x0, x1)} y={ly - 16} width={Math.max(0, lineX(win, Math.min(win.to, highlight.to), x0, x1) - lineX(win, Math.max(win.from, highlight.from), x0, x1))} height={32} rx={6} fill={highlight.color} opacity={0.16} />
      )}
      <line x1={x0 - 22} y1={ly} x2={x1 + 22} y2={ly} stroke="#222120" strokeWidth={3.5} strokeLinecap="round" />
      <path d={`M ${x1 + 30} ${ly} l -12 -7 v 14 Z`} fill="#222120" />
      {minorTicks.map((v) => (
        <line key={`m${v}`} x1={lineX(win, v, x0, x1)} y1={ly - 7} x2={lineX(win, v, x0, x1)} y2={ly + 7} stroke="#78756f" strokeWidth={1.6} />
      ))}
      {ts.map((v, i) => {
        const tx = lineX(win, v, x0, x1);
        const major = win.step === 1 ? v % 10 === 0 : win.step === 10 ? v % 100 === 0 : true;
        const showLabel = win.step === 1 ? true : true;
        return (
          <g key={v}>
            <line x1={tx} y1={ly - (major ? 16 : 11)} x2={tx} y2={ly + (major ? 16 : 11)} stroke="#222120" strokeWidth={major ? 3 : 2} />
            {showLabel && (
              <text x={tx} y={ly + 38} textAnchor="middle" fontSize={win.step === 1 ? (i % 2 ? 15 : 17) : 18} fontWeight={major ? 800 : 600} fill={major ? '#222120' : '#5b5854'} style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(v)}
              </text>
            )}
          </g>
        );
      })}
      {onPick && (
        <rect
          x={x0 - 20}
          y={ly - 40}
          width={x1 - x0 + 40}
          height={80}
          fill="transparent"
          style={{ cursor: 'crosshair' }}
          onClick={(e) => {
            const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
            const pt = svg.createSVGPoint();
            pt.x = e.clientX;
            pt.y = e.clientY;
            const p = pt.matrixTransform((e.currentTarget as SVGGraphicsElement).getScreenCTM()!.inverse());
            const raw = win.from + ((p.x - x0) / (x1 - x0)) * (win.to - win.from);
            onPick(Math.max(win.from, Math.min(win.to, Math.round(raw))));
          }}
        />
      )}
      {pins.map((p, i) => {
        const inside = p.v >= win.from && p.v <= win.to;
        if (!inside) {
          const left = p.v < win.from;
          const ax = left ? x0 - 40 : x1 + 40;
          return (
            <g key={p.id ?? i} pointerEvents="none">
              <path d={left ? `M ${ax} ${ly - 46 - i * 4} l 14 -9 v 18 Z` : `M ${ax} ${ly - 46 - i * 4} l -14 -9 v 18 Z`} fill={p.color} />
              <text x={ax + (left ? 18 : -18)} y={ly - 46 - i * 4} textAnchor={left ? 'start' : 'end'} dominantBaseline="middle" fontSize={15} fontWeight={800} fill={p.color}>
                {formatNumber(p.v)}
              </text>
            </g>
          );
        }
        const px = lineX(win, p.v, x0, x1);
        const lift = 30 + (i % 2) * 26;
        return (
          <g key={p.id ?? i} pointerEvents="none" style={{ transition: 'transform 500ms cubic-bezier(.2,.8,.2,1)' }}>
            <line x1={px} y1={ly - lift + 10} x2={px} y2={ly - 2} stroke={p.color} strokeWidth={3} />
            <circle cx={px} cy={ly} r={6} fill={p.color} stroke="#fff" strokeWidth={2} />
            <rect x={px - 30} y={ly - lift - 20} width={60} height={28} rx={6} fill={p.color} />
            <text x={px} y={ly - lift - 6} textAnchor="middle" dominantBaseline="middle" fontSize={17} fontWeight={800} fill="#fff" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {p.label ?? formatNumber(p.v)}
            </text>
          </g>
        );
      })}
    </g>
  );
};
