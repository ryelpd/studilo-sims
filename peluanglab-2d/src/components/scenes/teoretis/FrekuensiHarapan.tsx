import React, { useMemo } from 'react';
import { Card } from '../../canvas/Card';
import { ExperimentView } from '../../devices/ExperimentView';
import { useDevice } from '../../../store/deviceStore';
import { useUi } from '../../../store/uiStore';
import { HISTORY_MAX, useTeoretis, type HistoryRow, type RunInfo } from '../../../store/teoretisStore';
import { buildEvent, deviceTitle, eventOutcomes, marbles, sampleSpace, type Outcome } from '../../../math/devices';
import { fmtNum, probText, simplify, type ProbFormat } from '../../../math/fraction';
import { dotGrid, expectedFrequency, hitsAt } from '../../../math/teoretis';
import { MathLine, exactIn, fracTok, intText, probToks, textW, type Tok } from './svgMath';
import { BLUE } from './Komparator';

/* ============================================================================
 * Sub-Lab 2B — Simulator Frekuensi Harapan (world 1600 × 1000).
 * Row 1: meja percobaan · n titik percobaan (reveal animation) · batang
 *        Frekuensi Harapan vs Frekuensi Aktual.
 * Row 2: kalkulator F_h = P(A) × n · sebaran hasil per titik sampel · riwayat.
 * ========================================================================== */

const PRED = '#7c3aed';
const MISS = '#cbd5e1';

/** Value of F_h for display: "50" or "8,33". */
const fhText = (v: number) => fmtNum(v, 2);

/** Relative frequency f/n in a format (pecahan keeps the raw f/n). */
export const relText = (f: number, n: number, fmt: ProbFormat) => (fmt === 'pecahan' ? `${f}/${intText(n)}` : probText(f, n, fmt));

const signed = (v: number) => (Math.abs(v) < 0.005 ? '0' : `${v > 0 ? '+' : '−'}${fmtNum(Math.abs(v), 2)}`);

export const FrekuensiHarapan: React.FC = () => {
  const cfg = useDevice((s) => s.cfg);
  const spec = useDevice((s) => s.eventA);
  const fmt = useUi((s) => s.probFormat);
  const n = useTeoretis((s) => s.n);
  const run = useTeoretis((s) => s.run);
  const shown = useTeoretis((s) => s.shown);
  const running = useTeoretis((s) => s.running);
  const nonce = useTeoretis((s) => s.nonce);
  const history = useTeoretis((s) => s.history);
  const S = sampleSpace(cfg);
  const ev = buildEvent(cfg, spec);
  const A = eventOutcomes(S, ev);
  const nA = A.length;
  const nS = S.length;
  const inA = useMemo(() => new Set(A.map((o) => o.id)), [A]);
  const sectorHl = cfg.kind === 'spinner' ? A.map((o) => Number(o.parts[0].v)) : undefined;
  const lastOutcome = run && shown > 0 ? run.outcomes[run.n - 1] : null;
  const fFinal = run ? run.hits : 0;
  const kel = cfg.kind === 'kelereng';
  const mejaSub = kel ? `${marbles(cfg).length} kelereng · ${cfg.kelereng.draws}× ambil` : deviceTitle(cfg);
  const recentTitle = kel && cfg.kelereng.draws === 2 ? `Hasil terbaru · ${cfg.kelereng.replace ? 'dengan' : 'tanpa'} pengembalian` : 'Hasil terbaru (kiri = paling baru)';

  return (
    <g>
      {/* ------------------------------------------------------ meja */}
      <Card x={30} y={30} w={420} h={590} title="Meja Percobaan" subtitle={mejaSub} accent="#f59e0b">
        <ExperimentView cfg={cfg} outcome={lastOutcome} nonce={nonce} x={50} y={126} w={380} h={282} caption={false} highlightSectors={sectorHl} />
        <RecentStrip x={50} y={436} w={380} run={run} shown={shown} inA={inA} title={recentTitle} />
        <Counter x={240} y={560} run={run} shown={shown} running={running} n={n} />
      </Card>

      {/* ------------------------------------------------------ dots */}
      <Card x={480} y={30} w={540} h={590} title={`${intText(run?.n ?? n)} Percobaan`} subtitle="Setiap titik = 1 percobaan" accent={BLUE}>
        <DotField x={510} y={120} w={480} h={360} n={run?.n ?? n} run={run} shown={shown} />
        <DotLegend x={510} y={516} run={run} shown={shown} />
      </Card>

      {/* ------------------------------------------------------ chart */}
      <Card x={1050} y={30} w={520} h={590} title="Prediksi vs Hasil" subtitle={run ? `Percobaan terakhir: n = ${intText(run.n)}` : `Rencana: n = ${intText(n)}`} accent={PRED}>
        <CompareChart x={1080} y={120} w={460} run={run} shown={shown} running={running} nA={nA} nS={nS} n={n} fFinal={fFinal} fmt={fmt} />
      </Card>

      {/* ------------------------------------------------------ calculator */}
      <Card x={30} y={650} w={600} h={320} title="Kalkulator Frekuensi Harapan" subtitle={`A = “${ev.label}”`} accent={PRED}>
        <Calculator x={60} y={786} nA={nA} nS={nS} n={n} fmt={fmt} />
      </Card>

      {/* ------------------------------------------------------ histogram */}
      <Card x={660} y={650} w={440} h={320} title="Sebaran Hasil" subtitle="Frekuensi tiap titik sampel" accent="#0ea5e9">
        <Histogram x={690} y={772} w={380} h={156} S={S} inA={inA} run={run} shown={shown} />
      </Card>

      {/* ------------------------------------------------------ history */}
      <Card x={1130} y={650} w={440} h={320} title="Riwayat Percobaan" subtitle={`${history.length} percobaan terakhir (maks. ${HISTORY_MAX})`} accent="#16a34a">
        <HistoryTable x={1150} y={752} w={400} rows={history} fmt={fmt} />
      </Card>
    </g>
  );
};

