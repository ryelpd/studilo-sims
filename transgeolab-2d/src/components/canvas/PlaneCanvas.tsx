import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { BoardView, MAX_SPAN, MIN_SPAN, getGeo as getLinear, setGeo as setLinear, useGeo as useLinear } from '../../store/geoStore';

/* ============================================================================
 * Fullscreen 2D Cartesian canvas (SVG, light graph paper #F8FAFC).
 *
 *   - The view {cx, cy, spanX} centres (cx, cy) in the FREE AREA: the part of
 *     the screen left of the floating inspector card.
 *   - Drag the empty paper to pan, wheel / pinch to zoom around the pointer.
 *   - Children are SVG drawn in screen px; use `usePlane()` to convert.
 * ========================================================================== */

/** Width (px) taken by the right inspector card incl. its margin. */
export const INSPECTOR_PX = 364;

export interface PlaneMap {
  view: BoardView;
  w: number;
  h: number;
  /** width of the free area (px), starting at x = 0 */
  freeW: number;
  /** px per graph unit */
  ppu: number;
  /** printed grid spacing (graph units) */
  step: number;
  toPx: (x: number, y: number) => [number, number];
  toGraph: (px: number, py: number) => [number, number];
  /** graph bounds of the whole canvas */
  bounds: { x0: number; x1: number; y0: number; y1: number };
  /** true when the point is on screen (with a margin in px) */
  visible: (x: number, y: number, margin?: number) => boolean;
}

/** Nice grid step (1, 2, 5 × 10^k) for at least `minPx` px between lines. */
export function niceStep(ppu: number, minPx = 34) {
  const raw = minPx / ppu;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  const base = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
  return base * p;
}

export function makePlaneMap(view: BoardView, w: number, h: number, freeW: number): PlaneMap {
  const ppu = freeW / view.spanX;
  const ox = freeW / 2;
  const oy = h / 2;
  const toPx = (x: number, y: number): [number, number] => [ox + (x - view.cx) * ppu, oy - (y - view.cy) * ppu];
  const toGraph = (px: number, py: number): [number, number] => [view.cx + (px - ox) / ppu, view.cy - (py - oy) / ppu];
  const [x0, y1] = toGraph(0, 0);
  const [x1, y0] = toGraph(w, h);
  return {
    view,
    w,
    h,
    freeW,
    ppu,
    step: niceStep(ppu),
    toPx,
    toGraph,
    bounds: { x0, x1, y0, y1 },
    visible: (x, y, margin = 0) => {
      const [px, py] = toPx(x, y);
      return px >= -margin && px <= w + margin && py >= -margin && py <= h + margin;
    },
  };
}

const PlaneContext = createContext<PlaneMap>(makePlaneMap({ cx: 0, cy: 0, spanX: 20 }, 1280, 800, 916));
export const usePlane = () => useContext(PlaneContext);

/* ------------------------------------------------------------------ grid */

function fmtTick(v: number, step: number) {
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return Number(v.toFixed(decimals)).toLocaleString('id-ID', { maximumFractionDigits: decimals });
}

