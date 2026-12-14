import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Stage, useStage } from '../canvas/Stage';
import { Card } from '../canvas/Card';
import { useUi } from '../../store/uiStore';
import {
  closeEditor,
  dsOf,
  eventOf,
  freqOf,
  getStat,
  setFreq,
  tokensOf,
  totalOf,
  useEdit,
  useStat,
  type EventInfo,
} from '../../store/statistikaStore';
import { UNIT_NOUN, type DsId, type OneWayDs, type TwoWayDs } from '../../data/statistika';
import { estimateCount, expectedFreq } from '../../math/statistika';
import { LIKELIHOOD_LABEL, fmtNum, likelihood, type ProbFormat } from '../../math/fraction';
import { TwoWayTable } from './statistika/TwoWayTable';
import { Donut, FreqTable, HBarChart, StockBar, VBarChart } from './statistika/Charts';
import { PopulationGrid, SamplerFx, SamplerRunner, Tray, gridLayout } from './statistika/Population';
import { INK, LINE, MUTED, MathRow, StatDefs, fitFont, probParts, probValuePart, type MPart } from './statistika/kit';

/* ============================================================================
 * Modul 4 — Lab Peluang Berbasis Informasi Statistika (world 1600 × 1000).
 * Left card: the case's chart + data table (click to pick event A, click a
 * number to edit it) and the P(A) result strip. Right card: the population
 * as tokens + the random-sampler tray.
 * ========================================================================== */

const WORLD = { w: 1600, h: 1000 };
const LEFT = { x: 20, y: 20, w: 870, h: 960 };
const RIGHT = { x: 910, y: 20, w: 670, h: 960 };
const GRID = { x: 934, y: 122, w: 622, h: 446 };
const TRAY = { x: 934, y: 604, w: 622, h: 356 };
const STRIP = { x: 44, y: 768, w: 822, h: 196 };

