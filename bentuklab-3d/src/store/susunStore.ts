import { createStore } from './createStore';
import { registerReset } from './uiStore';
import type { CutShapeId, PatternId, Piece, PieceKind } from '../math/susun';

/* ============================================================================
 * Modul 3 store: 3A Studio Susun (pieces on the board) and 3B Gunting Ajaib
 * (chosen whole shape + applied cut lines). Animation requests (cut queue,
 * join) live here too so the dock and the scene stay in step.
 * ========================================================================== */

export type SusunLab = 'studio' | 'gunting';
export type StudioMode = 'pola' | 'bebas';

export interface SusunState {
  lab: SusunLab;
  mode: StudioMode;
  pattern: PatternId;
  /** pieces on the board, per mode */
  guided: Piece[];
  free: Piece[];
  nextId: number;
  selected: number[];
  /** tap several pieces to select them (Kreasi Bebas) */
  multi: boolean;
  /** tray piece chosen by a tap, placed by the next tap on the board */
  armed: PieceKind | null;
  childName: string;
  /* 3B */
  shape: CutShapeId;
  cuts: string[];
  recipe: string | null;
  /** cut lines waiting for the scissors animation */
  queue: string[];
  /** counter: the scene animates the pieces back together, then clears the cuts */
  joinReq: number;
  /** sentence shown after "Satukan Lagi" until the next cut */
  joined: string | null;
}

const initial: SusunState = {
  lab: 'studio',
  mode: 'pola',
  pattern: 'persegi2',
  guided: [],
  free: [],
  nextId: 1,
  selected: [],
  multi: false,
  armed: null,
  childName: '',
  shape: 'persegi',
  cuts: [],
  recipe: null,
  queue: [],
  joinReq: 0,
  joined: null,
};

export const susunStore = createStore<SusunState>(initial, 'bentuklab_susun_v1', (s) => ({
  lab: s.lab,
  mode: s.mode,
  pattern: s.pattern,
  guided: s.guided,
  free: s.free,
  nextId: s.nextId,
  childName: s.childName,
  shape: s.shape,
  cuts: s.cuts,
}));

export const useSusun = susunStore.use;
export const setSusun = susunStore.set;
export const getSusun = susunStore.get;

/** The pieces list of the current studio mode. */
export const boardKey = (s: SusunState): 'guided' | 'free' => (s.mode === 'pola' ? 'guided' : 'free');
export const boardPieces = (s: SusunState) => s[boardKey(s)];

export function setPieces(fn: (ps: Piece[]) => Piece[]) {
  setSusun((s) => ({ [boardKey(s)]: fn(boardPieces(s)) }) as Partial<SusunState>);
}

registerReset('susun', () =>
  setSusun((s) => ({
    guided: [],
    free: [],
    selected: [],
    armed: null,
    cuts: [],
    queue: [],
    recipe: null,
    joined: null,
    joinReq: s.joinReq,
  })),
);
