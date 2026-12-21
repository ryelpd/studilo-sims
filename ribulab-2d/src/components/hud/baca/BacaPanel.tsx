import React, { useEffect, useRef } from 'react';
import { Eraser, Eye, EyeOff, Layers, PanelLeftOpen, Sparkles, Volume2 } from 'lucide-react';
import { PLACE, WORD_PIECES, expandedForm, formatNumber, numberToIndonesianWords, wordParts } from '../../../math/bilangan';
import { sayNumber } from '../../../math/speech';
import { bacaStore, namaValue, rollTo1000, setValue, useBaca, valueOf } from '../../../store/bacaStore';
import { LIMIT_TEXT, notify, useUi } from '../../../store/uiStore';
import { Chip, DockButton, Note, NumberField, Section, SpeakButton } from '../ui';

/* ============================================================================
 * Modul 1 HUD: mode chips (Lambang → Bacaan / Nama → Tulis Lambang),
 * the name card with per-part colours, quick-explore chips, the finger
 * writing board, and the dock (Tumpuk / Bentangkan Kartu).
 * ========================================================================== */

export const BacaNav: React.FC = () => {
  const mode = useBaca((s) => s.mode);
  return (
    <div className="frosted-hud inline-flex items-center gap-1 rounded-2xl p-1">
      <Chip active={mode === 'lambang'} onClick={() => bacaStore.set({ mode: 'lambang' })}>
        1A. Lambang → Bacaan
      </Chip>
      <Chip active={mode === 'nama'} onClick={() => bacaStore.set({ mode: 'nama', peek: false })}>
        1B. Nama → Tulis Lambang
      </Chip>
    </div>
  );
};

const PRESETS: Array<{ n: number; why: string }> = [
  { n: 105, why: 'nol di tengah' },
  { n: 210, why: 'nol di akhir' },
  { n: 400, why: 'dua nol' },
  { n: 709, why: 'nol di puluhan' },
  { n: 999, why: 'terbesar 3 angka' },
];

/** The name with each part in its place colour. */
const NameCard: React.FC<{ n: number }> = ({ n }) => {
  const colorCode = useUi((s) => s.colorCode);
  return (
    <p className="font-hand text-[22px] font-bold leading-snug">
      {wordParts(n).map((p, i) => (
        <span key={i} style={{ color: colorCode ? PLACE[p.place].color : '#222120' }}>
          {i > 0 ? ' ' : ''}
          {p.text}
        </span>
      ))}
    </p>
  );
};

/** Papan Tulis Jari: draw the number with a finger; the current number is a faint guide to trace. */
const FingerBoard: React.FC<{ guide: string }> = ({ guide }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<[number, number] | null>(null);

  const ctx = () => ref.current?.getContext('2d') ?? null;
  const clear = () => {
    const c = ref.current;
    const g = ctx();
    if (!c || !g) return;
    g.clearRect(0, 0, c.width, c.height);
  };
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
  }, []);

  const pos = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  return (
    <div>
      <div className="relative h-[150px] overflow-hidden rounded-lg border border-slate-300 bg-[repeating-linear-gradient(transparent_0_36px,rgba(70,110,160,0.18)_36px_37px)]">
        <span className="font-hand pointer-events-none absolute inset-0 flex items-center justify-center text-[96px] font-bold text-slate-200 select-none">{guide}</span>
        <canvas
          ref={ref}
          className="absolute inset-0 h-full w-full touch-none"
          onPointerDown={(e) => {
            (e.target as Element).setPointerCapture(e.pointerId);
            drawing.current = true;
            last.current = pos(e);
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            const g = ctx();
            const p = pos(e);
            if (g && last.current) {
              g.strokeStyle = '#26477d';
              g.lineWidth = 6;
              g.lineCap = 'round';
              g.lineJoin = 'round';
              g.beginPath();
              g.moveTo(...last.current);
              g.lineTo(...p);
              g.stroke();
            }
            last.current = p;
          }}
          onPointerUp={() => {
            drawing.current = false;
            last.current = null;
          }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <span className="text-[12px] text-slate-500">Tebalkan angka samar dengan jarimu.</span>
        <button type="button" onClick={clear} className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-100">
          <Eraser className="h-4 w-4" /> Hapus
        </button>
      </div>
    </div>
  );
};

