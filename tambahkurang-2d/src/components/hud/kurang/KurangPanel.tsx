import React from 'react';
import { ArrowLeftRight, ChevronsLeft, Eraser, Footprints, Hand, Link2, Minus, PenLine, Plus, RotateCcw, Rows3, ShoppingBasket, Undo2 } from 'lucide-react';
import {
  clearPad,
  cycleTema,
  hopOne,
  hopRun,
  pairUp,
  restart,
  resultOf,
  returnSlot,
  setBottom,
  setFrogStart,
  setHopBy,
  setKurang,
  setLab,
  setStart,
  setTop,
  takeSlot,
  toggleBalikA,
  toggleBalikB,
  toggleBalikC,
  togglePad,
  useKurang,
  type KurangLab,
} from '../../../store/kurangStore';
import { LIMIT_TEXT, notify } from '../../../store/uiStore';
import { MAX, addSpoken, numberWord, subSpoken } from '../../../math/hitung';
import { countBackWords, reverseParts, reverseSpoken, selisih, selisihParts, selisihReverseParts, selisihSpoken, subParts, takeSpoken, type Part } from '../../../math/kurang';
import { sayText } from '../../../math/speech';
import { StickerImg, TEMA } from '../../kit/sticker';
import { FingerPad } from '../../kit/FingerPad';
import { roleColor } from '../../scenes/kurang/common';
import { Chip, DockButton, Note, Section, SpeakButton, Stepper } from '../ui';

/* ============================================================================
 * Modul 3 HUD: Nav (3A / 3B / 3C chips), Panel (inspector notebook page:
 * colour-coded sentence + narrator, steppers, Papan Tulis Jari, note) and
 * Dock (one main action per sub-lab, Kebalikan, Mulai Lagi, Tema).
 * Every control is at least 64 px.
 * ========================================================================== */

const LABS: Array<{ id: KurangLab; label: string; icon: React.ReactNode }> = [
  { id: 'ambil', label: '3A. Petik & Ambil', icon: <ShoppingBasket className="h-5 w-5" /> },
  { id: 'katak', label: '3B. Katak Mundur', icon: <Footprints className="h-5 w-5" /> },
  { id: 'banding', label: '3C. Bandingkan Barisan', icon: <Rows3 className="h-5 w-5" /> },
];

export const KurangNav: React.FC = () => {
  const lab = useKurang((s) => s.lab);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {LABS.map((l) => (
        <Chip key={l.id} active={lab === l.id} onClick={() => setLab(l.id)} className="text-[15px]">
          {l.icon}
          <span className={lab === l.id ? '' : 'max-lg:hidden'}>{l.label}</span>
        </Chip>
      ))}
    </div>
  );
};

/* ------------------------------------------------------------ sentence --- */

const SentenceHtml: React.FC<{ parts: Part[]; spoken: string; size?: string; dim?: boolean }> = ({ parts, spoken, size = 'text-[44px]', dim }) => {
  const tema = useKurang((s) => s.tema);
  return (
    <button type="button" onClick={() => sayText(spoken)} title="Dengarkan" className={`flex min-h-16 w-full items-center justify-center gap-2.5 rounded-xl px-2 font-extrabold tabular-nums leading-none transition hover:bg-[var(--mod-tint)] ${size} ${dim ? 'opacity-40' : ''}`}>
      {parts.map((p, i) => (
        <span key={i} style={{ color: roleColor(p.role, tema) }}>
          {p.text}
        </span>
      ))}
    </button>
  );
};

/** limit-aware setter: the + past ten gives the gentle message instead (PRD §2) */
const limited = (fn: (v: number) => void) => (v: number) => {
  if (v > MAX) {
    notify(LIMIT_TEXT);
    sayText(LIMIT_TEXT);
    return;
  }
  fn(v);
};

