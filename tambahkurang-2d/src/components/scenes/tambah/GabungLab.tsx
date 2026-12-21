import React, { useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useStage } from '../../canvas/Stage';
import { Sticker, TEMA, type StickerId } from '../../kit/sticker';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { MAX, SYM, addSpoken, numberWord } from '../../../math/hitung';
import { sayText } from '../../../math/speech';
import { mergedCell, pileSlots, sides, type Group } from '../../../math/tambah';
import { FLIGHT_MS, HOP_MS, STAGGER_MS, addTo, removeFrom, useTambah, useTambahFx } from '../../../store/tambahStore';
import { BASKET, FRAME, PILE, SENTENCE, SUPPLY, TAG_Y, TRAY } from './layout';
import { CountTag, PinButton, SentenceSlip, arc, clamp01, useTicker, type Token } from './parts';

/* ============================================================================
 * 1A Gabung Bersama: two wicker baskets on the oak table (group A left, group
 * B right, together ≤ 10), the supply tray below, the Bingkai Sepuluh in the
 * middle. Gabungkan! flies every object into the ten-frame (left basket
 * first, colours kept); Tukar Posisi swaps the baskets (a + b = b + a).
 * Objects: tap or drag between tray and baskets.
 * ========================================================================== */

const INK = '#1f2937';

type Drag = { kind: 'supply' | 'pile'; g: Group; k: number; x: number; y: number; sx: number; sy: number; moved: boolean };

const sideOf = (g: Group, swapped: boolean) => ((g === 'A') !== swapped ? 0 : 1);

const cellXY = (idx: number): [number, number] => {
  const row = Math.floor(idx / 5);
  const col = idx % 5;
  return [FRAME.cx + (col - 2) * FRAME.cell, FRAME.cy + (row - 0.5) * FRAME.cell];
};

const pileXY = (bx: number, k: number, count: number): [number, number] => {
  const [ox, oy] = pileSlots(count)[k] ?? [0, 0];
  return [bx + ox * PILE.unit, BASKET.y + PILE.dy + oy * PILE.unit];
};

const supplyXY = (side: number): [number, number] => [TRAY.cx + (side === 0 ? -SUPPLY.dx : SUPPLY.dx), SUPPLY.y];

