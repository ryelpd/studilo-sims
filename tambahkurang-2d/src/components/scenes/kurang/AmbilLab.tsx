import React, { useMemo, useRef, useState } from 'react';
import { Sticker, TEMA, stickerAspect } from '../../kit/sticker';
import { PaperSlip, TAPES } from '../../kit/paper';
import { returnSlot, takeSlot, useKurang } from '../../../store/kurangStore';
import { basketSlot, reverseParts, reverseSpoken, subParts, takeSpoken, traySlot } from '../../../math/kurang';
import { SentenceSvg, Tag, WARNA, useFlights, usePointerWorld, type Pose } from './common';

/* ============================================================================
 * 3A Petik & Ambil (take away). A wooden tray with 1–10 objects (2 × 5 like
 * a ten-frame) and a wicker basket. Tap or drag an object into the basket; it
 * leaves a dashed ghost in its spot, so start, taken and what is left all stay
 * visible. Tap / drag from the basket to put one back. Kebalikan returns the
 * taken objects (ringed in rose) and shows "5 + 3 = 8" beside "8 − 3 = 5".
 * ========================================================================== */

const TRAY = { cx: 560, cy: 326, size: 940 };
const OBJ = 134;
const BASKET = { cx: 1316, cy: 318, size: 500 };
const bw = BASKET.size / stickerAspect('keranjang');
const BASKET_BOX = { x: BASKET.cx - bw / 2, y: BASKET.cy - BASKET.size / 2, w: bw, h: BASKET.size };
/** the rim of the basket mouth (front edge) as a fraction of its height */
const RIM_FRONT = 0.5;
const RIM_Y = BASKET_BOX.y + BASKET_BOX.h * 0.47;

const inBasket = (p: { x: number; y: number }) => p.x > BASKET_BOX.x - 40 && p.x < BASKET_BOX.x + BASKET_BOX.w + 40 && p.y > BASKET_BOX.y - 40 && p.y < BASKET_BOX.y + BASKET_BOX.h + 30;
const onTray = (p: { x: number; y: number }) => Math.abs(p.x - TRAY.cx) < TRAY.size / 2 + 40 && Math.abs(p.y - TRAY.cy) < 320;

type Drag = { slot: number; from: 'tray' | 'basket'; x: number; y: number; x0: number; y0: number; moved: boolean; pid: number };

