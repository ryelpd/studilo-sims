import React from 'react';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Boxes, Circle, Layers, RefreshCw, Ruler, Shapes, Shuffle, Sparkles, Trophy, Undo2 } from 'lucide-react';
import { Chip, DockButton, Note, Section, SpeakButton, Stepper } from '../ui';
import { StickerImg } from '../../kit/sticker';
import { SolidTileImg } from '../../scenes/kelompok/solidArt';
import { LINE_COLORS, heightCm, objDims } from '../../scenes/kelompok/podiumGeo';
import { BINS, PODIUM_KINDS, RULES, RULE_INFO, binCounts, firstBreak, itemName, podiumName, podiumNote, isThingKind, type PodiumKind, type Rule, type SortItem } from '../../../math/kelompok';
import { SOLID, type SolidId } from '../../../math/solids';
import {
  clearPodium,
  currentSet,
  cycleKind,
  gatherAll,
  nextSet,
  setCount,
  setDir,
  setKind,
  setRule,
  setSub,
  shuffleSizes,
  toggleLines,
  useKelompok,
} from '../../../store/kelompokStore';

/* ------------------------------------------------------------------ nav */

export const KelompokNav: React.FC = () => {
  const sub = useKelompok((s) => s.sub);
  return (
    <div className="frosted-hud inline-flex items-center gap-1 rounded-2xl p-1">
      <Chip active={sub === 'rak'} onClick={() => setSub('rak')}>
        <Boxes className="h-5 w-5" />
        4A. Rak Kelompok
      </Chip>
      <Chip active={sub === 'podium'} onClick={() => setSub('podium')}>
        <Trophy className="h-5 w-5" />
        4B. Podium Urutkan
      </Chip>
    </div>
  );
};

/* ------------------------------------------------------------------ helpers */

const ItemThumb: React.FC<{ it: SortItem; className?: string }> = ({ it, className = 'h-11 w-11' }) => (it.thing ? <StickerImg id={it.thing} className={className} title={itemName(it)} /> : <SolidTileImg kind={it.solid} className={className} />);

const RULE_ICON: Record<Rule, React.FC<{ className?: string }>> = { bentuk: Shapes, sisi: Layers, sifat: Circle };
const RULE_SHORT: Record<Rule, string> = { bentuk: 'Bentuk', sisi: 'Sisi', sifat: 'Sifat' };

const KIND_ICON: React.FC<{ kind: PodiumKind }> = ({ kind }) => (isThingKind(kind) ? <StickerImg id={kind} className="h-8 w-8" /> : <SolidTileImg kind={kind as SolidId} className="h-8 w-8" />);

/* ------------------------------------------------------------------ 4A panel */

