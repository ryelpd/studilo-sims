/* ============================================================================
 * Positions. Everything is seen from the child's chair in front of the table:
 * +x = kanan, +y = atas, +z = depan (towards the child).
 * ========================================================================== */

export type BendaId = 'bola' | 'kado' | 'topi' | 'robot' | 'gelas';
export const BENDA: Record<BendaId, { nama: string; pendek: string }> = {
  bola: { nama: 'Bola merah', pendek: 'Bola' },
  kado: { nama: 'Kubus kado', pendek: 'Kado' },
  topi: { nama: 'Topi kerucut', pendek: 'Topi' },
  robot: { nama: 'Robot mini', pendek: 'Robot' },
  gelas: { nama: 'Gelas', pendek: 'Gelas' },
};
export const SEMUA_BENDA = Object.keys(BENDA) as BendaId[];

export type Arah = 'kiri' | 'kanan' | 'depan' | 'belakang' | 'atas' | 'bawah';
export const ARAH: Arah[] = ['kiri', 'kanan', 'depan', 'belakang', 'atas', 'bawah'];
export const LAWAN: Record<Arah, Arah> = { kiri: 'kanan', kanan: 'kiri', depan: 'belakang', belakang: 'depan', atas: 'bawah', bawah: 'atas' };

export type AcuanId = 'meja' | 'kursi';
export const ACUAN: Record<AcuanId, string> = { meja: 'meja', kursi: 'kursi' };
const kecil = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const kalimatArah = (b: BendaId, a: Arah, acuan: AcuanId) => `${BENDA[b].nama} berada di ${a} ${ACUAN[acuan]}.`;

/** Grid cell of the shelf (y = tier) or of the class table (z = row). */
export interface Sel { x: number; y: number; z: number }
export type TempatId = 'rak' | 'meja';
export const SEL: Record<TempatId, Record<string, Sel>> = { rak: {}, meja: {} };
for (const x of [-1, 0, 1]) {
  for (const y of [1, 0]) SEL.rak[`${x},${y}`] = { x, y, z: 0 };
  for (const z of [-1, 0, 1]) SEL.meja[`${x},${z}`] = { x, y: 0, z };
}

/** Where is `a`, seen from `acuan`? One or two words, the level or depth first. */
export function relasi(a: Sel, acuan: Sel): Arah[] {
  const r: Arah[] = [];
  if (a.y !== acuan.y) r.push(a.y > acuan.y ? 'atas' : 'bawah');
  if (a.z !== acuan.z) r.push(a.z > acuan.z ? 'depan' : 'belakang');
  if (a.x !== acuan.x) r.push(a.x > acuan.x ? 'kanan' : 'kiri');
  return r;
}
export const frasa = (r: Arah[]) => (r.length === 2 ? `di ${r[0]} sebelah ${r[1]}` : `di ${r[0]}`);
export const kalimatRelasi = (b: BendaId, sel: Sel, acuan: BendaId, selAcuan: Sel) => `${BENDA[b].nama} berada ${frasa(relasi(sel, selAcuan))} ${kecil(BENDA[acuan].nama)}.`;

/** Puts a thing in a place; whoever was there makes room. */
export function letakkan<P extends string>(taruh: Partial<Record<BendaId, P>>, b: BendaId, p: P | null): Partial<Record<BendaId, P>> {
  const baru = { ...taruh };
  for (const k of SEMUA_BENDA) if (p !== null && baru[k] === p) delete baru[k];
  if (p === null) delete baru[b];
  else baru[b] = p;
  return baru;
}