export const GabungLab: React.FC = () => {
  const map = useStage();
  const tema = useTambah((s) => s.tema);
  const a = useTambah((s) => s.a);
  const b = useTambah((s) => s.b);
  const swapped = useTambah((s) => s.swapped);
  const merged = useTambah((s) => s.merged);
  const pair = useTambah((s) => s.pair);
  const anim = useTambahFx((s) => s.anim);
  const hop = useTambahFx((s) => s.hop);
  const fly = useTambahFx((s) => s.fly);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);

  const t0 = performance.now();
  const live = !!anim || (!!hop && t0 - hop.at < HOP_MS + 40) || (!!fly && t0 - fly.at < HOP_MS + 40);
  const now = useTicker(live);

  const T = TEMA[tema];
  const stickerOf = (g: Group): StickerId => (g === 'A' ? T.a : T.b);
  const colorOf = (g: Group) => (g === 'A' ? T.colorA : T.colorB);
  const countOf = (g: Group) => (g === 'A' ? a : b);
  const total = a + b;
  const full = total >= MAX;

  /* ------- basket centres (moving during Tukar Posisi) */
  const tukarP = anim?.kind === 'tukar' ? clamp01((now - anim.at) / anim.dur) : 1;
  const basketXY = (g: Group): [number, number] => {
    const x1 = BASKET.xs[sideOf(g, swapped)];
    if (anim?.kind !== 'tukar') return [x1, BASKET.y];
    const x0 = BASKET.xs[sideOf(g, anim.swappedFrom)];
    const goesRight = x1 > x0;
    const [x, y] = arc(x0, BASKET.y, x1, BASKET.y, tukarP, goesRight ? 200 : -70);
    return [x, y];
  };

  /* ------- where object k of group g is right now */
  const itemXY = (g: Group, k: number): [number, number] => {
    const [bx, by] = basketXY(g);
    const inBasket = pileXY(bx, k, countOf(g));
    const basketPos: [number, number] = [inBasket[0], inBasket[1] + (by - BASKET.y)];
    const idx = mergedCell(g, k, a, b, swapped).idx;
    const framePos = cellXY(idx);
    if (anim) {
      const el = now - anim.at;
      if (anim.kind === 'gabung') {
        const p = clamp01((el - idx * STAGGER_MS) / FLIGHT_MS);
        return arc(basketPos[0], basketPos[1], framePos[0], framePos[1], p, 160);
      }
      if (anim.kind === 'pisah') {
        const p = clamp01((el - (total - 1 - idx) * STAGGER_MS) / FLIGHT_MS);
        return arc(framePos[0], framePos[1], basketPos[0], basketPos[1], p, 160);
      }
      if (anim.kind === 'tukar' && anim.merged) {
        const from = cellXY(mergedCell(g, k, a, b, anim.swappedFrom).idx);
        return arc(from[0], from[1], framePos[0], framePos[1], tukarP, g === 'A' ? 90 : -60);
      }
    }
    if (merged) return framePos;
    if (hop && hop.key === g && k === countOf(g) - 1) {
      const p = clamp01((now - hop.at) / HOP_MS);
      if (p < 1) return arc(hop.x, hop.y, basketPos[0], basketPos[1], p, 90);
    }
    return basketPos;
  };

  /* landed in the frame (for the little count numbers) */
  const landed = (idx: number) => {
    if (!merged) return false;
    if (anim?.kind === 'gabung') return now - anim.at > idx * STAGGER_MS + FLIGHT_MS;
    return !anim || anim.kind === 'tukar';
  };

  /* ------- pointer: tap or drag between tray and baskets */
  const toWorld = (e: PointerEvent | React.PointerEvent, rect: DOMRect) => map.toWorld(e.clientX - rect.left, e.clientY - rect.top);

  const onDown = (kind: Drag['kind'], g: Group, k: number, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (anim) return;
    const svg = (e.currentTarget as SVGElement).ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const [wx, wy] = toWorld(e, rect);
    const start = kind === 'supply' ? supplyXY(sideOf(g, swapped)) : itemXY(g, k);
    dragRef.current = { kind, g, k, x: start[0], y: start[1], sx: wx, sy: wy, moved: false };
    const move = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const [mx, my] = toWorld(ev, rect);
      if (!d.moved && Math.hypot(mx - d.sx, my - d.sy) < 12) return;
      dragRef.current = { ...d, x: mx, y: my, moved: true };
      setDrag(dragRef.current);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const d = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!d) return;
      const tray = supplyXY(sideOf(d.g, swapped));
      if (d.kind === 'supply') {
        // tap, or a drop anywhere above the tray: into its own basket
        if (!d.moved) addTo(d.g, tray);
        else if (d.y < TRAY.cy - 120) addTo(d.g, [d.x, d.y]);
      } else {
        const [bx] = basketXY(d.g);
        if (!d.moved) removeFrom(d.g, { from: itemXY(d.g, d.k), to: tray });
        else if (Math.hypot(d.x - bx, d.y - BASKET.y) > 230) removeFrom(d.g, { from: [d.x, d.y], to: tray });
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  /* ------- sentence(s) */
  const s = sides(a, b, swapped);
  const showResult = pair || (merged && (!anim || anim.kind !== 'gabung'));
  const tokens = (l: number, lg: Group, r: number, rg: Group, result: boolean): Token[] => [
    { t: String(l), color: colorOf(lg) },
    { t: SYM.plus, color: INK },
    { t: String(r), color: colorOf(rg) },
    { t: SYM.eq, color: INK },
    result ? { t: String(l + r), color: INK } : { t: '?', color: INK, blank: true },
  ];

  const order: Group[] = ['A', 'B'];
  const pileHidden = (g: Group, k: number) => drag?.moved && drag.kind === 'pile' && drag.g === g && drag.k === k;

  return (
    <g>
      {/* the sentence on top */}
      {pair ? (
        <>
          <SentenceSlip cx={445} y={SENTENCE.y} w={600} h={SENTENCE.h} tokens={tokens(s.left, s.leftG, s.right, s.rightG, true)} spoken={addSpoken(s.left, s.right)} tilt={-1.2} seed={4} />
          <g pointerEvents="none">
            <text x={800} y={SENTENCE.y + 62} textAnchor="middle" dominantBaseline="middle" fontSize={64} fontWeight={800} fill={INK}>
              {SYM.eq}
            </text>
            <Pencil x={800} y={SENTENCE.y + 122} anchor="middle" size={32} weight={700}>
              sama!
            </Pencil>
          </g>
          <SentenceSlip cx={1155} y={SENTENCE.y} w={600} h={SENTENCE.h} tokens={tokens(s.right, s.rightG, s.left, s.leftG, true)} spoken={addSpoken(s.right, s.left)} tilt={1.2} seed={9} tape={TAPES.kuning} />
        </>
      ) : (
        <SentenceSlip cx={800} y={SENTENCE.y} w={720} h={SENTENCE.h} tokens={tokens(s.left, s.leftG, s.right, s.rightG, showResult)} spoken={showResult ? addSpoken(s.left, s.right) : `${numberWord(s.left)} tambah ${numberWord(s.right)} sama dengan berapa?`} />
      )}

      {/* Bingkai Sepuluh */}
      <PaperSlip x={FRAME.cx - 305} y={FRAME.cy - 186} w={610} h={336} tape={TAPES.biru} seed={6}>
        <HandTitle x={FRAME.cx} y={FRAME.cy - 146} text="Bingkai Sepuluh" anchor="middle" size={34} />
        {Array.from({ length: 10 }, (_, i) => {
          const [cx, cy] = cellXY(i);
          const h = FRAME.cell / 2;
          return (
            <g key={i}>
              <rect x={cx - h} y={cy - h} width={FRAME.cell} height={FRAME.cell} fill="#fffdf7" stroke={INK} strokeWidth={4} />
              <circle cx={cx} cy={cy} r={30} fill="none" stroke="#cbd5e1" strokeWidth={3} strokeDasharray="6 8" />
              {i < total && landed(i) && (
                <text x={cx - h + 9} y={cy - h + 24} fontSize={32} fontWeight={800} fill="#64748b" pointerEvents="none">
                  {i + 1}
                </text>
              )}
            </g>
          );
        })}
      </PaperSlip>

      {/* baskets */}
      {order.map((g) => {
        const [bx, by] = basketXY(g);
        return <Sticker key={`k${g}`} id="keranjang" cx={bx} cy={by} size={BASKET.size} />;
      })}

      {/* the tray with the supply piles */}
      <Sticker id="nampan" cx={TRAY.cx} cy={TRAY.cy} size={TRAY.size} />
      {order.map((g) => {
        const [sx, sy] = supplyXY(sideOf(g, swapped));
        const dim = full || !!anim;
        return (
          <g key={`s${g}`} opacity={dim ? 0.45 : 1} style={{ cursor: dim ? 'default' : 'grab' }} onPointerDown={(e) => onDown('supply', g, 0, e)}>
            <rect x={sx - 125} y={sy - 105} width={250} height={190} fill="transparent" />
            <Sticker id={stickerOf(g)} cx={sx - 44} cy={sy + 18} size={SUPPLY.size} />
            <Sticker id={stickerOf(g)} cx={sx + 44} cy={sy + 18} size={SUPPLY.size} />
            <Sticker id={stickerOf(g)} cx={sx} cy={sy - 34} size={SUPPLY.size} />
          </g>
        );
      })}
      {full && !merged && (
        <Pencil x={TRAY.cx} y={TRAY.cy - 6} anchor="middle" size={44} weight={700} color="#1f2937">
          10!
        </Pencil>
      )}

      {/* the objects (baskets or ten-frame) */}
      {order.map((g) =>
        Array.from({ length: countOf(g) }, (_, k) => {
          if (pileHidden(g, k)) return null;
          const [x, y] = itemXY(g, k);
          const idx = mergedCell(g, k, a, b, swapped).idx;
          const inFrame = merged && !anim;
          return (
            <g
              key={`${g}${k}`}
              style={{ cursor: anim ? 'default' : inFrame ? 'pointer' : 'grab' }}
              onPointerDown={(e) => {
                if (inFrame) {
                  e.stopPropagation();
                  sayText(numberWord(idx + 1));
                } else onDown('pile', g, k, e);
              }}
            >
              <circle cx={x} cy={y} r={50} fill="transparent" />
              <Sticker id={stickerOf(g)} cx={x} cy={y} size={merged ? FRAME.obj : PILE.size} shadow={!merged} />
            </g>
          );
        }),
      )}

      {/* count tags under the baskets */}
      {anim?.kind !== 'tukar' && order.map((g) => {
        const [bx, by] = basketXY(g);
        return (
          <g key={`t${g}`}>
            <CountTag dim={merged} cx={bx} cy={TAG_Y + (by - BASKET.y)} n={countOf(g)} color={colorOf(g)} onTap={() => sayText(`${numberWord(countOf(g))} ${g === 'A' ? T.aName : T.bName}`)} />
          </g>
        );
      })}

      {/* the object leaving a basket */}
      {fly && now - fly.at < HOP_MS && (
        <g pointerEvents="none" opacity={1 - 0.4 * clamp01((now - fly.at) / HOP_MS)}>
          {(() => {
            const [x, y] = arc(fly.x0, fly.y0, fly.x1, fly.y1, clamp01((now - fly.at) / HOP_MS), 80);
            return <Sticker id={stickerOf(fly.group)} cx={x} cy={y} size={PILE.size} />;
          })()}
        </g>
      )}

      {/* the dragged object */}
      {drag?.moved && (
        <g pointerEvents="none">
          <Sticker id={stickerOf(drag.g)} cx={drag.x} cy={drag.y} size={PILE.size * 1.12} rot={-6} />
        </g>
      )}
    </g>
  );
};