/* ------------------------------------------------------------ meja parts --- */

const RecentStrip: React.FC<{ x: number; y: number; w: number; run: RunInfo | null; shown: number; inA: Set<string>; title: string }> = ({ x, y, w, run, shown, inA, title }) => {
  const fs = 19;
  const chips: Array<{ o: Outcome; i: number; cw: number }> = [];
  if (run && shown > 0) {
    let used = 0;
    for (let i = shown - 1; i >= 0 && chips.length < 6; i--) {
      const o = run.outcomes[i];
      const cw = textW(o.label, fs) + 26;
      if (used + cw + (chips.length ? 10 : 0) > w) break;
      used += cw + (chips.length ? 10 : 0);
      chips.push({ o, i, cw });
    }
  }
  let cx = x;
  return (
    <g>
      <text x={x} y={y} dominantBaseline="middle" fontSize={18} fontWeight={700} fill="#64748b">
        {title}
      </text>
      {chips.length === 0 && (
        <text x={x} y={y + 44} dominantBaseline="middle" fontSize={19} fontWeight={600} fill="#94a3b8">
          Belum ada percobaan.
        </text>
      )}
      {chips.map(({ o, i, cw }, k) => {
        const hit = inA.has(o.id);
        const el = (
          <g key={`${i}-${k}`} opacity={1 - k * 0.12}>
            <rect x={cx} y={y + 24} width={cw} height={40} rx={12} fill={hit ? '#dbeafe' : '#f1f5f9'} stroke={hit ? BLUE : '#cbd5e1'} strokeWidth={2} />
            <text x={cx + cw / 2} y={y + 45} textAnchor="middle" dominantBaseline="middle" fontSize={fs} fontWeight={800} fill={hit ? '#1e3a8a' : '#475569'}>
              {o.label}
            </text>
          </g>
        );
        cx += cw + 10;
        return el;
      })}
    </g>
  );
};

const Counter: React.FC<{ x: number; y: number; run: RunInfo | null; shown: number; running: boolean; n: number }> = ({ x, y, run, shown, running, n }) => (
  <g>
    <rect x={x - 180} y={y - 34} width={360} height={68} rx={20} fill={running ? '#fef3c7' : '#f8fafc'} stroke={running ? '#f59e0b' : '#e2e8f0'} strokeWidth={2} />
    <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="middle" fontSize={24} fontWeight={800} fill="#0f172a">
      {run ? `Percobaan ke-${intText(shown)} dari ${intText(run.n)}` : `Siap: ${intText(n)} percobaan`}
    </text>
  </g>
);

