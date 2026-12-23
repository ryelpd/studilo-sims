import { describe, expect, it } from 'vitest';
import { BARANG, DIUKUR, SATUAN, SEMUA_SATUAN, SET, URUT, banding, jumlah, kalimatBerat, kalimatUkur, miring, persediaan, salahUrut, terkecoh, ukuran, type BarangId, type SetId } from './berat';
import { DIBANDING, KEGIATAN, URUT_LAMA, bagianHari, cocok, digital, jarum, kalimatLama, kata, kePas, lamaTayang, lamanya, menitTayang, sebut, sedang, selisihMenit } from './jam';

describe('berat', () => {
  it('yang berat turun, yang ringan naik, sama berat rata', () => {
    expect(miring(8, 1)).toBeLessThan(-10);
    expect(miring(1, 2)).toBeGreaterThan(3);
    expect(miring(2, 2)).toBe(0);
    expect(banding(['semangka'], ['stroberi'])).toBe('kiri');
    expect(banding(['apel'], ['jeruk'])).toBe('sama');
  });
  it('kalimatnya benar', () => {
    expect(kalimatBerat(['stroberi'], ['semangka'])).toBe('Semangka lebih berat daripada stroberi.');
    expect(kalimatBerat(['apel'], ['jeruk'])).toBe('Apel sama berat dengan jeruk.');
    expect(kalimatBerat(['nanas', 'apel'], ['semangka'])).toBe('Nanas dan apel sama berat dengan semangka.');
    expect(kalimatBerat([], ['apel'])).toContain('piring kiri');
  });
  it('setiap kelompok punya dua benda ringan yang seberat satu benda, dan dua benda yang sama berat', () => {
    for (const id of Object.keys(SET) as SetId[]) {
      const isi = SET[id].isi;
      const sama = isi.some((a, i) => isi.some((b, j) => j > i && BARANG[a].w === BARANG[b].w));
      expect(sama, id).toBe(true);
      const dua = isi.some((a) => isi.some((b, i) => isi.some((c, j) => j > i && a !== b && a !== c && jumlah([b, c]) === BARANG[a].w)));
      expect(dua, id).toBe(true);
    }
  });
  it('besar belum tentu berat', () => {
    expect(terkecoh(['balon'], ['batu'])).toBe(true);
    expect(terkecoh(['semangka'], ['stroberi'])).toBe(false);
  });
  it('urutan bisa diperiksa', () => {
    for (const u of Object.values(URUT)) {
      const w = u.isi.map((b) => BARANG[b].w);
      expect(new Set(w).size).toBe(3);
      expect(salahUrut(w)).not.toBeNull();
      expect(salahUrut([...w].sort((a, b) => a - b))).toBeNull();
    }
  });
  it('semangka = 4 kubus = 8 kelereng = 2 koin; beda satuan beda angka', () => {
    expect(SEMUA_SATUAN.map((s) => ukuran('semangka', s))).toEqual([4, 8, 2]);
    expect(kalimatUkur('semangka', 'kubus', 4)).toEqual({ judul: 'Berat semangka sama dengan 4 kubus kayu.', pas: true });
    expect(kalimatUkur('melon', 'kubus', 4).judul).toBe('Melon: lebih dari 3, kurang dari 4 kubus kayu.');
    expect(kalimatUkur('melon', 'kubus', 3).judul).toContain('Coba tambah satu');
  });
  it('persediaan satuan selalu cukup', () => {
    for (const b of DIUKUR as BarangId[]) for (const s of SEMUA_SATUAN) expect(persediaan(b, s) * SATUAN[s].w, `${b} ${s}`).toBeGreaterThanOrEqual(BARANG[b].w);
  });
});

describe('jam', () => {
  it('jarum pendek ada di tengah dua angka saat setengah jam', () => {
    expect(jarum(450)).toEqual({ pendek: 225, panjang: 180 });
    expect(jarum(14 * 60)).toEqual({ pendek: 60, panjang: 0 });
  });
  it('tulisan dan ucapan', () => {
    expect(digital(420)).toBe('07.00');
    expect(digital(-30)).toBe('23.30');
    expect(sebut(420)).toBe('pukul tujuh pagi');
    expect(sebut(450)).toBe('setengah delapan pagi');
    expect(sebut(750)).toBe('setengah satu siang');
    expect(sebut(840)).toBe('pukul dua siang');
    expect(sebut(1200)).toBe('pukul delapan malam');
    expect(sebut(435)).toBe('pukul tujuh lewat lima belas menit pagi');
    expect(sebut(0)).toBe('pukul dua belas malam');
    expect([kata(10), kata(11), kata(12), kata(55)]).toEqual(['sepuluh', 'sebelas', 'dua belas', 'lima puluh lima']);
  });
  it('bagian hari dan kegiatan', () => {
    expect([300, 720, 960, 1140, 60].map(bagianHari)).toEqual(['pagi', 'siang', 'sore', 'malam', 'malam']);
    expect([300, 420, 720, 1290, 60].map(sedang)).toEqual(['bangun', 'sekolah', 'makan', 'tidur', 'tidur']);
  });
  it('jarum menit boleh lewat angka 12', () => {
    expect(selisihMenit(55, 5)).toBe(10);
    expect(selisihMenit(5, 55)).toBe(-10);
    expect(kePas(1439, 5)).toBe(0);
    expect(cocok(840, 120)).toBe(true);
    expect(cocok(840, 150)).toBe(false);
  });
});

describe('lama kegiatan', () => {
  it('waktu mulai tidak menentukan lamanya', () => {
    expect(kalimatLama('kelompok', 'renang')).toBe('Belajar bersama sama lama dengan berenang.');
    expect(kalimatLama('membaca', 'bola')).toBe('Bermain bola lebih lama daripada membaca.');
    expect([lamanya(90), lamanya(60), lamanya(30), lamanya(90, true)]).toEqual(['1 jam 30 menit', '1 jam', '30 menit', 'satu jam tiga puluh menit']);
  });
  it('tidak ada kegiatan yang lewat tengah malam, dan urutannya jelas', () => {
    for (const k of DIBANDING) expect(KEGIATAN[k].mulai + KEGIATAN[k].lama).toBeLessThan(1440);
    for (const u of Object.values(URUT_LAMA)) expect(new Set(u.isi.map((k) => KEGIATAN[k].lama)).size).toBe(3);
  });
  it('putar waktu berjalan halus dari nol sampai selesai', () => {
    for (const m of [30, 120, 300]) {
      let p = 0;
      const T = lamaTayang(m);
      for (let s = 0; s <= T + 0.01; s += 1 / 60) {
        const v = menitTayang(s, m);
        expect(v).toBeGreaterThanOrEqual(p - 1e-9);
        expect(v - p).toBeLessThan((m / T / 60) * 1.35 + 1e-9);
        p = v;
      }
      expect(p).toBeCloseTo(m, 3);
    }
  });
});
