import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { PLACE, PLACES } from '../../../math/bilangan';
import { useUi } from '../../../store/uiStore';

/* ============================================================================
 * Papan Tulis Jari (finger tracing pad, PRD §3 Modul 2 / §5: HTML5 Canvas 2D).
 * Two canvases: the paper (ruled lines, and with "garis bantu" a faint dotted
 * numeral sitting on a bold baseline) and the ink the child draws with a
 * finger, mouse or pen. Strokes are kept in pad-relative units (0…1) so they
 * survive re-renders and resizes; `clearKey` changes wipe them.
 * ========================================================================== */

type Pt = [number, number];
const pads: Record<string, { key: string; strokes: Pt[][] }> = {};

const FONT = '"Google Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export const FingerPad: React.FC<{
  id: string;
  guide: string;
  showGuide: boolean;
  clearKey: string;
  className?: string;
  style?: React.CSSProperties;
}> = ({ id, guide, showGuide, clearKey, className = '', style }) => {
  const box = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);
  const active = useRef<number | null>(null);
  const colorCode = useUi((s) => s.colorCode);

  if (!pads[id] || pads[id].key !== clearKey) pads[id] = { key: clearKey, strokes: [] };

  const size = () => {
    const el = box.current;
    return el ? { w: el.clientWidth, h: el.clientHeight } : { w: 0, h: 0 };
  };
  const lineW = (h: number) => Math.max(5, h * 0.032);

  const drawPaper = useCallback(() => {
    const c = paper.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const { w, h } = size();
    const dpr = window.devicePixelRatio || 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const top = h * 0.16;
    const base = h * 0.84;
    const mid = (top + base) / 2;
    // ruled writing lines (buku tulis)
    g.setLineDash([]);
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(70,110,160,0.22)';
    for (const y of [top, base]) {
      g.beginPath();
      g.moveTo(10, y);
      g.lineTo(w - 10, y);
      g.stroke();
    }
    g.setLineDash([8, 8]);
    g.strokeStyle = 'rgba(70,110,160,0.16)';
    g.beginPath();
    g.moveTo(10, mid);
    g.lineTo(w - 10, mid);
    g.stroke();
    if (!showGuide || !guide) return;
    // garis bantu: bold baseline + faint dotted numeral standing on it
    g.setLineDash([]);
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(234,88,12,0.55)';
    g.beginPath();
    g.moveTo(10, base);
    g.lineTo(w - 10, base);
    g.stroke();
    let fs = (base - top) / 0.72;
    g.font = `700 ${fs}px ${FONT}`;
    const tw = g.measureText(guide).width;
    if (tw > w * 0.86) {
      fs *= (w * 0.86) / tw;
      g.font = `700 ${fs}px ${FONT}`;
    }
    const digits = guide.split('');
    const places = PLACES.slice(PLACES.length - digits.length);
    const widths = digits.map((d) => g.measureText(d).width);
    const gap = fs * 0.06;
    let x = (w - (widths.reduce((s, v) => s + v, 0) + gap * (digits.length - 1))) / 2;
    g.textBaseline = 'alphabetic';
    digits.forEach((d, i) => {
      const p = places[i].id;
      g.setLineDash([]);
      g.fillStyle = colorCode ? PLACE[p].tint : '#efeeec';
      g.globalAlpha = 0.85;
      g.fillText(d, x, base);
      g.globalAlpha = 1;
      g.setLineDash([0.1, Math.max(7, fs * 0.05)]);
      g.lineCap = 'round';
      g.lineWidth = Math.max(3, fs * 0.022);
      g.strokeStyle = colorCode ? PLACE[p].color : '#78756f';
      g.globalAlpha = 0.55;
      g.strokeText(d, x, base);
      g.globalAlpha = 1;
      x += widths[i] + gap;
    });
  }, [guide, showGuide, colorCode]);

  const drawInk = useCallback(() => {
    const c = ink.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const { w, h } = size();
    const dpr = window.devicePixelRatio || 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#26477d';
    g.lineWidth = lineW(h);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const s of pads[id].strokes) {
      g.beginPath();
      s.forEach(([px, py], i) => (i ? g.lineTo(px * w, py * h) : g.moveTo(px * w, py * h)));
      if (s.length === 1) g.lineTo(s[0][0] * w + 0.1, s[0][1] * h);
      g.stroke();
    }
  }, [id]);

  // size the canvases to the box (and redraw) whenever it changes
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const { w, h } = size();
      const dpr = window.devicePixelRatio || 1;
      for (const c of [paper.current, ink.current]) {
        if (!c) continue;
        c.width = Math.max(1, Math.round(w * dpr));
        c.height = Math.max(1, Math.round(h * dpr));
      }
      drawPaper();
      drawInk();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [drawPaper, drawInk]);

  useEffect(() => {
    drawPaper();
    // the guide font may arrive late
    document.fonts?.load?.(`700 40px "Google Sans"`).then(drawPaper, () => undefined);
  }, [drawPaper]);

  useEffect(() => {
    drawInk();
  }, [clearKey, drawInk]);

  const pos = (e: React.PointerEvent): Pt => {
    const r = box.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };

  return (
    <div ref={box} className={`pointer-events-auto relative touch-none overflow-hidden ${className}`} style={style}>
      <canvas ref={paper} className="absolute inset-0 h-full w-full" />
      <canvas
        ref={ink}
        aria-label="Papan Tulis Jari: tulis angkanya dengan jarimu"
        className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
        onPointerDown={(e) => {
          if (active.current !== null) return;
          e.stopPropagation();
          (e.target as Element).setPointerCapture(e.pointerId);
          active.current = e.pointerId;
          pads[id].strokes.push([pos(e)]);
          drawInk();
        }}
        onPointerMove={(e) => {
          if (active.current !== e.pointerId) return;
          const s = pads[id].strokes[pads[id].strokes.length - 1];
          const p = pos(e);
          const prev = s[s.length - 1];
          s.push(p);
          const c = ink.current;
          const g = c?.getContext('2d');
          if (!g) return;
          const { w, h } = size();
          g.strokeStyle = '#26477d';
          g.lineWidth = lineW(h);
          g.lineCap = 'round';
          g.lineJoin = 'round';
          g.beginPath();
          g.moveTo(prev[0] * w, prev[1] * h);
          g.lineTo(p[0] * w, p[1] * h);
          g.stroke();
        }}
        onPointerUp={(e) => {
          if (active.current === e.pointerId) active.current = null;
        }}
        onPointerCancel={(e) => {
          if (active.current === e.pointerId) active.current = null;
        }}
      />
    </div>
  );
};
