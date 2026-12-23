import { describe, expect, it } from 'vitest';
import * as E from './energi';

describe('energi', () => {
  it('setiap alat mengubah energi: yang masuk tidak sama dengan yang keluar', () => {
    for (const a of Object.values(E.ALAT)) {
      expect(a.hasil.length).toBeGreaterThan(0);
      expect(a.hasil).not.toContain(a.masuk);
      for (const s of a.sedikit ?? []) expect(a.hasil).not.toContain(s);
    }
  });
  it('contoh PRD Modul 2', () => {
    const r = (id: E.AlatId) => [E.ALAT[id].masuk, ...E.ALAT[id].hasil];
    expect(r('setrika')).toEqual(['listrik', 'panas']);
    expect(r('kipas')).toEqual(['listrik', 'gerak']);
    expect(r('senter')).toEqual(['kimia', 'cahaya']);
    expect(r('tv')).toEqual(['listrik', 'cahaya', 'bunyi']);
    expect(r('gendang')).toEqual(['gerak', 'bunyi']);
    expect(r('panel')).toEqual(['cahaya', 'listrik']);
    expect(r('kompor')).toEqual(['kimia', 'panas', 'cahaya']);
    expect(r('anak')).toEqual(['kimia', 'gerak']);
    expect(E.PILIHAN_MESIN).toHaveLength(8);
    expect(E.kalimatUbah('tv')).toBe('Televisi mengubah energi listrik menjadi energi cahaya dan bunyi, dan sedikit panas.');
  });
  it('rak: satu benda bisa masuk lebih dari satu laci, dan setiap laci terisi', () => {
    expect(E.coba('lilin', 'cahaya').cocok && E.coba('lilin', 'panas').cocok).toBe(true);
    expect(E.coba('kipas', 'listrik')).toEqual({ cocok: false, kata: 'Kipas Angin memakai energi listrik. Energi apa yang dihasilkannya?' });
    for (const j of E.JENIS) {
      const n = E.RAK_ID.filter((id) => E.RAK[id].hasil.includes(j)).length;
      expect(n).toBeGreaterThan(1);
      expect(n).toBeLessThanOrEqual(4);
    }
  });
  it('rantai energi berhenti di sambungan yang tidak cocok', () => {
    expect(E.alurRantai('matahari', ['panel', 'lampu'])).toEqual({ sambung: ['cahaya', 'listrik'], hidup: [true, true] });
    expect(E.alurRantai('makanan', ['anak', 'gitar']).hidup).toEqual([true, true]);
    expect(E.alurRantai('angin', ['turbin', 'tv']).sambung).toEqual(['gerak', 'listrik']);
    expect(E.alurRantai('matahari', ['kipas', 'lampu']).hidup).toEqual([false, false]);
    expect(E.alurRantai('baterai', ['setrika', 'lampu']).hidup).toEqual([true, false]);
    expect(E.alurRantai('matahari', [null, 'lampu']).hidup).toEqual([false, false]);
  });
  it('percobaan: lebih dekat, lebih kencang, lebih banyak baterai = lebih kuat', () => {
    expect(E.putarSpiral(false, 10)).toBe(0);
    expect(E.putarSpiral(true, 10)).toBeGreaterThan(E.putarSpiral(true, 20));
    expect(E.putarSpiral(true, 20)).toBeGreaterThan(E.putarSpiral(true, 30));
    expect([10, 17, 30].map((c) => E.cepatKata(E.putarSpiral(true, c)))).toEqual(['cepat', 'sedang', 'pelan']);
    expect(E.KARET[0].hz < E.KARET[1].hz && E.KARET[1].hz < E.KARET[2].hz).toBe(true);
    expect(E.arus({ baterai: 2, sambung: false, saklar: true })).toBe(0);
    expect(E.arus({ baterai: 2, sambung: true, saklar: true })).toBe(2 * E.arus({ baterai: 1, sambung: true, saklar: true }));
    expect(E.putarKincir(0)).toBe(0);
    expect(E.jarakMobil(5)).toBe(100);
  });
  it('mobil karet melaju mulus: tidak melompat, tidak mundur, berhenti pelan', () => {
    const x = Array.from({ length: 1001 }, (_, i) => E.tempuhMobil(i / 1000));
    const v = x.slice(1).map((q, i) => q - x[i]);
    expect([x[0], x[1000]]).toEqual([0, 1]);
    expect(Math.min(...v)).toBeGreaterThan(0);
    expect(Math.max(...v)).toBeLessThan(0.0025);
    // the speed changes little by little as well
    expect(Math.max(...v.slice(1).map((q, i) => Math.abs(q - v[i])))).toBeLessThan(2e-5);
    expect(v[999]).toBeLessThan(1e-4);
  });
  it('fotosintesis butuh cahaya, air, dan karbon dioksida', () => {
    expect(E.fotosintesis('terang', true)).toEqual({ laju: 6, glukosa: true, layu: false });
    expect(E.fotosintesis('redup', true).laju).toBe(2);
    expect(E.fotosintesis('gelap', true).laju).toBe(0);
    expect(E.fotosintesis('terang', false)).toEqual({ laju: 0, glukosa: false, layu: true });
    expect(E.fotosintesis('terang', true, false).laju).toBe(0);
  });
});
