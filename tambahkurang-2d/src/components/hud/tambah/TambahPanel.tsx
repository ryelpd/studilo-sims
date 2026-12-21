import React from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, Combine, Eraser, Minus, Network, PenLine, Plus, Shuffle, ShoppingBasket, Split, Undo2, X } from 'lucide-react';
import { MAX, SYM, addSpoken, numberWord } from '../../../math/hitung';
import { sayText } from '../../../math/speech';
import { bondDone, bondSpoken, pairList, sides, topLeft } from '../../../math/tambah';
import { StickerImg, TEMA, TEMAS } from '../../kit/sticker';
import { FingerPad } from '../../kit/FingerPad';
import { MEANING, acak, clearPad, gabungkan, kosongkan, nextTema, openPad, pisahkan, setN, setSub, setTema, stepN, togglePadGuide, tukar, useTambah, useTambahFx } from '../../../store/tambahStore';
import { Chip, DockButton, Note, Section, SpeakButton } from '../ui';

/* ============================================================================
 * Modul 1 HUD: sub-lab chips (1A Gabung Bersama, 1B Pohon Pasangan), the
 * inspector (big colour-coded sentence + speaker, pairs list, theme chips,
 * Papan Tulis Jari, Apa yang Terjadi?) and the dock (Gabungkan!, Tukar Posisi,
 * Pisahkan, Tema | number ±, Acak, Kosongkan dahan).
 * ========================================================================== */

const INK = '#1f2937';
const NONE: string[] = [];
const WORD: Record<string, string> = { [SYM.plus]: 'tambah', [SYM.eq]: 'sama dengan', '?': 'berapa?' };

interface Tok {
  t: string;
  color: string;
}

/** Big sentence in HTML; every token can be tapped to hear it. */
const BigSentence: React.FC<{ tokens: Tok[]; size?: string }> = ({ tokens, size = 'text-[46px]' }) => (
  <div className={`flex flex-wrap items-center justify-center gap-x-1 font-extrabold leading-none tabular-nums ${size}`}>
    {tokens.map((tk, i) => (
      <button
        key={i}
        type="button"
        onClick={() => sayText(WORD[tk.t] ?? numberWord(Number(tk.t)))}
        className={`min-h-16 min-w-9 rounded-xl px-1 transition hover:bg-slate-100 ${tk.t === '?' ? 'border-2 border-dashed border-slate-300 text-slate-400' : ''}`}
        style={tk.t === '?' ? undefined : { color: tk.color }}
      >
        {tk.t}
      </button>
    ))}
  </div>
);

/* ------------------------------------------------------------------ nav */

export const TambahNav: React.FC = () => {
  const sub = useTambah((s) => s.sub);
  return (
    <div className="frosted-hud inline-flex items-center gap-1 rounded-2xl p-1.5">
      <Chip active={sub === 'gabung'} onClick={() => setSub('gabung')}>
        <ShoppingBasket className="h-5 w-5" />
        1A. Gabung Bersama
      </Chip>
      <Chip active={sub === 'pohon'} onClick={() => setSub('pohon')}>
        <Network className="h-5 w-5" />
        1B. Pohon Pasangan
      </Chip>
    </div>
  );
};

/* ------------------------------------------------------------- sections */

const TemaSection: React.FC = () => {
  const tema = useTambah((s) => s.tema);
  return (
    <Section title="Pilih Benda">
      <div className="grid grid-cols-2 gap-1.5">
        {TEMAS.map((id) => {
          const t = TEMA[id];
          return (
            <Chip key={id} active={tema === id} onClick={() => setTema(id)} className="w-full flex-col !gap-0 py-1">
              <span className="flex">
                <StickerImg id={t.a} className="h-9 w-9" />
                <StickerImg id={t.b} className="h-9 w-9" />
              </span>
              {t.name}
            </Chip>
          );
        })}
      </div>
    </Section>
  );
};

