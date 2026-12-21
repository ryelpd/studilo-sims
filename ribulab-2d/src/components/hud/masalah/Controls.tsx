import React from 'react';
import { ArrowLeft, ArrowRight, Blocks, ChevronLeft, ChevronRight, Pause, Play, Ruler, Shuffle, Table2, Trash2 } from 'lucide-react';
import { expandedForm, formatNumber, numberToIndonesianWords } from '../../../math/bilangan';
import { COINS, comboText, trayTotal } from '../../../math/masalah';
import { LIMIT_TEXT, notify } from '../../../store/uiStore';
import {
  BASE_BOOKS,
  addCoin,
  clearTray,
  donate,
  formKeyOf,
  getMasalah,
  moveShelf,
  setDigits,
  setFocus,
  setMasalah,
  setQueueRange,
  setSaving,
  shelfCount,
  stepQueue,
  toggleTool,
  useMasalah,
  type LineZoom,
  type ShelfId,
} from '../../../store/masalahStore';
import { ITEM, ITEMS, SHELVES, STUDENTS, focusItem } from '../../scenes/masalah/data';
import { Chip, Note, NumberField, Section, SpeakButton, Stepper } from '../ui';
import { ColorNum } from './StoryText';

/* ============================================================================
 * Langkah 2 — Uji di Alat Bantu: tool toggles + the controls of the scenario
 * on the table (every drag on the table has a tap alternative here).
 * ========================================================================== */

export const ToolToggles: React.FC = () => {
  const tools = useMasalah((s) => s.tools);
  const zoom = useMasalah((s) => s.lineZoom);
  const list = [
    { id: 'dienes' as const, label: 'Mini Blok Dienes', icon: Blocks },
    { id: 'tabel' as const, label: 'Tabel Nilai Tempat', icon: Table2 },
    { id: 'garis' as const, label: 'Mini Garis Bilangan', icon: Ruler },
  ];
  return (
    <Section title="Alat Bantu di Meja">
      <div className="grid gap-1.5">
        {list.map((t) => (
          <Chip key={t.id} active={tools[t.id]} onClick={() => toggleTool(t.id)} className="!justify-start !py-2">
            <t.icon className="h-4 w-4" />
            <span className="flex-1 text-left">{t.label}</span>
            <span className={`rounded-full px-2 text-[11px] font-extrabold ${tools[t.id] ? 'bg-white/25' : 'bg-slate-100 text-slate-500'}`}>{tools[t.id] ? 'NYALA' : 'MATI'}</span>
          </Chip>
        ))}
      </div>
      {tools.garis && (
        <div className="mt-2 flex items-center gap-1.5">
          <span className="text-[12px] font-semibold text-slate-500">Garis loncat:</span>
          {(['auto', 100, 10, 1] as LineZoom[]).map((z) => (
            <Chip key={String(z)} active={zoom === z} onClick={() => setMasalah({ lineZoom: z })} className="!min-h-9 !px-2.5">
              {z === 'auto' ? 'Auto' : z}
            </Chip>
          ))}
        </div>
      )}
    </Section>
  );
};

/** "What is happening" for the number shown with the blocks. */
export const FocusNote: React.FC = () => {
  const label = useMasalah((s) => focusItem(s)?.label);
  const value = useMasalah((s) => focusItem(s)?.value);
  if (label === undefined || value === undefined) return null;
  const f = { label, value };
  return (
    <Note title={f.label}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xl">
          <ColorNum n={f.value} />
        </span>
        <SpeakButton n={f.value} label="Baca" />
      </div>
      <div className="mt-1 font-semibold">
        {formatNumber(f.value)} = {expandedForm(f.value)}
      </div>
      <div className="text-slate-600">dibaca "{numberToIndonesianWords(f.value)}"</div>
    </Note>
  );
};

