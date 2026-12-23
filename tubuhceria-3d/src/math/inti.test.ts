import { describe, expect, it } from 'vitest';
import * as T from './tubuh';

describe('bagian tubuh', () => {
  it('dua belas bagian, masing-masing dengan kegunaannya', () => {
    expect(T.SEMUA_BAGIAN).toHaveLength(12);
    for (const b of T.SEMUA_BAGIAN) {
      expect(T.ucapan(b)).toContain(`Ini ${T.BAGIAN[b].nama.toLowerCase()}.`);
      expect(T.BAGIAN[b].contoh.length).toBeGreaterThan(0);
      expect(T.TERMASUK[b]).toContain(b);
    }
    expect(T.ucapan('tangan')).toBe('Ini tangan. Tangan berguna untuk memegang benda dan menulis.');
  });
  it('mengeja kata per huruf', () => {
    expect(T.eja('tangan')).toEqual([['T', 'A', 'N', 'G', 'A', 'N']]);
    expect(T.eja('jari').map((k) => k.join(''))).toEqual(['JARI', 'TANGAN']);
  });
});
describe('benda dan kegunaan', () => {
  it('delapan benda; kalimatnya menyebut bagian yang bekerja', () => {
    expect(T.SEMUA_BENDA).toHaveLength(8);
    for (const b of T.SEMUA_BENDA) T.BENDA[b].bagian.forEach((x) => expect(T.BENDA[b].guna.toLowerCase(), b).toContain(T.BAGIAN[x].nama.toLowerCase()));
  });
  it('kalau tidak cocok: ajakan ramah ke tempat yang cocok', () => {
    expect(T.beri('buku', 'kaki')).toEqual({ ya: false, judul: 'Wah, kaki untuk berjalan!', ajak: 'Yuk, berikan buku ke tangan atau mata untuk membaca.' });
    for (const b of T.SEMUA_BENDA) {
      expect(T.beri(b, null).ya).toBe(true);
      for (const z of Object.keys(T.ZONA) as T.ZonaId[]) {
        const j = T.beri(b, z);
        expect(j.ya).toBe(T.BENDA[b].zona.includes(z));
        if (!j.ya) expect(j.ajak).not.toContain(`ke ${z} `);
      }
    }
  });
});
describe('irama', () => {
  it('urutan PRD, lambat lebih lambat dari sedang', () => {
    expect(T.URUTAN.map(T.sebut)).toEqual(['Kepala', 'Pundak', 'Lutut', 'Kaki', 'Mata', 'Telinga', 'Mulut', 'Hidung']);
    expect(T.KETUK.lambat).toBeGreaterThan(T.KETUK.sedang);
  });
  it('acak: bagian yang sama, urutan lain, tidak pernah dua kali berturut-turut', () => {
    let lama = T.URUTAN;
    for (let i = 0; i < 400; i++) {
      const baru = T.acak(lama);
      expect([...baru].sort()).toEqual([...T.URUTAN].sort());
      expect(baru).not.toEqual(lama);
      expect(baru[0]).not.toBe(lama[lama.length - 1]);
      lama = baru;
    }
  });
});
describe('poster', () => {
  it('6 sampai 8 label, kartunya teracak, dua poster memuat semua bagian', () => {
    for (const p of ['tubuh', 'wajah'] as const) {
      const a = T.labelPoster(p);
      expect(a.length).toBeGreaterThanOrEqual(6);
      expect(a.length).toBeLessThanOrEqual(8);
      expect(new Set(T.kartuPoster(p)).size).toBe(a.length);
      expect(T.kartuPoster(p)).not.toEqual(a);
    }
    expect(new Set([...T.labelPoster('tubuh'), ...T.labelPoster('wajah')]).size).toBe(12);
  });
  it('cerita menyebut yang sudah ditempel', () => {
    expect(T.ceritaPoster('tubuh', [])).toEqual([]);
    expect(T.ceritaPoster('tubuh', ['kaki', 'rambut'])).toEqual(['Ini rambut dan kaki.']);
    expect(T.ceritaPoster('wajah', T.labelPoster('wajah'))).toHaveLength(2);
  });
  it('kata yang dibaca', () => {
    expect(T.kataDi('Ini kaki.', 5)).toBe(1);
    expect(T.jadwalKata('Ini kaki.')).toHaveLength(3);
  });
});
