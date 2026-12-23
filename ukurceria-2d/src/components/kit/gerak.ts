import { useRef, useState } from 'react';
import { useFrame, useStage } from '../canvas/Stage';

/* Smooth flights between layout targets, and tap + drag on the same object. */

export interface Pose {
  x: number;
  y: number;
  /** size (world units) */
  s: number;
  o?: number;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const same = (a: Pose, b: Pose) => a.x === b.x && a.y === b.y && a.s === b.s && a.o === b.o;

/** Objects travel to new targets in a low arc (`lift` 0: a straight slide); several leave one after another. */
export function useFlights(targets: Record<string, Pose>, drag: { id: string; x: number; y: number } | null = null, dur = 0.5, stagger = 0.045, lift = 0.22): Record<string, Pose> {
  const shown = useRef<Record<string, Pose>>({});
  const last = useRef<Record<string, Pose>>({});
  const fly = useRef(new Map<string, { from: Pose; to: Pose; t: number; delay: number }>());
  const [, tick] = useState(0);
  let order = 0;
  for (const [id, to] of Object.entries(targets)) {
    if (drag?.id === id) {
      shown.current[id] = { ...to, x: drag.x, y: drag.y, s: to.s * 1.12 };
      fly.current.delete(id);
      last.current[id] = shown.current[id];
      continue;
    }
    const prev = last.current[id];
    if (!prev) shown.current[id] = to;
    else if (!same(prev, to)) fly.current.set(id, { from: shown.current[id] ?? prev, to, t: 0, delay: Math.min(order++ * stagger, 0.8) });
    last.current[id] = to;
  }
  for (const id of Object.keys(last.current))
    if (!(id in targets)) {
      delete last.current[id];
      delete shown.current[id];
      fly.current.delete(id);
    }
  useFrame((dt) => {
    for (const [id, f] of fly.current) {
      if (f.delay > 0) {
        f.delay -= dt;
        continue;
      }
      f.t = Math.min(1, f.t + dt / dur);
      const k = ease(f.t);
      const arc = Math.min(70, Math.hypot(f.to.x - f.from.x, f.to.y - f.from.y) * lift) * 4 * k * (1 - k);
      const mix = (a: number, b: number) => a + (b - a) * k;
      shown.current[id] = f.t >= 1 ? f.to : { x: mix(f.from.x, f.to.x), y: mix(f.from.y, f.to.y) - arc, s: mix(f.from.s, f.to.s), o: mix(f.from.o ?? 1, f.to.o ?? 1) };
      if (f.t >= 1) fly.current.delete(id);
    }
    tick((n) => n + 1);
  }, fly.current.size > 0);
  return Object.fromEntries(Object.keys(targets).map((id) => [id, shown.current[id] ?? targets[id]]));
}

/** Tap or drag an object: `drop(id, x, y)` when dragged, `tap(id)` otherwise. */
export function useAmbil(tap: (id: string) => void, drop: (id: string, x: number, y: number, dx: number, dy: number) => void) {
  const map = useStage();
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; dx: number; dy: number } | null>(null);
  const start = useRef<{ id: string; pid: number; cx: number; cy: number; moved: boolean } | null>(null);
  const world = (e: React.PointerEvent) => {
    const r = document.querySelector('[data-stage]')!.getBoundingClientRect();
    const [x, y] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    return { x, y };
  };
  const props = (id: string, enabled = true) =>
    enabled
      ? {
          style: { cursor: 'grab', touchAction: 'none' as const },
          onPointerDown: (e: React.PointerEvent) => {
            if (start.current) return;
            (e.currentTarget as Element).setPointerCapture(e.pointerId);
            start.current = { id, pid: e.pointerId, cx: e.clientX, cy: e.clientY, moved: false };
          },
          onPointerMove: (e: React.PointerEvent) => {
            const s = start.current;
            if (!s || s.pid !== e.pointerId) return;
            if (!s.moved && Math.hypot(e.clientX - s.cx, e.clientY - s.cy) < 9) return;
            s.moved = true;
            setDrag({ id: s.id, ...world(e), dx: (e.clientX - s.cx) / map.s, dy: (e.clientY - s.cy) / map.s });
          },
          onPointerUp: (e: React.PointerEvent) => {
            const s = start.current;
            if (!s || s.pid !== e.pointerId) return;
            start.current = null;
            setDrag(null);
            if (s.moved) {
              const p = world(e);
              drop(s.id, p.x, p.y, (e.clientX - s.cx) / map.s, (e.clientY - s.cy) / map.s);
            } else tap(s.id);
          },
          onLostPointerCapture: () => {
            if (!start.current) return;
            start.current = null;
            setDrag(null);
          },
          onPointerCancel: () => {
            start.current = null;
            setDrag(null);
          },
        }
      : {};
  return { drag, props };
}
