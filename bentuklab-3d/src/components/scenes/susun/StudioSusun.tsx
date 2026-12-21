import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { Stage, useFrame, useStage } from '../../canvas/Stage';
import { MEJA_BG } from '../../kit/Meja';
import { FlatDefs, INK } from '../../kit/flat';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { G, PATTERN, PIECE, PIECE_KINDS, len, patternFill, patternKinds, pieceOutline, pointInPoly, slotWorld, sub, normRot, type Piece, type PieceKind } from '../../../math/susun';
import type { Pt } from '../../../math/shapes';
import { sayText } from '../../../math/speech';
import { boardPieces, getSusun, setPieces, setSusun, useSusun } from '../../../store/susunStore';
import { BOARD, BOARD_H, BOARD_W, ORIGIN, TRAY, WORLD, addPiece, inBoard, setRotation, snapPieces } from './actions';
import { PaperPoly, polyPath } from './paper';

/* ============================================================================
 * Sub-Lab 3A Studio Susun (magnetic tangram). One pointer controller on top
 * of the artboard does all hit-testing, so every piece works with drag AND
 * with tap → tap: tray piece → board spot, placed piece → new spot.
 * ========================================================================== */

const TRAY_S = 0.5; // tray pieces are drawn smaller
const CELL = { w: 220, h: 162, x0: TRAY.x + 15, y0: TRAY.y + 92 };
const HANDLE_R = 30;

const radiusOf = (p: Piece) => Math.max(...PIECE[p.kind].outline.map((q) => len(q))) * G;

/** Handle position above a piece (or below when it would leave the board). */
function handlePos(p: Piece): Pt {
  const r = radiusOf(p) + 52;
  return p.y - r < BOARD.y + 10 ? [p.x, p.y + r] : [p.x, p.y - r];
}

function trayKinds(mode: 'pola' | 'bebas', pattern: keyof typeof PATTERN): PieceKind[] {
  return mode === 'pola' ? patternKinds(pattern) : PIECE_KINDS;
}
function trayCell(i: number): { cx: number; cy: number } {
  return { cx: CELL.x0 + (i % 2) * CELL.w + CELL.w / 2, cy: CELL.y0 + Math.floor(i / 2) * CELL.h + 62 };
}
/** How many of a kind the pattern needs (largest over its options). */
function needCount(pattern: keyof typeof PATTERN, k: PieceKind): number {
  return Math.max(...PATTERN[pattern].options.map((o) => o.filter((s) => s.kind === k).length));
}
const twoLines = (name: string): string[] => {
  if (name.length <= 13) return [name];
  const i = name.indexOf(' ');
  return i > 0 ? [name.slice(0, i), name.slice(i + 1)] : [name];
};

type Drag =
  | { type: 'piece'; id: number; start: Pt; last: Pt; moved: boolean; ids: number[] }
  | { type: 'rotate'; id: number; a0: number; rot0: number; centre: Pt }
  | { type: 'tray'; kind: PieceKind; start: Pt; at: Pt; moved: boolean }
  | { type: 'board'; start: Pt; moved: boolean }
  | null;

