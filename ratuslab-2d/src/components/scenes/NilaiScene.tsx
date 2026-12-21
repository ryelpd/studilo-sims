import React, { useEffect, useRef, useState } from 'react';
import { Stage, useStage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { BendaDefs } from '../kit/benda';
import type { PlaceId } from '../../math/bilangan';
import { ORDER, addBlock, canGabung, higher, lower, totalOf } from '../../math/nilai';
import { useUi } from '../../store/uiStore';
import { addAt, gabungAt, getNilai, pecahAt, removeAt, useFx, useNilai } from '../../store/nilaiStore';
import { Mat } from './nilai/Mat';
import { BirthGlow, BirthSlip, FxLayer } from './nilai/FxLayer';
import { ExpandedStrip, KacaSlip, NumberSlip, TukarSlip } from './nilai/TopSlips';
import { GabungPill, Item, NilaiDefs } from './nilai/parts';
import { PILL_Y, WORLD, geom } from './nilai/layout';

/* ============================================================================
 * Modul 3 — Lab Nilai Tempat: Puluhan & Satuan (PRD §3). Paper mats on the
 * oak table (Ratusan [khusus 100] | Puluhan | Satuan) hold the chosen benda
 * (ikat stik, kantong kelereng, kartu kancing or Dienes blocks); columns may
 * hold 10 or more (non-standard forms). Tap / drag / steppers add and remove
 * items; Gabung (10 → 1), Pecah (1 → 10) and Tukar Posisi Digit are animated.
 * The big number on top is the Kaca Pembesar.
 * ========================================================================== */

interface Drag {
  p: PlaceId;
  i: number;
  ox: number;
  oy: number;
  x: number;
  y: number;
  moved: boolean;
  off: boolean;
}

const BIRTH_MS = 4200;
const getMode = () => getNilai().mode;

const Workbench: React.FC = () => {
  const map = useStage();
  const benda = useUi((s) => s.benda);
  const colorCode = useUi((s) => s.colorCode);
  const blocks = useNilai((s) => s.blocks);
  const mode = useNilai((s) => s.mode);
  const focus = useNilai((s) => s.focus);
  const swap = useNilai((s) => s.swap);
  const anim = useFx((s) => s.anim);
  const wiggle = useFx((s) => s.wiggle);
  const born = useFx((s) => s.born);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [birth, setBirth] = useState(false);
  const busy = !!anim;
  const n = totalOf(blocks);
  const g = geom(benda);

  // the violet welcome for a newborn 100
  useEffect(() => {
    if (!born) return;
    const now = Date.now();
    if (now > born + BIRTH_MS) return;
    const t1 = setTimeout(() => setBirth(true), Math.max(0, born - now - 120));
    const t2 = setTimeout(() => setBirth(false), born + BIRTH_MS - now);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [born]);
  const birthOn = birth && blocks.ratusan === 1;

  const tap = (p: PlaceId) => {
    const m = getMode();
    if (m === 'tambah') addAt(p);
    else if (m === 'gabung') gabungAt(p === 'ratusan' ? 'puluhan' : p);
    else pecahAt(p === 'satuan' ? 'puluhan' : p);
  };

  const toWorld = (e: PointerEvent | React.PointerEvent, rect: DOMRect) => map.toWorld(e.clientX - rect.left, e.clientY - rect.top);

  const onItemDown = (p: PlaceId, i: number, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const svg = (e.currentTarget as SVGElement).ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const [wx, wy] = toWorld(e, rect);
    const [bx, by] = g.slots(p, blocks[p])[i] ?? [wx, wy];
    const sx = wx;
    const sy = wy;
    const canDrag = getMode() === 'tambah' && !busy;
    const f = g.foot(p);
    dragRef.current = { p, i, ox: wx - bx, oy: wy - by, x: bx, y: by, moved: false, off: false };
    const move = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const [mx, my] = toWorld(ev, rect);
      const moved = d.moved || Math.hypot(mx - sx, my - sy) > 10;
      if (!moved || !canDrag) return;
      const nx = mx - d.ox;
      const ny = my - d.oy;
      const r = g.matRect(p);
      const cx = nx + f.w / 2;
      const cy = ny + f.h / 2;
      const off = cx < r.x || cx > r.x + r.w || cy < r.y || cy > r.y + r.h;
      dragRef.current = { ...d, x: nx, y: ny, moved: true, off };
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
      if (!d.moved) {
        // tapping an item: Tambah adds one more of it, Gabung / Pecah act on its column
        const m = getMode();
        if (m === 'tambah') addAt(p);
        else if (m === 'gabung') gabungAt(p);
        else pecahAt(p);
      } else if (d.off) removeAt(p);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const hideFrom = (p: PlaceId): number | null => {
    if (!anim) return null;
    if (anim.kind === 'tukar') return p === 'ratusan' ? null : 0;
    if (anim.kind === 'gabung' && higher(anim.place) === p) return anim.before[p];
    if (anim.kind === 'pecah' && lower(anim.place) === p) return anim.before[p];
    return null;
  };

  const hundredSlot = g.slots('ratusan', 1)[0];
  const hf = g.foot('ratusan');
  const swapNote = swap && swap.to === n && !busy;

  return (
    <g>
      <NilaiDefs />
      <BendaDefs />
      <TukarSlip n={n} swap={swapNote ? swap : null} busy={busy} />
      <NumberSlip n={n} focus={focus} glow={birthOn} />
      <KacaSlip n={n} blocks={blocks} focus={focus} />

      {ORDER.map((p) => {
        const dragging = drag && drag.moved && drag.p === p;
        const count = blocks[p] - (dragging ? 1 : 0);
        return (
          <Mat
            key={p}
            g={g}
            place={p}
            count={count}
            total={blocks[p]}
            hideFrom={hideFrom(p)}
            focus={focus ? (focus === p ? 'on' : 'dim') : null}
            mode={mode}
            busy={busy}
            colorCode={colorCode}
            wiggleKey={wiggle?.place === p ? wiggle.at : 0}
            ready={mode === 'gabung' && canGabung(blocks, p)}
            canAdd={addBlock(blocks, p).ok}
            hundred={n === 100}
            onTap={() => tap(p)}
            onAdd={() => addAt(p)}
            onRemove={() => removeAt(p)}
            onPecah={() => pecahAt(p)}
            onItemDown={(i, e) => onItemDown(p, i, e)}
            under={p === 'ratusan' && birthOn ? <BirthGlow cx={hundredSlot[0] + hf.w / 2} cy={hundredSlot[1] + hf.h / 2} /> : null}
          />
        );
      })}

      {/* shimmering Gabung buttons on a column that holds ten */}
      {!busy &&
        (['satuan', 'puluhan'] as PlaceId[]).map((p) => {
          if (!canGabung(blocks, p)) return null;
          const q = higher(p)!;
          return <GabungPill key={p} cx={g.col[p].x + g.col[p].w / 2} cy={PILL_Y} text={q === 'ratusan' ? 'Gabung Jadi 100' : 'Gabung Jadi 1 Puluhan'} color={colorCode ? (q === 'ratusan' ? '#7C3AED' : '#16A34A') : '#31302d'} onClick={() => gabungAt(p)} />;
        })}

      <ExpandedStrip blocks={blocks} />

      <FxLayer g={g} />
      {birthOn && <BirthSlip x={g.col.ratusan.x} y={PILL_Y - 112} />}

      {drag && drag.moved && (
        <g pointerEvents="none" opacity={drag.off ? 0.75 : 1}>
          <Item benda={benda} kind={drag.p} x={drag.x} y={drag.y - 8} u={g.unitOf(drag.p) * 1.05} />
          {drag.off && (
            <g>
              <rect x={drag.x + g.foot(drag.p).w / 2 - 100} y={drag.y - 66} width={200} height={42} rx={12} fill="#222120" opacity={0.85} />
              <text x={drag.x + g.foot(drag.p).w / 2} y={drag.y - 44} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={700} fill="#fff">
                Lepas untuk ambil
              </text>
            </g>
          )}
        </g>
      )}
    </g>
  );
};

export const NilaiScene: React.FC = () => (
  <Stage world={WORLD} bg={MEJA_BG()}>
    <Workbench />
  </Stage>
);
