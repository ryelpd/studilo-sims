import { describe, expect, it } from 'vitest';
import * as D from './darah';

const U = Array.from({ length: 401 }, (_, i) => i / 400);
describe('detak', () => {
  it('mulus dari detak ke detak', () => {
    for (const f of [D.tekanSerambi, D.tekanBilik, D.katupAV, D.katupSL, D.ekg]) {
      expect(Math.abs(f(0) - f(1))).toBeLessThan(0.02);
      for (const u of U) expect(f(u)).toBeLessThanOrEqual(1.02);
    }
  });
  it('kedua macam katup tidak pernah terbuka bersamaan', () => { for (const u of U) expect(Math.min(D.katupAV(u), D.katupSL(u))).toBeLessThan(0.12); });
  it('serambi menekan sebelum bilik, dan bilik menekan saat katup arteri terbuka', () => {
    const puncak = (f: (u: number) => number) => U.reduce((a, u) => (f(u) > f(a) ? u : a), 0);
    expect(puncak(D.tekanSerambi)).toBeLessThan(puncak(D.tekanBilik));
    expect(D.katupSL(puncak(D.tekanBilik))).toBeGreaterThan(0.95);
    expect(D.katupAV(puncak(D.tekanBilik))).toBeLessThan(0.02);
    expect(puncak(D.ekg)).toBeLessThan(puncak(D.tekanBilik));
  });
  it('sel darah hanya maju, tanpa lompatan', () => {
    let l = D.jalanJantung(0);
    expect(l).toBeCloseTo(0, 5);
    for (let w = 0; w <= D.UMUR; w += 0.005) { const s = D.jalanJantung(w); expect(s).toBeGreaterThanOrEqual(l - 1e-9); expect(s - l).toBeLessThan(0.02); l = s; }
    expect(D.jalanJantung(2.99)).toBeCloseTo(1, 2);
  });
  it('sel melewati katup hanya saat katupnya terbuka', () => {
    for (let w = 0; w < 2; w += 0.01) {
      const u = (w + 0.5) % 1;
      const laju = D.jalanJantung(w + 0.01) - D.jalanJantung(w);
      const s = D.jalanJantung(w);
      if (s > 0.42 && s < 0.6 && laju > 0.003) expect(D.katupAV(u)).toBeGreaterThan(0.5);
      if (s > 0.69 && s < 0.8 && laju > 0.003) expect(D.katupSL(u)).toBeGreaterThan(0.5);
    }
  });
  it('aliran berdenyut tetapi satu satuan per detak', () => { let l = 0; for (let n = 0; n < 4; n += 0.01) { const a = D.alir(n); expect(a).toBeGreaterThanOrEqual(l - 1e-9); l = a; } expect(D.alir(3)).toBeCloseTo(3, 6); });
});
describe('jalur', () => {
  it('peredaran kecil dan besar saling menyambung', () => {
    const { kecil, besar } = D.SINGGAH;
    expect([kecil[0].nama, kecil[4].nama]).toEqual(['Bilik kanan', 'Serambi kiri']);
    expect([besar[0].nama, besar[4].nama]).toEqual(['Bilik kiri', 'Serambi kanan']);
    expect([kecil[0].gas, kecil[4].gas, besar[0].gas, besar[4].gas]).toEqual(['co2', 'o2', 'o2', 'co2']);
    expect([0, 0.2, 0.5, 0.7, 0.95].map(D.singgahDi)).toEqual([0, 1, 2, 3, 4]);
  });
  it('BPM sesuai PRD', () => expect(D.SEMUA_AKTIVITAS.map((a) => D.AKTIVITAS[a].bpm)).toEqual([65, 75, 95, 135]));
});
describe('klinik', () => {
  it('angka tensimeter cocok dengan namanya', () => {
    expect(D.SEMUA_GANGGUAN.map((g) => D.sebutTensi(D.GANGGUAN[g].tensi))).toEqual(['Normal', 'Tinggi', 'Rendah', 'Tinggi', 'Normal']);
    expect(D.sebutTensi(D.SEHAT.tensi)).toBe('Normal');
  });
  it('setiap jawaban yang belum cocok mendapat petunjuk, tanpa kata salah', () => {
    for (const a of D.SEMUA_GANGGUAN) for (const b of D.SEMUA_GANGGUAN) { const t = D.tanggapan(a, b); expect(t.startsWith('Cocok!')).toBe(a === b); expect(t).not.toMatch(/salah/i); }
  });
});
describe('kebiasaan', () => {
  it('contoh PRD: tiga kebiasaan sehat = 95', () => expect(D.kesehatan(['olahraga', 'sayur', 'tidur'])).toBe(95));
  it('sehat menaikkan, risiko menurunkan, plak mengikuti', () => {
    expect(D.kesehatan([])).toBe(65);
    expect(D.kesehatan(['olahraga', 'sayur', 'air', 'tidur'])).toBe(100);
    expect(D.kesehatan(['lemak', 'malas', 'asap'])).toBe(20);
    expect(D.plakDi(100)).toBe(0);
    expect(D.plakDi(20)).toBeGreaterThan(D.plakDi(65));
  });
  it('olahraga dan kurang gerak saling menggantikan', () => expect(D.gantiAktif(['malas', 'air'], 'olahraga')).toEqual({ aktif: ['air', 'olahraga'], lepas: 'malas' }));
});
