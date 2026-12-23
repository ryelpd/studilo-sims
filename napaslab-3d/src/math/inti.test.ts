import { describe, expect, it } from 'vitest';
import * as N from './napas';

describe('siklus napas', () => {
  it('volume naik saat inspirasi, turun saat ekspirasi, tanpa lompatan', () => {
    for (let i = 0; i < 400; i++) {
      const [a, b] = [i / 400, (i + 1) / 400];
      const d = N.volume(b) - N.volume(a);
      expect(Math.abs(d)).toBeLessThan(0.012);
      if (N.faseDi(a) === N.faseDi(b) && b < 1) expect(N.faseDi(a) === 'inspirasi' ? d : -d).toBeGreaterThanOrEqual(-1e-9);
    }
    expect(N.volume(0)).toBe(0);
    expect(N.volume(N.TARIK)).toBeCloseTo(1);
  });
  it('jam melanjutkan dari volume yang digeser jari', () => {
    for (const f of ['inspirasi', 'ekspirasi'] as const) for (const v of [0.02, 0.3, 0.5, 0.97]) { const u = N.momen(v, f); expect(N.volume(u)).toBeCloseTo(v, 3); expect(N.faseDi(u)).toBe(f); }
  });
  it('dada dipimpin rusuk, perut dipimpin diafragma, keduanya selalu membantu', () => {
    const [d, p] = [N.gerakOtot('dada', 1), N.gerakOtot('perut', 1)];
    expect(d.rusuk).toBeGreaterThan(d.diafragma);
    expect(p.diafragma).toBeGreaterThan(p.rusuk);
    expect(Math.min(d.diafragma, p.rusuk)).toBeGreaterThan(0);
  });
  it('delapan organ berurutan dari hidung ke diafragma', () => {
    expect(N.SEMUA_ORGAN).toHaveLength(8);
    expect(N.organBerikut(null)).toBe('hidung');
    expect(N.organBerikut('diafragma')).toBe('hidung');
  });
});
describe('frekuensi napas', () => {
  const f = (o: Partial<N.Faktor>) => N.frekuensi(N.ubahFaktor(N.FAKTOR_AWAL, o).faktor);
  it('angka contoh PRD', () => {
    expect(f({})).toBe(16);
    expect(N.frekuensi({ aktivitas: 'lari', usia: 'anak', posisi: 'berdiri', kondisi: 'normal' })).toBe(38);
  });
  it('makin berat aktivitasnya makin cepat, untuk semua usia dan kondisi', () => {
    for (const usia of N.SEMUA_USIA) for (const kondisi of N.SEMUA_KONDISI) {
      const n = N.SEMUA_AKTIVITAS.map((aktivitas) => N.frekuensi(N.ubahFaktor({ ...N.FAKTOR_AWAL, usia, kondisi }, { aktivitas }).faktor));
      expect([...n].sort((a, b) => a - b)).toEqual(n);
      expect(new Set(n).size).toBe(4);
      expect(n[0]).toBeGreaterThanOrEqual(12);
    }
    expect(f({ usia: 'anak' })).toBeGreaterThan(f({ usia: 'lansia' }));
    expect(f({ usia: 'lansia' })).toBeGreaterThan(f({}));
    expect(f({ kondisi: 'demam' })).toBeGreaterThan(f({}));
    expect(f({ posisi: 'baring' })).toBeLessThan(f({ posisi: 'berdiri' }));
  });
  it('tidak ada gabungan yang mustahil', () => {
    let q = N.FAKTOR_AWAL;
    for (let i = 0; i < 300; i++) {
      const r = (n: number) => (i * 7919 + n * 104729) % 97;
      const b: Partial<N.Faktor> = i % 2 ? { aktivitas: N.SEMUA_AKTIVITAS[r(1) % 4] } : { posisi: N.SEMUA_POSISI[r(2) % 3] };
      q = N.ubahFaktor(q, b).faktor;
      if (q.aktivitas === 'tidur') expect(q.posisi).toBe('baring');
      if (q.aktivitas === 'jalan' || q.aktivitas === 'lari') expect(q.posisi).toBe('berdiri');
      for (const k of Object.keys(b) as Array<keyof N.Faktor>) expect(q[k]).toBe(b[k]);
    }
  });
  it('perbandingan adil hanya jika satu faktor berbeda', () => {
    const a = N.FAKTOR_AWAL;
    expect(N.bedaSatu(a, a)).toBeNull();
    expect(N.bedaSatu(a, { ...a, usia: 'anak' })).toBe('usia');
    expect(N.bedaSatu(a, { ...a, aktivitas: 'lari', posisi: 'berdiri' })).toBe('aktivitas');
    expect(N.bedaSatu(a, { ...a, usia: 'anak', kondisi: 'demam' })).toBeNull();
  });
});
describe('klinik dan kebiasaan', () => {
  it('tanggapan selalu ramah dan hanya cocok untuk kasusnya', () => {
    for (const k of N.SEMUA_GANGGUAN) for (const j of N.SEMUA_GANGGUAN) {
      const t = N.tanggapan(k, j);
      expect(t.startsWith('Cocok!')).toBe(k === j);
      expect(t).not.toMatch(/salah|gagal/i);
    }
  });
  it('kesegaran paru 40 sampai 100 dan setiap kebiasaan menambah', () => {
    expect(N.kesegaran([])).toBe(40);
    expect(N.kesegaran(N.SEMUA_KEBIASAAN)).toBe(100);
    for (const k of N.SEMUA_KEBIASAAN) expect(N.kesegaran([k])).toBeGreaterThan(40);
    expect(N.kesegaran(['olahraga', 'olahraga'])).toBe(N.kesegaran(['olahraga']));
  });
});
