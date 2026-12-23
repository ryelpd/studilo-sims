import { describe, expect, it } from 'vitest';
import * as R from './rumah';

describe('merawat', () => {
  it('kedua area memakai keempat alat dan bendanya tidak bertumpuk', () => {
    for (const a of ['ruang', 'halaman'] as const) {
      const k = R.KOTORAN[a];
      expect(new Set(k.map((x) => x.alat)).size).toBe(4);
      expect(new Set(k.map((x) => x.id)).size).toBe(k.length);
      k.forEach((x, i) => k.slice(i + 1).forEach((y) => expect(Math.hypot(x.p[0] - y.p[0], x.p[1] - y.p[1]), `${a} ${x.id} ${y.id}`).toBeGreaterThan(0.6)));
      expect(R.sisa(a, k.map((x) => x.id))).toHaveLength(0);
    }
  });
  it('kalimat perawatan selesai dengan titik', () => R.SEMUA_TITIK.forEach((t) => [R.TITIK[t].rawat, R.TITIK[t].untuk, R.TITIK[t].sehat, R.TITIK[t].tidak].forEach((k) => expect(k).toMatch(/\.$/))));
});
describe('letak', () => {
  it('empat arah dilihat saat menghadap ke rumah', () => {
    expect([R.arah(3, 1), R.arah(-3, 1), R.arah(0.5, 2), R.arah(0.5, -2)]).toEqual(['kanan', 'kiri', 'depan', 'belakang']);
  });
  it('peta cocok dengan contoh di PRD', () => {
    expect(R.kalimatTempat('taman')).toBe('Di sebelah kanan rumahku ada taman bermain.');
    expect(R.kalimatTempat('jalan')).toBe('Di depan rumahku ada jalan raya.');
    expect(R.SEMUA_TEMPAT.filter((t) => R.arahTempat(t) === 'kiri')).toEqual(['tetangga', 'sekolah']);
    expect(R.SEMUA_TEMPAT.filter((t) => t !== 'rumahku' && R.arahTempat(t) === 'belakang')).toEqual(['pohon', 'sungai', 'jembatan']);
    expect(R.SEMUA_TEMPAT.filter((t) => R.TEMPAT[t].alami)).toEqual(['rumput', 'pohon', 'sungai']);
  });
});
describe('denah', () => {
  const d: R.Denah = { tempel: [...R.DENAH_AWAL.tempel, { no: 1, id: 'sekolah', p: [3, 0] }, { no: 2, id: 'pohon', p: [2, 0.4] }, { no: 3, id: 'pohon', p: [4.5, 0.4] }, { no: 4, id: 'masjid', p: [-3, 0] }], garis: [{ kuas: 'jalan', t: [[-5, 1.5], [0, 1.5], [5, 1.5]] }] };
  it('menceritakan sekitar rumah, yang dekat dulu, tanpa mengulang', () => {
    expect(R.ceritaDenah(d)).toEqual(['Ini denah rumahku.', 'Di depan rumahku ada jalan.', 'Di sebelah kanan rumahku ada pohon dan sekolah.', 'Di sebelah kiri rumahku ada masjid.']);
    expect(R.ceritaDenah(R.DENAH_AWAL)).toEqual([]);
  });
  it('stiker baru selalu mendapat tempat kosong di dalam kertas', () => {
    let t = R.DENAH_AWAL.tempel;
    for (let i = 1; i < R.MAKS_TEMPEL; i++) {
      const p = R.tempatBebas([0, 0.1], i % 2 ? 'toko' : 'pohon', t);
      expect(R.jepit(p)).toEqual(p);
      t.forEach((l) => expect(Math.hypot(l.p[0] - p[0], l.p[1] - p[1])).toBeGreaterThan(0.6));
      t = [...t, { no: i, id: i % 2 ? 'toko' : 'pohon', p }];
    }
    expect(R.tempatBebas([99, -99], 'toko', [])).toEqual(R.jepit([99, -99]));
  });
  it('jalan yang menyeberangi sungai mendapat satu jembatan', () => {
    const s: R.Garis = { kuas: 'sungai', t: [[0, -3], [0.1, 0], [0, 3]] };
    const j = R.jembatanDi([s, { kuas: 'jalan', t: [[-2, 1], [2, 1]] }]);
    expect(j).toHaveLength(1);
    expect(j[0].p[1]).toBeCloseTo(1);
    expect(j[0].sudut).toBeCloseTo(0);
    expect(R.jembatanDi([s, { kuas: 'rumput', t: [[-2, 1], [2, 1]] }])).toHaveLength(0);
  });
  it('titik yang terlalu dekat dilewati', () => {
    const t = R.tambahTitik([[0, 0]], [0.02, 0]);
    expect(t).toHaveLength(1);
    expect(R.tambahTitik(t, [0.5, 0])).toHaveLength(2);
  });
});