export const StatistikaScene: React.FC = () => {
  const caseId = useStat((s) => s.caseId);
  const golongan = useStat((s) => s.golongan);
  const ds = dsOf({ caseId, golongan });
  const d = useStat((s) => s[ds]);
  const sel = useStat((s) => s.sel[ds]);
  const draws = useStat((s) => s.draws[ds]);
  const horizon = useStat((s) => s.horizon);
  const stockN = useStat((s) => s.stockN);
  const fmt = useUi((s) => s.probFormat);
  const ev = useMemo(() => eventOf(ds, d, sel), [ds, d, sel]);
  const tokens = useMemo(() => tokensOf(d), [d]);
  const layout = useMemo(() => gridLayout(tokens.keys.length, GRID.x, GRID.y, GRID.w, GRID.h), [tokens]);
  const noun = UNIT_NOUN[ds];
  const nS = totalOf(d);

  const title =
    ds === 'transport'
      ? 'Moda Transportasi & Kedatangan'
      : ds === 'cuaca'
        ? 'Rekap Cuaca Harian'
        : ds === 'darah'
          ? 'Golongan Darah Siswa'
          : ds === 'ekskul'
            ? 'Minat Ekstrakurikuler Siswa'
            : 'Kontrol Kualitas Panen Mangga';
  const subtitle =
    ds === 'transport'
      ? `Survei ${fmtNum(nS, 0)} siswa SMP · tabel dua arah: cara berangkat × kedatangan`
      : ds === 'cuaca'
        ? `Catatan ${fmtNum(nS, 0)} hari bulan ini · diagram batang & tabel frekuensi`
        : ds === 'panen'
          ? `Sampel ${fmtNum(nS, 0)} mangga kebun sekolah · peluang empiris & perkiraan stok`
          : `Data ${fmtNum(nS, 0)} siswa satu kelas · diagram lingkaran & tabel frekuensi`;

  // case-specific third line of the result strip
  let extra: MPart[] | null = null;
  if (!ev.empty && nS > 0) {
    if (ds === 'cuaca') {
      extra = [{ sub: ['F', 'h'] }, ' = P(A) × n = ', probValuePart(ev.nA, ev.nS, fmt), ` × ${fmtNum(horizon, 0)} = ${fmtNum(expectedFreq(ev.nA, ev.nS, horizon), 2)} hari`];
    } else if (ds === 'panen') {
      extra = ['Perkiraan = P(A) × N = ', probValuePart(ev.nA, ev.nS, fmt), ` × ${fmtNum(stockN, 0)} = ${fmtNum(estimateCount(ev.nA, ev.nS, stockN), 2)} buah`];
    } else if (ev.parts && ev.mode === 'atau') {
      const p = ev.parts;
      extra = [`n(A) = ${fmtNum(p.nR, 0)} + ${fmtNum(p.nC, 0)} − ${fmtNum(p.nRC, 0)} = ${fmtNum(p.nUnion, 0)}   (yang dihitung dua kali dikurangi)`];
    } else if (ev.parts) {
      extra = [`n(A) = ${fmtNum(ev.nA, 0)} siswa yang memenuhi kedua syarat sekaligus`];
    } else {
      extra = [`Tingkat kemungkinan: ${LIKELIHOOD_LABEL[likelihood(ev.nA / ev.nS)]}`];
    }
  }

  return (
    <Stage world={WORLD} overlay={<CellEditor ds={ds} />}>
      <StatDefs />
      <SamplerRunner />
      <Card x={LEFT.x} y={LEFT.y} w={LEFT.w} h={LEFT.h} title={title} subtitle={subtitle} accent="#4f46e5">
        {d.kind === 'two' && <TransportBody ds={ds} d={d} ev={ev} />}
        {d.kind === 'one' && ds === 'cuaca' && <VBarChart ds={ds} d={d} ev={ev} x={50} y={125} w={810} h={625} unit={noun} />}
        {d.kind === 'one' && (ds === 'darah' || ds === 'ekskul') && <GolonganBody ds={ds} d={d} ev={ev} noun={noun} />}
        {d.kind === 'one' && ds === 'panen' && <PanenBody ds={ds} d={d} ev={ev} stockN={stockN} />}
        <ResultStrip ev={ev} fmt={fmt} extra={extra} />
      </Card>
      <Card
        x={RIGHT.x}
        y={RIGHT.y}
        w={RIGHT.w}
        h={RIGHT.h}
        title="Populasi & Sampel Acak"
        subtitle={`${fmtNum(nS, 0)} ${noun} · 1 ikon = ${tokens.per > 1 ? `±${fmtNum(tokens.per, 0)}` : '1'} ${noun}`}
        accent="#f59e0b"
      >
        <PopulationGrid ds={ds} d={d} tokens={tokens.keys} layout={layout} ev={ev} area={GRID} />
        <Tray ds={ds} d={d} ev={ev} draws={draws} box={TRAY} fmt={fmt} />
      </Card>
      <SamplerFx ds={ds} d={d} tokens={tokens.keys} layout={layout} tray={TRAY} />
    </Stage>
  );
};

/* ------------------------------------------------------------- bodies --- */

const TransportBody: React.FC<{ ds: DsId; d: TwoWayDs; ev: EventInfo }> = ({ ds, d, ev }) => (
  <g>
    <TwoWayTable ds={ds} d={d} ev={ev} x={50} y={125} w={810} bottom={700} />
    <text x={455} y={722} textAnchor="middle" fontSize={19} fontWeight={600} fill={MUTED}>
      Klik sel → “baris dan kolom” · klik judul baris / kolom → pilih seluruhnya
    </text>
    <text x={455} y={748} textAnchor="middle" fontSize={19} fontWeight={600} fill={MUTED}>
      Mode “atau” di panel kanan menggabungkan baris dan kolom · ✎ = ubah angka
    </text>
  </g>
);

const GolonganBody: React.FC<{ ds: DsId; d: OneWayDs; ev: EventInfo; noun: string }> = ({ ds, d, ev, noun }) => (
  <g>
    <text x={50} y={140} fontSize={22} fontWeight={800} fill={INK}>
      Diagram lingkaran
    </text>
    <Donut ds={ds} d={d} ev={ev} cx={282} cy={468} R={212} unit={noun} />
    <FreqTable ds={ds} d={d} ev={ev} x={548} y={118} w={312} bottom={720} header={ds === 'darah' ? 'Golongan darah' : 'Ekskul'} />
  </g>
);

