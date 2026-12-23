import { describe, expect, it } from 'vitest';
import * as K from './keluarga';

const kosong: K.Identitas = { lengkap: '', panggilan: '', umur: 7, alamat: '' };
describe('identitas', () => {
  it('memperkenalkan empat bagian dengan urutan yang benar', () => {
    expect(K.perkenalan(K.TEMAN.budi)).toEqual(['Halo, teman-teman!', 'Namaku Budi Santoso.', 'Panggil saja aku Budi.', 'Umurku 7 tahun.', 'Rumahku di Jalan Melati No. 5.', 'Senang berkenalan denganmu!']);
    expect(K.bagianKalimat(K.TEMAN.budi, 0)).toBeNull();
    expect(K.bagianKalimat(K.TEMAN.budi, 4)).toBe('alamat');
    expect(K.bagianKalimat(K.TEMAN.budi, 5)).toBeNull();
  });
  it('melewati kotak yang masih kosong dan merapikan spasi serta titik', () => {
    expect(K.perkenalan(kosong)).toHaveLength(3);
    expect(K.bagianKalimat(kosong, 1)).toBe('umur');
    expect(K.kalimatBagian('lengkap', { ...kosong, lengkap: '  Rara   Ayu. ' })).toBe('Namaku Rara Ayu.');
    expect(K.kosong({ ...kosong, panggilan: 'Ra', alamat: ' ' })).toEqual(['lengkap', 'alamat']);
  });
  it('sorotan kata mengikuti suara', () => {
    const k = 'Rumahku di Jl. Melati No. 5.';
    const j = K.jadwalKata(k);
    expect(j).toHaveLength(K.kata(k).length + 1);
    for (let i = 1; i < j.length; i++) expect(j[i]).toBeGreaterThan(j[i - 1]);
    // spoken: "Rumahku di Jalan Melati nomor 5."
    expect(K.kataDi(k, 0)).toBe(0);
    expect(K.kataDi(k, 'Rumahku di '.length)).toBe(2);
    expect(K.kataDi(k, 'Rumahku di Jalan Melati '.length)).toBe(4);
    expect(K.kataDi(k, 999)).toBe(5);
  });
});
describe('kartu', () => {
  it('umur tetap antara 5 dan 9', () => expect([1, 5, 7, 12].map(K.jepitUmur)).toEqual([5, 5, 7, 9]));
  it('paling banyak tiga stiker dan tidak pernah kembar', () => {
    let s: Array<K.StikerId | null> = [null, null, null];
    for (const x of ['bola', 'buku', 'kucing'] as const) s = K.tempelStiker(s, x);
    expect(K.tempelStiker(s, 'bunga')).toBe(s);
    expect(K.tempelStiker(s, 'bunga', 1)).toEqual(['bola', 'bunga', 'kucing']);
    expect(K.tempelStiker(s, 'bola', 2)).toEqual([null, 'buku', 'bola']);
    expect(K.lepasStiker(s, 'buku')).toEqual(['bola', null, 'kucing']);
  });
});
describe('cerita', () => {
  const c: K.Cerita = { anggota: ['ayah', 'ibu'], momen: 'belajar', rasa: 'senang', kalimat: ' Aku sayang kalian ' };
  it('menyusun kalimat tiap panel', () => {
    expect(K.ceritaUtuh(c)).toEqual(['Ini aku bersama Ayah dan Ibu.', 'Ayah dan Ibu membantuku belajar.', 'Aku merasa senang.', 'Aku sayang kalian.']);
    expect(K.siap(c)).toBe(true);
    expect(K.siap({ ...c, anggota: [] })).toBe(false);
  });
  it('anggota dipilih dan dilepas, paling banyak tiga', () => {
    let a = K.gantiAnggota([], 'nenek');
    a = K.gantiAnggota(a, 'ayah');
    expect(a).toEqual(['ayah', 'nenek']);
    a = K.gantiAnggota(a, 'adik');
    expect(K.gantiAnggota(a, 'ibu')).toBe(a);
    expect(K.daftar(a.map((x) => K.ANGGOTA[x]))).toBe('Ayah, Adik, dan Nenek');
    expect(K.gantiAnggota(a, 'adik')).toEqual(['ayah', 'nenek']);
  });
  it('setiap momen punya kalimat untuk siapa pun', () => K.SEMUA_MOMEN.forEach((m) => expect(K.MOMEN[m].kalimat('Kakek')).toMatch(/Kakek.*\.$/)));
});
