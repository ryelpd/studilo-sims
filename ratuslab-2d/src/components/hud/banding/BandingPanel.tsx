import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, ArrowRightLeft, FileDown, ImageDown, MapPin, Minus, Plus, RotateCcw, Scale, Shuffle, Sparkles, StepForward, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { PLACE, compareStepwise, comparisonSentence, numberToIndonesianWords, sortAsc, type PlaceId } from '../../../math/bilangan';
import { CARD_SETS, PAIRS, chainWords, checkOrder, lineHint, pairHint, spoken, stepChip, stepSentence } from '../../../math/banding';
import {
  CARD_COLORS,
  allToRail,
  bump,
  checkOnLine,
  loadPair,
  loadSet,
  newSet,
  setA,
  setB,
  setBanding,
  setCardCount,
  setCardValue,
  setDir,
  setName,
  setZoom,
  shuffleCards,
  stepNext,
  stepReset,
  swapAB,
  toTable,
  useBanding,
  zoomTo,
  zoomToCard,
  type BandingLab,
} from '../../../store/bandingStore';
import { LIMIT_TEXT, notify, resetModule, useUi } from '../../../store/uiStore';
import { printSheetPdf, saveSheetPng } from '../../scenes/banding/report';
import { Chip, DockButton, Note, NumberField, Section, SpeakButton } from '../ui';

/* ============================================================================
 * Modul 4 HUD — Nav (sub-labs 4A / 4B), Panel (inspector notebook page) and
 * Dock. Every control is at least 56 px.
 * ========================================================================== */

const LABS: Array<{ id: BandingLab; label: string; icon: React.ReactNode }> = [
  { id: 'komparator', label: '4A. Komparator', icon: <Scale className="h-4 w-4" /> },
  { id: 'garis', label: '4B. Garis Bilangan & Urutkan', icon: <MapPin className="h-4 w-4" /> },
];

export const BandingNav: React.FC = () => {
  const lab = useBanding((s) => s.lab);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {LABS.map((l) => (
        <Chip key={l.id} active={lab === l.id} onClick={() => setBanding({ lab: l.id, selected: null })}>
          {l.icon}
          {l.label}
        </Chip>
      ))}
    </div>
  );
};

const usePlaceInk = () => {
  const on = useUi((s) => s.colorCode);
  return (p: PlaceId) => (on ? PLACE[p].color : '#222120');
};

const Sep: React.FC = () => <span className="mx-1 h-8 w-px shrink-0 bg-slate-200" />;

const ResetButton: React.FC = () => (
  <DockButton onClick={resetModule} title="Kembalikan meja seperti semula">
    <RotateCcw className="h-4 w-4" />
    <span className="max-xl:hidden">Reset</span>
  </DockButton>
);

export const ExportButton: React.FC<{ label: string; icon: React.ReactNode; run: () => Promise<void>; primary?: boolean; className?: string }> = ({ label, icon, run, primary, className = '' }) => {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await run();
        } finally {
          setBusy(false);
        }
      }}
      className={`inline-flex min-h-14 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-[14px] font-bold transition disabled:opacity-50 ${primary ? 'text-white hover:brightness-110' : 'border-2 border-[var(--mod)] bg-white text-slate-800 hover:bg-[var(--mod-tint)]'} ${className}`}
      style={primary ? { background: 'var(--mod)' } : undefined}
    >
      {icon}
      {busy ? 'Menyiapkan…' : label}
    </button>
  );
};

/* ------------------------------------------------------------------ dock --- */

export const BandingDock: React.FC = () => {
  const lab = useBanding((s) => s.lab);
  return lab === 'garis' ? <GarisDock /> : <KomparatorDock />;
};

function nextLabel(a: number, b: number, step: number) {
  const cmp = compareStepwise(a, b);
  if (step === 0) return 'Bandingkan Bertahap';
  if (step >= cmp.steps.length) return 'Ulangi dari Awal';
  return `Langkah ${step + 1}: Cek ${PLACE[cmp.steps[step].place].label}`;
}

