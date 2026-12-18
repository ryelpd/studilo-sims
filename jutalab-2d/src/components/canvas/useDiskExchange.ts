import { useEffect, useState } from 'react';

// One hop has three beats: count the disks, move one, then unpack it.
const beats = [550, 600, 650];

export function useDiskExchange(start: number | undefined, active: number, add: boolean) {
  const hops = start === undefined ? 0 : add ? 1 : active - start;
  const [tick, setTick] = useState(0);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);

  const playing = tick < hops * beats.length;
  const phase = tick % beats.length;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setTick(t => t + 1), beats[phase]);
    return () => window.clearTimeout(timer);
  }, [playing, phase]);

  const hop = playing ? Math.floor(tick / beats.length) : 0;
  const from = (start ?? 0) + hop;
  return {
    playing, reduced, from, to: from + (add ? -1 : 1),
    departed: playing && phase > 0,
    flying: playing && phase === 1,
    landed: playing && phase === 2,
    replay: () => setTick(0),
  };
}
