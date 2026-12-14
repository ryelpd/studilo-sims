import React from 'react';
import { Card } from '../../canvas/Card';
import { SampleSpaceView, type MarkStyle } from '../../sample/SampleSpaceView';
import { useDevice } from '../../../store/deviceStore';
import { useUi } from '../../../store/uiStore';
import { pickPoint, useTeoretis } from '../../../store/teoretisStore';
import { buildEvent, deviceTitle, eventOutcomes, sampleSpace, type Outcome } from '../../../math/devices';
import { probText, type ProbFormat } from '../../../math/fraction';
import { compareEvents, ratioIsRounded, ratioText } from '../../../math/teoretis';
import { MathLine, probToks, textW } from './svgMath';

/* ============================================================================
 * Sub-Lab 2A — Komparator Peluang Teoretis (world 1600 × 1000).
 * Left: S with A (biru), B (oranye), A ∩ B (diagonal) marked. Right: P(A) and
 * P(B) in pecahan sederhana · desimal · persen, bars on a shared 0–1 axis,
 * the ratio and a verdict.
 * ========================================================================== */

export const BLUE = '#2563eb';
export const ORANGE = '#f97316';

export const MARK_A: MarkStyle = { fill: '#bfdbfe', stroke: BLUE, text: '#1e3a8a' };
export const MARK_B: MarkStyle = { fill: '#fed7aa', stroke: ORANGE, text: '#7c2d12' };
export const MARK_AB: MarkStyle = { fill: '#bfdbfe', fill2: '#fed7aa', stroke: '#7c3aed', text: '#1e1b4b' };
export const MARK_DIM: MarkStyle = { fill: '#f8fafc', stroke: '#e2e8f0', text: '#94a3b8' };

const VIEW_LABEL = { himpunan: 'Daftar himpunan', tabel: 'Tabel silang', pohon: 'Diagram pohon' } as const;

/** Font size that keeps `s` within `maxW` (between min and max). */
const fitFs = (s: string, maxW: number, max: number, min: number) => Math.max(min, Math.min(max, (max * maxW) / Math.max(1, textW(s, max))));

/** Clip a long statement for the canvas (full text stays in the inspector). */
const clip = (s: string, maxW: number, fs: number) => {
  if (textW(s, fs) <= maxW) return s;
  let t = s;
  while (t.length > 4 && textW(t + '…', fs) > maxW) t = t.slice(0, -1);
  return t + '…';
};

export const Komparator: React.FC = () => {
  const cfg = useDevice((s) => s.cfg);
  const specA = useDevice((s) => s.eventA);
  const specB = useDevice((s) => s.eventB);
  const view = useUi((s) => s.sampleView);
  const fmt = useUi((s) => s.probFormat);
  const picked = useTeoretis((s) => s.picked);
  const S = sampleSpace(cfg);
  const evA = buildEvent(cfg, specA);
  const evB = buildEvent(cfg, specB);
  const A = eventOutcomes(S, evA);
  const B = eventOutcomes(S, evB);
  const inA = new Set(A.map((o) => o.id));
  const inB = new Set(B.map((o) => o.id));
  const nAB = A.filter((o) => inB.has(o.id)).length;
  const nS = S.length;
  const cmp = compareEvents(A.length, B.length, nS);
  const mark = (o: Outcome): MarkStyle => {
    const a = inA.has(o.id);
    const b = inB.has(o.id);
    return a && b ? MARK_AB : a ? MARK_A : b ? MARK_B : MARK_DIM;
  };
  const pickedLive = picked && S.some((o) => o.id === picked.id) ? picked : null;

  return (
    <g>
      {/* ---------------------------------------------------- sample space */}
      <Card x={30} y={30} w={860} h={940} title="Ruang Sampel S" subtitle={`${deviceTitle(cfg)} · n(S) = ${nS} · ${VIEW_LABEL[view]}`} accent="#0ea5e9">
        <Legend x={60} y={150} labelA={evA.label} labelB={evB.label} nA={A.length} nB={B.length} nAB={nAB} />
        <SampleSpaceView cfg={cfg} view={view} x={60} y={292} w={800} h={566} mark={mark} flashId={pickedLive?.id ?? null} onPick={pickPoint} />
        <PickInfo x={60} y={886} w={800} o={pickedLive} a={pickedLive ? inA.has(pickedLive.id) : false} b={pickedLive ? inB.has(pickedLive.id) : false} />
      </Card>

      {/* ---------------------------------------------------- comparison */}
      <Card x={920} y={30} w={650} h={940} title="Perbandingan Peluang" subtitle="P(K) = n(K) / n(S) pada ruang sampel yang sama" accent="#7c3aed">
        <EventBlock x={950} y={134} name="A" color={BLUE} tint="#eff6ff" label={evA.label} n={A.length} nS={nS} fmt={fmt} />
        <EventBlock x={950} y={348} name="B" color={ORANGE} tint="#fff7ed" label={evB.label} n={B.length} nS={nS} fmt={fmt} />
        <Bars x={950} y={578} w={590} nA={A.length} nB={B.length} nS={nS} fmt={fmt} />
        <VerdictBox x={950} y={784} w={590} h={164} cmp={cmp} nA={A.length} nB={B.length} />
      </Card>
    </g>
  );
};