const Controller: React.FC<{ onGhost: (g: { kind: PieceKind; at: Pt } | null) => void }> = ({ onGhost }) => {
  const map = useStage();
  const drag = useRef<Drag>(null);
  const toW = (e: React.PointerEvent): Pt => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const r = svg.getBoundingClientRect();
    return map.toWorld(e.clientX - r.left, e.clientY - r.top);
  };

  const down = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const w = toW(e);
    const s = getSusun();
    const pieces = boardPieces(s);
    // 1. rotate handle of a single selection
    if (s.selected.length === 1) {
      const p = pieces.find((q) => q.id === s.selected[0]);
      if (p) {
        const h = handlePos(p);
        if (len(sub(w, h)) < HANDLE_R + 26) {
          drag.current = { type: 'rotate', id: p.id, a0: Math.atan2(w[1] - p.y, w[0] - p.x), rot0: p.rot, centre: [p.x, p.y] };
          return;
        }
      }
    }
    // 2. a piece (top-most first; a small halo makes thin pieces easy to grab)
    const order = [...pieces].sort((a, b) => Number(s.selected.includes(a.id)) - Number(s.selected.includes(b.id)));
    for (let i = order.length - 1; i >= 0; i--) {
      const p = order[i];
      if (pointInPoly(w, pieceOutline(p)) || len(sub(w, [p.x, p.y])) < 34) {
        drag.current = { type: 'piece', id: p.id, start: w, last: w, moved: false, ids: [] };
        return;
      }
    }
    // 3. tray
    const kinds = trayKinds(s.mode, s.pattern);
    for (let i = 0; i < kinds.length; i++) {
      const c = trayCell(i);
      if (Math.abs(w[0] - c.cx) < CELL.w / 2 && Math.abs(w[1] - (c.cy + 14)) < CELL.h / 2) {
        drag.current = { type: 'tray', kind: kinds[i], start: w, at: w, moved: false };
        return;
      }
    }
    drag.current = { type: 'board', start: w, moved: false };
  };

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const w = toW(e);
    if (d.type === 'rotate') {
      const a = Math.atan2(w[1] - d.centre[1], w[0] - d.centre[0]);
      setRotation(d.id, d.rot0 + ((a - d.a0) * 180) / Math.PI);
      return;
    }
    if (d.type === 'tray') {
      if (!d.moved && len(sub(w, d.start)) > 14) d.moved = true;
      d.at = w;
      if (d.moved) onGhost({ kind: d.kind, at: w });
      return;
    }
    if (d.type === 'piece') {
      if (!d.moved && len(sub(w, d.start)) > 10) {
        d.moved = true;
        const s = getSusun();
        // drag the whole selection when the piece is part of it, else just this piece
        const ids = s.selected.includes(d.id) ? s.selected : [d.id];
        if (!s.selected.includes(d.id)) setSusun({ selected: s.multi ? [...s.selected, d.id] : [d.id] });
        d.ids = s.multi && s.selected.includes(d.id) ? ids : s.selected.includes(d.id) ? ids : [d.id];
      }
      if (d.moved) {
        const dx = w[0] - d.last[0];
        const dy = w[1] - d.last[1];
        d.last = w;
        setPieces((ps) => ps.map((p) => (d.ids.includes(p.id) ? { ...p, x: p.x + dx, y: p.y + dy } : p)));
      }
      return;
    }
    if (d.type === 'board' && len(sub(w, d.start)) > 14) d.moved = true;
  };

  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const w = toW(e);
    const s = getSusun();
    if (d.type === 'rotate') {
      const p = boardPieces(s).find((q) => q.id === d.id);
      if (p) {
        setRotation(d.id, normRot(Math.round(p.rot / 45) * 45));
        snapPieces([d.id]);
      }
      return;
    }
    if (d.type === 'tray') {
      onGhost(null);
      if (d.moved) {
        if (inBoard(w[0], w[1])) addPiece(d.kind, w[0], w[1]);
      } else {
        const on = s.armed === d.kind ? null : d.kind;
        setSusun({ armed: on, selected: [] });
        if (on) sayText(`${PIECE[on].name}. Ketuk papan untuk menaruhnya.`);
      }
      return;
    }
    if (d.type === 'piece') {
      if (d.moved) {
        if (w[0] > TRAY.x - 10 && !inBoard(w[0], w[1])) {
          // back to the tray: the pieces go away
          setPieces((ps) => ps.filter((p) => !d.ids.includes(p.id)));
          setSusun({ selected: [] });
        } else snapPieces(d.ids);
        return;
      }
      // a tap: select / toggle
      if (s.multi) setSusun({ selected: s.selected.includes(d.id) ? s.selected.filter((x) => x !== d.id) : [...s.selected, d.id], armed: null });
      else if (s.selected.length === 1 && s.selected[0] === d.id) setSusun({ selected: [] });
      else {
        setSusun({ selected: [d.id], armed: null });
        const p = boardPieces(s).find((q) => q.id === d.id);
        if (p) sayText(PIECE[p.kind].name);
      }
      return;
    }
    // board / empty table
    if (d.moved) return;
    if (!inBoard(w[0], w[1])) {
      setSusun({ selected: [], armed: null });
      return;
    }
    if (s.armed) {
      addPiece(s.armed, w[0], w[1]);
      return;
    }
    if (s.selected.length) {
      // tap-to-place: move the selection so its middle lands on the tap
      const sel = boardPieces(s).filter((p) => s.selected.includes(p.id));
      const cx = sel.reduce((a, p) => a + p.x, 0) / sel.length;
      const cy = sel.reduce((a, p) => a + p.y, 0) / sel.length;
      setPieces((ps) => ps.map((p) => (s.selected.includes(p.id) ? { ...p, x: p.x + w[0] - cx, y: p.y + w[1] - cy } : p)));
      snapPieces(s.selected);
    }
  };

  return <rect x={0} y={0} width={WORLD.w} height={WORLD.h} fill="transparent" style={{ touchAction: 'none', cursor: 'pointer' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />;
};

/** Board grid lines (one cell = one grid unit). */
const BoardGrid: React.FC = () => {
  const lines: string[] = [];
  for (let i = 0; i <= BOARD.cols; i++) lines.push(`M ${BOARD.x + i * G} ${BOARD.y} V ${BOARD.y + BOARD_H}`);
  for (let j = 0; j <= BOARD.rows; j++) lines.push(`M ${BOARD.x} ${BOARD.y + j * G} H ${BOARD.x + BOARD_W}`);
  const dots: Pt[] = [];
  for (let i = 0; i <= BOARD.cols; i++) for (let j = 0; j <= BOARD.rows; j++) dots.push([BOARD.x + i * G, BOARD.y + j * G]);
  return (
    <g pointerEvents="none">
      <path d={lines.join(' ')} stroke="#3b6ea5" strokeOpacity={0.16} strokeWidth={1.5} />
      {dots.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2.6} fill="#3b6ea5" fillOpacity={0.3} />
      ))}
    </g>
  );
};

