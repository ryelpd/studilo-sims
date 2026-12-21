import React from 'react';
import { ArrowRight, Download, PencilLine, Volume2 } from 'lucide-react';
import { PaperSlip, TAPES, HandTitle } from '../../kit/paper';
import { Sticker } from '../../kit/sticker';
import { sayText } from '../../../math/speech';
import { numberWord } from '../../../math/hitung';
import {
  STORIES,
  actedAsStory,
  hintOf,
  sentenceOf,
  sentenceSpoken,
  signGlyph,
  wrapWords,
  type Sentence,
  type Sign,
} from '../../../math/cerita';
import { act, currentStory, openPad, pickResult, readStory, setStep, useCerita, type Step } from '../../../store/ceritaStore';
import { saveStoryCard } from './report';
import { PANEL, SENT, STORY, TABS } from './layout';

/* ============================================================================
 * Paper pieces around the picture: the 3 numbered step tabs, the story slip
 * (big text + speaker), the big colour-coded sentence strip and the step
 * panel with the step's big buttons (speaker · + / − · number cards 0–10).
 * ========================================================================== */

const INK = '#222120';
export const PLUS = '#16a34a';
export const MINUS = '#e11d48';

/** A big tappable paper button in world units. */
export const SvgButton: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  onTap: () => void;
  color?: string;
  fill?: string;
  title: string;
  pulse?: boolean;
  children: React.ReactNode;
}> = ({ x, y, w, h, onTap, color = 'var(--mod)', fill = '#fff', title, pulse, children }) => (
  <g
    role="button"
    aria-label={title}
    className="ct-btn"
    style={{ cursor: 'pointer' }}
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => {
      e.stopPropagation();
      onTap();
    }}
  >
    <title>{title}</title>
    <rect x={x} y={y} width={w} height={h} rx={20} fill={fill} stroke={color} strokeWidth={4} filter="url(#soft-shadow)" />
    {pulse && <rect className="ct-pulse" x={x - 8} y={y - 8} width={w + 16} height={h + 16} rx={26} fill="none" stroke={color} strokeWidth={5} pointerEvents="none" />}
    {children}
  </g>
);

const STEP_LABELS: Record<Step, [string, string]> = {
  1: ['Dengarkan', 'Cerita'],
  2: ['Pilih + atau −', '& Peragakan'],
  3: ['Tulis Hasil', '& Simpan'],
};

export const StepTabs: React.FC = () => {
  const step = useCerita((s) => s.step);
  const tw = (TABS.w - 32) / 3;
  return (
    <g>
      {([1, 2, 3] as Step[]).map((k, i) => {
        const x = TABS.x + i * (tw + 16);
        const on = step === k;
        return (
          <g key={k} className="ct-btn" style={{ cursor: 'pointer' }} onPointerDown={(e) => e.stopPropagation()} onClick={() => setStep(k)} role="button" aria-label={`Langkah ${k}`}>
            <title>{`Langkah ${k}: ${STEP_LABELS[k].join(' ')}`}</title>
            <rect x={x} y={TABS.y} width={tw} height={TABS.h} rx={14} fill={on ? '#fff' : '#f6f1e6'} stroke={on ? 'var(--mod)' : '#141413'} strokeOpacity={on ? 1 : 0.1} strokeWidth={on ? 5 : 1.5} filter="url(#card-shadow)" />
            {on && <rect x={x + 18} y={TABS.y + TABS.h - 14} width={tw - 36} height={8} rx={4} fill="var(--mod)" />}
            <circle cx={x + 58} cy={TABS.y + TABS.h / 2} r={38} fill={on ? 'var(--mod)' : '#fff'} stroke="var(--mod)" strokeWidth={4} />
            <text x={x + 58} y={TABS.y + TABS.h / 2 + 2} textAnchor="middle" dominantBaseline="middle" fontSize={46} fontWeight={800} fill={on ? '#fff' : 'var(--mod)'}>
              {k}
            </text>
            <text x={x + 110} y={TABS.y + TABS.h / 2 - 18} dominantBaseline="middle" fontSize={31} fontWeight={on ? 800 : 700} fill={on ? INK : '#57534e'}>
              {STEP_LABELS[k][0]}
            </text>
            <text x={x + 110} y={TABS.y + TABS.h / 2 + 20} dominantBaseline="middle" fontSize={27} fontWeight={600} fill={on ? '#57534e' : '#78716c'}>
              {STEP_LABELS[k][1]}
            </text>
          </g>
        );
      })}
    </g>
  );
};

