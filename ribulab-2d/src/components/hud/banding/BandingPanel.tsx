import React, { useMemo } from 'react';
import { ArrowLeftRight, Columns3, ListOrdered, MapPin, Minus, Plus, RotateCcw, Shuffle, Sparkles, StepForward, Trash, ZoomIn } from 'lucide-react';
import { OP_WORD, PLACE, PLACES, compareStepwise, comparisonSentence, formatNumber, lineWindow, numberToIndonesianWords, sortAsc, type PlaceId } from '../../../math/bilangan';
import { CARD_SETS, PAIRS, checkOrder, pairHint, stepChip, stepSentence } from '../../../math/banding';
import {
  addPin,
  bump,
  checkOnLine,
  loadPair,
  loadSet,
  newSet,
  removePin,
  selectPin,
  setA,
  setB,
  setBanding,
  setCardCount,
  setDir,
  setPinValue,
  setZoom,
  shuffleCards,
  stepNext,
  stepReset,
  swapAB,
  useBanding,
  type BandingLab,
  type Zoom,
} from '../../../store/bandingStore';
import { LIMIT_TEXT, notify, resetModule, useUi } from '../../../store/uiStore';
import { Chip, DockButton, Note, NumberField, Section, SpeakButton } from '../ui';

/* ============================================================================
 * Modul 3 HUD — Nav (sub-labs 3A / 3B / 3C), Panel (inspector ≤ 330 px), Dock.
 * ========================================================================== */

const LABS: Array<{ id: BandingLab; label: string; icon: React.ReactNode }> = [
  { id: 'kolom', label: '3A Komparator Kolom', icon: <Columns3 className="h-4 w-4" /> },
  { id: 'garis', label: '3B Garis Bilangan Zoom', icon: <ZoomIn className="h-4 w-4" /> },
  { id: 'urut', label: '3C Papan Urutkan', icon: <ListOrdered className="h-4 w-4" /> },
];