const RakPanel: React.FC = () => {
  const rule = useKelompok((s) => s.rule);
  const placed = useKelompok((s) => s.placed);
  const note = useKelompok((s) => s.rakNote);
  useKelompok((s) => s.setIdx);
  const items = currentSet();
  const counts = binCounts(rule, placed);
  const onTable = items.filter((i) => !placed[i.uid]);
  const info = RULE_INFO[rule];
  return (
    <>
      <Section title={`Aturan: ${info.label}`} right={<SpeakButton text={`${info.long}. ${info.explain}`} label="" />}>
        <p className="text-[14px] leading-relaxed text-slate-700">{info.explain}</p>
      </Section>

      <Note>{note}</Note>

      <Section title="Isi Rak">
        <div className="flex flex-col gap-2">
          {BINS[rule].map((b) => {
            const inBin = items.filter((i) => placed[i.uid] === b.id);
            return (
              <div key={b.id} className="rounded-lg border border-slate-200 p-2" style={{ borderLeft: `6px solid ${b.color}` }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-hand text-[17px] font-bold text-slate-900">{b.label}</span>
                  <span className="flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-[15px] font-extrabold text-white" style={{ background: b.color }}>
                    {counts[b.id]}
                  </span>
                </div>
                {inBin.length > 0 ? (
                  <ul className="mt-1 flex flex-wrap gap-x-2 gap-y-1">
                    {inBin.map((it) => (
                      <li key={it.uid} className="flex items-center gap-1 text-[12px] font-semibold text-slate-700">
                        <ItemThumb it={it} className="h-8 w-8" />
                        {itemName(it)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-0.5 text-[12px] text-slate-400">Belum ada benda.</p>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      {onTable.length > 0 && (
        <Section title={`Masih di Meja (${onTable.length})`}>
          <div className="flex flex-wrap gap-1">
            {onTable.map((it) => (
              <ItemThumb key={it.uid} it={it} className="h-10 w-10" />
            ))}
          </div>
        </Section>
      )}
    </>
  );
};

/* ------------------------------------------------------------------ 4B panel */

const PodiumPanel: React.FC = () => {
  const kind = useKelompok((s) => s.kind);
  const sizes = useKelompok((s) => s.sizes);
  const slots = useKelompok((s) => s.slots);
  const dir = useKelompok((s) => s.dir);
  const lines = useKelompok((s) => s.lines);
  const count = useKelompok((s) => s.count);
  const hs = slots.map((o) => (o == null ? null : objDims(kind, sizes[o]).h));
  const br = firstBreak(hs, dir);
  const note = podiumNote(hs, dir, lines);
  const maxH = Math.max(...sizes.map((s) => objDims(kind, s).h));
  return (
    <>
      <Section title="Urutan di Podium" right={<SpeakButton text={note} label="" />}>
        <div className="flex items-end justify-center gap-1.5 rounded-lg bg-slate-50 px-2 pb-1 pt-3" style={{ minHeight: 120 }}>
          {slots.map((o, k) => {
            const h = o == null ? 0 : objDims(kind, sizes[o]).h;
            const hot = br != null && (k === br || k === br + 1);
            return (
              <React.Fragment key={k}>
                {k > 0 && <span className="pb-6 text-[15px] font-bold text-slate-400">{dir === 'naik' ? '‹' : '›'}</span>}
                <div className="flex w-11 flex-col items-center gap-1">
                  {o == null ? (
                    <div className="h-8 w-9 rounded-md border-2 border-dashed border-slate-300" />
                  ) : (
                    <div className={`w-8 rounded-t-md ${hot ? 'ring-2 ring-amber-300' : ''}`} style={{ height: 14 + (h / maxH) * 70, background: LINE_COLORS[k] }} title={`${heightCm(kind, sizes[o])} cm`} />
                  )}
                  <span className="text-[12px] font-bold text-slate-600">{k + 1}</span>
                </div>
              </React.Fragment>
            );
          })}
        </div>
        <p className="mt-1.5 text-center text-[12px] text-slate-500">Batang = tinggi tiap bangun di tempatnya.</p>
      </Section>

      <Note>{note}</Note>

      <Section title="Pilih Bangun">
        <div className="grid grid-cols-2 gap-1.5">
          {PODIUM_KINDS.map((k) => (
            <Chip key={k} active={kind === k} onClick={() => setKind(k)} className="justify-start">
              <KIND_ICON kind={k} />
              {podiumName(k)}
            </Chip>
          ))}
        </div>
        <div className="mt-3">
          <Stepper label="Banyak bangun" value={count} min={3} max={5} onChange={setCount} />
        </div>
      </Section>

      <Section title="Tinggi Tiap Bangun">
        <p className="text-[13px] leading-relaxed text-slate-700">
          {isThingKind(kind) ? 'Benda' : SOLID[kind as SolidId].name} yang lebih <b>tinggi</b> juga lebih <b>besar</b>, karena bentuknya sama. Garis Ukur Tinggi membantu membandingkan puncaknya.
        </p>
      </Section>
    </>
  );
};

export const KelompokPanel: React.FC = () => {
  const sub = useKelompok((s) => s.sub);
  return sub === 'rak' ? <RakPanel /> : <PodiumPanel />;
};

/* ------------------------------------------------------------------ dock */

export const KelompokDock: React.FC = () => {
  const sub = useKelompok((s) => s.sub);
  const rule = useKelompok((s) => s.rule);
  const dir = useKelompok((s) => s.dir);
  const lines = useKelompok((s) => s.lines);
  if (sub === 'rak')
    return (
      <>
        {RULES.map((r) => {
          const Icon = RULE_ICON[r];
          return (
            <DockButton key={r} active={rule === r} onClick={() => setRule(r)} title={RULE_INFO[r].long}>
              <Icon className="h-5 w-5" />
              {RULE_SHORT[r]}
            </DockButton>
          );
        })}
        <span className="mx-1 h-8 w-px bg-slate-200" />
        <DockButton onClick={gatherAll} primary>
          <Undo2 className="h-5 w-5" />
          Kumpulkan Lagi
        </DockButton>
        <DockButton onClick={nextSet} title="Ganti benda di meja">
          <RefreshCw className="h-5 w-5" />
          Benda Lain
        </DockButton>
      </>
    );
  return (
    <>
      <DockButton active={dir === 'naik'} onClick={() => setDir('naik')} title="Terkecil ke Terbesar">
        <ArrowUpNarrowWide className="h-5 w-5" />
        Kecil→Besar
      </DockButton>
      <DockButton active={dir === 'turun'} onClick={() => setDir('turun')} title="Terbesar ke Terkecil">
        <ArrowDownWideNarrow className="h-5 w-5" />
        Besar→Kecil
      </DockButton>
      <span className="mx-1 h-8 w-px bg-slate-200" />
      <DockButton primary={lines} onClick={toggleLines}>
        <Ruler className="h-5 w-5" />
        Garis Ukur Tinggi
      </DockButton>
      <DockButton onClick={shuffleSizes}>
        <Shuffle className="h-5 w-5" />
        Acak Ukuran
      </DockButton>
      <DockButton onClick={() => cycleKind(PODIUM_KINDS)}>
        <Sparkles className="h-5 w-5" />
        Ganti Bangun
      </DockButton>
      <DockButton onClick={clearPodium} title="Turunkan semua dari podium">
        <Undo2 className="h-5 w-5" />
      </DockButton>
    </>
  );
};