export const StorySlip: React.FC = () => {
  const scene = useCerita((s) => s.scene);
  const pick = useCerita((s) => s.pick[s.scene] ?? 0);
  const story = currentStory();
  // biggest type that fits the slip (grade 1: as big as possible)
  const top = STORY.y + 146;
  const room = STORY.y + STORY.h - 26 - top;
  let fs = 38;
  let maxChars = 21;
  for (; fs > 28; fs -= 1) {
    maxChars = Math.floor((STORY.w - 60) / (fs * 0.53));
    const n = story.lines.reduce((t, l) => t + wrapWords(l, maxChars).length, 0);
    if ((n - 1) * fs * 1.24 + 16 <= room) break;
  }
  let y = top;
  const rows: React.ReactNode[] = [];
  story.lines.forEach((line, li) => {
    const parts = wrapWords(line, maxChars);
    parts.forEach((part, pi) => {
      const color = li === 1 ? story.colorB : INK;
      if (li === 1) rows.push(<path key={`h${li}-${pi}`} d={`M ${STORY.x + 32} ${y + 10} q ${(part.length * fs * 0.27)} -6 ${part.length * fs * 0.54} 1`} stroke={story.colorB} strokeOpacity={0.16} strokeWidth={fs * 0.9} strokeLinecap="round" fill="none" />);
      rows.push(
        <text key={`${li}-${pi}`} x={STORY.x + 32} y={y} dominantBaseline="middle" fontSize={fs} fontWeight={li === 2 ? 700 : 600} fill={color}>
          {part.split(/(\d+)/).map((t, k) =>
            /^\d+$/.test(t) ? (
              <tspan key={k} fontWeight={800} fill={li === 0 ? story.colorA : li === 1 ? story.colorB : INK} fontSize={fs * 1.2}>
                {t}
              </tspan>
            ) : (
              <tspan key={k}>{t}</tspan>
            ),
          )}
        </text>,
      );
      y += fs * 1.24;
    });
    y += 8;
  });
  return (
    <g>
      <PaperSlip x={STORY.x} y={STORY.y} w={STORY.w} h={STORY.h} kind="lined" tape={TAPES.kuning} seed={7} tilt={0.6}>
        <HandTitle x={STORY.x + 32} y={STORY.y + 62} text={`Cerita ${pick + 1}`} size={40} color="#fbbf24" />
        <text x={STORY.x + 34} y={STORY.y + 104} dominantBaseline="middle" fontSize={22} fontWeight={600} fill="#78716c">
          {`dari ${STORIES[scene].length} cerita`}
        </text>
        <SvgButton x={STORY.x + STORY.w - 162} y={STORY.y + 26} w={136} h={104} onTap={readStory} title="Dengarkan cerita">
          <Volume2 x={STORY.x + STORY.w - 162 + 40} y={STORY.y + 34} width={56} height={56} color="var(--mod)" strokeWidth={2.4} />
          <text x={STORY.x + STORY.w - 94} y={STORY.y + 108} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={700} fill={INK}>
            Dengar
          </text>
        </SvgButton>
        <g style={{ cursor: 'pointer' }} onClick={readStory}>
          {rows}
        </g>
      </PaperSlip>
    </g>
  );
};

/** Tokens of the big sentence, coloured: a (group A) · sign · b (group B) · = · result. */
function tokens(s: Sentence, colorA: string, colorB: string) {
  const signColor = s.sign === '+' ? PLUS : s.sign === '-' ? MINUS : '#a8a29e';
  return [
    { t: String(s.a), c: colorA, box: false },
    { t: signGlyph(s.sign), c: signColor, box: !s.sign },
    { t: s.sign ? String(s.b) : '?', c: s.sign ? colorB : '#a8a29e', box: !s.sign },
    { t: '=', c: INK, box: false },
    { t: s.sign ? String(s.r) : '?', c: s.sign ? INK : '#a8a29e', box: !s.sign },
  ];
}

