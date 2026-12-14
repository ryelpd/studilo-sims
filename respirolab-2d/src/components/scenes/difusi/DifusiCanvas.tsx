import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useStage } from '../../canvas/Stage';
import type { DifusiResult } from '../../../math/difusi';
import type { AlvLayout, JarLayout } from './layout';
import { DifusiSim } from './sim';

/* Canvas 2D overlay: red blood cells + O₂/CO₂ particles (60 fps, no React per frame). */

export const DifusiCanvas: React.FC<{
  alv: AlvLayout | null;
  jar: JarLayout | null;
  res: DifusiResult;
  running: boolean;
  speed: number;
  simKey: string;
}> = ({ alv, jar, res, running, speed, simKey }) => {
  const map = useStage();
  const ref = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef(map);
  mapRef.current = map;
  // a fresh simulation whenever the zone set changes or the user restarts
  const sim = useMemo(() => new DifusiSim(), [simKey]);
  const ctl = useRef({ running, speed });
  ctl.current = { running, speed };

  useLayoutEffect(() => {
    sim.configure(alv, jar, res);
    if (!sim.warmed) sim.prewarm();
  }, [sim, alv, jar, res]);

  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const W = Math.max(1, Math.round(map.w * dpr));
  const H = Math.max(1, Math.round(map.h * dpr));

  useFrame((dt) => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    if (ctl.current.running) sim.step(dt * ctl.current.speed);
    const m = mapRef.current;
    const [ox, oy] = m.toScreen(0, 0);
    sim.draw(ctx, m.s, ox, oy, dpr);
  });

  return <canvas ref={ref} width={W} height={H} className="absolute inset-0" style={{ width: map.w, height: map.h }} />;
};
