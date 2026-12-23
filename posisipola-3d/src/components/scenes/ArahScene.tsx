import React from 'react';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda } from '../three/kertas';
import { Ruas, putus } from '../three/dasar';
import { KURSI_T, KursiMainan, MEJA_T, Mainan, MejaMainan, NAMPAN_Y, Nampan } from '../three/mainan';
import { Benda, Magnet, PanahArah, useBawa } from '../three/bawa';
import type { V3 } from '../three/model';
import { ARAH, SEMUA_BENDA, type AcuanId, type Arah, type BendaId } from '../../math/posisi';
import { kalimatFokus, ketukBenda1, ketukSlot1, taruh1, useArah } from '../../store/labStore';

/* Modul 1: a toy table (or chair) with six magnetic places around it. */

const BINGKAI: Bingkai = { w: 13.6, h: 9.9, at: [0, 0.95, 0], iso: [0, 0.69, 1], samping: { w: 13.4, at: [0, 1.4, 0] } };
const CZ = -1.75;
const slot = (a: AcuanId): Record<Arah, V3> => {
  const t = a === 'meja' ? MEJA_T : KURSI_T;
  return { kiri: [-4, 0.05, CZ], kanan: [4, 0.05, CZ], depan: [0, 0.05, 1.05], belakang: [0, 0.05, -5.1], atas: [0, t, CZ + (a === 'meja' ? 0.38 : 0.12)], bawah: [0, 0.05, CZ + 0.05] };
};
/** arrow from the reference to each place; floats above so that nothing hides it */
const panah = (a: AcuanId): Record<Arah, [V3, V3]> => {
  const [t, x, z] = a === 'meja' ? [MEJA_T, 1.35, 0.75] : [KURSI_T, 0.75, 0.75];
  return {
    kiri: [[-x, t + 0.4, CZ], [-3.25, 1.5, CZ]],
    kanan: [[x, t + 0.4, CZ], [3.25, 1.5, CZ]],
    depan: [[0, t + (a === 'meja' ? 0.12 : 0.35), CZ + z + 0.35], [0, 1.6, 0.55]],
    belakang: a === 'meja' ? [[-1.05, t + 0.3, CZ - z], [-0.62, 1.35, -4.75]] : [[0, 3.45, CZ - 1], [0, 1.75, -4.7]],
    atas: [[1.25, t + 0.12, CZ + 0.3], [1.25, t + 1.65, CZ + 0.3]],
    bawah: [[1.15, t - 0.35, CZ + 1.2], [1.15, 0.12, CZ + 1.2]],
  };
};
const rumah = (i: number): V3 => [(i - 2) * 2.05, NAMPAN_Y, 3.65];
/** Tag next to a filled place, so that it covers neither the thing nor its neighbour. */
const TAG: Record<Arah, V3> = { kiri: [0, 1.8, 0], kanan: [0, 1.8, 0], depan: [1.35, 0.35, 0], belakang: [1.55, 1.0, 0], atas: [-1.35, 0.75, 0], bawah: [-1.3, 0.45, 1.1] };

const Isi: React.FC = () => {
  const s = useArah((v) => v);
  const P = slot(s.acuan);
  const di = Object.fromEntries((Object.entries(s.taruh) as Array<[BendaId, Arah]>).map(([b, a]) => [a, b])) as Partial<Record<Arah, BendaId>>;
  const b = useBawa(ARAH.map((id) => ({ id, p: P[id] })), [0, 1, 0], (id) => ketukBenda1(id as BendaId), (id, ke) => taruh1(id as BendaId, ke as Arah | null));
  const fokus = s.fokus ? s.taruh[s.fokus] : undefined;
  const bawah = (p: { x: number; y: number; z: number }) => Math.abs(p.x) < 1 && p.y < 0.3 && Math.abs(p.z - P.bawah[2]) < 0.3;
  return (
    <>
      <Kertas z={-1.7} w={12.6} d={8.3} />
      <Papan z={5.85} w={11} judul={kalimatFokus(s) ?? `Letakkan satu mainan di dekat ${s.acuan}.`} />
      <Ruas r={[-2.35, 2.35].flatMap((x) => putus([x, 5.5], [x, -2.1], 0.34)).concat([3.3, 0.25].flatMap((y) => putus([-5.9, y], [5.9, y], 0.34)))} warna="#c9d3e0" w={0.05} y={0.045} />
      <group position={[0, 0.04, CZ]}>{s.acuan === 'meja' ? <MejaMainan /> : <KursiMainan />}</group>
      <group position={[0, 0, 3.65]}><Nampan n={5} dx={2.05} /></group>
      {ARAH.map((a) => {
        const isi = !!di[a];
        const kuat = fokus === a;
        const g = isi ? TAG[a] : a === 'bawah' ? [0, 0.3, 0.7] : a === 'belakang' ? [s.acuan === 'kursi' || di.atas ? 2.5 : 0, 0.32, 0] : [0, 0.32, 0];
        return (
          <React.Fragment key={a}>
            <Magnet p={P[a]} ajak={s.pilih !== null} terang={b.dekat === a} isi={isi} r={0.8} onKetuk={() => ketukSlot1(a)} />
            {(s.label || kuat) && <Tanda at={[P[a][0] + g[0], P[a][1] + g[1], P[a][2] + g[2]]} kuat={kuat} onKetuk={s.pilih ? () => ketukSlot1(a) : undefined}>{a}</Tanda>}
          </React.Fragment>
        );
      })}
      {SEMUA_BENDA.map((id, i) => (
        <Benda key={id} id={id} ke={s.taruh[id] ? P[s.taruh[id]!] : rumah(i)} b={b} pilih={s.pilih === id} s={1.05} lewat={(p, q) => (bawah(p) !== bawah(q) ? [0, 0.4, 2.6] : null)}>
          <Mainan id={id} />
        </Benda>
      ))}
      {s.sorot && fokus && <PanahArah key={`${s.fokus}${fokus}${s.acuan}`} a={panah(s.acuan)[fokus][0]} b={panah(s.acuan)[fokus][1]} />}
    </>
  );
};
export const ArahScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
