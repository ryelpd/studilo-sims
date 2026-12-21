import React from 'react';
import { ArrowLeftRight, Combine, Hammer, Hand, RotateCcw, Scissors, Search, WandSparkles } from 'lucide-react';
import { PLACE, PLACES, decompose, digitInfo, expandedTerms, numberToIndonesianWords, placesOf, type PlaceId } from '../../../math/bilangan';
import { CAP, ORDER, flexibleReading, isStandard, swapInfo, totalOf, wordTerms, type Blocks } from '../../../math/nilai';
import { LIMIT_TEXT, notify, resetModule, useUi } from '../../../store/uiStore';
import { gabungAny, loadBlocks, loadNumber, pecahAny, rapikan, setCountAt, setFocus, setMode, tukarDigit, useFx, useNilai, type NilaiMode } from '../../../store/nilaiStore';
import { Chip, DockButton, Note, NumberField, Section, SpeakButton, Stepper } from '../ui';

/* ============================================================================
 * Modul 3 HUD: inspector (number + name with speaker, Apa yang Terjadi?,
 * Tukar Posisi Digit, Kaca Pembesar, Bentuk Panjang, steppers per column,
 * presets) and the dock (Tambah / Gabung 10→1 / Pecah 1→10, Tukar Digit,
 * Rapikan, Reset).
 * ========================================================================== */

const INK = '#222120';

function usePlaceInk(): (p: PlaceId) => string {
  const on = useUi((s) => s.colorCode);
  return (p) => (on ? PLACE[p].color : INK);
}

/** The number with digits tinted by place (HTML); tap a digit = Kaca Pembesar. */
const Numeral: React.FC<{ n: number; focus: PlaceId | null }> = ({ n, focus }) => {
  const ink = usePlaceInk();
  const digits = String(n).split('');
  const shown = PLACES.slice(PLACES.length - digits.length);
  return (
    <div className="flex items-baseline justify-center text-[56px] font-extrabold leading-none tabular-nums">
      {digits.map((d, i) => {
        const p = shown[i].id;
        return (
          <button key={i} type="button" title={`Kaca Pembesar: ${PLACE[p].label}`} onClick={() => setFocus(p)} className="rounded-lg px-1 transition hover:bg-slate-100" style={{ color: ink(p), background: focus === p ? PLACE[p].tint : undefined, boxShadow: focus === p ? `inset 0 0 0 2px ${PLACE[p].color}` : undefined }}>
            {d}
          </button>
        );
      })}
    </div>
  );
};

const join = (items: React.ReactNode[]) => items.flatMap((x, i) => (i ? [<span key={`p${i}`} className="text-slate-400"> + </span>, x] : [x]));

const TukarCard: React.FC<{ n: number }> = ({ n }) => {
  const ink = usePlaceInk();
  const swap = useNilai((s) => s.swap);
  const busy = useFx((s) => !!s.anim);
  const info = swapInfo(n);
  const shown = swap && swap.to === n ? swap : null;
  const line = (v: number) => {
    const d = decompose(v);
    return (
      <div className="tabular-nums">
        <b className="text-slate-900">{v}</b> = <b style={{ color: ink('puluhan') }}>{d.puluhan} puluhan</b> + <b style={{ color: ink('satuan') }}>{d.satuan} satuan</b>
      </div>
    );
  };
  return (
    <Section title="Tukar Posisi Digit" right={<ArrowLeftRight className="h-4 w-4 text-slate-500" />}>
      <button
        type="button"
        disabled={!info || busy}
        onClick={tukarDigit}
        className="flex min-h-14 w-full items-center justify-center gap-3 rounded-xl bg-blue-600 px-3 text-2xl font-extrabold tabular-nums text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {info ? (
          <>
            {n < 10 ? `0${n}` : n} <ArrowLeftRight className="h-6 w-6 text-amber-200" /> {info.to < 10 ? `0${info.to}` : info.to}
          </>
        ) : (
          <span className="text-base">100 punya 3 angka</span>
        )}
      </button>
      {shown ? (
        <div className="mt-2 space-y-0.5 rounded-lg bg-slate-50 px-2.5 py-2 text-[14px] leading-snug text-slate-700">
          {line(shown.from)}
          {line(shown.to)}
          <p className="font-hand mt-1 text-[15px]">
            Puluhannya berubah dari {Math.floor(shown.from / 10)} menjadi {Math.floor(shown.to / 10)}: {shown.to > shown.from ? 'jauh lebih besar' : 'jauh lebih kecil'}, beda {Math.abs(shown.to - shown.from)}!
          </p>
        </div>
      ) : (
        <p className="font-hand mt-2 text-[15px] leading-snug text-slate-600">Angka puluhan dan satuan bertukar tempat. Lihat berapa ikat dan berapa satuan yang ada di meja sesudahnya.</p>
      )}
    </Section>
  );
};

