import React, { useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import { scatter } from '../../../math/papan';
import type { BendaId } from '../../../store/uiStore';
import { FLIGHT_MS, useFx, type Flight, type TableAnim } from '../../../store/papanStore';
import { BendaItem, Sticker, stickerHref } from '../../kit/benda';
import { HEAP_ASPECT, bundlePlace, formation, gatherPlace, heapPlace, ratusPlace, slotPlace, uHeap, uMat, type Placed } from './layout';
import type { Table } from '../../../math/papan';
import { Star, clamp01, ease, easeOut, lerp } from './parts';

/* ============================================================================
 * Movements of Sub-Lab 1A, drawn above the table (requestAnimationFrame):
 *  hitung  a tapped object hops from the heap to its place in the rows;
 *  ikat    10 loose objects gather at the seam, the rubber band / pouch /
 *          card / rod forms round them, and the bundle hops into the tray;
 *  lepas   the bundle hops back, opens, and its 10 objects spread to the rows;
 *  ratus   10 bundles gather into 1 ratusan (gentle celebration);
 *  pisah   the ratusan opens into 10 bundles again.
 * ========================================================================== */

/** One loose object with its centre at (cx, cy), drawn at unit size u, rotated. */
export const Obj: React.FC<{ benda: BendaId; cx: number; cy: number; u: number; rot?: number; seed?: number; opacity?: number; scale?: number }> = ({ benda, cx, cy, u, rot = 0, seed = 0, opacity = 1, scale = 1 }) => {
  const uu = u * scale;
  const fw = benda === 'stik' ? 0.8 * uu : uu;
  const fh = benda === 'stik' ? 3.1 * uu : benda === 'blok' ? 1.686 * uu : uu;
  return (
    <g transform={rot ? `rotate(${rot} ${cx} ${cy})` : undefined} opacity={opacity} pointerEvents="none">
      <BendaItem benda={benda} kind="satuan" x={cx - fw / 2} y={cy - fh / 2} u={uu} seed={benda === 'stik' ? 4 : seed} />
    </g>
  );
};

const centre = (p: Placed): [number, number] => [p.x + p.w / 2, p.y + p.h / 2];

const Flash: React.FC<{ cx: number; cy: number; k: number; gold?: boolean }> = ({ cx, cy, k, gold }) => (
  <g pointerEvents="none">
    <circle cx={cx} cy={cy} r={30 + k * (gold ? 200 : 120)} fill="url(#pp-burst)" opacity={(1 - k) * 0.9} />
    <circle cx={cx} cy={cy} r={20 + k * (gold ? 170 : 100)} fill="none" stroke={gold ? '#f59e0b' : '#ffffff'} strokeWidth={5 * (1 - k) + 1} opacity={1 - k} />
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const d = 40 + k * (gold ? 160 : 90);
      return <Star key={i} cx={cx + Math.cos(a) * d} cy={cy + Math.sin(a) * d} r={(gold ? 16 : 11) * (1 - k * 0.6)} fill={gold ? '#f59e0b' : '#fde68a'} opacity={1 - k} />;
    })}
  </g>
);

const Bundle: React.FC<{ benda: BendaId; p: Placed; cx: number; cy: number; s?: number; o?: number; kind?: 'puluhan' | 'ratusan' }> = ({ benda, p, cx, cy, s = 1, o = 1, kind = 'puluhan' }) => (
  <g opacity={o} transform={`translate(${cx} ${cy}) scale(${s}) translate(${-p.w / 2} ${-p.h / 2})`} pointerEvents="none">
    <BendaItem benda={benda} kind={kind} x={0} y={0} u={p.u} seed={3} />
  </g>
);

/** The container that forms round the gathering objects (behind them). */
const Container: React.FC<{ benda: BendaId; g: Placed; k: number }> = ({ benda, g, k }) => {
  if (k <= 0) return null;
  if (benda === 'kelereng') return <Sticker id="kantong" x={g.x} y={g.y} w={g.w} h={g.h} opacity={k} />;
  if (benda === 'kancing') return <Sticker id="kartu" x={g.x} y={g.y} w={g.w} h={g.h} opacity={k} />;
  return null;
};

