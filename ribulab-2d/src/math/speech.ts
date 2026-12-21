import { numberToIndonesianWords } from './bilangan';
import { getUi } from '../store/uiStore';

/* ============================================================================
 * Pronunciation (PRD §2, §5): Web Speech API with an id-ID voice. The baku
 * reading comes from numberToIndonesianWords, so the voice never has to guess
 * how to read digits (it is given "empat ratus lima", not "405").
 * ========================================================================== */

let voice: SpeechSynthesisVoice | null | undefined;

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

/** Say a text in Indonesian (cancels what is being said). */
export function sayText(text: string) {
  if (!canSpeak()) return;
  if (voice === undefined) voice = pickVoice();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'id-ID';
  if (voice) u.voice = voice;
  u.rate = 0.85;
  u.pitch = 1.05;
  speechSynthesis.speak(u);
}

/** Read a number aloud (baku reading). */
export function sayNumber(n: number) {
  sayText(numberToIndonesianWords(n));
}

/** Read aloud only when "Suara Auto" is on (called when a number changes). */
let autoTimer: ReturnType<typeof setTimeout> | undefined;
export function autoSay(n: number) {
  if (!getUi().autoSpeak) return;
  clearTimeout(autoTimer);
  autoTimer = setTimeout(() => sayNumber(n), 380);
}