const KacaCard: React.FC<{ n: number; blocks: Blocks; focus: PlaceId | null }> = ({ n, blocks, focus }) => {
  const ink = usePlaceInk();
  return (
    <Section title="Kaca Pembesar" right={<Search className="h-4 w-4 text-slate-500" />}>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {placesOf(n).map((p) => (
          <Chip key={p.id} active={focus === p.id} color={p.color} onClick={() => setFocus(p.id)}>
            {p.label}
          </Chip>
        ))}
      </div>
      {focus ? (
        (() => {
          const d = digitInfo(n, focus);
          return (
            <div className="overflow-hidden rounded-lg border-2" style={{ borderColor: PLACE[focus].color }}>
              <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
                <span className="text-[13px] font-semibold text-slate-600">Nilai Tempat</span>
                <span className="text-lg font-extrabold" style={{ color: ink(focus) }}>
                  {PLACE[focus].label}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[13px] font-semibold text-slate-600">Nilai Angka</span>
                <span className="text-lg font-extrabold tabular-nums" style={{ color: ink(focus) }}>
                  {d.value}
                </span>
              </div>
              <div className="font-hand bg-slate-50 px-3 py-1.5 text-[15px] text-slate-700">
                Angka {d.digit} di tempat {PLACE[focus].label.toLowerCase()}: {d.digit} × {PLACE[focus].value} = {d.value}
                {blocks[focus] !== d.digit && (
                  <span className="block text-slate-500">
                    Di meja ada {blocks[focus]} {focus} ({blocks[focus] * PLACE[focus].value}).
                  </span>
                )}
              </div>
            </div>
          );
        })()
      ) : (
        <p className="font-hand text-[15px] leading-snug text-slate-600">Ketuk satu angka pada bilangan untuk melihat nilai tempat dan nilai angkanya.</p>
      )}
    </Section>
  );
};

const Expanded: React.FC<{ blocks: Blocks }> = ({ blocks }) => {
  const ink = usePlaceInk();
  const n = totalOf(blocks);
  const std = isStandard(blocks);
  const used = ORDER.filter((p) => blocks[p] > 0);
  const flex = flexibleReading(n);
  const two = n >= 10 && n < 100;
  return (
    <Section title="Bentuk Panjang">
      <div className="space-y-1.5 text-[16px] font-bold leading-snug tabular-nums text-slate-900">
        {two && (
          <div>
            {n} ={' '}
            {join(
              expandedTerms(n, true).map((t) => (
                <span key={t.place} style={{ color: ink(t.place) }}>
                  {t.value}
                </span>
              )),
            )}
          </div>
        )}
        <div>
          {two ? '=' : `${n} =`}{' '}
          {join(
            wordTerms(n).map((t) => (
              <span key={t.place} style={{ color: ink(t.place) }}>
                {t.digit} {t.place}
              </span>
            )),
          )}
          {n >= 100 && (
            <>
              {' '}
              = <span style={{ color: ink('puluhan') }}>10 puluhan</span>
            </>
          )}
        </div>
      </div>
      <div className="font-hand mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[15px] leading-snug text-slate-700">
        {std ? (
          flex ? (
            <>Cara lain: {flex}</>
          ) : (
            'Tambah satuan sampai 10, lalu gabung jadi 1 puluhan.'
          )
        ) : (
          <>
            Cara lain (di meja):{' '}
            {join(
              used.map((p) => (
                <span key={p} className="font-bold" style={{ color: ink(p) }}>
                  {blocks[p]} {p}
                </span>
              )),
            )}{' '}
            = {n}. Tekan <b>Rapikan</b> untuk bentuk baku.
          </>
        )}
      </div>
    </Section>
  );
};

const PRESETS: Array<{ label: string; blocks?: Blocks; n?: number; note?: string }> = [
  { label: '57', n: 57 },
  { label: '43', n: 43 },
  {
    label: '3 puluhan + 13 satuan',
    blocks: { ratusan: 0, puluhan: 3, satuan: 13 },
    note: 'Di meja ada 3 puluhan dan 13 satuan. Hitung: 30 + 13 = 43. Tekan Gabung atau Rapikan: hasilnya 4 puluhan + 3 satuan, bilangannya tetap 43!',
  },
  { label: '38', n: 38 },
  { label: '60', n: 60 },
  { label: '9', n: 9 },
  { label: '99', n: 99 },
  {
    label: '10 puluhan',
    blocks: { ratusan: 0, puluhan: 10, satuan: 0 },
    note: 'Ada 10 puluhan di meja. Tekan tombol berkilau "Gabung Jadi 100" dan lihat 1 ratusan lahir!',
  },
  { label: '100', n: 100 },
];