function flightFrame(f: Flight, benda: BendaId, now: number, t: Table) {
  const k = clamp01((now - f.t0) / FLIGHT_MS);
  const e = ease(k);
  const to = centre(slotPlace(benda, f.idx, t.total));
  const s = lerp(uHeap(benda, t.slots) / uMat(benda, t.total), 1, e);
  return { cx: lerp(f.from[0], to[0], e), cy: lerp(f.from[1], to[1], e) - Math.sin(Math.PI * k) * 70, s };
}

function ikatFrame(a: Extract<TableAnim, { kind: 'ikat' }>, benda: BendaId, tau: number): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const g = gatherPlace(benda);
  const [gx, gy] = centre(g);
  const sp = scatter(a.before.seed, a.before.slots, HEAP_ASPECT);
  const sources: Array<{ c: [number, number]; u: number; rot: number; seed: number }> = [
    ...a.fromCounted.map((i) => ({ c: centre(slotPlace(benda, i, a.before.total)), u: uMat(benda, a.before.total), rot: 0, seed: i })),
    ...a.fromHeap.map((id) => {
      const p = heapPlace(benda, sp[id], a.before.slots);
      return { c: centre(p), u: p.u, rot: p.rot, seed: id };
    }),
  ];
  const fu = g.u;
  // phase A: gather into the formation (0 … 0.5)
  if (tau < 0.6) {
    out.push(<Container key="ct" benda={benda} g={g} k={clamp01((tau - 0.12) / 0.2)} />);
    sources.forEach((s, j) => {
      const f = formation(benda, g, j);
      const k = ease((tau - j * 0.022) / 0.3);
      let cx = lerp(s.c[0], f.x + f.w / 2, k);
      let cy = lerp(s.c[1], f.y + f.h / 2, k) - Math.sin(Math.PI * k) * 60;
      let u = lerp(s.u, benda === 'stik' || benda === 'blok' ? fu : f.w, k);
      let o = 1;
      if (benda === 'kelereng' && tau > 0.42) {
        // drop into the pouch
        const q = easeOut((tau - 0.42) / 0.12);
        cx = lerp(cx, gx, q * 0.5);
        cy = lerp(cy, g.y + g.h * 0.3, q);
        u *= 1 - q * 0.5;
        o = 1 - q;
      }
      if (tau > 0.5) o = Math.min(o, 1 - (tau - 0.5) / 0.1);
      out.push(<Obj key={`o${j}`} benda={benda} cx={cx} cy={cy} u={u} rot={lerp(s.rot, 0, k)} seed={s.seed} opacity={o} />);
    });
    // the rubber band snaps round the sticks
    if (benda === 'stik' && tau > 0.38) {
      const q = easeOut((tau - 0.38) / 0.14);
      const w1 = g.w + 0.3 * fu;
      const h1 = 0.62 * fu;
      const bw = lerp(w1 * 1.9, w1, q);
      const bh = lerp(h1 * 1.6, h1, q);
      const bcy = g.y + 3.1 * fu * 0.44 + h1 / 2;
      out.push(<image key="karet" href={stickerHref('karet')} x={gx - bw / 2} y={bcy - bh / 2} width={bw} height={bh} preserveAspectRatio="none" opacity={Math.min(q * 2, tau > 0.5 ? 1 - (tau - 0.5) / 0.1 : 1)} />);
    }
  }
  // phase B: the bundle appears with a flash
  if (tau >= 0.46 && tau < 0.7) out.push(<Flash key="fl" cx={gx} cy={gy} k={(tau - 0.46) / 0.24} />);
  if (tau >= 0.48) {
    const f = ease((tau - 0.62) / 0.36);
    const to = centre(bundlePlace(benda, a.slot));
    const s = tau < 0.6 ? 1.12 - 0.12 * ease((tau - 0.48) / 0.12) : 1 + Math.sin(Math.PI * f) * 0.06;
    const dest = bundlePlace(benda, a.slot);
    const sc = s * lerp(1, dest.w / g.w, f);
    out.push(<Bundle key="b" benda={benda} p={g} cx={lerp(gx, to[0], f)} cy={lerp(gy, to[1], f) - Math.sin(Math.PI * f) * 80} s={sc} o={clamp01((tau - 0.48) / 0.08)} />);
  }
  return out;
}