function useSentence() {
  const s = useKurang((x) => x);
  const T = TEMA[s.tema];
  if (s.lab === 'ambil') {
    const k = s.taken.length;
    return {
      main: { parts: subParts(s.start, k), spoken: takeSpoken(s.start, k) },
      rev: s.balikA ? { parts: reverseParts(s.start, k), spoken: reverseSpoken(s.start, k) } : null,
      hint: s.balikA ? `${s.start - k} sisa, ${k} kembali` : s.start - k === 0 ? `diambil ${k}, habis!` : `diambil ${k}, sisa ${s.start - k}`,
    };
  }
  if (s.lab === 'katak') {
    const end = s.frogStart - s.hops;
    return {
      main: { parts: subParts(s.frogStart, s.hops), spoken: `${countBackWords(s.frogStart, s.hops)}. ${subSpoken(s.frogStart, s.hops)}.` },
      rev: s.balikB ? { parts: reverseParts(s.frogStart, s.hops), spoken: addSpoken(end, s.hops) } : null,
      hint: s.balikB ? `${numberWord(end)}… ${Array.from({ length: s.hops }, (_, i) => numberWord(end + i + 1)).join(', ')}` : countBackWords(s.frogStart, s.hops),
    };
  }
  const d = selisih(s.top, s.bottom);
  return {
    main: s.lined
      ? { parts: selisihParts(s.top, s.bottom), spoken: selisihSpoken(s.top, s.bottom, T.aName, T.bName) }
      : { parts: [{ text: String(s.top), role: 'a' }, { text: 'dan', role: 'op' }, { text: String(s.bottom), role: 'b' }] as Part[], spoken: `${numberWord(s.top)} ${T.aName} dan ${numberWord(s.bottom)} ${T.bName}. Ketuk Pasangkan untuk menjajarkan.` },
    rev: s.balikC && s.lined ? { parts: selisihReverseParts(s.top, s.bottom), spoken: addSpoken(d.small, d.extra) } : null,
    hint: s.lined ? (d.extra ? `${d.extra} tidak punya pasangan` : 'semua punya pasangan') : 'belum dipasangkan',
  };
}

const NOTES: Record<KurangLab, React.ReactNode> = {
  ambil: (
    <>
      <b>Mengurangi</b> artinya <b>mengambil sebagian</b>. Garis putus-putus di nampan menunjukkan benda yang sudah diambil. Yang masih di nampan adalah <b style={{ color: '#2563eb' }}>sisanya</b>.
    </>
  ),
  katak: (
    <>
      Setiap lompatan ke <b>kiri</b> berarti <b>kurang satu</b>. Hitung mundur dari batu mulai. Batu tempat katak berhenti adalah <b style={{ color: '#2563eb' }}>hasilnya</b>.
    </>
  ),
  banding: (
    <>
      Pasangkan benda atas dan bawah <b>satu lawan satu</b>. Benda yang <b>tidak punya pasangan</b> adalah <b style={{ color: '#c2410c' }}>selisihnya</b>.
    </>
  ),
};

