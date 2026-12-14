import React from 'react';
import { Particle } from '../../canvas/parts';
import { TISSUE } from '../../../theme';
import { Box, FONT, INK, MUTED, clamp01, hash, lerp, smooth } from './common';

/* ============================================================================
 * Modul 4A — animated vector "mechanism" strips drawn under each split-view
 * card. Each takes a content box, the animation time t (s) and the severity
 * of the disorder (0 = healthy, 1 = full disease).
 * ========================================================================== */

const WALL = '#f9a8b8';
const WALL_LINE = '#be185d';
const LUMEN = '#fff7f8';
const MUCUS = '#facc15';
const MUCUS_LINE = '#a16207';

/* ------------------------------------------------------------------ tube */

export interface TubeOpts {
  /** fraction of the lumen lost at mid-length (smooth-muscle squeeze) */
  narrow?: number;
  /** wall swelling 0..1 */
  swell?: number;
  /** mucus blobs 0..1 */
  mucus?: number;
  /** cilia health 0..1 (undefined = not drawn) */
  cilia?: number;
  /** wheeze squiggles 0..1 */
  wheeze?: number;
  /** tumour size 0..1 */
  tumor?: number;
  /** draw smooth-muscle bands (asma) */
  muscle?: boolean;
  /** relative airflow 0..1 (sets particle count / speed) */
  flow: number;
}

