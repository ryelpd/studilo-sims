import type { Gaya, Pose, Ujung } from './orang';
import type { V3 } from './model';
import type { AkuId, LingkunganId } from '../../math/warga';

/* Who is who: clothes, hair and size of everybody at home, at school and in the street. */

const ABU: [string, string] = ['#8b8782', '#cfcbc4'];
const MERAH = '#cf3a34';
const DEWASA = { dewasa: true, panjang: true } as const;
/** The child of class IV: the same face everywhere, other clothes in every place. */
export const AKU_G: Record<AkuId, Record<LingkunganId, Gaya>> = {
  raka: {
    rumah: { baju: '#f2b134', garis: '#fff6dc', celana: '#3d5a94', sepatu: '#3f8fd8' },
    sekolah: { baju: '#fdfdfb', garis: '#fdfdfb', celana: MERAH, sepatu: '#33343a', kerah: true, dasi: MERAH },
    masyarakat: { baju: '#3f9fd0', garis: '#ffffff', celana: '#5b4a3c', sepatu: '#f2b134' },
  },
  nisa: {
    rumah: { baju: '#f2b134', garis: '#fff6dc', celana: '#3d5a94', sepatu: '#f07fa8', rambut: 'ekor', ikat: '#e2483d', kulit: '#e0ac80' },
    sekolah: { baju: '#fdfdfb', garis: '#fdfdfb', celana: MERAH, sepatu: '#33343a', kerah: true, dasi: MERAH, rambut: 'ekor', ikat: '#e2483d', rok: -0.42, kulit: '#e0ac80' },
    masyarakat: { baju: '#3f9fd0', garis: '#ffffff', celana: '#5b4a3c', sepatu: '#f07fa8', rambut: 'ekor', ikat: '#e2483d', kulit: '#e0ac80' },
  },
};
const SERAGAM = { baju: '#fdfdfb', garis: '#fdfdfb', celana: MERAH, sepatu: '#33343a', kerah: true, dasi: MERAH } as const;
export const G_ORANG = {
  ayah: { ...DEWASA, baju: '#4a86c5', garis: '#4a86c5', celana: '#4a4f5a', sepatu: '#6b4a34', kumis: true, kerah: true, celemek: '#f6efe0' },
  ayah2: { ...DEWASA, baju: '#4a86c5', garis: '#4a86c5', celana: '#4a4f5a', sepatu: '#6b4a34', kumis: true, kerah: true },
  ibu: { ...DEWASA, baju: '#c9578a', garis: '#c9578a', celana: '#7a4a86', sepatu: '#f3d9a4', rambut: 'hijab', ikat: '#f0b7cd', rok: -0.9, kulit: '#dfa97e' },
  kakak: { baju: '#8a6fd0', garis: '#ffffff', celana: '#3d5a94', sepatu: '#f07fa8', rambut: 'panjang', ikat: '#ffd23f', bando: true, kulit: '#dfa97e' },
  adik: { baju: '#6cc3a0', garis: '#ffffff', celana: '#e07a3f', sepatu: '#e2483d', rambut: 'keriting' },
  kakek: { ...DEWASA, baju: '#8c6b4a', garis: '#8c6b4a', celana: '#4f4a45', sepatu: '#5a4330', rambut: 'tipis', uban: ABU, peci: true, kumis: true, kacamata: '#6b4a2a', kerah: true, kulit: '#c98f66' },
  kepsek: { ...DEWASA, baju: '#2f4b6e', garis: '#ffffff', celana: '#2b3345', sepatu: '#26282e', kerah: true, dasi: '#c23a31', kacamata: '#2b2f38', uban: ABU, kulit: '#c98f66' },
  guru: { ...DEWASA, baju: '#b08a52', garis: '#b08a52', celana: '#6b4f33', sepatu: '#3a2c22', rambut: 'hijab', ikat: '#e9dcc0', rok: -0.9, kulit: '#e2b088' },
  kebersihan: { ...DEWASA, baju: '#f08a34', garis: '#ffd23f', celana: '#3f6f5a', sepatu: '#2b2f38', topi: '#3f6f5a', kulit: '#b98058' },
  pustakawan: { ...DEWASA, baju: '#5aa08c', garis: '#ffffff', celana: '#45506b', sepatu: '#5a4330', rambut: 'bob', kacamata: '#8a4a5a', kerah: true, kulit: '#dfa97e' },
  rt: { ...DEWASA, baju: '#a8473a', garis: '#e9c46a', celana: '#33343a', sepatu: '#3a2c22', peci: true, kumis: true, kerah: true, kulit: '#c98f66' },
  warga: { ...DEWASA, baju: '#5b8fb0', garis: '#5b8fb0', celana: '#6d5a8a', sepatu: '#d98a4a', rambut: 'hijab', ikat: '#cfe0ea', rok: -0.9, kulit: '#d39a70' },
  warga2: { ...DEWASA, baju: '#6aa84f', garis: '#ffffff', celana: '#5b5346', sepatu: '#6b4a34', rambut: 'pendek', kulit: '#b98058' },
  warga3: { ...DEWASA, baju: '#d99a3d', garis: '#ffffff', celana: '#46546e', sepatu: '#6b4a34', rambut: 'sanggul', ikat: '#c23a5b', kulit: '#dfa97e' },
  ronda: { ...DEWASA, baju: '#2b3a55', garis: '#ffd23f', celana: '#2b3345', sepatu: '#1f2126', topi: '#2b3a55', kulit: '#b98058' },
  pedagang: { ...DEWASA, baju: '#e2653f', garis: '#ffffff', celana: '#4a4f5a', sepatu: '#6b4a34', celemek: '#3f9a5f', kulit: '#c98f66' },
  dokter: { ...DEWASA, baju: '#fdfdfb', garis: '#fdfdfb', celana: '#4f7f9a', sepatu: '#e8edf0', rambut: 'sanggul', ikat: '#58b7c9', kerah: true, kacamata: '#3a4a5a', kulit: '#e6b58d' },
  teman1: { ...SERAGAM, rambut: 'hijab', ikat: '#fbfbf8', panjang: true, rok: -0.9, dasi: undefined, kulit: '#e2b088' },
  teman2: { ...SERAGAM, rambut: 'keriting', kulit: '#9a6645', uban: ['#17100d', '#3a2a22'] },
  teman3: { ...SERAGAM, rambut: 'kuncir', ikat: '#ffc93c', rok: -0.42, kulit: '#dfa97e' },
  teman4: { ...SERAGAM, kacamata: '#2b3a67', kulit: '#c98f66' },
  teman5: { ...SERAGAM, rambut: 'pendek', kulit: '#dfa97e' },
  teman6: { ...SERAGAM, rambut: 'bob', rok: -0.42, kulit: '#c98f66' },
  merah1: { baju: '#e2483d', garis: '#ffffff', celana: '#ffffff', sepatu: '#33343a', kulit: '#c98f66' },
  merah2: { baju: '#e2483d', garis: '#ffffff', celana: '#ffffff', sepatu: '#33343a', rambut: 'keriting', kulit: '#9a6645', uban: ['#17100d', '#3a2a22'] },
  biru1: { baju: '#3f7fd0', garis: '#ffffff', celana: '#2b3a67', sepatu: '#f2b134', kulit: '#dfa97e' },
  biru2: { baju: '#3f7fd0', garis: '#ffffff', celana: '#2b3a67', sepatu: '#f2b134', rambut: 'ekor', ikat: '#ffd23f', kulit: '#e6b58d' },
  tetangga: { baju: '#e86f8f', garis: '#fff6dc', celana: '#4f6fae', sepatu: '#ffffff', rambut: 'kuncir', ikat: '#ffd23f', kulit: '#c98f66' },
} satisfies Record<string, Gaya>;
export type OrangId = keyof typeof G_ORANG;
/** Grown-ups, children, the little one. */
export const [BESAR, KAKAK, ANAK, KECIL] = [0.92, 0.82, 0.74, 0.6];
const ANAK_KECIL = new Set<string>(['teman1', 'teman2', 'teman3', 'teman4', 'teman5', 'teman6', 'merah1', 'merah2', 'biru1', 'biru2', 'tetangga']);
export const ukuran = (o: OrangId | 'aku') => (o === 'aku' || ANAK_KECIL.has(o) ? ANAK : o === 'adik' ? KECIL : o === 'kakak' ? KAKAK : BESAR);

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
