import { createStore } from './createStore';

/** Finger-pad strokes (0…1 of the pad), shared by the pad, the stage and the PNG card. */
export type Stroke = [number, number][];
export type PadId = 'hitung' | 'operasi' | 'cerita';
export const pad = createStore<Record<PadId, Stroke[]>>({ hitung: [], operasi: [], cerita: [] });
export const clearPad = (id: PadId) => {
  if (pad.get()[id].length) pad.set({ [id]: [] });
};
/** Height / width of the writing area. */
export const PAD_RATIO = 0.72;
export const strokeD = (s: Stroke, w: number, h: number) => s.map(([x, y], i) => `${i ? 'L' : 'M'} ${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`).join(' ') + (s.length === 1 ? ' l 0.1 0' : '');
