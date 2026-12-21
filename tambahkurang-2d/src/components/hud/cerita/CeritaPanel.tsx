import React from 'react';
import { BookOpenText, Download, Eraser, Minus, PencilLine, Plus, Shuffle } from 'lucide-react';
import { Chip, DockButton, Note, Section, SpeakButton } from '../ui';
import { StickerImg, type StickerId } from '../../kit/sticker';
import { SCENES, SCENE_INFO, STORIES, actedAsStory, countNow, sentenceOf, sentenceSpoken, signGlyph, type SceneId, type Sign } from '../../../math/cerita';
import { act, clearPad, currentStory, nextStory, openPad, pickResult, pickStory, retell, setName, setScene, setStep, useCerita, type Step } from '../../../store/ceritaStore';
import { CeritaPad, GuideToggle } from '../../scenes/cerita/CeritaPad';
import { saveStoryCard } from '../../scenes/cerita/report';

/* ============================================================================
 * Modul 4 HUD: scene chips (nav), the inspector (story + speaker, steps,
 * story picker, sentence, Tulis Hasil with the finger pad and number cards,
 * story card) and the dock (Bacakan Ceritaku + / − Cerita Lain, Simpan PNG).
 * ========================================================================== */

const ICON: Record<SceneId, StickerId> = { dahan: 'burung_pipit', bekal: 'kue', taman: 'anak_1' };
const PLUS = '#16a34a';
const MINUS = '#e11d48';

export const CeritaNav: React.FC = () => {
  const scene = useCerita((s) => s.scene);
  return (
    <div className="frosted-hud inline-flex items-center gap-1 rounded-2xl p-1">
      {SCENES.map((id) => (
        <Chip key={id} active={scene === id} onClick={() => setScene(id)} className="pl-2 text-[15px]">
          <StickerImg id={ICON[id]} className="h-10 w-10" />
          {SCENE_INFO[id].chip}
        </Chip>
      ))}
    </div>
  );
};

const STEPS: Array<[Step, string]> = [
  [1, 'Dengarkan Cerita'],
  [2, 'Pilih + atau − & Peragakan'],
  [3, 'Tulis Hasil & Simpan'],
];

const SignButton: React.FC<{ s: Sign; on: boolean }> = ({ s, on }) => {
  const c = s === '+' ? PLUS : MINUS;
  return (
    <button
      type="button"
      onClick={() => act(s)}
      className="flex min-h-16 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 text-[15px] font-bold transition active:scale-95"
      style={on ? { background: c, borderColor: c, color: '#fff' } : { borderColor: c, color: '#222120', background: '#fff' }}
    >
      <span className="text-[30px] font-extrabold leading-none" style={{ color: on ? '#fff' : c }}>
        {signGlyph(s)}
      </span>
      {s === '+' ? 'Bertambah' : 'Berkurang'}
    </button>
  );
};

function noteText(sign: Sign | null, done: boolean, noun: string, keyword: string): string {
  if (!sign) return `Dengarkan kata di cerita: "${keyword}". Lalu pilih bertambah (+) atau berkurang (−) dan peragakan di gambar.`;
  if (done) return `Kamu memperagakan ceritanya. Hitung ${noun} di gambar, lalu tulis hasilnya atau pilih kartu angka.`;
  return sign === '+'
    ? `Tanda tambah (+): ${noun} datang dan bergabung, jadi lebih banyak. Kalimatnya mengikuti apa yang kamu peragakan.`
    : `Tanda kurang (−): ${noun} pergi atau dimakan, jadi lebih sedikit. Kalimatnya mengikuti apa yang kamu peragakan.`;
}

