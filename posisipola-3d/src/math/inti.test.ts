import { describe, expect, it } from 'vitest';
import { ARAH, LAWAN, SEL, frasa, kalimatArah, kalimatRelasi, letakkan, relasi } from './posisi';
import { BENTUK, INTI, MODE, cariInti, kosong, lanjut, panjang, pilihan, sama, unsur, type ModePola } from './pola';
import { BILAH, BPM, DADA, DIAM, JENDELA, KULIT, SEMUA_AKSI, pose, poseIrama, type Pose } from './robot';

describe('posisi', () => {
  it('kalimat baku', () => {
    expect(kalimatArah('bola', 'belakang', 'meja')).toBe('Bola merah berada di belakang meja.');
    expect(kalimatRelasi('kado', SEL.rak['-1,0'], 'bola', SEL.rak['0,0'])).toBe('Kubus kado berada di kiri bola merah.');
    expect(frasa(relasi(SEL.rak['1,1'], SEL.rak['0,0']))).toBe('di atas sebelah kanan');
    expect(frasa(relasi(SEL.meja['0,1'], SEL.meja['0,-1']))).toBe('di depan');
  });
  it('acuan ditukar: semua arah berbalik', () => {
    for (const t of ['rak', 'meja'] as const)
      for (const a of Object.values(SEL[t])) for (const b of Object.values(SEL[t])) expect(relasi(a, b)).toEqual(relasi(b, a).map((r) => LAWAN[r]));
    expect(ARAH.every((a) => LAWAN[LAWAN[a]] === a)).toBe(true);
  });
  it('satu tempat untuk satu benda', () => {
    const a = letakkan(letakkan({}, 'bola', 'kiri'), 'kado', 'kiri');
    expect(a).toEqual({ kado: 'kiri' });
    expect(letakkan(a, 'kado', 'atas')).toEqual({ kado: 'atas' });
    expect(letakkan(a, 'kado', null)).toEqual({});
  });
});

describe('pola', () => {
  it('inti ditemukan kembali, dan unsurnya ada di rak', () => {
    for (const mode of Object.keys(MODE) as ModePola[])
      for (let ragam = 0; ragam < 20; ragam++) {
        const u = unsur(mode, ragam);
        const rak = pilihan(mode, ragam);
        for (const x of u) expect(rak.some((r) => sama(r, x)), `${mode} ${ragam}`).toBe(true);
        expect(rak.length).toBeGreaterThan(3);
        for (const id of INTI) {
          const isi = Array.from({ length: panjang(id) }, (_, i) => u[lanjut(id, i)]);
          expect(cariInti(isi, sama)?.huruf).toBe(id);
          // what is given already shows the core twice
          expect(panjang(id) - kosong(id)).toBeGreaterThanOrEqual(2 * id.length);
        }
      }
    expect(BENTUK).toHaveLength(5);
  });
  it('bukan pola', () => {
    expect(cariInti(['a', 'a', 'a', 'a'])).toBeNull();
    expect(cariInti(['a', 'b', 'b', 'a', 'c', null])).toBeNull();
    expect(cariInti(['a', null, 'a', 'b'])).toBeNull();
    expect(cariInti(['a', 'b', 'a', 'b', null, null])).toEqual({ p: 2, huruf: 'AB' });
  });
});

describe('robot', () => {
  const beda = (p: Pose, q: Pose) => Math.max(...(Object.keys(p) as Array<keyof Pose>).flatMap((k) => (Array.isArray(p[k]) ? (p[k] as number[]).map((v, i) => Math.abs(v - (q[k] as number[])[i])) : [Math.abs((p[k] as number) - (q[k] as number))])));
  it('bunyi jatuh tepat saat menyentuh', () => {
    expect(pose('tepuk', 0).ka[0]).toBeLessThan(0.16);
    expect(pose('tepuk', 0).ka[1]).toBeCloseTo(DADA[1]);
    expect(pose('drum', 0).ki).toEqual(KULIT.map((v) => expect.closeTo(v, 3)));
    expect(pose('lonceng', 0).ka).toEqual(BILAH.map((v) => expect.closeTo(v, 3)));
    expect(pose('hentak', 0).kakiKa).toBe(0);
    expect(pose('hentak', -0.12).kakiKa).toBeGreaterThan(0.5);
    expect(pose('angkat', 0).ka[1]).toBeGreaterThan(3);
    expect(pose('lompat', 0).y).toBe(0);
    expect(pose('lompat', 0.13).y).toBeGreaterThan(0.9);
  });
  it('kembali diam di antara dua ketukan dan tidak pernah melompat', () => {
    expect(JENDELA).toBeLessThanOrEqual(60 / BPM.sedang / 2);
    for (const a of SEMUA_AKSI) {
      expect(beda(pose(a, JENDELA), DIAM)).toBe(0);
      let dulu = pose(a, -0.4);
      for (let u = -0.4; u < 0.4; u += 0.002) {
        const p = pose(a, u);
        expect(beda(p, dulu), `${a} ${u.toFixed(3)}`).toBeLessThan(0.075);
        dulu = p;
      }
    }
  });
  it('ketukan berulang setelah yang terakhir', () => {
    const k = ['tepuk', 'drum'] as const;
    expect(poseIrama([...k], 2 * 0.7, 0.7).pose).toEqual(pose('tepuk', 0));
    expect(poseIrama([...k], 3 * 0.7, 0.7).ke).toBe(3);
  });
});