/* ------------------------------------------------------------------ dots --- */

function dotsPath(idx: number[], cols: number, cell: number, x: number, y: number): string {
  const r = cell * 0.34;
  let d = '';
  for (const i of idx) {
    const cx = x + (i % cols) * cell + cell / 2;
    const cy = y + Math.floor(i / cols) * cell + cell / 2;
    d += `M${(cx - r).toFixed(1)} ${cy.toFixed(1)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0`;
  }
  return d;
}

const DotField: React.FC<{ x: number; y: number; w: number; h: number; n: number; run: RunInfo | null; shown: number }> = ({ x, y, w, h, n, run, shown }) => {
  const g = dotGrid(n, w, h);
  const ox = x + (w - g.cols * g.cell) / 2;
  const oy = y + (h - g.rows * g.cell) / 2;
  const paths = useMemo(() => {
    const all = Array.from({ length: n }, (_, i) => i);
    if (!run) return { empty: dotsPath(all, g.cols, g.cell, ox, oy), hit: '', miss: '' };
    const hit: number[] = [];
    const miss: number[] = [];
    for (let i = 0; i < run.n; i++) (run.cumHits[i] - (i ? run.cumHits[i - 1] : 0) ? hit : miss).push(i);
    return { empty: dotsPath(all, g.cols, g.cell, ox, oy), hit: dotsPath(hit, g.cols, g.cell, ox, oy), miss: dotsPath(miss, g.cols, g.cell, ox, oy) };
  }, [n, run, g.cols, g.cell, ox, oy]);
  const full = Math.floor(shown / g.cols);
  const part = shown % g.cols;
  return (
    <g>
      <defs>
        <clipPath id="fh-reveal">
          <rect x={ox} y={oy} width={g.cols * g.cell} height={full * g.cell} />
          <rect x={ox} y={oy + full * g.cell} width={part * g.cell} height={g.cell} />
        </clipPath>
      </defs>
      <path d={paths.empty} fill="#f8fafc" stroke="#e2e8f0" strokeWidth={Math.max(1, g.cell * 0.06)} />
      {run && (
        <g clipPath="url(#fh-reveal)">
          <path d={paths.miss} fill={MISS} />
          <path d={paths.hit} fill={BLUE} />
        </g>
      )}
    </g>
  );
};

const DotLegend: React.FC<{ x: number; y: number; run: RunInfo | null; shown: number }> = ({ x, y, run, shown }) => {
  const f = run ? hitsAt(run, shown) : 0;
  const notF = run ? shown - f : 0;
  return (
    <g>
      <circle cx={x + 12} cy={y} r={11} fill={BLUE} />
      <text x={x + 32} y={y + 1} dominantBaseline="middle" fontSize={20} fontWeight={800} fill="#1e3a8a">
        A terjadi: {run ? `${intText(f)} kali` : '–'}
      </text>
      <circle cx={x + 282} cy={y} r={11} fill={MISS} />
      <text x={x + 302} y={y + 1} dominantBaseline="middle" fontSize={20} fontWeight={700} fill="#475569">
        Tidak: {run ? `${intText(notF)} kali` : '–'}
      </text>
      <text x={x} y={y + 42} dominantBaseline="middle" fontSize={18} fontWeight={600} fill="#64748b">
        Titik biru = kejadian A terjadi pada percobaan itu.
      </text>
    </g>
  );
};

/* ----------------------------------------------------------------- chart --- */

function niceMax(v: number): { max: number; step: number } {
  const target = Math.max(1, v) * 1.12;
  const raw = target / 4;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? 10 * p;
  const st = Math.max(1, step);
  return { max: Math.ceil(target / st) * st, step: st };
}

