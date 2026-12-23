import React from 'react';
import * as THREE from 'three';
import { EKO, TIGA, type EkoId, type TigaId } from '../../math/nusantara';
import { eko, gen, hubunganDari, jenis, pilihAnggota, pilihPenghuni } from '../../store/labStore';
import { Diam, MatahariGantung } from '../three/alat';
import * as A from '../three/alam';
import { Piring, Timbul } from '../three/alas';
import { AIR_BUIH, Butir, SINAR, naik, turun, AIR_HUJAN } from '../three/gas';
import { Kertas, Tanda, ketukan } from '../three/kertas';
import { DOF, bola, gradasi, part, pipa, silinder, type V3 } from '../three/model';
import { Ruang } from '../three/Ruang';
import * as S from '../three/satwa';
import { Ayun, Busur, Hidup, Keliling, Pilihan3D } from './bersama';

/* Modul 1: three things side by side (genes, species), and one ecosystem at a time. */

type Model = { n: string; b: () => THREE.BufferGeometry[]; s: number; m?: THREE.Material; tinggi: number };
const daun = (n: string, b: () => THREE.BufferGeometry[], s: number, tinggi: number): Model => ({ n, b, s, m: A.DUASISI, tinggi });
const MODEL: Record<TigaId, [Model[], Model[], Model[]]> = {
  mangga: (['harumanis', 'manalagi', 'gedong'] as const).map((i) => [{ n: `mangga-${i}`, b: () => S.manggaUtuh(i), s: 2.3, tinggi: 2.1 }, daun('daun-mangga', () => S.daunMangga(3, -0.75, 0.03, -0.35), 1.5, 0)]) as [Model[], Model[], Model[]],
  padi: (['rojolele', 'pandan', 'merah'] as const).map((i) => [daun(`padi-${i}`, () => [...S.rumpunPadi(i), part(bola(28, 10), '#7a5638', { s: [0.42, 0.09, 0.42] })], 2.0, 3.3)]) as [Model[], Model[], Model[]],
  kucing: [[{ n: 'kucing', b: A.kucing, s: 1.4, tinggi: 1.9 }], [{ n: 'harimau', b: S.harimau, s: 1.95, tinggi: 2.75 }], [{ n: 'macan', b: S.macanTutul, s: 1.6, tinggi: 2.3 }]],
  palem: [[{ n: 'kelapa-b', b: S.kelapaBatang, s: 1.35, tinggi: 4.5 }, daun('kelapa-d', S.kelapaDaun, 1.35, 0)], [{ n: 'aren-b', b: S.arenBatang, s: 1.4, tinggi: 4.6 }, daun('aren-d', S.arenDaun, 1.4, 0)], [{ n: 'sawit-b', b: S.sawitBatang, s: 1.55, tinggi: 3.7 }, daun('sawit-d', S.sawitDaun, 1.55, 0)]],
};
/** Cut open, or milled. */
const BUKA: Partial<Record<TigaId, [Model, Model, Model]>> = {
  mangga: (['harumanis', 'manalagi', 'gedong'] as const).map((i) => ({ n: `belah-${i}`, b: () => [...A.geser(S.manggaBelah(i), [0, 0.18, 0.38], 1, 0.12).map((g) => g.applyMatrix4(new THREE.Matrix4().makeRotationX(0.3))), ...A.geser(S.manggaUtuh(i), [0.1, 0, -0.55], 0.72, 0.5)], s: 2.1, tinggi: 1.9 })) as [Model, Model, Model],
  padi: (['rojolele', 'pandan', 'merah'] as const).map((i) => ({ n: `beras-${i}`, b: () => S.mangkukBeras(i), s: 2.7, tinggi: 1.6 })) as [Model, Model, Model],
};
const PX = [-6.1, 0, 6.1];
const Tiga: React.FC<{ t: 'gen' | 'jenis' }> = ({ t }) => {
  const { id, pilih, sama, buka } = (t === 'gen' ? gen : jenis).use((s) => s);
  const q = TIGA[id];
  return (
    <Ruang bingkai={{ w: 20.2, h: 8.2, at: [0, 1.35, 0.7], iso: [0, 8.2, 14.6], tepat: [0, 1.4, 16] }}>
      <Kertas w={18.6} d={8.6} z={0.5} bawah judul={t === 'gen' ? `Satu jenis: ${q.nama.toLowerCase()}` : `Satu ${q.nama.toLowerCase()}`} catatan="Ketuk satu piring untuk mengenalnya" />
      {q.isi.map((a, i) => {
        const model = buka && BUKA[id] ? [BUKA[id]![i]] : MODEL[id][i];
        const h = model[0].tinggi;
        return (
          <group key={a.id} position={[PX[i], 0.04, -0.2]}>
            <Piring r={2.65} />
            <mesh position={[0, 0.31, 0]} receiveShadow><cylinderGeometry args={[2.4, 2.4, 0.03, 60]} /><meshStandardMaterial color={t === 'gen' ? '#f3f7ea' : '#dcebc6'} roughness={0.95} /></mesh>
            <group position={[0, 0.32, 0]}>
              <Pilihan3D on={pilih === i} besar={1.12} naik={0.05}>
                <Timbul key={`${id}${buka}`} tunda={i * 0.12}>{model.map((m) => <group key={m.n} scale={m.s}><Diam n={m.n} b={m.b} m={m.m ?? DOF} /></group>)}</Timbul>
              </Pilihan3D>
            </group>
            <mesh position={[0, 1.6, 0]} visible={false} {...ketukan(() => pilihAnggota(t, i))}><boxGeometry args={[5, 3.4, 4.6]} /></mesh>
            <Tanda at={[0, 0.3, 3.05]} kuat={pilih === i}>{a.pendek}</Tanda>
            <Tanda key={`${id}${sama}${buka}`} at={[0, h + 0.75, 0]} kecil warna={sama ? '#2f7a3c' : '#9a4a0c'}>{sama ? q.samaTanda : a.beda}</Tanda>
          </group>
        );
      })}
    </Ruang>
  );
};
export const GenScene: React.FC = () => <Tiga t="gen" />;
export const JenisScene: React.FC = () => <Tiga t="jenis" />;

