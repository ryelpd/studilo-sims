import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { WARNA, rangkum, type P3 } from '../../math/kubus';
import { notasi, type Petak } from '../../math/peta';
import * as S from '../../store/labStore';
import { MODULE, useUi } from '../../store/uiStore';
import { Diam } from '../three/alat';
import { petakBunga } from '../three/bangunan';
import { Hidupkan, Kilau } from '../three/efek';
import { Tanda } from '../three/kertas';
import { geoKubus, PADAT } from '../three/kubusHidup';
import { G, HALUS, kotak, part, pindah, type Geo } from '../three/model';
import { pohonMini } from '../three/pohon';
import { BINGKAI_PETA, LembarPeta, tengahPetak, useSeret } from '../three/petak';
import { Ruang } from '../three/Ruang';
import { Berpindah } from './PetaScene';

/* Module 4: three buildings made of unit cubes on a map of the child's own. */

/** side of a unit cube in the town; a shape of the child's own that is wider than a square gets smaller cubes */
const UK = 0.32;
const sisi = (ps: P3[]) => { const { u } = rangkum(ps); return Math.min(UK, 1.5 / Math.max(u[0], u[2])); };
const jendelaKubus = (): Geo => [0, 1, 2, 3].flatMap((i) => pindah([part(kotak(0.42, 0.46, 0.03, 0.01), '#ffffff', { p: [0, 0, 0.495] }), part(kotak(0.33, 0.37, 0.034, 0.008), '#bfe3f5', { p: [0, 0, 0.498] }), part(kotak(0.03, 0.37, 0.04, 0.004), '#ffffff', { p: [0, 0, 0.498] })], { r: [0, (i * Math.PI) / 2, 0] }));
/** Unit cubes with windows, standing in the middle of their square. */
export const GedungKubus: React.FC<{ ps: P3[]; warna: string }> = ({ ps, warna }) => {
  const [a, b] = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const invalidate = useThree((v) => v.invalidate);
  const bahan = useMemo(() => PADAT.clone(), []);
  bahan.color.set(warna);
  useLayoutEffect(() => {
    if (!ps.length) return;
    const { a: o, u } = rangkum(ps);
    const UK = sisi(ps);
    const m = new THREE.Matrix4();
    const [q, s] = [new THREE.Quaternion(), new THREE.Vector3(UK, UK, UK)];
    ps.forEach((p, i) => {
      m.compose(new THREE.Vector3((p[0] - o[0] - u[0] / 2 + 0.5) * UK, (p[1] - o[1] + 0.5) * UK + 0.05, (p[2] - o[2] - u[2] / 2 + 0.5) * UK), q, s);
      a.current!.setMatrixAt(i, m);
      b.current!.setMatrixAt(i, m);
    });
    for (const r of [a, b]) { r.current!.count = ps.length; r.current!.instanceMatrix.needsUpdate = true; }
    invalidate();
  }, [ps, invalidate]);
  return (
    <group>
      <instancedMesh ref={a} args={[G('kb-kubus', geoKubus), bahan, 216]} castShadow receiveShadow frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={b} args={[G('kb-jendela', jendelaKubus), HALUS, 216]} receiveShadow frustumCulled={false} raycast={() => null} />
    </group>
  );
};
const HIASAN: Array<[Petak, 'pohon' | 'bunga']> = [[[0, 6], 'pohon'], [[2, 5], 'pohon'], [[7, 6], 'pohon'], [[7, 3], 'pohon'], [[0, 4], 'bunga'], [[4, 1], 'bunga'], [[6, 1], 'pohon'], [[2, 1], 'pohon'], [[4, 6], 'bunga'], [[6, 5], 'bunga']];
const Isi: React.FC = () => {
  const s = S.kotaStore.use((q) => q);
  const warna = MODULE[useUi((q) => q.activeModule)].tape;
  const seret = useSeret(true, (id) => S.pilihGedung(+id), (id, p) => S.pindahGedung(+id, p));
  const pilih = s.gedung[s.pilih];
  const bentuk = s.gedung.map((g) => `${g.bentuk}`).join() + s.kreasi.join('|');
  const ps = useMemo(() => s.gedung.map((g) => S.titikGedung(g, s.kreasi)), [bentuk]); // eslint-disable-line
  const [px, pz] = tengahPetak(pilih.petak);
  return (
    <>
      <LembarPeta warna={warna} petak={seret.di ?? pilih.petak} onKetuk={S.ketukKota} />
      {HIASAN.filter(([p]) => !s.gedung.some((g) => g.petak.join() === p.join())).map(([p, j]) => {
        const [x, z] = tengahPetak(p);
        return <Diam key={p.join()} n={`kb-${j}`} b={j === 'pohon' ? () => pohonMini(0.27) : petakBunga} position={[x + (p[1] % 2 ? 0.42 : -0.42), 0.05, z - 0.42]} scale={j === 'pohon' ? 1 : 0.55} rotation={[0, p[0], 0]} raycast={() => null} />;
      })}
      {s.gedung.map((g, i) => {
        const t = ps[i].length ? (rangkum(ps[i]).u[1] + 0.2) * sisi(ps[i]) : 0.4;
        return (
          <Berpindah key={i} id={String(i)} ke={tengahPetak(g.petak)} seret={seret} tinggi={Math.max(0.5, t)}>
            <GedungKubus ps={ps[i]} warna={WARNA[g.warna].hex} />
            <Tanda at={[0, t + 0.38, 0]} kecil={i !== s.pilih} kuat={i === s.pilih}>{`${i + 1} ${notasi(seret.s.current?.id === String(i) && seret.di ? seret.di : g.petak)}`}</Tanda>
          </Berpindah>
        );
      })}
      <Kilau at={[px, 1, pz]} no={s.no} />
      <Hidupkan />
    </>
  );
};
export const KotaScene: React.FC = () => <Ruang bingkai={BINGKAI_PETA}><Isi /></Ruang>;
