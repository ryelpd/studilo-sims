/* Tiny synthesised sound effects (Web Audio, no files). */

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** The hydrogen "pop": a short filtered noise crack over a low thump. */
export function playPop(volume = 0.55) {
  const c = audio();
  if (!c) return;
  const now = c.currentTime;
  const master = c.createGain();
  master.gain.value = volume;
  master.connect(c.destination);

  const len = Math.floor(c.sampleRate * 0.28);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 5);
  const noise = c.createBufferSource();
  noise.buffer = buf;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(4200, now);
  lp.frequency.exponentialRampToValueAtTime(380, now + 0.22);
  const ng = c.createGain();
  ng.gain.setValueAtTime(1, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
  noise.connect(lp).connect(ng).connect(master);
  noise.start(now);

  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(240, now);
  o.frequency.exponentialRampToValueAtTime(52, now + 0.2);
  const og = c.createGain();
  og.gain.setValueAtTime(0.9, now);
  og.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  o.connect(og).connect(master);
  o.start(now);
  o.stop(now + 0.26);
}