const PadSection: React.FC<{ n: number }> = ({ n }) => (
  <Section title="Papan Tulis Jari">
    <button
      type="button"
      onClick={() => openPad(true)}
      className="flex min-h-16 w-full items-center justify-center gap-3 rounded-xl border-2 border-dashed border-[var(--mod)] bg-[var(--mod-tint)] px-3 text-[16px] font-bold text-slate-800 transition hover:brightness-105 active:scale-[0.98]"
    >
      <PenLine className="h-6 w-6" style={{ color: 'var(--mod)' }} />
      Tulis angka
      <span className="text-3xl font-extrabold tabular-nums text-slate-900">{n}</span>
    </button>
  </Section>
);

/** Finger tracing pad in a paper overlay (portal: the inspector's backdrop-filter would trap `fixed`). */
const PadOverlay: React.FC<{ n: number }> = ({ n }) => {
  const open = useTambah((s) => s.padOpen);
  const guide = useTambah((s) => s.padGuide);
  const clear = useTambah((s) => s.padClear);
  if (!open) return null;
  return createPortal(
    <div data-hud className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4" onPointerDown={(e) => e.target === e.currentTarget && openPad(false)}>
      <div className="frosted-hud relative flex max-h-full w-[560px] max-w-full flex-col gap-3 rounded-3xl p-4">
        <span className="paper-tape" />
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-hand text-2xl font-bold text-slate-900">
            <span className="hl">Papan Tulis Jari</span>
          </h3>
          <button type="button" title="Tutup" onClick={() => openPad(false)} className="flex h-16 w-16 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100">
            <X className="h-7 w-7" />
          </button>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[56px] font-extrabold leading-none tabular-nums text-slate-900">{n}</span>
          <span className="font-hand flex-1 text-[20px] leading-snug text-slate-700">Tulis angka {numberWord(n)} dengan jarimu.</span>
          <SpeakButton text={`Tulis angka ${numberWord(n)}.`} label="" />
        </div>
        <FingerPad id="tambah" guide={String(n)} showGuide={guide} clearKey={`${clear}-${n}`} color="#16a34a" className="h-[min(380px,48vh)] w-full rounded-2xl border-2 border-slate-200 bg-white" />
        <div className="flex flex-wrap gap-2">
          <Chip active={guide} onClick={togglePadGuide}>
            Garis bantu {guide ? 'nyala' : 'mati'}
          </Chip>
          <Chip onClick={clearPad}>
            <Eraser className="h-5 w-5" />
            Hapus
          </Chip>
          <Chip onClick={() => openPad(false)} className="ml-auto">
            Selesai
          </Chip>
        </div>
      </div>
    </div>,
    document.body,
  );
};

/* ---------------------------------------------------------------- panel */

const GabungPanel: React.FC = () => {
  const tema = useTambah((s) => s.tema);
  const a = useTambah((s) => s.a);
  const b = useTambah((s) => s.b);
  const swapped = useTambah((s) => s.swapped);
  const merged = useTambah((s) => s.merged);
  const pair = useTambah((s) => s.pair);
  const anim = useTambahFx((s) => s.anim);
  const T = TEMA[tema];
  const s = sides(a, b, swapped);
  const lc = s.leftG === 'A' ? T.colorA : T.colorB;
  const rc = s.rightG === 'A' ? T.colorA : T.colorB;
  const ln = s.leftG === 'A' ? T.aName : T.bName;
  const rn = s.rightG === 'A' ? T.aName : T.bName;
  const showResult = pair || (merged && anim?.kind !== 'gabung');
  const line = (l: number, lcol: string, r: number, rcol: string, res: boolean): Tok[] => [
    { t: String(l), color: lcol },
    { t: SYM.plus, color: INK },
    { t: String(r), color: rcol },
    { t: SYM.eq, color: INK },
    { t: res ? String(l + r) : '?', color: INK },
  ];
  const total = a + b;
  return (
    <>
      <Section title="Kalimat Matematika" right={<SpeakButton text={showResult ? addSpoken(s.left, s.right) : `${numberWord(s.left)} tambah ${numberWord(s.right)} sama dengan berapa?`} label="" />}>
        <BigSentence tokens={line(s.left, lc, s.right, rc, showResult)} />
        {pair && (
          <>
            <p className="font-hand text-center text-[18px] font-bold text-slate-600">sama dengan</p>
            <BigSentence tokens={line(s.right, rc, s.left, lc, true)} />
          </>
        )}
        <p className="font-hand mt-1 text-center text-[17px] leading-snug text-slate-700">
          <b style={{ color: lc }}>{s.left} {ln}</b> dan <b style={{ color: rc }}>{s.right} {rn}</b>
        </p>
      </Section>

      <Note>
        {pair ? (
          <>Keranjang ditukar, jumlahnya tetap {total}. Urutan boleh ditukar: {s.left} + {s.right} = {s.right} + {s.left}.</>
        ) : merged ? (
          <>{MEANING} Hitung di Bingkai Sepuluh: ada {total}.</>
        ) : total >= MAX ? (
          <>Sudah pas sepuluh! Ketuk Gabungkan untuk melihat Bingkai Sepuluh penuh.</>
        ) : (
          <>Ketuk benda di nampan atau tombol + untuk mengisi keranjang. Lalu ketuk Gabungkan!</>
        )}
      </Note>

      <TemaSection />
      <PadSection n={total} />
      <PadOverlay n={total} />
    </>
  );
};

