import { useRef, useState } from 'react';
import { useStage } from '../canvas/Stage';

/* Tap + drag on the same object. */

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