const CompareChart: React.FC<{ x: number; y: number; w: number; run: RunInfo | null; shown: number; running: boolean; nA: number; nS: number; n: number; fFinal: number; fmt: ProbFormat }> = ({
  x,
  y,
  w,
  run,
  shown,
  running,
  nA,
  nS,
  n,
  fFinal,
  fmt,
}) => {
  // the chart describes the last run (its own event & n) or, before any run, the plan
  const cA = run ? run.nA : nA;
  const cS = run ? run.nS : nS;
  const cn = run ? run.n : n;
  const fh = expectedFrequency(cA, cS, cn);
  const f = run ? hitsAt(run, shown) : 0;
  const { max, step } = niceMax(Math.max(fh.value, fFinal));
  const plotX = x + 64;
  const plotW = w - 74;
  const baseY = y + 290;
  const plotH = 250;
  const yOf = (v: number) => baseY - (plotH * v) / max;
  const ticks: number[] = [];
  for (let t = 0; t <= max + 1e-9; t += step) ticks.push(t);
  const bw = 120;
  const bars = [
    { cx: plotX + plotW * 0.27, v: fh.value, color: PRED, top: fhText(fh.value), l1: 'Frekuensi Harapan', l2: '(prediksi teoretis)', sym: 'F_h' },
    { cx: plotX + plotW * 0.73, v: f, color: BLUE, top: run ? intText(f) : '?', l1: 'Frekuensi Aktual', l2: '(hasil percobaan)', sym: 'f' },
  ];
  const diff = f - fh.value;
  return (
    <g>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={plotX} y1={yOf(t)} x2={plotX + plotW} y2={yOf(t)} stroke={t === 0 ? '#94a3b8' : '#eef2f7'} strokeWidth={t === 0 ? 2.5 : 2} />
          <text x={plotX - 12} y={yOf(t)} textAnchor="end" dominantBaseline="middle" fontSize={18} fontWeight={600} fill="#64748b">
            {fmtNum(t, 1)}
          </text>
        </g>
      ))}
      {bars.map((b) => {
        const top = yOf(b.v);
        return (
          <g key={b.l1}>
            {b.v > 0 && <rect x={b.cx - bw / 2} y={top} width={bw} height={baseY - top} rx={10} fill={b.color} />}
            {b.v === 0 && b.top !== '?' && <rect x={b.cx - bw / 2} y={baseY - 4} width={bw} height={4} fill={b.color} />}
            {b.top === '?' && <rect x={b.cx - bw / 2} y={yOf(max * 0.5)} width={bw} height={baseY - yOf(max * 0.5)} rx={10} fill="none" stroke={b.color} strokeWidth={2.5} strokeDasharray="8 7" />}
            <text x={b.cx} y={(b.top === '?' ? yOf(max * 0.5) : top) - 22} textAnchor="middle" dominantBaseline="middle" fontSize={32} fontWeight={900} fill={b.color}>
              {b.top}
            </text>
            <text x={b.cx} y={baseY + 28} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={800} fill="#1e293b">
              {b.l1}
            </text>
            <text x={b.cx} y={baseY + 52} textAnchor="middle" dominantBaseline="middle" fontSize={18} fontWeight={600} fill="#64748b">
              {b.l2}
            </text>
          </g>
        );
      })}
      {/* summary */}
      <rect x={x} y={y + 372} width={w} height={92} rx={18} fill="#f8fafc" stroke="#e2e8f0" strokeWidth={2} />
      {run ? (
        <g>
          <text x={x + 20} y={y + 402} dominantBaseline="middle" fontSize={20} fontWeight={800} fill="#0f172a">
            Selisih f − F
            <tspan fontSize={13} dy={6}>
              h
            </tspan>
            <tspan dy={-6}> = {signed(diff)}</tspan>
            <tspan fill="#64748b" fontWeight={600}>
              {running ? '  (berjalan…)' : Math.abs(diff) < 0.5 ? '  · sesuai prediksi' : `  · ${diff > 0 ? 'lebih banyak' : 'lebih sedikit'}`}
            </tspan>
          </text>
          <text x={x + 20} y={y + 438} dominantBaseline="middle" fontSize={20} fontWeight={700} fill="#334155">
            f/n = <tspan fill={BLUE} fontWeight={900}>{shown > 0 ? relText(f, shown, fmt) : '–'}</tspan>
            <tspan>{'   vs   '}P(A) = </tspan>
            <tspan fill={PRED} fontWeight={900}>
              {probText(cA, cS, fmt)}
            </tspan>
          </text>
        </g>
      ) : (
        <g>
          <text x={x + w / 2} y={y + 402} textAnchor="middle" dominantBaseline="middle" fontSize={20} fontWeight={800} fill="#475569">
            Belum ada hasil percobaan.
          </text>
          <text x={x + w / 2} y={y + 436} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={600} fill="#64748b">
            Tekan “Lakukan {intText(n)} Percobaan” di bawah.
          </text>
        </g>
      )}
    </g>
  );
};

