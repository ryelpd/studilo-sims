import { hasilOf, storyOf, type CeritaState } from '../../store/labStore';
import type { Actor, SceneId } from '../../math/cerita';
import type { BendaId } from '../kit/benda';
import type { Pose } from '../kit/gerak';

/* Geometry of the story picture (own units, 1304 × 560), shared by the stage and the PNG card. */
export const PIC = { x: 48, y: 122, w: 1304, h: 560 };

export interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Tata {
  props: Array<{ x: number; y: number; w: number; h: number }>;
  cells: Cell[];
}

function grid(x: number, y: number, cw: number, ch: number, cols: number): Cell[] {
  return Array.from({ length: cols * 2 }, (_, i) => ({ x: x + (i % cols) * cw, y: y + Math.floor(i / cols) * ch, w: cw, h: ch }));
}

function boxes(w: number, h: number, y: number, inner: { x: number; y: number; w: number; h: number }): Tata {
  const gap = 28;
  const x0 = (PIC.w - 2 * w - gap) / 2;
  const props = [0, 1].map((k) => ({ x: x0 + k * (w + gap), y, w, h }));
  return { props, cells: props.flatMap((p) => grid(p.x + inner.x * w, p.y + inner.y * h, (inner.w * w) / 5, (inner.h * h) / 2, 5)) };
}

const BUS_W = 1230;
const BUS_H = (BUS_W * 429) / 1280;
export const TATA: Record<SceneId, Tata> = {
  bus: (() => {
    const x = 37;
    const y = 74;
    // ten-frame order: seats 1–5 / 6–10 at the back, 11–15 / 16–20 at the front
    const cw = (BUS_W * 0.7) / 10;
    const ch = 108;
    const left = grid(x + BUS_W * 0.026, y + 50, cw, ch, 5);
    const right = grid(x + BUS_W * 0.026 + 5 * cw + 14, y + 50, cw, ch, 5);
    return { props: [{ x, y, w: BUS_W, h: BUS_H }], cells: [...left, ...right] };
  })(),
  panen: boxes(560, (560 * 785) / 1280, 96, { x: 0.092, y: 0.15, w: 0.816, h: 0.64 }),
  rak: boxes(560, (560 * 745) / 1280, 118, { x: 0.112, y: 0.12, w: 0.8, h: 0.67 }),
};

const KIDS = [1, 4, 2, 6, 3, 5] as const;
export const gambar = (actor: Actor, i: number): BendaId => (actor === 'anak' ? `anak_${KIDS[(i + Math.floor(i / 10)) % 6]}` : actor);

export interface Tokoh extends Pose {
  id: number;
  inside: boolean;
}

/** Every object of the story: in its cell, or outside in a row in front. */
export function tokohOf(s: CeritaState): Tokoh[] {
  const st = storyOf(s);
  const { cells } = TATA[s.scene];
  const kids = st.actor === 'anak';
  const total = s.sign === '+' ? st.a + st.b : st.a;
  const nIn = hasilOf(s);
  const nOut = total - nIn;
  return Array.from({ length: total }, (_, i) => {
    if (i < nIn) {
      const c = cells[i];
      return { id: i, inside: true, x: c.x + c.w / 2, y: kids ? c.y + 118 : c.y + c.h / 2 + 2, s: kids ? 210 : Math.min(c.w, c.h) * 0.88 };
    }
    const k = i - nIn;
    const step = kids ? 104 : 104;
    return { id: i, inside: false, x: PIC.w / 2 + (k - (nOut - 1) / 2) * step, y: kids ? 474 : 498, s: kids ? 158 : 92 };
  });
}
/** The window opening of a bus seat. */
export const jendela = (c: Cell) => ({ x: c.x + 6, y: c.y + 7, w: c.w - 12, h: c.h - 14 });
