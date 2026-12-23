import React from 'react';
import { Minus, ArrowDownWideNarrow, ArrowUpNarrowWide, BookAudio, Check, Combine, Download, Layers, Link2, MapPin, RefreshCw, Shuffle, Undo2, Ungroup } from 'lucide-react';
import { Blok, Btn, N, Segment } from './ui';
import { PadCard } from './PadCard';
import { BendaImg, TEMA, TEMAS } from '../kit/benda';
import { compare, expanded, isOrdered, makeTen, numberWord, placeValue, spokenOf, type Direction } from '../../math/belasan';
import * as L from '../../store/labStore';
import type { ModuleId } from '../../store/uiStore';
import { simpanKartu } from '../scenes/kartu';

/* The notebook holds only what is NOT already on the worksheet; the dock holds
   the object themes and one main action. */

const ic = 'h-[22px] w-[22px] shrink-0';

/* ------------------------------------------------------------ notebook */
const HitungPanel: React.FC = () => {
  const n = L.hitung.use((s) => s.n);
  const tab = L.hitung.use((s) => s.tab);
  const { puluhan, satuan } = placeValue(n);
  return (
    <>
      <Blok title={tab === 'hitung' ? 'Puluhan dan satuan' : 'Bentuk panjang'} say={L.nilaiSpoken(n)}>
        {tab === 'nilai' && <p className="font-hand pt-1 text-center text-[24px] font-bold leading-none text-slate-800">{numberWord(n)}</p>}
        <div className={tab === 'nilai' ? 'hidden' : 'grid grid-cols-2 gap-2'}>
          {[
            ['Puluhan', puluhan, 'var(--tens)', '#ecf8f0'],
            ['Satuan', satuan, 'var(--ones)', '#fdf1ea'],
          ].map(([t, v, c, bg]) => (
            <div key={t as string} className="rounded-[8px] py-2 text-center" style={{ background: bg as string, color: c as string }}>
              <div className="text-[15px] font-bold">{t}</div>
              <div className="text-[44px] font-bold leading-[1.1] tabular-nums">{v}</div>
            </div>
          ))}
        </div>
        <p className="py-3 text-center text-[28px] leading-none text-slate-800" aria-label={expanded(n)}>
          <N n={n} /> = <span className="font-bold text-[var(--tens)]">{puluhan * 10}</span> + <span className="font-bold text-[var(--ones)]">{satuan}</span>
        </p>
      </Blok>
      <PadCard id="hitung" guide={n} />
    </>
  );
};

const RELASI = [
  { id: 'lebih_banyak', words: 'lebih banyak dari', symbol: '>' },
  { id: 'lebih_sedikit', words: 'lebih sedikit dari', symbol: '<' },
  { id: 'sama_banyak', words: 'sama banyak dengan', symbol: '=' },
] as const;

const BandingPanel: React.FC = () => {
  const s = L.banding.use((x) => x);
  const noun = TEMA[L.temaStore.use((x) => x.tema)].noun;
  if (s.tab === 'urut') {
    const xs = s.slots.filter((x): x is number => x !== null);
    return (
      <>
        <Blok title="Arah urutan">
          <Segment<Direction>
            stack
            value={s.dir}
            onChange={L.setDir}
            options={[
              { id: 'naik', label: <><ArrowUpNarrowWide className={ic} />Terkecil → Terbesar</> },
              { id: 'turun', label: <><ArrowDownWideNarrow className={ic} />Terbesar → Terkecil</> },
            ]}
          />
        </Blok>
        <Blok title="Banyak kartu">
          <Segment<3 | 4 | 5> value={s.count} onChange={(c) => L.kartuBaru(c)} options={[3, 4, 5].map((c) => ({ id: c as 3 | 4 | 5, label: c }))} />
        </Blok>
        <Blok title="Yang terlihat">
          <p className="pb-2 text-[17px] leading-snug text-slate-700">
            {!s.checked
              ? 'Taruh semua kartu di rel, lalu cek di garis bilangan.'
              : isOrdered(xs, s.dir)
                ? `Semua panah searah. Bilangannya ${s.dir === 'naik' ? 'makin besar' : 'makin kecil'}.`
                : 'Ada panah yang berbalik arah. Coba geser kartunya.'}
          </p>
        </Blok>
      </>
    );
  }
  const c = compare(s.a, s.b);
  return (
    <>
      <Blok title="Kata pembanding" say={s.paired ? L.bandingSpoken(s.a, s.b) : 'Ketuk Pasangkan satu ke satu untuk membandingkan'}>
        <ul className="space-y-1">
          {RELASI.map((r) => {
            const on = s.paired && c.id === r.id;
            return (
              <li key={r.id} className={`flex h-14 items-center gap-3 rounded-[8px] px-3 text-[17px] font-bold ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-400'}`}>
                {s.symbols && <span className="w-6 text-center text-[28px] leading-none">{r.symbol}</span>}
                {r.words}
                {on && <Check className="ml-auto h-5 w-5" />}
              </li>
            );
          })}
        </ul>
      </Blok>
      <Blok title="Simbol">
        <Segment value={s.symbols ? 'ya' : 'tidak'} onChange={(v) => (v === 'ya') !== s.symbols && L.toggleSymbols()} options={[{ id: 'tidak', label: 'Kata saja' }, { id: 'ya', label: '<  =  >', title: 'Tampilkan simbol' }]} />
      </Blok>
      <Blok title="Selisihnya">
        <p className="pb-2 text-[17px] leading-snug text-slate-700">{!s.paired ? 'Pasangkan dulu, lalu lihat yang tidak punya pasangan.' : c.diff ? `${c.diff} ${noun} tidak punya pasangan.` : 'Semua punya pasangan.'}</p>
      </Blok>
    </>
  );
};

