import React, { useRef, useState } from 'react';
import { useFrame, useStage } from '../../canvas/Stage';
import { Sticker, TEMA } from '../../kit/sticker';
import { PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { SYM } from '../../../math/hitung';
import { compare, kindAt, panSlot, panTotal, sideParts, tiltDeg, type Kind, type Pan, type PanSide } from '../../../math/lompat';
import { addPan, lompatStore, removePan, useLompat } from '../../../store/lompatStore';
import { INK, PaperButton, SentenceSlip, TitleSlip, type Piece } from './parts';

/* ============================================================================
 * 2B Mini Timbangan "=": a friendly wood-and-brass balance with two hanging
 * pans. Each pan holds up to ten stickers in rows of five, a colour-A group
 * then a colour-B group (so the right pan can show 3 + 1). The beam eases
 * toward the heavier side; level lights the big "=" ("sama banyak").
 * Tap +sticker under a pan to add, tap a sticker on a pan to take it off;
 * drag works for both (and between pans).
 * ========================================================================== */

const PIVOT = { x: 720, y: 352 };
const ARM = 424;
const HANG = 250;
const PAN_RX = 204;
const SIZE = 76;
const CTRL_Y = 860;

type DragSrc = {
  kind: Kind;
  from: 'supply' | { side: PanSide; i: number };
  home: PanSide;
};

const beamEnd = (side: PanSide, deg: number) => {
  const r = (deg * Math.PI) / 180;
  const sgn = side === 'L' ? -1 : 1;
  return {
    x: PIVOT.x + sgn * ARM * Math.cos(r),
    y: PIVOT.y + sgn * ARM * Math.sin(r),
  };
};
const panCentre = (side: PanSide, deg: number) => {
  const e = beamEnd(side, deg);
  return { x: e.x, y: e.y + HANG };
};

/** Brass dish with strings up to the hook (drawn at the pan's rim centre). */
const Dish: React.FC<{ shake: number }> = ({ shake }) => (
  <g transform={shake ? `rotate(${shake})` : undefined}>
    <path d={`M ${-PAN_RX} 0 Q ${-PAN_RX + 30} 58 0 60 Q ${PAN_RX - 30} 58 ${PAN_RX} 0 Z`} fill="url(#brass-dish)" stroke="#a16207" strokeWidth={3} />
    <ellipse cx={0} cy={0} rx={PAN_RX} ry={22} fill="url(#brass-rim)" stroke="#a16207" strokeWidth={3} />
    <ellipse cx={0} cy={2} rx={PAN_RX - 16} ry={14} fill="#fde68a" opacity={0.55} />
  </g>
);

export const Balance: React.FC = () => {
  const L = useLompat((s) => s.L);
  const R = useLompat((s) => s.R);
  const temaId = useLompat((s) => s.tema);
  const checkAt = useLompat((s) => s.checkAt);
  const panBump = useLompat((s) => s.panBump);
  const tema = TEMA[temaId];
  const map = useStage();

  const ang = useRef({ a: tiltDeg(L, R), v: 0 });
  const [, force] = useState(0);
  const [drag, setDrag] = useState<
    | (DragSrc & {
        x: number;
        y: number;
        moved: boolean;
        id: number;
        x0: number;
        y0: number;
      })
    | null
  >(null);

  useFrame((dt) => {
    const s = lompatStore.get();
    const target = tiltDeg(s.L, s.R);
    const st = ang.current;
    st.v += (target - st.a) * 38 * dt;
    st.v *= Math.exp(-5.2 * dt);
    st.a += st.v * dt;
    const now = Date.now();
    const busy = Math.abs(target - st.a) > 0.02 || Math.abs(st.v) > 0.02 || now - s.checkAt < 3200 || (s.panBump && now - s.panBump.at < 600);
    if (busy) force((n) => (n + 1) % 1e6);
    else if (st.a !== target) {
      st.a = target;
      st.v = 0;
      force((n) => (n + 1) % 1e6);
    }
  });

  const deg = ang.current.a;
  const cmp = compare(L, R);
  const now = Date.now();
  const checking = now - checkAt < 3200;
  const pulse = checking ? 0.5 + 0.5 * Math.sin((now - checkAt) / 140) : 0;
  const level = Math.abs(deg) < 0.6 && cmp.equal;
  const lit = level && panTotal(L) > 0;
  const kindColor = (k: Kind | 'sym' | 'none') => (k === 'a' ? tema.colorA : k === 'b' ? tema.colorB : k === 'sym' ? INK : '#94a3b8');

  const lParts = sideParts(L);
  const rParts = sideParts(R);
  const pieces: Piece[] = [
    ...lParts.map((p) => ({ text: p.text, color: kindColor(p.kind) })),
    ...(cmp.equal ? [{ text: SYM.eq, color: INK, glow: true }] : []),
    ...rParts.map((p, i) => ({
      text: p.text,
      color: kindColor(p.kind),
      gap: !cmp.equal && i === 0 ? 150 : undefined,
    })),
  ];

  /* ---------------- drag & tap ---------------- */
  const toWorld = (e: React.PointerEvent) => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const r = svg.getBoundingClientRect();
    const [x, y] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    return { x, y };
  };
  const overPan = (x: number, y: number): PanSide | null => {
    for (const side of ['L', 'R'] as PanSide[]) {
      const c = panCentre(side, deg);
      if (Math.abs(x - c.x) < PAN_RX + 40 && y > c.y - 230 && y < c.y + 90) return side;
    }
    return null;
  };
  const dragProps = (src: DragSrc) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      const p = toWorld(e);
      setDrag({
        ...src,
        x: p.x,
        y: p.y,
        x0: p.x,
        y0: p.y,
        moved: false,
        id: e.pointerId,
      });
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const p = toWorld(e);
      setDrag({
        ...drag,
        x: p.x,
        y: p.y,
        moved: drag.moved || Math.hypot(p.x - drag.x0, p.y - drag.y0) > 14,
      });
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const d = drag;
      setDrag(null);
      if (!d.moved) {
        // tap-to-move: supply → its own pan, pan sticker → back off the pan
        if (d.from === 'supply') addPan(d.home, d.kind);
        else removePan(d.from.side, d.from.i);
        return;
      }
      const target = overPan(d.x, d.y);
      if (d.from === 'supply') {
        if (target) addPan(target, d.kind);
      } else if (target !== d.from.side) {
        removePan(d.from.side, d.from.i);
        if (target) addPan(target, d.kind);
      }
    },
    onPointerCancel: () => setDrag(null),
  });

  const hover = drag?.moved ? overPan(drag.x, drag.y) : null;

  const renderPan = (side: PanSide, pan: Pan) => {
    const e = beamEnd(side, deg);
    const c = { x: e.x, y: e.y + HANG };
    const n = panTotal(pan);
    const bumpK = panBump && panBump.side === side && now - panBump.at < 600 ? (now - panBump.at) / 600 : 0;
    const shake = bumpK ? Math.sin(bumpK * Math.PI * 5) * 3 * (1 - bumpK) : 0;
    const glow = hover === side || (checking && pulse > 0.5);
    return (
      <g key={side}>
        {/* strings: hook → rim */}
        <path d={`M ${e.x} ${e.y + 18} L ${c.x - PAN_RX + 10} ${c.y} M ${e.x} ${e.y + 18} L ${c.x + PAN_RX - 10} ${c.y}`} stroke="#78716c" strokeWidth={3.5} />
        <circle cx={e.x} cy={e.y + 18} r={9} fill="url(#brass-rim)" stroke="#a16207" strokeWidth={2.5} />
        <g transform={`translate(${c.x} ${c.y})`}>
          {glow && <ellipse cx={0} cy={-60} rx={PAN_RX + 40} ry={150} fill="#fde047" opacity={hover === side ? 0.32 : 0.2} style={{ filter: 'blur(14px)' }} />}
          <Dish shake={shake} />
          {/* stickers in rows of five, A then B */}
          {Array.from({ length: n }, (_, i) => {
            const k = kindAt(pan, i);
            const s = panSlot(i, SIZE);
            const hidden = drag?.moved && drag.from !== 'supply' && drag.from.side === side && drag.from.i === i;
            return (
              <g key={i} {...dragProps({ kind: k, from: { side, i }, home: side })} style={{ cursor: 'grab', touchAction: 'none' }} opacity={hidden ? 0.25 : 1}>
                <rect x={s.x - SIZE / 2} y={s.y - SIZE / 2} width={SIZE} height={SIZE} fill="transparent" />
                <Sticker id={k === 'a' ? tema.a : tema.b} cx={s.x} cy={s.y + 2} size={SIZE + 6} shadow={false} />
                {checking && (
                  <g transform={`translate(${s.x + 20} ${s.y - 22})`} pointerEvents="none">
                    <circle r={15} fill="#ffffff" stroke={INK} strokeWidth={2} />
                    <text textAnchor="middle" dominantBaseline="central" fontSize={18} fontWeight={800} fill={INK}>
                      {i + 1}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {/* total tag on the dish front */}
          <g transform="translate(0 44)" pointerEvents="none">
            <circle r={36} fill="#ffffff" stroke={lit ? '#16a34a' : '#a16207'} strokeWidth={5} />
            <text textAnchor="middle" dominantBaseline="central" fontSize={44} fontWeight={800} fill={INK} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {n}
            </text>
          </g>
        </g>
      </g>
    );
  };

  const controls = (side: PanSide, pan: Pan) => {
    const cx = side === 'L' ? PIVOT.x - ARM : PIVOT.x + ARM;
    const n = panTotal(pan);
    return (
      <g key={`c${side}`}>
        <PaperSlip x={cx - 210} y={CTRL_Y - 78} w={420} h={156} tape={side === 'L' ? TAPES.biru : TAPES.hijau} seed={side === 'L' ? 31 : 37} tilt={side === 'L' ? -1 : 1}>
          <Pencil x={cx - 190} y={CTRL_Y - 52} size={24} color="#57534e" weight={700}>
            {side === 'L' ? 'kiri' : 'kanan'}
          </Pencil>
        </PaperSlip>
        <PaperButton cx={cx - 128} cy={CTRL_Y + 8} r={50} color="#64748b" label={`Ambil satu dari piringan ${side === 'L' ? 'kiri' : 'kanan'}`} disabled={n === 0} onTap={() => removePan(side)}>
          <rect x={cx - 128 - 22} y={CTRL_Y + 8 - 5} width={44} height={10} rx={5} fill="#334155" pointerEvents="none" />
        </PaperButton>
        {(['a', 'b'] as Kind[]).map((k, j) => {
          const bx = cx + 2 + j * 128;
          const col = k === 'a' ? tema.colorA : tema.colorB;
          return (
            <g
              key={k}
              {...dragProps({ kind: k, from: 'supply', home: side })}
              style={{ cursor: 'grab', touchAction: 'none' }}
              role="button"
              aria-label={`Taruh ${k === 'a' ? tema.aName : tema.bName} di piringan ${side === 'L' ? 'kiri' : 'kanan'}`}
            >
              <circle cx={bx} cy={CTRL_Y + 12} r={56} fill="#3b2a14" opacity={0.15} style={{ filter: 'blur(4px)' }} />
              <circle cx={bx} cy={CTRL_Y + 8} r={56} fill="#ffffff" stroke={col} strokeWidth={7} />
              <Sticker id={k === 'a' ? tema.a : tema.b} cx={bx - 4} cy={CTRL_Y + 12} size={70} shadow={false} />
              <g transform={`translate(${bx + 36} ${CTRL_Y - 30})`}>
                <circle r={22} fill={col} stroke="#ffffff" strokeWidth={4} />
                <path d="M -10 0 H 10 M 0 -10 V 10" stroke="#ffffff" strokeWidth={5} strokeLinecap="round" />
              </g>
            </g>
          );
        })}
      </g>
    );
  };

  /* ---------------- frame of the balance ---------------- */
  const needleDeg = deg;
  return (
    <g>
      <defs>
        <linearGradient id="brass-dish" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fcd34d" />
          <stop offset="0.6" stopColor="#d4a017" />
          <stop offset="1" stopColor="#a16207" />
        </linearGradient>
        <linearGradient id="brass-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fef3c7" />
          <stop offset="0.5" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="brass-post" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b45309" />
          <stop offset="0.35" stopColor="#fde68a" />
          <stop offset="0.7" stopColor="#d97706" />
          <stop offset="1" stopColor="#92400e" />
        </linearGradient>
        <linearGradient id="beam-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e7b77a" />
          <stop offset="0.5" stopColor="#c58b4b" />
          <stop offset="1" stopColor="#9a6532" />
        </linearGradient>
        <linearGradient id="base-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c58b4b" />
          <stop offset="1" stopColor="#7c4a1e" />
        </linearGradient>
      </defs>

      <TitleSlip text="Timbangan =" sub="isi piringan kiri & kanan" tape={TAPES.hijau} />
      <SentenceSlip
        pieces={pieces}
        spoken={cmp.spoken}
        size={104}
        under={
          <g>
            {lit && <path d="M 820 206 q 120 -8 242 0" stroke="#fde047" strokeOpacity={0.7} strokeWidth={30} strokeLinecap="round" fill="none" />}
            <text x={941} y={198} textAnchor="middle" dominantBaseline="middle" fontSize={40} fontWeight={700} fill={cmp.equal ? '#15803d' : '#57534e'} style={{ fontFamily: 'var(--font-hand)' }}>
              {cmp.word}
            </text>
          </g>
        }
      />

      {/* base & post */}
      <ellipse cx={PIVOT.x} cy={952} rx={210} ry={16} fill="#3b2a14" opacity={0.2} style={{ filter: 'blur(6px)' }} />
      <path d={`M ${PIVOT.x - 190} 950 L ${PIVOT.x - 160} 892 H ${PIVOT.x + 160} L ${PIVOT.x + 190} 950 Z`} fill="url(#base-wood)" stroke="#6b3f17" strokeWidth={3} />
      <rect x={PIVOT.x - 70} y={874} width={140} height={24} rx={8} fill="url(#brass-post)" stroke="#92400e" strokeWidth={2} />
      <rect x={PIVOT.x - 15} y={PIVOT.y} width={30} height={580} rx={10} fill="url(#brass-post)" stroke="#92400e" strokeWidth={2} />

      {/* "=" plaque on the post */}
      <g transform={`translate(${PIVOT.x} 640)`}>
        {lit && <circle r={110 + pulse * 10} fill="#fde047" opacity={0.45} style={{ filter: 'blur(16px)' }} />}
        <circle r={78} fill={lit ? '#fef9c3' : '#f1f5f9'} stroke={lit ? '#16a34a' : '#94a3b8'} strokeWidth={8} />
        <path d="M -38 -16 H 38 M -38 18 H 38" stroke={lit ? '#16a34a' : '#cbd5e1'} strokeWidth={15} strokeLinecap="round" />
        {lit && (
          <g transform="translate(0 122) rotate(-2)">
            <rect x={-128} y={-31} width={256} height={60} rx={6} fill="#ffffff" filter="url(#soft-shadow)" />
            <text y={1} textAnchor="middle" dominantBaseline="central" fontSize={38} fontWeight={700} fill="#15803d" style={{ fontFamily: 'var(--font-hand)' }}>
              sama banyak
            </text>
          </g>
        )}
      </g>

      {/* level gauge + needle */}
      <g transform={`translate(${PIVOT.x} ${PIVOT.y})`}>
        <path d="M -44 -46 A 64 64 0 0 1 44 -46" fill="none" stroke="#a8a29e" strokeWidth={6} strokeLinecap="round" />
        <path d="M 0 -76 V -62" stroke={lit ? '#16a34a' : '#57534e'} strokeWidth={6} strokeLinecap="round" />
        <g transform={`rotate(${needleDeg})`}>
          <path d="M -8 0 L 0 -66 L 8 0 Z" fill={lit ? '#16a34a' : '#b91c1c'} />
        </g>
      </g>

      {/* beam */}
      <g transform={`rotate(${deg} ${PIVOT.x} ${PIVOT.y})`}>
        <rect x={PIVOT.x - ARM - 22} y={PIVOT.y - 14} width={ARM * 2 + 44} height={28} rx={14} fill="url(#beam-wood)" stroke="#7c4a1e" strokeWidth={3} />
        <path d={`M ${PIVOT.x - ARM} ${PIVOT.y - 4} H ${PIVOT.x + ARM}`} stroke="#fff7ed" strokeOpacity={0.35} strokeWidth={4} strokeLinecap="round" />
      </g>
      <circle cx={PIVOT.x} cy={PIVOT.y} r={24} fill="url(#brass-rim)" stroke="#92400e" strokeWidth={3} />
      <circle cx={PIVOT.x} cy={PIVOT.y} r={8} fill="#92400e" />

      {renderPan('L', L)}
      {renderPan('R', R)}

      {controls('L', L)}
      {controls('R', R)}

      {/* dragged sticker */}
      {drag?.moved && (
        <g pointerEvents="none" opacity={0.95}>
          <Sticker id={drag.kind === 'a' ? tema.a : tema.b} cx={drag.x} cy={drag.y} size={SIZE + 22} rot={-6} />
        </g>
      )}
    </g>
  );
};
