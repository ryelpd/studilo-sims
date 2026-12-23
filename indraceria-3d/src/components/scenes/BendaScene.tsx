import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda } from '../three/kertas';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Benda, useBawa, type Tempat } from '../three/bawa';
import { Tokoh, useJam, useLuncur } from '../three/adegan';
import { Aliran, Nada, Pijar, arus, titikIndra } from '../three/arus';
import { Organ } from '../three/indra5';
import { Barang } from '../three/benda';
import { pakai } from '../three/gaya';
import { rangkaBaru, type Pose } from '../three/orang';
import { AVATAR_G, antara } from '../three/tokoh';
import { kotak, part, putar, type Geo, type V3 } from '../three/model';
import { kalimatUji, pilihBenda, ujiIndra, ujiStore } from '../../store/labStore';
import { BENDA, INDRA, SEMUA_BENDA, SEMUA_INDRA, jawab, type BendaId, type IndraId } from '../../math/indra';

/* Module 2: ten things on a shelf, one of them on the turntable, five senses on a tray to try on it. */

const BINGKAI: Bingkai = { w: 14.8, h: 9.6, at: [0, 2.0, 0.1], iso: [0, 6.6, 12.4] };
const [RX, RZ, LEBAR] = [-3.9, -2.15, 6.7];
const BARIS = [2.42, 0.34];
const lubang = (i: number): V3 => [RX - LEBAR / 2 + 0.75 + (i % 5) * 1.3, BARIS[Math.floor(i / 5)], RZ + 0.1];
const MEJA: V3 = [1.55, 0.72, 0.35];
const [S, ANAK] = [1.5, [5.15, 0, -0.55] as V3];
const YAW = -0.92;
const nampan = (i: number): V3 => [-5.9 + i * 1.42, 0.72, 1.5];
/** Size on the shelf, so that everything fills its box. */
const KECIL: Partial<Record<BendaId, number>> = { gitar: 0.76, pelangi: 0.55, lonceng: 0.76, melati: 0.8, jeruk: 0.62, es: 0.58 };
const TINGGI: Record<BendaId, number> = { es: 1.5, kapas: 1.25, batu: 1.2, lonceng: 1.75, gitar: 1.95, melati: 1.55, jeruk: 1.25, kue: 1.25, pelangi: 1.6, teh: 1.0 };

const rak = (): Geo => {
  const [w, h, d] = [LEBAR + 0.3, 4.5, 1.5];
  return [
    part(kotak(w, h, 0.1, 0.03), '#f1d3a2', { p: [0, h / 2, -d / 2] }), ...[-1, 1].map((s) => part(kotak(0.14, h + 0.1, d, 0.05), '#c98f56', { p: [s * (w / 2), h / 2, 0] })),
    ...[0.26, 2.34, h].map((y) => part(kotak(w + 0.1, 0.14, d + 0.06, 0.05), '#d9a567', { p: [0, y, 0] })), part(kotak(w, 0.2, 0.1, 0.03), '#c98f56', { p: [0, 0.1, d / 2 - 0.08] }),
  ];
};
const mejaPutar = (): Geo => [part(putar([[0, 0], [1.2, 0], [1.28, 0.06], [1.2, 0.14], [0.36, 0.2], [0.3, 0.42], [0.4, 0.52], [1.38, 0.56], [1.46, 0.62], [1.44, 0.7], [1.36, 0.72], [0, 0.72]], 80), (v) => (v.y > 0.55 && v.y < 0.695 ? '#e0b04c' : v.y > 0.6 ? '#fffaf0' : '#c98f56'))];
const nampanB = (): Geo => [part(kotak(7.3, 0.16, 1.35, 0.07), '#c98f56', { p: [0, 0.1, 0] }), part(kotak(7.05, 0.05, 1.1, 0.02), '#fff6e6', { p: [0, 0.18, 0] }), ...[0, 1, 2, 3, 4].map((i) => part(putar([[0, 0], [0.42, 0], [0.45, 0.04], [0.42, 0.1], [0, 0.11]], 40), INDRA[SEMUA_INDRA[i]].warna, { p: [-2.84 + i * 1.42, 0.19, 0] }))];