const NumberGrid: React.FC = () => {
  const n = useTambah((s) => s.bond.n);
  return (
    <section className="rounded-xl border border-slate-200/80 bg-white px-1.5 py-3">
      <h3 className="font-hand mb-2 flex items-center gap-2 px-1.5 text-[17px] font-bold text-slate-900">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: 'var(--mod)' }} />
        <span className="hl">Angka di Puncak</span>
      </h3>
      <div className="grid grid-cols-4 gap-1">
        {Array.from({ length: MAX }, (_, i) => i + 1).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setN(v)}
            className={`flex h-16 min-w-16 items-center justify-center rounded-xl border-2 text-3xl font-extrabold tabular-nums transition active:scale-95 ${v === n ? 'border-transparent text-white shadow' : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'}`}
            style={v === n ? { background: 'var(--mod)' } : undefined}
          >
            {v}
          </button>
        ))}
      </div>
    </section>
  );
};

const PohonPanel: React.FC = () => {
  const tema = useTambah((s) => s.tema);
  const bond = useTambah((s) => s.bond);
  const found = useTambah((s) => s.found[String(s.bond.n)] ?? NONE);
  const T = TEMA[tema];
  const done = bondDone(bond);
  const top = topLeft(bond);
  const pairs = pairList(bond.n, found);
  const all = pairs.every((p) => p.found);
  const tokens: Tok[] = [
    { t: String(bond.n), color: INK },
    { t: SYM.eq, color: INK },
    { t: done ? String(bond.left) : '?', color: T.colorA },
    { t: SYM.plus, color: INK },
    { t: done ? String(bond.right) : '?', color: T.colorB },
  ];
  return (
    <>
      <Section title="Kalimat Matematika" right={<SpeakButton text={done ? bondSpoken(bond.n, bond.left, bond.right) : `${numberWord(bond.n)} sama dengan berapa tambah berapa?`} label="" />}>
        <BigSentence tokens={tokens} />
        <p className="font-hand mt-1 text-center text-[17px] text-slate-700">
          {done ? (
            <>
              <b style={{ color: T.colorA }}>{bond.left}</b> di kiri, <b style={{ color: T.colorB }}>{bond.right}</b> di kanan
            </>
          ) : (
            <>masih {top} di atas</>
          )}
        </p>
      </Section>

      <Section title={`Semua Pasangan ${bond.n}`}>
        <div className="grid grid-cols-2 gap-1.5">
          {pairs.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => sayText(p.found ? `${numberWord(p.a)} tambah ${numberWord(p.b)}` : 'Belum ditemukan. Coba belah lagi!')}
              className={`flex min-h-16 items-center justify-center rounded-xl border-2 text-[26px] font-extrabold tabular-nums transition ${p.found ? 'border-green-600 bg-green-50' : 'border-dashed border-slate-300 text-slate-300'}`}
            >
              {p.found ? (
                <>
                  <span style={{ color: T.colorA }}>{p.a}</span>
                  <span className="px-1.5 text-slate-800">+</span>
                  <span style={{ color: T.colorB }}>{p.b}</span>
                </>
              ) : (
                '? + ?'
              )}
            </button>
          ))}
        </div>
        {all && <p className="font-hand mt-2 text-center text-[19px] font-bold text-green-700">Kamu menemukan semua pasangan {bond.n}!</p>}
      </Section>

      <NumberGrid />

      <Note>
        {done ? (
          <>
            {bond.n} dibelah menjadi {bond.left} dan {bond.right}. Ketuk satu benda supaya pindah dahan, atau pakai ‹ ›, untuk mencari pasangan lain.
          </>
        ) : (
          <>Ketuk atau seret benda di lingkaran atas ke dahan kiri dan kanan. Semua harus turun ke dahan.</>
        )}
      </Note>

      <TemaSection />
      <PadSection n={bond.n} />
      <PadOverlay n={bond.n} />
    </>
  );
};

