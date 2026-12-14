import React, { useState } from 'react';
import { Check, ClipboardPlus, Droplets, FileJson, FlaskConical, Image, Pause, Play, RotateCcw, Shuffle, TestTube, Timer } from 'lucide-react';
import { Chip, DockButton, Section, ShareBar, StatusBadge, SubTabs } from '../ui';
import {
  METHOD_LABEL,
  logHara,
  logLestari,
  logPerkolasi,
  logPh,
  logTanaman,
  logTekstur,
  pourWater,
  resetPercolation,
  runNpkTest,
  runPhTest,
  setPhMethod,
  setUji,
  shakeSediment,
  useUji,
  type PhMethod,
  type Station3A,
  type Station3B,
  type UjiSub,
} from '../../../store/ujiStore';
import { downloadCanvasPng } from '../../../store/dataLog';
import {
  NUTRIENTS,
  PH_CATEGORIES,
  PH_MAX,
  PH_MIN,
  PRACTICES,
  SAMPLES,
  SAMPLE_IDS,
  TEXTURE_CLASSES,
  availability,
  fmt,
  hoursLabel,
  litmus,
  longTerm,
  nutrients,
  percolation,
  phCategory,
  plantResponse,
  plantSupport,
  sampleRecord,
  sediment,
  stopwatch,
  textureClass,
  textureLabel,
  triangleXY,
  universalColor,
  type Level,
  type Practice,
  type SampleId,
} from '../../../science/soilTests';

const TABS: Array<{ id: UjiSub; label: string }> = [
  { id: '3a', label: '3A · Sifat Fisik' },
  { id: '3b', label: '3B · Sifat Kimia' },
];

/* -------------------------------------------------------------------- nav --- */

export const UjiNav: React.FC = () => {
  const sub = useUji((s) => s.sub);
  const sample = useUji((s) => s.sample);
  return (
    <SubTabs tabs={TABS} value={sub} onChange={(v) => setUji({ sub: v })}>
      {SAMPLE_IDS.map((id) => (
        <Chip key={id} active={sample === id} color={SAMPLES[id].color} onClick={() => setUji({ sample: id })} title={SAMPLES[id].desc}>
          <span className="h-2.5 w-2.5 rounded-full ring-1 ring-white/70" style={{ background: SAMPLES[id].color }} />
          {SAMPLES[id].name.replace(' (Lempung Berhumus)', '')}
        </Chip>
      ))}
    </SubTabs>
  );
};

/* ------------------------------------------------------------------ panel --- */

export const UjiPanel: React.FC = () => {
  const sub = useUji((s) => s.sub);
  const st3a = useUji((s) => s.st3a);
  const st3b = useUji((s) => s.st3b);
  return (
    <>
      <SampleCard />
      {sub === '3a' ? (
        <>
          {(st3a === 'tekstur' || st3a === 'semua') && <TeksturPanel />}
          {(st3a === 'perkolasi' || st3a === 'semua') && <PerkolasiPanel />}
          {(st3a === 'tanaman' || st3a === 'semua') && <TanamanPanel />}
        </>
      ) : (
        <>
          {(st3b === 'ph' || st3b === 'semua') && <PhPanel />}
          {(st3b === 'hara' || st3b === 'semua') && <HaraPanel />}
          {(st3b === 'lestari' || st3b === 'semua') && <LestariPanel />}
        </>
      )}
      <div className="flex justify-end gap-1.5">
        <button type="button" onClick={() => downloadCanvasPng(`terralab-uji-${sub}.png`)} className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100">
          <Image className="h-3.5 w-3.5" />
          Simpan PNG
        </button>
      </div>
    </>
  );
};

const SampleCard: React.FC = () => {
  const id = useUji((s) => s.sample);
  const smp = SAMPLES[id];
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-3">
      <div className="flex items-center gap-2">
        <span className="h-7 w-7 shrink-0 rounded-lg shadow-inner" style={{ background: smp.color }} />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-slate-900">{smp.name}</p>
          <p className="text-[11px] leading-snug text-slate-500">{smp.desc}</p>
        </div>
      </div>
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string; color?: string }> = ({ label, value, color }) => (
  <div className="rounded-xl bg-slate-50 px-1 py-1.5 text-center">
    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
    <div className="text-sm font-bold tabular-nums" style={{ color: color ?? '#0f172a' }}>
      {value}
    </div>
  </div>
);

/* ----------------------------------------------------------- 3A tekstur --- */

