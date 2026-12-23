import { getUi } from '../store/uiStore';
import { jadwalKata, kata, kataDi, lafal } from './bentuk';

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

/** ends the reading along that is going on */
let henti: () => void = () => {};
let terakhir = '';
/** Say the last sentence once more. */
export const ulangUcapan = () => sayText(terakhir);
/** Say a text in Indonesian now (cancels what is being said). */
export function sayText(text: string) {
  if (!text) return;
  henti();
  terakhir = text;
  if (!canSpeak() || getUi().muted) return;
  if (voice === undefined) voice = pickVoice();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'id-ID';
  if (voice) u.voice = voice;
  u.rate = 0.92;
  u.pitch = 1.05;
  speechSynthesis.speak(u);
}

/** Stops everything that is being said. */
export function stopSpeech() {
  henti();
  if (canSpeak()) speechSynthesis.cancel();
}

/** Text that a child typed is only given to a voice on the device itself, never to a voice on the internet. */
export const suaraPribadi = () => {
  if (!canSpeak()) return false;
  if (!voice) voice = pickVoice();
  return !!voice?.localService;
};
/** Reads sentences one by one and tells which word is being said; keeps time by itself when the voice is muted or does not report words. */
export function bacaBersama(kalimat: string[], sorot: (kalimat: number, kata: number) => void, selesai: (tuntas: boolean) => void, pribadi = false) {
  stopSpeech();
  if (!pribadi) terakhir = kalimat.join(' ');
  let aktif = true;
  let jam: number[] = [];
  const nanti = (f: () => void, ms: number) => jam.push(window.setTimeout(() => aktif && f(), ms));
  const bersih = () => {
    jam.forEach(clearTimeout);
    jam = [];
  };
  henti = () => {
    if (!aktif) return;
    aktif = false;
    bersih();
    selesai(false);
  };
  const mulai = (i: number) => {
    bersih();
    if (i >= kalimat.length) {
      aktif = false;
      return selesai(true);
    }
    const k = kalimat[i];
    const j = jadwalKata(k);
    const total = j[j.length - 1];
    let lanjut = false;
    const maju = () => {
      if (lanjut || !aktif) return;
      lanjut = true;
      nanti(() => mulai(i + 1), 380);
    };
    j.slice(0, -1).forEach((t, n) => nanti(() => sorot(i, n), t));
    if (getUi().muted || !canSpeak() || (pribadi && !suaraPribadi())) return void nanti(maju, total);
    if (voice === undefined) voice = pickVoice();
    const u = new SpeechSynthesisUtterance(kata(k).map(lafal).join(' '));
    u.lang = 'id-ID';
    if (voice) u.voice = voice;
    [u.rate, u.pitch] = [0.85, 1.05];
    let lapor = false;
    u.onboundary = (e) => {
      if (!aktif || lanjut || (e.name && e.name !== 'word')) return;
      if (!lapor) {
        lapor = true;
        bersih();
        nanti(maju, total * 2 + 2500);
      }
      sorot(i, kataDi(k, e.charIndex));
    };
    u.onend = maju;
    u.onerror = () => nanti(maju, total);
    nanti(maju, total * 1.6 + 1200);
    speechSynthesis.speak(u);
  };
  mulai(0);
}