const PieceGroup: React.FC<{ title: string; color: string; items: readonly string[]; value: string | null; onPick: (v: string | null) => void }> = ({ title, color, items, value, onPick }) => (
  <div>
    <div className="mb-1 text-[12px] font-bold" style={{ color }}>
      {title}
    </div>
    <div className="flex flex-wrap gap-1">
      <button type="button" onClick={() => onPick(null)} className={`min-h-9 rounded-md border px-2 text-[12px] font-semibold ${value === null ? 'border-slate-500 bg-slate-100' : 'border-slate-200 bg-white text-slate-500'}`}>
        —
      </button>
      {items.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onPick(t)}
          className="font-hand min-h-9 rounded-md border px-2 text-[15px] font-bold"
          style={value === t ? { background: color, color: '#fff', borderColor: color } : { borderColor: '#e2e0dd', color }}
        >
          {t}
        </button>
      ))}
    </div>
  </div>
);

export const BacaPanel: React.FC = () => {
  const mode = useBaca((s) => s.mode);
  const picked = useBaca((s) => s.picked);
  const nama = useBaca((s) => s.nama);
  const tulis = useBaca((s) => s.tulis);
  const peek = useBaca((s) => s.peek);
  const n = valueOf(picked);
  const nv = useBaca((s) => namaValue(s));
  const belasOrTen = !!nama.p && (nama.p.includes('belas') || nama.p === 'sepuluh' || nama.p === 'sebelas');

  if (mode === 'nama') {
    return (
      <>
        <Note title="Dari Nama ke Lambang">
          Susun nama bilangan dari potongan kata, lalu tulis lambangnya dengan <b>Roda Angka</b> di meja. Tekan <b>Intip Kartu Tumpuk</b> untuk mengecek sendiri.
        </Note>
        <Section title="Potongan Kata">
          <div className="space-y-2">
            <PieceGroup title="Ratusan" color={PLACE.ratusan.color} items={WORD_PIECES.ratusan} value={nama.r} onPick={(r) => bacaStore.set((s) => ({ nama: { ...s.nama, r }, peek: false }))} />
            <PieceGroup title="Puluhan / Belasan" color={PLACE.puluhan.color} items={WORD_PIECES.puluhan} value={nama.p} onPick={(p) => bacaStore.set((s) => ({ nama: { ...s.nama, p, s: p && (p.includes('belas') || p === 'sepuluh' || p === 'sebelas') ? null : s.nama.s }, peek: false }))} />
            {!belasOrTen && <PieceGroup title="Satuan" color={PLACE.satuan.color} items={WORD_PIECES.satuan} value={nama.s} onPick={(sv) => bacaStore.set((s) => ({ nama: { ...s.nama, s: sv }, peek: false }))} />}
          </div>
        </Section>
        <Section title="Nama yang Kamu Susun" right={<SpeakButton n={nv} label="" />}>
          {nv > 0 ? <NameCard n={nv} /> : <p className="text-sm text-slate-500">Pilih minimal satu potongan kata.</p>}
        </Section>
        <Section title="Tulis Lambangnya">
          <div className="flex items-center gap-2">
            <NumberField value={tulis ?? 0} onChange={(v) => bacaStore.set({ tulis: v })} onLimit={() => notify(LIMIT_TEXT)} ariaLabel="Lambang bilangan" />
            <span className="text-[12px] leading-snug text-slate-500">atau putar Roda Angka di meja</span>
          </div>
        </Section>
      </>
    );
  }

  return (
    <>
      <Section title="Kartu Nama Bilangan" right={<SpeakButton n={n} label="" />}>
        <div className="mb-1 flex items-baseline gap-3">
          <NumberField value={n} onChange={setValue} onLimit={() => notify(LIMIT_TEXT)} ariaLabel="Ketik bilangan 0 sampai 1.000" />
          <span className="text-[12px] text-slate-500">ketik 0 – 1.000</span>
        </div>
        <NameCard n={n} />
        <p className="mt-1 text-[13px] font-semibold tabular-nums text-slate-600">
          {formatNumber(n)} = {expandedForm(n, true)}
        </p>
      </Section>
      <Section title="Kasus Penting">
        <div className="grid grid-cols-3 gap-1.5">
          {PRESETS.map((p) => (
            <button key={p.n} type="button" onClick={() => setValue(p.n)} className={`flex min-h-12 flex-col items-center justify-center rounded-lg border text-center ${n === p.n ? 'border-[var(--mod)] bg-[var(--mod-tint)]' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
              <span className="text-base font-extrabold tabular-nums text-slate-900">{p.n}</span>
              <span className="text-[10px] leading-tight text-slate-500">{p.why}</span>
            </button>
          ))}
          <button type="button" onClick={rollTo1000} className="flex min-h-12 flex-col items-center justify-center rounded-lg border border-violet-300 bg-violet-50 text-center hover:bg-violet-100">
            <span className="text-[13px] font-extrabold text-violet-700">999 + 1</span>
            <span className="text-[10px] leading-tight text-violet-600">muncul titik!</span>
          </button>
        </div>
      </Section>
      <Note>
        {n === 1000 ? (
          <>
            <b>1.000</b> dibaca <i>seribu</i>, bukan &quot;satu ribu&quot;. Tanda titik memisahkan <b>ribuan</b> dari ratusan.
          </>
        ) : wordParts(n).length < String(n).replace(/0/g, '').length + 0 || /0/.test(String(n)) ? (
          <>
            Angka <b>0</b> pada {formatNumber(n)} berarti tempat itu kosong, jadi tidak dibaca: <i>{numberToIndonesianWords(n)}</i>. Kartu {expandedForm(n)} ditumpuk menjadi {formatNumber(n)}.
          </>
        ) : (
          <>
            Setiap angka punya tempat: <i>{numberToIndonesianWords(n)}</i> = {expandedForm(n)}.
          </>
        )}
      </Note>
      <Section title="Papan Tulis Jari">
        <FingerBoard guide={formatNumber(n)} />
      </Section>
      {peek && null}
    </>
  );
};

export const BacaDock: React.FC = () => {
  const mode = useBaca((s) => s.mode);
  const stacked = useBaca((s) => s.stacked);
  const peek = useBaca((s) => s.peek);
  const n = useBaca((s) => valueOf(s.picked));
  const nv = useBaca((s) => namaValue(s));
  if (mode === 'nama') {
    return (
      <>
        <DockButton primary onClick={() => bacaStore.set({ peek: !peek })}>
          {peek ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {peek ? 'Tutup Kartu Tumpuk' : 'Intip Kartu Tumpuk'}
        </DockButton>
        <DockButton onClick={() => sayNumber(nv)}>
          <Volume2 className="h-4 w-4" /> Dengarkan
        </DockButton>
      </>
    );
  }
  return (
    <>
      <DockButton primary onClick={() => bacaStore.set({ stacked: !stacked })}>
        {stacked ? <PanelLeftOpen className="h-4 w-4" /> : <Layers className="h-4 w-4" />}
        {stacked ? 'Bentangkan Kartu' : 'Tumpuk Kartu'}
      </DockButton>
      <DockButton onClick={() => sayNumber(n)}>
        <Volume2 className="h-4 w-4" /> Dengarkan
      </DockButton>
      <DockButton onClick={rollTo1000}>
        <Sparkles className="h-4 w-4" /> 999 + 1
      </DockButton>
    </>
  );
};
