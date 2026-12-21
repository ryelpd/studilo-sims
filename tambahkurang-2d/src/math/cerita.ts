import { MAX, SYM, addSpoken, numberWord, subSpoken } from './hitung';

/* ============================================================================
 * Modul 4 · Panggung Cerita Sehari-hari (PRD §3 Modul 4, Indikator 4).
 * Short everyday stories (+ and − up to 10) for three scenes, the actors the
 * child moves while acting a story out, and the maths sentence that follows
 * whatever was acted out (no right / wrong: the sentence simply tells).
 * ========================================================================== */

export type SceneId = 'dahan' | 'bekal' | 'taman';
export type Sign = '+' | '-';
export type FoodId = 'kue' | 'donat' | 'apel' | 'stroberi';

export const SCENES: SceneId[] = ['dahan', 'bekal', 'taman'];

export const SCENE_INFO: Record<SceneId, { chip: string; title: string; layer: string }> = {
  dahan: { chip: 'Dahan Burung', title: 'Dahan Burung di Halaman', layer: 'latar-dahan' },
  bekal: { chip: 'Meja Bekal', title: 'Meja Bekal Sekolah', layer: 'latar-bekal' },
  taman: { chip: 'Taman Bermain', title: 'Taman Bermain', layer: 'latar-taman' },
};

export interface Story {
  id: string;
  scene: SceneId;
  kind: Sign;
  /** objects at the start (1–9) */
  a: number;
  /** how many come / go */
  b: number;
  /** noun used in the text: burung, kue, teman … */
  noun: string;
  food?: FoodId;
  /** start · change · question */
  lines: [string, string, string];
  /** the word that tells + or − (re-read gently when the other sign is chosen) */
  keyword: string;
  text: string;
  spoken: string;
  /** colour of group A (the start) and of the change */
  colorA: string;
  colorB: string;
}

const FOOD_COLORS: Record<FoodId, [string, string]> = {
  kue: ['#db2777', '#7c3aed'],
  donat: ['#db2777', '#78350f'],
  apel: ['#dc2626', '#16a34a'],
  stroberi: ['#e11d48', '#ca8a04'],
};

/** Digits → Indonesian words, for the narrator ("Ada 5 burung" → "Ada lima burung"). */
export const spokenOf = (text: string) => text.replace(/\d+/g, (d) => numberWord(Number(d)));

export function makeStory(scene: SceneId, kind: Sign, a: number, b: number, food: FoodId = 'kue'): Story {
  let lines: [string, string, string];
  let keyword: string;
  let noun: string;
  let colorA: string;
  let colorB: string;
  if (scene === 'dahan') {
    noun = 'burung';
    [colorA, colorB] = ['#b45309', '#2563eb'];
    lines =
      kind === '+'
        ? [`Ada ${a} burung di dahan.`, `Datang ${b} burung lagi.`, 'Berapa burung sekarang?']
        : [`Ada ${a} burung di dahan.`, `${b} burung terbang pergi.`, 'Berapa burung yang masih di dahan?'];
    keyword = kind === '+' ? 'datang' : 'terbang pergi';
  } else if (scene === 'bekal') {
    noun = food;
    [colorA, colorB] = FOOD_COLORS[food];
    lines =
      kind === '+'
        ? [`Ada ${a} ${food} di meja.`, `Teman memberi ${b} ${food} lagi.`, `Berapa ${food} sekarang?`]
        : [`Ada ${a} ${food} di meja.`, `Dimakan ${b} ${food}.`, `Berapa ${food} yang tersisa?`];
    keyword = kind === '+' ? 'memberi' : 'dimakan';
  } else {
    noun = 'teman';
    [colorA, colorB] = ['#7c3aed', '#0d9488'];
    lines =
      kind === '+'
        ? [`Ada ${a} teman bermain di taman.`, `Datang ${b} teman lagi.`, 'Berapa teman sekarang?']
        : [`Ada ${a} teman bermain di taman.`, `${b} teman pulang ke rumah.`, 'Berapa teman yang masih bermain?'];
    keyword = kind === '+' ? 'datang' : 'pulang';
  }
  const text = lines.join(' ');
  return {
    id: `${scene}-${kind === '+' ? 'p' : 'm'}-${a}-${b}${scene === 'bekal' ? `-${food}` : ''}`,
    scene,
    kind,
    a,
    b,
    noun,
    food: scene === 'bekal' ? food : undefined,
    lines,
    keyword,
    text,
    spoken: spokenOf(text),
    colorA,
    colorB,
  };
}