const Langkah: React.FC<{ on: boolean; children: React.ReactNode }> = ({ on, children }) => <li className={`flex h-12 items-center gap-2 text-[24px] font-bold transition ${on ? 'text-slate-800' : 'text-slate-300 [&_span]:!text-slate-300'}`}>{children}</li>;

const OperasiPanel: React.FC = () => {
  const s = L.operasi.use((x) => x);
  if (s.tab === 'tambah') {
    const m = makeTen(s.a, s.b);
    const sum = s.a + s.b;
    return (
      <>
        <Blok title={m.crosses ? 'Genapkan ke 10' : 'Cara menghitung'} say={m.crosses ? spokenOf(`${s.a} + ${m.toTen} = 10. 10 + ${m.rest} = ${sum}`) : spokenOf(`${s.a} + ${s.b} = ${sum}`)}>
          {m.crosses ? (
            <ol>
              <Langkah on={s.phase >= 2}>
                <N n={s.a} /> + <N n={m.toTen} /> = <N n={10} />
              </Langkah>
              <Langkah on={s.phase >= 3}>
                <N n={10} /> + <N n={m.rest} /> = <N n={sum} />
              </Langkah>
            </ol>
          ) : (
            <p className="pb-2 text-[17px] leading-snug text-slate-700">{sum <= 10 ? 'Semuanya muat di bingkai pertama.' : 'Bingkai pertama sudah penuh. Sisanya masuk ke bingkai kedua.'}</p>
          )}
        </Blok>
        <PadCard id="operasi" title="Tulis hasilnya" guide={s.phase === 3 ? sum : null} />
      </>
    );
  }
  const t = s.taken.length;
  const left = s.start - t;
  const over = s.start - 10;
  const crosses = s.start > 10 && left < 10;
  return (
    <>
      <Blok title={crosses ? 'Lewat 10' : 'Sisanya'} say={spokenOf(crosses ? `${s.start} − ${over} = 10. 10 − ${t - over} = ${left}` : `${s.start} − ${t} = ${left}`)}>
        {crosses ? (
          <ol>
            <Langkah on>
              <N n={s.start} /> − <N n={over} /> = <N n={10} />
            </Langkah>
            <Langkah on>
              <N n={10} /> − <N n={t - over} /> = <N n={left} />
            </Langkah>
          </ol>
        ) : (
          <p className="pb-2 text-[17px] leading-snug text-slate-700">{t ? `Diambil ${t}, masih ada ${left}.` : 'Belum ada yang diambil.'}</p>
        )}
      </Blok>
      <PadCard id="operasi" title="Tulis hasilnya" guide={t ? left : null} />
    </>
  );
};

