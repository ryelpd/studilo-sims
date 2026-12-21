import { getUi } from '../store/uiStore';

/* ============================================================================
 * Narrator (PRD §2, §5): Web Speech API with an id-ID voice. Every shape name,
 * count and short explanation can be read aloud. The top-right cluster has
 * "Putar Ulang" (replay the last sentence) and "Mute".
 * ========================================================================== */

let voice: SpeechSynthesisVoice | null | undefined;
let last = '';

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === 'undefined') return null;
  const vs = speechSynthesis.getVoices();
  return vs.find((v) => v.lang === 'id-ID') ?? vs.find((v) => v.lang.toLowerCase().startsWith('id')) ?? null;
}

if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.addEventListener?.('voiceschanged', () => {
    voice = pickVoice();
  });
}

export const canSpeak = () => typeof speechSynthesis !== 'undefined';

/** Say a text in Indonesian now (cancels what is being said). Remembered for "Putar Ulang". */
export function sayText(text: string) {
  last = text;
  if (!canSpeak() || getUi().muted) return;
  if (voice === undefined) voice = pickVoice();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'id-ID';
  if (voice) u.voice = voice;
  u.rate = 0.82;
  u.pitch = 1.1;
  speechSynthesis.speak(u);
}

/** Queue a sentence after the current one (e.g. "lima", "enam", "tujuh" while the frog hops). With `keep`, it also becomes the "Putar Ulang" text. */
export function sayNext(text: string, keep = false) {
  if (keep) last = text;
  if (!canSpeak() || getUi().muted) return;
  if (voice === undefined) voice = pickVoice();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'id-ID';
  if (voice) u.voice = voice;
  u.rate = 0.84;
  u.pitch = 1.1;
  speechSynthesis.speak(u);
}

/** Make `text` the sentence "Putar Ulang" replays, without speaking it. */
export function remember(text: string) {
  last = text;
}

/** Replay the last narrated sentence. */
export function replay() {
  if (last) sayText(last);
}

export function stopSpeech() {
  if (canSpeak()) speechSynthesis.cancel();
}

/** Indonesian counting words 1…20 for counting sides / corners aloud. */
const KATA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas', 'dua belas'];
export const countWord = (n: number) => KATA[n] ?? String(n);