/* ----------------------------------------------------------------- legend --- */

const Swatch: React.FC<{ x: number; y: number; m: MarkStyle }> = ({ x, y, m }) => (
  <g>
    <rect x={x} y={y - 14} width={40} height={28} rx={8} fill={m.fill} stroke={m.stroke} strokeWidth={2.5} />
    {m.fill2 && <path d={`M ${x + 40} ${y - 14} L ${x + 40} ${y + 14} L ${x} ${y + 14} Z`} fill={m.fill2} />}
    {m.fill2 && <rect x={x} y={y - 14} width={40} height={28} rx={8} fill="none" stroke={m.stroke} strokeWidth={2.5} />}
  </g>
);

const Legend: React.FC<{ x: number; y: number; labelA: string; labelB: string; nA: number; nB: number; nAB: number }> = ({ x, y, labelA, labelB, nA, nB, nAB }) => {
  const maxW = 800 - 70 - 150;
  const rows: Array<{ m: MarkStyle; head: string; body: string; count: string; color: string }> = [
    { m: MARK_A, head: 'A', body: labelA, count: `n(A) = ${nA}`, color: BLUE },
    { m: MARK_B, head: 'B', body: labelB, count: `n(B) = ${nB}`, color: '#c2410c' },
    { m: MARK_AB, head: 'A dan B', body: 'memenuhi kedua pernyataan', count: `${nAB} titik`, color: '#6d28d9' },
  ];
  return (
    <g>
      {rows.map((r, i) => {
        const yy = y + i * 40;
        const head = `${r.head}: `;
        const bodyFs = 20;
        const bodyX = x + 54 + textW(head, 21);
        return (
          <g key={r.head}>
            <Swatch x={x} y={yy} m={r.m} />
            <text x={x + 54} y={yy + 1} dominantBaseline="middle" fontSize={21} fontWeight={800} fill={r.color}>
              {head}
            </text>
            <text x={bodyX} y={yy + 1} dominantBaseline="middle" fontSize={bodyFs} fontWeight={600} fill="#1e293b">
              {i < 2 ? `“${clip(r.body, maxW - (bodyX - x - 54), bodyFs)}”` : r.body}
            </text>
            <text x={x + 800} y={yy + 1} textAnchor="end" dominantBaseline="middle" fontSize={20} fontWeight={800} fill={r.color}>
              {r.count}
            </text>
          </g>
        );
      })}
      <text x={x} y={y + 112} dominantBaseline="middle" fontSize={18} fontWeight={600} fill="#94a3b8">
        Titik pucat tidak memenuhi A maupun B. Klik titik sampel untuk memeriksanya.
      </text>
    </g>
  );
};

const PickInfo: React.FC<{ x: number; y: number; w: number; o: Outcome | null; a: boolean; b: boolean }> = ({ x, y, w, o, a, b }) => {
  if (!o) return null;
  const tag = (ok: boolean, name: string) => `${ok ? '∈' : '∉'} ${name}`;
  return (
    <g>
      <rect x={x} y={y} width={w} height={64} rx={18} fill="#f8fafc" stroke="#e2e8f0" strokeWidth={2} />
      <text x={x + 22} y={y + 33} dominantBaseline="middle" fontSize={22} fontWeight={800} fill="#0f172a">
        {o.label}
      </text>
      <text x={x + 40 + textW(o.label, 22)} y={y + 33} dominantBaseline="middle" fontSize={21} fontWeight={700}>
        <tspan fill={a ? BLUE : '#94a3b8'}>{tag(a, 'A')}</tspan>
        <tspan fill="#94a3b8"> · </tspan>
        <tspan fill={b ? '#c2410c' : '#94a3b8'}>{tag(b, 'B')}</tspan>
        <tspan fill="#475569" fontWeight={600}>
          {'  '}
          {a && b ? '→ memenuhi A dan B' : a ? '→ hanya memenuhi A' : b ? '→ hanya memenuhi B' : '→ tidak memenuhi keduanya'}
        </tspan>
      </text>
    </g>
  );
};