/** Big − / + buttons beside each basket's count tag (HTML, ≥ 64 px). */
export const GabungOverlay: React.FC = () => {
  const map = useStage();
  const tema = useTambah((s) => s.tema);
  const a = useTambah((s) => s.a);
  const b = useTambah((s) => s.b);
  const swapped = useTambah((s) => s.swapped);
  const bounce = useTambahFx((s) => s.bounce);
  const anim = useTambahFx((s) => s.anim);
  if (anim?.kind === 'tukar') return null;
  const T = TEMA[tema];
  const full = a + b >= MAX;
  const size = 76;
  const off = 66 * map.s + 10 + size / 2;
  return (
    <>
      {(['A', 'B'] as Group[]).map((g) => {
        const x = BASKET.xs[sideOf(g, swapped)];
        const color = g === 'A' ? T.colorA : T.colorB;
        const n = g === 'A' ? a : b;
        const name = g === 'A' ? T.aName : T.bName;
        return (
          <React.Fragment key={g}>
            <PinButton x={x} dx={-off} size={size} y={TAG_Y} title={`Kurangi ${name}`} color={color} disabled={n <= 0} onClick={() => removeFrom(g, { from: pileXY(x, Math.max(0, n - 1), n), to: supplyXY(sideOf(g, swapped)) })}>
              <Minus className="h-8 w-8" strokeWidth={3.2} />
            </PinButton>
            <PinButton x={x} dx={off} size={size} y={TAG_Y} title={`Tambah ${name}`} color={color} filled disabled={full} bounceKey={bounce?.key === `add-${g}` ? bounce.at : undefined} onClick={() => addTo(g, supplyXY(sideOf(g, swapped)))}>
              <Plus className="h-8 w-8" strokeWidth={3.2} />
            </PinButton>
          </React.Fragment>
        );
      })}
    </>
  );
};

