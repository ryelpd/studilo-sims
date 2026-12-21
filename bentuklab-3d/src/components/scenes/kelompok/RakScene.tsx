import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DOCK_PX, Stage, TOP_PX, useFrame, useStage } from '../../canvas/Stage';
import { useUi } from '../../../store/uiStore';
import { MEJA_BG } from '../../kit/Meja';
import { PaperSlip, Pencil, TAPES, Washi } from '../../kit/paper';
import { Sticker } from '../../kit/sticker';
import { SolidTile } from './solidArt';
import { BINS, RULE_INFO, binCounts, type Bin, type SortItem } from '../../../math/kelompok';
import { currentSet, offer, selectItem, useKelompok } from '../../../store/kelompokStore';

/* ============================================================================
 * 4A Rak Kelompok: kraft-paper bins on a wooden shelf board (top) and the
 * objects lying on the oak table (bottom). Drag an object into a bin, or tap
 * the object and then the bin. Objects that do not fit wobble softly and go
 * back; the hint goes to the note and the narrator (never red, no score).
 * ========================================================================== */

/** World width follows the free area's shape (1240…1600) so the scene stays big on narrow screens. */
let W = 1600;
const H = 1000;
const ITEM = 150;
const SHELF = { x: 36, y: 34, w: 1528, h: 452 };
function setWorldW(w: number) {
  W = w;
  SHELF.w = w - 72;
}
const TRAY_Y = 136;
const TRAY_H = 320;

interface BinBox extends Bin {
  x: number;
  w: number;
  /** tray top / height */
  ty: number;
  th: number;
  /** label slip top / height */
  ly: number;
  lh: number;
  /** two-row shelf (6 bins) */
  compact: boolean;
}

/** 2 or 5 bins: one row of tall trays. 6 bins (with Limas): two rows of three. */
function binBoxes(bins: Bin[]): BinBox[] {
  const inner = SHELF.w - 44;
  if (bins.length >= 6) {
    const per = Math.ceil(bins.length / 2);
    const gap = 22;
    const bw = (inner - gap * (per - 1)) / per;
    const rowH = (SHELF.h - 26) / 2;
    return bins.map((b, i) => {
      const r = Math.floor(i / per);
      const c = i % per;
      const top = SHELF.y + 12 + r * rowH;
      return { ...b, x: SHELF.x + 22 + c * (bw + gap), w: bw, ly: top + 2, lh: 60, ty: top + 38, th: rowH - 46, compact: true };
    });
  }
  const gap = bins.length > 2 ? 18 : 40;
  const bw = (inner - gap * (bins.length - 1)) / bins.length;
  return bins.map((b, i) => ({ ...b, x: SHELF.x + 22 + i * (bw + gap), w: bw, ly: SHELF.y + 14, lh: 84, ty: TRAY_Y, th: TRAY_H, compact: false }));
}

/** Cell size and object scale inside a bin. */
function binCell(b: BinBox): { cell: number; scale: number; cols: number } {
  if (b.compact) {
    const cell = Math.min(124, (b.w - 20) / 3);
    return { cell, cols: 3, scale: Math.min(0.68, cell / ITEM) };
  }
  const cell = b.w > 400 ? 128 : Math.min(124, (b.w - 12) / 2);
  return { cell, cols: Math.max(1, Math.floor((b.w - 16) / cell)), scale: Math.min(0.74, cell / ITEM) };
}

/** Position of the k-th object in a bin. */
function binSpot(b: BinBox, k: number): { x: number; y: number } {
  const { cell, cols } = binCell(b);
  const c = k % cols;
  const r = Math.floor(k / cols);
  const x0 = b.x + b.w / 2 - ((cols - 1) * cell) / 2;
  if (b.compact) return { x: x0 + c * cell + r * 18, y: b.ty + b.th / 2 + 12 + r * 24 };
  return { x: x0 + c * cell, y: b.ty + 92 + r * 140 };
}

/** Home spot on the table for object i of n (two loose rows). */
function homeSpot(i: number, n: number): { x: number; y: number; rot: number } {
  const perRow = Math.ceil(n / 2);
  const r = i < perRow ? 0 : 1;
  const c = r === 0 ? i : i - perRow;
  const cnt = r === 0 ? perRow : n - perRow;
  const step = Math.min(250, (W - 170) / cnt);
  const x = W / 2 + (c - (cnt - 1) / 2) * step + (r ? step * 0.18 : -step * 0.12);
  const jy = ((i * 37) % 5) * 9 - 18;
  return { x, y: 645 + r * 225 + jy, rot: ((i * 53) % 11) - 5 };
}

/** Hint slip between the two table rows. */
const hintY = (y: number) => (y < 760 ? y + 84 : y - 146);

const WOOD = { top: '#c99a62', edge: '#a8773f', dark: '#8a5d2c', line: '#b5844d' };