const Sparkles: React.FC<{ around: Pt[] }> = ({ around }) => {
  const [t, setT] = useState(0);
  useFrame((_, tt) => setT(tt));
  const star = (x: number, y: number, r: number) => {
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rr = i % 2 ? r * 0.42 : r;
      pts.push(`${x + rr * Math.cos(a)},${y + rr * Math.sin(a)}`);
    }
    return pts.join(' ');
  };
  return (
    <g pointerEvents="none">
      {around.map(([x, y], i) => {
        const k = 0.6 + 0.4 * Math.sin(t * 3 + i * 1.7);
        return <polygon key={i} points={star(x, y, 18 * k + 6)} fill={['#facc15', '#f472b6', '#38bdf8', '#4ade80'][i % 4]} stroke="#fff" strokeWidth={3} opacity={0.95} />;
      })}
    </g>
  );
};

/** Dashed silhouette of the guided pattern with faint coloured hints. */
const Silhouette: React.FC<{ pieces: Piece[] }> = ({ pieces }) => {
  const pattern = useSusun((s) => s.pattern);
  const pat = PATTERN[pattern];
  const fill = useMemo(() => patternFill(pattern, pieces, ORIGIN), [pattern, pieces]);
  const outline = pat.outline.map((p) => [ORIGIN[0] + p[0] * G, ORIGIN[1] + p[1] * G] as Pt);
  const done = fill.complete >= 0;
  const opt = pat.options[fill.best];
  const xs = outline.map((p) => p[0]);
  const ys = outline.map((p) => p[1]);
  const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  return (
    <g pointerEvents="none">
      <path d={polyPath(outline)} fill={done ? '#dcfce7' : '#fffbeb'} stroke="#fff" strokeWidth={16} strokeLinejoin="round" opacity={0.9} />
      {!done &&
        opt.map((sl, i) =>
          fill.filled[fill.best][i] ? null : (
            <path key={i} d={polyPath(slotWorld(sl, ORIGIN))} fill={PIECE[sl.kind].color} fillOpacity={0.14} stroke="#64748b" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="6 8" strokeLinejoin="round" />
          ),
        )}
      <path d={polyPath(outline)} fill="none" stroke={done ? '#16a34a' : INK} strokeWidth={done ? 6 : 4} strokeDasharray={done ? undefined : '16 10'} strokeLinejoin="round" opacity={done ? 1 : 0.7} />
      {done && <Sparkles around={[[box.x0 - 30, box.y0 + 10], [box.x1 + 30, box.y0 + 30], [box.x1 + 20, box.y1 - 10], [box.x0 - 24, box.y1 - 30], [(box.x0 + box.x1) / 2, box.y0 - 34]]} />}
    </g>
  );
};

