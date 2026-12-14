import React from 'react';
import { IllustrationCard } from '../../canvas/parts';
import { ArtBase, ArtLayer, artMap, getManifest } from '../../canvas/art';
import { useWorldDrag } from '../../canvas/Stage';
import { CO2_RANGE, CO2_TEXT, type Compound, type UseItem } from '../../../data/senyawa';
import { co2Level, smoothstep, warmingC, wrapText } from '../../../math/senyawa';
import { setSenyawa } from '../../../store/senyawaStore';
import { Card, Heading } from './svgText';

/* ============================================================================
 * "Kartu Analisis Kegunaan": two sides per compound — uses for people and the
 * role / impact for the environment. For CO₂ the environment side is a small
 * cause–effect explorer: a layered landscape (balanced base + "too little"
 * and "too much" plates from Nano Banana 3) cross-fades with the CO₂ slider.
 * ========================================================================== */

const TEXT = 18;
const LH = 24;

const Bullets: React.FC<{ items: UseItem[]; x: number; y: number; w: number }> = ({ items, x, y, w }) => {
  let yy = y;
  return (
    <g pointerEvents="none">
      {items.map((it, i) => {
        const lines = wrapText(it.text, w - 34, TEXT);
        const y0 = yy;
        yy += lines.length * LH + 12;
        const good = it.tone === 'guna';
        return (
          <g key={i}>
            <circle cx={x + 11} cy={y0 - 6} r={11} fill={good ? '#dcfce7' : '#fef3c7'} stroke={good ? '#16a34a' : '#d97706'} strokeWidth={2} />
            <text x={x + 11} y={y0 - 0.5} fontSize={15} fontWeight={900} fill={good ? '#15803d' : '#b45309'} textAnchor="middle">
              {good ? '✓' : '!'}
            </text>
            <text x={x + 32} y={y0} fontSize={TEXT} fontWeight={500} fill="#1e293b">
              {lines.map((l, k) => (
                <tspan key={k} x={x + 32} dy={k === 0 ? 0 : LH}>
                  {l}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </g>
  );
};

export const ImpactCards: React.FC<{ c: Compound; x: number; y: number; w: number; h: number; co2ppm: number }> = ({ c, x, y, w, h, co2ppm }) => {
  const gap = 16;
  const cw = (w - gap) / 2;
  const illW = 300;
  const illH = 225;
  return (
    <g>
      {/* people */}
      <Card x={x} y={y} w={cw} h={h} />
      <Heading x={x + 24} y={y + 36} text="KEGUNAAN BAGI MANUSIA" color="#0369a1" dot="#0ea5e9" />
      <IllustrationCard id={c.illManusia} x={x + 18} y={y + 56} w={illW} h={illH} />
      <Bullets items={c.manusia} x={x + illW + 40} y={y + 82} w={cw - illW - 56} />

      {/* environment */}
      <Card x={x + cw + gap} y={y} w={cw} h={h} />
      <Heading x={x + cw + gap + 24} y={y + 36} text="PERAN & DAMPAK BAGI LINGKUNGAN" color="#15803d" dot="#22c55e" />
      {c.illLingkungan ? (
        <>
          <IllustrationCard id={c.illLingkungan} x={x + cw + gap + 18} y={y + 56} w={illW} h={illH} />
          <Bullets items={c.lingkungan} x={x + cw + gap + illW + 40} y={y + 82} w={cw - illW - 56} />
        </>
      ) : (
        <Co2Explorer x={x + cw + gap} y={y} w={cw} ppm={co2ppm} />
      )}
    </g>
  );
};

/* ------------------------------------------------------------ CO₂ card ---- */

const Co2Explorer: React.FC<{ x: number; y: number; w: number; ppm: number }> = ({ x, y, w, ppm }) => {
  const m = getManifest('senyawa-co2');
  const sx = x + 18;
  const sy = y + 50;
  const sw = 280;
  const level = co2Level(ppm);
  const info = CO2_TEXT[level];
  const tone = { good: '#15803d', warn: '#b45309', bad: '#b91c1c', info: '#0369a1' }[info.tone];
  const dT = warmingC(ppm);
  const a = m ? artMap(m, sx, sy, sw) : null;
  const sh = a ? m!.height * a.s : 158;
  const hot = smoothstep(330, 620, ppm);
  const cold = smoothstep(250, 165, ppm);
  const clip = 'snw-co2card-clip';

  // slider
  const tx0 = sx + 14;
  const tw = sw - 28;
  const ty = sy + sh + 48;
  const fx = (v: number) => tx0 + ((v - CO2_RANGE.min) / (CO2_RANGE.max - CO2_RANGE.min)) * tw;
  const drag = useWorldDrag((p) => {
    const v = CO2_RANGE.min + ((p.x - tx0) / tw) * (CO2_RANGE.max - CO2_RANGE.min);
    setSenyawa({ co2ppm: Math.round(Math.min(CO2_RANGE.max, Math.max(CO2_RANGE.min, v)) / 10) * 10 });
  });
  const hx = fx(ppm);
  const px = Math.min(tx0 + tw - 40, Math.max(tx0 + 36, hx));

  // right column
  const rx = x + sw + 44;
  const rw = w - sw - 64;
  const bar0 = rx;
  const barW = rw - 10;
  const fT = (v: number) => bar0 + ((Math.max(-4, Math.min(6, v)) + 4) / 10) * barW;
  const lines = info.lines.map((l) => wrapText(l, rw - 30, TEXT));

  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <rect x={sx} y={sy} width={sw} height={sh} rx={16} />
        </clipPath>
        <linearGradient id="snw-temp" x1="0" x2="1">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="0.4" stopColor="#22c55e" />
          <stop offset="0.62" stopColor="#facc15" />
          <stop offset="1" stopColor="#dc2626" />
        </linearGradient>
      </defs>
      <rect x={sx} y={sy} width={sw} height={sh} rx={16} fill="#fff" filter="url(#card-shadow)" />
      {a ? (
        <g clipPath={`url(#${clip})`} pointerEvents="none">
          <ArtBase a={a} />
          <ArtLayer a={a} id="rendah" opacity={cold} />
          <ArtLayer a={a} id="berlebih" opacity={hot} />
        </g>
      ) : (
        <rect x={sx} y={sy} width={sw} height={sh} rx={16} fill="#e2e8f0" />
      )}
      <rect x={sx} y={sy} width={sw} height={sh} rx={16} fill="none" stroke="#e2e8f0" strokeWidth={2} />

      {/* slider */}
      <g {...drag.handlers} style={{ cursor: 'ew-resize' }}>
        <rect x={tx0 - 16} y={ty - 22} width={tw + 32} height={44} fill="transparent" />
        <rect x={tx0} y={ty - 5} width={tw} height={10} rx={5} fill="url(#snw-temp)" />
        {(
          [
            [CO2_RANGE.preindustri, '280', 'end', 6],
            [CO2_RANGE.sekarang, '420 kini', 'start', -6],
          ] as const
        ).map(([v, t, anchor, dx]) => (
          <g key={t} pointerEvents="none">
            <line x1={fx(v)} y1={ty + 8} x2={fx(v)} y2={ty + 16} stroke="#334155" strokeWidth={2} />
            <text x={fx(v) + dx} y={ty + 34} fontSize={18} fontWeight={700} fill="#334155" textAnchor={anchor}>
              {t}
            </text>
          </g>
        ))}
        <text x={tx0 + tw} y={ty + 34} fontSize={18} fontWeight={700} fill="#94a3b8" textAnchor="end" pointerEvents="none">
          ppm
        </text>
        <circle cx={hx} cy={ty} r={14} fill="#fff" stroke={tone} strokeWidth={4} filter="url(#soft-shadow)" />
        <g pointerEvents="none">
          <rect x={px - 50} y={ty - 48} width={100} height={28} rx={14} fill={tone} />
          <text x={px} y={ty - 28} fontSize={18} fontWeight={800} fill="#fff" textAnchor="middle">
            {ppm} ppm
          </text>
        </g>
      </g>

      {/* cause → effect */}
      <g pointerEvents="none">
        <text x={rx} y={y + 80} fontSize={22} fontWeight={800} fill={tone}>
          {info.title}
        </text>
        <text x={rx} y={y + 110} fontSize={18} fontWeight={600} fill="#334155">
          Perkiraan suhu bumi: {dT >= 0 ? '+' : '−'}
          {Math.abs(dT).toFixed(1).replace('.', ',')} °C
        </text>
        <rect x={bar0} y={y + 122} width={barW} height={12} rx={6} fill="url(#snw-temp)" />
        <line x1={fT(0)} y1={y + 117} x2={fT(0)} y2={y + 139} stroke="#0f172a" strokeWidth={1.5} strokeDasharray="3 3" />
        <path d={`M${fT(dT) - 8} ${y + 116} L${fT(dT) + 8} ${y + 116} L${fT(dT)} ${y + 128} Z`} fill="#0f172a" />
        <text x={bar0} y={y + 156} fontSize={18} fill="#64748b">
          dingin
        </text>
        <text x={bar0 + barW} y={y + 156} fontSize={18} fill="#64748b" textAnchor="end">
          panas
        </text>
        {(() => {
          let yy = y + 190;
          return lines.map((ls, i) => {
            const y0 = yy;
            yy += ls.length * LH + 10;
            return (
              <g key={i}>
                <circle cx={rx + 8} cy={y0 - 6} r={6} fill={tone} />
                <text x={rx + 24} y={y0} fontSize={TEXT} fontWeight={500} fill="#1e293b">
                  {ls.map((l, k) => (
                    <tspan key={k} x={rx + 24} dy={k === 0 ? 0 : LH}>
                      {l}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          });
        })()}
      </g>
    </g>
  );
};
