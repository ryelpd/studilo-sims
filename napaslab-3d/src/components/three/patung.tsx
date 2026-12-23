import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { OrganId } from '../../math/napas';
import * as A from './anatomi';
import { G, LUNAK, batang, kotak, part, silinder, type Geo } from './model';
import { Diam, sinar } from './alat';
import { Sentuh } from './adegan';
import { ketukan } from './kertas';

/* The breathing bust: one mesh per organ, all bent by the same two morph targets. */

export interface Gerak { d: number; p: number }
export type AmbilGerak = () => Gerak;
const bisu = () => null;
/** A shape that breathes with the bust. */
export const Hidup: React.FC<{ n: string; b: () => Geo; m: THREE.Material; gerak: AmbilGerak; bayang?: boolean; terima?: boolean }> = ({ n, b, m, gerak, bayang = true, terima = true }) => {
  const r = useRef<THREE.Mesh>(null);
  const g = useMemo(() => A.bernapas(G(n, b)), [n]); // eslint-disable-line
  useLayoutEffect(() => { r.current!.updateMorphTargets(); r.current!.morphTargetInfluences = [0, 0]; }, [g]);
  useFrame(() => { const { d, p } = gerak(); const i = r.current!.morphTargetInfluences; if (i) [i[0], i[1]] = [d, p]; });
  return <mesh ref={r} geometry={g} material={m} castShadow={bayang} receiveShadow={terima} raycast={bisu} />;
};
/** Many small round things in one draw call; `di` places number i (scale 0 hides it). */
export const Butir: React.FC<{ n: number; g?: THREE.BufferGeometry; m: THREE.Material; warna?: boolean; di: (i: number, o: THREE.Object3D, c: THREE.Color) => void }> = ({ n, g, m, warna, di }) => {
  const r = useRef<THREE.InstancedMesh>(null);
  const o = useMemo(() => new THREE.Object3D(), []);
  const c = useMemo(() => new THREE.Color(), []);
  const bulat = useMemo(() => g ?? new THREE.SphereGeometry(1, 12, 9), [g]);
  useFrame(() => {
    const q = r.current!;
    for (let i = 0; i < n; i++) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(0);
      di(i, o, c);
      o.updateMatrix();
      q.setMatrixAt(i, o.matrix);
      if (warna) q.setColorAt(i, c);
    }
    q.instanceMatrix.needsUpdate = true;
    if (q.instanceColor) q.instanceColor.needsUpdate = true;
  });
  return <instancedMesh ref={r} args={[bulat, m, n]} frustumCulled={false} raycast={bisu} />;
};
export const O2 = '#2f8fef';
export const CO2 = '#d4739b';

