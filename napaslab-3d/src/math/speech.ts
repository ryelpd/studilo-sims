import { getUi } from '../store/uiStore';

/* ============================================================================
 * Narrator (PRD §2, §5): Web Speech API with an id-ID voice. Results and short
 * explanations are read aloud; the top-right cluster has the mute button.
 * ========================================================================== */

let voice: SpeechSynthesisVoice | null | undefined;

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === 'undefined') return null;
  const vs = speechSynthesis.getVoices();
  const id = vs.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('id'));
  // a voice on the device itself first: it also works offline, and nothing leaves the tablet
  return id.find((v) => v.localService) ?? id[0] ?? vs.find((v) => v.lang === 'id-ID') ?? vs.find((v) => v.lang.toLowerCase().startsWith('id')) ?? null;
}

if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.addEventListener?.('voiceschanged', () => {
    voice = pickVoice();
  });
}

export const canSpeak = () => typeof speechSynthesis !== 'undefined';

let terakhir = '';
/** Say the last sentence once more. */
export const ulangUcapan = () => sayText(terakhir);
/** Say a text in Indonesian now (cancels what is being said). */
export function sayText(text: string) {
  if (!text) return;
  terakhir = text;
  if (!canSpeak() || getUi().muted) return;
  if (voice === undefined) voice = pickVoice();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/ ?– ?/g, ' dengan ').replace(/↔/g, ' dengan '));
  u.lang = 'id-ID';
  if (voice) u.voice = voice;
  u.rate = 0.95;
  u.pitch = 1.05;
  speechSynthesis.speak(u);
}

/** Stops everything that is being said. */
export function stopSpeech() {
  if (canSpeak()) speechSynthesis.cancel();
}
