import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { alir, lembut, tekanBilik, type PembuluhId } from '../../math/darah';
import { BIRU, Butir, CO2, GIZI, Lentuk, MERAH, O2, SEL, acak, selDarah } from './alatlab';
import { G, HALUS, LUNAK, part } from './model';
import { Diam, sinar } from './alat';
import { geoDaun, lipatDaun, type Detak } from './jantungHidup';
import * as P from './pembuluh';

/* Vessels with the blood that flows in them. Arteries lead away from the heart (to the right), veins back to it. */

const saat = (n: number) => n - Math.floor(n);
const simpan = new Map<string, THREE.BufferGeometry>();
const sekali = (n: string, b: () => THREE.BufferGeometry) => { let g = simpan.get(n); if (!g) simpan.set(n, (g = b())); return g; };
const [MM, BB, C] = [new THREE.Color(MERAH), new THREE.Color(BIRU), new THREE.Color()];
const KATUP_M = new THREE.MeshPhysicalMaterial({ color: '#fff4e2', roughness: 0.5, side: THREE.DoubleSide, emissive: '#2e2620' });
/** Places of the two pairs of valves in a vein. */
const KATUP_X = [1.05, -0.55];
/** A valve of a vein opens with the push towards the heart (−x) and shuts behind it; a weak one never shuts. */
const DaunVena: React.FC<{ x: number; s: 1 | -1; b: P.Bentuk; lemah: boolean; detak: Detak }> = ({ x, s, b, lemah, detak }) => {
  const g = useMemo(geoDaun, []);
  useEffect(() => () => g.dispose(), [g]);
  const [a, o] = useMemo(() => [new THREE.Vector3(), new THREE.Vector3()], []);
  useFrame(() => {
    const L = b.L(x);
    const buka = lemah ? 0.55 + 0.14 * Math.sin(detak.current * 6.28 + s) : lembut(0.14, 0.3, saat(detak.current)) * (1 - lembut(0.56, 0.72, saat(detak.current)));
    a.set(x, b.y(x) + s * L, 0);
    lipatDaun(g, { a, e: [0, -s], d: [-1, 0], dasar: 0.62 + 0.72 * buka, lengkung: 0.5 * (1 - buka), panjang: lemah ? 0.44 : L * 1.32, lebar: (q) => L * (0.62 - 0.26 * q * q), tebal: 0.034, z: -L * 0.42 }, o);
  });
  return <mesh geometry={g} material={KATUP_M} castShadow receiveShadow frustumCulled={false} raycast={() => null} />;
};
const panahTekan = () => [part(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 12), '#ffffff', { p: [0, 0.1, 0] }), part(new THREE.ConeGeometry(0.085, 0.16, 20), '#ffffff', { p: [0, 0.27, 0] })];
const TEKAN_M = new THREE.MeshPhysicalMaterial({ color: '#ff9a2e', roughness: 0.4, clearcoat: 0.5, emissive: '#c25400', emissiveIntensity: 0.25 });
/** An artery or a vein. `sumbat()` = share of the plaque, `tekanan` = strength of the push against the wall (0 = no arrows). */
export const Pipa: React.FC<{ p: Exclude<PembuluhId, 'kapiler'>; k?: P.Keadaan; detak: Detak; sumbat?: () => number; laju?: number; sel?: number; tekanan?: number; m?: THREE.Material }> = ({ p, k = 'sehat', detak, sumbat, laju = 1, sel = 1, tekanan = 0, m = LUNAK }) => {
  const b = useMemo(() => P.bentuk(p, k), [p, k]);
  const denyut = useRef<number[]>([0]);
  const isiPlak = useRef<number[]>([sumbat?.() ?? 0]);
  const lapis = useRef<THREE.Group>(null);
  const jalan = useRef({ n: 0, dulu: detak.current });
  const kuat = k === 'hipertensi' ? 0.5 : k === 'hipotensi' ? 0.45 : p === 'arteri' ? 1 : 0.15;
  useFrame(() => {
    const n = detak.current;
    denyut.current[0] = kuat * tekanBilik(saat(n));
    isiPlak.current[0] = sumbat?.() ?? 0;
    lapis.current!.visible = isiPlak.current[0] > 0.015;
    // the plaque sits on the wall, so it moves with the pulse
    const kembang = 1 + 0.13 * denyut.current[0];
    lapis.current!.scale.set(1, kembang, kembang);
    // blood goes more slowly past a narrow place
    const d = n - jalan.current.dulu;
    jalan.current.dulu = n;
    if (d > 0 && d < 1) jalan.current.n += (k === 'varises' ? d : alir(n, p === 'arteri' ? 0.75 : 0.9) - alir(n - d, p === 'arteri' ? 0.75 : 0.9)) * laju * (1 - 0.62 * isiPlak.current[0]);
  }, -1);
  const N = Math.round((b.vena ? 58 : 52) * sel);
  const panjang = 2 * P.SETENGAH;
  return (
    <group>
      <Lentuk g={sekali(`pb-${p}-${k === 'aterosklerosis' || k === 'anemia' ? 'sehat' : k}`, P.dinding(p, k))} m={m} kuat={() => denyut.current} />
      <group ref={lapis}>{sumbat && <Lentuk g={sekali('pb-plak', P.plak)} m={PLAK_M} kuat={() => isiPlak.current} />}</group>
      {b.vena && KATUP_X.flatMap((x) => ([1, -1] as const).map((s) => <DaunVena key={`${x}${s}`} x={x} s={s} b={b} lemah={k === 'varises'} detak={detak} />))}
      <Butir n={N} g={selDarah()} m={SEL} warna di={(i, o, c) => {
        const n = jalan.current.n;
        // weak valves let part of the blood fall back
        const maju = k === 'varises' ? n * 0.22 + 0.075 * Math.sin(n * 6.283 + (i % 3) * 0.25) : n * 0.3;
        const u = saat(i * 0.61803 + maju);
        const x = (p === 'arteri' ? 1 : -1) * (u - 0.5) * (panjang - 0.1);
        const s = isiPlak.current[0] * P.gunduk(x);
        const L = b.L(x) * (1 + 0.1 * denyut.current[0]);
        const a = acak(i + 7) * 6.283;
        const r = Math.sqrt(acak(i + 21)) * (L - 0.13) * (1 - 0.74 * s);
        o.position.set(x, b.y(x) + Math.sin(a) * r + 0.16 * s * L * 2, Math.min(0.24, Math.cos(a) * r * 0.9) - 0.04 * s);
        o.rotation.set(0.7 * Math.sin(i * 2.1 + u * 9), 0.9 * Math.sin(i * 1.3 + u * 11), 0);
        o.scale.setScalar(0.115 * (1 - 0.22 * s) * Math.min(1, u * 14, (1 - u) * 14));
        c.copy(b.vena ? BB : MM);
      }} />
      {tekanan > 0 && <Butir n={8} g={G('pb-tekan', panahTekan)} m={TEKAN_M} di={(i, o) => {
        const at = i % 2 ? -1 : 1;
        const x = -0.95 + Math.floor(i / 2) * 0.85;
        const q = tekanan * (0.72 + 0.28 * tekanBilik(saat(detak.current)));
        o.position.set(x, b.y(x) + at * (b.L(x) - 0.36 * q - 0.02), 0.2);
        o.rotation.z = at > 0 ? 0 : Math.PI;
        o.scale.set(0.7 + 0.5 * q, q, 0.7 + 0.5 * q);
      }} />}
    </group>
  );
};
const PLAK_M = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.35, side: THREE.DoubleSide });
/** Capillary: cells pass one by one and give off what the body cells need. */
export const Kapiler: React.FC<{ detak: Detak }> = ({ detak }) => {
  const x0 = (i: number) => P.SEL_TUBUH[(i * 5) % 12];
  const antar = (keluar: boolean, geser: number) => (i: number, o: THREE.Object3D) => {
    const c = x0(i + geser);
    if (Math.abs(c.x) > 1.6) return;
    const u = saat(acak(i + geser) + detak.current * 0.34);
    const k = keluar ? u : 1 - u;
    const e = k * k * (3 - 2 * k);
    const x = c.x + 0.14 * (acak(i + geser + 9) - 0.5);
    const y0 = P.sumbuKapiler(x);
    o.position.set(x + 0.05 * Math.sin(u * 9 + i), y0 + (c.y - y0) * (0.12 + 0.74 * e), 0.14 + 0.12 * Math.sin(e * Math.PI));
    o.scale.setScalar(0.052 * Math.min(1, u * 7, (1 - u) * 7));
  };
  return (
    <group>
      <Diam n="pb-sel-tubuh" b={P.selTubuh} m={LUNAK} />
      <Diam n="pb-kapiler" b={P.kapilerDinding} m={HALUS} />
      <Butir n={8} g={selDarah()} m={SEL} warna di={(i, o, c) => {
        const u = saat(i / 8 + alir(detak.current, 0.35) * 0.07);
        const x = (u - 0.5) * 4.3;
        o.position.set(x, P.sumbuKapiler(x), 0.02);
        o.rotation.set(0.25, 0.75 + 0.2 * Math.sin(i + u * 8), 0);
        o.scale.setScalar(0.2 * Math.min(1, u * 14, (1 - u) * 14));
        c.copy(MM).lerp(C.copy(BB), lembut(0.28, 0.78, u));
      }} />
      <Butir n={16} m={sinar(O2, 1.1)} di={antar(true, 0)} />
      <Butir n={10} m={sinar(GIZI, 1.1)} di={antar(true, 31)} />
      <Butir n={14} m={sinar(CO2, 1.15)} di={antar(false, 60)} />
    </group>
  );
};