type Bagian = OrganId | 'badan' | 'dada';
const SAL = ['hidung', 'faring', 'laring', 'trakea', 'bronkus', 'bronkiolus'] as const;
let saluranJadi: Record<string, THREE.BufferGeometry> | null = null;
const saluran = (o: string) => () => [(saluranJadi ??= A.saluran())[o]];
const ISI: Array<[Bagian, string, () => Geo]> = [
  ['badan', 'an-tubuh', A.tubuh()], ['badan', 'an-mulut', A.mulut], ['badan', 'an-isi', A.isiPerut], ['badan', 'an-jantung', A.jantung], ['badan', 'an-rusuk', A.rusuk],
  ['dada', 'an-otot', A.ototRusuk],
  ...SAL.map((o): [Bagian, string, () => Geo] => [o, `an-${o}`, saluran(o)]),
  ['laring', 'an-rawan', A.tulangRawan],
  ['paru', 'an-paru0', A.paru(0)], ['paru', 'an-paru1', A.paru(1)], ['paru', 'an-gelembung', A.gelembungParu],
  ['diafragma', 'an-diafragma', A.diafragma],
];
const KEPALA: Array<[Bagian, string, () => Geo]> = [['badan', 'an-rambut', A.rambutRelief()], ['badan', 'an-wajah', A.wajah]];
/** Where the finger finds an organ: middle and size, in the space of the bust. */
const RABA: Array<[OrganId, number, number, number, number]> = [
  ['hidung', -0.98, 7.25, 1.5, 0.72], ['faring', -0.18, 6.8, 0.62, 0.8], ['laring', -0.14, 6.08, 0.72, 0.62], ['trakea', -0.02, 5.12, 0.72, 1.24],
  ['bronkus', 0, 4.14, 1.7, 0.62], ['bronkiolus', -1.3, 3.36, 1.1, 1.0], ['bronkiolus', 1.42, 3.3, 1.0, 1.0], ['paru', -1.4, 4.42, 1.0, 0.7], ['paru', 1.4, 4.42, 1.0, 0.7], ['paru', -1.5, 2.3, 1.4, 1.0], ['paru', 1.7, 2.3, 1.1, 1.0], ['diafragma', 0, 1.62, 5.0, 0.55],
];
const kayu = (): Geo => [part(kotak(6.4, 0.34, 2.2, 0.12), '#a8743f', { p: [0, 0.17, 0] }), part(kotak(6.1, 0.06, 1.9, 0.03), '#c4925a', { p: [0, 0.35, 0] }), ...[-1.7, 1.7].flatMap((x) => batang([x, 0.3, -0.72], [x, 5.4, -0.72], 0.12, '#8a5a2c')), part(kotak(4.3, 0.34, 0.16, 0.06), '#8a5a2c', { p: [0, 4.9, -0.72] })];
/** The stand under the bust; its top is `TAPAK` high. */
export const TAPAK = 0.44;
export const Dudukan: React.FC = () => <Diam n="an-kayu" b={kayu} />;
const [TERANG, REDUP, HITAM, PIJAR, W] = [new THREE.Color('#ffffff'), new THREE.Color('#8f8a88'), new THREE.Color('#000000'), new THREE.Color('#ff9a3c'), new THREE.Color()];

export const Patung: React.FC<{ gerak: AmbilGerak; sorot?: OrganId | null; /** 0…1: the muscles that work now */ kerja?: () => { dada: number; perut: number }; onOrgan?: (o: OrganId) => void; /** other colours for ill organs */ warna?: Partial<Record<Bagian, string>>; /** a face of its own */ kepala?: boolean; /** adds the skin of a patient */ children?: React.ReactNode }> = ({ gerak, sorot, kerja, onOrgan, warna, kepala = true, children }) => {
  const m = useMemo(() => { const o = {} as Record<Bagian, THREE.MeshPhysicalMaterial>; for (const [k] of ISI) o[k] ??= LUNAK.clone(); return o; }, []);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    const l = 1 - Math.exp(-Math.min(dt, 0.05) * 7);
    const q = kerja?.();
    const denyut = 0.5 + 0.5 * Math.sin(t.current * 4.4);
    for (const k of Object.keys(m) as Bagian[]) {
      const kuat = k === sorot ? 0.24 + 0.16 * denyut : k === 'dada' ? 0.42 * (q?.dada ?? 0) : k === 'diafragma' ? 0.42 * (q?.perut ?? 0) : 0;
      m[k].color.lerp(sorot && k !== sorot ? REDUP : warna?.[k] ? W.set(warna[k]!) : TERANG, l);
      m[k].emissive.lerp(W.copy(HITAM).lerp(PIJAR, kuat), l);
    }
  });
  return (
    <group>
      {[...ISI, ...(kepala ? KEPALA : [])].map(([k, n, b]) => <Hidup key={n} n={n} b={b} m={m[k]} gerak={gerak} />)}
      {onOrgan && RABA.map(([o, x, y, w, h], i) => <Sentuh key={i} w={w} h={h} d={0.2} position={[x, y, 1.15]} {...ketukan(() => onOrgan(o))} />)}
      {children}
    </group>
  );
};

