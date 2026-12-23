import React, { useMemo } from 'react';
import { ENERGI, JENIS, RAK, RAK_ID, TEMPAT, TEMPAT_ID, type Jenis, type RakId, type TempatId } from '../../math/energi';
import { ketukLaci, lihat, peta, pilihRak, rak, taruh } from '../../store/labStore';
import { Awan, Benda, Diam, MatahariGantung, TENGAH } from '../three/alat';
import { Lensa, CipEnergi } from '../three/bahan';
import { Jatuh, Tanda, ketukan, useSeret } from '../three/kertas';
import { DOF, bola, batang, gradasi, kotak, part, silinder, type V3 } from '../three/model';
import { Keluar } from '../three/partikel';
import { Ruang, useKayu } from '../three/Ruang';

/* ============================================================================
 * Modul 1. A little open house with its garden, and six drawers for the
 * kinds of energy.
 * ========================================================================== */

const LANTAI = 0.22;
interface Letak {
  at: V3;
  s: number;
  putar?: number;
  /** centre and radius of the lens, and where the name tag floats */
  tengah: V3;
  r: number;
  tag: V3;
}
const LETAK: Record<TempatId, Letak> = {
  kompor: { at: [-10.2, 1.32, -3.7], s: 0.56, tengah: [-10.2, 2.1, -3.6], r: 1.05, tag: [-10.2, 3.25, -3.5] },
  makanan: { at: [-8.6, 1.22, -0.9], s: 0.6, tengah: [-8.6, 1.4, -0.9], r: 0.85, tag: [-8.6, 2.15, -0.9] },
  lampu: { at: [-5.3, 1.44, -3.6], s: 0.6, tengah: [-5.2, 2.4, -3.6], r: 1.05, tag: [-5.3, 3.5, -3.5] },
  baterai: { at: [-3.4, 1.44, -3.4], s: 0.6, tengah: [-3.4, 2, -3.4], r: 0.8, tag: [-3.4, 2.95, -3.3] },
  kipas: { at: [0.7, LANTAI, -3.4], s: 0.78, putar: -0.25, tengah: [0.7, 1.65, -3.3], r: 1.2, tag: [0.7, 3.1, -3.2] },
  gitar: { at: [-1.7, LANTAI, -0.9], s: 0.62, putar: 0.25, tengah: [-1.7, 1.2, -0.8], r: 1.15, tag: [-1.7, 2.65, -0.8] },
  panel: { at: [-6.4, 5.12, -3.55], s: 0.84, tengah: [-6.4, 5.2, -3.4], r: 1.35, tag: [-6.4, 6.55, -3.7] },
  turbin: { at: [5, LANTAI, -3.6], s: 1.28, tengah: [5, 3.8, -3.2], r: 1.5, tag: [5, 5.6, -3.4] },
  matahari: { at: [10.2, 5.4, -4.4], s: 1.15, tengah: [10.2, 5.4, -4.4], r: 1.6, tag: [10.2, 7.25, -4.4] },
  sepeda: { at: [8.4, LANTAI + 0.05, 1.7], s: 0.98, tengah: [8.5, 1.4, 1.7], r: 1.7, tag: [8.4, 3.3, 1.7] },
};
const DINDING = '#f3ead8';
const RUMPUT = (q: { x: number; z: number }) => gradasi('#86bd6a', '#a3cf80', 0.5 + 0.5 * Math.sin(q.x * 1.7) * Math.cos(q.z * 2.1));
const Rumah: React.FC = () => {
  const kayu = useKayu(1.6, 0.6);
  return (
    <group>
      <mesh position={[-5.1, LANTAI / 2, -2]} castShadow receiveShadow><boxGeometry args={[13.6, LANTAI, 6.4]} /><meshStandardMaterial map={kayu} color="#f3d9b4" roughness={0.7} /></mesh>
      <Diam n="rumah" m={DOF} b={() => [
        // walls: back, left side, right side, and a low partition between the rooms
        part(kotak(13.4, 4.3, 0.2, 0.03), DINDING, { p: [-5.1, 2.35, -5.05] }),
        ...[-11.75, 1.55].map((x) => part(kotak(0.2, 4.3, 3.6, 0.03), '#eadfc9', { p: [x, 2.35, -3.3] })),
        ...[-7.1, -2.3].map((x) => part(kotak(0.14, 2.9, 2.7, 0.03), '#eadfc9', { p: [x, 1.65, -3.7] })),
        part(kotak(13.3, 0.3, 0.06, 0.02), '#c9a678', { p: [-5.1, 0.38, -4.92] }),
        // windows with a cross
        ...[-9.4, -4.4, -0.4].flatMap((x) => [part(kotak(1.5, 1.2, 0.08, 0.03), '#ffffff', { p: [x, 3.1, -4.93] }), part(kotak(1.3, 1, 0.08, 0.02), '#a9d6ee', { p: [x, 3.1, -4.9] }), part(kotak(0.07, 1, 0.1, 0.02), '#ffffff', { p: [x, 3.1, -4.88] }), part(kotak(1.3, 0.07, 0.1, 0.02), '#ffffff', { p: [x, 3.1, -4.88] })]),
        // kitchen counter and dining table
        part(kotak(2.6, 1, 1.4, 0.05), '#7fb0a6', { p: [-10.2, 0.72, -4.1] }), part(kotak(2.75, 0.12, 1.55, 0.04), '#f7f3ea', { p: [-10.2, 1.26, -4.05] }),
        ...[-0.6, 0.6].map((q) => part(kotak(0.8, 0.7, 0.04, 0.02), '#94c2b8', { p: [-10.2 + q, 0.74, -3.38] })),
        part(silinder(1.05, 1.05, 0.1, 40), '#d9a566', { p: [-8.6, 1.15, -0.9] }), part(silinder(0.12, 0.14, 0.9), '#b57f45', { p: [-8.6, 0.67, -0.9] }), part(silinder(0.5, 0.55, 0.08, 30), '#b57f45', { p: [-8.6, 0.26, -0.9] }),
        // desk, books and stool
        part(kotak(3.5, 0.12, 1.5, 0.04), '#d9a566', { p: [-4.4, 1.38, -3.7] }), ...[[-6, -4.3], [-2.8, -4.3], [-6, -3.1], [-2.8, -3.1]].map(([x, z]) => part(kotak(0.13, 1.1, 0.13, 0.03), '#b57f45', { p: [x, 0.77, z] })),
        ...['#d9572b', '#3f8fd8', '#e8b63a'].map((c, i) => part(kotak(0.7, 0.13, 0.5, 0.03), c, { p: [-4.35, 1.51 + i * 0.13, -4], r: [0, i * 0.2, 0] })),
        // rug in the living room
        part(silinder(1.7, 1.7, 0.04, 48), '#e2a08e', { p: [-0.9, 0.24, -1.2], s: [1.15, 1, 0.8] }), part(silinder(1.4, 1.4, 0.045, 48), '#f6e2d2', { p: [-0.9, 0.245, -1.2], s: [1.15, 1, 0.8] }),
      ]} />
      {/* the roof leans back so that the rooms stay open */}
      <group position={[-5.1, 5.05, -3.95]} rotation={[0.46, 0, 0]}>
        <Diam n="atap" m={DOF} b={() => [part(kotak(14.2, 0.18, 2.9, 0.04), '#c8573a'), ...Array.from({ length: 22 }, (_, i) => part(silinder(0.075, 0.075, 2.88, 8), '#b94c31', { p: [-6.8 + i * 0.648, 0.1, 0], r: [Math.PI / 2, 0, 0] }))]} />
      </group>
    </group>
  );
};
const Taman: React.FC = () => (
  <Diam n="taman" m={DOF} b={() => [
    part(kotak(10.6, LANTAI, 9.6, 0.08), RUMPUT, { p: [7.2, LANTAI / 2, -0.4] }),
    part(kotak(13.6, LANTAI - 0.04, 3.1, 0.08), RUMPUT, { p: [-5, (LANTAI - 0.04) / 2, 2.8] }),
    part(kotak(24.2, 0.03, 1.5, 0.01), '#e6d6b8', { p: [0.3, LANTAI + 0.005, 2.6] }),
    // fence
    ...Array.from({ length: 13 }, (_, i) => part(kotak(0.16, 0.95, 0.08, 0.03), '#ffffff', { p: [2.5 + i * 0.8, 0.66, -5] })), ...[0.5, 0.88].map((y) => part(kotak(9.9, 0.09, 0.05, 0.02), '#ffffff', { p: [7.3, y, -5.02] })),
    // tree, bushes, flowers
    ...batang([7.8, 0.2, -3.4], [7.8, 1.9, -3.4], 0.17, '#8a5a30'), ...([[0, 2.4, 0, 0.85], [-0.6, 2.1, 0.15, 0.6], [0.62, 2.15, 0.1, 0.62], [0.05, 3, 0, 0.58]] as const).map(([x, y, z, r]) => part(bola(22, 16), (q) => gradasi('#3f8f43', '#74b957', q.y * 0.6 + 0.5), { p: [7.8 + x, y, -3.4 + z], s: r })),
    ...([[3, -1.2, 0.5], [11.6, -1.8, 0.62], [11.1, -2.3, 0.45], [-11.3, 2, 0.4], [3.3, 0.6, 0.32]] as const).map(([x, z, r]) => part(bola(18, 12), (q) => gradasi('#4b9a48', '#82c163', q.y * 0.6 + 0.5), { p: [x, 0.2 + r * 0.6, z], s: r })),
    ...([[4.2, 0.4, '#e2453c'], [4.6, -0.2, '#f0b429'], [5.2, 0.3, '#e2453c'], [-9, 3.9, '#f0b429'], [-8.3, 4, '#e2453c'], [-3.4, 3.95, '#ffffff'], [-2.7, 3.8, '#f0b429'], [6, 3.9, '#ffffff'], [11.7, 0.6, '#f0b429']] as const).flatMap(([x, z, c]) => [part(silinder(0.025, 0.025, 0.4, 6), '#3f8f43', { p: [x, 0.4, z] }), ...[0, 1, 2, 3, 4].map((i) => part(bola(8, 6), c, { p: [x + Math.cos(i * 1.257) * 0.1, 0.62, z + Math.sin(i * 1.257) * 0.1], s: [0.08, 0.05, 0.08] })), part(bola(8, 6), '#c97f1f', { p: [x, 0.64, z], s: 0.06 })]),
    // the wire that carries the sun
    ...batang([11.9, 0.2, -4.7], [11.9, 5.4, -4.7], 0.05, '#b9a06c'), ...batang([11.9, 5.4, -4.7], [10.6, 5.4, -4.5], 0.05, '#b9a06c'),
  ]} />
);
/** Panel lying on the roof (the one with legs belongs to the workbench). */
const PanelAtap: React.FC = () => (
  <group rotation={[-Math.PI / 2 + 0.46, 0, 0]}>
    <Diam n="panel-atap" b={() => [part(kotak(3, 1.9, 0.1, 0.03), '#d9dfe3'), ...[0, 1, 2, 3].flatMap((i) => [0, 1, 2].map((j) => part(kotak(0.66, 0.54, 0.04, 0.012), (i + j) % 2 ? '#1f3f86' : '#254a98', { p: [-1.07 + i * 0.713, -0.6 + j * 0.6, 0.05] })))]} />
  </group>
);
const Tempat: React.FC<{ id: TempatId; pilih: boolean }> = ({ id, pilih }) => {
  const { at, s, putar = 0, tengah, r, tag } = LETAK[id];
  const t = TEMPAT[id];
  return (
    <group>
      <group {...ketukan(() => lihat(id))}>
        <mesh position={tengah} visible={false}><sphereGeometry args={[r * 0.95, 12, 8]} /></mesh>
        <group position={at} rotation-y={putar} scale={s}>
          {id === 'panel' ? <PanelAtap /> : id === 'matahari' ? <group position-y={-0.75}><MatahariGantung on={pilih} /></group> : <Benda id={id} on={pilih} />}
        </group>
      </group>
      {pilih && <Lensa at={tengah} r={r} />}
      {pilih && t.hasil.map((j, i) => <Keluar key={j} jenis={j} on at={tengah} jauh={r * 2.1} n={26} r={0.2} mulai={0.36} tunda={i * 0.1} />)}
      <Tanda at={tag} kecil kuat={pilih}>{pilih ? `${t.nama}: ${t.hasil.map((j) => ENERGI[j].nama).join(' + ')}` : t.nama}</Tanda>
    </group>
  );
};
export const PetaScene: React.FC = () => {
  const pilih = peta.use((s) => s.pilih);
  return (
    <Ruang bingkai={{ w: 26.6, h: 10.4, at: [0.1, 2.7, -0.8], iso: [0, 6.6, 18], tepat: [0, 16, 9] }}>
      <Taman />
      <Rumah />
      <group position={[2.6, 6.4, -5]}><Awan s={0.8} /></group>
      {TEMPAT_ID.map((id) => <Tempat key={id} id={id} pilih={pilih === id} />)}
    </Ruang>
  );
};