const Shelf: React.FC<{ boxes: BinBox[]; counts: Record<string, number>; armed: boolean; hover: string | null; onBin: (id: string) => void }> = ({ boxes, counts, armed, hover, onBin }) => (
  <g>
    {/* shelf board: a wide wooden tray standing on the table */}
    <rect x={SHELF.x + 6} y={SHELF.y + SHELF.h - 6} width={SHELF.w - 12} height={22} rx={10} fill="#3b2a14" opacity={0.18} style={{ filter: 'blur(8px)' }} />
    <rect x={SHELF.x} y={SHELF.y} width={SHELF.w} height={SHELF.h} rx={18} fill={WOOD.edge} />
    <rect x={SHELF.x + 10} y={SHELF.y + 10} width={SHELF.w - 20} height={SHELF.h - 26} rx={12} fill={WOOD.top} />
    {Array.from({ length: 9 }, (_, i) => (
      <path key={i} d={`M ${SHELF.x + 14} ${SHELF.y + 40 + i * 46} q ${SHELF.w * 0.3} ${(i % 3) * 6 - 6} ${SHELF.w * 0.55} 2 t ${SHELF.w * 0.42} -3`} fill="none" stroke={WOOD.line} strokeWidth={2} opacity={0.5} />
    ))}
    <rect x={SHELF.x} y={SHELF.y + SHELF.h - 18} width={SHELF.w} height={18} rx={8} fill={WOOD.dark} opacity={0.55} />
    {boxes.map((b, i) => {
      const lit = armed || hover === b.id;
      return (
        <g key={b.id} onPointerDown={(e) => e.stopPropagation()} onClick={() => onBin(b.id)} style={{ cursor: armed ? 'pointer' : 'default' }}>
          {/* kraft-paper tray */}
          <rect x={b.x} y={b.ty} width={b.w} height={b.th} rx={16} fill="#d9bc8c" filter="url(#card-shadow)" />
          <rect x={b.x + 10} y={b.ty + 10} width={b.w - 20} height={b.th - 20} rx={10} fill="#e8d3ab" />
          <rect x={b.x + 10} y={b.ty + 10} width={b.w - 20} height={18} rx={8} fill="#c9a874" opacity={0.55} />
          <rect x={b.x} y={b.ty + b.th - 22} width={b.w} height={22} rx={10} fill={b.color} opacity={0.32} />
          {lit && <rect x={b.x - 6} y={b.ty - 6} width={b.w + 12} height={b.th + 12} rx={20} fill="none" stroke={hover === b.id ? '#facc15' : '#ffffff'} strokeWidth={hover === b.id ? 9 : 6} strokeDasharray={hover === b.id ? undefined : '18 12'} opacity={0.95} />}
          {/* paper label held with washi tape */}
          <PaperSlip x={b.x + 14} y={b.ly} w={b.w - 28} h={b.lh} tape={null} tilt={i % 2 ? 0.8 : -0.8} seed={i + 3}>
            <rect x={b.x + 14} y={b.ly} width={10} height={b.lh} fill={b.color} />
            <text x={b.x + 24 + (b.w - 106) / 2} y={b.ly + (b.sub ? 32 : b.lh / 2 + 2)} textAnchor="middle" dominantBaseline="middle" fontSize={b.compact ? 36 : b.w > 400 ? 38 : b.w > 260 ? 34 : 30} fontWeight={700} fill="#222120" style={{ fontFamily: 'var(--font-hand)' }}>
              {b.label}
            </text>
            {b.sub && (
              <text x={b.x + 24 + (b.w - 106) / 2} y={b.ly + 66} textAnchor="middle" dominantBaseline="middle" fontSize={27} fill="#57534e" style={{ fontFamily: 'var(--font-hand)' }}>
                {b.sub}
              </text>
            )}
            {/* count badge */}
            <circle cx={b.x + b.w - 50} cy={b.ly + b.lh / 2} r={b.compact ? 23 : b.w > 260 ? 27 : 24} fill={b.color} stroke="#fff" strokeWidth={4} />
            <text x={b.x + b.w - 50} y={b.ly + b.lh / 2 + 2} textAnchor="middle" dominantBaseline="middle" fontSize={b.compact ? 28 : 32} fontWeight={800} fill="#fff" style={{ fontFamily: 'var(--font-sans)' }}>
              {counts[b.id] ?? 0}
            </text>
          </PaperSlip>
          <Washi cx={b.x + b.w * 0.3} cy={b.ly} w={Math.min(110, b.w * 0.4)} rot={-4 + (i % 3) * 3} color={[TAPES.kuning, TAPES.biru, TAPES.merah, TAPES.hijau, TAPES.ungu][i % 5]} seed={i + 11} />
          {(counts[b.id] ?? 0) === 0 && (
            <Pencil x={b.x + b.w / 2} y={b.ty + b.th / 2 + (b.compact ? 16 : 6)} anchor="middle" size={26} color="#9a7b4f">
              {b.w > 400 ? 'taruh benda di sini' : 'kosong'}
            </Pencil>
          )}
        </g>
      );
    })}
  </g>
);