export const SentenceStrip: React.FC = () => {
  const sign = useCerita((s) => s.sign);
  const moved = useCerita((s) => s.moved);
  const step = useCerita((s) => s.step);
  useCerita((s) => s.pick[s.scene]);
  useCerita((s) => s.scene);
  const story = currentStory();
  const sen = sentenceOf(story, sign, moved);
  const toks = tokens(sen, story.colorA, story.colorB);
  const fs = 128;
  const widthOf = (t: string) => (t.length > 1 ? fs * 1.12 : fs * 0.66);
  const gap = 34;
  const total = toks.reduce((s, k) => s + widthOf(k.t), 0) + gap * (toks.length - 1);
  const showSave = step === 3;
  const left = SENT.x + 190;
  const right = SENT.x + SENT.w - (showSave ? 250 : 30);
  let x = (left + right) / 2 - total / 2;
  const cy = SENT.y + SENT.h / 2 + 4;
  const say = () => sayText(sign ? `${sentenceSpoken(sen)}.` : `${numberWord(story.a)} ${story.noun}. Bertambah atau berkurang?`);
  return (
    <PaperSlip x={SENT.x} y={SENT.y} w={SENT.w} h={SENT.h} kind="grid" tape={TAPES.kuning} tapeAt="corners" seed={11}>
      <SvgButton x={SENT.x + 30} y={SENT.y + 38} w={140} h={140} onTap={say} title="Dengarkan kalimat matematika">
        <Volume2 x={SENT.x + 30 + 38} y={SENT.y + 58} width={64} height={64} color="var(--mod)" strokeWidth={2.4} />
        <text x={SENT.x + 100} y={SENT.y + 150} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={700} fill={INK}>
          Dengar
        </text>
      </SvgButton>
      <g style={{ cursor: 'pointer' }} onClick={say}>
        {toks.map((k, i) => {
          const w = widthOf(k.t);
          const cx = x + w / 2;
          x += w + gap;
          return (
            <g key={i}>
              {k.box && <rect x={cx - w / 2 - 6} y={cy - fs * 0.52} width={w + 12} height={fs * 1.04} rx={18} fill="#fff" stroke="#a8a29e" strokeWidth={4} strokeDasharray="14 10" />}
              <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fontSize={k.box ? fs * 0.7 : fs} fontWeight={800} fill={k.c} className="tabular-nums">
                {k.t}
              </text>
            </g>
          );
        })}
      </g>
      {showSave && (
        <SvgButton x={SENT.x + SENT.w - 236} y={SENT.y + 38} w={206} h={140} onTap={() => void saveStoryCard()} title="Simpan Kartu Cerita (PNG)" fill="var(--mod)" color="var(--mod)">
          <Download x={SENT.x + SENT.w - 236 + 75} y={SENT.y + 52} width={56} height={56} color="#fff" strokeWidth={2.6} />
          <text x={SENT.x + SENT.w - 133} y={SENT.y + 136} textAnchor="middle" dominantBaseline="middle" fontSize={26} fontWeight={800} fill="#fff">
            Simpan Kartu
          </text>
        </SvgButton>
      )}
    </PaperSlip>
  );
};

/* ------------------------------------------------------------ step panel - */

const BigSign: React.FC<{ s: Sign; x: number; y: number; w: number; h: number; on: boolean }> = ({ s, x, y, w, h, on }) => {
  const c = s === '+' ? PLUS : MINUS;
  return (
    <SvgButton x={x} y={y} w={w} h={h} onTap={() => act(s)} title={s === '+' ? 'Bertambah (+)' : 'Berkurang (−)'} color={c} fill={on ? c : '#fff'}>
      <text x={x + w / 2} y={y + h * 0.42} textAnchor="middle" dominantBaseline="middle" fontSize={150} fontWeight={800} fill={on ? '#fff' : c}>
        {signGlyph(s)}
      </text>
      <text x={x + w / 2} y={y + h - 38} textAnchor="middle" dominantBaseline="middle" fontSize={32} fontWeight={800} fill={on ? '#fff' : INK}>
        {s === '+' ? 'Bertambah' : 'Berkurang'}
      </text>
    </SvgButton>
  );
};

