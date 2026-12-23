import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SINGGAH, alir, lembut, singgahDi, type JalurId } from '../../math/darah';
import { setSinggah } from '../../store/labStore';
import * as T from './tubuh';
import { BIRU, Butir, MERAH, SEL, acak, selDarah } from './alatlab';
import { Jantung, type Detak } from './jantungHidup';
import { Diam } from './alat';
import { G, LUNAK } from './model';
import { Tanda } from './kertas';

/* The body whose blood runs through both circuits; one glowing cell is followed by its name. */

const [MM, BB, ABU, C, V] = [new THREE.Color(MERAH), new THREE.Color(BIRU), new THREE.Color('#c9c4bd'), new THREE.Color(), new THREE.Vector3()];
const [PUTIH, SAMAR] = [new THREE.Color('#ffffff'), new THREE.Color('#cfc9c2')];
/** Beats that one round takes. */
export const PUTARAN = 13;
const SEL_RUTE = 24;
const warna = (jalur: 'kecil' | 'besar', u: number, c: THREE.Color) => { const k = lembut(0.45, 0.56, u); return jalur === 'besar' ? c.copy(MM).lerp(BB, k) : c.copy(BB).lerp(MM, k); };
const Jalur: React.FC<{ jalur: 'kecil' | 'besar'; hidup: boolean; detak: Detak }> = ({ jalur, hidup, detak }) => {
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: 0.55, roughness: 0.3, clearcoat: 0.6, depthWrite: false }), []);
  useEffect(() => () => m.dispose(), [m]);
  const k = useRef(hidup ? 1 : 0);
  const daerah = useMemo(() => T.DAERAH.filter((d) => T.RUTE[d].jalur === jalur), [jalur]);
  useFrame((_, dt) => {
    k.current += ((hidup ? 1 : 0) - k.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 6));
    m.opacity = 0.2 + 0.38 * k.current;
    m.color.copy(SAMAR).lerp(PUTIH, k.current);
  });
  return (
    <>
      <mesh geometry={G(`tb-${jalur}`, T.pembuluhTubuh(jalur))} material={m} renderOrder={3} raycast={() => null} />
      <Butir n={SEL_RUTE * daerah.length} g={selDarah()} m={SEL} warna di={(i, o, c) => {
        const d = daerah[i % daerah.length];
        const u = (((Math.floor(i / daerah.length) + acak(i) * 0.7) / SEL_RUTE + alir(detak.current, 0.55) / PUTARAN) % 1 + 1) % 1;
        T.diTubuh(d, u, i % T.HELAI, o.position);
        o.rotation.set(0.6 * Math.sin(i * 2.1 + u * 30), 0.8 * Math.sin(i * 1.3 + u * 26), 0);
        const net = lembut(0.4, 0.43, u) * (1 - lembut(0.57, 0.6, u));
        o.scale.setScalar((0.062 - 0.016 * net) * (0.45 + 0.55 * k.current) * Math.min(1, u * 40, (1 - u) * 40));
        warna(jalur, u, c).lerp(ABU, 0.72 * (1 - k.current));
      }} />
    </>
  );
};
/** The followed cell. With both circuits it goes round the lungs first and round the body next. */
const JELAJAH = { kecil: 'paruB', besar: 'kakiB' } as const;
const Penjelajah: React.FC<{ jalur: JalurId; detak: Detak; label: boolean }> = ({ jalur, detak, label }) => {
  const g = useRef<THREE.Group>(null);
  const n0 = useRef<number | null>(null);
  const [k, setK] = React.useState<{ j: 'kecil' | 'besar'; i: number }>({ j: jalur === 'besar' ? 'besar' : 'kecil', i: 0 });
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.3, clearcoat: 0.6, emissiveIntensity: 0.5 }), []);
  const cahaya = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.4, depthWrite: false }), []);
  useEffect(() => () => { m.dispose(); cahaya.dispose(); }, [m, cahaya]);
  useFrame(() => {
    n0.current ??= detak.current;
    const p = (alir(detak.current, 0.4) - alir(n0.current, 0.4)) / (PUTARAN * 1.15) + 0.01;
    const w = ((p % 2) + 2) % 2;
    const j = jalur === 'keduanya' ? (w < 1 ? 'kecil' : 'besar') : jalur;
    const u = w % 1;
    T.diTubuh(JELAJAH[j], u, 4, V);
    g.current!.position.copy(V).setZ(V.z + 0.12);
    warna(j, u, C);
    m.color.copy(C);
    m.emissive.copy(C);
    cahaya.opacity = 0.32 + 0.14 * Math.sin(detak.current * 12.6);
    const i = singgahDi(u);
    if (i !== k.i || j !== k.j) { setK({ j, i }); setSinggah(i); }
  });
  return (
    <>
    <group ref={g}>
      <mesh geometry={selDarah()} material={m} scale={0.15} renderOrder={6} />
      <mesh material={cahaya} renderOrder={5}><sphereGeometry args={[0.24, 24, 16]} /></mesh>
    </group>
    {label && <Tanda at={[0, 7.62, 0.2]} kuat warna={{ o2: '#c2302b', co2: '#1d5fc4', keduanya: '#7a4a9c' }[SINGGAH[k.j][k.i].gas]}>{`● ${SINGGAH[k.j][k.i].nama}`}</Tanda>}
    </>
  );
};
const paruM = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: 0.5, roughness: 0.5, clearcoat: 0.3, depthWrite: false });
export const Tubuh: React.FC<{ jalur: JalurId; detak: Detak; label: boolean }> = ({ jalur, detak, label }) => (
  <group>
    <Diam n="tb-kaki" b={T.tubuhKaki} />
    <Diam n="tb-badan" b={T.badan} m={LUNAK} />
    <mesh geometry={G('tb-paru', T.paruTubuh)} material={paruM} renderOrder={2} raycast={() => null} />
    <group position={T.HP} scale={T.HS}><Jantung detak={detak} sel={0} /></group>
    <Jalur jalur="besar" hidup={jalur !== 'kecil'} detak={detak} />
    <Jalur jalur="kecil" hidup={jalur !== 'besar'} detak={detak} />
    <Penjelajah key={jalur} jalur={jalur} detak={detak} label={label} />
  </group>
);