export const CeritaPanel: React.FC = () => {
  const scene = useCerita((s) => s.scene);
  const pick = useCerita((s) => s.pick[s.scene] ?? 0);
  const step = useCerita((s) => s.step);
  const sign = useCerita((s) => s.sign);
  const moved = useCerita((s) => s.moved);
  const result = useCerita((s) => s.result);
  const name = useCerita((s) => s.name);
  const story = currentStory();
  const sen = sentenceOf(story, sign, moved);
  const done = actedAsStory(story, sign, moved);
  const n = countNow(story, sign, moved);

  return (
    <>
      <Section title={`Cerita ${pick + 1}`} right={<SpeakButton text={story.spoken} label="" />}>
        <p className="text-[19px] font-semibold leading-snug text-slate-800">
          {story.lines[0]} <span style={{ color: story.colorB }}>{story.lines[1]}</span> <b>{story.lines[2]}</b>
        </p>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {STORIES[scene].map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => pickStory(i)}
              aria-label={`Cerita ${i + 1}`}
              className={`flex min-h-16 items-center justify-center rounded-xl border-2 text-[22px] font-extrabold transition active:scale-95 ${pick === i ? 'border-[var(--mod)] bg-[var(--mod-tint)] text-slate-900' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Langkah">
        <div className="flex flex-col gap-1.5">
          {STEPS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setStep(k)}
              className={`flex min-h-16 items-center gap-3 rounded-xl border-2 px-2 text-left text-[15px] font-bold transition active:scale-95 ${step === k ? 'border-[var(--mod)] bg-[var(--mod-tint)] text-slate-900' : 'border-slate-200 bg-white text-slate-600'}`}
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[var(--mod)] text-[22px] font-extrabold ${step === k ? 'bg-[var(--mod)] text-white' : 'text-[var(--mod)]'}`}>{k}</span>
              {label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Kalimat Matematika" right={<SpeakButton text={sign ? `${sentenceSpoken(sen)}.` : story.spoken} label="" />}>
        <p className="text-center text-[46px] font-extrabold leading-tight tabular-nums">
          <span style={{ color: story.colorA }}>{sen.a}</span>{' '}
          <span style={{ color: sign === '+' ? PLUS : sign === '-' ? MINUS : '#a8a29e' }}>{signGlyph(sign)}</span>{' '}
          <span style={{ color: sign ? story.colorB : '#a8a29e' }}>{sign ? sen.b : '?'}</span> <span className="text-slate-900">=</span>{' '}
          <span className={sign ? 'text-slate-900' : 'text-stone-400'}>{sign ? sen.r : '?'}</span>
        </p>
        <p className="mb-2 text-center text-[14px] font-semibold text-slate-500">
          Di gambar ada {n} {story.noun}.
        </p>
        <div className="flex gap-2">
          <SignButton s="+" on={sign === '+'} />
          <SignButton s="-" on={sign === '-'} />
        </div>
      </Section>

      <Section title="Tulis Hasil">
        <CeritaPad className="h-[150px] rounded-xl border border-slate-300 bg-white" />
        <div className="mt-1 flex items-center justify-between">
          <GuideToggle />
          <button type="button" onClick={clearPad} className="inline-flex min-h-16 items-center gap-1 rounded-xl px-3 text-[14px] font-semibold text-slate-700 hover:bg-slate-100">
            <Eraser className="h-4 w-4" /> Hapus
          </button>
        </div>
        <div className="mt-1 text-[13px] font-semibold text-slate-500">atau pilih kartu angka:</div>
        <div className="mt-1 grid grid-cols-4 gap-1.5">
          {Array.from({ length: 11 }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => pickResult(i)}
              className={`flex min-h-16 items-center justify-center rounded-xl border-2 text-[28px] font-extrabold tabular-nums transition active:scale-95 ${result === i ? 'border-[var(--mod)] bg-[var(--mod)] text-white' : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'}`}
            >
              {i}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Kartu Ceritaku">
        <label className="mb-2 block text-[13px] font-semibold text-slate-600">
          Namaku
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tulis namamu"
            className="mt-1 block h-16 w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-[20px] font-bold text-slate-900 outline-none focus:border-[var(--mod)]"
          />
        </label>
        <button type="button" onClick={() => void saveStoryCard()} className="inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-xl text-[16px] font-bold text-white" style={{ background: 'var(--mod)' }}>
          <Download className="h-5 w-5" /> Simpan Kartu Cerita (PNG)
        </button>
      </Section>

      <Note>{noteText(sign, done, story.noun, story.keyword)}</Note>
    </>
  );
};

export const CeritaDock: React.FC = () => {
  const sign = useCerita((s) => s.sign);
  const step = useCerita((s) => s.step);
  return (
    <>
      <DockButton primary onClick={retell}>
        <BookOpenText className="h-5 w-5" /> Bacakan Ceritaku
      </DockButton>
      <DockButton active={sign === '+'} color={PLUS} onClick={() => act('+')} title="Bertambah: pilih tanda tambah, lalu tambah satu">
        <Plus className="h-6 w-6" style={{ color: PLUS }} /> Bertambah
      </DockButton>
      <DockButton active={sign === '-'} color={MINUS} onClick={() => act('-')} title="Berkurang: pilih tanda kurang, lalu kurangi satu">
        <Minus className="h-6 w-6" style={{ color: MINUS }} /> Berkurang
      </DockButton>
      {step === 3 && (
        <DockButton onClick={() => openPad(true)}>
          <PencilLine className="h-5 w-5" /> Tulis
        </DockButton>
      )}
      <DockButton onClick={nextStory}>
        <Shuffle className="h-5 w-5" /> Cerita Lain
      </DockButton>
      <DockButton onClick={() => void saveStoryCard()}>
        <Download className="h-5 w-5" /> Simpan PNG
      </DockButton>
    </>
  );
};
