import React from 'react';
import { Combine, Hammer, Hand, RotateCcw, Search, WandSparkles } from 'lucide-react';
import { PLACE, PLACES, digitInfo, expandedTerms, formatNumber, numberToIndonesianWords, type PlaceId } from '../../../math/bilangan';
import { BLOCK_NAME, CAP, ORDER, flexibleReading, isStandard, totalOf, wordTerms, type Blocks } from '../../../math/nilai';
import { LIMIT_TEXT, notify, resetModule, useUi } from '../../../store/uiStore';
import { loadBlocks, loadNumber, rapikan, setCountAt, setFocus, setMode, useFx, useNilai, type NilaiMode } from '../../../store/nilaiStore';
import { Chip, DockButton, Note, NumberField, Section, SpeakButton, Stepper } from '../ui';

/* ============================================================================
 * Modul 2 HUD: inspector (number + name with speaker, Apa yang Terjadi?,
 * Kaca Pembesar card, expanded form, steppers per column, presets) and the
 * dock (Tambah / Gabung 10→1 / Pecah 1→10, Rapikan, Reset).
 * ========================================================================== */

const INK = '#222120';

function usePlaceInk(): (p: PlaceId) => string {
  const on = useUi((s) => s.colorCode);
  return (p) => (on ? PLACE[p].color : INK);
}

/** The number with digits tinted by place (HTML). */
const Numeral: React.FC<{ n: number; focus: PlaceId | null }> = ({ n, focus }) => {
  const ink = usePlaceInk();
  const places = n >= 1000 ? PLACES : PLACES.slice(1);
  const digits = n >= 1000 ? ['1', '0', '0', '0'] : String(n).split('');
  const shown = places.slice(places.length - digits.length);
  return (
    <div className="flex items-baseline justify-center text-[52px] font-extrabold leading-none tabular-nums">
      {digits.map((d, i) => {
        const p = shown[i].id;
        return (
          <React.Fragment key={i}>
            <button type="button" title={`Kaca Pembesar: ${PLACE[p].label}`} onClick={() => setFocus(p)} className="rounded-lg px-0.5 transition hover:bg-slate-100" style={{ color: ink(p), background: focus === p ? PLACE[p].tint : undefined, boxShadow: focus === p ? `inset 0 0 0 2px ${PLACE[p].color}` : undefined }}>
              {d}
            </button>
            {n >= 1000 && i === 0 && <span style={{ color: ink('ribuan') }}>.</span>}
          </React.Fragment>
        );
      })}
    </div>
  );
};