/* ------------------------------------------------------------ event block --- */

const FMT_TILES: Array<{ id: ProbFormat; label: string }> = [
  { id: 'pecahan', label: 'Pecahan sederhana' },
  { id: 'desimal', label: 'Desimal' },
  { id: 'persen', label: 'Persen' },
];

const EventBlock: React.FC<{ x: number; y: number; name: string; color: string; tint: string; label: string; n: number; nS: number; fmt: ProbFormat }> = ({
  x,
  y,
  name,
  color,
  tint,
  label,
  n,
  nS,
  fmt,
}) => {
  const w = 590;
  const fs = fitFs(`“${label}”`, w - 60, 22, 17);
  const tileW = (w - 2 * 14) / 3;
  return (
    <g>
      <circle cx={x + 20} cy={y + 20} r={20} fill={color} />
      <text x={x + 20} y={y + 21} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={900} fill="#ffffff">
        {name}
      </text>
      <text x={x + 52} y={y + 21} dominantBaseline="middle" fontSize={fs} fontWeight={800} fill="#0f172a">
        “{clip(label, w - 70, fs)}”
      </text>
      <text x={x + 52} y={y + 56} dominantBaseline="middle" fontSize={19} fontWeight={600} fill="#475569">
        n({name}) = {n} dari n(S) = {nS} titik sampel
      </text>
      {FMT_TILES.map((t, i) => {
        const tx = x + i * (tileW + 14);
        const active = t.id === fmt;
        const toks = probToks(n, nS, t.id, t.id === 'pecahan', color);
        const vfs = t.id === 'pecahan' ? 32 : 34;
        return (
          <g key={t.id}>
            <rect x={tx} y={y + 80} width={tileW} height={118} rx={18} fill={active ? tint : '#f8fafc'} stroke={active ? color : '#e2e8f0'} strokeWidth={active ? 3 : 2} />
            <text x={tx + tileW / 2} y={y + 104} textAnchor="middle" dominantBaseline="middle" fontSize={17} fontWeight={700} fill={active ? color : '#64748b'}>
              {t.label}
            </text>
            <MathLine x={tx + tileW / 2} y={y + 152} fs={vfs} tokens={toks} anchor="middle" fill={color} />
          </g>
        );
      })}
    </g>
  );
};

/* ------------------------------------------------------------------- bars --- */

const TICKS = [0, 0.25, 0.5, 0.75, 1];
const tickText = (t: number, fmt: ProbFormat) => (fmt === 'pecahan' ? ['0', '1/4', '1/2', '3/4', '1'][TICKS.indexOf(t)] : probText(t * 100, 100, fmt));