export const ScenarioControls: React.FC = () => {
  const key = useMasalah((s) => formKeyOf(s));
  switch (key) {
    case 'koperasi-harga':
      return <HargaControls />;
    case 'koperasi-tabungan':
      return <TabunganControls />;
    case 'perpus':
      return <PerpusControls />;
    case 'antrean-antrean':
      return <QueueControls />;
    case 'antrean-kapasitas':
      return <CapacityControls />;
    case 'pembuat':
      return <PembuatControls />;
    default:
      return null;
  }
};

const NO_WAYS: string[] = [];

const HargaControls: React.FC = () => {
  const itemId = useMasalah((s) => s.itemId);
  const tray = useMasalah((s) => s.tray);
  const ways = useMasalah((s) => s.ways[s.itemId] ?? NO_WAYS);
  const item = ITEM[itemId] ?? ITEMS[0];
  const total = trayTotal(tray);
  return (
    <Section title="Atur Nampan Bayar">
      <div className="mb-2 flex flex-wrap gap-1">
        {ITEMS.map((it) => (
          <Chip key={it.id} active={it.id === itemId} onClick={() => setMasalah({ itemId: it.id })} className="!min-h-9 !px-2">
            {it.name} {it.price}
          </Chip>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-1">
        {COINS.map((c) => (
          <button key={c.id} type="button" onClick={() => addCoin(c.id)} className="flex h-12 flex-col items-center justify-center rounded-lg border-2 border-slate-200 bg-white text-[13px] font-extrabold text-slate-800 active:scale-95">
            +{c.value}
            <span className="text-[9px] font-semibold uppercase text-slate-500">{c.kind}</span>
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-[13px]">
        <span>
          Di nampan: <ColorNum n={total} className="text-lg" /> dari <ColorNum n={item.price} className="text-lg" />
        </span>
        <Chip onClick={clearTray} disabled={total === 0} className="!min-h-9 !px-2">
          <Trash2 className="h-3.5 w-3.5" /> Kosongkan
        </Chip>
      </div>
      {total > 0 && <p className="mt-1 text-[12px] text-slate-500">{comboText(tray)}</p>}
      <div className="mt-2 border-t border-dashed border-slate-200 pt-2">
        <div className="font-hand text-[16px] font-bold">Cara yang kamu temukan ({ways.length})</div>
        {ways.length === 0 ? (
          <p className="text-[12px] text-slate-500">Saat uangnya pas, tekan "Catat cara ini" di nampan.</p>
        ) : (
          <ol className="ml-4 list-decimal text-[13px] leading-relaxed text-slate-700">
            {ways.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ol>
        )}
      </div>
    </Section>
  );
};

const TabunganControls: React.FC = () => {
  const savings = useMasalah((s) => s.savings);
  return (
    <Section title="Ubah Tabungan">
      <div className="space-y-2">
        {STUDENTS.map((st, i) => (
          <div key={st.name} className="flex items-center gap-2">
            <button type="button" onClick={() => setFocus(`s${i}`)} className="w-16 text-left text-[14px] font-bold text-slate-800">
              {st.name}
            </button>
            <span className="text-[13px] text-slate-500">Rp</span>
            <NumberField value={savings[i]} onChange={(v) => setSaving(i, v)} onLimit={() => notify(LIMIT_TEXT)} ariaLabel={`Tabungan ${st.name}`} />
            <SpeakButton n={savings[i]} label="" className="!px-2.5" />
          </div>
        ))}
      </div>
    </Section>
  );
};

const PerpusControls: React.FC = () => {
  const focus = useMasalah((s) => focusItem(s)?.id as ShelfId | undefined);
  const order = useMasalah((s) => s.shelfOrder);
  const books = useMasalah((s) => s.books);
  const donasi = useMasalah((s) => s.donasi);
  const id = focus && SHELVES[focus] ? focus : order[0];
  const idx = order.indexOf(id);
  return (
    <Section title="Atur Rak">
      <div className="mb-2 flex flex-wrap gap-1">
        {order.map((r) => (
          <Chip key={r} active={r === id} onClick={() => setFocus(r)} className="!min-h-9 !px-2">
            {SHELVES[r].name}
          </Chip>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 text-[13px]">
        <span>
          <b>{SHELVES[id].name}</b>: <ColorNum n={shelfCount({ books, donasi }, id)} className="text-lg" /> buku
        </span>
        <span className="flex gap-1">
          <Chip onClick={() => moveShelf(id, idx - 1)} disabled={idx <= 0} title="Geser ke kiri" className="!min-h-9 !px-2">
            <ChevronLeft className="h-4 w-4" />
          </Chip>
          <Chip onClick={() => moveShelf(id, idx + 1)} disabled={idx >= order.length - 1} title="Geser ke kanan" className="!min-h-9 !px-2">
            <ChevronRight className="h-4 w-4" />
          </Chip>
        </span>
      </div>
      <div className="mt-2 text-[12px] font-semibold text-slate-500">Sumbangan buku baru</div>
      <div className="mt-1 grid grid-cols-3 gap-1">
        {[100, 10, 1].map((d) => (
          <button key={d} type="button" onClick={() => donate(id, d)} className="h-11 rounded-lg border-2 border-[var(--mod)] bg-white text-[14px] font-extrabold text-slate-800 active:scale-95">
            +{d}
          </button>
        ))}
        {[100, 10, 1].map((d) => (
          <button key={-d} type="button" onClick={() => donate(id, -d)} disabled={donasi[id] < d} className="h-10 rounded-lg border border-slate-200 bg-white text-[13px] font-bold text-slate-600 active:scale-95 disabled:opacity-35">
            −{d}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        <Chip onClick={() => setMasalah({ shelfOrder: ['cerita', 'sains', 'komik', 'kamus'] })} className="!min-h-9 !px-2">
          Susunan awal
        </Chip>
        <Chip onClick={() => setMasalah({ donasi: { cerita: 0, sains: 0, komik: 0, kamus: 0 }, books: BASE_BOOKS })} className="!min-h-9 !px-2">
          Hapus sumbangan
        </Chip>
      </div>
    </Section>
  );
};

const QueueControls: React.FC = () => {
  const qNow = useMasalah((s) => s.qNow);
  const qStart = useMasalah((s) => s.qStart);
  const qEnd = useMasalah((s) => s.qEnd);
  const playing = useMasalah((s) => s.playing);
  return (
    <Section title="Papan Antrean">
      <div className="mb-2 text-center text-4xl">
        <ColorNum n={qNow} />
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <button type="button" disabled={qNow <= qStart} onClick={() => (setMasalah({ playing: false }), stepQueue(-1))} className="flex h-14 items-center justify-center gap-1 rounded-xl border-2 border-[var(--mod)] bg-white text-[13px] font-bold disabled:opacity-35">
          <ArrowLeft className="h-4 w-4" /> Mundur
        </button>
        <button type="button" onClick={() => setMasalah({ playing: !playing, qNow: !playing && qNow >= qEnd ? qStart : qNow })} className="flex h-14 items-center justify-center gap-1 rounded-xl text-[13px] font-bold text-white" style={{ background: 'var(--mod)' }}>
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Jeda' : 'Putar'}
        </button>
        <button type="button" disabled={qNow >= qEnd} onClick={() => (setMasalah({ playing: false }), stepQueue(1))} className="flex h-14 items-center justify-center gap-1 rounded-xl border-2 border-[var(--mod)] bg-white text-[13px] font-bold disabled:opacity-35">
          Maju <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-600">
        <label className="flex items-center gap-1.5">
          Dari <NumberField value={qStart} onChange={(v) => setQueueRange(v, getMasalah().qEnd)} onLimit={() => notify(LIMIT_TEXT)} className="!h-11 !w-20 !text-xl" ariaLabel="Nomor awal" />
        </label>
        <label className="flex items-center gap-1.5">
          sampai <NumberField value={qEnd} onChange={(v) => setQueueRange(getMasalah().qStart, v)} onLimit={() => notify(LIMIT_TEXT)} className="!h-11 !w-20 !text-xl" ariaLabel="Nomor akhir" />
        </label>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        <Chip onClick={() => setQueueRange(387, 402)} className="!min-h-9 !px-2">
          387 → 402
        </Chip>
        <Chip onClick={() => setQueueRange(995, 1000)} className="!min-h-9 !px-2">
          995 → 1.000
        </Chip>
        <Chip onClick={() => setQueueRange(105, 120)} className="!min-h-9 !px-2">
          105 → 120
        </Chip>
      </div>
    </Section>
  );
};

const CapacityControls: React.FC = () => {
  const vehicle = useMasalah((s) => s.vehicle);
  const pass = useMasalah((s) => s.passengers);
  const cap = useMasalah((s) => s.capacity);
  const set = (k: 'passengers' | 'capacity', v: number) => {
    if (v > 1000) notify(LIMIT_TEXT);
    setMasalah({ [k]: Math.max(0, Math.min(1000, v)), capChecked: false } as Partial<ReturnType<typeof getMasalah>>);
  };
  return (
    <Section title="Penumpang & Kursi">
      <div className="mb-2 flex gap-1">
        <Chip active={vehicle === 'gerbong'} onClick={() => setMasalah({ vehicle: 'gerbong' })}>
          Gerbong kereta
        </Chip>
        <Chip active={vehicle === 'bus'} onClick={() => setMasalah({ vehicle: 'bus' })}>
          Bus sekolah
        </Chip>
      </div>
      {(
        [
          ['passengers', 'Penumpang', pass],
          ['capacity', 'Kursi', cap],
        ] as const
      ).map(([k, label, v]) => (
        <div key={k} className="mb-2 flex items-center gap-1.5">
          <span className="w-20 text-[13px] font-bold text-slate-700">{label}</span>
          <button type="button" onClick={() => set(k, v - 10)} className="h-11 w-11 rounded-lg border border-slate-200 bg-white text-[12px] font-bold">
            −10
          </button>
          <NumberField value={v} onChange={(n) => set(k, n)} onLimit={() => notify(LIMIT_TEXT)} className="!h-11 !w-20 !text-xl" ariaLabel={label} />
          <button type="button" onClick={() => set(k, v + 10)} className="h-11 w-11 rounded-lg border border-slate-200 bg-white text-[12px] font-bold">
            +10
          </button>
        </div>
      ))}
      <p className="text-[12px] text-slate-500">Ketuk tanda "?" di meja untuk melihat tanda perbandingannya.</p>
    </Section>
  );
};

const PembuatControls: React.FC = () => {
  const digits = useMasalah((s) => s.digits);
  const semua = useMasalah((s) => s.reveal.semua);
  return (
    <Section title="Kartu Angka">
      <div className="space-y-1.5">
        {digits.map((d, i) => (
          <Stepper
            key={i}
            compact
            label={`Kartu ${i + 1}`}
            value={d}
            min={0}
            max={9}
            onChange={(v) => {
              const next = [...digits];
              next[i] = v;
              setDigits(next);
            }}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        <Chip
          onClick={() => {
            const pick = () => Math.floor(Math.random() * 10);
            let next = [pick(), pick(), pick()];
            while (next.every((x) => x === 0)) next = [pick(), pick(), pick()];
            setDigits(next);
          }}
          className="!min-h-9 !px-2"
        >
          <Shuffle className="h-3.5 w-3.5" /> Acak kartu
        </Chip>
        <Chip onClick={() => setDigits([3, 0, 7])} className="!min-h-9 !px-2">
          3, 0, 7
        </Chip>
        <Chip onClick={() => setMasalah({ slots: [null, null, null] })} className="!min-h-9 !px-2">
          Kosongkan papan
        </Chip>
      </div>
      <Chip active={semua} onClick={() => setMasalah((s) => ({ reveal: { ...s.reveal, semua: !s.reveal.semua } }))} className="mt-2 w-full">
        {semua ? 'Sembunyikan' : 'Tampilkan'} semua susunan di alat bantu
      </Chip>
    </Section>
  );
};