export const AmbilLab: React.FC = () => {
  const start = useKurang((s) => s.start);
  const taken = useKurang((s) => s.taken);
  const balik = useKurang((s) => s.balikA);
  const tema = useKurang((s) => s.tema);
  const id = TEMA[tema].a;
  const toWorld = usePointerWorld();
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  dragRef.current = drag;

  const k = taken.length;
  const left = start - k;
  const inB = balik ? [] : taken;

  const slotPos = (i: number): Pose => {
    const o = traySlot(i, start, 152, 164);
    return { x: TRAY.cx + o.x, y: TRAY.cy + o.y, r: [-4, 3, -2, 5, -3][i % 5], s: 1 };
  };
  const basketPos = (j: number): Pose => {
    const o = basketSlot(j);
    return { x: BASKET.cx + o.x, y: RIM_Y + o.y, r: o.rot, s: 0.74 };
  };

  const targets = useMemo(() => {
    const t: Record<string, Pose> = {};
    for (let i = 0; i < start; i++) {
      const j = inB.indexOf(i);
      t[`o${i}`] = j >= 0 ? basketPos(j) : slotPos(i);
    }
    if (drag?.moved) t[`o${drag.slot}`] = { x: drag.x, y: drag.y, r: 0, s: 1.08 };
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, inB, drag]);
  const instant = useMemo(() => (drag?.moved ? new Set([`o${drag.slot}`]) : null), [drag]);
  const shown = useFlights(targets, instant);

  /* ---------- pointer: tap or drag, on the tray objects and on the basket ---------- */
  const down = (slot: number, from: Drag['from']) => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = toWorld(e);
    setDrag({ slot, from, x: p.x, y: p.y, x0: p.x, y0: p.y, moved: false, pid: e.pointerId });
  };
  const move = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pid !== e.pointerId) return;
    const p = toWorld(e);
    const moved = d.moved || Math.hypot(p.x - d.x0, p.y - d.y0) > 14;
    setDrag({ ...d, x: p.x, y: p.y, moved });
  };
  const up = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pid !== e.pointerId) return;
    setDrag(null);
    if (d.from === 'tray') {
      if (!d.moved || inBasket(d)) takeSlot(d.slot);
    } else if (!d.moved || onTray(d)) returnSlot(d.slot);
  };
  const handlers = (slot: number, from: Drag['from']) => ({ onPointerDown: down(slot, from), onPointerMove: move, onPointerUp: up, onPointerCancel: () => setDrag(null) });

  const draggingIn = drag?.moved && drag.from === 'tray' && inBasket(drag);
  const draggingBack = drag?.moved && drag.from === 'basket' && onTray(drag);

  const renderObj = (i: number) => {
    const p = shown[`o${i}`];
    if (!p) return null;
    const lifted = drag?.slot === i && drag.moved;
    return (
      <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.r ?? 0}) scale(${p.s ?? 1})`} style={{ filter: lifted ? 'drop-shadow(0 14px 10px rgba(40,25,10,0.35))' : undefined }} pointerEvents="none">
        <Sticker id={id} cx={0} cy={0} size={OBJ} />
        {balik && taken.includes(i) && <circle r={72} fill="none" stroke={WARNA.ambil} strokeWidth={6} opacity={0.85} />}
      </g>
    );
  };

  const onTrayIds = Array.from({ length: start }, (_, i) => i).filter((i) => !inB.includes(i));
  const lastTaken = inB[inB.length - 1];

  return (
    <g>
      {/* ---------------- tray with ghosts ---------------- */}
      <Sticker id="nampan" cx={TRAY.cx} cy={TRAY.cy} size={TRAY.size} />
      {Array.from({ length: start }, (_, i) => i).map((i) => {
        const s = slotPos(i);
        const ghost = inB.includes(i);
        return (
          <g key={`g${i}`} pointerEvents="none">
            {ghost && (
              <g opacity={draggingBack && i === drag?.slot ? 1 : 0.9}>
                <g opacity={0.2} style={{ filter: 'grayscale(1)' }}>
                  <Sticker id={id} cx={s.x} cy={s.y} size={OBJ} shadow={false} />
                </g>
                <circle cx={s.x} cy={s.y} r={66} fill="#ffffff" fillOpacity={0.25} stroke={WARNA.ambil} strokeWidth={5} strokeDasharray="14 11" strokeLinecap="round" />
              </g>
            )}
          </g>
        );
      })}
      {left === 0 && !balik && (
        <g pointerEvents="none" transform={`rotate(-9 ${TRAY.cx - 300} ${TRAY.cy - 222})`}>
          <rect x={TRAY.cx - 450} y={TRAY.cy - 274} width={300} height={104} rx={18} fill="#fff" fillOpacity={0.95} stroke={WARNA.ambil} strokeWidth={6} />
          <text x={TRAY.cx - 300} y={TRAY.cy - 218} textAnchor="middle" dominantBaseline="central" fontSize={70} fontWeight={700} fill={WARNA.ambil} style={{ fontFamily: 'var(--font-hand)' }}>
            habis!
          </text>
        </g>
      )}

      {/* ---------------- basket (back) + its objects + front rim ---------------- */}
      <g>
        {draggingIn && <ellipse cx={BASKET.cx} cy={BASKET.cy + 20} rx={bw / 2 + 30} ry={BASKET.size / 2 + 20} fill={WARNA.ambil} opacity={0.12} />}
        <Sticker id="keranjang" cx={BASKET.cx} cy={BASKET.cy} size={BASKET.size} />
      </g>
      <defs>
        <clipPath id="ambil-basket-front">
          <path d={`M ${BASKET_BOX.x - 10} ${BASKET_BOX.y + BASKET_BOX.h * RIM_FRONT} Q ${BASKET.cx} ${BASKET_BOX.y + BASKET_BOX.h * (RIM_FRONT + 0.07)} ${BASKET_BOX.x + BASKET_BOX.w + 10} ${BASKET_BOX.y + BASKET_BOX.h * RIM_FRONT} V ${BASKET_BOX.y + BASKET_BOX.h + 20} H ${BASKET_BOX.x - 10} Z`} />
        </clipPath>
      </defs>
      {inB.filter((i) => !(drag?.moved && drag.slot === i)).map(renderObj)}
      <g clipPath="url(#ambil-basket-front)" pointerEvents="none">
        <Sticker id="keranjang" cx={BASKET.cx} cy={BASKET.cy} size={BASKET.size} shadow={false} />
      </g>

      {/* ---------------- objects on the tray ---------------- */}
      {onTrayIds.filter((i) => !(drag?.moved && drag.slot === i)).map(renderObj)}

      {/* ---------------- tags ---------------- */}
      <Tag cx={TRAY.cx} cy={640} label={balik ? 'di nampan' : 'sisa di nampan'} value={balik ? start : left} color={balik ? WARNA.awal : WARNA.sisa} tilt={-1.5} w={balik ? 280 : 330} />
      <Tag cx={BASKET.cx} cy={640} label={balik ? 'kembali' : 'diambil'} value={k} color={WARNA.ambil} tilt={2} w={250} />

      {/* ---------------- hit zones (≥ 64 px) ---------------- */}
      {onTrayIds.map((i) => {
        const s = slotPos(i);
        return <rect key={`h${i}`} x={s.x - 72} y={s.y - 76} width={144} height={152} rx={20} fill="transparent" style={{ cursor: 'grab' }} {...handlers(i, 'tray')} />;
      })}
      {lastTaken !== undefined && <rect x={BASKET_BOX.x} y={BASKET_BOX.y} width={BASKET_BOX.w} height={BASKET_BOX.h} rx={40} fill="transparent" style={{ cursor: 'grab' }} {...handlers(lastTaken, 'basket')} />}

      {/* dragged object on top of everything */}
      {drag?.moved && renderObj(drag.slot)}

      {/* ---------------- sentence on paper ---------------- */}
      <PaperSlip x={150} y={706} w={1300} h={214} tape={TAPES.merah} seed={31} tilt={-0.4}>
        {balik ? (
          <>
            <SentenceSvg parts={subParts(start, k)} cx={460} y={794} size={96} tema={tema} labels={{ 0: 'awal', 2: 'diambil', 4: 'sisa' }} spoken={takeSpoken(start, k)} dim />
            <text x={800} y={796} textAnchor="middle" dominantBaseline="central" fontSize={70} fontWeight={800} fill={WARNA.op}>
              ⇄
            </text>
            <SentenceSvg parts={reverseParts(start, k)} cx={1140} y={794} size={96} tema={tema} labels={{ 0: 'sisa', 2: 'kembali', 4: 'semua' }} spoken={reverseSpoken(start, k)} />
          </>
        ) : (
          <SentenceSvg parts={subParts(start, k)} cx={800} y={792} size={120} tema={tema} labels={{ 0: 'awal', 2: 'diambil', 4: left === 0 ? 'habis' : 'sisa' }} spoken={takeSpoken(start, k)} />
        )}
      </PaperSlip>
    </g>
  );
};