const Bars: React.FC<{ x: number; y: number; w: number; nA: number; nB: number; nS: number; fmt: ProbFormat }> = ({ x, y, w, nA, nB, nS, fmt }) => {
  const x0 = x + 80;
  const x1 = x + w - 20;
  const span = x1 - x0;
  const rows = [
    { name: 'A', n: nA, color: BLUE },
    { name: 'B', n: nB, color: ORANGE },
  ];
  return (
    <g>
      <text x={x} y={y} dominantBaseline="middle" fontSize={20} fontWeight={800} fill="#334155">
        Posisi pada skala peluang 0 – 1
      </text>
      {TICKS.map((t) => (
        <g key={t}>
          <line x1={x0 + span * t} y1={y + 26} x2={x0 + span * t} y2={y + 160} stroke="#e2e8f0" strokeWidth={2} strokeDasharray={t === 0 || t === 1 ? undefined : '6 6'} />
          <text x={x0 + span * t} y={y + 182} textAnchor="middle" dominantBaseline="middle" fontSize={18} fontWeight={700} fill="#64748b">
            {tickText(t, fmt)}
          </text>
        </g>
      ))}
      {rows.map((r, i) => {
        const p = nS ? r.n / nS : 0;
        const by = y + 42 + i * 60;
        const bw = Math.max(0, span * p);
        const label = `P(${r.name}) = ${probText(r.n, nS, fmt)}`;
        const lw = textW(label, 20);
        const inside = bw > lw + 30;
        return (
          <g key={r.name}>
            <text x={x + 30} y={by + 22} textAnchor="middle" dominantBaseline="middle" fontSize={24} fontWeight={900} fill={r.color}>
              {r.name}
            </text>
            <rect x={x0} y={by} width={span} height={44} rx={12} fill="#f1f5f9" />
            {bw > 0 && <rect x={x0} y={by} width={Math.max(bw, 8)} height={44} rx={12} fill={r.color} />}
            <text
              x={inside ? x0 + bw - 14 : x0 + Math.max(bw, 8) + 12}
              y={by + 23}
              textAnchor={inside ? 'end' : 'start'}
              dominantBaseline="middle"
              fontSize={20}
              fontWeight={800}
              fill={inside ? '#ffffff' : '#0f172a'}
            >
              {p === 0 ? `${label} · mustahil` : label}
            </text>
          </g>
        );
      })}
    </g>
  );
};

/* ---------------------------------------------------------------- verdict --- */

const VerdictBox: React.FC<{ x: number; y: number; w: number; h: number; cmp: ReturnType<typeof compareEvents>; nA: number; nB: number }> = ({ x, y, w, h, cmp, nA, nB }) => {
  const tone = cmp.verdict === 'A' ? { bg: '#eff6ff', fg: '#1d4ed8', st: '#93c5fd' } : cmp.verdict === 'B' ? { bg: '#fff7ed', fg: '#c2410c', st: '#fdba74' } : { bg: '#f1f5f9', fg: '#334155', st: '#cbd5e1' };
  const big = cmp.verdict === 'A' ? 'A lebih mungkin terjadi daripada B' : cmp.verdict === 'B' ? 'B lebih mungkin terjadi daripada A' : 'Peluang A dan B sama besar';
  const hi = cmp.verdict === 'B' ? 'B' : 'A';
  const lo = hi === 'A' ? 'B' : 'A';
  const rt = ratioText(cmp);
  const approx = ratioIsRounded(cmp);
  let line2: string;
  let line3: string;
  if (nA === 0 && nB === 0) {
    line2 = 'Keduanya kejadian mustahil: P(A) = P(B) = 0.';
    line3 = 'Tidak ada titik sampel yang memenuhi A maupun B.';
  } else if (cmp.verdict === 'sama') {
    line2 = `n(A) = n(B) = ${nA}, jadi P(A) = P(B).`;
    line3 = 'A dan B sama mungkinnya untuk terjadi.';
  } else if (!rt) {
    line2 = `P(${lo}) = 0, jadi ${lo} mustahil terjadi.`;
    line3 = `${lo} tidak pernah terjadi, sedangkan ${hi} bisa terjadi.`;
  } else {
    const [a, b] = cmp.ratio!;
    const nHi = hi === 'A' ? nA : nB;
    const nLo = hi === 'A' ? nB : nA;
    line2 = `P(${hi}) : P(${lo}) = n(${hi}) : n(${lo}) = ${nHi} : ${nLo}${a !== nHi ? ` = ${a} : ${b}` : ''}`;
    line3 = `${hi} ${approx ? 'kira-kira ' : ''}${rt} kali lebih mungkin terjadi daripada ${lo}.`;
  }
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={22} fill={tone.bg} stroke={tone.st} strokeWidth={2.5} />
      <text x={x + w / 2} y={y + 42} textAnchor="middle" dominantBaseline="middle" fontSize={fitFs(big, w - 40, 30, 22)} fontWeight={900} fill={tone.fg}>
        {big}
      </text>
      <text x={x + w / 2} y={y + 92} textAnchor="middle" dominantBaseline="middle" fontSize={fitFs(line2, w - 40, 21, 17)} fontWeight={700} fill="#1e293b">
        {line2}
      </text>
      <text x={x + w / 2} y={y + 132} textAnchor="middle" dominantBaseline="middle" fontSize={fitFs(line3, w - 40, 21, 18)} fontWeight={800} fill={tone.fg}>
        {line3}
      </text>
    </g>
  );
};
