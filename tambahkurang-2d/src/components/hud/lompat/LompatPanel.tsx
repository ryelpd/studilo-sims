import React, { useEffect, useRef } from 'react';
import { Eraser, Footprints, Palette, PencilLine, RotateCcw, Scale, Trash2 } from 'lucide-react';
import { MAX, SYM, numberWord } from '../../../math/hitung';
import { sayText as SpeakNow } from '../../../math/speech';
import { compare, countSpoken, countTrail, jumpSentence, panTotal, sideParts, type Kind, type PanSide } from '../../../math/lompat';
import { cekSama, clearPad, kosongkan, lompat, mulaiLagi, nextTema, plusOne, setMode, setPanKind, setPlan, setStart, toggleGuide, togglePad, useLompat } from '../../../store/lompatStore';
import { FingerPad } from '../../kit/FingerPad';
import { StickerImg, TEMA } from '../../kit/sticker';
import { HOP_C, INK, START_C } from '../../scenes/lompat/parts';
import { Chip, DockButton, Note, Section, SpeakButton, Stepper } from '../ui';

/* ============================================================================
 * Modul 2 HUD: sub-lab chips (2A Katak Lompat Maju / 2B Timbangan =), the big
 * colour-coded sentence with the narrator, start / hop steppers, pan counts,
 * the Papan Tulis Jari and the dock (2A: +1, Lompat!, Mulai Lagi;
 * 2B: Cek =, Kosongkan, Tema).
 * ========================================================================== */

export const LompatNav: React.FC = () => {
  const mode = useLompat((s) => s.mode);
  return (
    <div className="frosted-hud inline-flex items-center gap-1 rounded-2xl p-1">
      <Chip active={mode === 'lompat'} onClick={() => setMode('lompat')}>
        2A. Katak Lompat Maju
      </Chip>
      <Chip active={mode === 'timbang'} onClick={() => setMode('timbang')}>
        2B. Timbangan =
      </Chip>
    </div>
  );
};

/* ------------------------------------------------------------------ finger pad */

const PadSection: React.FC<{ value: number; hint: string }> = ({ value, hint }) => {
  const pad = useLompat((s) => s.pad);
  const guide = useLompat((s) => s.guide);
  const clearAt = useLompat((s) => s.clearAt);
  return (
    <Section title="Papan Tulis Jari">
      <button
        type="button"
        onClick={togglePad}
        className={`flex min-h-16 w-full items-center justify-center gap-2 rounded-xl border-2 px-3 text-[15px] font-bold transition active:scale-95 ${pad ? 'border-transparent text-white' : 'border-[var(--mod)] bg-white text-slate-800 hover:bg-[var(--mod-tint)]'}`}
        style={pad ? { background: 'var(--mod)' } : undefined}
      >
        <PencilLine className="h-5 w-5" />
        {pad ? 'Tutup Papan' : `Tulis ${hint}`}
      </button>
      {pad && (
        <>
          <FingerPad id="lompat" guide={String(value)} showGuide={guide} clearKey={`${clearAt}-${value}`} className="mt-2 h-[190px] rounded-lg border border-slate-300 bg-white" />
          <div className="mt-1 flex items-center justify-between gap-1">
            <Chip active={guide} onClick={toggleGuide} className="text-[13px]">
              Garis Bantu
            </Chip>
            <button type="button" onClick={clearPad} className="inline-flex min-h-16 items-center gap-1 rounded-xl px-3 text-[14px] font-semibold text-slate-700 hover:bg-slate-100">
              <Eraser className="h-4 w-4" /> Hapus
            </button>
          </div>
        </>
      )}
    </Section>
  );
};

/* ------------------------------------------------------------------ 2A */

