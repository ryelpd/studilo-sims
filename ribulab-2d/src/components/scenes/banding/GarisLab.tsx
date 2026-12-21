import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MAX, clamp, formatNumber, lineWindow, type LineWindow } from '../../../math/bilangan';
import { stackLevels, tweenWindow } from '../../../math/banding';
import { autoSay } from '../../../math/speech';
import { PIN_COLORS, PIN_TAPES, getBanding, movePin, selectPin, useBanding, type PinS } from '../../../store/bandingStore';
import { useFrame } from '../../canvas/Stage';
import { PlaceNumeral } from '../../kit/cards';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { Axis, SpeakDot, WordsLine, axisX, useDrag } from './common';

/* ============================================================================
 * Sub-Lab 3B — Garis Bilangan zoomable 0–1.000. A small overview strip shows
 * the whole 0…1.000 with a magnifying-glass bracket; the big strip below is
 * that bracket enlarged (Zoom 100 / 10 / 1) and animates smoothly between
 * levels. Pins can be dragged, the line tapped; the zoom follows the selected pin.
 * ========================================================================== */

const OV = { x: 60, y: 92, w: 1160, h: 150, x0: 130, x1: 1150, ly: 158 };
const MAIN = { x: 30, y: 404, w: 1220, h: 372, x0: 112, x1: 1168, ly: 662 };

type Win = { from: number; to: number };
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** The shown window, tweened towards `target` like a magnifying glass. */
function useTweenWindow(target: Win): Win {
  const [win, setWin] = useState<Win>(target);
  const cur = useRef<Win>(target);
  const anim = useRef<{ w0: Win; w1: Win; t: number } | null>(null);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    const c = cur.current;
    if (Math.abs(c.from - target.from) < 1e-6 && Math.abs(c.to - target.to) < 1e-6) return;
    anim.current = { w0: { ...c }, w1: target, t: 0 };
    setRunning(true);
  }, [target.from, target.to]);
  useFrame((dt) => {
    const a = anim.current;
    if (!a) return;
    a.t = Math.min(1, a.t + dt / 0.75);
    const w = a.t >= 1 ? a.w1 : tweenWindow(a.w0, a.w1, ease(a.t));
    cur.current = w;
    setWin(w);
    if (a.t >= 1) {
      anim.current = null;
      setRunning(false);
    }
  }, running);
  return win;
}

const snapFor = (zoom: number) => (zoom === 100 ? 5 : 1);

/** A pin on the big line: a coloured flag on a stem, draggable along the line. */
const PinFlag: React.FC<{ pin: PinS; x: number; lift: number; selected: boolean; win: Win; zoom: number; onDrag: (on: boolean) => void }> = ({ pin, x, lift, selected, win, zoom, onDrag }) => {
  const ly = MAIN.ly;
  const label = formatNumber(pin.v);
  const fw = Math.max(80, label.length * 18 + 30);
  const fy = ly - lift - 24;
  const valueAt = (px: number) => {
    const raw = win.from + ((px - MAIN.x0) / (MAIN.x1 - MAIN.x0)) * (win.to - win.from);
    const s = snapFor(zoom);
    return clamp(Math.max(Math.ceil(win.from), Math.min(Math.floor(win.to), Math.round(raw / s) * s)));
  };
  const drag = useDrag({
    onStart: () => {
      selectPin(pin.id);
      onDrag(true);
    },
    onMove: (p) => movePin(pin.id, valueAt(p.x)),
    onEnd: (_p, moved) => {
      onDrag(false);
      if (moved) autoSay(pinValue(pin.id));
    },
  });
  return (
    <g {...drag.handlers} style={{ cursor: drag.active ? 'grabbing' : 'grab', touchAction: 'none' }}>
      <line x1={x} y1={fy + 44} x2={x} y2={ly - 4} stroke={pin.color} strokeWidth={selected ? 4.5 : 3.5} />
      <circle cx={x} cy={ly} r={selected ? 11 : 9} fill={pin.color} stroke="#fff" strokeWidth={3} />
      {selected && <rect x={x - fw / 2 - 7} y={fy - 7} width={fw + 14} height={58} rx={15} fill="none" stroke={pin.color} strokeOpacity={0.35} strokeWidth={5} />}
      <rect x={x - fw / 2} y={fy} width={fw} height={44} rx={10} fill={pin.color} stroke="#fff" strokeWidth={selected ? 3 : 0} filter="url(#soft-shadow)" />
      <text x={x} y={fy + 23} textAnchor="middle" dominantBaseline="central" fontSize={27} fontWeight={800} fill="#fff" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {label}
      </text>
      {/* generous invisible grab area */}
      <rect x={x - fw / 2 - 8} y={fy - 10} width={fw + 16} height={lift + 40} fill="transparent" />
    </g>
  );
};

