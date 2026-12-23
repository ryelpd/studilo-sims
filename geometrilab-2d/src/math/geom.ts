/* ============================================================================
 * GeometriLab core: exact plane geometry on small polygons (y points up).
 * Properties, names, symmetry axes, splitting. Pure; tested in geom.test.ts.
 * ========================================================================== */
export type Pt = [number, number];
export type Poli = Pt[];
const E = 1e-6;
const dekat = (a: number, b: number, e = 1e-4) => Math.abs(a - b) < e;
export const jarak = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const silang = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
export const luasTanda = (p: Poli) => p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0) / 2;
export const luas = (p: Poli) => Math.abs(luasTanda(p));
export function pusat(p: Poli): Pt {
  const A = luasTanda(p);
  let x = 0;
  let y = 0;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    const f = a[0] * b[1] - b[0] * a[1];
    x += (a[0] + b[0]) * f;
    y += (a[1] + b[1]) * f;
  });
  return [x / (6 * A), y / (6 * A)];
}
export function putar(p: Poli, deg: number, c: Pt = [0, 0]): Poli {
  const a = (deg * Math.PI) / 180;
  const [s, k] = [Math.sin(a), Math.cos(a)];
  return p.map(([x, y]) => [c[0] + (x - c[0]) * k - (y - c[1]) * s, c[1] + (x - c[0]) * s + (y - c[1]) * k]);
}
export const geser = (p: Poli, dx: number, dy: number): Poli => p.map(([x, y]) => [x + dx, y + dy]);
export const skala = (p: Poli, s: number): Poli => p.map(([x, y]) => [x * s, y * s]);
export function kotak(p: Poli) {
  const x = p.map((q) => q[0]);
  const y = p.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)];
  return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0 };
}
/** Moved so that the middle of its bounding box is at the origin. */
export function tengah(p: Poli): Poli {
  const b = kotak(p);
  return geser(p, -(b.x0 + b.x1) / 2, -(b.y0 + b.y1) / 2);
}
export function didalam(p: Poli, q: Pt): boolean {
  let on = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = [p[i], p[j]];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) on = !on;
  }
  return on;
}
export function diGaris(q: Pt, a: Pt, b: Pt, e = 1e-5): boolean {
  const d = jarak(a, b);
  return Math.abs(silang(a, b, q)) / d < e && jarak(a, q) + jarak(q, b) < d + e;
}
/** Without repeated corners and corners on a straight side; counter-clockwise. */
export function rapikan(p: Poli): Poli {
  let q = p.filter((a, i) => jarak(a, p[(i + 1) % p.length]) > E);
  q = q.filter((a, i) => {
    const s = q[(i + q.length - 1) % q.length];
    const t = q[(i + 1) % q.length];
    return Math.abs(silang(s, a, t)) > 1e-6;
  });
  return luasTanda(q) < 0 ? [...q].reverse() : q;
}
const potong = (a: Pt, b: Pt, c: Pt, d: Pt) => silang(a, b, c) * silang(a, b, d) < -E && silang(c, d, a) * silang(c, d, b) < -E;
/** A usable polygon: no crossing sides, no corner lying on another side, not flat. */
export function sah(p: Poli): boolean {
  const n = p.length;
  if (luas(p) < 0.25) return false;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (j === i || j === (i + 1) % n) continue;
      if (diGaris(p[j], p[i], p[(i + 1) % n])) return false;
      if ((j + 1) % n !== i && potong(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n])) return false;
    }
  return true;
}