const CeritaPanel: React.FC = () => {
  const s = L.cerita.use((x) => x);
  const step = L.stepOf(s);
  return (
    <>
      <ol className="pb-1 pt-1">
        {['Dengarkan soal cerita', 'Pilih + atau − lalu peragakan', 'Tulis hasil dan simpan'].map((t, i) => {
          const on = step === i + 1;
          const done = step > i + 1;
          return (
            <li key={t} className={`flex min-h-12 items-center gap-3 rounded-[8px] px-2 py-1.5 text-[16px] font-bold leading-tight ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : done ? 'text-slate-700' : 'text-slate-400'}`}>
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[16px] ${on ? 'bg-[var(--mod)] text-white' : done ? 'bg-slate-200 text-slate-700' : 'ring-1 ring-inset ring-slate-300'}`}>{done ? <Check className="h-4 w-4" /> : i + 1}</span>
              {t}
            </li>
          );
        })}
      </ol>
      <PadCard id="cerita" title="Tulis hasilnya" guide={step === 3 ? L.hasilOf(s) : null} picked={s.answer} onPick={L.pilihJawab} />
    </>
  );
};

export const Panel: React.FC<{ id: ModuleId }> = ({ id }) => (id === 'hitung' ? <HitungPanel /> : id === 'banding' ? <BandingPanel /> : id === 'operasi' ? <OperasiPanel /> : <CeritaPanel />);

/* ---------------------------------------------------------------- dock */
const Tema: React.FC = () => {
  const tema = L.temaStore.use((s) => s.tema);
  return (
    <>
      {TEMAS.map((t) => (
        <button key={t} type="button" title={TEMA[t].name} aria-label={TEMA[t].name} aria-pressed={t === tema} onClick={() => L.setTema(t)} className={`flex h-16 w-16 items-center justify-center rounded-[10px] transition ${t === tema ? 'bg-[var(--mod-tint)] ring-2 ring-inset ring-[var(--mod)]' : 'hover:bg-slate-100'}`}>
          <BendaImg id={TEMA[t].a} className="h-12 w-12" />
        </button>
      ))}
      <span className="mx-1.5 h-9 w-px bg-slate-200" />
    </>
  );
};

const HitungDock: React.FC = () => {
  const { tab, n, bundled, stacked } = L.hitung.use((s) => s);
  if (tab === 'nilai')
    return (
      <>
        <Tema />
        <Btn primary disabled={n < 10} glow={!stacked} onClick={L.tumpuk}>
          <Layers className={ic} />
          {stacked ? 'Pisahkan Kartu' : 'Tumpuk Kartu'}
        </Btn>
      </>
    );
  return (
    <>
      <Tema />
      {bundled && (
        <Btn title="Lepas ikatan" onClick={L.lepasIkat}>
          <Undo2 className={ic} />
        </Btn>
      )}
      {bundled ? (
        <Btn primary onClick={() => L.setHitungTab('nilai')}>
          <Layers className={ic} />
          Lihat Nilai Tempat
        </Btn>
      ) : (
        <Btn primary disabled={n < 10} glow onClick={L.ikat}>
          <Combine className={ic} />
          Ikat 10!
        </Btn>
      )}
    </>
  );
};

const BandingDock: React.FC = () => {
  const s = L.banding.use((x) => x);
  if (s.tab === 'urut')
    return (
      <>
        <Btn onClick={() => L.kartuBaru()}>
          <Shuffle className={ic} />
          Kartu Baru
        </Btn>
        <Btn primary disabled={s.slots.includes(null)} glow={!s.checked} onClick={L.cekGaris}>
          <MapPin className={ic} />
          {s.checked ? 'Angkat Pin' : 'Cek di Garis Bilangan'}
        </Btn>
      </>
    );
  return (
    <>
      <Tema />
      <Btn primary onClick={L.pasangkan}>
        {s.paired ? <Ungroup className={ic} /> : <Link2 className={ic} />}
        {s.paired ? 'Kembali ke Bingkai' : 'Pasangkan 1-ke-1'}
      </Btn>
    </>
  );
};

const OperasiDock: React.FC = () => {
  const s = L.operasi.use((x) => x);
  if (s.tab === 'tambah')
    return (
      <>
        <Tema />
        <Btn primary disabled={s.a + s.b === 0} onClick={L.gabung}>
          {s.phase ? <Ungroup className={ic} /> : <Combine className={ic} />}
          {s.phase ? 'Pisahkan Lagi' : 'Gabungkan +'}
        </Btn>
      </>
    );
  return (
    <>
      <Tema />
      <Btn title="Kembalikan semua" disabled={!s.taken.length} onClick={L.kembalikan}>
        <Undo2 className={ic} />
      </Btn>
      <Btn primary disabled={s.taken.length >= s.start} onClick={L.ambilSatu}>
        <Minus className={ic} />
        Ambil Satu
      </Btn>
    </>
  );
};

const CeritaDock: React.FC = () => {
  const s = L.cerita.use((x) => x);
  const step = L.stepOf(s);
  return (
    <>
      <Btn onClick={L.ceritaLain}>
        <RefreshCw className={ic} />
        Cerita Lain
      </Btn>
      <Btn title="Simpan Kartu Cerita Hitungku (PNG)" disabled={step < 3} onClick={() => void simpanKartu()}>
        <Download className={ic} />
        Simpan Kartu
      </Btn>
      <Btn primary glow={step === 1} onClick={L.bacakan}>
        <BookAudio className={ic} />
        Bacakan Ceritaku
      </Btn>
    </>
  );
};

export const Dock: React.FC<{ id: ModuleId }> = ({ id }) => (id === 'hitung' ? <HitungDock /> : id === 'banding' ? <BandingDock /> : id === 'operasi' ? <OperasiDock /> : <CeritaDock />);