const KomparatorDock: React.FC = () => {
  const a = useBanding((s) => s.a);
  const b = useBanding((s) => s.b);
  const step = useBanding((s) => s.step);
  const total = useMemo(() => compareStepwise(a, b).steps.length, [a, b]);
  return (
    <>
      <label className="flex shrink-0 items-center gap-1.5 pl-2 text-base font-extrabold text-amber-700">
        A
        <NumberField value={a} onChange={setA} onLimit={() => notify(LIMIT_TEXT)} ariaLabel="Bilangan A" className="!w-[84px]" />
      </label>
      <label className="flex shrink-0 items-center gap-1.5 pl-1 text-base font-extrabold text-pink-700">
        B
        <NumberField value={b} onChange={setB} onLimit={() => notify(LIMIT_TEXT)} ariaLabel="Bilangan B" className="!w-[84px]" />
      </label>
      <Sep />
      <DockButton primary onClick={stepNext} title="Cek puluhan dulu; kalau sama, baru cek satuan">
        {step >= total ? <RotateCcw className="h-4 w-4" /> : <StepForward className="h-4 w-4" />}
        {nextLabel(a, b, step)}
      </DockButton>
      <DockButton onClick={swapAB} title="Tukar bilangan A dan B">
        <ArrowLeftRight className="h-4 w-4" />
        Tukar
      </DockButton>
      <ResetButton />
    </>
  );
};

const GarisDock: React.FC = () => {
  const dir = useBanding((s) => s.dir);
  const zoom = useBanding((s) => s.zoom);
  const focus = useBanding((s) => s.focus);
  const selected = useBanding((s) => s.selected);
  return (
    <>
      <DockButton onClick={() => setDir(dir === 'naik' ? 'turun' : 'naik')} title="Ganti arah urutan di rel" active>
        <ArrowRightLeft className="h-4 w-4" />
        {dir === 'naik' ? 'Kecil → Besar' : 'Besar → Kecil'}
      </DockButton>
      <DockButton onClick={() => (zoom === 10 ? (selected !== null ? zoomToCard(selected) : zoomTo(focus)) : setZoom(10))} title={zoom === 10 ? 'Perbesar satu rentang 10-an' : 'Lihat seluruh garis 0–100'}>
        {zoom === 10 ? <ZoomIn className="h-4 w-4" /> : <ZoomOut className="h-4 w-4" />}
        {zoom === 10 ? 'Perbesar 10-an' : '0–100'}
      </DockButton>
      <Sep />
      <DockButton primary onClick={checkOnLine} title="Ikat tali dari setiap kartu di rel ke titiknya di garis bilangan">
        <MapPin className="h-4 w-4" />
        Cek di Garis Bilangan
      </DockButton>
      <ExportButton label="Simpan" icon={<ImageDown className="h-4 w-4" />} run={saveSheetPng} className="!bg-transparent !border-0 hover:!bg-slate-100" />
      <DockButton onClick={shuffleCards} title="Kembalikan semua kartu ke meja, urutan acak">
        <Shuffle className="h-4 w-4" />
        <span className="max-xl:hidden">Acak</span>
      </DockButton>
      <DockButton onClick={() => newSet()} title="Ambil kartu bilangan baru">
        <Sparkles className="h-4 w-4" />
        <span className="max-xl:hidden">Kartu Baru</span>
      </DockButton>
      <ResetButton />
    </>
  );
};

/* ------------------------------------------------------------- inspector --- */

export const BandingPanel: React.FC = () => {
  const lab = useBanding((s) => s.lab);
  return lab === 'garis' ? <GarisPanel /> : <KomparatorPanel />;
};

/** ± 10 and ± 1 buttons for one number (place-coloured). */
const PlaceBumps: React.FC<{ k: 'a' | 'b'; n: number }> = ({ k, n }) => {
  const ink = usePlaceInk();
  const places = [PLACE.puluhan, PLACE.satuan];
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {places.map((p) => (
        <div key={p.id} className="grid grid-cols-2 gap-1.5">
          <button type="button" onClick={() => bump(k, -p.value)} disabled={n - p.value < 0} className="flex h-14 items-center justify-center gap-0.5 rounded-xl border-2 bg-white text-[16px] font-extrabold transition active:scale-95 disabled:opacity-35" style={{ borderColor: ink(p.id), color: ink(p.id) }} aria-label={`Kurangi ${p.value}`}>
            <Minus className="h-4 w-4" />
            {p.value}
          </button>
          <button type="button" onClick={() => bump(k, p.value)} className="flex h-14 items-center justify-center gap-0.5 rounded-xl text-[16px] font-extrabold text-white transition active:scale-95" style={{ background: ink(p.id) }} aria-label={`Tambah ${p.value}`}>
            <Plus className="h-4 w-4" />
            {p.value}
          </button>
        </div>
      ))}
    </div>
  );
};