/* ------------------------------------------------------------ calculator --- */


const Calculator: React.FC<{ x: number; y: number; nA: number; nS: number; n: number; fmt: ProbFormat }> = ({ x, y, nA, nS, n, fmt }) => {
  const fh = expectedFrequency(nA, nS, n);
  const [a, b] = simplify(nA, nS);
  const pExact = exactIn(nA, nS, fmt);
  const l1: Tok[] = ['P(A) =', { n: 'n(A)', d: 'n(S)' }, '=', ...probToks(nA, nS, fmt, true)];
  const l2: Tok[] = [{ t: 'F', sub: 'h', italic: true, after: '(A) = P(A) × n =' }, ...probToks(nA, nS, fmt), '×', intText(n)];
  const l3: Tok[] = ['='];
  if (fmt === 'pecahan' && nS > 0 && nA > 0 && b !== 1) {
    l3.push(fracTok(a * n, b));
    if (!fh.isInteger && (fh.frac[0] !== a * n || fh.frac[1] !== b)) l3.push('=', fracTok(fh.frac[0], fh.frac[1]));
    l3.push(fh.isInteger ? '=' : '≈');
  } else if (!pExact) {
    l3[0] = '≈';
  }
  if (fh.isInteger) l3.push({ t: `${fhText(fh.value)} kali`, fill: PRED, weight: 900 });
  else l3.push({ t: fhText(fh.value), fill: PRED, weight: 900 }, { t: `≈ ${intText(fh.rounded)} kali`, fill: PRED, weight: 900 });
  return (
    <g>
      <MathLine x={x} y={y} fs={26} tokens={l1} />
      <MathLine x={x} y={y + 72} fs={26} tokens={l2} />
      <MathLine x={x + 66} y={y + 144} fs={30} tokens={l3} />
    </g>
  );
};

/* ------------------------------------------------------------- histogram --- */