function lepasFrame(a: Extract<TableAnim, { kind: 'lepas' }>, benda: BendaId, tau: number, total: number): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const g = gatherPlace(benda);
  const [gx, gy] = centre(g);
  const from = centre(bundlePlace(benda, a.slot));
  if (tau < 0.42) {
    const f = ease(tau / 0.3);
    out.push(<Bundle key="b" benda={benda} p={g} cx={lerp(from[0], gx, f)} cy={lerp(from[1], gy, f) - Math.sin(Math.PI * f) * 70} o={tau < 0.32 ? 1 : 1 - (tau - 0.32) / 0.1} />);
  }
  if (tau >= 0.3 && tau < 0.52) out.push(<Flash key="fl" cx={gx} cy={gy} k={(tau - 0.3) / 0.22} />);
  if (tau >= 0.32) {
    for (let j = 0; j < 10; j++) {
      const f0 = formation(benda, g, j);
      const to = centre(slotPlace(benda, j, total));
      const k = ease((tau - 0.4 - j * 0.03) / 0.36);
      const u0 = benda === 'stik' || benda === 'blok' ? g.u : f0.w;
      out.push(<Obj key={`o${j}`} benda={benda} cx={lerp(f0.x + f0.w / 2, to[0], k)} cy={lerp(f0.y + f0.h / 2, to[1], k) - Math.sin(Math.PI * k) * 50} u={lerp(u0, uMat(benda, total), k)} seed={j} opacity={clamp01((tau - 0.32) / 0.08)} />);
    }
  }
  return out;
}

function ratusFrame(benda: BendaId, tau: number, reverse: boolean): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const r = ratusPlace(benda);
  const [rx, ry] = centre(r);
  const one = bundlePlace(benda, 0);
  // bundles: slots → centre (ratus) or centre → slots (pisah)
  const kB = reverse ? 1 - ease((tau - 0.2) / 0.7) : ease(tau / 0.45);
  const showB = reverse ? tau >= 0.2 : tau < 0.55;
  if (showB) {
    for (let i = 0; i < 10; i++) {
      const c = centre(bundlePlace(benda, i));
      const k = clamp01(kB + (reverse ? 0 : -i * 0.012));
      out.push(<Bundle key={`b${i}`} benda={benda} p={one} cx={lerp(c[0], rx, k)} cy={lerp(c[1], ry, k) - Math.sin(Math.PI * k) * 50} s={1 - k * 0.35} o={reverse ? clamp01((tau - 0.2) / 0.1) : tau < 0.45 ? 1 : 1 - (tau - 0.45) / 0.1} />);
    }
  }
  const fk = reverse ? tau / 0.3 : (tau - 0.4) / 0.3;
  if (fk > 0 && fk < 1) out.push(<Flash key="fl" cx={rx} cy={ry} k={fk} gold={!reverse} />);
  if (!reverse && tau >= 0.46) {
    const k = ease((tau - 0.46) / 0.2);
    out.push(<Bundle key="r" benda={benda} p={r} kind="ratusan" cx={rx} cy={ry} s={lerp(1.18, 1, k)} o={clamp01((tau - 0.46) / 0.1)} />);
  }
  if (reverse && tau < 0.3) out.push(<Bundle key="r" benda={benda} p={r} kind="ratusan" cx={rx} cy={ry} s={1 + tau * 0.4} o={1 - tau / 0.3} />);
  return out;
}

export const IkatFx: React.FC<{ benda: BendaId; t: Table }> = ({ benda, t }) => {
  const flights = useFx((s) => s.flights);
  const anim = useFx((s) => s.anim);
  const [, setT] = useState(0);
  const running = flights.length > 0 || !!anim;
  useFrame(() => setT((v) => v + 1), running);
  if (!running) return null;
  const now = performance.now();
  const nodes: React.ReactNode[] = [];
  if (anim) {
    const tau = clamp01((now - anim.t0) / anim.dur);
    if (anim.kind === 'ikat') nodes.push(...ikatFrame(anim, benda, tau));
    else if (anim.kind === 'lepas') nodes.push(...lepasFrame(anim, benda, tau, t.total));
    else nodes.push(...ratusFrame(benda, tau, anim.kind === 'pisah'));
  }
  flights.forEach((f) => {
    const p = flightFrame(f, benda, now, t);
    nodes.push(<Obj key={`f${f.key}`} benda={benda} cx={p.cx} cy={p.cy} u={uMat(benda, t.total) * p.s} seed={f.idx} />);
  });
  return <g pointerEvents="none">{nodes}</g>;
};
