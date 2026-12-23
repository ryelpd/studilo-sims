import { describe, expect, it } from 'vitest';
import * as I from './indra';

describe('pancaindra', () => {
  it('ada lima indra dengan fungsinya', () => {
    expect(I.SEMUA_INDRA).toEqual(['mata', 'telinga', 'hidung', 'lidah', 'kulit']);
    I.SEMUA_INDRA.forEach((i) => I.INDRA[i].contoh.forEach((c) => expect(I.INDRA[i].guna).toContain(c)));
  });
});
describe('benda dan peristiwa', () => {
  it('sepuluh benda dan tiga peristiwa, semuanya bisa diamati', () => {
    expect(I.SEMUA_BENDA).toHaveLength(10);
    expect(I.SEMUA_PERISTIWA).toHaveLength(3);
    I.SEMUA_SUBJEK.forEach((s) => expect(I.berguna(s), s).toContain('mata'));
    I.SEMUA_PERISTIWA.forEach((s) => expect(I.berguna(s), s).toHaveLength(4));
  });
  it('kalimat contoh dari PRD', () => {
    expect(I.jawab('es', 'kulit')).toEqual({ ya: true, judul: 'Es batu terasa dingin dan licin saat disentuh kulit.' });
    expect(I.jawab('melati', 'telinga')).toEqual({ ya: false, judul: 'Bunga tidak bersuara.', ajak: 'Coba pakai hidung untuk mencium aromanya!' });
  });
  it('jawaban ramah hanya menyarankan indra yang berguna', () => {
    for (const s of I.SEMUA_SUBJEK)
      for (const i of I.SEMUA_INDRA) {
        const j = I.jawab(s, i);
        expect(j.judul).toMatch(/[.!]$/);
        if (j.ya) continue;
        const saran = I.SEMUA_INDRA.filter((x) => new RegExp(`\\b${x}\\b`).test(j.ajak!));
        expect(saran.length, `${s} ${i}`).toBeGreaterThan(0);
        saran.forEach((x) => expect(I.berguna(s)).toContain(x));
      }
  });
  it('yang bukan makanan tidak pernah dikecap', () => {
    for (const s of ['kapas', 'batu', 'lonceng', 'gitar', 'melati', 'pelangi', 'hujan', 'taman'] as const) expect(I.berguna(s)).not.toContain('lidah');
    expect(I.berguna('dapur')).not.toContain('kulit');
  });
});
describe('kartu', () => {
  it('tiap stiker milik indra yang berguna dan pendek', () => {
    for (const s of I.SEMUA_SUBJEK) {
      const st = I.stiker(s);
      expect(new Set(st.map((x) => x.id)).size).toBe(st.length);
      st.forEach((x) => expect(x.kata.length).toBeLessThanOrEqual(20));
    }
  });
  it('bercerita dari stiker yang ditempel', () => {
    expect(I.ceritaKartu('es', [])).toEqual([]);
    expect(I.ceritaKartu('es', ['es-kulit-0', 'es-kulit-1', 'es-mata-0'])).toEqual(['Aku mengamati es batu.', 'Es batu terlihat bening.', 'Es batu terasa dingin dan licin.']);
    expect(I.ceritaKartu('lonceng', ['lonceng-telinga-0', 'lonceng-telinga-1'])).toEqual(['Aku mengamati lonceng.', 'Lonceng terdengar nyaring. Teng, teng!']);
    expect(I.ceritaKartu('hujan', ['hujan-telinga-0', 'hujan-hidung-0'])).toEqual(['Aku mengamati hujan turun di halaman.', 'Telingaku mendengar bunyi tik, tik, tik.', 'Hidungku mencium bau tanah basah.']);
  });
});