export const KurangPanel: React.FC = () => {
  const s = useKurang((x) => x);
  const T = TEMA[s.tema];
  const sen = useSentence();
  const result = resultOf(s);
  return (
    <>
      <Section title="Kalimat Matematika" right={<SpeakButton text={sen.rev?.spoken ?? sen.main.spoken} label="" className="!px-4" />}>
        <SentenceHtml parts={sen.main.parts} spoken={sen.main.spoken} dim={!!sen.rev} />
        {sen.rev && (
          <>
            <div className="text-center text-[13px] font-bold text-slate-500">kebalikannya</div>
            <SentenceHtml parts={sen.rev.parts} spoken={sen.rev.spoken} />
          </>
        )}
        <div className="font-hand mt-1 text-center text-[18px] font-bold text-slate-600">{sen.hint}</div>
      </Section>

      {s.lab === 'ambil' && (
        <Section title="Benda di Nampan">
          <Stepper label={<StickerImg id={T.a} className="h-10 w-10" />} value={s.start} onChange={limited(setStart)} min={1} max={MAX + 1} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Chip onClick={() => takeSlot()} disabled={!s.balikA && s.taken.length >= s.start}>
              <Hand className="h-4 w-4" /> Ambil 1
            </Chip>
            <Chip onClick={() => returnSlot()} disabled={s.balikA || !s.taken.length}>
              <Undo2 className="h-4 w-4" /> Kembalikan
            </Chip>
          </div>
        </Section>
      )}
      {s.lab === 'katak' && (
        <Section title="Atur Katak">
          <Stepper label="Mulai di batu" value={s.frogStart} onChange={limited(setFrogStart)} min={0} max={MAX + 1} />
          <div className="mt-2" />
          <Stepper label="Lompat mundur" value={Math.min(s.hopBy, Math.max(1, s.frogStart))} onChange={setHopBy} min={1} max={Math.max(1, s.frogStart)} color="#e11d48" />
        </Section>
      )}
      {s.lab === 'banding' && (
        <Section title="Dua Barisan">
          <Stepper label={<StickerImg id={T.a} className="h-10 w-10" />} value={s.top} onChange={limited(setTop)} min={0} max={MAX + 1} color={T.colorA} />
          <div className="mt-2" />
          <Stepper label={<StickerImg id={T.b} className="h-10 w-10" />} value={s.bottom} onChange={limited(setBottom)} min={0} max={MAX + 1} color={T.colorB} />
        </Section>
      )}

      <Section title="Papan Tulis Jari">
        {!s.pad ? (
          <button type="button" onClick={togglePad} className="flex min-h-16 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--mod)] bg-white text-[15px] font-bold text-slate-800 hover:bg-[var(--mod-tint)]">
            <PenLine className="h-5 w-5" style={{ color: 'var(--mod)' }} /> Tulis hasilnya: {result}
          </button>
        ) : (
          <>
            <FingerPad id="kurang" guide={String(result)} showGuide={s.padGuide} clearKey={`${s.padClear}-${result}`} color="#e11d48" className="h-44 rounded-lg border border-slate-300 bg-white" />
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <Chip active={s.padGuide} onClick={() => setKurang({ padGuide: !s.padGuide })} className="!px-1 text-[13px]">
                Garis bantu
              </Chip>
              <Chip onClick={clearPad} className="!px-1 text-[13px]">
                <Eraser className="h-4 w-4" /> Hapus
              </Chip>
              <Chip onClick={togglePad} className="!px-1 text-[13px]">
                Tutup
              </Chip>
            </div>
          </>
        )}
      </Section>

      <Note>{NOTES[s.lab]}</Note>
    </>
  );
};

/* ------------------------------------------------------------------ dock --- */

const Sep: React.FC = () => <span className="mx-1 h-9 w-px shrink-0 bg-slate-200" />;

const DockStepper: React.FC<{ value: number; onChange: (v: number) => void; min: number; max: number; color?: string; icon?: React.ReactNode; title: string }> = ({ value, onChange, min, max, color = 'var(--mod)', icon, title }) => (
  <div className="flex shrink-0 items-center gap-1" title={title}>
    {icon && <span className="flex h-16 items-center pl-1">{icon}</span>}
    <button type="button" aria-label={`${title}: kurangi`} disabled={value <= min} onClick={() => onChange(value - 1)} className="flex h-16 w-16 items-center justify-center rounded-xl border-2 bg-white text-slate-800 transition active:scale-95 disabled:opacity-35" style={{ borderColor: color }}>
      <Minus className="h-5 w-5" />
    </button>
    <span className="w-11 text-center text-[30px] font-extrabold tabular-nums" style={{ color }}>
      {value}
    </span>
    <button type="button" aria-label={`${title}: tambah`} disabled={value >= max} onClick={() => onChange(value + 1)} className="flex h-16 w-16 items-center justify-center rounded-xl text-white transition active:scale-95 disabled:opacity-35" style={{ background: color }}>
      <Plus className="h-5 w-5" />
    </button>
  </div>
);

