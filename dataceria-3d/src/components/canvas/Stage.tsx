import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Panggung3D } from '../three/Panggung3D';
import { MAX_ZOOM, MIN_ZOOM, getUi, setUi, useUi } from '../../store/uiStore';

/* ============================================================================
 * Fullscreen illustration stage. Each scene draws on an artboard of `world`
 * units (e.g. 1600 × 1000); the stage fits it into the free area (left of the
 * inspector, between the top pill and the bottom dock). The view is locked:
 * no drag-pan / wheel / pinch (the user found a sliding background
 * distracting); the HUD zoom buttons still scale around the centre.
 * Children are SVG in world units.
 * ========================================================================== */

export const INSPECTOR_PX = 334;
export const TOP_PX = 92;
export const DOCK_PX = 108;

export interface StageMap {
  w: number;
  h: number;
  freeW: number;
  world: { w: number; h: number };
  /** screen px per world unit */
  s: number;
  /** world → screen px */
  toScreen: (x: number, y: number) => [number, number];
  /** screen px (relative to the stage) → world */
  toWorld: (px: number, py: number) => [number, number];
}

const StageContext = createContext<StageMap | null>(null);
export function useStage(): StageMap {
  const m = useContext(StageContext);
  if (!m) throw new Error('useStage outside <Stage>');
  return m;
}

function makeMap(world: { w: number; h: number }, w: number, h: number, freeW: number, zoom: number, pan: { x: number; y: number }, top = TOP_PX, sheetH = 0): StageMap {
  const fitW = Math.max(100, freeW - 32);
  const fitH = Math.max(100, h - top - DOCK_PX - sheetH);
  // never smaller than the fitted size: the locked view has nothing to show beyond the scene
  const s = Math.min(fitW / world.w, fitH / world.h) * Math.max(1, zoom);
  void pan; // locked view: user pan is ignored
  const cx = 16 + fitW / 2;
  const cy = top + fitH / 2;
  return {
    w,
    h,
    freeW,
    world,
    s,
    toScreen: (x, y) => [cx + (x - world.w / 2) * s, cy + (y - world.h / 2) * s],
    toWorld: (px, py) => [world.w / 2 + (px - cx) / s, world.h / 2 + (py - cy) / s],
  };
}

export interface StageProps {
  world: { w: number; h: number };
  children?: React.ReactNode;
  /** static drawing under the children (its own layer, so motion above never repaints it) */
  back?: React.ReactNode;
  /** 3D objects between `back` and the children (react-three-fiber nodes) */
  tiga?: React.ReactNode;
  /** HTML layer above the SVG; receives the map through useStage() */
  overlay?: React.ReactNode;
  /** draw the dotted lab paper behind (default true) */
  paper?: boolean;
  /** allow drag-pan & wheel / pinch zoom (default false: locked fullscreen view) */
  interactive?: boolean;
  /** CSS background of the whole screen behind the artboard (e.g. the lab table) */
  bg?: string;
}