export const TambahPanel: React.FC = () => {
  const sub = useTambah((s) => s.sub);
  return sub === 'gabung' ? <GabungPanel /> : <PohonPanel />;
};

/* ----------------------------------------------------------------- dock */

const TemaButton: React.FC = () => {
  const tema = useTambah((s) => s.tema);
  const T = TEMA[tema];
  return (
    <DockButton onClick={nextTema} title="Ganti benda (Apel, Stroberi, Donat, Balon)">
      <span className="flex">
        <StickerImg id={T.a} className="h-9 w-9" />
        <StickerImg id={T.b} className="-ml-2 h-9 w-9" />
      </span>
      {T.name}
    </DockButton>
  );
};

export const TambahDock: React.FC = () => {
  const sub = useTambah((s) => s.sub);
  const merged = useTambah((s) => s.merged);
  const total = useTambah((s) => s.a + s.b);
  const n = useTambah((s) => s.bond.n);
  const busy = useTambahFx((s) => !!s.anim);
  if (sub === 'gabung')
    return (
      <>
        <DockButton primary disabled={busy || merged || total === 0} onClick={gabungkan} title="Gabungkan isi kedua keranjang ke Bingkai Sepuluh">
          <Combine className="h-5 w-5" />
          Gabungkan!
        </DockButton>
        <DockButton disabled={busy} onClick={tukar} title="Tukar posisi keranjang kiri dan kanan (a + b = b + a)">
          <ArrowLeftRight className="h-5 w-5" />
          Tukar Posisi
        </DockButton>
        <DockButton disabled={busy || !merged} onClick={pisahkan} title="Kembalikan benda ke keranjang">
          <Split className="h-5 w-5" />
          Pisahkan
        </DockButton>
        <span className="mx-1 h-8 w-px bg-slate-200" />
        <TemaButton />
      </>
    );
  return (
    <>
      <DockButton onClick={() => stepN(-1)} disabled={n <= 1} title="Angka puncak dikurangi satu">
        <Minus className="h-5 w-5" />
      </DockButton>
      <span className="flex h-16 min-w-16 items-center justify-center rounded-xl bg-white px-2 text-4xl font-extrabold tabular-nums text-slate-900 ring-2 ring-inset ring-[var(--mod)]">{n}</span>
      <DockButton onClick={() => stepN(1)} title="Angka puncak ditambah satu">
        <Plus className="h-5 w-5" />
      </DockButton>
      <span className="mx-1 h-8 w-px bg-slate-200" />
      <DockButton primary onClick={acak} title="Belah secara acak">
        <Shuffle className="h-5 w-5" />
        Acak
      </DockButton>
      <DockButton onClick={kosongkan} title="Kembalikan semua benda ke lingkaran atas">
        <Undo2 className="h-5 w-5" />
        Kosongkan dahan
      </DockButton>
      <span className="mx-1 h-8 w-px bg-slate-200" />
      <TemaButton />
    </>
  );
};