interface Pose {
  x: number;
  y: number;
  rot: number;
  s: number;
}

const RakWorld: React.FC = () => {
  const map = useStage();
  const rule = useKelompok((s) => s.rule);
  const placed = useKelompok((s) => s.placed);
  const selected = useKelompok((s) => s.selected);
  const wobble = useKelompok((s) => s.wobble);
  useKelompok((s) => s.setIdx);
  const items = currentSet();
  const boxes = useMemo(() => binBoxes(BINS[rule]), [rule]);
  const counts = binCounts(rule, placed);

  // target pose of every object
  const targets = useMemo(() => {
    const out: Record<string, Pose> = {};
    const k: Record<string, number> = {};
    items.forEach((it, i) => {
      const bin = placed[it.uid];
      const box = bin ? boxes.find((b) => b.id === bin) : undefined;
      if (box) {
        const n = (k[box.id] = (k[box.id] ?? -1) + 1);
        const p = binSpot(box, n);
        out[it.uid] = { x: p.x, y: p.y, rot: 0, s: binCell(box).scale };
      } else {
        const h = homeSpot(i, items.length);
        out[it.uid] = { x: h.x, y: h.y, rot: h.rot, s: 1 };
      }
    });
    return out;
  }, [items, placed, boxes]);

  const pose = useRef<Record<string, Pose>>({});
  const nodes = useRef<Record<string, SVGGElement | null>>({});
  const drag = useRef<{ uid: string; id: number; sx: number; sy: number; ox: number; oy: number; x: number; y: number; moved: boolean } | null>(null);
  const [dragUid, setDragUid] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [hintUid, setHintUid] = useState<string | null>(null);
  useEffect(() => {
    if (!wobble || performance.now() - wobble.at > 2000) return;
    setHintUid(wobble.uid);
    const t = window.setTimeout(() => setHintUid(null), 2800);
    return () => window.clearTimeout(t);
  }, [wobble]);

  useFrame((dt) => {
    const now = performance.now();
    const k = 1 - Math.exp(-dt * 11);
    for (const it of items) {
      const t = targets[it.uid];
      if (!t) continue;
      const p = (pose.current[it.uid] ??= { ...t });
      const d = drag.current;
      if (d && d.uid === it.uid && d.moved) {
        p.x = d.x;
        p.y = d.y;
        p.rot += (0 - p.rot) * k;
        p.s += (1.1 - p.s) * k;
      } else {
        p.x += (t.x - p.x) * k;
        p.y += (t.y - p.y) * k;
        p.rot += (t.rot - p.rot) * k;
        p.s += (t.s * (selected === it.uid ? 1.08 : 1) - p.s) * k;
      }
      let wob = 0;
      if (wobble && wobble.uid === it.uid) {
        const a = (now - wobble.at) / 1000;
        if (a < 1.1) wob = Math.sin(a * 22) * 9 * (1 - a / 1.1);
      }
      const n = nodes.current[it.uid];
      if (n) n.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(p.rot + wob).toFixed(2)}) scale(${p.s.toFixed(3)})`);
    }
  });

  const toWorld = (e: React.PointerEvent) => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const r = svg.getBoundingClientRect();
    const [x, y] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    return { x, y };
  };
  const binAt = (x: number, y: number) => boxes.find((b) => x >= b.x - 10 && x <= b.x + b.w + 10 && y >= b.ly - 6 && y <= b.ty + b.th + 14)?.id ?? null;

  const onDown = (uid: string) => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const w = toWorld(e);
    const p = pose.current[uid] ?? targets[uid];
    drag.current = { uid, id: e.pointerId, sx: w.x, sy: w.y, ox: p.x - w.x, oy: p.y - w.y, x: p.x, y: p.y, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const w = toWorld(e);
    if (!d.moved && Math.hypot(w.x - d.sx, w.y - d.sy) > 14) {
      d.moved = true;
      setDragUid(d.uid);
    }
    d.x = Math.max(60, Math.min(W - 60, w.x + d.ox));
    d.y = Math.max(60, Math.min(H - 50, w.y + d.oy));
    if (d.moved) {
      const b = binAt(w.x, w.y);
      if (b !== hover) setHover(b);
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    setDragUid(null);
    setHover(null);
    if (!d.moved) {
      // tap: select, or move the selected one back when it sits in a bin and is tapped again
      selectItem(d.uid);
      return;
    }
    const w = toWorld(e);
    const bin = binAt(w.x, w.y);
    if (bin) {
      if (placed[d.uid] !== bin) offer(d.uid, bin);
    } else if (placed[d.uid]) offer(d.uid, null);
  };

  const onBin = (id: string) => {
    if (selected) offer(selected, id);
  };

  const order = [...items].sort((a, b) => (a.uid === dragUid ? 1 : b.uid === dragUid ? -1 : a.uid === selected ? 1 : b.uid === selected ? -1 : 0));
  const selItem = items.find((i) => i.uid === selected);
  const selPose = selected ? targets[selected] : null;
  const leftOnTable = items.filter((i) => !placed[i.uid]).length;

  return (
    <g>
      {/* clicking empty table drops the selection */}
      <rect
        x={0}
        y={0}
        width={W}
        height={H}
        fill="transparent"
        onClick={() => {
          if (!selected) return;
          if (placed[selected]) offer(selected, null);
          else selectItem(null);
        }}
      />
      <Shelf boxes={boxes} counts={counts} armed={!!selected} hover={hover} onBin={onBin} />

      {/* table caption */}
      <g pointerEvents="none">
        <Pencil x={70} y={528} size={30} weight={700} color="#4a3415">
          {leftOnTable > 0 ? `Di meja: ${leftOnTable} benda` : 'Semua benda sudah di rak!'}
        </Pencil>
        <Pencil x={W - 70} y={528} anchor="end" size={26} color="#5b4220">
          {RULE_INFO[rule].long}
        </Pencil>
      </g>

      {selItem && selPose && (
        <g pointerEvents="none">
          <PaperSlip x={W / 2 - 230} y={500} w={460} h={56} tape={TAPES.kuning} seed={4}>
            <text x={W / 2} y={530} textAnchor="middle" dominantBaseline="middle" fontSize={28} fontWeight={700} fill="#222120" style={{ fontFamily: 'var(--font-hand)' }}>
              {placed[selItem.uid] ? 'Ketuk rak lain, atau ketuk meja' : 'Sekarang ketuk raknya ↑'}
            </text>
          </PaperSlip>
        </g>
      )}

      {order.map((it) => (
        <ItemNode key={it.uid} it={it} selected={selected === it.uid} lifted={dragUid === it.uid} setRef={(el) => (nodes.current[it.uid] = el)} handlers={{ onPointerDown: onDown(it.uid), onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp }} />
      ))}

      {hintUid && targets[hintUid] && (
        <g pointerEvents="none" className="pop-in">
          <PaperSlip x={Math.max(20, Math.min(W - 330, targets[hintUid].x - 155))} y={hintY(targets[hintUid].y)} w={310} h={58} tape={TAPES.biru} tilt={-1.5} seed={7}>
            <text x={Math.max(20, Math.min(W - 330, targets[hintUid].x - 155)) + 155} y={hintY(targets[hintUid].y) + 30} textAnchor="middle" dominantBaseline="middle" fontSize={30} fontWeight={700} fill="#222120" style={{ fontFamily: 'var(--font-hand)' }}>
              Coba lihat sisinya…
            </text>
          </PaperSlip>
        </g>
      )}
    </g>
  );
};

const ItemNode: React.FC<{ it: SortItem; selected: boolean; lifted: boolean; setRef: (el: SVGGElement | null) => void; handlers: React.SVGProps<SVGGElement> }> = ({ it, selected, lifted, setRef, handlers }) => (
  <g ref={setRef} {...handlers} style={{ cursor: lifted ? 'grabbing' : 'grab', touchAction: 'none' }}>
    {selected && <circle r={ITEM * 0.62} fill="#fde68a" opacity={0.55} stroke="#facc15" strokeWidth={5} />}
    {lifted && <ellipse cx={6} cy={ITEM * 0.5} rx={ITEM * 0.42} ry={12} fill="#3b2a14" opacity={0.2} style={{ filter: 'blur(6px)' }} />}
    {it.thing ? <Sticker id={it.thing} cx={0} cy={0} size={ITEM} /> : <SolidTile kind={it.solid} size={ITEM * 0.9} uid={it.uid} />}
    <rect x={-ITEM * 0.56} y={-ITEM * 0.56} width={ITEM * 1.12} height={ITEM * 1.12} fill="transparent" />
  </g>
);

export const RakScene: React.FC = () => {
  const plane = useUi((s) => s.plane);
  const fitW = Math.max(100, plane.freeW - 32);
  const fitH = Math.max(100, plane.h - (plane.top ?? TOP_PX) - DOCK_PX);
  const w = Math.round(Math.max(1240, Math.min(1600, (fitW / fitH) * H)) / 10) * 10;
  setWorldW(w);
  return (
    <Stage world={{ w, h: H }} bg={MEJA_BG()} paper={false}>
      <RakWorld key={w} />
    </Stage>
  );
};