const LompatInfo: React.FC = () => {
  const start = useLompat((s) => s.start);
  const hops = useLompat((s) => s.hops);
  const plan = useLompat((s) => s.plan);
  const queue = useLompat((s) => s.queue);
  const sen = jumpSentence(start, hops);
  const trail = countTrail(start, hops);
  return (
    <>
      <Section title="Kalimat Matematika">
        <button type="button" onClick={() => SpeakNow(sen.spoken)} className="block w-full rounded-lg py-1 text-center text-[46px] font-extrabold leading-tight tabular-nums">
          <span style={{ color: START_C }}>{start}</span>
          {hops > 0 ? (
            <>
              <span style={{ color: HOP_C }}>
                {' '}
                {SYM.plus} {hops}
              </span>
              <span style={{ color: INK }}>
                {' '}
                {SYM.eq} {sen.end}
              </span>
            </>
          ) : null}
        </button>
        <div className="mb-2 text-center text-[19px] font-bold tabular-nums">
          {hops === 0 && <span className="font-hand text-[18px] text-slate-500">tekan +1 untuk melompat</span>}
          {hops > 0 &&
            trail.map((n, i) => (
              <span key={i} style={{ color: i === 0 ? START_C : HOP_C }}>
                {i ? ' → ' : ''}
                {n}
              </span>
            ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <SpeakButton text={sen.spoken} label="Kalimat" />
          <SpeakButton text={countSpoken(start, hops)} label="Hitungan" />
        </div>
      </Section>
      <Section title="Batu & Lompatan">
        <div className="space-y-2">
          <Stepper label={<span style={{ color: START_C }}>Mulai di batu</span>} value={start} min={0} max={MAX} color={START_C} onChange={(v) => queue === 0 && setStart(v)} />
          <Stepper
            label={<span style={{ color: HOP_C }}>Lompat berapa?</span>}
            value={Math.min(plan, Math.max(1, MAX - start))}
            min={1}
            max={Math.max(1, MAX - start)}
            color={HOP_C}
            onChange={setPlan}
          />
        </div>
      </Section>
      <PadSection value={sen.end} hint={hops > 0 ? `hasilnya (${sen.end})` : `angka ${start}`} />
      <Note>
        Katak mulai di <b style={{ color: START_C }}>{start}</b>, lalu melompat {hops > 0 ? <b style={{ color: HOP_C }}>{hops} kali</b> : 'maju'}
        {hops > 0 ? (
          <>
            : {countTrail(start, hops).slice(1).join(', ')}. Berhenti di <b>{sen.end}</b>.
          </>
        ) : (
          '.'
        )}{' '}
        Kita menghitung terus dari {numberWord(start)}, tidak perlu mulai dari satu lagi.
      </Note>
    </>
  );
};

/* ------------------------------------------------------------------ 2B */

const PanRows: React.FC<{ side: PanSide }> = ({ side }) => {
  const pan = useLompat((s) => s[side]);
  const tema = TEMA[useLompat((s) => s.tema)];
  return (
    <div className="space-y-1.5">
      <div className="font-hand text-[17px] font-bold text-slate-800">
        {side === 'L' ? 'Kiri' : 'Kanan'} · <span className="tabular-nums">{panTotal(pan)}</span>
      </div>
      {(['a', 'b'] as Kind[]).map((k) => (
        <Stepper
          key={k}
          label={<StickerImg id={k === 'a' ? tema.a : tema.b} className="h-11 w-11" title={k === 'a' ? tema.aName : tema.bName} />}
          value={pan[k]}
          min={0}
          max={MAX}
          color={k === 'a' ? tema.colorA : tema.colorB}
          onChange={(v) => setPanKind(side, k, v)}
        />
      ))}
    </div>
  );
};

const TimbangInfo: React.FC = () => {
  const L = useLompat((s) => s.L);
  const R = useLompat((s) => s.R);
  const tema = TEMA[useLompat((s) => s.tema)];
  const cmp = compare(L, R);
  const color = (k: string) => (k === 'a' ? tema.colorA : k === 'b' ? tema.colorB : k === 'sym' ? INK : '#94a3b8');
  const side = (p: typeof L) =>
    sideParts(p).map((x, i) => (
      <span key={i} style={{ color: color(x.kind) }}>
        {i ? ' ' : ''}
        {x.text}
      </span>
    ));
  return (
    <>
      <Section title="Kalimat Matematika">
        <button type="button" onClick={() => SpeakNow(cmp.spoken)} className="block w-full rounded-lg py-1 text-center text-[40px] font-extrabold leading-tight tabular-nums">
          {side(L)}
          <span className={cmp.equal ? 'mx-2 rounded-lg px-1' : 'mx-3'} style={cmp.equal ? { color: INK, background: '#fef08a' } : undefined}>
            {cmp.equal ? SYM.eq : ' '}
          </span>
          {side(R)}
        </button>
        <div className={`font-hand mb-2 text-center text-[22px] font-bold ${cmp.equal ? 'text-green-700' : 'text-slate-600'}`}>{cmp.word}</div>
        <SpeakButton text={cmp.spoken} label="Dengarkan" />
      </Section>
      <Section title="Isi Piringan">
        <div className="space-y-3">
          <PanRows side="L" />
          <div className="h-px bg-slate-200" />
          <PanRows side="R" />
        </div>
      </Section>
      <PadSection value={panTotal(R)} hint={`jumlah kanan (${panTotal(R)})`} />
      <Note>
        Tanda <b>=</b> artinya <b>sama banyak</b>. Kalau kiri dan kanan sama banyak, timbangan datar. Coba isi kanan dengan dua warna, misalnya{' '}
        <b>
          <span style={{ color: tema.colorA }}>3</span> + <span style={{ color: tema.colorB }}>1</span>
        </b>
        , lalu kiri <b style={{ color: tema.colorA }}>4</b>.
      </Note>
    </>
  );
};

export const LompatPanel: React.FC = () => {
  const mode = useLompat((s) => s.mode);
  return mode === 'lompat' ? <LompatInfo /> : <TimbangInfo />;
};

/* ------------------------------------------------------------------ dock */

export const LompatDock: React.FC = () => {
  const mode = useLompat((s) => s.mode);
  const plan = useLompat((s) => s.plan);
  const start = useLompat((s) => s.start);
  const hops = useLompat((s) => s.hops);
  const queue = useLompat((s) => s.queue);
  const bump = useLompat((s) => s.bump);
  const temaId = useLompat((s) => s.tema);
  const plusRef = useRef<HTMLSpanElement>(null);
  const firstBump = useRef(bump);

  // the +1 bounces softly at ten (PRD §2)
  useEffect(() => {
    if (bump === firstBump.current) return;
    plusRef.current?.animate(
      [
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(-10px) scale(1.08)' },
        { transform: 'translateY(0) scale(0.96)' },
        { transform: 'translateY(-4px) scale(1.02)' },
        { transform: 'translateY(0) scale(1)' },
      ],
      { duration: 560, easing: 'ease-out' },
    );
  }, [bump]);

  if (mode === 'timbang') {
    const tema = TEMA[temaId];
    return (
      <>
        <DockButton primary onClick={cekSama} title="Bandingkan kedua piringan">
          <Scale className="h-6 w-6" />
          <span className="text-[18px]">Cek =</span>
        </DockButton>
        <DockButton onClick={kosongkan} title="Kosongkan kedua piringan">
          <Trash2 className="h-5 w-5" /> Kosongkan
        </DockButton>
        <DockButton onClick={nextTema} title="Ganti tema benda">
          <Palette className="h-5 w-5" />
          <StickerImg id={tema.a} className="h-8 w-8" />
          <StickerImg id={tema.b} className="h-8 w-8" />
          Tema
        </DockButton>
      </>
    );
  }

  const n = Math.min(plan, MAX - start);
  return (
    <>
      <span ref={plusRef} className="inline-flex">
        <button
          type="button"
          onClick={plusOne}
          title="Katak melompat satu batu"
          className="inline-flex min-h-16 min-w-24 items-center justify-center rounded-xl border-[3px] bg-white px-4 text-[30px] font-extrabold tabular-nums shadow-sm transition active:scale-95"
          style={{ borderColor: HOP_C, color: HOP_C }}
        >
          +1
        </button>
      </span>
      <DockButton primary onClick={lompat} disabled={queue > 0 || n <= 0} title={`Lompat ${n} kali dari batu ${start}`} color={HOP_C}>
        <Footprints className="h-6 w-6" />
        <span className="text-[18px]">Lompat +{Math.max(0, n)}!</span>
      </DockButton>
      <DockButton onClick={mulaiLagi} disabled={hops === 0 && queue === 0} title="Katak kembali ke batu awal">
        <RotateCcw className="h-5 w-5" /> Mulai Lagi
      </DockButton>
    </>
  );
};