/* ------------------------------------------------- sorting shelf */
const UK: Record<RakId, number> = { lilin: 0.72, lampu: 0.68, setrika: 0.46, kipas: 0.74, radio: 0.66, gitar: 0.68, baterai: 0.92, makanan: 0.78, panel: 0.54, anak: 0.78 };
const [LW, LD, LZ] = [3.72, 4.1, 2.9];
const lx = (i: number) => (i - 2.5) * 4.1;
const bx = (i: number) => (i - 4.5) * 2.42;
const Laci: React.FC<{ j: Jenis; i: number; isi: RakId[]; ajak: boolean }> = ({ j, i, isi, ajak }) => {
  const { warna } = ENERGI[j];
  const w = '#d9b483';
  return (
    <group position={[lx(i), 0, LZ]} {...ketukan(() => ketukLaci(j))}>
      <Diam n="laci" m={DOF} b={() => [part(kotak(LW, 0.14, LD, 0.03), w, { p: [0, 0.07, 0] }), ...[-1, 1].map((s) => part(kotak(0.14, 0.85, LD, 0.03), w, { p: [s * (LW / 2 - 0.07), 0.42, 0] })), part(kotak(LW, 0.85, 0.14, 0.03), w, { p: [0, 0.42, -LD / 2 + 0.07] }), part(kotak(LW, 0.5, 0.14, 0.03), w, { p: [0, 0.25, LD / 2 - 0.07] })]} />
      <mesh position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[LW - 0.28, LD - 0.28]} /><meshStandardMaterial color={warna} emissive={warna} emissiveIntensity={ajak ? 0.35 : 0.08} roughness={0.9} transparent opacity={ajak ? 1 : 0.75} /></mesh>
      {isi.map((id, n) => (
        <group key={id} position={[n % 2 ? 0.86 : -0.86, 0.18, n < 2 ? -0.85 : 0.95]}><Jatuh><group scale={UK[id] * 0.66}><Benda id={id} /></group></Jatuh></group>
      ))}
      <group position={[0, 0, LD / 2 + 0.52]}><CipEnergi at={[0, 0]} jenis={j} w={3.2} h={0.86} /></group>
    </group>
  );
};
const Barang: React.FC<{ id: RakId; i: number; pilih: boolean; selesai: boolean }> = ({ id, i, pilih, selesai }) => {
  const z = i % 2 ? -2.6 : -4;
  const { pos, mulai } = useSeret(0.9, (x, zz, geser) => {
    if (!geser) return pilihRak(id);
    const k = JENIS.findIndex((_, n) => Math.abs(x - lx(n)) < 2.05);
    if (k >= 0 && Math.abs(zz - LZ) < LD / 2 + 0.7) taruh(id, JENIS[k]);
  });
  return (
    <group position={pos ? [pos.x, 0.9, pos.z] : [bx(i), 0.24, z]}>
      <group onPointerDown={mulai} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}>
        <mesh position={[0, 0.95, 0]} visible={false}><boxGeometry args={[2.1, 2.1, 1.5]} /></mesh>
        <group scale={UK[id]}><Benda id={id} on={pilih || !!pos} /></group>
      </group>
      {pilih && !pos && <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1, 1.14, 48]} /><meshBasicMaterial color="#26477d" /></mesh>}
      {!pos && <Tanda at={[0, TENGAH[id] * UK[id] + (id === 'gitar' ? 1.75 : 1.25), 0]} kecil>{`${RAK[id].nama}${selesai ? ' ✓' : ''}`}</Tanda>}
    </group>
  );
};
export const RakScene: React.FC = () => {
  const { pilih, isi } = rak.use((s) => s);
  const selesai = useMemo(() => Object.fromEntries(RAK_ID.map((id) => [id, RAK[id].hasil.every((j) => isi[j].includes(id))])), [isi]);
  return (
    <Ruang bingkai={{ w: 28.4, h: 11.2, at: [0, 0.9, 0.2], iso: [0, 10.5, 15], tepat: [0, 16, 0.2] }}>
      <mesh position={[0, 0.11, -3.4]} castShadow receiveShadow geometry={RAKGEO}><meshStandardMaterial color="#efe3cf" roughness={0.8} /></mesh>
      {JENIS.map((j, i) => <Laci key={j} j={j} i={i} isi={isi[j]} ajak={!!pilih} />)}
      {RAK_ID.map((id, i) => <Barang key={id} id={id} i={i} pilih={pilih === id} selesai={selesai[id]} />)}
    </Ruang>
  );
};
const RAKGEO = kotak(24.6, 0.22, 3.9, 0.08);
