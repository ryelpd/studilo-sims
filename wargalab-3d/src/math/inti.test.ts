import { describe, expect, it } from 'vitest';
import * as W from './warga';

describe('peran', () => {
  it('setiap lingkungan punya lima tokoh atau lebih, termasuk aku', () => {
    for (const l of W.SEMUA_LINGKUNGAN) {
      expect(W.tokohDi(l).length).toBeGreaterThanOrEqual(5);
      expect(W.tokohDi(l)).toContain(W.akuDi(l));
      expect(W.PERAN[W.akuDi(l)].kedudukan.startsWith(W.LINGKUNGAN[l].peran)).toBe(true);
    }
  });
  it('setiap tokoh punya kedudukan dan tiga kewajiban', () => {
    for (const t of W.SEMUA_TOKOH) {
      expect(W.PERAN[t].kedudukan).toBeTruthy();
      expect(new Set(W.PERAN[t].tugas).size).toBe(3);
    }
  });
  it('sorot peran melewati ketiga lingkungan', () => {
    expect(W.sesudah('rumah')).toBe('sekolah');
    expect(W.sesudah(W.sesudah(W.sesudah('rumah')))).toBe('rumah');
    expect(W.kalimatSorot('sekolah')).toBe('Di sekolah, aku adalah Warga Sekolah.');
  });
});
describe('aturan', () => {
  it('setiap lingkungan punya aturan tertulis dan tidak tertulis', () => {
    for (const l of W.SEMUA_LINGKUNGAN) {
      const a = W.aturanDi(l).map((x) => W.ATURAN[x].tertulis);
      expect(a).toContain(true);
      expect(a).toContain(false);
    }
  });
  it('ditaati dan diabaikan selalu berbeda sebab dan akibatnya', () => {
    for (const a of W.SEMUA_ATURAN) for (const k of ['sebab', 'akibat', 'pendek'] as const) expect(W.ATURAN[a].taat[k]).not.toBe(W.ATURAN[a].abai[k]);
  });
});
describe('interaksi', () => {
  it('sembilan adegan: setiap jenis ada di setiap lingkungan', () => {
    expect(W.SEMUA_INTERAKSI).toHaveLength(9);
    for (const l of W.SEMUA_LINGKUNGAN) expect(W.adeganTampil(l, null).map(W.jenisDari)).toEqual(W.SEMUA_JENIS);
    for (const j of W.SEMUA_JENIS) expect(W.adeganTampil('rumah', j).map(W.lingkunganDari)).toEqual(W.SEMUA_LINGKUNGAN);
  });
  it('setiap perselisihan punya tiga langkah damai', () => {
    for (const i of W.SEMUA_INTERAKSI) expect(W.INTERAKSI[i].solusi).toHaveLength(3);
  });
});
describe('kartu', () => {
  it('empat pilihan untuk setiap tempat', () => {
    for (const s of W.SEMUA_SLOT) expect(W.aksiUntuk(s)).toHaveLength(4);
  });
  it('tulisan sendiri menggantikan stiker, dan tempat kosong berikutnya ditemukan', () => {
    const k = W.kartuKosong();
    expect(W.terisi(k)).toBe(0);
    expect(W.slotKosong(k, 'rumah-peran')).toBe('rumah-interaksi');
    k['rumah-peran'] = { aksi: 'sapu', tulis: '  ' };
    expect(W.teksSlot(k['rumah-peran'])).toBe('Menyapu lantai rumah');
    k['rumah-peran'].tulis = 'Mencuci piring';
    expect(W.teksSlot(k['rumah-peran'])).toBe('Mencuci piring');
    expect(W.slotKosong(k, 'masyarakat-interaksi')).toBe('rumah-interaksi');
    for (const s of W.SEMUA_SLOT) k[s].tulis = 'x';
    expect(W.terisi(k)).toBe(6);
    expect(W.slotKosong(k, 'sekolah-peran')).toBe('sekolah-peran');
  });
});