/** Latest value of a pin without subscribing (used after a drag ends). */
function pinValue(id: string) {
  return getBanding().pins.find((p) => p.id === id)?.v ?? 0;
}

export const GarisLab: React.FC = () => {
  const pins = useBanding((s) => s.pins);
  const selected = useBanding((s) => s.selected);
  const zoom = useBanding((s) => s.zoom);
  const sel = pins.find((p) => p.id === selected) ?? null;
  const [dragging, setDragging] = useState(false);
  const frozen = useRef<LineWindow | null>(null);
  const target = useMemo<LineWindow>(() => {
    if (dragging && frozen.current && frozen.current.step === zoom) return frozen.current;
    const w = lineWindow(zoom, sel?.v ?? 500);
    frozen.current = w;
    return w;
  }, [zoom, sel?.v, dragging]);
  const win = useTweenWindow(target);

  // tap / scrub the big line → move the selected pin there
  const pick = (px: number) => {
    if (!sel) return;
    const raw = win.from + ((px - MAIN.x0) / (MAIN.x1 - MAIN.x0)) * (win.to - win.from);
    const s = snapFor(zoom);
    const v = clamp(Math.max(target.from, Math.min(target.to, Math.round(raw / s) * s)));
    movePin(sel.id, v);
  };
  const lineDrag = useDrag({
    onStart: () => setDragging(true),
    onMove: (p) => pick(p.x),
    onEnd: (p) => {
      pick(p.x);
      setDragging(false);
      if (sel) autoSay(pinValue(sel.id));
    },
  });
  // tap the overview → move the selected pin (to the nearest 5)
  const ovDrag = useDrag({
    onMove: (p) => sel && movePin(sel.id, clamp(Math.round(((p.x - OV.x0) / (OV.x1 - OV.x0)) * 200) * 5)),
    onEnd: (p) => {
      if (!sel) return;
      movePin(sel.id, clamp(Math.round(((p.x - OV.x0) / (OV.x1 - OV.x0)) * 200) * 5));
      autoSay(pinValue(sel.id));
    },
  });

  const inside = pins.filter((p) => p.v >= win.from - 1e-6 && p.v <= win.to + 1e-6);
  const xs = inside.map((p) => axisX(p.v, win.from, win.to, MAIN.x0, MAIN.x1));
  const levels = stackLevels(xs, 98, 3);
  const leftOut = pins.filter((p) => p.v < win.from - 1e-6).sort((p, q) => q.v - p.v);
  const rightOut = pins.filter((p) => p.v > win.to + 1e-6).sort((p, q) => p.v - q.v);

  // overview
  const ox = (v: number) => axisX(v, 0, MAX, OV.x0, OV.x1);
  const bx0 = ox(Math.max(0, win.from)) - 6;
  const bx1 = ox(Math.min(MAX, win.to)) + 6;
  const ovXs = pins.map((p) => ox(p.v));

  const sorted = [...pins].sort((p, q) => p.v - q.v);
  const zoomText = `Zoom ${zoom}: ${formatNumber(target.from)} sampai ${formatNumber(target.to)}, loncat ${zoom}`;

  return (
    <g>
      <HandTitle x={46} y={42} text="Garis Bilangan 0–1.000" size={34} />
      <Pencil x={1236} y={44} anchor="end" size={24}>
        Kaca pembesar menunjukkan bagian yang diperbesar
      </Pencil>

      {/* overview strip: the whole 0…1.000 */}
      <PaperSlip x={OV.x} y={OV.y} w={OV.w} h={OV.h} tape={TAPES.biru} tapeAt="sides" seed={4}>
        <rect x={bx0} y={OV.ly - 36} width={Math.max(14, bx1 - bx0)} height={72} rx={12} fill="var(--mod)" fillOpacity={0.12} stroke="var(--mod)" strokeWidth={4} />
        <Axis x0={OV.x0} x1={OV.x1} y={OV.ly} from={0} to={MAX} size={0.8} />
        {/* every pin as a coloured dot; only the selected one carries its number here */}
        {pins.map((p, i) => {
          const x = ovXs[i];
          const isSel = p.id === selected;
          return (
            <g key={p.id} pointerEvents="none">
              <line x1={x} y1={OV.ly - (isSel ? 30 : 16)} x2={x} y2={OV.ly} stroke={p.color} strokeWidth={isSel ? 3 : 2.5} />
              <circle cx={x} cy={OV.ly} r={isSel ? 8 : 6.5} fill={p.color} stroke="#fff" strokeWidth={2} />
              {isSel && (
                <g>
                  <rect x={x - 30} y={OV.ly - 58} width={60} height={28} rx={7} fill={p.color} />
                  <text x={x} y={OV.ly - 43} textAnchor="middle" dominantBaseline="central" fontSize={19} fontWeight={800} fill="#fff" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(p.v)}
                  </text>
                </g>
              )}
            </g>
          );
        })}
        <Magnifier x={Math.max(OV.x + 26, bx0 - 26)} y={OV.ly - 40} />
        <rect x={OV.x0 - 20} y={OV.ly - 40} width={OV.x1 - OV.x0 + 40} height={80} fill="transparent" style={{ cursor: 'pointer' }} {...ovDrag.handlers} />
      </PaperSlip>

      {/* the bracket, enlarged: a glass funnel down to the big strip */}
      <path d={`M ${bx0} ${OV.ly + 36} L ${bx1} ${OV.ly + 36} L ${MAIN.x1 + 34} ${MAIN.y + 6} L ${MAIN.x0 - 34} ${MAIN.y + 6} Z`} fill="var(--mod)" fillOpacity={0.08} pointerEvents="none" />
      <path d={`M ${bx0} ${OV.ly + 36} L ${MAIN.x0 - 34} ${MAIN.y + 6} M ${bx1} ${OV.ly + 36} L ${MAIN.x1 + 34} ${MAIN.y + 6}`} stroke="var(--mod)" strokeOpacity={0.55} strokeWidth={3} strokeDasharray="10 8" fill="none" pointerEvents="none" />

      {/* the big zoomed strip */}
      <PaperSlip x={MAIN.x} y={MAIN.y} w={MAIN.w} h={MAIN.h} tape={TAPES.hijau} tapeAt="corners" seed={12}>
        <Pencil x={MAIN.x + 34} y={MAIN.y + 44} size={27} weight={700} color="#222120">
          {zoomText}
        </Pencil>
        <Pencil x={MAIN.x + MAIN.w - 30} y={MAIN.y + 44} anchor="end" size={21} color="#6b6760">
          ketuk garis atau geser pin
        </Pencil>
        <Axis x0={MAIN.x0} x1={MAIN.x1} y={MAIN.ly} from={win.from} to={win.to} size={1.15} />
        <rect x={MAIN.x0 - 24} y={MAIN.ly - 46} width={MAIN.x1 - MAIN.x0 + 48} height={110} fill="transparent" style={{ cursor: 'crosshair' }} {...lineDrag.handlers} />
        {/* higher flags first so lower flags sit in front of their stems; the selected one on top */}
        {inside
          .map((p, i) => ({ p, i }))
          .sort((m, q) => (m.p.id === selected ? 1 : q.p.id === selected ? -1 : levels[q.i] - levels[m.i]))
          .map(({ p, i }) => (
            <PinFlag key={p.id} pin={p} x={xs[i]} lift={80 + levels[i] * 58} selected={p.id === selected} win={target} zoom={zoom} onDrag={setDragging} />
          ))}
        {leftOut.map((p, k) => (
          <OutFlag key={p.id} pin={p} side="left" k={k} selected={p.id === selected} />
        ))}
        {rightOut.map((p, k) => (
          <OutFlag key={p.id} pin={p} side="right" k={k} selected={p.id === selected} />
        ))}
      </PaperSlip>

      {/* left → right gets bigger */}
      <PaperSlip x={30} y={808} w={770} h={182} tape={TAPES.kuning} seed={30} tilt={-0.4}>
        <Pencil x={62} y={850} size={26} weight={700} color="#222120">
          Dari kiri ke kanan, bilangan makin besar
        </Pencil>
        {sorted.map((p, i) => {
          const cw = 104;
          const gap = 40;
          const total = sorted.length * cw + (sorted.length - 1) * gap;
          const x = 415 - total / 2 + i * (cw + gap);
          const prev = sorted[i - 1];
          return (
            <g key={p.id} style={{ cursor: 'pointer' }} onClick={() => selectPin(p.id)}>
              {prev && (
                <text x={x - gap / 2} y={922} textAnchor="middle" dominantBaseline="central" fontSize={34} fontWeight={800} fill="#45433f">
                  {prev.v === p.v ? '=' : '<'}
                </text>
              )}
              <rect x={x} y={898} width={cw} height={48} rx={10} fill={p.color} stroke="#fff" strokeWidth={p.id === selected ? 3 : 0} filter="url(#soft-shadow)" />
              <text x={x + cw / 2} y={923} textAnchor="middle" dominantBaseline="central" fontSize={27} fontWeight={800} fill="#fff" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(p.v)}
              </text>
            </g>
          );
        })}
        <path d="M 120 968 H 700" stroke="#45433f" strokeWidth={2.5} strokeDasharray="2 7" strokeLinecap="round" />
        <path d="M 712 968 l -14 -7 v 14 Z" fill="#45433f" />
      </PaperSlip>

      {/* the selected pin */}
      {sel && <SelectedCard pin={sel} />}
    </g>
  );
};

