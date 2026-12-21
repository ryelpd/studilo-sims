import { G, PIECE, mean, normRot, patternFill, pieceCorners, seatInSlot, slotWorld, snapDelta, type Piece, type PieceKind } from '../../../math/susun';
import { PATTERN } from '../../../math/susun';
import type { Pt } from '../../../math/shapes';
import { sayText } from '../../../math/speech';
import { boardPieces, getSusun, setPieces, setSusun } from '../../../store/susunStore';

/* ============================================================================
 * 3A layout (world 1400 × 950) and the piece actions shared by the scene and
 * the dock: add, snap, rotate, flip, delete.
 * ========================================================================== */

export const WORLD = { w: 1400, h: 950 };
export const BOARD = { x: 60, y: 120, cols: 10, rows: 9, g: G };
export const BOARD_W = BOARD.cols * G;
export const BOARD_H = BOARD.rows * G;
/** pattern origin (a grid point near the board centre) */
export const ORIGIN: Pt = [BOARD.x + 5 * G, BOARD.y + 6 * G];
export const TRAY = { x: 900, y: 96, w: 470, h: 840 };

export const inBoard = (x: number, y: number, pad = 0) => x > BOARD.x - pad && x < BOARD.x + BOARD_W + pad && y > BOARD.y - pad && y < BOARD.y + BOARD_H + pad;

const clampPivot = (p: Piece): Piece => ({
  ...p,
  x: Math.max(BOARD.x + 30, Math.min(BOARD.x + BOARD_W - 30, p.x)),
  y: Math.max(BOARD.y + 30, Math.min(BOARD.y + BOARD_H - 30, p.y)),
});

/** Seat / snap the given pieces (magnet), keep them on the board. */
export function snapPieces(ids: number[]) {
  const s = getSusun();
  const all = boardPieces(s);
  const moving = all.filter((p) => ids.includes(p.id)).map(clampPivot);
  if (!moving.length) return;
  const others = all.filter((p) => !ids.includes(p.id));
  let dx = 0;
  let dy = 0;
  let seated = false;
  if (s.mode === 'pola' && moving.length === 1) {
    const fill = patternFill(s.pattern, others, ORIGIN);
    const taken = new Set<string>();
    fill.filled.forEach((f, oi) => f.forEach((v, si) => v && taken.add(`${oi}:${si}`)));
    const seat = seatInSlot(moving[0], s.pattern, ORIGIN, taken);
    if (seat) {
      dx = seat.x - moving[0].x;
      dy = seat.y - moving[0].y;
      seated = true;
    }
  }
  if (!seated) {
    const targets: Pt[] = others.flatMap((p) => pieceCorners(p));
    if (s.mode === 'pola') PATTERN[s.pattern].options.forEach((o) => o.forEach((sl) => targets.push(...slotWorld(sl, ORIGIN))));
    [dx, dy] = snapDelta(
      moving.flatMap((p) => pieceCorners(p)),
      targets,
      { x: BOARD.x, y: BOARD.y, g: G },
      G * 0.5,
    );
  }
  const moved = new Map(moving.map((p) => [p.id, { ...p, x: p.x + dx, y: p.y + dy }]));
  setPieces((ps) => ps.map((p) => moved.get(p.id) ?? p));
}

export function addPiece(kind: PieceKind, x: number, y: number): number {
  const s = getSusun();
  const id = s.nextId;
  const p: Piece = { id, kind, x, y, rot: 0, flip: false };
  setSusun({ nextId: id + 1, selected: [id], armed: null });
  setPieces((ps) => [...ps, p]);
  snapPieces([id]);
  sayText(PIECE[kind].name);
  return id;
}

export function selectedPieces(): Piece[] {
  const s = getSusun();
  return boardPieces(s).filter((p) => s.selected.includes(p.id));
}

/** Turn the selection by deg (around its middle). */
export function rotateSelected(deg: number) {
  const sel = selectedPieces();
  if (!sel.length) return;
  const c = mean(sel.map((p) => [p.x, p.y] as Pt));
  const a = (deg * Math.PI) / 180;
  const cs = Math.cos(a);
  const sn = Math.sin(a);
  const next = new Map(
    sel.map((p) => {
      const dx = p.x - c[0];
      const dy = p.y - c[1];
      return [p.id, { ...p, x: c[0] + dx * cs - dy * sn, y: c[1] + dx * sn + dy * cs, rot: normRot(p.rot + deg) }];
    }),
  );
  setPieces((ps) => ps.map((p) => next.get(p.id) ?? p));
  snapPieces(sel.map((p) => p.id));
}

/** Set an absolute angle (rotate handle) without snapping. */
export function setRotation(id: number, rot: number) {
  setPieces((ps) => ps.map((p) => (p.id === id ? { ...p, rot } : p)));
}

/** Mirror the selection left ↔ right. */
export function flipSelected() {
  const sel = selectedPieces();
  if (!sel.length) return;
  const cx = mean(sel.map((p) => [p.x, p.y] as Pt))[0];
  const next = new Map(sel.map((p) => [p.id, { ...p, x: 2 * cx - p.x, flip: !p.flip, rot: normRot(-p.rot) }]));
  setPieces((ps) => ps.map((p) => next.get(p.id) ?? p));
  snapPieces(sel.map((p) => p.id));
}

export function deleteSelected() {
  const s = getSusun();
  if (!s.selected.length) return;
  setPieces((ps) => ps.filter((p) => !s.selected.includes(p.id)));
  setSusun({ selected: [] });
}

export function clearBoard() {
  setPieces(() => []);
  setSusun({ selected: [], armed: null });
}