export const Stage: React.FC<StageProps> = ({ world, children, back, tiga, overlay, paper = true, interactive = false, bg }) => {
  const ref = useRef<HTMLDivElement>(null);
  const plane = useUi((s) => s.plane);
  const zoom = useUi((s) => s.zoom);
  const pan = useUi((s) => s.pan);
  const showHud = useUi((s) => s.showHud);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ pan: { x: number; y: number }; zoom: number; x: number; y: number; dist: number } | null>(null);
  const [grabbing, setGrabbing] = useState(false);

  // size tracking (free width excludes the inspector when it is shown in landscape)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const portrait = h > w && w < 900;
      const freeW = showHud && inspectorOpen && !portrait ? Math.max(320, w - INSPECTOR_PX) : w;
      // a collapsed inspector still covers the top-right corner: start the artboard below it
      const top = TOP_PX;
      const p = getUi().plane;
      if (p.w !== w || p.h !== h || p.freeW !== freeW || p.top !== top) setUi({ plane: { w, h, freeW, top } });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [showHud, inspectorOpen]);

  const map = useMemo(() => makeMap(world, plane.w, plane.h, plane.freeW, zoom, pan, plane.top, showHud && inspectorOpen && plane.h > plane.w && plane.w <= 840 ? plane.h * 0.4 : 0), [world, plane, zoom, pan, showHud, inspectorOpen]);

  // wheel zoom around the cursor
  useEffect(() => {
    const el = ref.current;
    if (!el || !interactive) return;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement)?.closest?.('[data-hud]')) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const st = getUi();
      const z1 = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, st.zoom * Math.exp(-e.deltaY * 0.0015)));
      zoomAround(e.clientX - r.left, e.clientY - r.top, z1);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [interactive, world]);

  function zoomAround(px: number, py: number, z1: number) {
    const st = getUi();
    const m0 = makeMap(world, st.plane.w, st.plane.h, st.plane.freeW, st.zoom, st.pan, st.plane.top);
    const [wx, wy] = m0.toWorld(px, py);
    const m1 = makeMap(world, st.plane.w, st.plane.h, st.plane.freeW, z1, { x: 0, y: 0 }, st.plane.top);
    const [sx, sy] = m1.toScreen(wx, wy);
    setUi({ zoom: z1, pan: { x: px - sx, y: py - sy } });
  }

  const onDown = (e: React.PointerEvent) => {
    if (!interactive) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const st = getUi();
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const dist = pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    gesture.current = { pan: st.pan, zoom: st.zoom, x: cx, y: cy, dist };
    setGrabbing(true);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    if (pts.length > 1 && g.dist > 0) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const r = ref.current!.getBoundingClientRect();
      const z1 = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, g.zoom * (d / g.dist)));
      zoomAround(cx - r.left, cy - r.top, z1);
      gesture.current = { ...g, zoom: z1, dist: d, pan: getUi().pan, x: cx, y: cy };
    } else {
      setUi({ pan: { x: g.pan.x + (cx - g.x), y: g.pan.y + (cy - g.y) } });
    }
  };
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      gesture.current = null;
      setGrabbing(false);
    } else {
      const pts = [...pointers.current.values()];
      const st = getUi();
      gesture.current = { pan: st.pan, zoom: st.zoom, x: pts[0].x, y: pts[0].y, dist: 0 };
    }
  };

  const [ox, oy] = map.toScreen(0, 0);

  return (
    <div ref={ref} data-stage className="fixed inset-0 h-screen w-screen touch-none overflow-hidden" style={bg ? { background: bg } : { background: '#d8d5d0', backgroundImage: 'var(--paper-grain)' }}>
      {back && (
        <svg width={plane.w} height={plane.h} className="absolute inset-0 block select-none" style={{ fontFamily: 'var(--font-sans)', willChange: 'transform' }}>
          <g transform={`translate(${ox} ${oy}) scale(${map.s})`}>{back}</g>
        </svg>
      )}
      {tiga && <Panggung3D map={map}>{tiga}</Panggung3D>}
      <svg width={plane.w} height={plane.h} className="absolute inset-0 block select-none" style={{ fontFamily: 'var(--font-sans)', willChange: 'transform', pointerEvents: back ? 'none' : undefined }}>
        <defs>
          <pattern id="lab-paper" width={28} height={28} patternUnits="userSpaceOnUse">
            <rect width={28} height={28} fill="#d8d5d0" />
            <circle cx={14} cy={14} r={1.1} fill="#c3bfb9" />
          </pattern>
          <filter id="soft-shadow" x="-20%" y="-20%" width="140%" height="160%">
            <feDropShadow dx={0} dy={1.5} stdDeviation={1.8} floodColor="#0f172a" floodOpacity={0.16} />
          </filter>
          {/* small cards: the same light, with room for the blur */}
          <filter id="kartu-shadow" x="-30%" y="-20%" width="160%" height="160%">
            <feDropShadow dx={0} dy={1.5} stdDeviation={1.5} floodColor="#141413" floodOpacity={0.16} />
            <feDropShadow dx={0} dy={9} stdDeviation={9} floodColor="#141413" floodOpacity={0.17} />
          </filter>
          {/* a sheet of white paper (used by every stage card): a faint fibre texture, a crisp
              contact shadow and a soft lift off the grey desk */}
          <filter id="card-shadow" x="-6%" y="-6%" width="114%" height="122%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceAlpha" stdDeviation={16} result="blur" />
            <feOffset in="blur" dx={0} dy={16} result="blurO" />
            <feFlood floodColor="#141413" floodOpacity={0.26} result="shC" />
            <feComposite in="shC" in2="blurO" operator="in" result="shadow" />
            <feGaussianBlur in="SourceAlpha" stdDeviation={1.5} result="cblur" />
            <feOffset in="cblur" dx={0} dy={2} result="cblurO" />
            <feFlood floodColor="#141413" floodOpacity={0.16} result="cC" />
            <feComposite in="cC" in2="cblurO" operator="in" result="contact" />
            <feTurbulence type="fractalNoise" baseFrequency={0.75} numOctaves={3} seed={7} result="noise" />
            <feColorMatrix in="noise" values="0 0 0 0 0.3  0 0 0 0 0.3  0 0 0 0 0.3  0 0 0 0.028 0" result="grainC" />
            <feComposite in="grainC" in2="SourceAlpha" operator="in" result="grain" />
            <feMerge>
              <feMergeNode in="shadow" />
              <feMergeNode in="contact" />
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="grain" />
            </feMerge>
          </filter>
        </defs>
        <rect
          width={plane.w}
          height={plane.h}
          pointerEvents={back ? 'none' : undefined}
          fill={bg ? 'transparent' : paper ? 'url(#lab-paper)' : '#d8d5d0'}
          style={{ cursor: interactive ? (grabbing ? 'grabbing' : 'grab') : 'default' }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        />
        <StageContext.Provider value={map}>
          <g transform={`translate(${ox} ${oy}) scale(${map.s})`} style={back ? { pointerEvents: 'auto' } : undefined}>{children}</g>
        </StageContext.Provider>
      </svg>
      {overlay && (
        <StageContext.Provider value={map}>
          <div className="pointer-events-none absolute inset-0">{overlay}</div>
        </StageContext.Provider>
      )}
    </div>
  );
};

