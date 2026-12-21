import { solidDims } from '../../three/Solid3D';
import { stickerAspect } from '../../kit/sticker';
import { isThingKind, type PodiumKind } from '../../../math/kelompok';

/** Height and width (3D units, 1 ≈ 10 cm) of a podium object of `size`. */
export function objDims(kind: PodiumKind, size: number): { h: number; w: number } {
  if (isThingKind(kind)) {
    const h = size * 1.35;
    return { h, w: h / stickerAspect(kind) };
  }
  const d = solidDims(kind, size);
  return { h: d.h, w: d.w };
}

/** Rounded height in cm for the labels (1 unit ≈ 10 cm). */
export const heightCm = (kind: PodiumKind, size: number) => Math.round(objDims(kind, size).h * 10);

/** Distinct colours for the height lines, one per place. */
export const LINE_COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'];
