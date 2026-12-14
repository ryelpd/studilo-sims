import React from 'react';
import { SheetItem, sheetAspect } from '../../canvas/art';
import { Card } from '../../canvas/Card';
import { useWorldDrag } from '../../canvas/Stage';
import { COMPARE, DANGER_DOSE, MIX_WEEKS, THERAPEUTIC, WEEKS, comparePoint, compareSeries, type UseMode } from '../../../science/dampak';
import { setDampak } from '../../../store/dampakStore';
import { Cursor, XTicks, YGrid, fx, fy, pathOf, type Frame } from './charts';

/* ============================================================================
 * Komparator Dosis & Risiko: Penggunaan Terkontrol Medis vs Penyalahgunaan
 * Tanpa Pengawasan — generated vignettes (m3-komparator) + vector curves.
 * ========================================================================== */

const SIDES: Array<{ mode: UseMode; x: number; art: [string, string]; captions: [string, string] }> = [
  { mode: 'medis', x: 24, art: ['dokter', 'apotek'], captions: ['Diperiksa & diberi resep dokter', 'Obat berlabel, dosis & jadwal jelas'] },
  { mode: 'tanpa', x: 812, art: ['pil', 'campur'], captions: ['Pil tanpa label, sumber ilegal', 'Dicampur zat lain — efek berlipat'] },
];
const CARD_W = 764;
const CARD_H = 528;