/** The story list of each scene: both + and −, start 1–9, result 0–10. */
export const STORIES: Record<SceneId, Story[]> = {
  dahan: [
    makeStory('dahan', '+', 5, 2),
    makeStory('dahan', '-', 6, 2),
    makeStory('dahan', '+', 3, 4),
    makeStory('dahan', '-', 7, 3),
    makeStory('dahan', '+', 4, 4),
    makeStory('dahan', '-', 5, 1),
  ],
  bekal: [
    makeStory('bekal', '-', 7, 3, 'kue'),
    makeStory('bekal', '+', 4, 3, 'donat'),
    makeStory('bekal', '-', 6, 2, 'apel'),
    makeStory('bekal', '+', 5, 4, 'stroberi'),
    makeStory('bekal', '-', 9, 4, 'kue'),
    makeStory('bekal', '+', 2, 6, 'apel'),
  ],
  taman: [
    makeStory('taman', '-', 4, 2),
    makeStory('taman', '+', 3, 3),
    makeStory('taman', '-', 7, 4),
    makeStory('taman', '+', 5, 2),
    makeStory('taman', '-', 6, 3),
    makeStory('taman', '+', 2, 5),
  ],
};

export const storyAt = (scene: SceneId, i: number) => {
  const list = STORIES[scene];
  return list[((i % list.length) + list.length) % list.length];
};

/* ------------------------------------------------------------- acting ---
 * '+': actors 0…a-1 start in the scene; a … a+supply-1 wait outside and can
 *      be brought in. '−': actors 0…a-1 start in the scene and can go out.
 * `moved` lists the actor ids the child moved, in order.
 * ------------------------------------------------------------------------ */

/** How many actors the child can move with this sign (never past 10 objects). */
export function supplyOf(story: Story, sign: Sign): number {
  return sign === '+' ? Math.max(0, Math.min(story.b, MAX - story.a)) : story.a;
}

/** Number of actors in this mode: the start group plus the waiting ones for '+'. */
export const actorCount = (story: Story, sign: Sign | null) => (sign === '+' ? story.a + supplyOf(story, '+') : story.a);

/** Objects in the scene now. */
export function countNow(story: Story, sign: Sign | null, moved: readonly number[]): number {
  if (!sign) return story.a;
  return sign === '+' ? story.a + moved.length : story.a - moved.length;
}

/** Can actor `id` be moved with this sign? */
export function isMovable(story: Story, sign: Sign | null, id: number): boolean {
  if (!sign) return false;
  return sign === '+' ? id >= story.a && id < actorCount(story, '+') : id >= 0 && id < story.a;
}

/** Tap on an actor: moves it (or brings it back). Unmovable ids leave the list unchanged. */
export function toggleMoved(story: Story, sign: Sign | null, moved: readonly number[], id: number): number[] {
  if (!isMovable(story, sign, id)) return [...moved];
  return moved.includes(id) ? moved.filter((m) => m !== id) : [...moved, id];
}

/** The next actor a "+" / "−" button press would move (null if none left). */
export function nextActor(story: Story, sign: Sign, moved: readonly number[]): number | null {
  if (sign === '+') {
    for (let id = story.a; id < actorCount(story, '+'); id++) if (!moved.includes(id)) return id;
    return null;
  }
  for (let id = story.a - 1; id >= 0; id--) if (!moved.includes(id)) return id;
  return null;
}

export interface Place {
  zone: 'in' | 'out';
  /** slot index inside the zone */
  slot: number;
}

/**
 * Where an actor stands. In the scene, start actors keep their own slot and
 * arrivals fill the next slots in arrival order. Outside, waiting actors keep
 * their queue place; actors that went away line up in the order they left.
 */
export function placeOf(story: Story, sign: Sign | null, moved: readonly number[], id: number): Place {
  if (sign === '+' && id >= story.a) {
    const k = moved.indexOf(id);
    return k >= 0 ? { zone: 'in', slot: story.a + k } : { zone: 'out', slot: id - story.a };
  }
  if (sign === '-') {
    const k = moved.indexOf(id);
    if (k >= 0) return { zone: 'out', slot: k };
  }
  return { zone: 'in', slot: id };
}

