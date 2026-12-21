import React, { useEffect, useRef, useState } from 'react';
import { Stage, useStage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { PLACE, type PlaceId } from '../../math/bilangan';
import { CAP, ORDER, addBlock, higher, totalOf } from '../../math/nilai';
import { useUi } from '../../store/uiStore';
import { addAt, gabungAt, getNilai, pecahAt, removeAt, useFx, useNilai } from '../../store/nilaiStore';

const getMode = () => getNilai().mode;
import { Mat } from './nilai/Mat';
import { BirthGlow, BirthSlip, FxLayer } from './nilai/FxLayer';
import { ExpandedStrip, KacaSlip, ModeSlip, NumberSlip } from './nilai/TopSlips';
import { BlockSprite, GabungPill, NilaiDefs } from './nilai/parts';
import { COL, PILL_Y, WORLD, layoutColumn, matRect, size } from './nilai/layout';

/* ============================================================================
 * Modul 2 — Meja Blok Dienes & Lab Nilai Tempat (PRD §3). Four paper mats on
 * the oak table (Ribuan | Ratusan | Puluhan | Satuan) hold Dienes blocks;
 * columns may hold 10 or more (non-standard forms). Tap / drag / steppers
 * add and remove blocks; Gabung (10 → 1) and Pecah (1 → 10) are animated;
 * the big number on top is the Kaca Pembesar.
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

const Workbench: React.FC = () => {
  const map = useStage();
  const blocks = useNilai((s) => s.blocks);
  const mode = useNilai((s) => s.mode);
  const focus = useNilai((s) => s.focus);
  const anim = useFx((s) => s.anim);
  const wiggle = useFx((s) => s.wiggle);
  const born = useFx((s) => s.born);
  const colorCode = useUi((s) => s.colorCode);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [birth, setBirth] = useState(false);
  const busy = !!anim;
  const n = totalOf(blocks);

  // the golden welcome for a newborn 1.000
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
  const birthOn = birth && blocks.ribuan === 1;

  const tap = (p: PlaceId) => {
    const m = getMode();
    if (m === 'tambah') addAt(p);
    else if (m === 'gabung') gabungAt(p);
    else pecahAt(p);
  };

  const toWorld = (e: PointerEvent | React.PointerEvent, rect: DOMRect) => map.toWorld(e.clientX - rect.left, e.clientY - rect.top);

  const onBlockDown = (p: PlaceId, i: number, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const svg = (e.currentTarget as SVGElement).ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const [wx, wy] = toWorld(e, rect);
    const [bx, by] = layoutColumn(p, blocks[p])[i] ?? [wx, wy];
    const sx = wx;
    const sy = wy;
    const canDrag = getMode() === 'tambah' && !busy;
    dragRef.current = { p, i, ox: wx - bx, oy: wy - by, x: bx, y: by, moved: false, off: false };
    const move = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const [mx, my] = toWorld(ev, rect);
      const moved = d.moved || Math.hypot(mx - sx, my - sy) > 10;
      if (!moved || !canDrag) return;
      const nx = mx - d.ox;
      const ny = my - d.oy;
      const s = size(p);
      const r = matRect(p);
      const cx = nx + s.w / 2;
      const cy = ny + s.h / 2;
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
      if (!d.moved) tap(p);
      else if (d.off) removeAt(p);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const hideFrom = (p: PlaceId): number | null => {
    if (!anim) return null;
    if (anim.kind === 'gabung' && higher(anim.place) === p) return anim.before[p];
    if (anim.kind === 'pecah' && ORDER[ORDER.indexOf(anim.place) + 1] === p) return anim.before[p];
    return null;
  };

  const ribuanCube = layoutColumn('ribuan', 1)[0];
  const cube = size('ribuan');

  return (
    <g>
      <NilaiDefs />
      <ModeSlip mode={mode} />
      <NumberSlip n={n} focus={focus} glow={birthOn} />
      <KacaSlip n={n} blocks={blocks} focus={focus} />

      {ORDER.map((p) => {
        const dragging = drag && drag.moved && drag.p === p;
        const count = blocks[p] - (dragging ? 1 : 0);
        return (
          <Mat
            key={p}
            place={p}
            count={count}
            total={blocks[p]}
            hideFrom={hideFrom(p)}
            focus={focus ? (focus === p ? 'on' : 'dim') : null}
            mode={mode}
            busy={busy}
            colorCode={colorCode}
            wiggleKey={wiggle?.place === p ? wiggle.at : 0}
            ready={mode === 'gabung' && p !== 'ribuan' && blocks[p] >= 10}
            canAdd={addBlock(blocks, p).ok}
            onTap={() => tap(p)}
            onAdd={() => addAt(p)}
            onRemove={() => removeAt(p)}
            onPecah={() => pecahAt(p)}
            onBlockDown={(i, e) => onBlockDown(p, i, e)}
            under={p === 'ribuan' && birthOn ? <BirthGlow cx={ribuanCube[0] + cube.w / 2} cy={ribuanCube[1] + cube.h / 2} /> : null}
          />
        );
      })}

      {/* shimmering Gabung buttons, between a full column and the one on its left */}
      {!busy &&
        (['satuan', 'puluhan', 'ratusan'] as PlaceId[]).map((p) => {
          const q = higher(p)!;
          if (blocks[p] < 10 || blocks[q] + 1 > CAP[q]) return null;
          return <GabungPill key={p} cx={COL[p].x + COL[p].w / 2} cy={PILL_Y} text={`Gabung jadi 1 ${PLACE[q].label}`} color={colorCode ? PLACE[q].color : '#31302d'} onClick={() => gabungAt(p)} />;
        })}

      <ExpandedStrip blocks={blocks} />

      <FxLayer />
      {birthOn && <BirthSlip x={COL.ribuan.x - 1} y={690} />}

      {drag && drag.moved && (
        <g pointerEvents="none" opacity={drag.off ? 0.75 : 1}>
          <g transform={`translate(0 10)`} opacity={0.5}>
            <BlockSprite kind={drag.p} x={drag.x} y={drag.y} scale={1.04} />
          </g>
          <BlockSprite kind={drag.p} x={drag.x} y={drag.y - 8} scale={1.06} shadow={false} />
          {drag.off && (
            <g>
              <rect x={drag.x + size(drag.p).w / 2 - 88} y={drag.y - 58} width={176} height={36} rx={10} fill="#222120" opacity={0.85} />
              <text x={drag.x + size(drag.p).w / 2} y={drag.y - 39} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={700} fill="#fff">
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
