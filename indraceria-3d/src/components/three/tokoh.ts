import type { Gaya, Pose } from './orang';
import type { V3 } from './model';

/* Who is who: clothes, hair and size of the eight children and the family. */

const ABU: [string, string] = ['#8b8782', '#cfcbc4'];
const MERAH = '#cf3a34';
export const AVATAR_G: Record<'budi' | 'siti' | 'rani' | 'dimas' | 'jojo' | 'lala' | 'mei' | 'tono', Gaya> = {
  budi: { baju: '#fdfdfb', garis: '#fdfdfb', celana: MERAH, sepatu: '#33343a', kerah: true, dasi: MERAH },
  siti: { baju: '#fdfdfb', garis: '#fdfdfb', celana: MERAH, sepatu: '#33343a', panjang: true, rok: -0.9, rambut: 'hijab', ikat: '#fbfbf8', kulit: '#e2b088' },
  rani: { baju: '#f07fa8', garis: '#ffffff', celana: '#6a5bb0', sepatu: '#f2b53a', rambut: 'kuncir', ikat: '#ffd23f', rok: -0.42, kulit: '#dfa97e' },
  dimas: { baju: '#3fa56a', garis: '#fff0bd', celana: '#3d5a94', sepatu: '#e2725b', kacamata: '#2b3a67' },
  jojo: { baju: '#f08a34', garis: '#fff0c4', celana: '#2f6f86', sepatu: '#ffffff', rambut: 'keriting', kulit: '#9a6645', uban: ['#17100d', '#3a2a22'] },
  lala: { baju: '#58b7c9', garis: '#58b7c9', celana: '#58b7c9', tepi: '#ffffff', sepatu: '#f07fa8', rambut: 'panjang', bando: true, ikat: '#f0567c', rok: -0.5, kulit: '#e6b58d' },
  mei: { baju: '#fdfdfb', garis: '#fdfdfb', celana: MERAH, sepatu: '#33343a', kerah: true, dasi: MERAH, rambut: 'bob', kacamata: '#c23a5b', rok: -0.46, kulit: '#ecc09a' },
  tono: { baju: '#3f7fd0', garis: '#ffd23f', celana: '#4a4f5a', sepatu: '#e2483d', topi: '#d8403a', kulit: '#b98058' },
};
export const KELUARGA_G: Record<'ayah' | 'ibu' | 'kakak' | 'adik' | 'kakek' | 'nenek', Gaya> = {
  ayah: { baju: '#4a86c5', garis: '#4a86c5', celana: '#4a4f5a', sepatu: '#6b4a34', panjang: true, dewasa: true, kumis: true, kerah: true },
  ibu: { baju: '#c9578a', garis: '#c9578a', celana: '#7a4a86', sepatu: '#f3d9a4', panjang: true, dewasa: true, rambut: 'hijab', ikat: '#f0b7cd', rok: -0.9, kulit: '#dfa97e' },
  kakak: { baju: '#8a6fd0', garis: '#ffffff', celana: '#3d5a94', sepatu: '#f07fa8', rambut: 'panjang', ikat: '#ffd23f', bando: true, kulit: '#dfa97e' },
  adik: { baju: '#ffcf4a', garis: '#ffffff', celana: '#3fa58c', sepatu: '#e2483d', rambut: 'keriting' },
  kakek: { baju: '#8c6b4a', garis: '#8c6b4a', celana: '#4f4a45', sepatu: '#5a4330', panjang: true, dewasa: true, rambut: 'tipis', uban: ABU, peci: true, kumis: true, kacamata: '#6b4a2a', kerah: true, kulit: '#c98f66' },
  nenek: { baju: '#4f9c86', garis: '#e9d9a8', celana: '#8a5a3c', tepi: '#d9a24a', sepatu: '#f3d9a4', panjang: true, dewasa: true, rambut: 'sanggul', uban: ABU, ikat: '#e2a33a', kacamata: '#8a4a5a', rok: -0.9, kulit: '#d39a70' },
};
export const UKURAN: Record<'ayah' | 'ibu' | 'kakak' | 'adik' | 'kakek' | 'nenek' | 'aku', number> = { aku: 0.56, ayah: 0.75, ibu: 0.7, kakak: 0.65, adik: 0.47, kakek: 0.7, nenek: 0.665 };

