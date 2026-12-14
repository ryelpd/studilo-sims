import React, { useEffect, useMemo, useState } from 'react';
import { Dices, FileSpreadsheet, ImageDown, Plus, RotateCcw, Shuffle, Trash2, Undo2, X } from 'lucide-react';
import { Chip, DockButton, NumberInput, Section, StatusBadge } from '../ui';
import { KatexMath } from '../KatexMath';
import { useUi } from '../../../store/uiStore';
import { downloadCsv, downloadStagePng } from '../../../store/exportData';
import {
  STOCK_RANGE,
  addRow,
  clearSel,
  drawSamples,
  dsOf,
  eventOf,
  removeRow,
  renameCat,
  resetDraws,
  restoreSample,
  rowCount,
  setCase,
  setFreq,
  setGolongan,
  setHorizon,
  setMode,
  setSel,
  setStock,
  toggleCol,
  toggleRow,
  totalOf,
  useAnim,
  useStat,
  cellKey,
  type EventInfo,
} from '../../../store/statistikaStore';
import { CASES, CAT_HEADER, HORIZONS, MAX_ROWS, PRESETS, UNIT_NOUN, caseMeta, type Dataset, type DsId, type Sel } from '../../../data/statistika';
import { estimateCount, expectedFreq, sum, tally, twoWayTotals, type JoinMode } from '../../../math/statistika';
import { LIKELIHOOD_LABEL, fmtNum, likelihood, probTex, type ProbFormat } from '../../../math/fraction';

/* ============================================================================
 * Modul 4 HUD: case picker (nav), inspector (event A, P(A), F_h / stock
 * estimate, live data editor, sampler tally, export) and the dock actions.
 * ========================================================================== */

const texNum = (x: number, dec = 2) => fmtNum(x, dec).replace(/,/g, '{,}');
const texText = (s: string) => `\\text{${s.replace(/[{}\\]/g, '')}}`;

/** "\tfrac{18}{120} = \tfrac{3}{20}" / "\tfrac{18}{120} = 0{,}15" / "… = 15\%". */
function pTex(nA: number, nS: number, fmt: ProbFormat) {
  if (nS <= 0) return '\\text{–}';
  return fmt === 'pecahan' ? probTex(nA, nS, fmt) : `\\tfrac{${nA}}{${nS}} = ${probTex(nA, nS, fmt)}`;
}
/** Value only (simplified fraction / decimal / percent). */
const pVal = (nA: number, nS: number, fmt: ProbFormat) => probTex(nA, nS, fmt, false);

function useActive() {
  const caseId = useStat((s) => s.caseId);
  const golongan = useStat((s) => s.golongan);
  const ds = dsOf({ caseId, golongan });
  const d = useStat((s) => s[ds]);
  const sel = useStat((s) => s.sel[ds]);
  const ev = useMemo(() => eventOf(ds, d, sel), [ds, d, sel]);
  return { caseId, golongan, ds, d, sel, ev };
}

/* ----------------------------------------------------------------- nav --- */

export const StatistikaNav: React.FC = () => {
  const { caseId, golongan, ds, sel } = useActive();
  return (
    <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1.5">
      {CASES.map((c) => (
        <Chip key={c.id} active={caseId === c.id} color={c.accent} onClick={() => setCase(c.id)}>
          <span className="opacity-60">{c.no}</span>
          {c.nav}
        </Chip>
      ))}
      {caseId === 'golongan' && (
        <>
          <span className="mx-1 h-5 w-px bg-slate-300" />
          <Chip active={golongan === 'darah'} color="#dc2626" onClick={() => setGolongan('darah')}>
            Golongan darah
          </Chip>
          <Chip active={golongan === 'ekskul'} color="#6366f1" onClick={() => setGolongan('ekskul')}>
            Ekskul
          </Chip>
        </>
      )}
      {caseId === 'transport' && (
        <>
          <span className="mx-1 h-5 w-px bg-slate-300" />
          <ModeToggle ds={ds} mode={sel.mode} />
        </>
      )}
    </div>
  );
};