const NumberBox: React.FC<{ k: 'a' | 'b'; n: number }> = ({ k, n }) => {
  const ink = usePlaceInk();
  const tens = Math.floor((n % 100) / 10);
  return (
    <Section title={`Bilangan ${k.toUpperCase()}`} accent={k === 'a' ? '#b45309' : '#be185d'} right={<SpeakButton n={n} label="" className="!px-3" />}>
      <div className="mb-2 flex items-center gap-2">
        <NumberField value={n} onChange={k === 'a' ? setA : setB} onLimit={() => notify(LIMIT_TEXT)} ariaLabel={`Bilangan ${k.toUpperCase()}`} className="!w-[86px] shrink-0" />
        <div className="min-w-0 leading-tight">
          <div className="font-hand text-[16px] font-bold text-slate-800">{numberToIndonesianWords(n)}</div>
          <div className="text-[12px] font-semibold text-slate-500">
            {n >= 100 ? (
              <span style={{ color: ink('ratusan') }}>1 ratusan</span>
            ) : (
              <>
                <span style={{ color: ink('puluhan') }}>{tens} puluhan</span> + <span style={{ color: ink('satuan') }}>{n % 10} satuan</span>
              </>
            )}
          </div>
        </div>
      </div>
      <PlaceBumps k={k} n={n} />
    </Section>
  );
};