/* ------------------------------------------------------- properties */
export type JenisSudut = 'lancip' | 'siku' | 'tumpul' | 'refleks';
export interface Ciri {
  n: number;
  sisi: number[];
  /** per side: number of its equal-length group (1, 2, …), 0 when no other side is as long */
  sama: number[];
  /** per side: number of its parallel group, 0 when none */
  sejajar: number[];
  /** pairs of parallel sides */
  pasang: number;
  sudut: number[];
  jenis: JenisSudut[];
  simetri: Array<[Pt, Pt]>;
}
export const jenisSudut = (d: number): JenisSudut => (dekat(d, 90, 0.01) ? 'siku' : d < 90 ? 'lancip' : d < 180 ? 'tumpul' : 'refleks');
function kelompok(n: number, sama: (i: number, j: number) => boolean): number[] {
  const g = Array<number>(n).fill(0);
  let k = 0;
  for (let i = 0; i < n; i++) {
    if (g[i]) continue;
    const lain = Array.from({ length: n - i - 1 }, (_, q) => i + 1 + q).filter((j) => !g[j] && sama(i, j));
    if (!lain.length) continue;
    k++;
    [i, ...lain].forEach((j) => (g[j] = k));
  }
  return g;
}
export function cermin(q: Pt, a: Pt, b: Pt): Pt {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy);
  return [2 * (a[0] + t * dx) - q[0], 2 * (a[1] + t * dy) - q[1]];
}
/** Mirror lines; every one passes through the centroid and a corner or the middle of a side. */
export function sumbuSimetri(p: Poli): Array<[Pt, Pt]> {
  const c = pusat(p);
  const n = p.length;
  const calon = p.flatMap((a, i): Pt[] => [a, [(a[0] + p[(i + 1) % n][0]) / 2, (a[1] + p[(i + 1) % n][1]) / 2]]);
  const out: Array<[Pt, Pt]> = [];
  for (const a of calon) {
    if (jarak(a, c) < 1e-4) continue;
    if (out.some(([s, t]) => Math.abs(silang(s, t, a)) / jarak(s, t) < 1e-4)) continue;
    const ok = p.every((q) => {
      const m = cermin(q, a, c);
      return p.some((r) => jarak(r, m) < 1e-4);
    });
    if (!ok) continue;
    const L = Math.max(...p.map((q) => jarak(q, c))) * 1.18;
    const d = jarak(a, c);
    const u: Pt = [(a[0] - c[0]) / d, (a[1] - c[1]) / d];
    out.push([[c[0] - u[0] * L, c[1] - u[1] * L], [c[0] + u[0] * L, c[1] + u[1] * L]]);
  }
  return out;
}
export function ciri(p0: Poli): Ciri {
  const p = p0;
  const n = p.length;
  const arah = luasTanda(p) > 0 ? 1 : -1;
  const v = p.map((a, i): Pt => [p[(i + 1) % n][0] - a[0], p[(i + 1) % n][1] - a[1]]);
  const sisi = v.map((q) => Math.hypot(...q));
  const sudut = p.map((_, i) => {
    const a = v[(i + n - 1) % n];
    const b = v[i];
    const belok = (Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) * 180 * arah) / Math.PI;
    return 180 - belok;
  });
  const sejajar = kelompok(n, (i, j) => Math.abs(v[i][0] * v[j][1] - v[i][1] * v[j][0]) / (sisi[i] * sisi[j]) < 1e-5);
  const banyak = sejajar.reduce<Record<number, number>>((m, g) => (g ? { ...m, [g]: (m[g] ?? 0) + 1 } : m), {});
  return {
    n,
    sisi,
    sama: kelompok(n, (i, j) => dekat(sisi[i], sisi[j])),
    sejajar,
    pasang: Object.values(banyak).reduce((s, k) => s + (k * (k - 1)) / 2, 0),
    sudut,
    jenis: sudut.map(jenisSudut),
    simetri: sumbuSimetri(p),
  };
}

/* ------------------------------------------------------- names */
const SEGI: Record<number, string> = { 5: 'Segi Lima', 6: 'Segi Enam', 7: 'Segi Tujuh', 8: 'Segi Delapan' };
export function namaSegitiga(c: Ciri) {
  const g = c.sama.filter(Boolean).length;
  return {
    sisi: g === 3 ? 'Sama Sisi' : g === 2 ? 'Sama Kaki' : 'Sembarang',
    sudut: c.jenis.includes('siku') ? 'Siku-siku' : c.jenis.includes('tumpul') ? 'Tumpul' : 'Lancip',
  };
}
export const beraturan = (c: Ciri) => c.sama.every((g) => g === 1) && c.sudut.every((s) => dekat(s, c.sudut[0], 0.01));
export function nama(p: Poli, c = ciri(p)): string {
  if (c.n === 3) {
    const { sisi, sudut } = namaSegitiga(c);
    if (sisi === 'Sama Sisi') return 'Segitiga Sama Sisi';
    if (sudut === 'Siku-siku') return 'Segitiga Siku-siku';
    return sisi === 'Sama Kaki' ? 'Segitiga Sama Kaki' : 'Segitiga Sembarang';
  }
  if (c.n === 4) {
    const siku = c.jenis.every((j) => j === 'siku');
    const sama = c.sama.every((g) => g === 1);
    if (siku) return sama ? 'Persegi' : 'Persegi Panjang';
    if (c.pasang === 2) return sama ? 'Belah Ketupat' : 'Jajargenjang';
    if (c.pasang === 1) return 'Trapesium';
    const [a, b, d, e] = c.sisi;
    if (!c.jenis.includes('refleks') && ((dekat(a, b) && dekat(d, e)) || (dekat(b, d) && dekat(e, a)))) return 'Layang-layang';
    return 'Segi Empat Sembarang';
  }
  return SEGI[c.n] ?? `Segi ${c.n}`;
}
/** A second fact that corrects a common misconception, or adds the other name of a triangle. */
export function catatan(p: Poli, c = ciri(p)): string {
  const n = nama(p, c);
  if (c.n === 3) {
    const t = namaSegitiga(c);
    return `Menurut sisinya: ${t.sisi.toLowerCase()}. Menurut sudutnya: ${t.sudut.toLowerCase()}.`;
  }
  if (n === 'Persegi') return 'Diputar miring pun tetap persegi. Persegi juga memenuhi ciri belah ketupat dan persegi panjang.';
  if (n === 'Persegi Panjang') return 'Sisi yang berhadapan sama panjang dan semua sudutnya siku-siku.';
  if (n === 'Belah Ketupat') return 'Keempat sisinya sama panjang, tetapi sudutnya tidak siku-siku.';
  if (n === 'Jajargenjang') return 'Sisi yang berhadapan sejajar dan sama panjang.';
  if (n === 'Trapesium') return 'Hanya ada satu pasang sisi yang sejajar.';
  if (n === 'Layang-layang') return 'Ada dua pasang sisi bersebelahan yang sama panjang.';
  if (c.n > 4) return beraturan(c) ? 'Beraturan: semua sisi dan semua sudutnya sama besar.' : 'Tidak beraturan: sisi atau sudutnya tidak semuanya sama.';
  return 'Tidak ada sisi yang sejajar.';
}