const Grid: React.FC<{ map: PlaneMap; showGrid: boolean }> = ({ map, showGrid }) => {
  const { step, bounds, toPx, w, h } = map;
  const lead = Math.round(step / 10 ** Math.floor(Math.log10(step) + 1e-9));
  const major = step * (lead === 5 ? 2 : 5);
  const minorD: string[] = [];
  const majorD: string[] = [];
  const isMajor = (v: number) => Math.abs(v / major - Math.round(v / major)) < 1e-6;
  for (let i = Math.ceil(bounds.x0 / step); i * step <= bounds.x1 && minorD.length + majorD.length < 400; i++) {
    const x = i * step;
    const px = Math.round(toPx(x, 0)[0]) + 0.5;
    (isMajor(x) ? majorD : minorD).push(`M${px} 0V${h}`);
  }
  for (let i = Math.ceil(bounds.y0 / step); i * step <= bounds.y1 && minorD.length + majorD.length < 800; i++) {
    const y = i * step;
    const py = Math.round(toPx(0, y)[1]) + 0.5;
    (isMajor(y) ? majorD : minorD).push(`M0 ${py}H${w}`);
  }
  const [ox, oy] = toPx(0, 0);
  // tick labels hug the axes, or the free-area edges when an axis is off-screen
  const ly = Math.min(Math.max(oy + 18, 22), h - 92);
  const lx = Math.min(Math.max(ox - 8, 34), map.freeW - 12);
  const labelEvery = map.ppu * step < 30 ? major / step : 1;
  const xs: number[] = [];
  const ys: number[] = [];
  const ls = step * labelEvery;
  for (let i = Math.ceil(bounds.x0 / ls); i * ls <= bounds.x1 && xs.length < 80; i++) xs.push(i * ls);
  for (let i = Math.ceil(bounds.y0 / ls); i * ls <= bounds.y1 && ys.length < 80; i++) ys.push(i * ls);

  return (
    <g className="select-none" style={{ fontVariantNumeric: 'tabular-nums' }}>
      {showGrid && (
        <>
          <path d={minorD.join('')} stroke="#dbe3ec" strokeWidth={1} shapeRendering="crispEdges" />
          <path d={majorD.join('')} stroke="#b6c3d1" strokeWidth={1.25} shapeRendering="crispEdges" />
        </>
      )}
      {/* quadrant labels */}
      <g fontSize={44} fontWeight={800} fill="#94a3b8" opacity={0.28} textAnchor="middle" pointerEvents="none">
        {(
          [
            ['I', 1, 1],
            ['II', -1, 1],
            ['III', -1, -1],
            ['IV', 1, -1],
          ] as const
        ).map(([q, sx, sy]) => {
          const qx = Math.min(map.freeW - 60, Math.max(60, sx > 0 ? Math.max(ox + 90, map.freeW * 0.82) : Math.min(ox - 90, map.freeW * 0.18)));
          const qy = Math.min(h - 120, Math.max(150, sy > 0 ? Math.min(oy - 70, 170) : Math.max(oy + 100, h - 130)));
          const visible = (sx > 0 ? qx > ox + 30 : qx < ox - 30) && (sy > 0 ? qy < oy - 30 : qy > oy + 30);
          return visible ? (
            <text key={q} x={qx} y={qy}>
              {q}
            </text>
          ) : null;
        })}
      </g>
      {/* axes */}
      <line x1={0} x2={w} y1={oy} y2={oy} stroke="#0f172a" strokeWidth={2} />
      <line x1={ox} x2={ox} y1={0} y2={h} stroke="#0f172a" strokeWidth={2} />
      {oy > 0 && oy < h && (
        <g>
          <path d={`M${map.freeW - 4} ${oy}l-12 -6v12z`} fill="#0f172a" />
          <text x={map.freeW - 14} y={oy - 12} fontSize={18} fontStyle="italic" fontWeight={700} fill="#0f172a" textAnchor="middle">
            x
          </text>
        </g>
      )}
      {ox > 0 && ox < map.freeW && (
        <g>
          <path d={`M${ox} 112l-6 12h12z`} fill="#0f172a" />
          <text x={ox + 16} y={128} fontSize={18} fontStyle="italic" fontWeight={700} fill="#0f172a" textAnchor="middle">
            y
          </text>
        </g>
      )}
      <g fontSize={12} fontWeight={600} fill="#475569">
        {xs.map((x) => {
          const px = toPx(x, 0)[0];
          if (Math.abs(x) < ls * 1e-6 || px < 14 || px > map.freeW - 24) return null;
          return (
            <text key={`x${x}`} x={px} y={ly} textAnchor="middle" stroke="#f8fafc" strokeWidth={3} paintOrder="stroke">
              {fmtTick(x, ls)}
            </text>
          );
        })}
        {ys.map((y) => {
          const py = toPx(0, y)[1];
          if (Math.abs(y) < ls * 1e-6 || py < 136 || py > h - 84) return null;
          return (
            <text key={`y${y}`} x={lx} y={py + 4} textAnchor="end" stroke="#f8fafc" strokeWidth={3} paintOrder="stroke">
              {fmtTick(y, ls)}
            </text>
          );
        })}
        {map.visible(0, 0, -10) && (
          <text x={ox - 8} y={oy + 18} textAnchor="end" stroke="#f8fafc" strokeWidth={3} paintOrder="stroke">
            0
          </text>
        )}
      </g>
    </g>
  );
};

/* -------------------------------------------------------------- animator */

