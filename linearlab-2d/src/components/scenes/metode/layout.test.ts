import { describe, expect, it } from 'vitest';
import { makePlaneMap } from '../../canvas/PlaneCanvas';
import { fitViewInRect, workRect } from './layout';

describe('fitViewInRect', () => {
  it('puts every point inside the target rectangle', () => {
    const plane = { w: 1280, h: 800, freeW: 916 };
    const rect = workRect(plane);
    const pts: Array<[number, number]> = [
      [0, 0],
      [19000 / 3, 0],
      [0, 9500],
      [9000, 0],
      [0, 4500],
      [5000, 2000],
    ];
    const view = fitViewInRect(pts, rect, plane);
    const map = makePlaneMap(view, plane.w, plane.h, plane.freeW);
    for (const [x, y] of pts) {
      const [px, py] = map.toPx(x, y);
      expect(px).toBeGreaterThanOrEqual(rect.x - 1e-6);
      expect(px).toBeLessThanOrEqual(rect.x + rect.w + 1e-6);
      expect(py).toBeGreaterThanOrEqual(rect.y - 1e-6);
      expect(py).toBeLessThanOrEqual(rect.y + rect.h + 1e-6);
    }
  });
  it('respects the minimum span for a single point', () => {
    const plane = { w: 1280, h: 800, freeW: 916 };
    const v = fitViewInRect([[2, 3]], workRect(plane), plane, 6);
    expect(v.spanX).toBeGreaterThanOrEqual(6);
  });
});
