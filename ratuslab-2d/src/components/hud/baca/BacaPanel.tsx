import React from 'react';
import { Eraser, Eye, EyeOff, Layers, PanelLeftOpen, PencilLine, Sparkles, Volume2 } from 'lucide-react';
import { PLACE, expandedForm } from '../../../math/bilangan';
import { KASUS_PENTING, PIECE_GROUPS, bacaNote, belasanSum, nameParts, pieceIsWhole } from '../../../math/baca';
import { sayNumber } from '../../../math/speech';
import { bacaStore, clearBoards, namaValue, rollTo100, setNama, setValue, toggleGuide, useBaca, valueOf } from '../../../store/bacaStore';
import { LIMIT_TEXT, notify, useUi } from '../../../store/uiStore';
import { FingerPad } from '../../scenes/baca/FingerPad';
import { Chip, DockButton, Note, NumberField, Section, SpeakButton } from '../ui';

/* ============================================================================
 * Modul 2 HUD: sub-lab chips (2A Lambang → Nama / 2B Nama → Tulis Lambang),
 * the name card with per-place colours, Kasus Penting presets, the word
 * pieces, the finger writing board, and the dock (Tumpuk / Bentangkan Kartu,
 * Dengarkan, 99 + 1 / Intip, Garis Bantu, Hapus).
 * ========================================================================== */

export const BacaNav: React.FC = () => {
  const mode = useBaca((s) => s.mode);
  return (
    <div className="frosted-hud inline-flex items-center gap-1 rounded-2xl p-1">
      <Chip active={mode === 'lambang'} onClick={() => bacaStore.set({ mode: 'lambang' })}>
        2A. Lambang → Nama
      </Chip>
      <Chip active={mode === 'nama'} onClick={() => bacaStore.set({ mode: 'nama', peek: false })}>
        2B. Nama → Tulis Lambang
      </Chip>
    </div>
  );
};

/** The name with each part in its place colour (belasan: "dua" oranye + "belas" hijau). */
const NameCard: React.FC<{ n: number; size?: string }> = ({ n, size = 'text-[26px]' }) => {
  const colorCode = useUi((s) => s.colorCode);
  return (
    <p className={`font-hand font-bold leading-snug ${size}`}>
      {nameParts(n).map((p, i) => (
        <span key={i} style={{ color: colorCode ? PLACE[p.place].color : '#222120' }}>
          {i > 0 && !p.glue ? ' ' : ''}
          {p.text}
        </span>
      ))}
    </p>
  );
};