function useViewAnimator() {
  const target = useLinear((s) => s.viewTarget);
  useEffect(() => {
    if (!target) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = getLinear();
      const t = s.viewTarget;
      if (!t) return;
      const k = 1 - Math.exp(-dt * 8);
      const v = s.view;
      const span = Math.exp(Math.log(v.spanX) + (Math.log(t.spanX) - Math.log(v.spanX)) * k);
      const next = { cx: v.cx + (t.cx - v.cx) * k, cy: v.cy + (t.cy - v.cy) * k, spanX: span };
      const done = Math.abs(next.cx - t.cx) < t.spanX * 2e-4 && Math.abs(next.cy - t.cy) < t.spanX * 2e-4 && Math.abs(span / t.spanX - 1) < 2e-3;
      setLinear(done ? { view: t, viewTarget: null } : { view: next });
      if (!done) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
}

/* ---------------------------------------------------------------- canvas */

export interface PlaneCanvasProps {
  children?: React.ReactNode;
  /** HTML layer above the SVG (positioned over the whole canvas) */
  overlay?: React.ReactNode;
  /** hide grid + axes (e.g. algebra workspace) */
  blank?: boolean;
  /** pan / zoom enabled (default true unless blank) */
  interactive?: boolean;
}

export const PlaneCanvas: React.FC<PlaneCanvasProps> = ({ children, overlay, blank = false, interactive }) => {
  const ref = useRef<HTMLDivElement>(null);
  const view = useLinear((s) => s.view);
  const plane = useLinear((s) => s.plane);
  const showGrid = useLinear((s) => s.showGrid);
  const showHud = useLinear((s) => s.showHud);
  const inspectorOpen = useLinear((s) => s.inspectorOpen);
  const canPan = interactive ?? !blank;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ view: BoardView; x: number; y: number; dist: number } | null>(null);

  useViewAnimator();

  // track the canvas size and the area left of the inspector
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const bottomSheet = w <= 840 && h > w;
      const freeW = showHud && inspectorOpen && !bottomSheet && w >= 640 ? w - INSPECTOR_PX : w;
      const p = getLinear().plane;
      if (p.w !== w || p.h !== h || p.freeW !== freeW) setLinear({ plane: { w, h, freeW } });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [showHud, inspectorOpen]);

  const map = useMemo(() => makePlaneMap(view, plane.w, plane.h, plane.freeW), [view, plane]);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const startGesture = () => {
    const pts = [...pointers.current.values()];
    const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    const dist = pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    gesture.current = { view: getLinear().view, x: cx, y: cy, dist };
  };

  const onDown = (e: React.PointerEvent<SVGRectElement>) => {
    if (!canPan || e.button !== 0) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    startGesture();
    setLinear({ viewTarget: null });
  };
  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, local(e));
    const g = gesture.current;
    const pts = [...pointers.current.values()];
    const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    let spanX = g.view.spanX;
    if (pts.length > 1 && g.dist > 0) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      spanX = Math.min(MAX_SPAN, Math.max(MIN_SPAN, (g.view.spanX * g.dist) / Math.max(1, d)));
    }
    // keep the graph point under the gesture start under the current centroid
    const m0 = makePlaneMap(g.view, plane.w, plane.h, plane.freeW);
    const [gx, gy] = m0.toGraph(g.x, g.y);
    const ppu = plane.freeW / spanX;
    setLinear({
      view: { spanX, cx: gx - (cx - plane.freeW / 2) / ppu, cy: gy + (cy - plane.h / 2) / ppu },
    });
  };
  const onUp = (e: React.PointerEvent<SVGRectElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) startGesture();
    else gesture.current = null;
  };

  useEffect(() => {
    const el = ref.current;
    if (!el || !canPan) return;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('[data-hud]')) return;
      e.preventDefault();
      const { x, y } = local(e);
      const s = getLinear();
      const base = s.viewTarget ?? s.view;
      const factor = Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0022);
      const spanX = Math.min(MAX_SPAN, Math.max(MIN_SPAN, base.spanX * factor));
      const m0 = makePlaneMap(base, s.plane.w, s.plane.h, s.plane.freeW);
      const [gx, gy] = m0.toGraph(x, y);
      const ppu = s.plane.freeW / spanX;
      setLinear({ view: { spanX, cx: gx - (x - s.plane.freeW / 2) / ppu, cy: gy + (y - s.plane.h / 2) / ppu }, viewTarget: null });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [canPan]);

  return (
    <div ref={ref} className="fixed inset-0 h-screen w-screen touch-none overflow-hidden" style={{ background: '#f8fafc' }}>
      <svg width={plane.w} height={plane.h} className="absolute inset-0 block" style={{ fontFamily: 'var(--font-sans)' }}>
        <rect
          width={plane.w}
          height={plane.h}
          fill={blank ? 'url(#dot-paper)' : '#f8fafc'}
          style={{ cursor: canPan ? 'grab' : 'default' }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        />
        <defs>
          <pattern id="dot-paper" width={24} height={24} patternUnits="userSpaceOnUse">
            <rect width={24} height={24} fill="#f8fafc" />
            <circle cx={12} cy={12} r={1.1} fill="#cbd5e1" />
          </pattern>
          <filter id="soft-shadow" x="-20%" y="-20%" width="140%" height="160%">
            <feDropShadow dx={0} dy={1.5} stdDeviation={1.6} floodColor="#0f172a" floodOpacity={0.18} />
          </filter>
        </defs>
        <PlaneContext.Provider value={map}>
          {!blank && <Grid map={map} showGrid={showGrid} />}
          {children}
        </PlaneContext.Provider>
      </svg>
      {overlay && (
        <PlaneContext.Provider value={map}>
          <div className="pointer-events-none absolute inset-0">{overlay}</div>
        </PlaneContext.Provider>
      )}
    </div>
  );
};
