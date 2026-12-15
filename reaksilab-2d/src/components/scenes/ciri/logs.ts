import { logData } from '../../../store/dataLog';
import { getRun, setRun } from '../../../store/ciriStore';
import { appleBrowning, caoTemp, mgLeft, mixTemp, permanganateLeft, syrupFraction } from '../../../science/ciri';

/* Log every finished observation of Sub-Lab 1A once (Tabel Laporan Praktikum). */

const EXP = '1A Ciri reaksi kimia vs perubahan fisika';

function once(key: string, values: Record<string, string | number>) {
  const s = getRun();
  if (s.logged.includes(key)) return;
  setRun({ logged: [...s.logged, key] });
  logData('ciri', EXP, values);
}

export function checkLogs() {
  const s = getRun();
  if (s.mg && mgLeft(s.mgT) < 0.04)
    once('gas-k', { Stasiun: '1 · Gas', Jenis: 'Kimia', Perlakuan: 'Pita Mg + HCl 1 M', Pengamatan: 'Gelembung gas H₂, pita Mg habis', 'Zat baru': 'Ya: H₂(g) dan MgCl₂(aq)' });
  if (s.popT >= 0) once('gas-pop', { Stasiun: '1 · Gas', Jenis: 'Kimia', Perlakuan: 'Lidi menyala didekatkan', Pengamatan: 'Bunyi "pop" → gas hidrogen', 'Zat baru': 'Ya: H₂ terbakar menjadi H₂O' });
  if (s.waterT >= 100 && s.burner)
    once('gas-f', { Stasiun: '1 · Gas', Jenis: 'Fisika', Perlakuan: 'Air dipanaskan di Bunsen', Pengamatan: 'Gelembung uap air pada 100 °C', 'Zat baru': 'Tidak: tetap H₂O', 'Suhu awal (°C)': 25, 'Suhu akhir (°C)': 100 });
  if (s.ki && s.ppT > 8) once('endapan-k', { Stasiun: '2 · Endapan', Jenis: 'Kimia', Perlakuan: 'Pb(NO₃)₂(aq) + KI(aq), keduanya bening', Pengamatan: 'Endapan kuning terang', 'Zat baru': 'Ya: PbI₂(s) dan KNO₃(aq)' });
  if (s.stirT > 8) once('endapan-f', { Stasiun: '2 · Endapan', Jenis: 'Fisika', Perlakuan: 'Pasir diaduk dalam air', Pengamatan: 'Keruh lalu pasir mengendap lagi', 'Zat baru': 'Tidak: pasir tetap pasir' });
  if (s.oks && permanganateLeft(s.oksT) < 0.03)
    once('warna-k', { Stasiun: '3 · Warna', Jenis: 'Kimia', Perlakuan: 'KMnO₄ ungu + asam oksalat (diasamkan)', Pengamatan: 'Ungu → bening (permanen), gelembung CO₂', 'Zat baru': 'Ya: Mn²⁺, CO₂, H₂O' });
  if (s.apelCut && s.apelMin >= 60)
    once('apel-k', { Stasiun: '3 · Warna', Jenis: 'Kimia', Perlakuan: 'Irisan apel dibiarkan di udara 60 menit', Pengamatan: `Krem → cokelat (${Math.round(appleBrowning(s.apelMin) * 100)} %)`, 'Zat baru': 'Ya: kuinon/pigmen cokelat' });
  if (s.syrupMl > 0 && s.waterMl > 100) {
    const key = `warna-f-${s.waterMl}`;
    once(key, { Stasiun: '3 · Warna', Jenis: 'Fisika', Perlakuan: `Sirup 20 mL + air ${s.waterMl} mL`, Pengamatan: `Merah memudar, kadar sirup ${(syrupFraction(s.syrupMl, s.waterMl) * 100).toFixed(1).replace('.', ',')} %`, 'Zat baru': 'Tidak: hanya pengenceran' });
  }
  if (s.cao && s.caoT > 15)
    once('suhu-k', { Stasiun: '4 · Suhu', Jenis: 'Kimia', Perlakuan: '10 g CaO + 50 mL air', Pengamatan: 'Suhu naik drastis, uap, keruh putih', 'Zat baru': 'Ya: Ca(OH)₂(aq)', 'Suhu awal (°C)': 25, 'Suhu akhir (°C)': Math.round(caoTemp(25, 10, 50, s.caoT) * 10) / 10 });
  if (s.mixed && s.mixT > 4)
    once('suhu-f', { Stasiun: '4 · Suhu', Jenis: 'Fisika', Perlakuan: '50 mL air 80 °C + 50 mL air 20 °C', Pengamatan: 'Suhu campuran menjadi rata-rata', 'Zat baru': 'Tidak: tetap H₂O', 'Suhu awal (°C)': 20, 'Suhu akhir (°C)': mixTemp(50, 80, 50, 20) });
}