const Tray: React.FC = () => {
  const mode = useSusun((s) => s.mode);
  const pattern = useSusun((s) => s.pattern);
  const armed = useSusun((s) => s.armed);
  const kinds = trayKinds(mode, pattern);
  const h = Math.min(TRAY.h, 92 + Math.ceil(kinds.length / 2) * CELL.h + 96);
  const hint = armed ? ['Ketuk papan untuk', `menaruh ${PIECE[armed].name}`] : ['Seret ke papan, atau', 'ketuk lalu ketuk papan'];
  return (
    <g pointerEvents="none">
      <PaperSlip x={TRAY.x} y={TRAY.y} w={TRAY.w} h={h} tape={TAPES.hijau} seed={7} tilt={0.4}>
        <HandTitle x={TRAY.x + 28} y={TRAY.y + 50} text="Keping Kertas" size={34} color="#86efac" />
        {kinds.map((k, i) => {
          const c = trayCell(i);
          const on = armed === k;
          const pts = pieceOutline({ id: 0, kind: k, x: c.cx, y: c.cy - 20, rot: 0, flip: false }, G * TRAY_S);
          const lines = twoLines(PIECE[k].name);
          const need = mode === 'pola' ? needCount(pattern, k) : 0;
          return (
            <g key={k}>
              <rect x={c.cx - CELL.w / 2 + 8} y={c.cy - 62} width={CELL.w - 16} height={CELL.h - 10} rx={18} fill={on ? '#dcfce7' : '#f8fafc'} stroke={on ? '#16a34a' : '#e2e8f0'} strokeWidth={on ? 4 : 2} />
              <PaperPoly pts={pts} color={PIECE[k].color} lift={on ? 1.2 : 0.5} edge={7} />
              {lines.map((l, j) => (
                <text key={j} x={c.cx} y={c.cy + 56 + j * 24 - (lines.length - 1) * 6} textAnchor="middle" fontSize={23} fontWeight={700} fill="#1e293b">
                  {l}
                </text>
              ))}
              {need > 0 && (
                <g>
                  <circle cx={c.cx + CELL.w / 2 - 26} cy={c.cy - 44} r={22} fill="#16a34a" stroke="#fff" strokeWidth={3} />
                  <text x={c.cx + CELL.w / 2 - 26} y={c.cy - 43} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={800} fill="#fff">
                    ×{need}
                  </text>
                </g>
              )}
            </g>
          );
        })}
        {hint.map((t, i) => (
          <Pencil key={i} x={TRAY.x + TRAY.w / 2} y={TRAY.y + h - 62 + i * 29} anchor="middle" size={25} color={armed ? '#15803d' : '#45433f'} weight={armed ? 700 : 400}>
            {t}
          </Pencil>
        ))}
      </PaperSlip>
    </g>
  );
};

