import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useStage } from '../../canvas/Stage';
import { Sticker } from '../../kit/sticker';
import { PaperSlip, Pencil } from '../../kit/paper';
import { MAX, SYM } from '../../../math/hitung';
import { HOP_H, WORLD, countTrail, hopPoint, jumpSentence, nearestStone, stonePos } from '../../../math/lompat';
import { landed, lompatStore, plusOne, setStart, useLompat } from '../../../store/lompatStore';
import { HOP_C, INK, START_C, SentenceSlip, TitleSlip, type Piece } from './parts';

/* ============================================================================
 * 2A Lintasan Batu 0–10 (counting on): a pond on the table with eleven river
 * stones, each with a big number tag. The frog stands on the start stone and
 * hops one stone per +1 along a dashed "+1" arc, counting on aloud. Tap a
 * stone (or drag the frog) to choose the start; tap the frog for +1.
 * ========================================================================== */

const STONE = 120; // stone sticker width
const FROG = 150;
/** feet of the frog above a stone centre */
const FEET = -26;
const HOP_SPEED = 1.2; // hops per second

const stoneTop = (i: number) => {
  const p = stonePos(i);
  return { x: p.x, y: p.y + FEET };
};

/** Dashed "+1" arc from stone a to stone b, drawn up to progress t. */
const HopArrow: React.FC<{
  a: number;
  b: number;
  t?: number;
  n: number;
  part: 'line' | 'label';
}> = ({ a, b, t = 1, n, part }) => {
  const pa = stonePos(a);
  const pb = stonePos(b);
  const x0 = pa.x + 10;
  const y0 = pa.y - 44;
  const x1 = pb.x - 10;
  const y1 = pb.y - 44;
  const cx = (x0 + x1) / 2;
  const cy = Math.min(y0, y1) - 150;
  const pt = (u: number) => ({
    x: (1 - u) * (1 - u) * x0 + 2 * u * (1 - u) * cx + u * u * x1,
    y: (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * cy + u * u * y1,
  });
  const steps = 18;
  const pts: string[] = [];
  for (let k = 0; k <= steps * t; k++) {
    const p = pt(k / steps);
    pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
  }
  const end = pt(t);
  const prev = pt(Math.max(0, t - 0.08));
  const ang = (Math.atan2(end.y - prev.y, end.x - prev.x) * 180) / Math.PI;
  const top = pt(0.5);
  if (part === 'label')
    return t > 0.45 ? (
      <g transform={`translate(${top.x} ${top.y - 34})`} pointerEvents="none">
        <rect x={-36} y={-25} width={72} height={50} rx={13} fill="#ffffff" stroke={HOP_C} strokeWidth={3.5} />
        <text textAnchor="middle" dominantBaseline="central" y={1} fontSize={32} fontWeight={800} fill={HOP_C}>
          +1
        </text>
        <text textAnchor="middle" x={0} y={-38} fontSize={28} fontWeight={700} fill="#15803d" style={{ fontFamily: 'var(--font-hand)' }}>
          {n}
        </text>
      </g>
    ) : null;
  return (
    <g pointerEvents="none">
      <polyline points={pts.join(' ')} fill="none" stroke="#ffffff" strokeWidth={13} strokeLinecap="round" opacity={0.75} />
      <polyline points={pts.join(' ')} fill="none" stroke={HOP_C} strokeWidth={6.5} strokeDasharray="14 10" strokeLinecap="round" />
      {t > 0.15 && (
        <path d="M -16 -11 L 4 0 L -16 11" transform={`translate(${end.x} ${end.y}) rotate(${ang})`} fill="none" stroke={HOP_C} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
      )}
    </g>
  );
};

/** Soft water shape following the stones, with a light rim and wave strokes. */
const Water: React.FC = () => {
  const d = useMemo(() => {
    const top: string[] = [];
    const bot: string[] = [];
    const R = 158;
    for (let k = 0; k <= 40; k++) {
      const u = k / 40;
      const p = stonePos(-0.2 + u * (MAX + 0.4));
      const wob = Math.sin(u * 17) * 9;
      top.push(`${p.x.toFixed(1)},${(p.y - R - 6 + wob).toFixed(1)}`);
      bot.push(`${p.x.toFixed(1)},${(p.y + R - 6 - wob).toFixed(1)}`);
    }
    bot.reverse();
    const r = (pts: string[], i: number) => pts[i].split(',').map(Number);
    const [bx, by] = r(bot, 0);
    const [tx, ty] = r(top, 0);
    const re = Math.abs(by - r(top, 40)[1]) / 2;
    const rs = Math.abs(ty - r(bot, 40)[1]) / 2;
    return `M ${top.join(' L ')} A ${re} ${re} 0 0 1 ${bx} ${by} L ${bot.join(' L ')} A ${rs} ${rs} 0 0 1 ${tx} ${ty} Z`;
  }, []);
  return (
    <g pointerEvents="none">
      <defs>
        <linearGradient id="pond-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c7ecfb" />
          <stop offset="0.55" stopColor="#95d4f0" />
          <stop offset="1" stopColor="#6fbde3" />
        </linearGradient>
      </defs>
      <path d={d} fill="#3b2a14" opacity={0.14} transform="translate(0 14)" style={{ filter: 'blur(10px)' }} />
      <path d={d} fill="#f8fafc" stroke="#f8fafc" strokeWidth={30} strokeLinejoin="round" />
      <path d={d} fill="url(#pond-water)" stroke="#e0f2fe" strokeWidth={8} strokeLinejoin="round" />
      {[0.5, 2.6, 4.4, 6.5, 8.3, 9.6].map((i, k) => {
        const p = stonePos(i);
        const y = p.y + (k % 2 ? 106 : -118);
        return <path key={k} d={`M ${p.x - 44} ${y} q 11 -9 22 0 t 22 0 t 22 0`} fill="none" stroke="#ffffff" strokeWidth={4} strokeLinecap="round" opacity={0.6} />;
      })}
    </g>
  );
};

export const Pond: React.FC = () => {
  const start = useLompat((s) => s.start);
  const hops = useLompat((s) => s.hops);
  const queue = useLompat((s) => s.queue);
  const bump = useLompat((s) => s.bump);
  const map = useStage();

  const anim = useRef<{ from: number; to: number; t: number } | null>(null);
  const land = useRef<{ at: number; idx: number } | null>(null);
  const wobble = useRef(0);
  const drag = useRef<{
    id: number;
    x0: number;
    y0: number;
    moved: boolean;
  } | null>(null);
  const [dragAt, setDragAt] = useState<{ x: number; y: number } | null>(null);
  const [, force] = useState(0);

  // the +1 at ten: the frog does a soft little bounce in place
  const firstBump = useRef(bump);
  useEffect(() => {
    if (bump !== firstBump.current) wobble.current = performance.now();
  }, [bump]);

  // jumps restart from scratch when the start changes or the frog is sent back
  useEffect(() => {
    if (hops === 0 && queue === 0) anim.current = null;
  }, [hops, queue, start]);

  useFrame((dt) => {
    const s = lompatStore.get();
    let changed = false;
    if (!anim.current && s.queue > 0 && !drag.current?.moved) {
      const from = s.start + s.hops;
      if (from >= MAX) lompatStore.set({ queue: 0 });
      else anim.current = { from, to: from + 1, t: 0 };
    }
    if (anim.current && (s.queue === 0 || anim.current.from !== s.start + s.hops)) anim.current = null; // sent back (Mulai Lagi / new start)
    if (anim.current) {
      anim.current.t += dt * (s.queue > 3 ? HOP_SPEED * 1.4 : HOP_SPEED);
      if (anim.current.t >= 1) {
        land.current = { at: performance.now(), idx: anim.current.to };
        anim.current = null;
        landed();
      }
      changed = true;
    }
    const now = performance.now();
    if (land.current && now - land.current.at < 900) changed = true;
    if (now - wobble.current < 700) changed = true;
    if (changed) force((n) => (n + 1) % 1e6);
  });

  const pos = start + hops;
  const now = performance.now();

  // frog placement: feet point, scale (squash / stretch), rotation, sprite
  let feet = stoneTop(pos);
  let sx = 1;
  let sy = 1;
  let rot = 0;
  let flying = false;
  let lift = 0;
  const a = anim.current;
  if (dragAt) {
    feet = { x: dragAt.x, y: dragAt.y + 40 };
    flying = true;
    rot = -6;
  } else if (a) {
    const t = a.t;
    const p = hopPoint(a.from, a.to, t);
    feet = { x: p.x, y: p.y + FEET };
    lift = 4 * HOP_H * t * (1 - t);
    if (t < 0.1) {
      const k = t / 0.1;
      sy = 1 - 0.16 * Math.sin(k * Math.PI);
      sx = 1 + 0.1 * Math.sin(k * Math.PI);
    } else {
      flying = t < 0.94;
      sy = 1 + 0.08 * Math.sin(((t - 0.1) / 0.9) * Math.PI);
      sx = 1 - 0.05 * Math.sin(((t - 0.1) / 0.9) * Math.PI);
      rot = -18 * (1 - 2 * t);
    }
  } else if (land.current && now - land.current.at < 320) {
    const k = (now - land.current.at) / 320;
    sy = 1 - 0.18 * Math.sin(k * Math.PI) * (1 - k * 0.3);
    sx = 1 + 0.12 * Math.sin(k * Math.PI) * (1 - k * 0.3);
  }
  if (!a && !dragAt && now - wobble.current < 700) {
    const k = (now - wobble.current) / 700;
    const b = Math.abs(Math.sin(k * Math.PI * 2)) * (1 - k);
    feet = { x: feet.x, y: feet.y - b * 34 };
    lift = b * 34;
  }

  const sentence = jumpSentence(start, hops);
  const trail = countTrail(start, hops);
  const pieces: Piece[] =
    hops > 0
      ? [
          { text: String(start), color: START_C },
          { text: SYM.plus, color: HOP_C },
          { text: String(hops), color: HOP_C },
          { text: SYM.eq, color: INK },
          { text: String(pos), color: INK },
        ]
      : [{ text: String(start), color: START_C }];

  const toWorld = (e: React.PointerEvent) => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const r = svg.getBoundingClientRect();
    const [x, y] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    return { x, y };
  };

  const frogHandlers = {
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      const p = toWorld(e);
      drag.current = { id: e.pointerId, x0: p.x, y0: p.y, moved: false };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const p = toWorld(e);
      if (!d.moved && Math.hypot(p.x - d.x0, p.y - d.y0) > 14 && !anim.current && lompatStore.get().queue === 0) d.moved = true;
      if (d.moved) setDragAt(p);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      drag.current = null;
      if (d.moved) {
        const p = toWorld(e);
        const i = nearestStone(p.x, p.y + 60, 170);
        setDragAt(null);
        if (i !== null) setStart(i);
      } else plusOne();
    },
    onPointerCancel: () => {
      drag.current = null;
      setDragAt(null);
    },
  };

  const frogW = FROG * sx;
  const frogId = flying ? 'katak_lompat' : 'katak_diam';
  const frogH = flying ? FROG * 0.83 : FROG * 0.98;
  const ripple = land.current && now - land.current.at < 900 ? { idx: land.current.idx, k: (now - land.current.at) / 900 } : null;

  // shadow under the frog on the water / stone
  const shadowY = a ? hopPoint(a.from, a.to, a.t, 0).y + FEET + 4 : feet.y + lift + 4;

  return (
    <g>
      <TitleSlip text="Katak Lompat Maju" sub="mulai dari batu, lalu +1" />
      <SentenceSlip
        pieces={pieces}
        spoken={sentence.spoken}
        under={
          hops === 0 ? (
            <text x={941} y={198} textAnchor="middle" dominantBaseline="middle" fontSize={38} fontWeight={700} fill="#57534e" style={{ fontFamily: 'var(--font-hand)' }}>
              katak di batu {start} · tekan +1 untuk melompat
            </text>
          ) : (
            <text x={941} y={198} textAnchor="middle" dominantBaseline="middle" fontSize={40} fontWeight={700} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {trail.map((n, i) => (
                <tspan key={i} fill={i === 0 ? START_C : HOP_C}>
                  {(i ? '  →  ' : '') + n}
                </tspan>
              ))}
            </text>
          )
        }
      />

      <Water />
      {/* decoration: lily pads and a reed corner */}
      <Sticker id="daun_teratai" cx={stonePos(1.5).x} cy={stonePos(1.5).y + 112} size={92} rot={-12} shadow={false} pointerEvents="none" />
      <Sticker id="daun_teratai" cx={stonePos(7.4).x} cy={stonePos(7.4).y - 128} size={78} rot={18} shadow={false} pointerEvents="none" />
      <Sticker id="daun_teratai" cx={stonePos(9.4).x} cy={stonePos(9.4).y + 118} size={70} rot={40} shadow={false} pointerEvents="none" />

      {/* stones with number tags (tap = start here) */}
      {Array.from({ length: MAX + 1 }, (_, i) => {
        const p = stonePos(i);
        const isStart = i === start;
        const visited = i > start && i <= pos;
        const here = i === pos;
        const rip = ripple && ripple.idx === i ? ripple.k : null;
        const tagFill = isStart ? START_C : visited ? HOP_C : '#ffffff';
        const tagInk = isStart || visited ? '#ffffff' : INK;
        return (
          <g key={i} style={{ cursor: 'pointer' }} onPointerUp={() => setStart(i)} role="button" aria-label={`Mulai di batu ${i}`}>
            <rect x={p.x - 62} y={p.y - 70} width={124} height={200} fill="transparent" />
            {rip !== null && (
              <>
                <ellipse cx={p.x} cy={p.y + 18} rx={60 + rip * 70} ry={16 + rip * 20} fill="none" stroke="#ffffff" strokeWidth={5 * (1 - rip)} opacity={1 - rip} />
                <ellipse cx={p.x} cy={p.y + 18} rx={40 + rip * 46} ry={10 + rip * 13} fill="none" stroke="#e0f2fe" strokeWidth={4 * (1 - rip)} opacity={1 - rip} />
              </>
            )}
            <Sticker id="batu_sungai" cx={p.x} cy={p.y} size={STONE} rot={(i % 3) * 4 - 4} />
            {/* number tag */}
            <g transform={`translate(${p.x} ${p.y + 84}) rotate(${(i % 2 ? 2 : -2) + (here ? 0 : 0)})`}>
              <rect
                x={-41}
                y={-36}
                width={82}
                height={74}
                rx={12}
                fill={tagFill}
                stroke={here ? INK : '#141413'}
                strokeOpacity={here ? 0.9 : 0.12}
                strokeWidth={here ? 4 : 1.5}
                filter="url(#soft-shadow)"
              />
              <text textAnchor="middle" dominantBaseline="central" fontSize={54} fontWeight={800} fill={tagInk} style={{ fontVariantNumeric: 'tabular-nums' }}>
                {i}
              </text>
            </g>
          </g>
        );
      })}

      {/* hop arrows (stay visible) */}
      {Array.from({ length: hops }, (_, k) => (
        <HopArrow key={k} a={start + k} b={start + k + 1} n={k + 1} part="line" />
      ))}
      {a && <HopArrow a={a.from} b={a.to} t={Math.min(1, a.t * 1.15)} n={hops + 1} part="line" />}

      {/* frog shadow + frog */}
      <ellipse
        cx={feet.x}
        cy={shadowY}
        rx={54 * (1 - Math.min(0.5, lift / 300))}
        ry={12}
        fill="#0c4a6e"
        opacity={0.22 - Math.min(0.12, lift / 1000)}
        style={{ filter: 'blur(4px)' }}
        pointerEvents="none"
      />
      <g
        transform={`translate(${feet.x} ${feet.y}) rotate(${rot}) scale(${sx} ${sy})`}
        style={{ cursor: dragAt ? 'grabbing' : 'grab', touchAction: 'none' }}
        {...frogHandlers}
        role="button"
        aria-label="Katak: ketuk untuk +1, seret untuk pindah batu"
      >
        <rect x={-FROG / 2 - 10} y={-FROG - 10} width={FROG + 20} height={FROG + 20} fill="transparent" />
        <Sticker id={frogId} cx={0} cy={-frogH / 2} size={frogW / sx} shadow={false} />
      </g>

      {/* "+1" labels above everything but the flying frog */}
      {Array.from({ length: hops }, (_, k) => (
        <HopArrow key={k} a={start + k} b={start + k + 1} n={k + 1} part="label" />
      ))}
      {a && <HopArrow a={a.from} b={a.to} t={Math.min(1, a.t * 1.15)} n={hops + 1} part="label" />}

      {/* hint */}
      <PaperSlip x={WORLD.w / 2 - 400} y={906} w={800} h={74} tape={null} tilt={-0.6} seed={5}>
        <Pencil x={WORLD.w / 2} y={944} size={31} anchor="middle" color="#3f3a33" weight={700}>
          Ketuk batu = tempat mulai · Ketuk katak = +1
        </Pencil>
      </PaperSlip>
    </g>
  );
};