const Isi: React.FC = () => {
  const s = ujiStore.use((v) => v);
  const jam = useJam();
  const r = useMemo(() => rangkaBaru(AVATAR_G.rani), []);
  const j = s.indra ? jawab(s.benda, s.indra) : null;
  const kerja = useLuncur(j?.ya ? 1 : 0, 5);
  const tempat = useMemo<Tempat[]>(() => [{ id: 'meja', p: MEJA }], []);
  const lakukan = (id: string) => ((SEMUA_INDRA as string[]).includes(id) ? ujiIndra(id as IndraId) : pilihBenda(id as BendaId));
  const b = useBawa(tempat, [0, 1.5, 0.4], lakukan, (id, ke) => ke && lakukan(id), 118);
  const kini = useRef<{ i: string; k: number; lama: Pose }>({ i: '', k: 1, lama: {} });
  const akhir = useRef<Pose>({});
  const atas = MEJA[1] + TINGGI[s.benda] * 0.62;
  // the thing, seen by the child
  const pada: V3 = [0.12, (atas - 0) / S, 1.35];
  const gerak = () => {
    const o = kini.current;
    const kunci = `${s.indra}${s.benda}`;
    if (o.i !== kunci) [o.i, o.k, o.lama] = [kunci, 0, akhir.current];
    o.k = Math.min(1, o.k + 0.045);
    const mau = pakai(s.indra, jam.current, pada, j?.ya ?? true);
    akhir.current = antara(o.lama, mau, o.k * o.k * (3 - 2 * o.k));
    const maju = s.indra === 'kulit' && j?.ya ? kerja.current * 0.75 : s.indra && j?.ya ? kerja.current * 0.3 : 0;
    return { ...akhir.current, x: ANAK[0] - maju * 1.35, z: ANAK[2] + maju * 0.45, yaw: YAW };
  };
  const V = useMemo(() => new THREE.Vector3(), []);
  const jenis = s.indra ? arus(s.benda, s.indra) : ['cahaya' as const];
  const getar = () => (s.indra === 'telinga' ? kerja.current * Math.max(0, Math.sin(jam.current * 1.5) * 0.4 + 0.6) : 0);
  return (
    <>
      <Hidupkan />
      <Kertas x={3.3} z={0.35} w={7.4} d={4.9} pita="sudut" />
      <Diam n="b2-rak" b={rak} position={[RX, 0, RZ]} />
      <Diam n="b2-meja" b={mejaPutar} position={[MEJA[0], 0.04, MEJA[2]]} />
      <Diam n="b2-nampan" b={nampanB} position={[-3.06, 0, 1.5]} />
      {SEMUA_BENDA.map((id, i) => {
        const pilih = s.benda === id;
        const p = lubang(i);
        const catat = (s.catat[id] ?? []).length;
        return (
          <React.Fragment key={id}>
            <Benda id={id} b={b} ke={pilih ? [MEJA[0], MEJA[1] + 0.04, MEJA[2]] : p} s={pilih ? 1.06 : KECIL[id] ?? 0.66} jari={0.98} tinggi={0.8} kaku={pilih} lewat={(q, w) => [(q.x + w.x) / 2, Math.max(q.y, w.y) + 1.6, 1.6]}>
              <Putaran aktif={pilih}><Barang id={id} getar={pilih ? getar : undefined} /></Putaran>
            </Benda>
            {!pilih && <Tanda at={[p[0], p[1] - 0.12, RZ + 0.84]} kecil warna={catat ? '#24733f' : undefined}>{catat ? `✓ ${BENDA[id].nama.split(' ')[0]}` : BENDA[id].nama.split(' ')[0]}</Tanda>}
          </React.Fragment>
        );
      })}
      {SEMUA_INDRA.map((i, n) => {
        const aktif = s.indra === i;
        const p = nampan(n);
        return (
          <React.Fragment key={i}>
            <Benda id={i} b={b} ke={aktif ? [MEJA[0] - 1.05, 4.15, -0.4] : p} s={aktif ? 0.72 : 0.4} jari={1.5} tinggi={0}>
              <Organ id={i} k={() => (aktif ? kerja.current : 0)} />
            </Benda>
            <Tanda at={[p[0], 0.08, 2.36]} kecil kuat={aktif} warna={aktif ? INDRA[i].warna : undefined}>{INDRA[i].nama}</Tanda>
          </React.Fragment>
        );
      })}
      <Tokoh gaya={AVATAR_G.rani} s={S} y={0.04} r={r} gerak={gerak} />
      <Aliran key={`${s.benda}${s.indra}`} jenis={jenis} dari={() => [MEJA[0] + 0.35, s.benda === 'lonceng' ? 1.4 : atas + 0.15, MEJA[2] + 0.35]} ke={() => titikIndra(r, s.indra ?? 'mata', S, 0.04, s.indra === 'telinga' ? 1 : 0, V)} k={() => kerja.current} n={s.indra === 'telinga' ? 6 : 9} s={0.95} lengkung={0.75} />
      <Pijar di={(o) => void titikIndra(r, s.indra ?? 'mata', S, 0.04, s.indra === 'telinga' ? 1 : 0, o)} k={() => kerja.current} warna={s.indra ? INDRA[s.indra].warna : undefined} r={0.18} />
      <Nada at={[MEJA[0] + 0.3, atas + 0.7, MEJA[2] + 0.4]} k={() => (s.indra === 'telinga' ? kerja.current : 0)} s={1.1} />
      <Kilau at={[MEJA[0], atas + 0.3, MEJA[2] + 0.8]} no={j?.ya ? s.no : 0} r={1.5} s={0.14} />
      <Tanda at={[MEJA[0] + 0.25, 0.14, MEJA[2] + 1.75]} kuat>{BENDA[s.benda].nama}</Tanda>
      <Papan z={4.9} w={12.8} {...kalimatUji(s)} />
    </>
  );
};
/** Turns slowly on the turntable, and faces forward on the shelf. */
const Putaran: React.FC<{ aktif: boolean; children: React.ReactNode }> = ({ aktif, children }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current = aktif ? t.current + Math.min(dt, 0.05) : 0;
    const ke = aktif ? 0.42 * Math.sin(t.current * 0.7) : 0;
    g.current!.rotation.y += (ke - g.current!.rotation.y) * 0.08;
  });
  return <group ref={g}>{children}</group>;
};
export const BendaScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