/* ------------------------------------------------------- splitting */
/** Every piece cut along segment a→b, wherever the segment runs right through it. */
export function belah(pieces: Poli[], a: Pt, b: Pt): Poli[] {
  return pieces.flatMap((p) => belahSatu(p, a, b));
}
function belahSatu(p: Poli, a: Pt, b: Pt): Poli[] {
  const n = p.length;
  const L = jarak(a, b);
  const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const pos = (q: Pt) => (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1];
  const sisi = (q: Pt) => (q[0] - a[0]) * -u[1] + (q[1] - a[1]) * u[0];
  // boundary with the crossing points inserted
  const q: Poli = [];
  p.forEach((s, i) => {
    const t = p[(i + 1) % n];
    q.push(s);
    const [ds, dt] = [sisi(s), sisi(t)];
    if ((ds > 1e-6 && dt < -1e-6) || (ds < -1e-6 && dt > 1e-6)) {
      const k = ds / (ds - dt);
      q.push([s[0] + (t[0] - s[0]) * k, s[1] + (t[1] - s[1]) * k]);
    }
  });
  const kena = q.map((r, i) => ({ i, t: pos(r) })).filter(({ i, t }) => Math.abs(sisi(q[i])) < 1e-5 && t > -1e-5 && t < L + 1e-5).sort((x, y) => x.t - y.t);
  for (let k = 0; k + 1 < kena.length; k++) {
    const [s, t] = [kena[k], kena[k + 1]];
    const m = (s.t + t.t) / 2;
    if (t.t - s.t < 1e-5 || !didalam(p, [a[0] + u[0] * m, a[1] + u[1] * m])) continue;
    if (Math.abs(s.i - t.i) === 1 || Math.abs(s.i - t.i) === q.length - 1) continue;
    const [i, j] = [Math.min(s.i, t.i), Math.max(s.i, t.i)];
    return [rapikan(q.slice(i, j + 1)), rapikan([...q.slice(j), ...q.slice(0, i + 1)])].flatMap((r) => (luas(r) > 1e-4 ? belahSatu(r, a, b) : []));
  }
  return [p];
}
/** Scissor cut from pin to pin: must stay inside the shape and must not follow a side. */
export function bisaPotong(p: Poli, a: Pt, b: Pt): boolean {
  if (jarak(a, b) < 0.01) return false;
  for (let k = 1; k < 24; k++) {
    const q: Pt = [a[0] + ((b[0] - a[0]) * k) / 24, a[1] + ((b[1] - a[1]) * k) / 24];
    if (!didalam(p, q) || p.some((s, i) => diGaris(q, s, p[(i + 1) % p.length]))) return false;
  }
  return true;
}
/** "2 Segitiga Siku-siku + 1 Persegi Panjang", largest pieces first. */
export function uraian(names: string[]): string {
  const m = new Map<string, number>();
  names.forEach((n) => m.set(n, (m.get(n) ?? 0) + 1));
  return [...m].map(([n, k]) => `${k} ${n}`).join(' + ');
}