const SelectedCard: React.FC<{ pin: PinS }> = ({ pin }) => {
  const x = 830;
  const y = 808;
  const w = 420;
  const tape = PIN_TAPES[PIN_COLORS.indexOf(pin.color)] ?? TAPES.kuning;
  const size = 66;
  const digits = pin.v >= 1000 ? 4 : String(pin.v).length;
  const nw = digits * size * 0.62 + (pin.v >= 1000 ? size * 0.24 : 0);
  const lo = Math.floor(pin.v / 100) * 100;
  return (
    <PaperSlip x={x} y={y} w={w} h={182} tape={tape} seed={41} tilt={0.5}>
      <Pencil x={x + 28} y={y + 40} size={22} weight={700} color={pin.color}>
        Pin terpilih
      </Pencil>
      <SpeakDot x={x + w - 36} y={y + 38} n={pin.v} r={22} />
      <PlaceNumeral n={pin.v} right={x + 32 + nw} y={y + 98} size={size} />
      <Pencil x={x + 64 + nw} y={y + 74} size={21}>
        sebelum: {pin.v > 0 ? formatNumber(pin.v - 1) : '–'}
      </Pencil>
      <Pencil x={x + 64 + nw} y={y + 101} size={21}>
        sesudah: {pin.v < MAX ? formatNumber(pin.v + 1) : '–'}
      </Pencil>
      {pin.v < MAX && pin.v % 100 !== 0 && (
        <Pencil x={x + 64 + nw} y={y + 128} size={19} color="#6b6760">
          {`di antara ${formatNumber(lo)} dan ${formatNumber(lo + 100)}`}
        </Pencil>
      )}
      <WordsLine n={pin.v} x={x + w / 2} y={y + 160} size={21} />
    </PaperSlip>
  );
};

