import { useEffect } from 'react';
import { getGeo, setGeo, useGeo } from './geoStore';

/** Seconds for a full pre-image → image animation. */
export const ANIM_SECONDS = 1.8;

/** Drives `progress` while `playing`; mount once (App). */
export function useAnimationDriver() {
  const playing = useGeo((s) => s.playing);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = Math.min(1, getGeo().progress + dt / ANIM_SECONDS);
      setGeo(p >= 1 ? { progress: 1, playing: false } : { progress: p });
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
}

/** Restarts the animation from the pre-image. */
export function playAnimation() {
  setGeo({ progress: 0, playing: true, overlay: false, overlayT: 0 });
}

/** Eased 0..1 → 0..1. */
export const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