const KomparatorPanel: React.FC = () => {
  const a = useBanding((s) => s.a);
  const b = useBanding((s) => s.b);
  const step = useBanding((s) => s.step);
  const ink = usePlaceInk();
  const cmp = useMemo(() => compareStepwise(a, b), [a, b]);
  const finished = step >= cmp.steps.length;
  const sentence = comparisonSentence(a, b, cmp.op);
  const hint = pairHint(a, b);
  return (
    <>
      <Section title="Ringkasan Perbandingan">
        {step === 0 ? (
          <p className="text-[13px] leading-relaxed text-slate-600">
            Tekan <b>Bandingkan Bertahap</b>. Kita cek <b style={{ color: ink('puluhan') }}>puluhan</b> dulu. Kalau puluhannya sama, baru cek <b style={{ color: ink('satuan') }}>satuan</b>.
          </p>
        ) : (
          <ol className="space-y-1.5">
            {cmp.steps.slice(0, step).map((s, i) => (
              <li key={s.place} className={`rounded-lg border px-2.5 py-1.5 text-[13px] leading-snug ${i === step - 1 ? 'border-slate-300 bg-white' : 'border-transparent bg-slate-50 text-slate-600'}`}>
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white" style={{ background: ink(s.place) }}>
                    {i + 1}
                  </span>
                  <b style={{ color: ink(s.place) }}>{PLACE[s.place].label}</b>
                  <span className="ml-auto font-extrabold tabular-nums text-slate-900">{stepChip(s)}</span>
                  <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${s.same ? 'bg-slate-100 text-slate-600' : 'text-white'}`} style={s.same ? undefined : { background: ink(s.place) }}>
                    {s.same ? 'sama' : 'berbeda'}
                  </span>
                </div>
                {i === step - 1 && <p className="mt-1 text-slate-700">{stepSentence(cmp, i, a, b)}</p>}
              </li>
            ))}
          </ol>
        )}
        {finished && step > 0 && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-[var(--mod-tint)] px-3 py-2">
            <span className="flex items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl font-extrabold text-white" style={{ background: 'var(--mod)' }}>
                {cmp.op}
              </span>
              <span className="font-hand text-[19px] font-bold leading-tight text-slate-900">{sentence}</span>
            </span>
            <SpeakButton text={spoken(sentence)} label="" className="!px-3" />
          </div>
        )}
        {step > 0 && (
          <button type="button" onClick={stepReset} className="mt-1 min-h-11 text-[12px] font-semibold text-slate-500 underline-offset-2 hover:underline">
            Mulai lagi dari langkah 1
          </button>
        )}
      </Section>

      <Section title="Contoh Menarik">
        <div className="grid grid-cols-3 gap-1.5">
          {PAIRS.map((p) => (
            <Chip key={`${p.a}-${p.b}`} active={a === p.a && b === p.b} onClick={() => loadPair(p.a, p.b)} className="!px-1.5 tabular-nums">
              {p.a} &amp; {p.b}
            </Chip>
          ))}
          <Chip onClick={swapAB} className="!px-1.5" title="Tukar A dan B">
            <ArrowLeftRight className="h-4 w-4" />
            Tukar
          </Chip>
        </div>
      </Section>

      <NumberBox k="a" n={a} />
      <NumberBox k="b" n={b} />

      <Note>
        {hint ?? 'Bandingkan puluhan dulu. Puluhan yang lebih banyak berarti bilangannya lebih besar. Kalau puluhannya sama, baru lihat satuannya.'}
        <span className="mt-1 block">
          Mulut buaya selalu terbuka ke bilangan yang <b>lebih besar</b>: <b>&lt;</b> lebih kecil dari, <b>&gt;</b> lebih besar dari, <b>=</b> sama dengan.
        </span>
      </Note>
    </>
  );
};

const RANGES = Array.from({ length: 10 }, (_, i) => i * 10);

const GarisPanel: React.FC = () => {
  const cards = useBanding((s) => s.cards);
  const slots = useBanding((s) => s.slots);
  const line = useBanding((s) => s.line);
  const dir = useBanding((s) => s.dir);
  const checked = useBanding((s) => s.checked);
  const setNo = useBanding((s) => s.setNo);
  const zoom = useBanding((s) => s.zoom);
  const focus = useBanding((s) => s.focus);
  const selected = useBanding((s) => s.selected);
  const name = useBanding((s) => s.name);
  const res = checkOrder(
    slots.map((ci) => (ci === null ? null : cards[ci])),
    dir,
  );
  const target = dir === 'naik' ? sortAsc(cards) : sortAsc(cards).reverse();
  const where = (ci: number) => {
    const sl = slots.indexOf(ci);
    if (sl >= 0) return `rel ${sl + 1}`;
    const at = line[ci];
    if (at !== null) return at === cards[ci] ? 'garis ✓' : 'garis';
    return 'meja';
  };
  const off = cards.findIndex((v, ci) => line[ci] !== null && line[ci] !== v);
  return (
    <>
      <Section title="Arah Urutan">
        <div className="grid grid-cols-2 gap-1.5">
          <Chip active={dir === 'naik'} onClick={() => setDir('naik')} className="!px-2">
            Terkecil → Terbesar
          </Chip>
          <Chip active={dir === 'turun'} onClick={() => setDir('turun')} className="!px-2">
            Terbesar → Terkecil
          </Chip>
        </div>
      </Section>

      <Section title="Hasil Cek di Garis">
        {checked ? (
          <>
            <p className="font-hand text-[18px] font-bold leading-snug text-slate-900">{res.text}</p>
            {res.placed.length > 0 && (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                <span className="text-[16px] font-extrabold tabular-nums text-slate-900">{res.chain}</span>
                <SpeakButton text={chainWords(res.placed.map((p) => p.v), numberToIndonesianWords)} label="" className="!px-3" />
              </div>
            )}
            <p className="mt-2 text-[12.5px] leading-snug text-slate-600">Kalau talinya tidak bersilang, urutan kartumu cocok dengan garis bilangan.</p>
          </>
        ) : (
          <p className="text-[13px] leading-relaxed text-slate-600">
            Susun kartu di rel, lalu tekan <b>Cek di Garis Bilangan</b>. Tali akan menghubungkan setiap kartu dengan titiknya.
          </p>
        )}
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <Chip onClick={checkOnLine}>
            <MapPin className="h-4 w-4" />
            Cek
          </Chip>
          <Chip onClick={allToRail} title="Taruh semua kartu yang masih di meja ke rel">
            Semua ke rel
          </Chip>
        </div>
      </Section>

      <Section title="Garis Bilangan">
        <div className="grid grid-cols-4 gap-1.5">
          {RANGES.map((r) => (
            <Chip key={r} active={zoom === 1 && focus === r} onClick={() => zoomTo(r)} className="!min-w-0 !px-1 !text-[13px] tabular-nums">
              {r}–{r + 10}
            </Chip>
          ))}
          <Chip active={zoom === 10} onClick={() => setZoom(10)} className="col-span-2 !text-[13px]">
            <ZoomOut className="h-4 w-4" />
            Seluruh 0–100
          </Chip>
        </div>
        <p className="mt-2 text-[12.5px] leading-snug text-slate-600">{zoom === 10 ? 'Terlihat seluruh garis 0–100, loncat 10.' : `Diperbesar ${focus}–${focus + 10}: setiap bilangan punya titiknya sendiri.`}</p>
      </Section>

      <Section title="Kartu" right={<span className="text-[12px] font-semibold text-slate-500">{cards.length} kartu</span>}>
        <ul className="space-y-1.5">
          {cards.map((v, ci) => (
            <li key={ci} className={`flex items-center gap-1.5 rounded-xl border-2 p-1 ${selected === ci ? 'bg-white' : 'border-transparent bg-slate-50'}`} style={selected === ci ? { borderColor: 'var(--mod)' } : undefined}>
              <span className="h-12 w-2.5 shrink-0 rounded-full" style={{ background: CARD_COLORS[ci % CARD_COLORS.length] }} />
              <NumberField value={v} onChange={(x) => setCardValue(ci, x)} onLimit={() => notify(LIMIT_TEXT)} ariaLabel="Nilai kartu" className="!w-[64px] !text-xl" />
              <span className="min-w-0 flex-1 truncate text-[12px] font-semibold leading-tight text-slate-500">{where(ci)}</span>
              <button type="button" title="Perbesar garis di sekitar kartu ini" onClick={() => zoomToCard(ci)} className="flex h-14 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100">
                <ZoomIn className="h-4 w-4" />
              </button>
              <button type="button" title="Kembalikan ke meja" disabled={where(ci) === 'meja'} onClick={() => toTable(ci)} className="flex h-14 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30">
                <Undo2 className="h-4 w-4" />
              </button>
              <SpeakButton n={v} label="" className="!px-2" />
            </li>
          ))}
        </ul>
        <div className="mb-1.5 mt-2.5 flex items-center gap-1.5">
          <span className="mr-1 text-[12px] font-semibold text-slate-500">Banyak kartu</span>
          {[3, 4, 5].map((k) => (
            <Chip key={k} active={cards.length === k} onClick={() => setCardCount(k)}>
              {k}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CARD_SETS.map((c, i) => (
            <Chip key={c.name} active={setNo === i} onClick={() => loadSet(i, cards.length)} className="!px-2.5">
              {c.name}
            </Chip>
          ))}
          <Chip active={setNo < 0} onClick={() => newSet(cards.length)} className="!px-2.5">
            <Sparkles className="h-4 w-4" />
            Acak baru
          </Chip>
        </div>
      </Section>

      <Section title="Lembar Eksplorasi">
        <label className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-slate-600">
          Nama
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="tulis namamu" className="h-14 min-w-0 flex-1 rounded-xl border-2 border-slate-200 bg-white px-3 text-[16px] outline-none focus:border-[var(--mod)]" />
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          <ExportButton label="Simpan PNG" icon={<ImageDown className="h-4 w-4" />} run={saveSheetPng} primary />
          <ExportButton label="Simpan PDF" icon={<FileDown className="h-4 w-4" />} run={printSheetPdf} />
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">Berisi garis bilangan, rel urutan, dan namamu. PDF: pilih "Simpan sebagai PDF" di jendela cetak.</p>
      </Section>

      <Note>
        {checked && res.ordered && res.allPlaced
          ? `Hebat! Urutan ${dir === 'naik' ? 'terkecil ke terbesar' : 'terbesar ke terkecil'}: ${target.join(', ')}. Di garis bilangan, makin ke kanan makin besar.`
          : off >= 0
            ? lineHint(cards[off], line[off]!)
            : 'Bandingkan dua kartu dulu: lihat puluhannya, lalu satuannya. Garis bilangan membantu: makin ke kanan, makin besar. Perbesar garis (misalnya 40–50) untuk melihat setiap bilangan.'}
      </Note>
    </>
  );
};