/* ------------------------------------------------- ecosystems */
const R = 4.55;
const tanah = (a: string, b: string, h = 0.14): THREE.BufferGeometry => part(silinder(R, R + 0.03, h, 80), (v) => gradasi(a, b, 0.5 + 0.35 * Math.sin(v.x * 2.1) * Math.cos(v.z * 1.7)), { p: [0, h / 2 - 0.02, 0] });
const AirJernih: React.FC<{ y: number; h: number; o: number; warna?: string; r?: number }> = ({ y, h, o, warna = '#4fb0dc', r = R - 0.03 }) => (
  <mesh position={[0, y, 0]} renderOrder={2}><cylinderGeometry args={[r, r, h, 80]} /><meshPhysicalMaterial color={warna} transparent opacity={o} roughness={0.08} depthWrite={false} envMapIntensity={1.1} /></mesh>
);
const Hutan: React.FC = () => (
  <>
    <Diam n="hutan-tanah" m={DOF} b={() => [tanah('#4f8a3c', '#7fb356'), ...pipa([[-0.6, 0.075, -4.3], [0.3, 0.075, -2.4], [1.2, 0.075, -0.8], [0.6, 0.075, 0.9], [0.9, 0.075, 2.6], [0.2, 0.075, 4.35]], () => 0.42, () => '#58b0d8', 50, 16).map((g) => g.scale(1, 0.18, 1).translate(0, 0.07, 0))]} />
    <Diam n="hutan-pohon" m={DOF} b={() => ([[-2.1, -1.6, 1.3], [-3.5, -0.2, 1], [-0.9, -3.3, 1.15], [1.9, -2.9, 1.2], [3.3, -0.5, 1.05]] as const).flatMap(([x, z, s], i) => A.geser(A.pohonHutan(), [x, 0.1, z], s, i * 1.3))} />
    <Diam n="hutan-dahan" m={DOF} b={() => [...pipa([[3.3, 1.5, -0.45], [2.9, 2.0, 0.1], [2.1, 2.2, 0.55]], (t) => 0.1 - 0.05 * t, () => '#7a5230', 14, 10), ...A.batangPohon(0.5, 0.05).flatMap((g) => g.translate(-3.2, 0.1, 2.1)), ...A.geser(A.semak(), [-1.7, 0.1, 2.9], 1.2), ...A.geser(A.semak(), [3.5, 0.1, 1.2], 1.1)]} />
    <Diam n="hutan-pakis" m={A.DUASISI} b={() => ([[2.1, 2.1, 1.25], [2.9, 2.6, 0.9], [-2.9, 1.7, 0.95], [-3.6, 1.2, 0.8], [1.4, 3.4, 0.8]] as const).flatMap(([x, z, s], i) => A.geser(A.pakis(1), [x, 0.1, z], s, i))} />
    <Ayun at={[-0.75, 0.1, 1.5]} s={1.15} a={0.03}><Diam n="orangutan" m={DOF} b={A.orangutan} /></Ayun>
    <Ayun at={[2.4, 2.2, 0.45]} ry={0.35} s={1.05} a={0.05} fase={2}><Diam n="enggang" m={DOF} b={S.enggang} /></Ayun>
    <Butir n={60} m={AIR_HUJAN} r={0.026} panjang={5} lama={1.5} on jalur={turun([-1.2, 5.6, -0.6], 4.6, 4.4, 0.1)} />
  </>
);
const Bakau: React.FC = () => (
  <>
    <Diam n="bakau-tanah" m={DOF} b={() => [tanah('#8a6b4c', '#a58664', 0.1), part(bola(48, 20), (v) => gradasi('#7a5c3f', '#a88962', 0.5 + 0.4 * Math.sin(v.x * 7) * Math.cos(v.z * 9)), { p: [-1.9, 0.02, 1.1], s: [2.35, 0.36, 2.6] })]} />
    <Diam n="bakau" m={DOF} b={() => ([[-1.6, -1.1, 1.25, 0.2], [-3.2, 0.1, 0.95, 0.25], [0.4, -2.9, 1.1, 0], [-1.9, -3.2, 1, 0.05]] as const).flatMap(([x, z, s, y], i) => A.geser(S.bakau(), [x, y, z], s, i * 1.7))} />
    <Diam n="bakau-bibit" m={A.DUASISI} b={() => ([[-3, 2.2], [-1.7, 1.2], [-2.3, 3.1]] as const).flatMap(([x, z], i) => A.geser(A.bibit(), [x, 0.28, z], 1, i))} />
    <Ayun at={[-0.7, 0.3, 2.4]} ry={-0.9} s={1.25} a={0.05} v={3}><Diam n="kepiting" m={DOF} b={S.kepiting} /></Ayun>
    <Ayun at={[1.4, 0.1, -1.3]} ry={-0.5} s={1.6} a={0.025} v={1.3}><Diam n="kuntul" m={DOF} b={S.kuntul} /></Ayun>
    {[0, 2.1, 4.2].map((f, i) => <Keliling key={f} at={[2.2, 0.27, 1]} rx={1.1} rz={0.8} v={0.55} fase={f} s={0.62} naik={0.03}><Diam n={`ikan-b${i}`} b={() => A.ikan(['#e08a2f', '#c9d3da', '#5f8fb8'][i], '#fff4dc')} /></Keliling>)}
    <AirJernih y={0.15} h={0.24} o={0.42} />
  </>
);
const Savana: React.FC = () => (
  <>
    <Diam n="savana-tanah" m={DOF} b={() => [tanah('#cda557', '#e6c981'), ...([[1.5, -1.7, 0.55], [2.15, -1.95, 0.35], [-3.4, 0.4, 0.3]] as const).map(([x, z, s]) => A.batu(s).translate(x, 0.1 + s * 0.45, z))]} />
    <Diam n="savana-lontar" m={DOF} b={() => [...A.geser(S.lontarBatang(2.5), [-2.3, 0.08, -1.5], 1.25), ...A.geser(S.lontarBatang(2.1), [-0.6, 0.08, -3.1], 1.15), ...A.geser(S.lontarBatang(2.2), [3.3, 0.08, -1.0], 1.1)]} />
    <Diam n="savana-daun" m={A.DUASISI} b={() => [...A.geser(S.lontarDaun(2.5), [-2.3, 0.08, -1.5], 1.25), ...A.geser(S.lontarDaun(2.1), [-0.6, 0.08, -3.1], 1.15, 1), ...A.geser(S.lontarDaun(2.2), [3.3, 0.08, -1.0], 1.1, 2), ...S.rumput(46, 7.4, 1.5).map((g) => g.translate(0, 0.08, -1.3)), ...S.rumput(30, 5.4, 1.0).map((g) => g.translate(0.1, 0.08, 3.25)), ...S.rumput(12, 1.4, 2).map((g) => g.translate(-3.4, 0.08, 0.7))]} />
    <Ayun at={[-1.1, 0.08, 0.9]} ry={0.2} s={1.35} a={0.015} v={1.4}><Diam n="rusa" m={DOF} b={A.rusa} /></Ayun>
    <Ayun at={[2.2, 0.08, 1.1]} ry={Math.PI + 0.25} s={1.3} a={0.012} v={2.2}><Diam n="komodo" m={DOF} b={S.komodo} /></Ayun>
  </>
);
const KARANG = ['#f28b6b', '#e8b84a', '#c86bb0', '#f2a24a', '#7fb8d8', '#8fc27a', '#e27a9a'].map((color) => new THREE.MeshStandardMaterial({ vertexColors: true, color, roughness: 0.75, envMapIntensity: 0.6, side: THREE.DoubleSide }));
const Karang: React.FC = () => (
  <>
    <Diam n="karang-dasar" m={DOF} b={() => [tanah('#e8d6a8', '#f6ebcb'), ...([[-3.3, 1.3, 0.35], [3.2, 1.2, 0.4], [0.6, -2.9, 0.6]] as const).map(([x, z, s]) => A.batu(s, '#8f9aa0', '#c2c9cb').translate(x, 0.1 + s * 0.35, z))]} />
    {([['cabang', -2, -0.9, 1.75], ['otak', -3.1, 0.2, 1.3], ['kipas', -0.5, -2.2, 1.7], ['tabung', 2.4, -1.6, 1.5], ['cabang', 3.2, 0.1, 1.15], ['otak', 0.1, -0.7, 1.05], ['tabung', -1.6, 1.3, 0.85]] as const).map(([k, x, z, s], i) => <group key={i} position={[x, 0.1, z]} rotation-y={i} scale={s}><Diam n={`karang-${k}`} b={() => A.karang(k)} m={KARANG[i]} /></group>)}
    <Ayun at={[1.35, 0.1, 2.1]} s={1.35} a={0.07} v={1.6}><Diam n="anemon" m={DOF} b={S.anemon} /></Ayun>
    <Ayun at={[0.4, 1.3, 1.75]} ry={-0.25} s={1.35} a={0.09} v={3} naik={0.09}><Diam n="badut" b={S.ikanBadut} /></Ayun>
    <Ayun at={[1.9, 0.95, 2.75]} ry={2.7} s={0.85} a={0.1} v={3.4} naik={0.07} fase={2}><Diam n="badut" b={S.ikanBadut} /></Ayun>
    <Ayun at={[1.5, 2.45, -0.7]} ry={-0.35} s={1.5} a={0.12} v={1.1} naik={0.14}><Diam n="penyu" m={DOF} b={S.penyu} /></Ayun>
    {[0, 0.5, 1, 1.5, 2].map((f, i) => <Keliling key={f} at={[-0.4, 1.9 + (i % 3) * 0.25, -0.6]} rx={2.9} rz={1.9} v={0.4} fase={f * 0.55} s={0.6}><Diam n={`ikan-k${i % 2}`} b={() => A.ikan(i % 2 ? '#2f6fd0' : '#f2c02f', i % 2 ? '#f2c02f' : '#ffffff')} /></Keliling>)}
    <Butir n={18} m={AIR_BUIH} r={0.07} lama={3.4} on jalur={naik([-1.2, 0.3, 0.6], 2.6, 1.1, 0.1, 0.3)} />
    <AirJernih y={1.68} h={3.2} o={0.13} />
  </>
);
const ISI: Record<EkoId, React.FC> = { hutan: Hutan, bakau: Bakau, savana: Savana, karang: Karang };
export const EkoScene: React.FC = () => {
  const { id, lihat, pilih } = eko.use((s) => s);
  const e = EKO[id];
  const Isi = ISI[id];
  const di = (p: string) => e.isi.find((x) => x.id === p)!.at;
  const garis = lihat === 'hubungan' ? hubunganDari(id, pilih) : [];
  const tampak = (p: (typeof e.isi)[number]) => (lihat === 'hubungan' ? garis.some((h) => h.dari === p.id || h.ke === p.id) || pilih === p.id : p.hidup === (lihat === 'hidup'));
  return (
    <Ruang bingkai={{ w: 15.2, h: 9.8, at: [0, 2.5, 0.2], iso: [0, 5.8, 16], tepat: [0, 1.4, 16] }}>
      <Hidup />
      <Kertas w={13} d={10.6} z={0.7} bawah judul={e.nama} catatan={`Contoh: ${e.contoh}`} />
      <group position={[0, 0.04, -0.1]}>
        <Piring r={4.8} />
        <group position={[0, 0.3, 0]}>
          <Timbul key={id}><Isi /></Timbul>
          <group position={[3.6, 4.95, -1.8]} scale={0.8}><MatahariGantung /></group>
          <Butir n={26} m={SINAR} r={0.06} lama={2.2} on jalur={(a, b, _, u, o) => void o.set(3.6 - (2.2 + 3.4 * a) * u, 4.8 - 3.9 * u, -1.8 + (0.4 + 3 * b) * u)} />
          {garis.map((h) => <Busur key={`${id}${h.dari}${h.ke}`} a={di(h.dari) as V3} b={di(h.ke) as V3} />)}
          {e.isi.map((p) => (
            <mesh key={p.id} position={[p.at[0], Math.max(0.4, p.at[1] * 0.6), p.at[2]]} visible={false} {...ketukan(() => pilihPenghuni(p.id))}><boxGeometry args={[1.5, Math.max(1, p.at[1] * 0.95), 1.3]} /></mesh>
          ))}
          {e.isi.filter(tampak).map((p) => <Tanda key={`${id}${p.id}`} at={[p.at[0], p.at[1] + 0.32, p.at[2]]} kecil kuat={pilih === p.id} warna={p.hidup ? '#2f7a3c' : '#26609a'}>{p.nama}</Tanda>)}
        </group>
      </group>
    </Ruang>
  );
};