export const StepPanel: React.FC = () => {
  const step = useCerita((s) => s.step);
  const sign = useCerita((s) => s.sign);
  const moved = useCerita((s) => s.moved);
  const result = useCerita((s) => s.result);
  const wrote = useCerita((s) => s.wrote);
  useCerita((s) => s.pick[s.scene]);
  useCerita((s) => s.scene);
  const story = currentStory();
  const P = PANEL;
  const ix = P.x + 24;
  const iw = P.w - 48;

  let body: React.ReactNode;
  if (step === 1) {
    body = (
      <>
        <HandTitle x={ix + 6} y={P.y + 52} text="Dengarkan ceritanya" size={36} color="#fbbf24" />
        <SvgButton x={ix} y={P.y + 96} w={iw} h={160} onTap={readStory} title="Dengarkan Cerita" fill="var(--mod)">
          <Volume2 x={ix + 40} y={P.y + 136} width={80} height={80} color="#fff" strokeWidth={2.4} />
          <text x={ix + 150} y={P.y + 178} dominantBaseline="middle" fontSize={40} fontWeight={800} fill="#fff">
            Dengarkan
          </text>
        </SvgButton>
        <Sticker id="maskot" cx={ix + 70} cy={P.y + 340} size={150} />
        <text x={ix + 160} y={P.y + 316} dominantBaseline="middle" fontSize={27} fontWeight={600} fill="#57534e">
          Lihat gambarnya,
        </text>
        <text x={ix + 160} y={P.y + 352} dominantBaseline="middle" fontSize={27} fontWeight={600} fill="#57534e">
          dengarkan ceritanya.
        </text>
        <SvgButton x={ix} y={P.y + 420} w={iw} h={96} onTap={() => setStep(2)} title="Lanjut ke langkah 2">
          <text x={ix + iw / 2 - 24} y={P.y + 469} textAnchor="middle" dominantBaseline="middle" fontSize={32} fontWeight={800} fill={INK}>
            Lanjut: Pilih + atau −
          </text>
          <ArrowRight x={ix + iw - 66} y={P.y + 448} width={42} height={42} color="var(--mod)" strokeWidth={3} />
        </SvgButton>
      </>
    );
  } else if (step === 2) {
    const bw = (iw - 18) / 2;
    const hint = sign ? hintOf(story, sign) : 'Ceritanya bertambah atau berkurang? Ketuk tandanya.';
    const done = actedAsStory(story, sign, moved);
    body = (
      <>
        <HandTitle x={ix + 6} y={P.y + 50} text="Bertambah atau berkurang?" size={33} color="#fbbf24" />
        <BigSign s="+" x={ix} y={P.y + 88} w={bw} h={236} on={sign === '+'} />
        <BigSign s="-" x={ix + bw + 18} y={P.y + 88} w={bw} h={236} on={sign === '-'} />
        {wrapWords(hint, 27)
          .slice(0, 2)
          .map((t, i) => (
            <text key={i} x={ix + 4} y={P.y + 360 + i * 34} dominantBaseline="middle" fontSize={27} fontWeight={600} fill="#57534e">
              {t}
            </text>
          ))}
        <SvgButton x={ix} y={P.y + 420} w={iw} h={96} onTap={() => setStep(3)} title="Lanjut ke langkah 3" pulse={done}>
          <text x={ix + iw / 2 - 24} y={P.y + 469} textAnchor="middle" dominantBaseline="middle" fontSize={32} fontWeight={800} fill={INK}>
            Lanjut: Tulis Hasil
          </text>
          <ArrowRight x={ix + iw - 66} y={P.y + 448} width={42} height={42} color="var(--mod)" strokeWidth={3} />
        </SvgButton>
      </>
    );
  } else {
    const cw = (iw - 2 * 13) / 3;
    const ch = 100;
    body = (
      <>
        <HandTitle x={ix + 6} y={P.y + 44} text={`Berapa ${story.noun} sekarang?`} size={32} color="#fbbf24" />
        {Array.from({ length: 12 }, (_, i) => {
          const x = ix + (i % 3) * (cw + 13);
          const y = P.y + 84 + Math.floor(i / 3) * (ch + 12);
          if (i === 11) {
            return (
              <SvgButton key={i} x={x} y={y} w={cw} h={ch} onTap={() => openPad(true)} title="Tulis di Papan Tulis Jari" fill={wrote ? '#fef3c7' : '#fff'}>
                <PencilLine x={x + cw / 2 - 22} y={y + 12} width={44} height={44} color="var(--mod)" strokeWidth={2.6} />
                <text x={x + cw / 2} y={y + 78} textAnchor="middle" dominantBaseline="middle" fontSize={24} fontWeight={800} fill={INK}>
                  Tulis
                </text>
              </SvgButton>
            );
          }
          const on = result === i;
          return (
            <SvgButton key={i} x={x} y={y} w={cw} h={ch} onTap={() => pickResult(i)} title={`Kartu angka ${i}`} fill={on ? 'var(--mod)' : '#fff'} color={on ? 'var(--mod)' : '#d6d3d1'}>
              <text x={x + cw / 2} y={y + ch / 2 + 4} textAnchor="middle" dominantBaseline="middle" fontSize={68} fontWeight={800} fill={on ? '#fff' : INK} className="tabular-nums">
                {i}
              </text>
            </SvgButton>
          );
        })}
      </>
    );
  }

  return (
    <PaperSlip x={P.x} y={P.y} w={P.w} h={P.h} kind="plain" tape={TAPES.oranye} seed={13} tilt={-0.5}>
      {body}
    </PaperSlip>
  );
};