const Lbl: React.FC<{ children: React.ReactNode; wide?: boolean }> = ({ children, wide }) => <span className={wide ? 'max-xl:hidden' : 'max-lg:hidden'}>{children}</span>;

const CommonTail: React.FC<{ active: boolean; onBalik: () => void; tema?: boolean; wide?: boolean }> = ({ active, onBalik, tema = true, wide }) => {
  const t = useKurang((s) => s.tema);
  return (
    <>
      <DockButton active={active} onClick={onBalik} title="Kebalikan: − ↔ +">
        <ArrowLeftRight className="h-5 w-5" />
        <Lbl wide={wide}>Kebalikan</Lbl>
      </DockButton>
      <DockButton onClick={restart} title="Mulai lagi">
        <RotateCcw className="h-5 w-5" />
        <Lbl wide={wide}>Mulai Lagi</Lbl>
      </DockButton>
      {tema && (
        <DockButton onClick={cycleTema} title={`Ganti tema (sekarang ${TEMA[t].name})`}>
          <StickerImg id={TEMA[t].a} className="h-8 w-8" />
          <Lbl wide={wide}>Tema</Lbl>
        </DockButton>
      )}
    </>
  );
};

export const KurangDock: React.FC = () => {
  const s = useKurang((x) => x);
  const T = TEMA[s.tema];
  if (s.lab === 'ambil') {
    const habis = !s.balikA && s.taken.length >= s.start;
    return (
      <>
        <DockStepper value={s.start} onChange={limited(setStart)} min={1} max={MAX + 1} icon={<StickerImg id={T.a} className="h-9 w-9" />} title="Benda di nampan" />
        <Sep />
        <DockButton primary disabled={habis} onClick={() => takeSlot()} title="Ambil satu benda ke keranjang">
          <Hand className="h-5 w-5" />
          Ambil 1
        </DockButton>
        <CommonTail active={s.balikA} onBalik={toggleBalikA} />
      </>
    );
  }
  if (s.lab === 'katak') {
    const pos = s.frogStart - s.hops;
    return (
      <>
        <DockButton onClick={hopOne} disabled={!s.balikB && pos <= 0} title="Lompat mundur satu batu" color="#e11d48">
          <ChevronsLeft className="h-5 w-5" />
          <span className="text-[20px] font-extrabold">−1</span>
        </DockButton>
        <Sep />
        <DockStepper value={Math.min(s.hopBy, Math.max(1, s.frogStart))} onChange={setHopBy} min={1} max={Math.max(1, s.frogStart)} icon={<span className="font-hand px-1 text-[18px] font-bold text-slate-600 max-lg:hidden">mundur</span>} title="Berapa lompatan mundur" color="#e11d48" />
        <DockButton primary onClick={hopRun} disabled={s.frogStart === 0} title="Katak lompat mundur">
          <Footprints className="h-5 w-5" />
          Lompat Mundur!
        </DockButton>
        <CommonTail active={s.balikB} onBalik={toggleBalikB} tema={false} />
      </>
    );
  }
  return (
    <>
      <DockStepper value={s.top} onChange={limited(setTop)} min={0} max={MAX + 1} icon={<StickerImg id={T.a} className="h-9 w-9" />} title="Baris atas" color={T.colorA} />
      <DockStepper value={s.bottom} onChange={limited(setBottom)} min={0} max={MAX + 1} icon={<StickerImg id={T.b} className="h-9 w-9" />} title="Baris bawah" color={T.colorB} />
      <Sep />
      <DockButton primary onClick={pairUp} title="Pasangkan satu lawan satu">
        <Link2 className="h-5 w-5" />
        Pasangkan!
      </DockButton>
      <CommonTail active={s.balikC} onBalik={toggleBalikC} wide />
    </>
  );
};