/* ------------------------------------------------- the air */
const acak = (i: number) => { const v = Math.sin(i * 78.233) * 43758.5453; return v - Math.floor(v); };
const [P, Q] = [new THREE.Vector3(), new THREE.Vector3()];
const BANYAK = 120;
/** Air that is drawn in with the volume and pushed out again: blue with much oxygen, pink with more carbon dioxide. */
export const Udara: React.FC<{ v: () => number; masuk: () => number; gerak: AmbilGerak; n?: number; /** the air appears here on its way, 0 = in front of the nose */ dari?: number; kotor?: () => number }> = ({ v, masuk, gerak, n = BANYAK, dari = 0, kotor }) => {
  const t = useRef(0);
  const d = useRef({ m: 1 });
  useFrame((_, dt) => { t.current += Math.min(dt, 0.05); d.current.m += (masuk() - d.current.m) * (1 - Math.exp(-dt * 5)); });
  const tempat = (biru: boolean) => (i: number, o: THREE.Object3D) => {
    const no = biru ? i : i + 500;
    const jalur = A.JALUR[no % A.JALUR.length];
    // the whole column of air moves with the volume, half the way at the most
    const u = acak(no) * 1.45 - 0.5 + 0.52 * v();
    if (u < 0.004 || u > 0.996) return;
    jalur.getPointAt(dari + u * (1 - dari), P);
    const lebar = !dari && u < A.LUAR ? 0.32 * (1 - u / A.LUAR) + 0.09 : 0.09 * (1 - 0.65 * u);
    const a = acak(no + 9) * 6.28 + t.current * 0.6;
    P.x += Math.cos(a) * lebar * 0.6;
    P.y += Math.sin(a) * lebar * (!dari && u < A.LUAR ? 1.3 : 0.7);
    const { d: r, p } = gerak();
    o.position.copy(P);
    o.position.add(A.hembus(Q.copy(P), r, 0).sub(P));
    o.position.add(A.hembus(Q.copy(P), 0, p).sub(P));
    const kuat = biru ? 0.3 + 0.7 * d.current.m : 1 - 0.85 * d.current.m;
    o.scale.setScalar((0.048 + 0.022 * acak(no + 3)) * kuat * Math.min(1, u * 9, (1 - u) * 12) * (kotor && biru ? 1 - 0.6 * kotor() * (i % 2) : 1));
  };
  return <><Butir n={n} m={sinar(O2, 1.15)} di={tempat(true)} /><Butir n={n} m={sinar(CO2, 1.1)} di={tempat(false)} /></>;
};
/** Round frame of the magnifier, with a handle. */
export const lensa = (R: number, gagang = true): Geo => [part(new THREE.TorusGeometry(R, 0.085, 16, 72), '#26477d'), part(new THREE.TorusGeometry(R - 0.1, 0.03, 10, 72), '#e9eef5'), ...(gagang ? [...batang([R * 0.72, -R * 0.72, 0], [R * 1.12, -R * 1.12, 0], 0.09, '#c5ccd1'), ...batang([R * 1.1, -R * 1.1, 0], [R * 1.72, -R * 1.72, 0], 0.15, '#26477d')] : [])];
export const kakiStasiun = (w: number, h: number): Geo => [part(silinder(w * 0.42, w * 0.46, 0.2, 56), '#a8743f', { p: [0, 0.1, 0] }), part(silinder(w * 0.4, w * 0.4, 0.05, 56), '#c4925a', { p: [0, 0.21, 0] }), ...batang([0, 0.2, -0.35], [0, h, -0.35], 0.11, '#8a5a2c')];

/* ------------------------------------------------- lungs by themselves */
const PARU: Array<['paru' | 'saluran', string, () => Geo]> = [['saluran', 'an-trakea', saluran('trakea')], ['saluran', 'an-bronkus', saluran('bronkus')], ['saluran', 'an-bronkiolus', saluran('bronkiolus')], ['paru', 'an-paru0', A.paru(0)], ['paru', 'an-paru1', A.paru(1)], ['paru', 'an-gelembung', A.gelembungParu]];
export const DARI_TRAKEA = 0.56;
/** Lungs and air tubes without the body; `warna()` tints the tissue. */
export const ParuSaja: React.FC<{ gerak: AmbilGerak; warna?: () => THREE.Color }> = ({ gerak, warna }) => {
  const m = useMemo(() => ({ paru: LUNAK.clone(), saluran: LUNAK.clone() }), []);
  useFrame(() => { if (warna) { m.paru.color.copy(warna()); m.saluran.color.copy(warna()).lerp(TERANG, 0.35); } });
  return <>{PARU.map(([k, n, b]) => <Hidup key={n} n={n} b={b} m={m[k]} gerak={gerak} />)}</>;
};
