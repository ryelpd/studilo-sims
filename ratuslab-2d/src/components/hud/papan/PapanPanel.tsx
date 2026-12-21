import React from 'react';
import { Dices, EyeOff, Footprints, Grid3x3, Package, Play, RotateCcw, Scissors, Sparkles, Square } from 'lucide-react';
import { PLACE, neighbours, numberToIndonesianWords, type PlaceId } from '../../../math/bilangan';
import { PEEK_LABEL, SKIPS, SKIP_COLOR, canIkat, canRatus, digitPlaces, ikatSummary, type CountMode, type PeekPattern } from '../../../math/papan';
import { BENDA, useUi } from '../../../store/uiStore';
import { acakJumlah, changeTotal, doIkat, doLepas, openAll, reshufflePeek, resetPapan, selectCell, setFromSel, setPeek, setSkip, setSub, setTotal, toggleHop, togglePeek, togglePlay, useFx, usePapan, type PapanSub } from '../../../store/papanStore';
import { Chip, DockButton, Note, NumberField, Section, SpeakButton } from '../ui';

/* ============================================================================
 * Modul 1 HUD: sub-lab chips (1A Meja Ikat Sepuluh, 1B Papan 100), the
 * inspector cards and the bottom dock for each sub-lab.
 * ========================================================================== */

const INK = '#222120';
const PRESETS = [7, 23, 43, 68, 100];

function usePlaceInk(): (p: PlaceId) => string {
  const on = useUi((s) => s.colorCode);
  return (p) => (on ? PLACE[p].color : INK);
}

/** A number with its digits tinted by place (HTML). */
const Numeral: React.FC<{ n: number; className?: string }> = ({ n, className = 'text-[52px]' }) => {
  const ink = usePlaceInk();
  return (
    <span className={`font-extrabold leading-none tabular-nums ${className}`}>
      {digitPlaces(n).map((d, i) => (
        <span key={i} style={{ color: ink(d.place) }}>
          {d.d}
        </span>
      ))}
    </span>
  );
};

/* ------------------------------------------------------------------- nav */

const SUBS: Array<{ id: PapanSub; label: string; Icon: typeof Package }> = [
  { id: 'ikat', label: '1A. Meja Ikat Sepuluh', Icon: Package },
  { id: 'papan', label: '1B. Papan 100', Icon: Grid3x3 },
];

export const PapanNav: React.FC = () => {
  const sub = usePapan((s) => s.sub);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1.5">
      {SUBS.map(({ id, label, Icon }) => (
        <Chip key={id} active={sub === id} onClick={() => setSub(id)}>
          <Icon className="h-5 w-5" />
          {label}
        </Chip>
      ))}
    </div>
  );
};

/* ------------------------------------------------------------- 1A panel */

const IkatPanel: React.FC = () => {
  const t = usePapan((s) => s.table);
  const benda = useUi((s) => s.benda);
  const ink = usePlaceInk();
  const s = ikatSummary(t);
  const ten = BENDA.find((b) => b.id === benda)!.ten;
  const words = numberToIndonesianWords(s.total);
  return (
    <>
      <Section title="Hasil Hitung" right={<SpeakButton n={s.total} />}>
        <div className="flex items-center justify-between gap-2">
          <div className="grid grid-cols-2 gap-1.5 text-center">
            {s.hundred ? (
              <div className="col-span-2 rounded-lg px-3 py-1.5" style={{ background: PLACE.ratusan.tint }}>
                <div className="text-2xl font-extrabold" style={{ color: ink('ratusan') }}>
                  1
                </div>
                <div className="text-[12px] font-semibold text-slate-600">ratusan</div>
              </div>
            ) : (
              <>
                <div className="rounded-lg px-2.5 py-1.5" style={{ background: PLACE.puluhan.tint }}>
                  <div className="text-2xl font-extrabold tabular-nums" style={{ color: ink('puluhan') }}>
                    {s.bundles}
                  </div>
                  <div className="text-[12px] font-semibold text-slate-600">{ten}</div>
                </div>
                <div className="rounded-lg px-2.5 py-1.5" style={{ background: PLACE.satuan.tint }}>
                  <div className="text-2xl font-extrabold tabular-nums" style={{ color: ink('satuan') }}>
                    {s.loose}
                  </div>
                  <div className="text-[12px] font-semibold text-slate-600">satuan</div>
                </div>
              </>
            )}
          </div>
          <Numeral n={s.total} />
        </div>
        <div className="font-hand mt-2 text-[20px] font-bold leading-snug text-slate-800">{words}</div>
        <div className="mt-1 text-[13px] font-semibold text-slate-600">
          {s.hundred ? '1 ratusan = 10 puluhan = 100' : `${s.bundles} ${ten} + ${s.loose} satuan = ${s.bundles * 10} + ${s.loose} = ${s.total}`}
        </div>
      </Section>

      <Section title="Jumlah Benda">
        <div className="flex items-center gap-2">
          <NumberField value={t.total} onChange={(v) => setTotal(Math.max(1, v))} onLimit={() => setTotal(101)} ariaLabel="Jumlah benda" />
          <button type="button" onClick={acakJumlah} className="inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[var(--mod)] bg-white px-3 text-[14px] font-bold text-slate-800 transition hover:bg-[var(--mod-tint)] active:scale-95">
            <Dices className="h-5 w-5" style={{ color: 'var(--mod)' }} />
            Acak
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <Chip key={p} active={t.total === p && s.bundles === 0 && t.counted === 0} onClick={() => setTotal(p)} className="min-w-14 flex-1 px-2 text-[16px]">
              {p}
            </Chip>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {[-10, -1, 1, 10].map((k) => (
            <Chip key={k} onClick={() => changeTotal(k)} className="px-1 text-[15px]" title={k > 0 ? `Tambah ${k} benda` : `Ambil ${-k} benda`}>
              {k > 0 ? `+${k}` : `−${-k}`}
            </Chip>
          ))}
        </div>
      </Section>

      <Note>
        {s.hundred ? (
          <>10 ikat sepuluh sudah menjadi <b>1 ratusan</b>. Seratus = 10 puluhan = 100 satuan.</>
        ) : s.canTieMore ? (
          <>
            Masih ada <b>{s.loose}</b> benda lepas. Kumpulkan 10, lalu tekan <b>Ikat 10!</b> supaya lebih mudah dihitung.
          </>
        ) : (
          <>
            Hitung puluhan dulu: <b>{s.stepsPuluhan} hitungan</b> saja. Kalau satu-satu, perlu <b>{s.stepsSatu} hitungan</b>. Mengikat 10 membuat menghitung lebih cepat dan rapi.
          </>
        )}
      </Note>
    </>
  );
};