const ModeToggle: React.FC<{ ds: DsId; mode: JoinMode }> = ({ ds, mode }) => (
  <div className="flex items-center gap-0.5 rounded-full bg-slate-100 p-0.5" title="Cara menggabungkan baris dan kolom">
    {(['dan', 'atau'] as JoinMode[]).map((m) => (
      <button
        key={m}
        type="button"
        onClick={() => setMode(ds, m)}
        className={`rounded-full px-3 py-1 text-xs font-bold transition ${mode === m ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
      >
        {m === 'dan' ? 'dan (irisan)' : 'atau (gabungan)'}
      </button>
    ))}
  </div>
);

/* ----------------------------------------------------------- inspector --- */

export const StatistikaPanel: React.FC = () => {
  const { caseId, ds, d, sel, ev } = useActive();
  const meta = caseMeta(caseId);
  return (
    <div className="space-y-3">
      <Section title={`Studi kasus ${meta.no}`} accent={meta.accent}>
        <div className="mb-1 text-sm font-bold text-slate-900">{meta.title}</div>
        <p className="text-xs leading-relaxed text-slate-600">{meta.context}</p>
      </Section>
      <EventSection ds={ds} d={d} sel={sel} ev={ev} />
      <ProbSection ds={ds} ev={ev} />
      {ds === 'cuaca' && <HorizonSection ev={ev} />}
      {ds === 'panen' && <StockSection ev={ev} />}
      <EditorSection ds={ds} d={d} />
      <SamplerSection ds={ds} ev={ev} />
      <ExportSection ds={ds} d={d} />
    </div>
  );
};

const Check: React.FC<{ on: boolean; color: string; onClick: () => void; children: React.ReactNode }> = ({ on, color, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold transition ${on ? 'bg-amber-50 text-amber-900 ring-2 ring-amber-400' : 'text-slate-700 hover:bg-slate-100'}`}
  >
    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${on ? 'border-amber-500 bg-amber-500' : 'border-slate-300 bg-white'}`}>
      {on && (
        <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="white" strokeWidth={2.2}>
          <path d="M2.5 6.2 5 8.6 9.6 3.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
    <span className="truncate">{children}</span>
  </button>
);

const sameSel = (a: Sel, b: Sel) =>
  a.rows.length === b.rows.length && a.cols.length === b.cols.length && a.rows.every((r) => b.rows.includes(r)) && a.cols.every((c) => b.cols.includes(c)) && (a.cols.length === 0 || a.rows.length === 0 || a.mode === b.mode);

const EventSection: React.FC<{ ds: DsId; d: Dataset; sel: Sel; ev: EventInfo }> = ({ ds, d, sel, ev }) => (
  <Section
    title="Kejadian A"
    accent="#f59e0b"
    right={
      !ev.empty && (
        <button type="button" onClick={() => clearSel(ds)} className="flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100">
          <X className="h-3 w-3" /> Hapus
        </button>
      )
    }
  >
    <div className="mb-2 flex flex-wrap gap-1">
      {PRESETS[ds].map((p) => (
        <Chip key={p.label} active={sameSel(sel, p.sel)} color="#d97706" onClick={() => setSel(ds, p.sel)}>
          {p.label}
        </Chip>
      ))}
    </div>
    {d.kind === 'one' ? (
      <div className="grid grid-cols-2 gap-1">
        {d.cats.map((c) => (
          <Check key={c.id} on={sel.rows.includes(c.id)} color={c.color} onClick={() => toggleRow(ds, c.id)}>
            {c.label}
          </Check>
        ))}
      </div>
    ) : (
      <div className="space-y-2">
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">Baris · moda</div>
          <div className="grid grid-cols-2 gap-1">
            {d.rows.map((c) => (
              <Check key={c.id} on={sel.rows.includes(c.id)} color={c.color} onClick={() => toggleRow(ds, c.id)}>
                {c.label}
              </Check>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">Kolom · kedatangan</div>
          <div className="grid grid-cols-2 gap-1">
            {d.cols.map((c) => (
              <Check key={c.id} on={sel.cols.includes(c.id)} color={c.color} onClick={() => toggleCol(ds, c.id)}>
                {c.label}
              </Check>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Gabungkan baris & kolom</span>
          <ModeToggle ds={ds} mode={sel.mode} />
        </div>
      </div>
    )}
    <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-2 text-xs font-semibold leading-relaxed text-amber-900">
      {ev.empty ? 'Belum ada kejadian dipilih. Klik data di kanvas atau centang di atas.' : <>A = {ev.label}</>}
    </p>
  </Section>
);

const ProbSection: React.FC<{ ds: DsId; ev: EventInfo }> = ({ ds, ev }) => {
  const fmt = useUi((s) => s.probFormat);
  const noun = UNIT_NOUN[ds];
  const lk = ev.nS > 0 ? likelihood(ev.nA / ev.nS) : null;
  return (
    <Section title="Peluang kejadian A" accent="#4f46e5" right={lk && !ev.empty ? <StatusBadge tone="info">{LIKELIHOOD_LABEL[lk]}</StatusBadge> : undefined}>
      <div className="mb-2 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-amber-50 px-3 py-2 text-center">
          <div className="text-[11px] font-bold text-amber-700">n(A)</div>
          <div className="text-xl font-extrabold tabular-nums text-amber-900">{ev.empty ? '–' : fmtNum(ev.nA, 0)}</div>
        </div>
        <div className="rounded-xl bg-slate-100 px-3 py-2 text-center">
          <div className="text-[11px] font-bold text-slate-500">n(S) · banyak {noun}</div>
          <div className="text-xl font-extrabold tabular-nums text-slate-900">{fmtNum(ev.nS, 0)}</div>
        </div>
      </div>
      {ev.nS === 0 ? (
        <p className="text-xs text-slate-500">Data masih kosong — isi frekuensi di Editor Data.</p>
      ) : ev.empty ? (
        <div className="text-center text-slate-700">
          <KatexMath tex={'P(A) = \\dfrac{n(A)}{n(S)}'} display />
        </div>
      ) : (
        <div className="overflow-x-auto text-[13px] text-slate-900">
          <KatexMath tex={`P(A) = \\dfrac{n(A)}{n(S)} = ${pTex(ev.nA, ev.nS, fmt)}`} display />
        </div>
      )}
      {ev.parts && !ev.empty && (
        <div className="mt-1 rounded-lg bg-slate-50 px-2 py-1.5 text-xs text-slate-700">
          {ev.mode === 'atau' ? (
            <>
              <div className="mb-1 font-semibold">“atau” = gabungan: siswa di baris terpilih ditambah siswa di kolom terpilih, lalu kurangi yang terhitung dua kali.</div>
              <div className="overflow-x-auto">
                <KatexMath tex={`n(A) = ${texNum(ev.parts.nR, 0)} + ${texNum(ev.parts.nC, 0)} - ${texNum(ev.parts.nRC, 0)} = ${texNum(ev.parts.nUnion, 0)}`} />
              </div>
            </>
          ) : (
            <div className="font-semibold">“dan” = irisan: hanya siswa yang memenuhi kedua syarat sekaligus (sel yang bersilangan).</div>
          )}
        </div>
      )}
    </Section>
  );
};

const HorizonSection: React.FC<{ ev: EventInfo }> = ({ ev }) => {
  const fmt = useUi((s) => s.probFormat);
  const n = useStat((s) => s.horizon);
  const fh = expectedFreq(ev.nA, ev.nS, n);
  return (
    <Section title="Frekuensi harapan" accent="#0284c7">
      <p className="mb-2 text-xs text-slate-600">Perkiraan banyak hari kejadian A dalam n hari ke depan, jika pola cuaca bulan ini berlanjut.</p>
      <div className="mb-2 flex flex-wrap items-center gap-1">
        {HORIZONS.map((h) => (
          <Chip key={h} active={n === h} color="#0284c7" onClick={() => setHorizon(h)}>
            {h} hari
          </Chip>
        ))}
        <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-slate-500">
          n = <NumberInput value={n} onChange={setHorizon} width="w-16" ariaLabel="Banyak hari" />
        </span>
      </div>
      {ev.empty || ev.nS === 0 ? (
        <p className="text-xs text-slate-500">Pilih kejadian A dulu (mis. “Turun hujan”).</p>
      ) : (
        <div className="overflow-x-auto text-[13px] text-slate-900">
          <KatexMath tex={`F_h = P(A) \\times n = ${pVal(ev.nA, ev.nS, fmt)} \\times ${texNum(n, 0)} = ${texNum(fh, 2)}\\ ${texText('hari')}`} display />
        </div>
      )}
    </Section>
  );
};

const StockSection: React.FC<{ ev: EventInfo }> = ({ ev }) => {
  const fmt = useUi((s) => s.probFormat);
  const N = useStat((s) => s.stockN);
  const est = estimateCount(ev.nA, ev.nS, N);
  return (
    <Section title="Perkiraan isi stok" accent="#d97706">
      <p className="mb-2 text-xs text-slate-600">Gudang berisi N mangga dari kebun yang sama. Berapa yang diperkirakan termasuk kejadian A?</p>
      <div className="mb-2 flex items-center gap-2">
        <input
          type="range"
          min={STOCK_RANGE[0]}
          max={STOCK_RANGE[1]}
          step={50}
          value={Math.min(STOCK_RANGE[1], Math.max(STOCK_RANGE[0], N))}
          onChange={(e) => setStock(Number(e.target.value))}
          className="h-1.5 flex-1 cursor-pointer"
          style={{ accentColor: '#d97706' }}
          aria-label="Banyak stok N"
        />
        <NumberInput value={N} onChange={setStock} width="w-20" ariaLabel="Stok N" />
      </div>
      {ev.empty || ev.nS === 0 ? (
        <p className="text-xs text-slate-500">Pilih kejadian A dulu (mis. “Super”).</p>
      ) : (
        <>
          <div className="overflow-x-auto text-[13px] text-slate-900">
            <KatexMath tex={`P(A) \\times N = ${pVal(ev.nA, ev.nS, fmt)} \\times ${texNum(N, 0)} = ${texNum(est, 2)}`} display />
          </div>
          <p className="text-xs font-semibold text-amber-800">≈ {fmtNum(Math.round(est), 0)} buah diperkirakan termasuk A.</p>
        </>
      )}
    </Section>
  );
};

/* ---------------------------------------------------------- data editor --- */

const LabelInput: React.FC<{ value: string; onCommit: (v: string) => void }> = ({ value, onCommit }) => {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <input
      aria-label="Nama kategori"
      value={text}
      maxLength={28}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => (text.trim() ? onCommit(text) : setText(value))}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-xs font-semibold text-slate-800 outline-none hover:border-slate-200 focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
    />
  );
};

const EditorSection: React.FC<{ ds: DsId; d: Dataset }> = ({ ds, d }) => {
  const full = rowCount(d) >= MAX_ROWS;
  return (
    <Section title="Editor data" accent="#0f766e" right={<span className="text-[11px] font-semibold text-slate-400">frekuensi bulat ≥ 0</span>}>
      {d.kind === 'one' ? (
        <div className="space-y-1">
          <div className="flex items-center gap-1 px-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            <span className="flex-1">{CAT_HEADER[ds]}</span>
            <span className="w-16 text-right">f</span>
            <span className="w-6" />
          </div>
          {d.cats.map((c, i) => (
            <div key={c.id} className="flex items-center gap-1">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: c.color }} />
              <LabelInput value={c.label} onCommit={(v) => renameCat(ds, c.id, v)} />
              <NumberInput value={d.freq[i]} onChange={(v) => setFreq(ds, c.id, v)} width="w-16" ariaLabel={`Frekuensi ${c.label}`} />
              <RowDelete show={!!c.custom} onClick={() => removeRow(ds, c.id)} />
            </div>
          ))}
          <div className="flex items-center gap-1 border-t border-slate-200 px-1 pt-1.5 text-xs font-bold text-slate-700">
            <span className="flex-1">Jumlah n(S)</span>
            <span className="w-16 text-right tabular-nums">{fmtNum(sum(d.freq), 0)}</span>
            <span className="w-6" />
          </div>
        </div>
      ) : (
        <TwoWayEditor ds={ds} d={d} />
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          disabled={full}
          onClick={() => addRow(ds)}
          className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" /> Tambah baris
        </button>
        <button type="button" onClick={() => restoreSample(ds)} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200">
          <Undo2 className="h-3.5 w-3.5" /> Kembalikan data contoh
        </button>
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-slate-500">Angka juga bisa diubah langsung di kanvas: klik kotak angka (✎). Mengubah data mengosongkan hasil sampel.</p>
    </Section>
  );
};

const RowDelete: React.FC<{ show: boolean; onClick: () => void }> = ({ show, onClick }) =>
  show ? (
    <button type="button" title="Hapus baris" onClick={onClick} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600">
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  ) : (
    <span className="w-6 shrink-0" />
  );

const TwoWayEditor: React.FC<{ ds: DsId; d: Extract<Dataset, { kind: 'two' }> }> = ({ ds, d }) => {
  const t = twoWayTotals(d.cells);
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1 px-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
        <span className="flex-1">Moda</span>
        {d.cols.map((c) => (
          <span key={c.id} className="w-14 text-right" style={{ color: c.color }}>
            {c.label}
          </span>
        ))}
        <span className="w-6" />
      </div>
      {d.rows.map((r, i) => (
        <div key={r.id} className="flex items-center gap-1">
          <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: r.color }} />
          <LabelInput value={r.label} onCommit={(v) => renameCat(ds, r.id, v)} />
          {d.cols.map((c, j) => (
            <NumberInput key={c.id} value={d.cells[i][j]} onChange={(v) => setFreq(ds, cellKey(r.id, c.id), v)} width="w-14" ariaLabel={`${r.label} ${c.label}`} />
          ))}
          <RowDelete show={!!r.custom} onClick={() => removeRow(ds, r.id)} />
        </div>
      ))}
      <div className="flex items-center gap-1 border-t border-slate-200 px-1 pt-1.5 text-xs font-bold text-slate-700">
        <span className="flex-1">Jumlah · n(S) = {fmtNum(t.total, 0)}</span>
        {t.colTot.map((v, j) => (
          <span key={j} className="w-14 text-right tabular-nums">
            {fmtNum(v, 0)}
          </span>
        ))}
        <span className="w-6" />
      </div>
    </div>
  );
};

/* ------------------------------------------------------------- sampler --- */

const SamplerSection: React.FC<{ ds: DsId; ev: EventInfo }> = ({ ds, ev }) => {
  const fmt = useUi((s) => s.probFormat);
  const draws = useStat((s) => s.draws[ds]);
  const n = draws.length;
  const kA = useMemo(() => Object.entries(tally(draws)).reduce((s, [k, v]) => (ev.has(k) ? s + v : s), 0), [draws, ev]);
  return (
    <Section title="Sampel acak" accent="#f59e0b" right={<span className="text-xs font-bold tabular-nums text-slate-600">n = {fmtNum(n, 0)}</span>}>
      <p className="mb-1.5 text-xs leading-relaxed text-slate-600">
        Setiap {UNIT_NOUN[ds]} punya kesempatan sama untuk terambil, jadi kategori yang datanya lebih banyak lebih sering muncul.
      </p>
      {n > 0 && !ev.empty ? (
        <div className="overflow-x-auto text-[13px] text-slate-900">
          <KatexMath tex={`\\frac{${texText('A terambil')}}{n} = ${pTex(kA, n, fmt)} \\quad P(A) = ${pVal(ev.nA, ev.nS, fmt)}`} display />
        </div>
      ) : (
        <p className="text-xs text-slate-500">{n === 0 ? 'Belum ada sampel. Gunakan tombol di dock bawah.' : 'Pilih kejadian A untuk membandingkan.'}</p>
      )}
    </Section>
  );
};

/* -------------------------------------------------------------- export --- */

function exportCsv(ds: DsId, d: Dataset) {
  if (d.kind === 'two') {
    const t = twoWayTotals(d.cells);
    downloadCsv(
      `peluanglab-${ds}.csv`,
      [CAT_HEADER[ds], ...d.cols.map((c) => c.label), 'Jumlah'],
      [...d.rows.map((r, i) => [r.label, ...d.cells[i], t.rowTot[i]]), ['Jumlah', ...t.colTot, t.total]],
    );
  } else {
    const total = sum(d.freq);
    downloadCsv(
      `peluanglab-${ds}.csv`,
      [CAT_HEADER[ds], 'Frekuensi', 'Frekuensi relatif'],
      [...d.cats.map((c, i) => [c.label, d.freq[i], total ? Number((d.freq[i] / total).toFixed(4)) : 0]), ['Jumlah', total, total ? 1 : 0]],
    );
  }
}

const ExportSection: React.FC<{ ds: DsId; d: Dataset }> = ({ ds, d }) => (
  <Section title="Ekspor laporan" accent="#64748b">
    <div className="flex flex-wrap gap-1.5">
      <button type="button" onClick={() => exportCsv(ds, d)} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200">
        <FileSpreadsheet className="h-3.5 w-3.5" /> CSV data
      </button>
      <button type="button" onClick={() => downloadStagePng(`peluanglab-${ds}.png`)} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200">
        <ImageDown className="h-3.5 w-3.5" /> PNG kanvas
      </button>
    </div>
    <p className="mt-1.5 text-[11px] text-slate-500">n(S) saat ini: {fmtNum(totalOf(d), 0)} {UNIT_NOUN[ds]}.</p>
  </Section>
);

/* ---------------------------------------------------------------- dock --- */

export const StatistikaDock: React.FC = () => {
  const { ds, d } = useActive();
  const draws = useStat((s) => s.draws[ds].length);
  const busy = useAnim((a) => a.cur !== null);
  const empty = totalOf(d) === 0;
  return (
    <>
      <DockButton primary disabled={empty} onClick={() => drawSamples(1)} title="Ambil satu sampel acak dari populasi (dengan animasi)">
        <Shuffle className="h-4 w-4" /> Ambil 1 Sampel Acak
      </DockButton>
      <DockButton disabled={empty} onClick={() => drawSamples(10)} title="Ambil 10 sampel acak berturut-turut">
        <Dices className="h-4 w-4" /> Ambil 10
      </DockButton>
      <span className="mx-0.5 h-6 w-px bg-slate-200" />
      <DockButton disabled={rowCount(d) >= MAX_ROWS} onClick={() => addRow(ds)} title="Tambah kategori data baru">
        <Plus className="h-4 w-4" /> Tambah Baris Data
      </DockButton>
      <DockButton disabled={draws === 0 && !busy} onClick={() => resetDraws(ds)} title="Kosongkan hasil sampel acak">
        <RotateCcw className="h-4 w-4" /> Reset tally
      </DockButton>
    </>
  );
};