const Histogram: React.FC<{ x: number; y: number; w: number; h: number; S: Outcome[]; inA: Set<string>; run: RunInfo | null; shown: number }> = ({ x, y, w, h, S, inA, run, shown }) => {
  const counts = useMemo(() => {
    const c = new Map<string, number>();
    if (!run) return c;
    for (let i = 0; i < shown; i++) {
      const id = run.outcomes[i].id;
      c.set(id, (c.get(id) ?? 0) + 1);
    }
    return c;
  }, [run, shown]);
  if (!run)
    return (
      <text x={x + w / 2} y={y + h / 2} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={600} fill="#94a3b8">
        Muncul setelah percobaan dijalankan.
      </text>
    );
  const sameS = S.length === run.nS;
  if (!sameS || S.length > 72)
    return (
      <g>
        <text x={x + w / 2} y={y + h / 2 - 16} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={600} fill="#64748b">
          {S.length > 72 ? `n(S) = ${S.length} titik sampel — terlalu banyak` : 'Perangkat telah berubah.'}
        </text>
        <text x={x + w / 2} y={y + h / 2 + 14} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={600} fill="#64748b">
          {S.length > 72 ? 'untuk digambar satu per satu.' : 'Jalankan percobaan baru.'}
        </text>
      </g>
    );
  const maxC = Math.max(1, ...S.map((o) => counts.get(o.id) ?? 0), run.n / S.length);
  const slot = w / S.length;
  const bw = Math.max(2, slot * 0.72);
  const expY = y + h - (h * (run.n / S.length)) / maxC;
  const showLabels = S.length <= 12;
  return (
    <g>
      <line x1={x} y1={y + h} x2={x + w} y2={y + h} stroke="#94a3b8" strokeWidth={2} />
      {S.map((o, i) => {
        const c = counts.get(o.id) ?? 0;
        const bh = (h * c) / maxC;
        const cx = x + slot * i + slot / 2;
        const hit = inA.has(o.id);
        return (
          <g key={o.id}>
            <rect x={cx - bw / 2} y={y + h - bh} width={bw} height={bh} rx={Math.min(6, bw / 3)} fill={hit ? BLUE : MISS} />
            {showLabels && (
              <text x={cx} y={y + h + 22} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(18, (slot / Math.max(1, o.label.length)) * 1.6)} fontWeight={700} fill="#475569">
                {o.label}
              </text>
            )}
          </g>
        );
      })}
      <line x1={x} y1={expY} x2={x + w} y2={expY} stroke={PRED} strokeWidth={2.5} strokeDasharray="8 6" />
      <text x={x + w} y={expY - 14} textAnchor="end" dominantBaseline="middle" fontSize={18} fontWeight={800} fill={PRED} stroke="#ffffff" strokeWidth={6} strokeLinejoin="round" paintOrder="stroke">
        harapan tiap titik = {fhText(run.n / S.length)}
      </text>
      {!showLabels && (
        <text x={x + w / 2} y={y + h + 22} textAnchor="middle" dominantBaseline="middle" fontSize={18} fontWeight={600} fill="#64748b">
          {S.length} titik sampel · biru = anggota A
        </text>
      )}
    </g>
  );
};

/* --------------------------------------------------------------- history --- */

const HistoryTable: React.FC<{ x: number; y: number; w: number; rows: HistoryRow[]; fmt: ProbFormat }> = ({ x, y, w, rows, fmt }) => {
  const cols = [
    { label: 'n', w: 0.16 },
    { label: 'F_h', w: 0.2 },
    { label: 'f', w: 0.16 },
    { label: 'f − F_h', w: 0.22 },
    { label: 'f/n', w: 0.26 },
  ];
  const xs: number[] = [];
  let acc = x;
  for (const c of cols) {
    xs.push(acc + (c.w * w) / 2);
    acc += c.w * w;
  }
  const shownRows = rows.slice(-5).reverse();
  const rh = 32;
  const head = (label: string) =>
    label.includes('F_h') ? (
      <>
        {label.replace('F_h', 'F')}
        <tspan fontSize={12} dy={5}>
          h
        </tspan>
      </>
    ) : (
      label
    );
  return (
    <g>
      <rect x={x} y={y} width={w} height={rh} rx={10} fill="#f0fdf4" />
      {cols.map((c, i) => (
        <text key={c.label} x={xs[i]} y={y + rh / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={18} fontWeight={800} fill="#166534">
          {head(c.label)}
        </text>
      ))}
      {shownRows.length === 0 && (
        <text x={x + w / 2} y={y + 80} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={600} fill="#94a3b8">
          Belum ada riwayat.
        </text>
      )}
      {shownRows.map((r, k) => {
        const ry = y + rh + 4 + k * rh;
        const cells = [intText(r.n), fhText(r.fh), intText(r.f), signed(r.f - r.fh), relText(r.f, r.n, fmt)];
        return (
          <g key={r.id}>
            <title>{`${r.device} · A = “${r.label}” · P(A) = ${probText(r.nA, r.nS, fmt)}`}</title>
            {k % 2 === 1 && <rect x={x} y={ry} width={w} height={rh} rx={8} fill="#f8fafc" />}
            {k === 0 && <rect x={x} y={ry} width={w} height={rh} rx={8} fill="none" stroke="#86efac" strokeWidth={2} />}
            {cells.map((c, i) => (
              <text key={i} x={xs[i]} y={ry + rh / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={c.length > 9 ? 16 : 18} fontWeight={i === 2 ? 800 : 600} fill={i === 1 ? PRED : i === 2 ? BLUE : '#1e293b'}>
                {c}
              </text>
            ))}
          </g>
        );
      })}
    </g>
  );
};