/* ------------------------------------------------------------- 1B panel */

const NbButton: React.FC<{ v: number | null; label: string }> = ({ v, label }) => (
  <button type="button" disabled={v === null} onClick={() => v !== null && selectCell(v)} className="flex min-h-14 min-w-14 flex-col items-center justify-center rounded-xl border-2 border-dashed border-sky-500 bg-sky-50 px-1 transition hover:bg-sky-100 disabled:border-slate-200 disabled:bg-slate-50 disabled:opacity-60">
    <span className="text-[11px] font-bold leading-none text-sky-700">{label}</span>
    {v !== null ? <Numeral n={v} className="text-[20px]" /> : <span className="text-slate-400">–</span>}
  </button>
);

const PapanSidePanel: React.FC = () => {
  const sel = usePapan((s) => s.sel);
  const skip = usePapan((s) => s.skip);
  const fromSel = usePapan((s) => s.fromSel);
  const peekOn = usePapan((s) => s.peekOn);
  const peek = usePapan((s) => s.peek);
  const hidden = usePapan((s) => s.hidden);
  const nb = sel ? neighbours(sel) : null;
  return (
    <>
      <Section title="Bilangan Terpilih" right={sel ? <SpeakButton n={sel} /> : undefined}>
        {sel && nb ? (
          <div className="flex items-center gap-3">
            <div className="grid grid-cols-3 grid-rows-3 gap-1">
              <span />
              <NbButton v={nb.atas} label="−10" />
              <span />
              <NbButton v={nb.kiri} label="−1" />
              <div className="flex min-h-14 min-w-14 items-center justify-center rounded-xl border-2 border-sky-600 bg-yellow-100">
                <Numeral n={sel} className="text-[22px]" />
              </div>
              <NbButton v={nb.kanan} label="+1" />
              <span />
              <NbButton v={nb.bawah} label="+10" />
              <span />
            </div>
            <div className="min-w-0 flex-1">
              <Numeral n={sel} className="text-[44px]" />
              <div className="font-hand mt-1 text-[18px] font-bold leading-snug text-slate-800">{numberToIndonesianWords(sel)}</div>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-slate-600">Ketuk sebuah angka di Papan 100. Tetangganya akan menyala: kiri −1, kanan +1, atas −10, bawah +10.</p>
        )}
      </Section>

      <Section title="Pola Loncat">
        <div className="grid grid-cols-4 gap-1.5">
          {SKIPS.map((k) => (
            <Chip key={k} active={skip === k} color={SKIP_COLOR[k].fill} onClick={() => setSkip(k)} className="px-1 text-[17px]">
              +{k}
            </Chip>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <Chip active={!fromSel} onClick={() => setFromSel(false)} className="px-2 text-[13px]">
            Mulai dari {skip ?? 'awal'}
          </Chip>
          <Chip active={fromSel} disabled={!sel} onClick={() => setFromSel(true)} className="px-2 text-[13px]">
            Mulai dari {sel ?? 'pilihan'}
          </Chip>
        </div>
      </Section>

      <Section title="Sembunyikan Sebagian" right={peekOn ? <span className="text-[12px] font-bold text-slate-500">{hidden.length} tertutup</span> : undefined}>
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(PEEK_LABEL) as PeekPattern[]).map((p) => (
            <Chip key={p} active={peekOn && peek === p} onClick={() => setPeek(p)} className="px-2 text-[13px]">
              {PEEK_LABEL[p]}
            </Chip>
          ))}
        </div>
        {peekOn && (
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <Chip onClick={reshufflePeek} className="px-2 text-[13px]">
              <Dices className="h-4 w-4" /> Acak Lagi
            </Chip>
            <Chip onClick={openAll} className="px-2 text-[13px]">
              Buka Semua
            </Chip>
          </div>
        )}
        <p className="mt-2 text-[12px] leading-snug text-slate-600">Tebak angka di bawah kertas dari tetangganya, lalu ketuk untuk membuka.</p>
      </Section>

      <Note title="Pola di Papan 100">
        Angka di <b>kanan</b> selalu <b>+1</b>, di <b>kiri −1</b>. Angka di <b>bawahnya</b> selalu <b>+10</b>: puluhannya bertambah satu, satuannya tetap (7, 17, 27, 37 …). Coba lihat pola +5: ujungnya selalu 5 atau 0.
      </Note>
    </>
  );
};

export const PapanPanel: React.FC = () => {
  const sub = usePapan((s) => s.sub);
  return sub === 'ikat' ? <IkatPanel /> : <PapanSidePanel />;
};

/* ------------------------------------------------------------------ dock */

const PlayBtn: React.FC<{ mode: CountMode; label: string }> = ({ mode, label }) => {
  const play = useFx((s) => s.play);
  const on = !!play && !play.done && play.mode === mode;
  return (
    <DockButton active={on} onClick={() => togglePlay(mode)} title={on ? 'Berhenti' : label}>
      {on ? <Square className="h-5 w-5" /> : <Play className="h-5 w-5" />}
      {label}
    </DockButton>
  );
};

const IkatDock: React.FC = () => {
  const t = usePapan((s) => s.table);
  const anim = useFx((s) => s.anim);
  const colorOn = useUi((s) => s.colorCode);
  const ratusNext = canRatus(t);
  return (
    <>
      <DockButton primary color={colorOn ? (ratusNext ? PLACE.ratusan.color : '#16A34A') : undefined} disabled={!!anim || (!canIkat(t) && !ratusNext)} onClick={() => doIkat()} title="Ikat 10 benda jadi 1 puluhan">
        <Sparkles className="h-5 w-5" />
        {ratusNext ? 'Jadikan 100!' : 'Ikat 10!'}
      </DockButton>
      <DockButton disabled={!!anim || (t.bundles === 0 && !t.hundred)} onClick={doLepas} title="Lepas satu ikatan jadi 10 satuan">
        <Scissors className="h-5 w-5" />
        Lepas Ikatan
      </DockButton>
      <span className="mx-0.5 h-8 w-px bg-slate-200" />
      <PlayBtn mode="satu" label="Hitung Satu-satu" />
      <PlayBtn mode="puluhan" label="Hitung Puluhan" />
      <span className="mx-0.5 h-8 w-px bg-slate-200" />
      <DockButton onClick={acakJumlah} disabled={!!anim} title="Acak jumlah benda">
        <Dices className="h-5 w-5" />
        Acak Jumlah
      </DockButton>
    </>
  );
};

const PapanDockBar: React.FC = () => {
  const skip = usePapan((s) => s.skip);
  const peekOn = usePapan((s) => s.peekOn);
  const hop = useFx((s) => s.hop);
  const hopping = !!hop && !hop.done;
  return (
    <>
      {SKIPS.map((k) => (
        <DockButton key={k} active={skip === k} color={SKIP_COLOR[k].fill} onClick={() => setSkip(k)} title={`Sorot pola loncat +${k}`}>
          <span className="inline-block h-3.5 w-3.5 rounded-full" style={{ background: SKIP_COLOR[k].fill }} />+{k}
        </DockButton>
      ))}
      <span className="mx-0.5 h-8 w-px bg-slate-200" />
      <DockButton primary onClick={toggleHop} title={hopping ? 'Berhenti' : 'Loncat sepanjang pola'}>
        {hopping ? <Square className="h-5 w-5" /> : <Footprints className="h-5 w-5" />}
        {hopping ? 'Berhenti' : 'Loncat'}
      </DockButton>
      <DockButton active={peekOn} onClick={togglePeek} title="Sembunyikan sebagian angka (Peek Mode)">
        <EyeOff className="h-5 w-5" />
        Sembunyikan Sebagian
      </DockButton>
      <DockButton onClick={resetPapan} title="Hapus sorotan dan buka semua">
        <RotateCcw className="h-5 w-5" />
        Reset
      </DockButton>
    </>
  );
};

export const PapanDock: React.FC = () => {
  const sub = usePapan((s) => s.sub);
  return sub === 'ikat' ? <IkatDock /> : <PapanDockBar />;
};