/* ------------------------------------------------- poses that many scenes share */
export const kedip = (t: number) => { const w = t % 3.3; return w < 0.14 ? Math.abs(w - 0.07) / 0.07 : 1; };
export const campur = (a: number, b: number, k: number) => a + (b - a) * k;
export const campur3 = (a: V3, b: V3, k: number): V3 => [campur(a[0], b[0], k), campur(a[1], b[1], k), campur(a[2], b[2], k)];
const BAKU = { kaki: [[0.15, 0.14, 0], [-0.15, 0.14, 0]] as [V3, V3], siku: [[0.55, -0.4, -0.9], [-0.55, -0.4, -0.9]] as [V3, V3] };
/** Between two poses, so that a change of mood is a movement and never a jump. */
export function antara(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const n = (f: 'yaw' | 'condong' | 'putar' | 'miring' | 'toleh' | 'tunduk' | 'teleng') => campur(a[f] ?? 0, b[f] ?? 0, k);
  const [pa, pb] = [a.p ?? ([0, 1.09, 0] as V3), b.p ?? ([0, 1.09, 0] as V3)];
  const dua = (f: 'kaki' | 'siku' | 'tangan') => [0, 1].map((i) => {
    const s = i ? -1 : 1;
    const def = (p: V3): V3 => (f === 'tangan' ? [s * 0.42, p[1] - 0.06, 0.08] : BAKU[f as 'kaki' | 'siku'][i]);
    return campur3(a[f]?.[i] ?? def(pa), b[f]?.[i] ?? def(pb), k);
  }) as [V3, V3];
  const c = k < 0.5 ? a : b;
  return { p: campur3(pa, pb, k), yaw: n('yaw'), condong: n('condong'), putar: n('putar'), miring: n('miring'), toleh: n('toleh'), tunduk: n('tunduk'), teleng: n('teleng'), kaki: dua('kaki'), siku: dua('siku'), tangan: dua('tangan'), jinjit: [0, 1].map((i) => campur(a.jinjit?.[i] ?? 0, b.jinjit?.[i] ?? 0, k)) as [number, number], raut: c.raut, mata: campur(a.mata ?? 1, b.mata ?? 1, k), rebah: c.rebah, duduk: a.duduk || b.duduk };
}
/** Stands and breathes. */
export const santai = (t: number, f = 0): Pose => ({ p: [0, 1.085 + 0.006 * Math.sin(t * 1.9 + f), 0], miring: 0.012 * Math.sin(t * 1.1 + f), kaki: [[0.16, 0.14, 0.02], [-0.16, 0.14, -0.02]], tangan: [[0.42, 1.02 + 0.008 * Math.sin(t * 1.9 + f), 0.08], [-0.42, 1.02 + 0.008 * Math.sin(t * 1.9 + f), 0.08]], siku: [[0.5, -0.3, -1], [-0.5, -0.3, -1]], teleng: 0.03 * Math.sin(t * 0.9 + f), raut: 'biasa', mata: kedip(t + f) });
/** Waves with the right hand. */
export const melambai = (t: number, f = 0): Pose => ({ ...santai(t, f), tangan: [[0.42, 1.02, 0.1], [-0.66 + 0.13 * Math.sin(t * 8), 2.28, 0.16]], siku: [[0.5, -0.3, -1], [-1, -0.3, 0.1]], teleng: -0.06, raut: 'senang' });
/** Sad: shoulders and head hang. */
export const murung = (t: number, f = 0): Pose => ({ p: [0, 1.06, 0], condong: 0.1 + 0.01 * Math.sin(t * 1.2 + f), kaki: [[0.12, 0.14, 0], [-0.12, 0.14, 0]], tangan: [[0.36, 1.06, 0.2], [-0.36, 1.06, 0.2]], tunduk: 0.32, teleng: 0.06 * Math.sin(t * 0.7 + f), raut: 'sedih', mata: kedip(t + f) * 0.72 });
/** Arms crossed, face turned away. */
export const bersedekap = (t: number, f = 0, toleh = 0.5): Pose => ({ ...santai(t, f), tangan: [[-0.12, 1.5, 0.35], [0.12, 1.42, 0.38]], siku: [[1, -0.35, 0.1], [-1, -0.35, 0.1]], toleh, tunduk: -0.03, raut: 'marah', mata: kedip(t + f) * 0.8 });
/** Looks at a telephone held in front of the chest. */
export const lihatHp = (t: number, f = 0): Pose => ({ ...santai(t, f), condong: 0.06, tangan: [[0.13, 1.5, 0.42], [-0.13, 1.5 + 0.012 * Math.sin(t * 7), 0.42]], siku: [[1, -0.7, 0], [-1, -0.7, 0]], tunduk: 0.34, raut: 'biasa', mata: kedip(t + f) * 0.7 });