const KacaCard: React.FC<{ n: number; blocks: Blocks; focus: PlaceId | null }> = ({ n, blocks, focus }) => {
  const ink = usePlaceInk();
  const places = n >= 1000 ? PLACES : PLACES.slice(1);
  return (
    <Section title="Kaca Pembesar" right={<Search className="h-4 w-4 text-slate-500" />}>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {places.map((p) => (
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
                  {formatNumber(d.value)}
                </span>
              </div>
              <div className="font-hand bg-slate-50 px-3 py-1.5 text-[15px] text-slate-700">
                Angka {d.digit} di tempat {PLACE[focus].label.toLowerCase()}: {d.digit} × {formatNumber(PLACE[focus].value)} = {formatNumber(d.value)}
                {blocks[focus] !== d.digit && (
                  <span className="block text-slate-500">
                    Di meja ada {blocks[focus]} {BLOCK_NAME[focus].many} ({formatNumber(blocks[focus] * PLACE[focus].value)}).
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
  const terms = expandedTerms(n);
  const std = isStandard(blocks);
  const used = ORDER.filter((p) => blocks[p] > 0);
  const flex = flexibleReading(n);
  const join = (items: React.ReactNode[]) => items.flatMap((x, i) => (i ? [<span key={`p${i}`} className="text-slate-400"> + </span>, x] : [x]));
  return (
    <Section title="Bentuk Panjang">
      <div className="space-y-1.5 text-[15px] font-bold leading-snug tabular-nums text-slate-900">
        <div>
          {formatNumber(n)} ={' '}
          {join(
            terms.map((t) => (
              <span key={t.place} style={{ color: ink(t.place) }}>
                {formatNumber(t.value)}
              </span>
            )),
          )}
        </div>
        <div>
          ={' '}
          {join(
            wordTerms(n).map((t) => (
              <span key={t.place} style={{ color: ink(t.place) }}>
                {t.digit} {t.place}
              </span>
            )),
          )}
        </div>
      </div>
      <div className="font-hand mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[15px] leading-snug text-slate-700">
        {std ? (
          flex ? (
            <>Cara lain: {flex}</>
          ) : (
            'Tambah blok untuk membentuk bilangan.'
          )
        ) : (
          <>
            Blok di meja:{' '}
            {join(
              used.map((p) => (
                <span key={p} className="font-bold" style={{ color: ink(p) }}>
                  {blocks[p]} {p}
                </span>
              )),
            )}{' '}
            = {formatNumber(n)}. Tekan <b>Rapikan</b> untuk bentuk baku.
          </>
        )}
      </div>
    </Section>
  );
};

const PRESETS: Array<{ label: string; blocks?: Blocks; n?: number; note?: string }> = [
  { label: '684', n: 684 },
  { label: '340', n: 340 },
  {
    label: '34 puluhan',
    blocks: { ribuan: 0, ratusan: 0, puluhan: 34, satuan: 0 },
    note: '34 batang puluhan di meja. 34 puluhan = 340. Tekan Gabung atau Rapikan: hasilnya 3 ratusan + 4 puluhan, bilangannya tetap 340!',
  },
  { label: '405', n: 405 },
  { label: '999', n: 999 },
  {
    label: '10 ratusan',
    blocks: { ribuan: 0, ratusan: 10, puluhan: 0, satuan: 0 },
    note: 'Ada 10 lempeng ratusan di meja. Tekan tombol berkilau "Gabung jadi 1 Ribuan" dan lihat 1.000 lahir!',
  },
  { label: '1.000', n: 1000 },
];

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
        <p className="font-hand mt-1 text-center text-[18px] font-bold leading-snug text-slate-700">{numberToIndonesianWords(n)}</p>
      </Section>

      <Note>{note}</Note>

      <KacaCard n={n} blocks={blocks} focus={focus} />

      <Expanded blocks={blocks} />

      <Section title="Blok per Kolom">
        <div className="space-y-2">
          {ORDER.map((p) => (
            <Stepper
              key={p}
              label={
                <span className="flex flex-col">
                  <span style={{ color: PLACE[p].color }}>{PLACE[p].label}</span>
                  <span className="text-[11px] font-medium text-slate-500">1 blok = {formatNumber(PLACE[p].value)}</span>
                </span>
              }
              value={blocks[p]}
              max={CAP[p]}
              color={PLACE[p].color}
              onChange={(v) => setCountAt(p, v)}
            />
          ))}
        </div>
      </Section>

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
          <NumberField value={n} onChange={(v) => loadNumber(v)} onLimit={() => notify(LIMIT_TEXT)} ariaLabel="Tulis bilangan 0 sampai 1.000" />
        </label>
      </Section>
    </>
  );
};

const MODES: Array<{ id: NilaiMode; label: string; Icon: typeof Hand; title: string }> = [
  { id: 'tambah', label: 'Tambah', Icon: Hand, title: 'Ketuk kolom untuk menambah blok, seret blok keluar untuk mengambil' },
  { id: 'gabung', label: 'Gabung 10→1', Icon: Combine, title: 'Ketuk kolom berisi 10 blok: 10 blok menjadi 1 blok di kolom kirinya' },
  { id: 'pecah', label: 'Pecah 1→10', Icon: Hammer, title: 'Ketuk lempeng atau batang: 1 blok pecah menjadi 10 blok di kolom kanannya' },
];

export const NilaiDock: React.FC = () => {
  const mode = useNilai((s) => s.mode);
  const busy = useFx((s) => !!s.anim);
  return (
    <>
      {MODES.map((m) => (
        <DockButton key={m.id} active={mode === m.id} title={m.title} onClick={() => setMode(m.id)}>
          <m.Icon className="h-4 w-4" />
          {m.label}
        </DockButton>
      ))}
      <span className="mx-1 h-7 w-px bg-slate-200" />
      <DockButton primary disabled={busy} onClick={rapikan} title="Gabungkan semua kolom yang punya 10 blok atau lebih (bentuk baku)">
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