/* ------------------------------------------------- a drop of blood under the microscope */
const PLASMA = new THREE.MeshStandardMaterial({ color: '#fff3dc', roughness: 0.7 });
const PUTIH = new THREE.MeshPhysicalMaterial({ color: '#efe6fb', roughness: 0.4, clearcoat: 0.4 });
const INTI = new THREE.MeshPhysicalMaterial({ color: '#8a5fc0', roughness: 0.5 });
const KEPING = new THREE.MeshPhysicalMaterial({ color: '#c79ae0', roughness: 0.5 });
const RAPAT = 104;
/** `sel()` = share of the red cells, 1 = healthy. */
export const Sediaan: React.FC<{ R: number; sel: () => number }> = ({ R, sel }) => {
  const t = useRef(0);
  const kini = useRef(sel());
  useFrame((_, dt) => { const d = Math.min(dt, 0.05); t.current += d; kini.current += (sel() - kini.current) * (1 - Math.exp(-d * 4)); });
  const at = (i: number, o: THREE.Object3D, r0 = 1) => { const a = i * 2.39996 + 0.02 * t.current; const r = Math.sqrt((i + 0.5) / RAPAT) * (R - 0.16) * r0; o.position.set(Math.cos(a) * r + 0.05 * Math.sin(i * 3 + t.current * 0.6), Math.sin(a) * r + 0.05 * Math.cos(i * 2 + t.current * 0.5), 0.05 + 0.1 * acak(i)); };
  // the cells that anaemia takes away are spread over the whole drop
  const urut = useMemo(() => { const l = Array.from({ length: RAPAT }, (_, i) => i).sort((a, b) => acak(a + 300) - acak(b + 300)); const u = new Array<number>(RAPAT); l.forEach((i, n) => (u[i] = n / RAPAT)); return u; }, []);
  const putih = [17, 52, 88];
  return (
    <group>
      <mesh material={PLASMA} receiveShadow position={[0, 0, -0.06]}><circleGeometry args={[R, 72]} /></mesh>
      <Butir n={RAPAT} g={selDarah()} m={SEL} warna bayang di={(i, o, c) => {
        if (putih.includes(i)) return;
        at(i, o);
        o.rotation.set(0.35 * Math.sin(i * 2.1 + t.current * 0.3), 0.4 * Math.sin(i * 1.3 + t.current * 0.25), 0);
        const ada = lembut(0, 0.08, kini.current - urut[i]);
        o.scale.setScalar(0.185 * ada * (0.86 + 0.14 * kini.current) * (0.94 + 0.12 * acak(i + 3)));
        c.copy(MM).lerp(C.set('#f3a39c'), 0.75 * (1 - kini.current));
      }} />
      <Butir n={3} m={PUTIH} bayang di={(i, o) => { at(putih[i], o); o.position.z = 0.1; o.scale.set(0.25, 0.25, 0.16); }} />
      <Butir n={9} m={INTI} di={(i, o) => { at(putih[Math.floor(i / 3)], o); const a = i * 2.1; o.position.x += 0.085 * Math.cos(a); o.position.y += 0.085 * Math.sin(a); o.position.z = 0.19; o.scale.set(0.095, 0.08, 0.075); }} />
      <Butir n={14} m={KEPING} di={(i, o) => { at(i * 7 + 3, o, 0.98); o.position.x += 0.19; o.position.y += 0.12; o.position.z = 0.03; o.scale.set(0.045, 0.035, 0.03); }} />
    </group>
  );
};