const TeksturPanel: React.FC = () => {
  const id = useUji((s) => s.sample);
  const phase = useUji((s) => s.sedPhase);
  const u = useUji((s) => s.sedU);
  const smp = SAMPLES[id];
  const r = sediment(smp, phase === 'idle' || phase === 'shake' ? 0 : u);
  const p = smp.physical;
  const cls = textureClass(p.sandPct, p.siltPct, p.clayPct);
  const measured = phase === 'done';
  return (
    <Section title="Uji tekstur · sedimentasi" accent="#b45309" right={<span className="text-[11px] font-semibold tabular-nums text-slate-500">{phase === 'idle' ? 'belum dikocok' : phase === 'shake' ? 'mengocok…' : hoursLabel(r.hours)}</span>}>
      <div className="space-y-1.5">
        <ShareBar label="Pasir (paling bawah)" value={r.readPct.sand / 100} color="#d4a24c" text={phase === 'idle' || phase === 'shake' ? '—' : `${Math.round(r.readPct.sand)}%`} />
        <ShareBar label="Debu (tengah)" value={r.readPct.silt / 100} color="#a8a29e" text={phase === 'idle' || phase === 'shake' ? '—' : `${Math.round(r.readPct.silt)}%`} />
        <ShareBar label="Liat (atas)" value={r.readPct.clay / 100} color="#c2410c" text={phase === 'idle' || phase === 'shake' ? '—' : `${Math.round(r.readPct.clay)}%`} />
        {phase === 'settle' && <p className="text-[11px] text-amber-700">Butiran yang belum mengendap masih melayang — tunggu sampai selesai.</p>}
        <p className="text-[11px] text-slate-500">
          Humus/bahan organik mengapung: <b className="text-slate-700">{fmt(p.organicMatterPct)}%</b>. {phase !== 'idle' && <>Kekeruhan air {Math.round(r.turbidity * 100)}%.</>}
        </p>
      </div>
      <TextureTriangle highlight={id} measured={measured} />
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        <StatusBadge tone={measured ? 'good' : 'info'}>Kelas tekstur: {measured ? textureLabel(cls) : '…'}</StatusBadge>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-500">Butiran besar (pasir) paling cepat mengendap, debu menyusul dalam ±2 jam, liat paling halus baru mengendap setelah ±1 hari.</p>
    </Section>
  );
};

const CLASS_FILL = ['#fef3c7', '#fde68a', '#fed7aa', '#fecaca', '#e9d5ff', '#ddd6fe', '#bbf7d0', '#d9f99d', '#e5e7eb', '#fde68a', '#fef9c3', '#fffbeb'];

