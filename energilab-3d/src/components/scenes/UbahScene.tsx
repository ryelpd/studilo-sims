import React from 'react';
import { ALAT, ENERGI, SUMBER, alurRantai, type BendaId } from '../../math/energi';
import { alirkan, mesin, nyalakan, rantai } from '../../store/labStore';
import { Benda, TENGAH } from '../three/alat';
import { BolaEnergi, Cip, CipEnergi, Panah, Panggung, Saklar } from '../three/bahan';
import { Kertas, Tanda, ketukan } from '../three/kertas';
import type { V3 } from '../three/model';
import { Aliran, Keluar } from '../three/partikel';
import { Ruang } from '../three/Ruang';

/* ============================================================================
 * Modul 2. Source → device → result: the beads change colour inside the
 * device. In the chain the result of one device feeds the next.
 * ========================================================================== */

const [SX, HX] = [-6.6, 6.4];
const Z = -1.5;
const S = 1.22;
export const MesinScene: React.FC = () => {
  const { id, on } = mesin.use((s) => s);
  const a = ALAT[id];
  const hasil = [...a.hasil.map((j) => ({ j, sedikit: false })), ...(a.sedikit ?? []).map((j) => ({ j, sedikit: true }))];
  const n = hasil.length;
  const sumber = (id === 'lilin' ? 'bahan' : a.sumber) as BendaId;
  const kabel = a.sumber === 'stopkontak' || (a.sumber === 'gas' && id !== 'lilin');
  const ys = kabel ? 0.35 : (TENGAH[a.sumber] ?? 1.2) * 1.12;
  const yt = Math.max(0.9, TENGAH[id] * S * 0.75);
  const oz = (i: number) => Z + (i - (n - 1) / 2) * 2.35;
  const masuk: V3[] = kabel ? [[SX + 1.4, 0.4, Z + 0.7], [SX + 3, 0.3, Z + 0.4], [-1.9, 0.4, Z + 0.1], [-0.3, yt * 0.8, Z]] : [[SX + 0.6, ys, Z], [(SX - 0.6) / 2, Math.max(ys, yt) + 0.7, Z + 0.2], [-0.3, yt, Z]];
  const dw = 2.75;
  return (
    <Ruang bingkai={{ w: 19.6, h: 9.4, at: [0, 1.5, 0.2], iso: [0, 8.2, 16], tepat: [0, 16, 0.2] }}>
      <Kertas w={18.8} d={10.4} z={0.4} bawah judul={`${a.nama}: ${ENERGI[a.masuk].nama} → ${a.hasil.map((j) => ENERGI[j].nama).join(' & ')}`} />
      <group position={[SX + (kabel ? 0.4 : 0), 0.04, Z]} scale={1.12} {...ketukan(nyalakan)}><Benda id={sumber} on={on} /></group>
      <group position={[0, 0.04, Z]} scale={S} {...ketukan(nyalakan)}>
        <group key={id}><Benda id={id} on={on} tunda={0.8} /></group>
      </group>
      <Aliran key={`m${id}`} jalur={masuk} jenis={a.masuk} on={on} lama={1.3} n={20} />
      {hasil.map(({ j, sedikit }, i) => (
        <React.Fragment key={`${id}${j}`}>
          <Aliran jalur={[[0.6, yt + 0.1, Z], [HX / 2, yt + 0.9, (Z + oz(i)) / 2], [HX - 0.1, sedikit ? 1 : 1.35, oz(i)]]} jenis={j} on={on} tunda={1.1} lama={sedikit ? 2.6 : 1.4} n={sedikit ? 6 : 18} r={sedikit ? 0.09 : 0.13} />
          <BolaEnergi at={[HX, 0.04, oz(i)]} jenis={j} on={on} tunda={2} s={sedikit ? 0.78 : 1.18} />
        </React.Fragment>
      ))}
      {hasil.map(({ j }) => (j === 'bunyi' ? <Keluar key={`${id}b`} jenis={j} on={on} tunda={0.9} at={[id === 'radio' ? -0.8 : 0, TENGAH[id] * S, Z + 0.7]} jauh={2} /> : null))}
      {/* the same story as a diagram */}
      <CipEnergi at={[SX + 0.2, -3.15]} jenis={a.masuk} w={dw} />
      <Tanda at={[SX, 3.7, Z]} kecil>{a.sumberNama}</Tanda>
      <Panah a={[SX + 1.75, -3.15]} b={[-1.85, -3.15]} warna={ENERGI[a.masuk].warna} />
      <Cip at={[0, -3.15]} w={3.4} teks={a.nama} penuh />
      <Panah a={[1.85, -3.15]} b={[HX - 1.85, -3.15]} warna={ENERGI[a.hasil[0]].warna} />
      {hasil.map(({ j, sedikit }, i) => <CipEnergi key={j} at={[HX + (n > 1 ? 0.1 : 0), -(n > 1 ? 3.15 + (i - (n - 1) / 2) * 0.78 : 3.15)]} jenis={j} sedikit={sedikit} w={sedikit ? 3 : dw} h={n > 1 ? 0.7 : 0.8} />)}
      <Saklar at={[-3.3, 0.04, 2.1]} on={on} onTap={nyalakan} s={1.05} />
      <Tanda at={[-3.3, 1.35, 2.1]} kecil kuat={on}>{on ? 'ON' : 'OFF'}</Tanda>
    </Ruang>
  );
};

