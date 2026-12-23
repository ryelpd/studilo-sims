import type { Gaya, Pose, Ujung } from './orang';
import type { V3 } from './model';
import type { AnakId } from '../../store/uiStore';

/* The two children, and how one pose becomes another. */

const MERAH = '#cf3a34';
export const ANAK_G: Record<AnakId, Gaya> = {
  budi: { baju: '#fdfdfb', garis: '#fdfdfb', celana: MERAH, sepatu: '#33343a', kerah: true, dasi: MERAH },
  siti: { baju: '#fdfdfb', garis: '#fdfdfb', celana: MERAH, sepatu: '#33343a', kerah: true, dasi: MERAH, rambut: 'ekor', ikat: '#ffc93c', rok: -0.4, kulit: '#e0ac80' },
};

/* ------------------------------------------------- poses that many scenes share */
export const kedip = (t: number) => { const w = t % 3.3; return w < 0.14 ? Math.abs(w - 0.07) / 0.07 : 1; };
export const campur = (a: number, b: number, k: number) => a + (b - a) * k;
export const campur3 = (a: V3, b: V3, k: number): V3 => [campur(a[0], b[0], k), campur(a[1], b[1], k), campur(a[2], b[2], k)];
const BAKU = { kaki: [[0.15, 0.14, 0], [-0.15, 0.14, 0]] as [V3, V3], siku: [[0.55, -0.4, -0.9], [-0.55, -0.4, -0.9]] as [V3, V3], telapak: [[-0.95, 0.05, 0.3], [0.95, 0.05, 0.3]] as [V3, V3] };
/** Between two poses, so that a change of mood is a movement and never a jump. */
export function antara(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const n = (f: 'yaw' | 'condong' | 'putar' | 'miring' | 'toleh' | 'tunduk' | 'teleng') => campur(a[f] ?? 0, b[f] ?? 0, k);
  const [pa, pb] = [a.p ?? ([0, 1.09, 0] as V3), b.p ?? ([0, 1.09, 0] as V3)];
  const dua = (f: 'kaki' | 'siku' | 'tangan' | 'telapak') => [0, 1].map((i) => {
    const s = i ? -1 : 1;
    const def = (p: V3): V3 => (f === 'tangan' ? [s * 0.42, p[1] - 0.06, 0.08] : BAKU[f as 'kaki' | 'siku' | 'telapak'][i]);
    return campur3(a[f]?.[i] ?? def(pa), b[f]?.[i] ?? def(pb), k);
  }) as [V3, V3];
  const c = k < 0.5 ? a : b;
  const ujung = a.ujung || b.ujung ? ([0, 1].map((i) => { const [u, v] = [a.ujung?.[i], b.ujung?.[i]]; const p = u && u[3] > 0 ? u : v ?? u!; const q = v && v[3] > 0 ? v : p; return [campur(p[0], q[0], k), campur(p[1], q[1], k), campur(p[2], q[2], k), campur(u?.[3] ?? 0, v?.[3] ?? 0, k)]; }) as [Ujung, Ujung]) : undefined;
  return { p: campur3(pa, pb, k), yaw: n('yaw'), condong: n('condong'), putar: n('putar'), miring: n('miring'), toleh: n('toleh'), tunduk: n('tunduk'), teleng: n('teleng'), kaki: dua('kaki'), siku: dua('siku'), tangan: dua('tangan'), telapak: dua('telapak'), ujung, jari: c.jari, jinjit: [0, 1].map((i) => campur(a.jinjit?.[i] ?? 0, b.jinjit?.[i] ?? 0, k)) as [number, number], raut: c.raut, mata: campur(a.mata ?? 1, b.mata ?? 1, k), rebah: c.rebah, duduk: a.duduk || b.duduk };
}
/** Stands and breathes. */
export const santai = (t: number, f = 0): Pose => ({ p: [0, 1.085 + 0.006 * Math.sin(t * 1.9 + f), 0], miring: 0.012 * Math.sin(t * 1.1 + f), kaki: [[0.16, 0.14, 0.02], [-0.16, 0.14, -0.02]], tangan: [[0.42, 1.02 + 0.008 * Math.sin(t * 1.9 + f), 0.08], [-0.42, 1.02 + 0.008 * Math.sin(t * 1.9 + f), 0.08]], siku: [[0.5, -0.3, -1], [-0.5, -0.3, -1]], teleng: 0.03 * Math.sin(t * 0.9 + f), raut: 'biasa', mata: kedip(t + f) });
/** Waves with the right hand. */
export const melambai = (t: number, f = 0): Pose => ({ ...santai(t, f), tangan: [[0.42, 1.02, 0.1], [-0.66 + 0.13 * Math.sin(t * 8), 2.28, 0.16]], siku: [[0.5, -0.3, -1], [-1, -0.3, 0.1]], telapak: [[-0.95, 0.05, 0.3], [0, 0.1, 1]], teleng: -0.06, raut: 'senang' });