/** Slots needed in the scene for this mode (to spread them nicely). */
export const inSlots = (story: Story, sign: Sign | null) => actorCount(story, sign);

/* ----------------------------------------------------------- sentence --- */

export interface Sentence {
  a: number;
  sign: Sign | null;
  b: number;
  r: number;
}

/** The sentence follows what the child acted out. */
export function sentenceOf(story: Story, sign: Sign | null, moved: readonly number[]): Sentence {
  return { a: story.a, sign, b: sign ? moved.length : 0, r: countNow(story, sign, moved) };
}

export const signGlyph = (s: Sign | null) => (s === '+' ? SYM.plus : s === '-' ? SYM.minus : '?');

export function sentenceText(s: Sentence): string {
  if (!s.sign) return `${s.a} ? … ${SYM.eq} ?`;
  return `${s.a} ${signGlyph(s.sign)} ${s.b} ${SYM.eq} ${s.r}`;
}

export function sentenceSpoken(s: Sentence): string {
  if (!s.sign) return `${numberWord(s.a)}, tambah atau kurang?`;
  return s.sign === '+' ? addSpoken(s.a, s.b) : subSpoken(s.a, s.b);
}

/** Sentence acted exactly as the story tells. */
export const actedAsStory = (story: Story, sign: Sign | null, moved: readonly number[]) => sign === story.kind && moved.length === story.b;

/* ---------------------------------------------------------- narration --- */

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** "Tujuh burung." */
export const countSpoken = (story: Story, n: number) => `${cap(numberWord(n))} ${story.noun}.`;

/** What to do next after choosing a sign (short, for 6–7 year olds). */
export function hintOf(story: Story, sign: Sign): string {
  const f = story.noun;
  switch (story.scene) {
    case 'dahan':
      return sign === '+' ? 'Ketuk burung di langit supaya hinggap di dahan.' : 'Ketuk burung di dahan supaya terbang pergi.';
    case 'bekal':
      return sign === '+' ? `Ketuk ${f} di kotak bekal supaya pindah ke meja.` : `Ketuk ${f} di meja supaya dimakan. Nyam!`;
    default:
      return sign === '+' ? 'Ketuk teman di pinggir supaya ikut bermain.' : 'Ketuk teman supaya pulang ke rumah.';
  }
}

export const signWord = (s: Sign) => (s === '+' ? 'Bertambah' : 'Berkurang');

/** Narration when a sign is chosen; the other sign gets the story keyword re-read gently (no "salah"). */
export function chooseSpoken(story: Story, sign: Sign): string {
  if (sign === story.kind) return `${signWord(sign)}! ${hintOf(story, sign)}`;
  return `${signWord(sign)}. Dengarkan lagi ceritanya: ${spokenOf(story.lines[1])} Kata "${story.keyword}". Apa yang terjadi dengan ${story.noun}nya? ${hintOf(story, sign)}`;
}

/** "Bacakan Ceritaku": the story, what happened, and the sentence. */
export function retellSpoken(story: Story, sign: Sign | null, moved: readonly number[]): string {
  const s = sentenceOf(story, sign, moved);
  if (!sign) return story.spoken;
  return `${spokenOf(story.lines[0])} ${spokenOf(story.lines[1])} Sekarang ada ${numberWord(s.r)} ${story.noun}. ${cap(sentenceSpoken(s))}.`;
}

/** No more actors to move with a button press. */
export function noneLeftSpoken(story: Story, sign: Sign, count: number): string {
  if (sign === '+' && count >= MAX) return 'Sudah pas sepuluh!';
  if (sign === '+') return `Semua ${story.noun} sudah datang.`;
  return `Tidak ada ${story.noun} lagi.`;
}

/* -------------------------------------------------------------- text ---- */

/** Greedy word wrap to at most `max` characters per line. */
export function wrapWords(text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (!line) line = w;
    else if ((line + ' ' + w).length <= max) line += ' ' + w;
    else {
      out.push(line);
      line = w;
    }
  }
  if (line) out.push(line);
  return out;
}