/** Longitudinal airway section with airflow (asma, bronkitis, kanker). */
export const TubeStrip: React.FC<{ box: Box; t: number; o: TubeOpts }> = ({ box, t, o }) => {
  const narrow = o.narrow ?? 0;
  const swell = o.swell ?? 0;
  const mucus = o.mucus ?? 0;
  const tumor = o.tumor ?? 0;
  const x0 = box.x + 50;
  const x1 = box.x + box.w - 120;
  const L = x1 - x0;
  const cy = box.y + box.h / 2 + 6;
  const r0 = 58;
  const wall0 = 22;
  const xt = x0 + L * 0.56;

  const bump = (x: number) => {
    const n = clamp01((x - x0) / L);
    const s = Math.sin(Math.PI * clamp01((n - 0.06) / 0.88));
    return s * s;
  };
  const rr = (x: number) => r0 * (1 - narrow * bump(x)) - swell * 14 * bump(x);
  const wallT = (x: number) => wall0 + swell * 16 * bump(x) + narrow * 8 * bump(x);
  const tumorBump = (x: number) => tumor * r0 * 1.55 * Math.exp(-(((x - xt) / 62) ** 2));
  const yTop = (x: number) => cy - rr(x);
  const yBot = (x: number) => cy + rr(x) - tumorBump(x);

  const N = 44;
  const xs = Array.from({ length: N + 1 }, (_, i) => x0 + (L * i) / N);
  const topWall = `M${xs.map((x) => `${x} ${yTop(x)}`).join(' L')} L${[...xs].reverse().map((x) => `${x} ${yTop(x) - wallT(x)}`).join(' L')} Z`;
  const botWall = `M${xs.map((x) => `${x} ${cy + rr(x)}`).join(' L')} L${[...xs].reverse().map((x) => `${x} ${cy + rr(x) + wallT(x)}`).join(' L')} Z`;
  const lumen = `M${xs.map((x) => `${x} ${yTop(x)}`).join(' L')} L${[...xs].reverse().map((x) => `${x} ${cy + rr(x)}`).join(' L')} Z`;

  // airflow particles
  const nP = 16;
  const speed = 70 + 90 * o.flow;
  const parts: React.ReactNode[] = [];
  for (let i = 0; i < nP; i++) {
    const x = x0 + ((((i / nP) * L + t * speed + hash(i, 3) * 30) % L) + L) % L;
    const top = yTop(x) + 12;
    const bot = yBot(x) - 12;
    if (bot - top < 6) continue;
    // past a tumour only a share of the air gets through
    if (tumor > 0 && x > xt && hash(i, 7) > o.flow) continue;
    if (narrow > 0 && hash(i, 9) > 0.35 + 0.65 * o.flow) continue;
    const y = lerp(top, bot, hash(i, 1));
    parts.push(<Particle key={i} kind="o2" x={x} y={y} r={7} />);
  }

  // mucus blobs on the inner wall
  const blobs: React.ReactNode[] = [];
  if (mucus > 0.01) {
    for (let i = 0; i < 9; i++) {
      const x = x0 + L * (0.1 + 0.8 * (i / 8)) + (hash(i, 5) - 0.5) * 30;
      const r = mucus * (10 + 10 * hash(i, 6)) * (0.5 + 0.5 * bump(x));
      const top = i % 2 === 0;
      const y = top ? yTop(x) + r * 0.55 : cy + rr(x) - r * 0.55;
      blobs.push(<ellipse key={i} cx={x} cy={y} rx={r * 1.5} ry={r} fill={MUCUS} fillOpacity={0.9} stroke={MUCUS_LINE} strokeWidth={2} />);
      if (i % 3 === 0) blobs.push(<Particle key={`d${i}`} kind="dust" x={x + r * 0.4} y={y} r={7} />);
    }
  }

  // cilia along both inner walls
  const cilia: React.ReactNode[] = [];
  if (o.cilia !== undefined) {
    const n = 40;
    for (let i = 0; i < n; i++) {
      if (hash(i, 11) > 0.15 + 0.85 * o.cilia) continue;
      const x = x0 + 10 + ((L - 20) * i) / (n - 1);
      const beat = Math.sin(t * 9 * (0.3 + 0.7 * o.cilia) - i * 0.6) * 0.7 * o.cilia;
      const len = 13;
      const ytT = yTop(x);
      const ytB = cy + rr(x);
      cilia.push(<line key={`a${i}`} x1={x} y1={ytT} x2={x + Math.sin(beat - 0.4) * len} y2={ytT + Math.cos(beat - 0.4) * len} stroke={WALL_LINE} strokeWidth={2} strokeLinecap="round" />);
      cilia.push(<line key={`b${i}`} x1={x} y1={ytB} x2={x + Math.sin(beat - 0.4) * len} y2={ytB - Math.cos(beat - 0.4) * len} stroke={WALL_LINE} strokeWidth={2} strokeLinecap="round" />);
    }
  }

  // smooth-muscle bands
  const muscle: React.ReactNode[] = [];
  if (o.muscle) {
    for (let i = 0; i < 9; i++) {
      const x = x0 + L * (0.08 + 0.84 * (i / 8));
      const w = 8 + 8 * narrow * bump(x);
      const top = yTop(x);
      const bot = cy + rr(x);
      muscle.push(<rect key={`t${i}`} x={x - w / 2} y={top - wallT(x) + 3} width={w} height={wallT(x) - 6} rx={w / 2} fill={TISSUE.muscle} opacity={0.4 + 0.5 * narrow} />);
      muscle.push(<rect key={`b${i}`} x={x - w / 2} y={bot + 3} width={w} height={wallT(x) - 6} rx={w / 2} fill={TISSUE.muscle} opacity={0.4 + 0.5 * narrow} />);
    }
  }

  // squeeze arrows (asma)
  const squeeze = narrow > 0.15 && o.muscle;
  const xm = x0 + L / 2;

  // tumour cells
  const tumorCells: React.ReactNode[] = [];
  if (tumor > 0.02) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.05 + 0.9 * hash(i, 13));
      const d = tumor * (20 + 46 * hash(i, 14));
      const x = xt + Math.cos(a) * d * 1.25 - d * 0.1;
      const y = cy + r0 - Math.sin(a) * d * 1.15 + 6;
      const pulse = 1 + 0.08 * Math.sin(t * 2.4 + i);
      const r = tumor * (12 + 9 * hash(i, 15)) * pulse;
      tumorCells.push(<circle key={i} cx={x} cy={y} r={r} fill={i % 3 === 0 ? '#5b21b6' : '#7c3aed'} stroke="#2e1065" strokeWidth={2} />);
      tumorCells.push(<circle key={`n${i}`} cx={x + r * 0.15} cy={y - r * 0.1} r={r * 0.38} fill="#2e1065" opacity={0.7} />);
    }
  }

  return (
    <g pointerEvents="none">
      <path d={lumen} fill={LUMEN} />
      {parts}
      <path d={topWall} fill={WALL} stroke={WALL_LINE} strokeWidth={2.5} strokeLinejoin="round" />
      <path d={botWall} fill={WALL} stroke={WALL_LINE} strokeWidth={2.5} strokeLinejoin="round" />
      {muscle}
      {cilia}
      {blobs}
      {tumorCells}
      {squeeze && (
        <g opacity={clamp01((narrow - 0.15) * 2)}>
          {[-1, 1].map((s) => {
            const y = s < 0 ? yTop(xm) - wallT(xm) - 34 : cy + rr(xm) + wallT(xm) + 34;
            const k = Math.sin(t * 5) * 3;
            return (
              <path
                key={s}
                d={`M${xm - 9} ${y - s * k} l9 ${s * 14} l9 ${-s * 14} M${xm} ${y - s * k - s * 20} v${s * 18}`}
                fill="none"
                stroke={TISSUE.muscle}
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}
        </g>
      )}
      {/* in / out arrows */}
      <path d={`M${box.x + 4} ${cy} h34`} stroke={MUTED} strokeWidth={4} strokeLinecap="round" />
      <path d={`M${box.x + 30} ${cy - 9} l10 9 l-10 9`} fill="none" stroke={MUTED} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <text x={box.x + 4} y={cy - 22} fontSize={16} fontWeight={700} fill={MUTED}>
        udara
      </text>
      {(o.wheeze ?? 0) > 0.05 ? (
        <g opacity={clamp01(o.wheeze ?? 0)}>
          {[0, 1, 2].map((i) => {
            const ph = (t * 1.6 + i / 3) % 1;
            const x = x1 + 10 + ph * 70;
            const hh = 18 + 26 * ph;
            const d = Array.from({ length: 11 }, (_, j) => {
              const yy = cy - hh + (j / 10) * hh * 2;
              const bow = Math.sin((j / 10) * Math.PI) * 14;
              return `${j === 0 ? 'M' : 'L'}${x + bow + Math.sin(j * 2.1 + t * 18) * 3} ${yy}`;
            }).join(' ');
            return <path key={i} d={d} fill="none" stroke="#e11d48" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" opacity={1 - ph} />;
          })}
          <text x={x1 + 60} y={cy + 66} fontSize={FONT} fontWeight={800} fill="#e11d48" textAnchor="middle">
            mengi!
          </text>
        </g>
      ) : (
        <g>
          <path d={`M${x1 + 14} ${cy} h60`} stroke={o.flow > 0.8 ? '#0284c7' : MUTED} strokeWidth={4 + 4 * o.flow} strokeLinecap="round" opacity={0.35 + 0.65 * o.flow} />
          <path d={`M${x1 + 64} ${cy - 12} l14 12 l-14 12`} fill="none" stroke={o.flow > 0.8 ? '#0284c7' : MUTED} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" opacity={0.35 + 0.65 * o.flow} />
          <text x={x1 + 50} y={cy + 44} fontSize={16} fontWeight={700} fill={MUTED} textAnchor="middle">
            {o.flow > 0.8 ? 'lancar' : 'terhambat'}
          </text>
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------- emfisema */

/** Many small alveoli (large surface) vs few big sacs with broken walls. */
export const EmfisemaStrip: React.FC<{ box: Box; t: number; sev: number }> = ({ box, t, sev }) => {
  const k = smooth(sev);
  const area = 100 - 65 * k;
  const dx = box.x + 10;
  const dw = box.w - 200;
  const cyA = box.y + box.h / 2;
  const small: Array<[number, number]> = [];
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 7; col++) small.push([dx + 40 + col * 66 + (row % 2) * 33, cyA - 64 + row * 62]);
  const big: Array<[number, number, number]> = [
    [dx + 110, cyA, 92],
    [dx + 300, cyA - 6, 100],
    [dx + 448, cyA + 10, 52],
  ];
  const o2dots = (cx: number, cy: number, r: number, i: number) => {
    const ph = (t * 0.7 + hash(i, 2)) % 1;
    const a = hash(i, 4) * Math.PI * 2;
    return <Particle key={`o${i}`} kind="o2" x={cx + Math.cos(a) * r * ph} y={cy + Math.sin(a) * r * ph} r={6} opacity={1 - ph * 0.6} />;
  };
  const mx = box.x + box.w - 150;
  return (
    <g pointerEvents="none">
      {/* capillary */}
      <path d={`M${dx} ${box.y + box.h - 8} C ${dx + 150} ${box.y + box.h - 30}, ${dx + 330} ${box.y + box.h + 4}, ${dx + dw} ${box.y + box.h - 14}`} fill="none" stroke={TISSUE.arterial} strokeWidth={6} opacity={0.55} strokeLinecap="round" />
      <g opacity={1 - k}>
        {small.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={31} fill="#fde2e4" stroke={WALL_LINE} strokeWidth={3} />
            {o2dots(x, y, 26, i)}
          </g>
        ))}
      </g>
      <g opacity={k}>
        {big.map(([x, y, r], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={r} fill="#fde2e4" stroke={WALL_LINE} strokeWidth={3} />
            {Array.from({ length: 5 }, (_, j) => {
              const a = (j / 5) * Math.PI * 2 + i;
              const l = 14 + 12 * hash(j, i);
              return <line key={j} x1={x + Math.cos(a) * r} y1={y + Math.sin(a) * r} x2={x + Math.cos(a) * (r - l)} y2={y + Math.sin(a) * (r - l)} stroke={WALL_LINE} strokeWidth={3} strokeLinecap="round" />;
            })}
            {o2dots(x, y, r - 6, 100 + i)}
          </g>
        ))}
      </g>
      {/* surface meter */}
      <text x={mx + 60} y={box.y + 22} fontSize={16} fontWeight={700} fill={MUTED} textAnchor="middle">
        Luas permukaan
      </text>
      <text x={mx + 60} y={box.y + 42} fontSize={16} fontWeight={700} fill={MUTED} textAnchor="middle">
        difusi
      </text>
      <rect x={mx + 38} y={box.y + 56} width={44} height={120} rx={12} fill="#e2e8f0" />
      <rect x={mx + 38} y={box.y + 56 + 120 * (1 - area / 100)} width={44} height={120 * (area / 100)} rx={12} fill={area > 80 ? '#16a34a' : '#7c3aed'} />
      <text x={mx + 60} y={box.y + 204} fontSize={26} fontWeight={800} fill={INK} textAnchor="middle">
        {Math.round(area)}%
      </text>
    </g>
  );
};

/* ------------------------------------------------------------- pneumonia */

/** Alveoli above a capillary; fluid blocks O₂ before it reaches the blood. */
export const PneumoniaStrip: React.FC<{ box: Box; t: number; sev: number }> = ({ box, t, sev }) => {
  const k = smooth(sev);
  const r = 58;
  const cyA = box.y + 66;
  const capY = box.y + box.h - 30;
  const centers = [0, 1, 2, 3].map((i) => box.x + 90 + i * 172);
  const fillH = k * 0.78 * 2 * r; // fluid height in each alveolus
  const surf = (cx: number, i: number) => cyA + r - fillH + Math.sin(t * 2 + i + cx * 0.02) * 3 * k;
  return (
    <g pointerEvents="none">
      <defs>
        {centers.map((cx, i) => (
          <clipPath key={i} id={`pn-clip-${Math.round(box.x)}-${i}`}>
            <circle cx={cx} cy={cyA} r={r - 2} />
          </clipPath>
        ))}
      </defs>
      {/* capillary */}
      <rect x={box.x} y={capY - 20} width={box.w} height={40} rx={20} fill="#fecaca" stroke={TISSUE.arterial} strokeWidth={3} />
      {Array.from({ length: 7 }, (_, i) => {
        const x = box.x + 20 + ((((i / 7) * (box.w - 40) + t * 50) % (box.w - 40)) + (box.w - 40)) % (box.w - 40);
        const oxy = clamp01((x - box.x) / box.w) * (1 - 0.7 * k);
        return (
          <g key={i}>
            <ellipse cx={x} cy={capY} rx={18} ry={12} fill={oxy > 0.45 ? '#dc2626' : lerpRed(oxy)} stroke="#7f1d1d" strokeWidth={2} />
          </g>
        );
      })}
      {centers.map((cx, i) => {
        const id = `pn-clip-${Math.round(box.x)}-${i}`;
        const s = surf(cx, i);
        return (
          <g key={i}>
            <line x1={cx} y1={cyA + r} x2={cx} y2={capY - 20} stroke={WALL_LINE} strokeWidth={3} />
            <circle cx={cx} cy={cyA} r={r} fill="#fff1f3" stroke={WALL_LINE} strokeWidth={3 + 2 * k} />
            {k > 0.01 && (
              <g clipPath={`url(#${id})`}>
                <path d={`M${cx - r} ${s} Q ${cx - r / 2} ${s - 5} ${cx} ${s} T ${cx + r} ${s} V ${cyA + r} H ${cx - r} Z`} fill="#fde68a" stroke={MUCUS_LINE} strokeWidth={2} />
                {Array.from({ length: 4 }, (_, j) => {
                  const ph = (t * 0.5 + hash(j, i)) % 1;
                  const by = lerp(cyA + r - 6, s + 6, ph);
                  return <circle key={j} cx={cx - 30 + 20 * j} cy={by} r={3 + 2 * hash(j, i + 9)} fill="none" stroke={MUCUS_LINE} strokeWidth={1.5} opacity={k * (1 - ph)} />;
                })}
                {/* diplococci & white blood cell */}
                {k > 0.3 &&
                  Array.from({ length: 3 }, (_, j) => {
                    const bx = cx - 26 + j * 24;
                    const by = cyA + r - fillH * 0.35 + (j % 2) * 10;
                    return (
                      <g key={`b${j}`} opacity={clamp01((k - 0.3) * 2)}>
                        <ellipse cx={bx - 4} cy={by} rx={4.5} ry={6} fill="#65a30d" />
                        <ellipse cx={bx + 5} cy={by} rx={4.5} ry={6} fill="#65a30d" />
                      </g>
                    );
                  })}
                {k > 0.5 && <circle cx={cx + 22} cy={cyA + r - 18} r={11} fill="#f8fafc" stroke="#7c3aed" strokeWidth={2} />}
              </g>
            )}
            {/* O₂ diffusing down toward the blood */}
            {[0, 1].map((j) => {
              const ph = (t * 0.55 + j * 0.5 + i * 0.13) % 1;
              const blocked = k > 0.05 && hash(i * 2 + j, 21) < 0.8 * k;
              const yStart = cyA - r + 18;
              const yStop = blocked ? s - 6 : capY;
              const y = lerp(yStart, capY, ph);
              if (y > yStop) return <Particle key={j} kind="o2" x={cx + (j ? 16 : -16)} y={yStop} r={7} opacity={1 - (y - yStop) / 60} />;
              return <Particle key={j} kind="o2" x={cx + (j ? 16 : -16)} y={y} r={7} />;
            })}
          </g>
        );
      })}
      <text x={box.x + box.w - 6} y={capY + 6} fontSize={15} fontWeight={700} fill="#7f1d1d" textAnchor="end">
        kapiler
      </text>
    </g>
  );
};

function lerpRed(t: number): string {
  // dark (O₂-poor) → bright red
  const a = [127, 29, 29];
  const b = [220, 38, 38];
  const k = clamp01(t / 0.45);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
}

/* ------------------------------------------------------------------- tbc */

const TUBERCLES: Array<{ fx: number; fy: number; r: number; at: number }> = [
  { fx: 0.18, fy: 0.42, r: 38, at: 0 },
  { fx: 0.45, fy: 0.3, r: 30, at: 0.15 },
  { fx: 0.62, fy: 0.66, r: 44, at: 0.3 },
  { fx: 0.85, fy: 0.38, r: 28, at: 0.45 },
  { fx: 0.32, fy: 0.75, r: 24, at: 0.55 },
];

/** Tissue of tiny alveoli where tubercles (granulomas) form and one turns into a cavity. */
export const TbcStrip: React.FC<{ box: Box; t: number; sev: number }> = ({ box, t, sev }) => {
  const tub = TUBERCLES.map((b) => ({
    x: box.x + 20 + b.fx * (box.w - 40),
    y: box.y + 10 + b.fy * (box.h - 20),
    r: b.r * smooth((sev - b.at) / 0.35),
  }));
  const cavity = smooth((sev - 0.75) / 0.25);
  const alv: React.ReactNode[] = [];
  const cols = 21;
  const rows = 6;
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const x = box.x + 22 + col * ((box.w - 44) / (cols - 1)) + (row % 2 ? 8 : -8);
      const y = box.y + 18 + row * ((box.h - 36) / (rows - 1));
      if (tub.some((b) => b.r > 0 && Math.hypot(x - b.x, y - b.y) < b.r + 10)) continue;
      alv.push(<circle key={`${row}-${col}`} cx={x} cy={y} r={14} fill="#fde2e4" stroke={WALL_LINE} strokeWidth={2} opacity={0.9} />);
    }
  return (
    <g pointerEvents="none">
      {alv}
      {tub.map((b, i) => {
        if (b.r < 2) return null;
        const isCav = i === 2 && cavity > 0;
        const ring = Math.max(6, Math.round(b.r / 3.2));
        return (
          <g key={i}>
            <circle cx={b.x} cy={b.y} r={b.r + 6} fill="#fef3c7" stroke="#b45309" strokeWidth={3} />
            {Array.from({ length: ring }, (_, j) => {
              const a = (j / ring) * Math.PI * 2 + t * 0.15;
              return <circle key={j} cx={b.x + Math.cos(a) * b.r} cy={b.y + Math.sin(a) * b.r} r={5.5} fill="#c4b5fd" stroke="#6d28d9" strokeWidth={1.5} />;
            })}
            {isCav ? (
              <circle cx={b.x} cy={b.y} r={b.r * 0.62 * cavity} fill="#7c2d12" opacity={0.85} />
            ) : (
              Array.from({ length: 5 }, (_, j) => {
                const a = hash(j, i) * Math.PI * 2;
                const d = b.r * 0.45 * hash(j, i + 3);
                const x = b.x + Math.cos(a) * d;
                const y = b.y + Math.sin(a) * d;
                const rot = hash(j, i + 7) * 180 + Math.sin(t * 2 + j) * 8;
                return <rect key={j} x={x - 7} y={y - 2.2} width={14} height={4.4} rx={2.2} fill="#e11d48" transform={`rotate(${rot} ${x} ${y})`} />;
              })
            )}
          </g>
        );
      })}
      {cavity > 0.3 && (
        <text x={tub[2].x} y={tub[2].y + 6} fontSize={15} fontWeight={800} fill="#ffffff" textAnchor="middle" opacity={cavity}>
          rongga
        </text>
      )}
    </g>
  );
};

/** % of tissue damaged in the TBC strip at severity sev. */
export const tbcDamage = (sev: number) => Math.round(38 * smooth(sev));