/**
 * Pointer drag in WORLD units for handles drawn inside <Stage>. Captures the
 * pointer and stops it from panning the stage.
 */
export function useWorldDrag(onMove: (p: { x: number; y: number }, e: React.PointerEvent) => void, onEnd?: () => void) {
  const map = useStage();
  const id = useRef<number | null>(null);
  const [active, setActive] = useState(false);
  const toWorld = (e: React.PointerEvent) => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement ?? (e.currentTarget as SVGSVGElement);
    const r = svg.getBoundingClientRect();
    const [x, y] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    return { x, y };
  };
  return {
    active,
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        e.stopPropagation();
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
        id.current = e.pointerId;
        setActive(true);
        onMove(toWorld(e), e);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (id.current !== e.pointerId) return;
        onMove(toWorld(e), e);
      },
      onPointerUp: (e: React.PointerEvent) => {
        if (id.current !== e.pointerId) return;
        id.current = null;
        setActive(false);
        onEnd?.();
      },
      onPointerCancel: (e: React.PointerEvent) => {
        if (id.current !== e.pointerId) return;
        id.current = null;
        setActive(false);
        onEnd?.();
      },
    },
  };
}

/** requestAnimationFrame loop; `fn(dt)` gets seconds since the last frame. */
export function useFrame(fn: (dt: number, t: number) => void, running = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    const t0 = last;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ref.current(dt, (now - t0) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);
}
