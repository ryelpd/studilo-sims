import type { IndraId } from '../../math/indra';
import type { V3 } from './model';
import type { Pose } from './orang';
import { kedip, santai } from './tokoh';

/* How a child uses each of the senses. `pada` = where the thing is, seen from the child (x to its left, z in front). */
const sisi = (p: V3, a: V3): [V3, V3] => [p, a];
export function pakai(i: IndraId | null, t: number, pada: V3 = [0, 1.5, 0.8], cocok = true): Pose {
  const b = santai(t);
  const [kiri, kanan] = b.tangan!;
  const toleh = Math.atan2(pada[0], Math.max(0.3, pada[2])) * 0.55;
  if (!i) return { ...b, raut: 'biasa', mata: kedip(t) };
  if (!cocok) return { ...b, tangan: sisi([0.24, 1.78 + 0.015 * Math.sin(t * 5), 0.42], kanan), siku: [[1, -0.7, 0.1], [-0.5, -0.3, -1]], teleng: 0.16 + 0.03 * Math.sin(t * 1.6), toleh: toleh * 0.5, raut: 'biasa', mata: kedip(t) };
  const u = Math.sin(t * 2.4);
  switch (i) {
    // shades the eyes and leans forward to look
    case 'mata': return { ...b, condong: 0.08, tangan: sisi(kiri, [-0.34, 2.36, 0.4]), siku: [[0.5, -0.3, -1], [-1, 0.1, 0.1]], toleh: toleh + 0.1 * Math.sin(t * 1.1), raut: 'senang', mata: kedip(t) * 1.08 };
    case 'telinga': return { ...b, miring: -0.05, tangan: sisi([0.6, 2.06 + 0.01 * u, 0.12], kanan), siku: [[1, -0.4, 0], [-0.5, -0.3, -1]], teleng: -0.14 + 0.03 * u, toleh: -0.25, raut: 'senang', mata: kedip(t) };
    case 'hidung': return { ...b, condong: 0.12 + 0.03 * u, tunduk: -0.08 - 0.05 * u, toleh, raut: 'biasa', mata: 0.05 };
    case 'lidah': return { ...b, condong: 0.06, tangan: sisi([0.16, 1.86 + 0.03 * u, 0.5], kanan), siku: [[1, -0.6, 0], [-0.5, -0.3, -1]], tunduk: 0.03 * u, raut: 'senang', mata: kedip(t) };
    default: return { ...b, condong: 0.12, tangan: sisi([pada[0] * 0.7 + 0.12 * Math.sin(t * 2), pada[1] + 0.06 * Math.cos(t * 2), pada[2] * 0.8], kanan), siku: [[0.6, -0.8, -0.2], [-0.5, -0.3, -1]], toleh, tunduk: 0.12, raut: 'senang', mata: kedip(t) };
  }
}
