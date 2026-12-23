import { getUi } from '../store/uiStore';

/* ============================================================================
 * Narrator (PRD §2, §5): Web Speech API with an id-ID voice. Results and short
 * explanations are read aloud; the top-right cluster has the mute button.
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

/** Say a text in Indonesian now (cancels what is being said). */
export function sayText(text: string) {
  if (!canSpeak() || getUi().muted) return;
  if (voice === undefined) voice = pickVoice();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/(\d)\.(\d{3})/g, '$1$2').replace(/cm²/g, 'sentimeter persegi').replace(/m²/g, 'meter persegi').replace(/cm³/g, 'sentimeter kubik').replace(/mL/g, 'mililiter').replace(/\bL\b/g, 'liter').replace(/½/g, ' setengah').replace(/×/g, 'kali').replace(/=/g, 'sama dengan'));
  u.lang = 'id-ID';
  if (voice) u.voice = voice;
  u.rate = 0.92;
  u.pitch = 1.05;
  speechSynthesis.speak(u);
}

export function stopSpeech() {
  if (canSpeak()) speechSynthesis.cancel();
}
