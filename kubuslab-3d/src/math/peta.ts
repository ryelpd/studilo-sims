/* The map with squares: letters A–H along the bottom, numbers 1–6 up the side. */

export const KOLOM = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
export const [NK, NB] = [8, 6];
/** kolom 0…7, baris 1…6 */
export type Petak = [number, number];
export const notasi = ([k, b]: Petak) => `(${KOLOM[k]}, ${b})`;
export const ucapPetak = ([k, b]: Petak) => `${KOLOM[k]} ${b}`;
export const sama = (p: Petak, q: Petak) => p[0] === q[0] && p[1] === q[1];

export type LokasiId = 'sekolah' | 'rumah' | 'perpustakaan' | 'taman' | 'puskesmas' | 'pasar' | 'lapangan';
export const LOKASI: Record<LokasiId, { nama: string }> = { rumah: { nama: 'Rumah' }, sekolah: { nama: 'Sekolah' }, perpustakaan: { nama: 'Perpustakaan' }, taman: { nama: 'Taman' }, puskesmas: { nama: 'Puskesmas' }, pasar: { nama: 'Pasar' }, lapangan: { nama: 'Lapangan' } };
export const SEMUA_LOKASI = Object.keys(LOKASI) as LokasiId[];
export type Tata = Record<LokasiId, Petak>;
export const TATA_AWAL: Tata = { rumah: [1, 2], sekolah: [4, 4], perpustakaan: [6, 5], taman: [2, 5], puskesmas: [6, 2], pasar: [0, 4], lapangan: [4, 1] };
export const diPetak = <T extends string>(t: Record<T, Petak>, p: Petak): T | null => (Object.keys(t) as T[]).find((k) => sama(t[k], p)) ?? null;

export type Urutan = 'datar' | 'tegak';
export interface Rute { titik: Petak[]; dx: number; dy: number; langkah: number; kalimat: string }
const arah = (dx: number, dy: number) => ({ x: dx ? `${Math.abs(dx)} petak ke ${dx > 0 ? 'kanan' : 'kiri'}` : '', y: dy ? `${Math.abs(dy)} petak ke ${dy > 0 ? 'atas' : 'bawah'}` : '' });
/** Square by square: first sideways, then up or down (`datar`), or the other way round. */
export function rute(a: Petak, b: Petak, u: Urutan = 'datar'): Rute {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const titik: Petak[] = [a];
  let [k, r] = a;
  const datar = () => { while (k !== b[0]) titik.push([(k += Math.sign(dx)), r]); };
  const tegak = () => { while (r !== b[1]) titik.push([k, (r += Math.sign(dy))]); };
  if (u === 'datar') { datar(); tegak(); } else { tegak(); datar(); }
  const s = arah(dx, dy);
  const urut = (u === 'datar' ? [s.x, s.y] : [s.y, s.x]).filter(Boolean);
  return { titik, dx, dy, langkah: Math.abs(dx) + Math.abs(dy), kalimat: urut.length ? urut.join(', lalu ') : 'Kamu sudah sampai' };
}