const PresetGrid: React.FC<{ current: number; onPick: (n: number) => void }> = ({ current, onPick }) => (
  <div className="grid grid-cols-4 gap-1.5">
    {KASUS_PENTING.map((p) => (
      <button
        key={p.n}
        type="button"
        onClick={() => onPick(p.n)}
        className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-0.5 text-center transition active:scale-95 ${current === p.n ? 'border-[var(--mod)] bg-[var(--mod-tint)]' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
      >
        <span className="text-[19px] font-extrabold leading-none tabular-nums text-slate-900">{p.n}</span>
        <span className="mt-0.5 text-[10.5px] leading-tight text-slate-500">{p.why}</span>
      </button>
    ))}
  </div>
);

const PieceGroup: React.FC<{ title: string; color: string; items: readonly string[]; value: string | null; onPick: (v: string | null) => void; cols?: number }> = ({ title, color, items, value, onPick, cols = 2 }) => (
  <div>
    <div className="mb-1 text-[13px] font-bold" style={{ color }}>
      {title}
    </div>
    <div className={`grid gap-1.5 ${cols === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {items.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onPick(value === t ? null : t)}
          className="font-hand min-h-14 rounded-xl border-2 px-1 text-[18px] font-bold leading-tight transition active:scale-95"
          style={value === t ? { background: color, color: '#fff', borderColor: color } : { borderColor: '#e2e0dd', color, background: '#fff' }}
        >
          {t}
        </button>
      ))}
    </div>
  </div>
);

const GuideToggle: React.FC<{ on: boolean }> = ({ on }) => (
  <label className="flex min-h-14 cursor-pointer items-center gap-2 text-[14px] font-semibold text-slate-700">
    <input type="checkbox" checked={on} onChange={toggleGuide} className="h-6 w-6 accent-[var(--mod)]" />
    Garis bantu
  </label>
);

export const BacaPanel: React.FC = () => {
  const mode = useBaca((s) => s.mode);
  const picked = useBaca((s) => s.picked);
  const nama = useBaca((s) => s.nama);
  const guide = useBaca((s) => s.guide);
  const clearAt = useBaca((s) => s.clearAt);
  const peek = useBaca((s) => s.peek);
  const n = valueOf(picked);
  const nv = useBaca((s) => namaValue(s));

  if (mode === 'nama') {
    const whole = pieceIsWhole(nama.p);
    return (
      <>
        <Note title="Dari Nama ke Lambang">
          Dengarkan namanya, lalu tulis lambangnya di <b>Papan Tulis Jari</b> di meja. Setelah itu tekan <b>Intip Kartu Tumpuk</b> dan bandingkan dengan tulisanmu sendiri.
        </Note>
        <Section title="Nama Bilangan" right={nv > 0 ? <SpeakButton n={nv} label="" /> : undefined}>
          {nv > 0 ? <NameCard n={nv} /> : <p className="text-[15px] text-slate-500">Pilih kartu nama atau potongan kata.</p>}
          {peek && nv > 0 && (
            <p className="mt-1 text-[15px] font-semibold tabular-nums text-slate-600">
              {belasanSum(nv) ?? (nv >= 10 && nv < 100 ? `${nv} = ${expandedForm(nv)}` : `ditulis ${nv}`)}
            </p>
          )}
        </Section>
        <Section title="Susun dari Potongan Kata">
          <div className="space-y-3">
            <PieceGroup title="Sepuluh & Belasan" color={PLACE.puluhan.color} items={PIECE_GROUPS.belasan} value={nama.p} onPick={(p) => setNama(p, nama.s)} />
            <PieceGroup title="Puluhan & Seratus" color={PLACE.puluhan.color} items={PIECE_GROUPS.puluhan} value={nama.p} onPick={(p) => setNama(p, nama.s)} />
            {!whole && <PieceGroup title="Satuan" color={PLACE.satuan.color} items={PIECE_GROUPS.satuan} value={nama.s} onPick={(s) => setNama(nama.p, s)} cols={3} />}
            {whole && <p className="text-[13px] leading-snug text-slate-500">&quot;{nama.p}&quot; sudah lengkap, tidak perlu satuan lagi.</p>}
          </div>
        </Section>
        <Section title="Papan Tulis Jari">
          <GuideToggle on={guide.nama} />
          <p className="text-[12px] leading-snug text-slate-500">Garis bantu menampilkan titik-titik angka untuk ditebalkan.</p>
        </Section>
      </>
    );
  }

  return (
    <>
      <Section title="Kartu Nama Bilangan" right={<SpeakButton n={n} label="" />}>
        <div className="mb-1 flex items-center gap-3">
          <NumberField value={n} onChange={setValue} onLimit={() => notify(LIMIT_TEXT)} ariaLabel="Ketik bilangan 1 sampai 100" />
          <span className="text-[13px] leading-snug text-slate-500">ketik 1 – 100</span>
        </div>
        <NameCard n={n} />
        {n >= 10 && n < 100 && <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-slate-600">{n} = {expandedForm(n)}</p>}
      </Section>
      <Section title="Kasus Penting">
        <PresetGrid current={n} onPick={setValue} />
      </Section>
      <Note>{bacaNote(n)}</Note>
      <Section title="Papan Tulis Jari" right={<GuideToggle on={guide.lambang} />}>
        <FingerPad id="panel" guide={String(n)} showGuide={guide.lambang} clearKey={`${clearAt}-${n}`} className="h-[170px] rounded-lg border border-slate-300 bg-white" />
        <div className="mt-1 flex items-center justify-between">
          <span className="text-[12px] text-slate-500">Tebalkan angkanya dengan jarimu.</span>
          <button type="button" onClick={clearBoards} className="inline-flex min-h-14 items-center gap-1 rounded-xl px-3 text-[14px] font-semibold text-slate-700 hover:bg-slate-100">
            <Eraser className="h-4 w-4" /> Hapus
          </button>
        </div>
      </Section>
    </>
  );
};

export const BacaDock: React.FC = () => {
  const mode = useBaca((s) => s.mode);
  const stacked = useBaca((s) => s.stacked);
  const peek = useBaca((s) => s.peek);
  const guide = useBaca((s) => s.guide.nama);
  const n = useBaca((s) => valueOf(s.picked));
  const nv = useBaca((s) => namaValue(s));
  if (mode === 'nama') {
    return (
      <>
        <DockButton primary onClick={() => bacaStore.set({ peek: !peek })} disabled={nv <= 0}>
          {peek ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          {peek ? 'Tutup Kartu' : 'Intip Kartu Tumpuk'}
        </DockButton>
        <DockButton onClick={() => sayNumber(nv)} disabled={nv <= 0}>
          <Volume2 className="h-5 w-5" /> Dengarkan
        </DockButton>
        <DockButton active={guide} onClick={toggleGuide}>
          <PencilLine className="h-5 w-5" /> Garis Bantu
        </DockButton>
        <DockButton onClick={clearBoards}>
          <Eraser className="h-5 w-5" /> Hapus Tulisan
        </DockButton>
      </>
    );
  }
  return (
    <>
      <DockButton primary onClick={() => bacaStore.set({ stacked: !stacked })}>
        {stacked ? <PanelLeftOpen className="h-5 w-5" /> : <Layers className="h-5 w-5" />}
        {stacked ? 'Bentangkan Kartu' : 'Tumpuk Kartu'}
      </DockButton>
      <DockButton onClick={() => sayNumber(n)}>
        <Volume2 className="h-5 w-5" /> Dengarkan
      </DockButton>
      <DockButton onClick={rollTo100}>
        <Sparkles className="h-5 w-5" /> 99 + 1
      </DockButton>
    </>
  );
};