/** A pin outside the zoomed part: a small flag pointing off the line. */
const OutFlag: React.FC<{ pin: PinS; side: 'left' | 'right'; k: number; selected: boolean }> = ({ pin, side, k, selected }) => {
  const y = MAIN.ly - 70 - k * 46;
  const cx = side === 'left' ? 76 : 1204;
  const label = formatNumber(pin.v);
  const w = label.length * 15 + 38;
  return (
    <g style={{ cursor: 'pointer' }} onClick={() => selectPin(pin.id)} onPointerDown={(e) => e.stopPropagation()}>
      <rect x={cx - w / 2} y={y - 18} width={w} height={36} rx={9} fill="#fff" stroke={pin.color} strokeWidth={selected ? 3.5 : 2.5} />
      <path d={side === 'left' ? `M ${cx - w / 2 + 8} ${y} l 10 -7 v 14 Z` : `M ${cx + w / 2 - 8} ${y} l -10 -7 v 14 Z`} fill={pin.color} />
      <text x={cx + (side === 'left' ? 7 : -7)} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={22} fontWeight={800} fill={pin.color} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {label}
      </text>
    </g>
  );
};

const Magnifier: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`} pointerEvents="none">
    <line x1={10} y1={10} x2={22} y2={22} stroke="#5b4630" strokeWidth={7} strokeLinecap="round" />
    <circle r={15} fill="#e0f2fe" fillOpacity={0.85} stroke="var(--mod)" strokeWidth={4.5} />
    <path d="M -7 -4 a 8 8 0 0 1 6 -5" stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" />
  </g>
);
