/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import * as N from './nusantara';

const ada = (id: string) => existsSync(new URL(`../../public/assets/layers/${id.replace(':', '/')}.webp`, import.meta.url));
describe('peta', () => {
  it('menaruh setiap flora dan fauna di pulau wilayahnya', () => {
    for (const id of N.HAYATI_ID) {
      const h = N.HAYATI[id];
      const g = N.pulauDi(...h.at);
      expect([id, g && N.WILAYAH_DARI[g]]).toEqual([id, h.wilayah]);
    }
  });
  it('menaruh SDA di darat, kecuali ikan di laut', () => {
    for (const id of N.SDA_PETA) expect([id, N.pulauDi(...N.SDA[id].di!.at) !== null]).toEqual([id, id !== 'ikan']);
  });
  it('Garis Wallace lewat di antara Kalimantan-Sulawesi dan Bali-Lombok', () => {
    const di = (lintang: number) => {
      const j = N.GARIS.wallace.jalur;
      const i = j.findIndex((p, k) => k > 0 && p[1] >= lintang);
      const [a, b] = [j[i - 1], j[i]];
      return a[0] + ((b[0] - a[0]) * (lintang - a[1])) / (b[1] - a[1]);
    };
    expect(di(-8.5)).toBeGreaterThan(115.6);
    expect(di(-8.5)).toBeLessThan(115.9);
    expect(N.pulauDi(di(-2) - 2.6, -2)).toBe('kalimantan');
    expect(N.pulauDi(di(-2) + 1.6, -2)).toBe('sulawesi');
  });
  it('tidak ada garis yang memotong pulau Indonesia', () => {
    for (const g of Object.values(N.GARIS))
      g.jalur.slice(1).forEach((b, i) => {
        const a = g.jalur[i];
        for (let t = 0; t <= 1; t += 0.02) expect([g.nama, N.pulauDi(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)]).toEqual([g.nama, null]);
      });
  });
});
describe('sumber daya alam', () => {
  it('semua yang hayati dapat diperbarui, semua tambang tidak', () => {
    for (const id of N.SDA_ID) if (N.SDA[id].hayati) expect(N.SDA[id].pulih).toBe(true);
    for (const id of ['batubara', 'minyak', 'gas', 'emas', 'timah', 'nikel'] as const) expect([N.SDA[id].pulih, N.SDA[id].hayati]).toEqual([false, false]);
  });
  it('percobaan memperlihatkan jawaban yang sama dengan lacinya', () => {
    for (const id of N.PILAH_ID) {
      expect(N.sisa('pulih', id, N.LAMA_UJI) === 5).toBe(N.laciSda('pulih', id) === 'ya');
      expect(N.sisa('asal', id, N.LAMA_UJI) > N.sisa('asal', id, 0)).toBe(N.laciSda('asal', id) === 'ya');
    }
  });
});
describe('ekonomi', () => {
  it('empat bentang alam bersama-sama memuat delapan jenis usaha', () => {
    const u = new Set(N.BENTANG_ID.flatMap((b) => N.BENTANG[b].isi.map((t) => t.usaha)));
    expect([...u].sort()).toEqual([...N.USAHA_ID].sort());
  });
  it('kepingan rantai tidak pernah langsung berurutan', () => {
    for (const k of N.KOMODITAS_ID) {
      expect([...N.ACAK[k]].sort()).toEqual([...N.TAHAP_ID].sort());
      expect(N.ACAK[k]).not.toEqual(N.TAHAP_ID);
    }
  });
  it('panah ekosistem menghubungkan penghuni yang ada', () => {
    for (const e of N.EKO_ID) for (const h of N.EKO[e].hubungan) for (const x of [h.dari, h.ke]) expect(N.EKO[e].isi.some((p) => p.id === x)).toBe(true);
  });
});
it('semua gambar ada', () => {
  const g = [...N.HAYATI_ID.map((i) => `hayati:${i}`), ...N.SDA_ID.map((i) => `sda:${i}`), ...N.EKO_ID.map((i) => `tempat:${i}`), ...N.BENTANG_ID.map((i) => `tempat:${i}`), ...Object.values(N.TIGA).map((t) => t.gambar), ...N.BENTANG_ID.flatMap((b) => N.BENTANG[b].isi.map((t) => t.gambar)), ...N.KOMODITAS_ID.map((k) => N.KOMODITAS[k].gambar)];
  expect(g.filter((x) => !ada(x))).toEqual([]);
});