const STEP_HINT: Record<PlaceId, string> = { ratusan: 'khusus 100', puluhan: '1 = sepuluh', satuan: '1 = satu' };

export const NilaiNav: React.FC = () => null;

export const NilaiPanel: React.FC = () => {
  const blocks = useNilai((s) => s.blocks);
  const focus = useNilai((s) => s.focus);
  const note = useNilai((s) => s.note);
  const n = totalOf(blocks);
  return (
    <>
      <Section title="Bilangan di Meja" right={<SpeakButton n={n} />}>
        <Numeral n={n} focus={focus} />
        <p className="font-hand mt-1 text-center text-[19px] font-bold leading-snug text-slate-700">{numberToIndonesianWords(n)}</p>
      </Section>

      <Note>{note}</Note>

      <Section title="Isi Tiap Kolom">
        <div className="space-y-2">
          {(['puluhan', 'satuan', 'ratusan'] as PlaceId[]).map((p) => (
            <Stepper
              key={p}
              label={
                <span className="flex flex-col">
                  <span style={{ color: PLACE[p].color }}>{PLACE[p].label}</span>
                  <span className="text-[11px] font-medium text-slate-500">{STEP_HINT[p]}</span>
                </span>
              }
              value={blocks[p]}
              max={p === 'ratusan' ? (n === 0 || blocks.ratusan ? 1 : 0) : CAP[p]}
              color={PLACE[p].color}
              onChange={(v) => setCountAt(p, v)}
            />
          ))}
        </div>
      </Section>

      <TukarCard n={n} />

      <Expanded blocks={blocks} />

      <KacaCard n={n} blocks={blocks} focus={focus} />

      <Section title="Coba Bilangan Ini">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {PRESETS.map((pr) => (
            <Chip key={pr.label} onClick={() => (pr.blocks ? loadBlocks(pr.blocks, pr.note) : loadNumber(pr.n!))}>
              {pr.label}
            </Chip>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[13px] font-semibold text-slate-700">
          Tulis bilangan:
          <NumberField value={n} onChange={(v) => loadNumber(v)} onLimit={() => notify(LIMIT_TEXT)} ariaLabel="Tulis bilangan 0 sampai 100" />
        </label>
      </Section>
    </>
  );
};

const MODES: Array<{ id: NilaiMode; label: string; Icon: typeof Hand; title: string }> = [
  { id: 'tambah', label: 'Tambah', Icon: Hand, title: 'Ketuk kolom untuk menambah benda, seret benda keluar untuk mengambil' },
  { id: 'gabung', label: 'Gabung 10→1', Icon: Combine, title: 'Ketuk kolom berisi 10 benda: 10 benda menjadi 1 di kolom kirinya' },
  { id: 'pecah', label: 'Pecah 1→10', Icon: Scissors, title: 'Ketuk satu puluhan: 1 puluhan pecah menjadi 10 satuan' },
];

export const NilaiDock: React.FC = () => {
  const mode = useNilai((s) => s.mode);
  const n = useNilai((s) => totalOf(s.blocks));
  const benda = useUi((s) => s.benda);
  const busy = useFx((s) => !!s.anim);
  return (
    <>
      {MODES.map((m) => {
        const Icon = m.id === 'pecah' && benda === 'blok' ? Hammer : m.Icon;
        return (
          <DockButton
            key={m.id}
            active={mode === m.id}
            title={m.title}
            onClick={() => {
              if (mode === m.id && m.id === 'gabung') gabungAny();
              else if (mode === m.id && m.id === 'pecah') pecahAny();
              else setMode(m.id);
            }}
          >
            <Icon className="h-4 w-4" />
            {m.label}
          </DockButton>
        );
      })}
      <span className="mx-1 h-7 w-px bg-slate-200" />
      <DockButton disabled={busy || n >= 100} onClick={tukarDigit} title="Tukar angka puluhan dan satuan (38 ⇄ 83)">
        <ArrowLeftRight className="h-4 w-4" />
        Tukar Digit
      </DockButton>
      <DockButton primary disabled={busy} onClick={rapikan} title="Gabungkan setiap 10 benda (bentuk baku)">
        <WandSparkles className="h-4 w-4" />
        Rapikan
      </DockButton>
      <DockButton onClick={resetModule} title="Kembalikan meja ke awal">
        <RotateCcw className="h-4 w-4" />
        Reset
      </DockButton>
    </>
  );
};