export const BandingNav: React.FC = () => {
  const lab = useBanding((s) => s.lab);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {LABS.map((l) => (
        <Chip key={l.id} active={lab === l.id} onClick={() => setBanding({ lab: l.id })}>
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
    Reset
  </DockButton>
);

/* ------------------------------------------------------------------ dock --- */

export const BandingDock: React.FC = () => {
  const lab = useBanding((s) => s.lab);
  if (lab === 'garis') return <GarisDock />;
  if (lab === 'urut') return <UrutDock />;
  return <KolomDock />;
};

const KolomDock: React.FC = () => {
  const a = useBanding((s) => s.a);
  const b = useBanding((s) => s.b);
  const step = useBanding((s) => s.step);
  const total = useMemo(() => compareStepwise(a, b).steps.length, [a, b]);
  const label = step === 0 ? 'Bandingkan Bertahap' : step < total ? `Langkah ${step + 1}: Kolom Berikutnya` : 'Ulangi dari Awal';
  return (
    <>
      <label className="flex shrink-0 items-center gap-1.5 pl-2 text-sm font-extrabold text-amber-700">
        A
        <NumberField value={a} onChange={setA} onLimit={() => notify(LIMIT_TEXT)} ariaLabel="Bilangan A" className="!w-[88px]" />
      </label>
      <label className="flex shrink-0 items-center gap-1.5 pl-1 text-sm font-extrabold text-pink-700">
        B
        <NumberField value={b} onChange={setB} onLimit={() => notify(LIMIT_TEXT)} ariaLabel="Bilangan B" className="!w-[88px]" />
      </label>
      <Sep />
      <DockButton primary onClick={stepNext} title="Periksa kolom demi kolom, mulai dari nilai tempat terbesar">
        {step >= total ? <RotateCcw className="h-4 w-4" /> : <StepForward className="h-4 w-4" />}
        {label}
      </DockButton>
      <DockButton onClick={swapAB} title="Tukar bilangan A dan B">
        <ArrowLeftRight className="h-4 w-4" />
        Tukar
      </DockButton>
      <ResetButton />
    </>
  );
};

const ZOOMS: Array<{ z: Zoom; text: string }> = [
  { z: 100, text: 'Luas: 0–1.000, loncat 100' },
  { z: 10, text: 'Menengah: satu ratusan, loncat 10' },
  { z: 1, text: 'Dekat: 20 bilangan, loncat 1' },
];

const GarisDock: React.FC = () => {
  const zoom = useBanding((s) => s.zoom);
  const n = useBanding((s) => s.pins.length);
  return (
    <>
      {ZOOMS.map(({ z, text }) => (
        <DockButton key={z} active={zoom === z} onClick={() => setZoom(z)} title={text}>
          <ZoomIn className="h-4 w-4" />
          Zoom {z}
        </DockButton>
      ))}
      <Sep />
      <DockButton onClick={() => addPin()} disabled={n >= 5} title="Tambah pin (paling banyak 5)">
        <Plus className="h-4 w-4" />
        Tambah Pin
      </DockButton>
      <DockButton onClick={() => removePin()} disabled={n <= 3} title="Lepas pin terpilih (paling sedikit 3)">
        <Minus className="h-4 w-4" />
        Lepas Pin
      </DockButton>
      <ResetButton />
    </>
  );
};

const UrutDock: React.FC = () => {
  const dir = useBanding((s) => s.dir);
  return (
    <>
      <DockButton active={dir === 'naik'} onClick={() => setDir('naik')} title="Urutkan dari terkecil ke terbesar">
        Kecil → Besar
      </DockButton>
      <DockButton active={dir === 'turun'} onClick={() => setDir('turun')} title="Urutkan dari terbesar ke terkecil">
        Besar → Kecil
      </DockButton>
      <Sep />
      <DockButton primary onClick={checkOnLine} title="Jatuhkan titik setiap kartu ke garis bilangan">
        <MapPin className="h-4 w-4" />
        Cek di Garis Bilangan
      </DockButton>
      <DockButton onClick={shuffleCards} title="Kembalikan kartu ke meja dengan urutan acak">
        <Shuffle className="h-4 w-4" />
        Acak
      </DockButton>
      <DockButton onClick={() => newSet()} title="Ambil kartu bilangan baru">
        <Sparkles className="h-4 w-4" />
        Kartu Baru
      </DockButton>
      <ResetButton />
    </>
  );
};

/* ------------------------------------------------------------- inspector --- */

export const BandingPanel: React.FC = () => {
  const lab = useBanding((s) => s.lab);
  if (lab === 'garis') return <GarisPanel />;
  if (lab === 'urut') return <UrutPanel />;
  return <KolomPanel />;
};

/** ± 100 / 10 / 1 buttons for one number. */
const PlaceBumps: React.FC<{ k: 'a' | 'b'; n: number }> = ({ k, n }) => {
  const ink = usePlaceInk();
  const places = PLACES.slice(1);
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {places.map((p) => (
        <div key={p.id} className="flex flex-col items-stretch gap-1">
          <button type="button" onClick={() => bump(k, p.value)} className="flex h-12 items-center justify-center gap-0.5 rounded-xl text-[15px] font-extrabold text-white transition active:scale-95" style={{ background: ink(p.id) }} aria-label={`Tambah ${p.value}`}>
            <Plus className="h-4 w-4" />
            {p.value}
          </button>
          <button type="button" onClick={() => bump(k, -p.value)} disabled={n - p.value < 0} className="flex h-12 items-center justify-center gap-0.5 rounded-xl border-2 bg-white text-[15px] font-extrabold transition active:scale-95 disabled:opacity-35" style={{ borderColor: ink(p.id), color: ink(p.id) }} aria-label={`Kurangi ${p.value}`}>
            <Minus className="h-4 w-4" />
            {p.value}
          </button>
        </div>
      ))}
    </div>
  );
};

const NumberBox: React.FC<{ k: 'a' | 'b'; n: number }> = ({ k, n }) => (
  <Section title={`Bilangan ${k.toUpperCase()}`} accent={k === 'a' ? '#b45309' : '#be185d'} right={<SpeakButton n={n} label="" className="!px-2.5" />}>
    <div className="mb-2 flex items-baseline gap-2">
      <span className="text-3xl font-extrabold tabular-nums text-slate-900">{formatNumber(n)}</span>
      <span className="font-hand text-[15px] leading-tight text-slate-700">{numberToIndonesianWords(n)}</span>
    </div>
    <PlaceBumps k={k} n={n} />
  </Section>
);

const KolomPanel: React.FC = () => {
  const a = useBanding((s) => s.a);
  const b = useBanding((s) => s.b);
  const step = useBanding((s) => s.step);
  const ink = usePlaceInk();
  const cmp = useMemo(() => compareStepwise(a, b), [a, b]);
  const finished = step >= cmp.steps.length;
  const sentence = comparisonSentence(a, b, cmp.op);
  const spoken = `${numberToIndonesianWords(a)} ${OP_WORD[cmp.op]} ${numberToIndonesianWords(b)}`;
  const hint = pairHint(a, b);
  return (
    <>
      <Section title="Ringkasan Kolom-demi-Kolom">
        {step === 0 ? (
          <p className="text-[13px] leading-relaxed text-slate-600">
            Tekan <b>Bandingkan Bertahap</b>. Kita cek kolom paling kiri dulu (nilai tempat terbesar), lalu geser ke kanan.
          </p>
        ) : (
          <ol className="space-y-1.5">
            {cmp.steps.slice(0, step).map((s, i) => (
              <li key={s.place} className={`rounded-lg border px-2.5 py-1.5 text-[13px] leading-snug ${i === step - 1 ? 'border-slate-300 bg-white' : 'border-transparent bg-slate-50 text-slate-600'}`}>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: ink(s.place) }} />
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
            <span className="font-hand text-[19px] font-bold leading-tight text-slate-900">{sentence}</span>
            <SpeakButton text={spoken} label="" className="!px-2.5" />
          </div>
        )}
        {step > 0 && (
          <button type="button" onClick={stepReset} className="mt-2 text-[12px] font-semibold text-slate-500 underline-offset-2 hover:underline">
            Mulai lagi dari langkah 1
          </button>
        )}
      </Section>

      <Section title="Contoh Menarik">
        <div className="flex flex-wrap gap-1.5">
          {PAIRS.map((p) => (
            <Chip key={`${p.a}-${p.b}`} active={a === p.a && b === p.b} onClick={() => loadPair(p.a, p.b)}>
              {formatNumber(p.a)} &amp; {formatNumber(p.b)}
            </Chip>
          ))}
        </div>
      </Section>

      <NumberBox k="a" n={a} />
      <NumberBox k="b" n={b} />

      <Note>
        {hint ?? 'Bandingkan mulai dari kolom terbesar. Kalau sama, geser ke kolom berikutnya. Kolom pertama yang berbeda menentukan hasilnya.'}
        <span className="mt-1 block">
          Mulut buaya selalu terbuka ke bilangan yang <b>lebih besar</b>.
        </span>
      </Note>
    </>
  );
};

const GarisPanel: React.FC = () => {
  const pins = useBanding((s) => s.pins);
  const selected = useBanding((s) => s.selected);
  const zoom = useBanding((s) => s.zoom);
  const sel = pins.find((p) => p.id === selected);
  const win = lineWindow(zoom, sel?.v ?? 500);
  const sorted = [...pins].sort((p, q) => p.v - q.v);
  const chain = sorted.map((p, i) => (i ? `${sorted[i - 1].v === p.v ? '=' : '<'} ${formatNumber(p.v)}` : formatNumber(p.v))).join(' ');
  return (
    <>
      <Section title="Tingkat Zoom">
        <div className="grid grid-cols-3 gap-1.5">
          {ZOOMS.map(({ z }) => (
            <Chip key={z} active={zoom === z} onClick={() => setZoom(z)}>
              Zoom {z}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-[13px] leading-snug text-slate-600">
          {ZOOMS.find((q) => q.z === zoom)?.text}. Sekarang terlihat{' '}
          <b className="tabular-nums text-slate-900">
            {formatNumber(win.from)}–{formatNumber(win.to)}
          </b>
          .
        </p>
      </Section>

      <Section title="Pin Bilangan" right={<span className="text-[12px] font-semibold text-slate-500">{pins.length} dari 5</span>}>
        <ul className="space-y-1.5">
          {pins.map((p) => (
            <li key={p.id} className={`flex items-center gap-2 rounded-xl border-2 p-1 pr-1.5 ${p.id === selected ? 'bg-white' : 'border-transparent bg-slate-50'}`} style={p.id === selected ? { borderColor: p.color } : undefined}>
              <button type="button" onClick={() => selectPin(p.id)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white" style={{ background: p.color }} title="Pilih pin ini">
                <MapPin className="h-5 w-5" />
              </button>
              <NumberField value={p.v} onChange={(v) => setPinValue(p.id, v)} onLimit={() => notify(LIMIT_TEXT)} ariaLabel="Nilai pin" className="!h-11 !w-[78px] !text-xl" />
              <button type="button" onClick={() => selectPin(p.id)} className="min-w-0 flex-1 text-left text-[12px] font-semibold text-slate-500">
                {p.id === selected ? 'terpilih' : 'pilih'}
              </button>
              <SpeakButton n={p.v} label="" className="!min-h-10 !px-2" />
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-1.5">
          <Chip onClick={() => addPin()} disabled={pins.length >= 5}>
            <Plus className="h-4 w-4" />
            Tambah pin
          </Chip>
          <Chip onClick={() => removePin()} disabled={pins.length <= 3}>
            <Trash className="h-4 w-4" />
            Lepas pin terpilih
          </Chip>
        </div>
      </Section>

      <Section title="Urutan di Garis">
        <p className="font-hand text-[19px] font-bold leading-snug text-slate-900">{chain}</p>
        <p className="mt-1 text-[13px] text-slate-600">Makin ke kanan, makin besar.</p>
      </Section>

      <Note>
        Kaca pembesar di garis atas menunjukkan bagian yang sedang diperbesar. Pada <b>Zoom 1</b> terlihat bilangan yang sangat berdekatan, misalnya 389, 390, 391.
      </Note>
    </>
  );
};

const SET_NAMES = ['Campuran', 'Sekitar 300', 'Dekat 1.000', 'Angka 5, 4, 0'];

const UrutPanel: React.FC = () => {
  const cards = useBanding((s) => s.cards);
  const slots = useBanding((s) => s.slots);
  const dir = useBanding((s) => s.dir);
  const checked = useBanding((s) => s.checked);
  const setNo = useBanding((s) => s.setNo);
  const res = checkOrder(
    slots.map((ci) => (ci === null ? null : cards[ci])),
    dir,
  );
  const spoken = res.placed.map((p, i) => (i ? `${OP_WORD[res.placed[i - 1].v < p.v ? '<' : res.placed[i - 1].v > p.v ? '>' : '=']} ${numberToIndonesianWords(p.v)}` : numberToIndonesianWords(p.v))).join(', ');
  const target = dir === 'naik' ? sortAsc(cards) : sortAsc(cards).reverse();
  return (
    <>
      <Section title="Arah Urutan">
        <div className="grid grid-cols-2 gap-1.5">
          <Chip active={dir === 'naik'} onClick={() => setDir('naik')}>
            Terkecil → Terbesar
          </Chip>
          <Chip active={dir === 'turun'} onClick={() => setDir('turun')}>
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
                <span className="text-[15px] font-extrabold tabular-nums text-slate-900">{res.chain}</span>
                <SpeakButton text={spoken} label="" className="!px-2.5" />
              </div>
            )}
            <p className="mt-2 text-[12.5px] leading-snug text-slate-600">Tali dari kartu ke titiknya tidak saling silang kalau urutannya sudah cocok dengan garis.</p>
          </>
        ) : (
          <p className="text-[13px] leading-relaxed text-slate-600">
            Letakkan kartu di rel, lalu tekan <b>Cek di Garis Bilangan</b>. Setiap kartu akan menjatuhkan titik ke garis bilangan.
          </p>
        )}
      </Section>

      <Section title="Kartu">
        <div className="mb-2 flex items-center gap-1.5">
          <span className="mr-1 text-[12px] font-semibold text-slate-500">Banyak kartu</span>
          {[3, 4, 5].map((k) => (
            <Chip key={k} active={cards.length === k} onClick={() => setCardCount(k)} className="!min-w-11">
              {k}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CARD_SETS.map((_, i) => (
            <Chip key={i} active={setNo === i} onClick={() => loadSet(i, cards.length)}>
              {SET_NAMES[i]}
            </Chip>
          ))}
          <Chip active={setNo < 0} onClick={() => newSet(cards.length)}>
            <Sparkles className="h-4 w-4" />
            Kartu baru
          </Chip>
        </div>
      </Section>

      <Note>
        {checked && res.ordered && res.allPlaced
          ? `Hebat! Kartumu ${dir === 'naik' ? 'naik dari kiri ke kanan' : 'turun dari kiri ke kanan'}: ${target.map(formatNumber).join(', ')}.`
          : 'Bandingkan dua kartu dulu: lihat ratusannya, lalu puluhannya, lalu satuannya. Garis bilangan membantu mengecek: makin ke kanan, makin besar.'}
      </Note>
    </>
  );
};