const RX = [-7.8, 0, 7.8];
const US: Partial<Record<BendaId, number>> = { setrika: 0.78, tv: 0.88, panel: 0.88, anak: 1.05, gitar: 0.95, matahari: 1, makanan: 1.15, angin: 0.95 };
export const RantaiScene: React.FC = () => {
  const { sumber, alat, on } = rantai.use((s) => s);
  const { sambung, hidup } = alurRantai(sumber, alat);
  const isi: Array<BendaId | null> = [sumber, alat[0], alat[1]];
  const jenisDari = (i: number) => (i === 0 ? SUMBER[sumber].hasil : ALAT[alat[0]!].hasil);
  const macet = hidup.indexOf(false);
  const y = (i: number) => (isi[i] ? TENGAH[isi[i]!] * (US[isi[i]!] ?? 1) + 0.25 : 1);
  return (
    <Ruang bingkai={{ w: 25, h: 9, at: [0, 1.5, 0], iso: [0, 7.8, 16], tepat: [0, 16, 0.2] }}>
      <Kertas w={22.2} d={10} z={0.2} bawah judul="Rantai Energi" catatan={on ? (macet < 0 ? 'Energi mengalir sampai ujung' : 'Energi berhenti di tengah jalan') : 'Pilih benda di bawah, lalu alirkan'} />
      {isi.map((id, i) => {
        const jalan = on && (i === 0 || hidup[i - 1]);
        return (
          <React.Fragment key={i}>
            <Panggung at={[RX[i], 0.04, -1.4]} r={2.05} />
            {id && <group key={id} position={[RX[i], 0.24, -1.4]} scale={US[id] ?? 1} {...ketukan(alirkan)}><Benda id={id} on={jalan} tunda={i * 1.3} /></group>}
            <Cip at={[RX[i], -2.4]} w={4} teks={id ? (i ? ALAT[alat[i - 1]!].nama : SUMBER[sumber].nama) : 'Pilih alat'} penuh />
          </React.Fragment>
        );
      })}
      {[0, 1].map((i) => {
        const sampai = sambung[i];
        const mulai = on && (i === 0 || hidup[0]);
        const j = sampai ?? (i === 0 || alat[0] ? jenisDari(i)[0] : null);
        if (!j) return null;
        const [a, b] = [RX[i] + 1.4, RX[i + 1] - (sampai ? 0.7 : 3.4)];
        return (
          <React.Fragment key={`${i}${j}${!!sampai}`}>
            <Aliran jalur={sampai ? [[a, y(i), -1.2], [(a + b) / 2, Math.max(y(i), y(i + 1)) + 0.6, -1], [b, y(i + 1) * 0.85, -1.3]] : [[a, y(i), -1.2], [(a + b) / 2, y(i) + 0.4, -1], [b, 0.3, -0.7]]} jenis={j} on={mulai} tunda={i * 1.3 + 0.2} lama={1.4} />
            {(i === 0 || hidup[0]) && <CipEnergi at={[(RX[i] + RX[i + 1]) / 2, -1.45]} jenis={j} w={2.5} h={0.72} />}
            {(i === 0 || hidup[0]) && sampai && <Panah a={[RX[i] + 2.2, -2.4]} b={[RX[i + 1] - 2.2, -2.4]} warna={ENERGI[j].warna} />}
            {on && macet === i && alat[i] && <Tanda at={[RX[i + 1] - 3.6, 1.5, -0.7]} kecil>{`${ALAT[alat[i]!].nama} butuh energi ${ENERGI[ALAT[alat[i]!].masuk].nama.toLowerCase()}`}</Tanda>}
          </React.Fragment>
        );
      })}
      {alat[1] && ALAT[alat[1]].hasil.map((j) => <Keluar key={`${alat[1]}${j}`} jenis={j} on={on && hidup[1]} tunda={2.9} at={[RX[2], y(2), -0.9]} jauh={2.3} n={20} r={0.13} />)}
      {alat[1] && hidup[1] && ALAT[alat[1]].hasil.map((j, i) => <CipEnergi key={j} at={[RX[2] + (i - (ALAT[alat[1]!].hasil.length - 1) / 2) * 2.4, -3.35]} jenis={j} w={2.3} h={0.72} />)}
    </Ruang>
  );
};
