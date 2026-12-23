import { describe, expect, it } from 'vitest';
import * as E from './gaya';

describe('GayaLab', () => {
  it('pushes a cart equally far on slow and fast devices', () => {
    for (const F of [3.6, 5.2, 6.8, 8.4, 10])
      for (const [m, mu] of [[1.6, 0.22], [2.2, 0.3]]) {
        const jauh = [1 / 60, 1 / 25, 1 / 144].map((dt) => {
          const q = E.doronganBaru();
          for (let i = 0; i < 4000 && E.langkahDorong(q, F, m, mu, dt); i++);
          return q.x;
        });
        expect(jauh[1]).toBeCloseTo(jauh[0], 1);
        expect(jauh[2]).toBeCloseTo(jauh[0], 1);
        expect(jauh[0] / 0.14).toBeLessThan(62);
        if (F <= mu * m * E.G) expect(jauh[0]).toBe(0);
      }
  });
  it('gaya gesek: menahan benda diam, melawan gerak, tidak pernah membalik arah', () => {
    // a small push is held completely
    expect(E.langkahGeser({ x: 0, v: 0 }, 2, 1, 0.42, 0.01)).toEqual({ x: 0, v: 0, gesek: -2 });
    // a strong push wins, friction points the other way
    const a = E.langkahGeser({ x: 0, v: 0 }, 9, 1, 0.42, 0.01);
    expect(a.v).toBeGreaterThan(0);
    expect(a.gesek).toBeLessThan(0);
    for (const mu of [0.08, 0.42]) {
      let s: E.Gerak = { x: 0, v: -3 };
      for (let i = 0; i < 2000; i++) {
        s = E.langkahGeser(s, 0, 2, mu, 1 / 120);
        expect(s.v).toBeLessThanOrEqual(0);
      }
      expect(s.v).toBe(0);
      expect(-s.x).toBeCloseTo(9 / (2 * mu * E.G), 1);
    }
  });
  it('gravitasi: tanpa udara semua sama, dengan udara bulu paling lambat', () => {
    expect(E.jatuh(1)).toBeCloseTo(4.9);
    expect(E.jatuh(E.lamaJatuh(6))).toBeCloseTo(6);
    expect(E.jatuh(E.lamaJatuh(6, 1.6), 1.6)).toBeCloseTo(6);
    expect(E.lamaJatuh(6, 1.6)).toBeGreaterThan(3 * E.lamaJatuh(6));
  });
  it('pegas: bola memantul makin rendah lalu tenang; tarikan ketapel dua kali = jarak empat kali', () => {
    let s: E.Gerak = { x: 3, v: 0 };
    const puncak: number[] = [];
    for (let i = 0; i < 240 * 40; i++) {
      const n = E.langkahPantul(s, 1 / 240);
      if (s.v > 0 && n.v <= 0 && n.x > 0.02) puncak.push(n.x);
      s = n;
    }
    expect(puncak.length).toBeGreaterThan(3);
    puncak.forEach((p, i) => expect(p).toBeLessThan(i ? puncak[i - 1] : 3));
    expect(Math.abs(s.v)).toBeLessThan(0.01);
    expect(E.jarakKetapel(4)).toBe(4 * E.jarakKetapel(2));
    expect(E.jarakKetapel(5)).toBe(100);
  });
  it('lintasan: makin kasar makin dekat; alur ban berguna di jalan basah', () => {
    const d = E.PERMUKAAN.map((p) => E.jarakLuncur(p, 3));
    expect(d).toEqual([100, 60, 30, 16]);
    expect(E.jarakLuncur('aspal', 3)).toBeGreaterThan(E.jarakLuncur('aspal', 1));
    expect(E.jarakRem('gundul', 'basah')).toBe(100);
    expect(E.jarakRem('alur', 'basah')).toBe(40);
    expect(E.jarakRem('alur', 'kering')).toBe(E.jarakRem('gundul', 'kering'));
    expect(E.jarakRem('alur', 'kering')).toBeLessThan(E.jarakRem('alur', 'basah'));
  });
  it('magnet: kutub berbeda tarik-menarik, sama tolak-menolak, makin dekat makin kuat', () => {
    expect(E.interaksi('U', 'S')).toBe('tarik');
    expect([E.interaksi('U', 'U'), E.interaksi('S', 'S')]).toEqual(['tolak', 'tolak']);
    expect(E.gayaKutub('U', 'S', 1)).toBeGreaterThan(E.gayaKutub('U', 'S', 3));
    expect(E.gayaKutub('U', 'U', 1)).toBeLessThan(0);
    expect(E.UJI_ID.filter((i) => E.UJI[i].tarik)).toEqual(['paku', 'klip', 'gunting']);
  });
  it('garis medan keluar dari U dan masuk ke S', () => {
    const s: E.Sumber[] = [{ x: 0, y: 0, q: 1 }, { x: 3, y: 0, q: -1 }];
    const g = E.garisMedan(s[0], 0.6, s, (p) => Math.hypot(p.x, p.y) < 20);
    const z = g[g.length - 1];
    expect(Math.hypot(z.x - 3, z.y)).toBeLessThan(0.25);
    // equal poles: no line from one reaches the other
    const t: E.Sumber[] = [{ x: 0, y: 0, q: 1 }, { x: 3, y: 0, q: 1 }];
    const u = E.garisMedan(t[0], 0.1, t, (p) => Math.hypot(p.x, p.y) < 9);
    expect(Math.min(...u.map((p) => Math.hypot(p.x - 3, p.y)))).toBeGreaterThan(1);
  });
  it('laporan dan papan pilah lengkap', () => {
    for (const p of E.PENGARUH) expect(Object.values(E.COBA).some((c) => c.pengaruh === p)).toBe(true);
    const n = (s: E.Sisi) => E.SITUASI_ID.filter((i) => E.SITUASI[i].sisi === s);
    expect([n('manfaat').length, n('rugi').length]).toEqual([6, 6]);
    n('rugi').forEach((i) => expect(E.SITUASI[i].solusi).toBeTruthy());
  });
});