const TextureTriangle: React.FC<{ highlight: SampleId; measured: boolean }> = ({ highlight, measured }) => {
  const S = 262;
  const ox = 22;
  const oy = 14;
  const pt = (sand: number, clay: number) => {
    const [x, y] = triangleXY(sand, clay);
    return [ox + x * S, oy + y * S] as const;
  };
  const h = (Math.sqrt(3) / 2) * S;
  return (
    <svg viewBox={`0 0 ${S + 2 * ox} ${h + oy + 30}`} className="mt-2 w-full" role="img" aria-label="Segitiga tekstur tanah USDA">
      {TEXTURE_CLASSES.map((c, i) => {
        const pts = c.poly.map(([s, cl]) => pt(s, cl));
        const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length;
        const cy = pts.reduce((a, q) => a + q[1], 0) / pts.length;
        const p = SAMPLES[highlight].physical;
        const active = measured && textureClass(p.sandPct, p.siltPct, p.clayPct) === c.id;
        return (
          <g key={c.id}>
            <polygon points={pts.map((q) => q.join(',')).join(' ')} fill={active ? '#fcd34d' : CLASS_FILL[i]} stroke="#78716c" strokeWidth={0.8} />
            <text x={cx} y={cy + 3} textAnchor="middle" fontSize={c.label.length > 14 ? 6.2 : 7.5} fontWeight={active ? 800 : 600} fill="#44403c">
              {c.label}
            </text>
          </g>
        );
      })}
      {[20, 40, 60, 80].map((v) => {
        const [lx, ly] = pt(100 - v, v);
        const [bx, by] = pt(v, 0);
        const [rx, ry] = pt(0, 100 - v);
        return (
          <g key={v} fontSize={7} fill="#57534e">
            <text x={lx - 4} y={ly + 2} textAnchor="end">
              {v}
            </text>
            <text x={bx} y={by + 10} textAnchor="middle">
              {v}
            </text>
            <text x={rx + 4} y={ry + 2}>
              {v}
            </text>
          </g>
        );
      })}
      <text x={ox + 8} y={oy + h * 0.45} fontSize={8} fontWeight={700} fill="#9a3412" transform={`rotate(-60 ${ox + 8} ${oy + h * 0.45})`} textAnchor="middle">
        % Liat
      </text>
      <text x={ox + S - 8} y={oy + h * 0.45} fontSize={8} fontWeight={700} fill="#57534e" transform={`rotate(60 ${ox + S - 8} ${oy + h * 0.45})`} textAnchor="middle">
        % Debu
      </text>
      <text x={ox + S / 2} y={oy + h + 24} fontSize={8} fontWeight={700} fill="#b45309" textAnchor="middle">
        ← % Pasir
      </text>
      {SAMPLE_IDS.map((sid) => {
        const p = SAMPLES[sid].physical;
        const [x, y] = pt(p.sandPct, p.clayPct);
        const on = sid === highlight;
        if (!on && !measured) return null;
        return (
          <g key={sid}>
            <circle cx={x + (sid === 'humus' ? 3 : 0)} cy={y} r={on ? 6 : 3.5} fill={SAMPLES[sid].color} stroke="#fff" strokeWidth={on ? 2 : 1} opacity={on ? 1 : 0.65} />
            {on && (
              <text x={x + 9} y={y - 7} fontSize={9} fontWeight={800} fill="#0f172a">
                {SAMPLES[sid].short} ({p.sandPct}/{p.siltPct}/{p.clayPct})
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

/* --------------------------------------------------------- 3A perkolasi --- */

const PerkolasiPanel: React.FC = () => {
  const id = useUji((s) => s.sample);
  const phase = useUji((s) => s.percPhase);
  const sSec = useUji((s) => s.percS);
  const s = phase === 'idle' ? 0 : sSec;
  const smp = SAMPLES[id];
  const r = percolation(smp, s);
  return (
    <Section title="Uji porositas · perkolasi" accent="#2563eb">
      <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-3 py-2 text-white">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          <Timer className="h-4 w-4" />
          Stopwatch
        </span>
        <span className="font-mono text-2xl font-bold tabular-nums text-lime-300">{stopwatch(s)}</span>
      </div>
      <div className="mt-2">
        <div className="flex justify-between text-[11px] font-semibold text-slate-600">
          <span>{smp.short}: 100 mL dituang</span>
          <span className="tabular-nums">{r.done ? `selesai ${smp.physical.percolationSec} s` : phase === 'idle' ? '—' : 'mengalir…'}</span>
        </div>
        <div className="mt-1 flex h-3 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full bg-sky-500 transition-all" style={{ width: `${r.passed}%` }} title="lolos" />
          <div className="h-full bg-amber-700/80 transition-all" style={{ width: `${r.retained}%` }} title="tertahan" />
          <div className="h-full bg-sky-200 transition-all" style={{ width: `${phase === 'idle' ? 0 : r.head}%` }} title="menggenang" />
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-slate-600">
          <span>
            <b className="text-sky-600">■</b> lolos {Math.round(r.passed)} mL
          </span>
          <span>
            <b className="text-amber-800">■</b> tertahan {Math.round(r.retained)} mL
          </span>
          {r.head > 0.5 && phase !== 'idle' && (
            <span>
              <b className="text-sky-300">■</b> menggenang {Math.round(r.head)} mL
            </span>
          )}
        </div>
      </div>
      <table className="mt-2 w-full text-[11px] tabular-nums">
        <thead>
          <tr className="text-left text-slate-500">
            <th className="font-semibold">Sampel</th>
            <th className="text-right font-semibold">Lolos</th>
            <th className="text-right font-semibold">Tertahan</th>
            <th className="text-right font-semibold">Waktu</th>
          </tr>
        </thead>
        <tbody>
          {SAMPLE_IDS.map((sid) => {
            const q = percolation(SAMPLES[sid], s);
            return (
              <tr key={sid} className={sid === id ? 'font-bold text-slate-900' : 'text-slate-600'}>
                <td>{SAMPLES[sid].short}</td>
                <td className="text-right">{phase === 'idle' ? '—' : `${Math.round(q.passed)} mL`}</td>
                <td className="text-right">{phase === 'idle' ? '—' : `${Math.round(q.retained + q.head)} mL`}</td>
                <td className="text-right">{q.done && phase !== 'idle' ? `${SAMPLES[sid].physical.percolationSec} s` : '…'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] leading-snug text-slate-500">Air yang tertahan = daya simpan air (water holding capacity). Pori besar pasir meloloskan air cepat; pori halus liat menahan air dan membuatnya menggenang.</p>
    </Section>
  );
};

/* ----------------------------------------------------------- 3A tanaman --- */

const TanamanPanel: React.FC = () => {
  const id = useUji((s) => s.sample);
  const day = useUji((s) => Math.round(s.day));
  const r = plantResponse(SAMPLES[id], day);
  return (
    <Section title="Daya dukung tanaman" accent="#16a34a" right={<span className="text-[11px] font-bold text-slate-600">Hari {day}</span>}>
      <input type="range" min={0} max={30} value={day} onChange={(e) => setUji({ day: Number(e.target.value), dayPlaying: false })} className="h-1.5 w-full cursor-pointer" style={{ accentColor: '#16a34a' }} aria-label="Hari" />
      <div className="mt-2 flex flex-wrap gap-1.5">
        <StatusBadge tone={r.tone}>{r.status}</StatusBadge>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <Stat label="Tinggi" value={`${Math.round(r.heightCm)} cm`} color="#15803d" />
        <Stat label="Akar" value={`${Math.round(r.rootDepthCm)} cm`} color="#92400e" />
      </div>
      <div className="mt-2 space-y-1.5">
        <ShareBar label="Kebugaran tanaman (vigor)" value={r.vigor} color="#16a34a" />
        <ShareBar label="Stres" value={r.stress} color="#dc2626" />
        <ShareBar label="Kelembapan tanah" value={r.moisture} color="#0ea5e9" />
        <ShareBar label="Oksigen / aerasi akar" value={r.aeration} color="#a3a3a3" />
      </div>
      <p className="mt-2 rounded-xl bg-slate-50 p-2 text-[11px] leading-snug text-slate-600">
        {r.drought > 0.3
          ? 'Air cepat lolos dari pasir sehingga akar kekurangan air: daun menguning dan layu meski akar memanjang mencari air.'
          : r.hypoxia > 0.3
            ? 'Pori liat penuh air (tergenang) sehingga akar kekurangan oksigen, membusuk kecokelatan, dan daun menguning.'
            : 'Pori besar dan kecil seimbang: air tersimpan cukup, udara tetap masuk, akar tumbuh dalam dan sehat.'}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-1 text-[11px]">
        {SAMPLE_IDS.map((sid) => {
          const q = plantResponse(SAMPLES[sid], day);
          return (
            <div key={sid} className={`rounded-lg px-2 py-1 ${sid === id ? 'bg-emerald-50 ring-1 ring-emerald-200' : 'bg-slate-50'}`}>
              <b className="text-slate-800">{SAMPLES[sid].short}</b>
              <span className={`block ${q.tone === 'bad' ? 'text-red-600' : q.tone === 'warn' ? 'text-amber-700' : 'text-emerald-700'}`}>{q.status}</span>
            </div>
          );
        })}
      </div>
    </Section>
  );
};

/* ---------------------------------------------------------------- 3B pH --- */

const METHODS: PhMethod[] = ['universal', 'lakmus', 'meter'];

const PhScale: React.FC<{ ph: number | null }> = ({ ph }) => {
  const stops = Array.from({ length: 11 }, (_, i) => `${universalColor(4 + i * 0.5)} ${i * 10}%`).join(', ');
  return (
    <div className="mt-2">
      <div className="relative h-4 rounded-full" style={{ background: `linear-gradient(90deg, ${stops})` }}>
        {ph !== null && (
          <span className="absolute -top-1 h-6 w-1.5 -translate-x-1/2 rounded-full bg-slate-900 ring-2 ring-white" style={{ left: `${((ph - PH_MIN) / (PH_MAX - PH_MIN)) * 100}%` }} />
        )}
      </div>
      <div className="mt-0.5 flex justify-between text-[10px] font-semibold tabular-nums text-slate-500">
        {[4, 5, 6, 7, 8, 9].map((v) => (
          <span key={v}>{v}</span>
        ))}
      </div>
      <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
        {PH_CATEGORIES.map((c, i) => (
          <span key={c.label} className={`rounded px-1.5 py-0.5 ${ph !== null && phCategory(ph) === c.label ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>
            {c.label} {i === 0 ? '< 4,5' : i === PH_CATEGORIES.length - 1 ? '> 8,5' : `${fmt(PH_CATEGORIES[i - 1].max)}–${fmt(c.max)}`}
          </span>
        ))}
      </div>
    </div>
  );
};

const PhPanel: React.FC = () => {
  const id = useUji((s) => s.sample);
  const method = useUji((s) => s.phMethod);
  const tested = useUji((s) => s.phTested);
  const running = useUji((s) => s.phRunning);
  const ph = SAMPLES[id].chemical.ph;
  const done = tested[method].includes(id);
  const lm = litmus(ph);
  return (
    <Section title="Pengukuran pH tanah" accent="#7c3aed">
      <div className="grid grid-cols-3 gap-1">
        {METHODS.map((m) => (
          <Chip key={m} active={method === m} color="#7c3aed" onClick={() => setPhMethod(m)} disabled={!!running} className="!rounded-xl !px-1.5 text-[11px]">
            {METHOD_LABEL[m]}
          </Chip>
        ))}
      </div>
      <div className="mt-2 rounded-xl bg-slate-50 p-2 text-xs text-slate-700">
        {running ? (
          <span className="font-semibold text-violet-700">Sedang menguji {SAMPLES[running.sample].short}…</span>
        ) : !done ? (
          <span>
            Pilih sampel lalu tekan <b>{method === 'universal' ? 'Teteskan Indikator' : method === 'lakmus' ? 'Celupkan Kertas Lakmus' : 'Celupkan pH Meter'}</b>.
          </span>
        ) : method === 'universal' ? (
          <span className="flex items-center gap-2">
            <span className="h-6 w-6 rounded-md ring-1 ring-black/10" style={{ background: universalColor(ph) }} />
            Warna dicocokkan dengan bagan: <b>pH ≈ {Math.round(ph)}</b> ({phCategory(ph)})
          </span>
        ) : method === 'lakmus' ? (
          <span>
            Lakmus biru → <b>{lm.blueChanged ? 'merah' : 'tetap biru'}</b>, lakmus merah → <b>{lm.redChanged ? 'biru' : 'tetap merah'}</b>. Kesimpulan: <b>{lm.conclusion}</b>. Lakmus hanya membedakan asam/basa, tidak memberi angka pH.
          </span>
        ) : (
          <span>
            pH meter: <b className="text-base tabular-nums">{ph.toFixed(2).replace('.', ',')}</b> → <b>{phCategory(ph)}</b>
          </span>
        )}
      </div>
      <PhScale ph={done && method !== 'lakmus' ? ph : null} />
      <table className="mt-2 w-full text-[11px]">
        <thead>
          <tr className="text-left text-slate-500">
            <th className="font-semibold">Sampel</th>
            <th className="font-semibold">Univ.</th>
            <th className="font-semibold">Lakmus</th>
            <th className="text-right font-semibold">Meter</th>
          </tr>
        </thead>
        <tbody>
          {SAMPLE_IDS.map((sid) => {
            const p = SAMPLES[sid].chemical.ph;
            return (
              <tr key={sid} className={sid === id ? 'font-bold text-slate-900' : 'text-slate-600'}>
                <td>{SAMPLES[sid].short}</td>
                <td>{tested.universal.includes(sid) ? <span className="inline-block h-3 w-5 rounded-sm align-middle ring-1 ring-black/10" style={{ background: universalColor(p) }} /> : '—'}</td>
                <td>{tested.lakmus.includes(sid) ? litmus(p).conclusion : '—'}</td>
                <td className="text-right tabular-nums">{tested.meter.includes(sid) ? fmt(p) : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
};

/* -------------------------------------------------------------- 3B hara --- */

const LEVEL_TONE: Record<Level, 'good' | 'warn' | 'bad'> = { Tinggi: 'good', Sedang: 'warn', Rendah: 'bad' };

const HaraChart: React.FC<{ ph: number }> = ({ ph }) => {
  const W = 290;
  const H = 170;
  const L = 22;
  const R = W - 6;
  const T = 16;
  const B = H - 24;
  const x = (p: number) => L + ((p - PH_MIN) / (PH_MAX - PH_MIN)) * (R - L);
  const rowH = (B - T) / 3;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Grafik ketersediaan hara terhadap pH">
      <rect x={x(6)} y={T - 6} width={x(7.2) - x(6)} height={B - T + 6} fill="#22c55e" opacity={0.12} />
      <text x={(x(6) + x(7.2)) / 2} y={T - 8} fontSize={7.5} textAnchor="middle" fill="#15803d" fontWeight={700}>
        optimum 6,0–7,2
      </text>
      {NUTRIENTS.map((n, i) => {
        const cy = T + rowH * (i + 0.5);
        const ps = Array.from({ length: 61 }, (_, k) => PH_MIN + (k / 60) * (PH_MAX - PH_MIN));
        const up = ps.map((p) => `${x(p).toFixed(1)},${(cy - availability(n.id, p) * rowH * 0.42).toFixed(1)}`);
        const dn = ps.reverse().map((p) => `${x(p).toFixed(1)},${(cy + availability(n.id, p) * rowH * 0.42).toFixed(1)}`);
        return (
          <g key={n.id}>
            <polygon points={[...up, ...dn].join(' ')} fill={n.color} opacity={0.85} />
            <text x={L - 6} y={cy + 4} fontSize={11} fontWeight={800} textAnchor="end" fill="#0f172a">
              {n.id}
            </text>
          </g>
        );
      })}
      <line x1={L} x2={R} y1={B} y2={B} stroke="#334155" />
      {[4, 5, 6, 7, 8, 9].map((p) => (
        <text key={p} x={x(p)} y={B + 11} fontSize={8} textAnchor="middle" fill="#475569">
          {p}
        </text>
      ))}
      <text x={(L + R) / 2} y={H - 2} fontSize={8} textAnchor="middle" fill="#475569" fontWeight={600}>
        pH tanah
      </text>
      {SAMPLE_IDS.map((sid) => (
        <line key={sid} x1={x(SAMPLES[sid].chemical.ph)} x2={x(SAMPLES[sid].chemical.ph)} y1={B - 4} y2={B + 2} stroke={SAMPLES[sid].color} strokeWidth={2} />
      ))}
      <line x1={x(ph)} x2={x(ph)} y1={T - 4} y2={B} stroke="#dc2626" strokeWidth={2} strokeDasharray="5 3" />
      <circle cx={x(ph)} cy={B} r={3.5} fill="#dc2626" />
    </svg>
  );
};

const HaraPanel: React.FC = () => {
  const id = useUji((s) => s.sample);
  const tested = useUji((s) => s.npkTested.includes(id));
  const smp = SAMPLES[id];
  const ph = smp.chemical.ph;
  const n = nutrients(smp);
  const rec = sampleRecord(smp);
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `sampel-${id}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
  return (
    <Section title="Ketersediaan hara N-P-K" accent="#2563eb" right={<span className="text-[11px] font-bold tabular-nums text-red-600">pH {fmt(ph)}</span>}>
      <HaraChart ph={ph} />
      <div className="mt-1 space-y-1.5">
        {NUTRIENTS.map((d) => (
          <ShareBar key={d.id} label={`${d.label} · tersedia pada pH ini`} value={availability(d.id, ph)} color={d.color} />
        ))}
      </div>
      <div className="mt-2 rounded-xl bg-slate-50 p-2 text-xs">
        <p className="mb-1 font-bold text-slate-700">Hasil kit uji hara</p>
        {tested ? (
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge tone={LEVEL_TONE[n.N.level]}>N {n.N.level}</StatusBadge>
            <StatusBadge tone={LEVEL_TONE[n.P.level]}>P {n.P.level}</StatusBadge>
            <StatusBadge tone={LEVEL_TONE[n.K.level]}>K {n.K.level}</StatusBadge>
          </div>
        ) : (
          <p className="text-[11px] text-slate-500">Tekan “Uji Kit NPK” untuk meneteskan pereaksi ke ekstrak sampel ini.</p>
        )}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5 text-[11px]">
        <Stat label="Cacing" value={smp.biological.earthworm} />
        <Stat label="Pengurai" value={smp.biological.decomposer} />
        <Stat label="Daya dukung" value={plantSupport(smp)} color={plantSupport(smp) === 'Kurang' ? '#b91c1c' : '#15803d'} />
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-500">Hara paling mudah diserap akar pada pH 6,0–7,2. Di tanah terlalu masam atau basa pita menyempit: hara ada tetapi terikat dan sulit diserap (terutama P).</p>
      <button type="button" onClick={download} className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200">
        <FileJson className="h-3.5 w-3.5" />
        Unduh data sampel (JSON)
      </button>
    </Section>
  );
};

/* ----------------------------------------------------------- 3B lestari --- */

const LestariPanel: React.FC = () => {
  const year = useUji((s) => Math.round(s.year));
  const k = longTerm('kimia', year);
  const o = longTerm('organik', year);
  const rows: Array<{ label: string; k: string; o: string }> = [
    { label: 'pH', k: fmt(k.ph), o: fmt(o.ph) },
    { label: 'Bahan organik', k: `${fmt(k.organicPct)}%`, o: `${fmt(o.organicPct)}%` },
    { label: 'Struktur', k: k.structure, o: o.structure },
    { label: 'Cacing tanah', k: `${k.worms}/m²`, o: `${o.worms}/m²` },
    { label: 'Hasil panen', k: `${fmt(k.yieldTon)} t/ha`, o: `${fmt(o.yieldTon)} t/ha` },
  ];
  return (
    <Section title="Evaluasi keberlanjutan" accent="#15803d" right={<span className="text-[11px] font-bold text-slate-600">Tahun {year}</span>}>
      <input type="range" min={0} max={10} value={year} onChange={(e) => setUji({ year: Number(e.target.value), yearPlaying: false })} className="h-1.5 w-full cursor-pointer" style={{ accentColor: '#15803d' }} aria-label="Tahun" />
      <table className="mt-2 w-full text-[11px]">
        <thead>
          <tr className="text-left">
            <th className="font-semibold text-slate-500" />
            {(['kimia', 'organik'] as Practice[]).map((p) => (
              <th key={p} className="font-bold" style={{ color: PRACTICES[p].color }}>
                {PRACTICES[p].short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t border-slate-100 align-top">
              <td className="py-1 font-semibold text-slate-600">{r.label}</td>
              <td className="py-1 tabular-nums text-slate-800">{r.k}</td>
              <td className="py-1 tabular-nums text-slate-800">{r.o}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mb-1 mt-3 text-[11px] font-bold uppercase tracking-wide text-slate-500">Data uji jangka panjang</p>
      <table className="w-full text-[10.5px] tabular-nums">
        <thead>
          <tr className="text-slate-500">
            <th className="text-left font-semibold">Th</th>
            <th className="font-semibold">pH K/O</th>
            <th className="font-semibold">BO % K/O</th>
            <th className="font-semibold">Panen K/O</th>
          </tr>
        </thead>
        <tbody>
          {[0, 2, 4, 6, 8, 10].map((y) => {
            const a = longTerm('kimia', y);
            const b = longTerm('organik', y);
            return (
              <tr key={y} className={`text-center ${y === year ? 'bg-amber-50 font-bold text-slate-900' : 'text-slate-600'}`}>
                <td className="text-left">{y}</td>
                <td>
                  <span className="text-red-600">{fmt(a.ph)}</span> / <span className="text-green-700">{fmt(b.ph)}</span>
                </td>
                <td>
                  <span className="text-red-600">{fmt(a.organicPct)}</span> / <span className="text-green-700">{fmt(b.organicPct)}</span>
                </td>
                <td>
                  <span className="text-red-600">{fmt(a.yieldTon)}</span> / <span className="text-green-700">{fmt(b.yieldTon)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] leading-snug text-slate-500">
        Pupuk kimia tunggal memberi panen tinggi di awal, tetapi tanah makin masam, humus menipis, dan lapisan olah mengeras. Pemupukan organik berimbang menjaga pH, menambah humus dan cacing, sehingga panen stabil jangka panjang.
      </p>
    </Section>
  );
};

/* ------------------------------------------------------------------- dock --- */

const STATIONS_A: Array<{ id: Station3A; label: string }> = [
  { id: 'semua', label: 'Semua' },
  { id: 'tekstur', label: '1 Tekstur' },
  { id: 'perkolasi', label: '2 Perkolasi' },
  { id: 'tanaman', label: '3 Tanaman' },
];
const STATIONS_B: Array<{ id: Station3B; label: string }> = [
  { id: 'semua', label: 'Semua' },
  { id: 'ph', label: '1 pH' },
  { id: 'hara', label: '2 Hara NPK' },
  { id: 'lestari', label: '3 Keberlanjutan' },
];

const CatatButton: React.FC<{ onLog: () => void; disabled?: boolean }> = ({ onLog, disabled }) => {
  const [ok, setOk] = useState(false);
  return (
    <DockButton
      disabled={disabled}
      title="Simpan hasil ke Tabel Data Praktikum"
      onClick={() => {
        onLog();
        setOk(true);
        setTimeout(() => setOk(false), 1400);
      }}
    >
      {ok ? <Check className="h-4 w-4 text-emerald-600" /> : <ClipboardPlus className="h-4 w-4" />}
      {ok ? 'Tercatat' : 'Catat'}
    </DockButton>
  );
};

const Sep = () => <span className="mx-0.5 h-5 w-px bg-slate-200" />;

export const UjiDock: React.FC = () => {
  const sub = useUji((s) => s.sub);
  const st3a = useUji((s) => s.st3a);
  const st3b = useUji((s) => s.st3b);
  return (
    <>
      {(sub === '3a' ? STATIONS_A : STATIONS_B).map((s) => (
        <DockButton key={s.id} active={(sub === '3a' ? st3a : st3b) === s.id} onClick={() => setUji(sub === '3a' ? { st3a: s.id as Station3A } : { st3b: s.id as Station3B })}>
          {s.label}
        </DockButton>
      ))}
      <Sep />
      {sub === '3a' ? <DockA station={st3a} /> : <DockB station={st3b} />}
    </>
  );
};

const DockA: React.FC<{ station: Station3A }> = ({ station }) => {
  const sedPhase = useUji((s) => s.sedPhase);
  const percPhase = useUji((s) => s.percPhase);
  const playing = useUji((s) => s.dayPlaying);
  const day = useUji((s) => Math.round(s.day));
  const all = station === 'semua';
  return (
    <>
      {(all || station === 'tekstur') && (
        <DockButton primary onClick={shakeSediment} disabled={sedPhase === 'shake'}>
          <Shuffle className="h-4 w-4" />
          Kocok Tabung Sedimen
        </DockButton>
      )}
      {(all || station === 'perkolasi') && (
        <>
          <DockButton primary onClick={pourWater} disabled={percPhase === 'run'}>
            <Droplets className="h-4 w-4" />
            Tuang 100 mL Air
          </DockButton>
          {!all && (
            <DockButton onClick={resetPercolation} disabled={percPhase === 'idle'} title="Kosongkan gelas ukur dan ulangi">
              <RotateCcw className="h-4 w-4" />
              Ulangi
            </DockButton>
          )}
        </>
      )}
      {(all || station === 'tanaman') && (
        <>
          <DockButton primary={!all} onClick={() => setUji((s) => ({ dayPlaying: !s.dayPlaying, day: s.day >= 30 && !s.dayPlaying ? 0 : s.day }))}>
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? 'Jeda' : 'Time-lapse'}
          </DockButton>
          {!all && (
            <label className="flex items-center gap-1.5 px-1 text-[11px] font-bold text-slate-600">
              Hari
              <input type="range" min={0} max={30} value={day} onChange={(e) => setUji({ day: Number(e.target.value), dayPlaying: false })} className="h-1.5 w-28 cursor-pointer" style={{ accentColor: '#16a34a' }} aria-label="Hari" />
              <span className="w-5 tabular-nums">{day}</span>
            </label>
          )}
        </>
      )}
      {!all && (
        <>
          <Sep />
          <CatatButton onLog={station === 'tekstur' ? logTekstur : station === 'perkolasi' ? logPerkolasi : logTanaman} />
        </>
      )}
    </>
  );
};

const DockB: React.FC<{ station: Station3B }> = ({ station }) => {
  const method = useUji((s) => s.phMethod);
  const running = useUji((s) => s.phRunning);
  const npkRunning = useUji((s) => s.npkRunning);
  const testedAny = useUji((s) => s.phTested.universal.length + s.phTested.lakmus.length + s.phTested.meter.length > 0);
  const playing = useUji((s) => s.yearPlaying);
  const year = useUji((s) => Math.round(s.year));
  const all = station === 'semua';
  return (
    <>
      {(all || station === 'ph') && (
        <>
          {!all &&
            METHODS.map((m) => (
              <DockButton key={m} active={method === m} disabled={!!running} onClick={() => setPhMethod(m)}>
                {m === 'universal' ? 'Universal' : m === 'lakmus' ? 'Lakmus' : 'pH Meter'}
              </DockButton>
            ))}
          <DockButton primary onClick={runPhTest} disabled={!!running}>
            <TestTube className="h-4 w-4" />
            {method === 'universal' ? 'Teteskan Indikator' : method === 'lakmus' ? 'Celupkan Kertas Lakmus' : 'Celupkan pH Meter'}
          </DockButton>
        </>
      )}
      {(all || station === 'hara') && (
        <DockButton primary onClick={runNpkTest} disabled={!!npkRunning}>
          <FlaskConical className="h-4 w-4" />
          Uji Kit NPK
        </DockButton>
      )}
      {(all || station === 'lestari') && (
        <>
          <DockButton primary={!all} onClick={() => setUji((s) => ({ yearPlaying: !s.yearPlaying, year: s.year >= 10 && !s.yearPlaying ? 0 : s.year }))}>
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? 'Jeda' : 'Putar 10 Tahun'}
          </DockButton>
          {!all && (
            <label className="flex items-center gap-1.5 px-1 text-[11px] font-bold text-slate-600">
              Tahun
              <input type="range" min={0} max={10} value={year} onChange={(e) => setUji({ year: Number(e.target.value), yearPlaying: false })} className="h-1.5 w-24 cursor-pointer" style={{ accentColor: '#15803d' }} aria-label="Tahun" />
              <span className="w-5 tabular-nums">{year}</span>
            </label>
          )}
        </>
      )}
      {!all && (
        <>
          <Sep />
          <CatatButton onLog={station === 'ph' ? () => void logPh() : station === 'hara' ? logHara : logLestari} disabled={station === 'ph' && !testedAny} />
        </>
      )}
    </>
  );
};
