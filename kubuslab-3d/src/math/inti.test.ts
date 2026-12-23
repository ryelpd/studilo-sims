import { describe, expect, it } from 'vitest';
import * as K from './kubus';
import * as P from './peta';

const ps = (id: K.BentukId) => K.titikBentuk(id);
const semua = Object.keys(K.BENTUK) as K.BentukId[];

describe('menyusun', () => {
  it('menempelkan kubus hanya di tempat kosong di dalam papan', () => {
    const a = K.tambah([], [0, 0, 0], 'biru')!;
    expect(a).toHaveLength(1);
    expect(K.tambah(a, [0, 0, 0], 'biru')).toBeNull();
    expect(K.tambah(a, [6, 0, 0], 'biru')).toBeNull();
    expect(K.tambah(a, [0, -1, 0], 'biru')).toBeNull();
  });
  it('bagian yang terlepas jatuh bersama, tidak melayang', () => {
    let k: K.Kubus[] = [];
    for (const p of [[0, 0, 0], [0, 1, 0], [0, 2, 0], [1, 2, 0]] as K.P3[]) k = K.tambah(k, p, 'biru')!;
    const s = K.hapus(k, k[1].id);
    expect(s.map((q) => q.p.join())).toEqual(['0,0,0', '0,1,0', '1,1,0']);
    // hanging on to its neighbour, nothing moves
    expect(K.hapus(k, k[3].id)).toHaveLength(3);
  });
  it('bentuk siap pakai muat di papan, tersambung, dan tidak bertumpuk', () => {
    for (const id of semua) {
      const p = ps(id);
      expect(new Set(p.map((q) => q.join())).size, id).toBe(p.length);
      expect(p.flat().every((v) => v >= 0 && v < K.N), id).toBe(true);
      const b = K.buat(id);
      expect(K.jatuhkan(b), id).toBe(b);
    }
  });
});

describe('mengurai', () => {
  it('mengenali kubus dan balok', () => {
    expect(K.sebutBangun(ps('kubus3'))).toBe('Kubus 3 × 3 × 3');
    expect(K.sebutBangun(ps('balok'))).toBe('Balok 4 × 2 × 2');
    expect(K.sebutBangun(ps('hurufL'))).toBe('Bangun ruang gabungan');
  });
  it('setiap cara memakai semua kubus tepat sekali', () => {
    let acak = 7;
    const bebas: K.P3[][] = Array.from({ length: 40 }, () => { const s = new Set<string>(); for (let i = 0; i < 30; i++) { acak = (acak * 48271) % 2147483647; s.add(`${acak % 6},${Math.floor(acak / 6) % 6},${Math.floor(acak / 36) % 6}`); } return [...s].map((q) => q.split(',').map(Number) as K.P3); });
    for (const p of [...semua.map(ps), ...bebas])
      for (const c of K.caraUrai(p)) {
        expect(c.bagian.reduce((n, k) => n + K.volume(k), 0)).toBe(p.length);
        for (const q of p) expect(c.bagian.filter((k) => K.bagianDari([k], q) === 0)).toHaveLength(1);
      }
  });
  it('huruf L punya lebih dari satu cara, jumlah kubusnya sama', () => {
    const c = K.caraUrai(ps('hurufL'));
    expect(c.length).toBeGreaterThan(1);
    expect(c[0].bagian.map(K.volume)).toEqual([16, 8]);
    expect(c.map((q) => q.bagian.reduce((n, k) => n + K.volume(k), 0))).toEqual(c.map(() => 24));
  });
  it('balok 4 × 2 × 2 terbelah menjadi dua kubus', () => {
    const c = K.caraUrai(ps('balok'))[0];
    expect(c.bagian.map((k) => `${K.jenis(k)} ${K.ukuran(k)}`)).toEqual(['Kubus 2 × 2 × 2', 'Kubus 2 × 2 × 2']);
    expect(K.caraUrai([[0, 0, 0]])).toEqual([]);
  });
});

describe('tampak depan, atas, samping', () => {
  const gbr = (id: K.BentukId, t: K.TampakId) => K.tampak(K.buat(id), t).map((b) => b.map((k) => (k ? '#' : '.')).join(''));
  it('huruf L', () => {
    expect(gbr('hurufL', 'depan')).toEqual(['......', '......', '.##...', '.##...', '.####.', '.####.']);
    expect(gbr('hurufL', 'atas')).toEqual(['......', '......', '.####.', '.####.', '......', '......']);
    expect(gbr('hurufL', 'kanan').slice(2)).toEqual(['..##..', '..##..', '..##..', '..##..']);
  });
  it('samping kiri adalah cermin samping kanan', () => {
    for (const id of semua) expect(gbr(id, 'kiri')).toEqual(gbr(id, 'kanan').map((b) => [...b].reverse().join('')));
  });
  it('tangga dari kanan: tiga undakan terlihat penuh', () => expect(K.luasTampak(K.tampak(K.buat('tangga'), 'kanan'))).toBe(9));
  it('dari kanan, bagian depan ada di sebelah kiri', () => expect(K.garisPandang('kanan', 0, 5)[0]).toEqual([5, 0, 5]));
});

describe('kubus tersembunyi', () => {
  it('kubus 3 × 3 × 3 dari sudut menyembunyikan 8', () => expect(K.tersembunyi(K.buat('kubus3'), [1, 1, 1]).size).toBe(8));
  it('dari depan hanya baris depan yang terlihat', () => expect(K.tersembunyi(K.buat('kubus3'), [0, 0, 1]).size).toBe(18));
  it('satu kubus selalu terlihat', () => expect(K.tersembunyi(K.tambah([], [2, 0, 2], 'biru')!, [1, 0.6, 1]).size).toBe(0));
});

describe('peta berpetak', () => {
  it('huruf dulu, lalu angka', () => expect(P.notasi([2, 4])).toBe('(C, 4)'));
  it('rumah ke sekolah', () => {
    const r = P.rute([1, 2], [4, 4]);
    expect(r.kalimat).toBe('3 petak ke kanan, lalu 2 petak ke atas');
    expect(r.titik).toHaveLength(r.langkah + 1);
    expect(P.rute([1, 2], [4, 4], 'tegak').kalimat).toBe('2 petak ke atas, lalu 3 petak ke kanan');
    expect(P.rute([4, 4], [1, 2]).kalimat).toBe('3 petak ke kiri, lalu 2 petak ke bawah');
    expect(P.rute([1, 2], [1, 5]).kalimat).toBe('3 petak ke atas');
  });
  it('setiap langkah pindah satu petak', () => {
    for (const u of ['datar', 'tegak'] as const) { const t = P.rute([7, 6], [0, 1], u).titik; for (let i = 1; i < t.length; i++) expect(Math.abs(t[i][0] - t[i - 1][0]) + Math.abs(t[i][1] - t[i - 1][1])).toBe(1); }
  });
  it('lokasi awal tidak bertumpuk', () => expect(new Set(P.SEMUA_LOKASI.map((l) => P.notasi(P.TATA_AWAL[l]))).size).toBe(7));
});
