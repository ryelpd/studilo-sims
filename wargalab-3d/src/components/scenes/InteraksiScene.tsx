import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang } from '../three/Ruang';
import { Tanda, ketukan } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { Sentuh, useJam, useLuncur, type Jam } from '../three/adegan';
import { Diam, sinar } from '../three/alat';
import { cincin, kotak, papan, part, type Geo } from '../three/model';
import { Pentas } from '../three/panggung';
import { panah } from '../three/alatan';
import { interaksiStore, kalimatInteraksi, pilihInteraksi, wargaStore } from '../../store/labStore';
import { INTERAKSI, JENIS, LINGKUNGAN, adeganTampil, jenisDari, lingkunganDari, type InteraksiId, type LingkunganId } from '../../math/warga';
import { Kalimat, PENUH, dekat } from './bersama';
import { LAKON_INTERAKSI, PIHAK } from './lakonInteraksi';

/* Module 3: three small stages. An arrow with two heads joins the parties; it breaks while they quarrel. */

const ALAS: Record<LingkunganId, [string, string]> = { rumah: ['#d3a06a', '#a8733c'], sekolah: ['#e6efe9', '#3f8f76'], masyarakat: ['#93cb6e', '#5f9a45'] };
const TINGGI = 0.42;
const panggung = ([a, b]: [string, string]) => (): Geo => [part(kotak(4.36, TINGGI, 3.3, 0.14), b, { p: [0, TINGGI / 2, 0] }), part(kotak(4.16, 0.06, 3.1, 0.03), a, { p: [0, TINGGI - 0.005, 0] })];
const [L, NAIK] = [2.3, 0.42];
const petir = (): Geo => [papan([[-0.1, 0.42], [0.2, 0.42], [0.06, 0.1], [0.24, 0.1], [-0.12, -0.45], [-0.02, -0.06], [-0.2, -0.06]], 0.12, 0.03, '#f0772f', {}, true)];
const ring = (r: number, c: string) => (): Geo => [part(cincin(r, 0.045, 72), c, { r: [Math.PI / 2, 0, 0], s: [1, 1, 1] })];
const Panah: React.FC<{ id: InteraksiId; k: React.RefObject<number>; jam: Jam; kuat: boolean }> = ({ id, k, jam, kuat }) => {
  const j = jenisDari(id);
  const [a, b, c, d] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  useFrame(() => {
    const u = THREE.MathUtils.smoothstep(k.current, 0.1, 0.6);
    a.current!.scale.setScalar(Math.max(0.001, 1 - u));
    b.current!.scale.setScalar(Math.max(0.001, u * (1 + 0.07 * Math.sin(jam.current * 7))));
    [c, d].forEach((m, i) => { let q = (jam.current * 0.45 + i * 0.5) % 1; if (i) q = 1 - q; q = 0.1 + 0.8 * q; m.current!.position.set((q - 0.5) * L, NAIK * 4 * q * (1 - q), 0.1); });
  });
  const [w0, w1] = JENIS[j].warna;
  return (
    <group position={[0, 2.72, 0.2]}>
      <group ref={a}>
        <Diam n={`panah-${j}`} b={() => panah([w0, w1], L, NAIK)} />
        {[c, d].map((m, i) => <mesh key={i} ref={m} material={sinar('#fff4c2', 1.5)}><sphereGeometry args={[0.085, 20, 14]} /></mesh>)}
      </group>
      <group ref={b} position={[0, 0.3, 0]}><Diam n="petir" b={petir} scale={kuat ? 1 : 1.15} /></group>
    </group>
  );
};
const Adegan: React.FC<{ id: InteraksiId; x: number; jam: Jam; k: React.RefObject<number> }> = ({ id, x, jam, k }) => {
  const s = interaksiStore.use((q) => q);
  const di = lingkunganDari(id);
  const kuat = s.pilih === id;
  const { warna } = JENIS[jenisDari(id)];
  return (
    <group position={[x, 0, 0]}>
      <Diam n={`panggung-${di}`} b={panggung(ALAS[di])} />
      <group position={[0, TINGGI + 0.02, 0]}>
        <Pentas lakon={LAKON_INTERAKSI[id]} jam={jam} k={k} di={di} />
        {PIHAK[id].map(([px, pz, r], i) => <Diam key={i} n={`ring-${r.toFixed(2)}-${warna[i]}`} b={ring(r, warna[i])} bayang={false} position={[px, 0.03, pz]} />)}
        <Panah id={id} k={k} jam={jam} kuat={kuat} />
        {!kuat && <Sentuh w={4.2} h={3.2} d={3} position={[0, 1.6, 0]} {...ketukan(() => pilihInteraksi(id))} />}
        {kuat ? INTERAKSI[id].pihak.map((t, i) => <Tanda key={i} at={[PIHAK[id][i][0] * 1.1, -0.2, 1.75]} warna={warna[i]}>{t}</Tanda>) : null}
        {(!s.pilih || kuat) && <Tanda at={[0, 3.82, 0]} kuat={kuat} onKetuk={() => pilihInteraksi(id)}>{INTERAKSI[id].nama}</Tanda>}
        <Kilau at={[0, 2, 1]} no={kuat && !s.selisih ? s.no : 0} r={1.8} s={0.15} />
      </group>
      {!s.pilih && <Tanda at={[0, 0.1, 1.98]} warna={s.jenis ? undefined : '#334155'}>{s.jenis ? LINGKUNGAN[di].nama : JENIS[jenisDari(id)].nama}</Tanda>}
    </group>
  );
};
const X = [-4.7, 0, 4.7];
const Isi: React.FC = () => {
  const s = interaksiStore.use((q) => q);
  const di = wargaStore.use((q) => q.di);
  const jam = useJam();
  const k = useLuncur(s.selisih ? 1 : 0, 2);
  const l = adeganTampil(di, s.jenis);
  return (
    <>
      <Hidupkan />
      {l.map((id, i) => <Adegan key={id} id={id} x={X[i]} jam={jam} k={k} />)}
      <Kalimat judul={kalimatInteraksi(s)} x={s.pilih ? X[Math.max(0, l.indexOf(s.pilih))] : null} z={4.75} tepi={3.0} />
    </>
  );
};
export const InteraksiScene: React.FC = () => {
  const s = interaksiStore.use((q) => q);
  const di = wargaStore.use((q) => q.di);
  const i = s.pilih ? adeganTampil(di, s.jenis).indexOf(s.pilih) : -1;
  return <Ruang bingkai={i < 0 ? { ...PENUH, at: [0, 1.5, 0] } : { ...dekat(X[i]), at: [X[i], 1.55, 0.1] }}><Isi /></Ruang>;
};