export const StudioSusun: React.FC = () => {
  const mode = useSusun((s) => s.mode);
  const pattern = useSusun((s) => s.pattern);
  const pieces = useSusun((s) => (s.mode === 'pola' ? s.guided : s.free));
  const selected = useSusun((s) => s.selected);
  const name = useSusun((s) => s.childName);
  const [ghost, setGhost] = useState<{ kind: PieceKind; at: Pt } | null>(null);

  // gentle celebration when the guided pattern is full
  const complete = useMemo(() => (mode === 'pola' ? patternFill(pattern, pieces, ORIGIN).complete : -1), [mode, pattern, pieces]);
  const was = useRef(complete);
  useEffect(() => {
    if (complete >= 0 && was.current < 0) sayText(`Polanya penuh! ${PATTERN[pattern].sentence}`);
    was.current = complete;
  }, [complete, pattern]);

  const order = [...pieces].sort((a, b) => Number(selected.includes(a.id)) - Number(selected.includes(b.id)));
  const single = selected.length === 1 ? pieces.find((p) => p.id === selected[0]) : undefined;
  const title = mode === 'pola' ? `Pola: ${PATTERN[pattern].name}` : name.trim() ? `Karya ${name.trim()}` : 'Kreasi Bebas';

  return (
    <Stage world={WORLD} bg={MEJA_BG()}>
      <FlatDefs />
      <PaperSlip x={BOARD.x - 24} y={BOARD.y - 70} w={BOARD_W + 48} h={BOARD_H + 94} tape={TAPES.biru} tapeAt="corners" seed={3} tilt={-0.3}>
        <BoardGrid />
      </PaperSlip>
      <HandTitle x={BOARD.x + 6} y={BOARD.y - 34} text={title} size={34} color="#86efac" />
      {mode === 'pola' && <Silhouette pieces={pieces} />}
      {order.map((p) => (
        <PaperPoly key={p.id} pts={pieceOutline(p)} color={PIECE[p.kind].color} lift={selected.includes(p.id) ? 1.4 : 0.6} selected={selected.includes(p.id)} />
      ))}
      {single && (
        <g pointerEvents="none">
          <line x1={single.x} y1={single.y} x2={handlePos(single)[0]} y2={handlePos(single)[1]} stroke="#16a34a" strokeWidth={3} strokeDasharray="5 6" />
          <circle cx={single.x} cy={single.y} r={7} fill="#16a34a" stroke="#fff" strokeWidth={3} />
          <circle cx={handlePos(single)[0]} cy={handlePos(single)[1]} r={HANDLE_R} fill="#fff" stroke="#16a34a" strokeWidth={4} filter="url(#soft-shadow)" />
          <RotateCw x={handlePos(single)[0] - 18} y={handlePos(single)[1] - 18} width={36} height={36} color="#15803d" strokeWidth={2.6} />
        </g>
      )}
      {complete >= 0 && (
        <g pointerEvents="none">
          <PaperSlip x={BOARD.x + BOARD_W / 2 - 170} y={BOARD.y + 26} w={340} h={74} tape={TAPES.merah} seed={11} tilt={-1.5}>
            <HandTitle x={BOARD.x + BOARD_W / 2} y={BOARD.y + 64} text="Polanya penuh!" size={40} anchor="middle" color="#fde047" />
          </PaperSlip>
        </g>
      )}
      <Tray />
      {ghost && <PaperPoly pts={pieceOutline({ id: -1, kind: ghost.kind, x: ghost.at[0], y: ghost.at[1], rot: 0, flip: false })} color={PIECE[ghost.kind].color} lift={1.6} opacity={0.9} />}
      <Controller onGhost={setGhost} />
    </Stage>
  );
};