const Check: React.FC<{ x: number; y: number; good: boolean }> = ({ x, y, good }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={13} fill={good ? '#ccfbf1' : '#fee2e2'} stroke={good ? '#0d9488' : '#dc2626'} strokeWidth={2} />
    {good ? <path d="M-6 0 L-1.5 5 L6.5 -5" fill="none" stroke="#0d9488" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /> : <path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#dc2626" strokeWidth={3} strokeLinecap="round" />}
  </g>
);

const SideCard: React.FC<{ side: (typeof SIDES)[number] }> = ({ side }) => {
  const c = COMPARE[side.mode];
  const good = side.mode === 'medis';
  const vw = (CARD_W - 56 - 24) / 2;
  const vh = vw * sheetAspect('m3-komparator', side.art[0]);
  const y0 = 16 + 96;
  return (
    <g>
      <Card x={side.x} y={16} w={CARD_W} h={CARD_H} title={c.label} subtitle={good ? 'Obat keras/psikotropika dengan resep & pengawasan dokter' : 'Tanpa resep, tanpa pengawasan'} accent={c.color} />
      {side.art.map((id, i) => {
        const x = side.x + 28 + i * (vw + 24);
        return (
          <g key={id}>
            <SheetItem set="m3-komparator" id={id} cx={x + vw / 2} cy={y0 + vh / 2} size={vw} />
            <text x={x + vw / 2} y={y0 + vh + 26} textAnchor="middle" fontSize={16} fontWeight={700} fill="#475569">
              {side.captions[i]}
            </text>
          </g>
        );
      })}
      {c.points.map((p, i) => {
        const x = side.x + 28 + (i % 2) * (vw + 24);
        const y = y0 + vh + 66 + Math.floor(i / 2) * 64;
        return (
          <g key={p.title}>
            <Check x={x + 13} y={y + 2} good={good} />
            <text x={x + 36} y={y + 8} fontSize={18} fontWeight={800} fill="#0f172a">
              {p.title}
            </text>
            <text x={x + 36} y={y + 31} fontSize={15} fontWeight={600} fill="#64748b">
              {p.short}
            </text>
          </g>
        );
      })}
    </g>
  );
};

const CH = { x: 24, y: 560, w: 1552, h: 424 };

export const Comparator: React.FC<{ week: number }> = ({ week }) => {
  const fd: Frame = { x: CH.x + 84, y: CH.y + 140, w: 640, h: 210, x0: 0, x1: WEEKS, y0: 0, y1: 6 };
  const fr: Frame = { x: CH.x + 870, y: CH.y + 140, w: 640, h: 210, x0: 0, x1: WEEKS, y0: 0, y1: 1 };
  const dragD = useWorldDrag((p) => setDampak({ week: Math.round(Math.min(WEEKS, Math.max(0, ((p.x - fd.x) / fd.w) * WEEKS)) * 2) / 2, playing: false }));
  const dragR = useWorldDrag((p) => setDampak({ week: Math.round(Math.min(WEEKS, Math.max(0, ((p.x - fr.x) / fr.w) * WEEKS)) * 2) / 2, playing: false }));
  const med = compareSeries('medis');
  const mis = compareSeries('tanpa');
  const ticks = [0, 2, 4, 6, 8, 10, 12].map((v) => ({ v, label: `${v}` }));
  const pm = comparePoint('medis', week);
  const pt = comparePoint('tanpa', week);
  return (
    <g>
      {SIDES.map((s) => (
        <SideCard key={s.mode} side={s} />
      ))}
      <Card {...CH} title="Kurva Dosis & Risiko" subtitle="Minggu ke-0 sampai 12 — geser grafik untuk memilih minggu" accent="#0f172a" />

      {/* dose chart */}
      <text x={fd.x} y={fd.y - 22} fontSize={18} fontWeight={800} fill="#334155">
        Dosis (× dosis resep)
      </text>
      <rect x={fd.x} y={fy(fd, THERAPEUTIC.hi)} width={fd.w} height={fy(fd, THERAPEUTIC.lo) - fy(fd, THERAPEUTIC.hi)} fill="#ccfbf1" opacity={0.8} />
      <rect x={fd.x} y={fy(fd, fd.y1)} width={fd.w} height={fy(fd, DANGER_DOSE) - fy(fd, fd.y1)} fill="#fee2e2" opacity={0.8} />
      <YGrid f={fd} ticks={[0, 1, 2, 3, 4, 5, 6]} fmt={(v) => `${v}×`} />
      <text x={fd.x + fd.w - 8} y={fy(fd, THERAPEUTIC.lo) - 8} textAnchor="end" fontSize={14} fontWeight={800} fill="#0f766e">
        dosis terapi
      </text>
      <text x={fd.x + fd.w - 8} y={fy(fd, DANGER_DOSE) - 8} textAnchor="end" fontSize={14} fontWeight={800} fill="#b91c1c">
        zona risiko overdosis
      </text>
      {MIX_WEEKS.map((w) => (
        <text key={w} x={fx(fd, w)} y={fy(fd, comparePoint('tanpa', w).dose) - 12} textAnchor="middle" fontSize={13} fontWeight={800} fill="#b91c1c">
          campur
        </text>
      ))}
      <path d={pathOf(fd, med.map((p) => [p.week, p.dose]))} fill="none" stroke={COMPARE.medis.color} strokeWidth={4.5} strokeLinejoin="round" />
      <path d={pathOf(fd, mis.map((p) => [p.week, p.dose]))} fill="none" stroke={COMPARE.tanpa.color} strokeWidth={4.5} strokeLinejoin="round" />
      <XTicks f={fd} ticks={ticks} />
      <Cursor f={fd} v={week} />
      <circle cx={fx(fd, week)} cy={fy(fd, pm.dose)} r={7} fill="#fff" stroke={COMPARE.medis.color} strokeWidth={3.5} pointerEvents="none" />
      <circle cx={fx(fd, week)} cy={fy(fd, Math.min(fd.y1, pt.dose))} r={7} fill="#fff" stroke={COMPARE.tanpa.color} strokeWidth={3.5} pointerEvents="none" />
      <rect x={fd.x - 10} y={fd.y - 10} width={fd.w + 20} height={fd.h + 20} fill="transparent" style={{ cursor: 'ew-resize' }} {...dragD.handlers} />

      {/* risk chart */}
      <text x={fr.x} y={fr.y - 22} fontSize={18} fontWeight={800} fill="#334155">
        Risiko ketergantungan & toleransi
      </text>
      <YGrid f={fr} ticks={[0, 0.25, 0.5, 0.75, 1]} fmt={(v) => `${Math.round(v * 100)}%`} />
      <path d={pathOf(fr, med.map((p) => [p.week, p.tolerance]))} fill="none" stroke={COMPARE.medis.color} strokeWidth={3} strokeDasharray="8 6" />
      <path d={pathOf(fr, mis.map((p) => [p.week, p.tolerance]))} fill="none" stroke={COMPARE.tanpa.color} strokeWidth={3} strokeDasharray="8 6" />
      <path d={pathOf(fr, med.map((p) => [p.week, p.dependence]))} fill="none" stroke={COMPARE.medis.color} strokeWidth={4.5} />
      <path d={pathOf(fr, mis.map((p) => [p.week, p.dependence]))} fill="none" stroke={COMPARE.tanpa.color} strokeWidth={4.5} />
      <XTicks f={fr} ticks={ticks} />
      <Cursor f={fr} v={week} />
      <circle cx={fx(fr, week)} cy={fy(fr, pm.dependence)} r={7} fill="#fff" stroke={COMPARE.medis.color} strokeWidth={3.5} pointerEvents="none" />
      <circle cx={fx(fr, week)} cy={fy(fr, pt.dependence)} r={7} fill="#fff" stroke={COMPARE.tanpa.color} strokeWidth={3.5} pointerEvents="none" />
      <rect x={fr.x - 10} y={fr.y - 10} width={fr.w + 20} height={fr.h + 20} fill="transparent" style={{ cursor: 'ew-resize' }} {...dragR.handlers} />

      {/* legend */}
      <g transform={`translate(${CH.x + 84} ${CH.y + CH.h - 22})`}>
        {[
          { c: COMPARE.medis.color, l: 'Terkontrol medis', dash: false },
          { c: COMPARE.tanpa.color, l: 'Tanpa pengawasan', dash: false },
          { c: '#64748b', l: 'Garis putus = toleransi', dash: true },
          { c: '#64748b', l: 'Garis tebal = risiko ketergantungan', dash: false },
        ].map((k, i) => (
          <g key={k.l} transform={`translate(${[0, 260, 520, 800][i]} 0)`}>
            <line x1={0} x2={30} y1={-5} y2={-5} stroke={k.c} strokeWidth={i < 2 ? 5 : 3} strokeDasharray={k.dash ? '7 5' : undefined} />
            <text x={40} y={0} fontSize={16} fontWeight={700} fill="#334155">
              {k.l}
            </text>
          </g>
        ))}
      </g>
    </g>
  );
};

export const fmtWeek = (w: number) => (Number.isInteger(w) ? String(w) : w.toFixed(1).replace('.', ','));