const PanenBody: React.FC<{ ds: DsId; d: OneWayDs; ev: EventInfo; stockN: number }> = ({ ds, d, ev, stockN }) => {
  const color = ev.rowIdx.length === 1 ? d.cats[ev.rowIdx[0]].color : '#f59e0b';
  const label = ev.rowIdx.map((i) => d.cats[i].phrase).join(' / ');
  return (
    <g>
      <HBarChart ds={ds} d={d} ev={ev} x={50} y={125} w={810} bottom={580} unit="buah" />
      <StockBar x={50} y={622} w={810} N={stockN} p={ev.nS ? ev.nA / ev.nS : 0} est={estimateCount(ev.nA, ev.nS, stockN)} label={label} color={color} empty={ev.empty} />
      <text x={455} y={730} textAnchor="middle" fontSize={18} fontWeight={600} fill={MUTED}>
        Bagian berwarna = P(A) dari stok · ubah N di panel kanan
      </text>
    </g>
  );
};

/* -------------------------------------------------------- result strip --- */

const ResultStrip: React.FC<{ ev: EventInfo; fmt: ProbFormat; extra: MPart[] | null }> = ({ ev, fmt, extra }) => {
  const b = STRIP;
  const label = ev.empty ? '' : ev.label;
  return (
    <g>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={20} fill="#f8fafc" stroke={LINE} strokeWidth={2} />
      {ev.empty ? (
        <g>
          <text x={b.x + b.w / 2} y={b.y + 84} textAnchor="middle" fontSize={26} fontWeight={800} fill={INK}>
            Pilih kejadian A
          </text>
          <text x={b.x + b.w / 2} y={b.y + 122} textAnchor="middle" fontSize={20} fontWeight={600} fill={MUTED}>
            Klik batang, irisan, baris, atau sel data — atau gunakan kejadian cepat di panel kanan.
          </text>
        </g>
      ) : (
        <g>
          <text x={b.x + 24} y={b.y + 38} fontSize={fitFont(`A = ${label}`, 25, b.w - 48)} fontWeight={700} fill={INK}>
            <tspan fontWeight={800} fill="#b45309">
              A
            </tspan>{' '}
            = {label}
          </text>
          <MathRow x={b.x + 24} y={b.y + 108} fs={38} weight={800} parts={['P(A) = ', { f: ['n(A)', 'n(S)'] }, ' = ', ...probParts(ev.nA, ev.nS, fmt)]} />
          {extra && <MathRow x={b.x + 24} y={b.y + 168} fs={24} weight={700} color="#334155" parts={extra} />}
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------- in-place editor --- */

const CellEditor: React.FC<{ ds: DsId }> = ({ ds }) => {
  const target = useEdit((e) => e.target);
  if (!target || target.ds !== ds) return null;
  return <EditorInput key={`${target.ds}:${target.key}`} />;
};

const EditorInput: React.FC = () => {
  const map = useStage();
  const target = useEdit((e) => e.target)!;
  const ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(() => String(freqOf(getStat()[target.ds], target.key)));
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const commit = () => {
    if (done.current) return;
    done.current = true;
    const v = Number(text.replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
    if (text.trim() !== '' && Number.isFinite(v)) setFreq(target.ds, target.key, v);
    closeEditor();
  };
  const [x, y] = map.toScreen(target.x, target.y);
  const w = target.w * map.s;
  const h = target.h * map.s;
  return (
    <div data-hud className="pointer-events-auto absolute" style={{ left: x, top: y, width: w, height: h }}>
      <input
        ref={ref}
        aria-label="Ubah frekuensi"
        inputMode="numeric"
        value={text}
        onChange={(e) => setText(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') {
            done.current = true;
            closeEditor();
          }
        }}
        className="h-full w-full rounded-xl border-[3px] border-sky-500 bg-white text-center font-extrabold tabular-nums text-slate-900 shadow-lg outline-none ring-4 ring-sky-200"
        style={{ fontSize: Math.max(14, h * 0.5) }}
      />
    </div>
  );
};
