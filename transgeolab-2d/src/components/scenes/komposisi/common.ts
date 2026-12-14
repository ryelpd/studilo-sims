import { Pt, Transform, applyAll, center } from '../../../math/transform';
import { chainImages } from '../../../math/composition';
import { BATIK_FABRIC, DENAH_PLAN, FOTO_RECT, ROBOT_LEVELS, TABLE, billiardShot } from '../../../math/scenarios';
import { COLORS } from '../../canvas/geoParts';
import type { KompState } from '../../../store/komposisiStore';

/** Colour of the image after step i (0 = pre-image A, 1 = A', 2 = A'', 3 = A'''). */
export const CHAIN_COLORS = [COLORS.pre, COLORS.img, COLORS.img2, '#db2777'] as const;
export const CHAIN_TEXT = ['text-blue-700', 'text-teal-700', 'text-orange-600', 'text-pink-600'] as const;

export const dilatasiOf = (k: number, c: Pt): Transform => ({
  kind: 'dilatasi',
  center: c.x === 0 && c.y === 0 ? 'O' : 'P',
  cx: c.x,
  cy: c.y,
  k,
});

export function denahShape(s: Pick<KompState, 'denahMode'>): Pt[] {
  return s.denahMode === 'denah' ? DENAH_PLAN : FOTO_RECT;
}

export function denahCenter(s: Pick<KompState, 'denahMode' | 'denahCenter'>): Pt {
  return s.denahCenter === 'O' ? { x: 0, y: 0 } : denahShape(s)[0];
}

/** Points the camera should frame for the active scenario. */
export function framePoints(s: KompState): Pt[] {
  switch (s.scenario) {
    case 'studio': {
      const ts = s.steps.map((st) => st.t);
      const pts = chainImages(s.pre, ts).flat();
      for (const t of ts) if (t.kind === 'rotasi' || t.kind === 'dilatasi') pts.push(center(t));
      return pts;
    }
    case 'robot': {
      const lv = ROBOT_LEVELS[s.robotLevel] ?? ROBOT_LEVELS[0];
      return [
        { x: 0, y: 0 },
        { x: lv.w + 0.6, y: lv.h + 0.6 },
      ];
    }
    case 'batik':
      return [
        { x: -0.6, y: -0.6 },
        { x: BATIK_FABRIC.w + 0.6, y: BATIK_FABRIC.h + 0.6 },
      ];
    case 'denah': {
      const pre = denahShape(s);
      const c = denahCenter(s);
      return [...pre, ...applyAll(dilatasiOf(s.denahK, c), pre), c, { x: 0, y: 0 }];
    }
    case 'biliar': {
      const shot = billiardShot(s.ball, s.pocket, s.cushions);
      return [{ x: -0.8, y: -0.8 }, { x: TABLE.w + 0.8, y: TABLE.h + 0.8 }, ...shot.virtuals];
    }
  }
}
