import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { mukaAir, sudutTuang, tinggiAir, type Titik, type Wadah } from '../../math/volume';
import { alir } from '../../math/sfx';

/* ============================================================================
 * Glass and water. Water shapes are the vessels' own inner profiles filled up to
 * the level that the maths gives; while a vessel is poured, its water is cut by
 * a level plane, so it stays horizontal in a tilted glass.
 * ========================================================================== */

const v2 = (p: Titik[]) => p.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
export const KACA = new THREE.MeshPhysicalMaterial({ color: '#eaf5fa', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5, clearcoat: 1 });
export const AIR = new THREE.MeshPhysicalMaterial({ color: '#3a9fe4', roughness: 0.12, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.7 });
const MUKA = new THREE.MeshPhysicalMaterial({ color: '#7cc6f3', roughness: 0.08, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.9 });

/** Outer shell of a vessel of revolution, `t` thick, with a rounded rim. */
export const Dinding: React.FC<{ w: Wadah; t?: number; material?: THREE.Material; bibir?: string }> = ({ w, t = 0.05, material = KACA, bibir }) => {
  const g = useMemo(() => {
    // glass starts at the wall: its flat base is a disc of its own, so the two do not share normals
    const luar = w.p.slice(material === KACA ? 1 : 0).map(([r, y]): Titik => [r ? r + t : 0, y]);
    return new THREE.LatheGeometry(v2([...luar, ...(material === KACA ? [] : ([...w.p].reverse() as Titik[]))]), 56);
  }, [w, t, material]);
  useEffect(() => () => g.dispose(), [g]);
  return (
    <>
      <mesh geometry={g} material={material} castShadow={material !== KACA} receiveShadow={material !== KACA} renderOrder={3} />
      <mesh position={[0, w.H, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={4}>
        <torusGeometry args={[w.R + t / 2, t * 0.62, 10, 56]} />
        <meshPhysicalMaterial color={bibir ?? '#f4fafc'} roughness={0.12} transparent opacity={bibir ? 1 : 0.75} />
      </mesh>
      {material === KACA && (
        <mesh position={[0, 0.02, 0]} renderOrder={1}>
          <cylinderGeometry args={[w.p[1][0] + t, w.p[1][0] + t, 0.06, 48]} />
          <meshStandardMaterial color="#b9d3df" roughness={0.6} transparent opacity={0.22} depthWrite={false} envMapIntensity={0.3} />
        </mesh>
      )}
    </>
  );
};

/** Water standing in an upright vessel; `v` is read every frame. */
export const AirTegak: React.FC<{ w: Wadah; v: React.RefObject<number> }> = ({ w, v }) => {
  const isi = useRef<THREE.Mesh>(null);
  const muka = useRef<THREE.Mesh>(null);
  const last = useRef(-1);
  const susun = () => {
    const vol = v.current;
    if (Math.abs(vol - last.current) < 1e-4 || !isi.current || !muka.current) return;
    last.current = vol;
    const ada = vol > 0.003;
    isi.current.visible = muka.current.visible = ada;
    if (!ada) return;
    const h = tinggiAir(w, vol);
    const p: Titik[] = [];
    let r = w.R;
    for (let i = 0; i < w.p.length; i++) {
      const [ri, yi] = w.p[i];
      if (yi < h || i === 0) p.push([ri * 0.985, yi + 0.055]);
      else {
        const [r0, y0] = w.p[i - 1];
        r = yi === y0 ? ri : r0 + ((ri - r0) * (h - y0)) / (yi - y0);
        break;
      }
    }
    p.push([r * 0.985, h]);
    isi.current.geometry.dispose();
    isi.current.geometry = new THREE.LatheGeometry(v2(p), 48);
    muka.current.position.y = h;
    muka.current.scale.setScalar(r * 0.985);
  };
  useLayoutEffect(() => {
    last.current = -1;
    susun();
  }, [w]); // eslint-disable-line
  useFrame(susun);
  return (
    <>
      <mesh ref={isi} material={AIR} renderOrder={1} />
      <mesh ref={muka} material={MUKA} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <circleGeometry args={[1, 48]} />
      </mesh>
    </>
  );
};

export interface Tuangan {
  /** changes for every pour */
  id: number;
  /** the vessel poured into: x and z of its centre, height and radius of its rim; `arah` = side the mouth turns to */
  ke: { x: number; z: number; rim: number; r: number };
  arah: -1 | 1;
  /** seconds the water runs */
  lama: number;
  /** come from / go back to the table (false: stay in the air between two pours) */
  datang: boolean;
  pulang: boolean;
}
const halus = (t: number) => t * t * (3 - 2 * t);
/**
 * A vessel that stands at `rest`, and on a `tuang` order rises, turns until its water reaches
 * the lip, empties, and goes back. `onAlir(f)` reports the share that has left it.
 */
export const Penuang: React.FC<{
  w: Wadah;
  rest: [number, number, number];
  tuang: Tuangan | null;
  penuh?: boolean;
  /** where the falling water ends (world y) */
  dasar: () => number;
  onAlir: (f: number) => void;
  onHabis?: () => void;
  onSelesai: () => void;
  children: React.ReactNode;
}> = ({ w, rest, tuang, penuh = true, dasar, onAlir, onHabis, onSelesai, children }) => {
  const g = useRef<THREE.Group>(null);
  const isi = useRef<THREE.Mesh>(null);
  const muka = useRef<THREE.Mesh>(null);
  const curah = useRef<THREE.Mesh>(null);
  const run = useRef<{ o: Tuangan; t: number; habis: boolean } | null>(null);
  const { invalidate } = useThree();
  const datar = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);
  const bahan = useMemo(() => {
    const m = AIR.clone();
    m.clippingPlanes = [datar];
    return m;
  }, [datar]);
  useEffect(() => () => bahan.dispose(), [bahan]);
  const penuhGeo = useMemo(() => new THREE.LatheGeometry(v2([...w.p.map(([r, y], i): Titik => [r * 0.97, y + (i < 2 ? 0.05 : 0)]), [0, w.H]]), 48), [w]);
  useEffect(() => () => penuhGeo.dispose(), [penuhGeo]);

  /** Put the vessel at (x, y) turned by a, holding share f of its water. */
  const pasang = (x: number, y: number, a: number, f: number, z = rest[2]) => {
    if (!g.current || !isi.current || !muka.current) return;
    const arah = run.current?.o.arah ?? -1;
    g.current.position.set(x, y, z);
    g.current.rotation.z = -arah * a;
    const ada = f > 0.01;
    isi.current.visible = ada;
    const h = ada ? mukaAir(w, f * w.cap, a) : 0;
    datar.constant = y + h;
    muka.current.visible = ada && a < 0.02;
    muka.current.position.y = h;
  };
  const diam = () => {
    run.current = null;
    pasang(rest[0], rest[1], 0, penuh ? 1 : 0);
    if (curah.current) curah.current.visible = false;
    invalidate();
  };
  useLayoutEffect(() => {
    if (tuang) {
      run.current = { o: tuang, t: 0, habis: false };
      invalidate();
    } else diam();
  }, [tuang?.id, w, rest[0], rest[2], penuh]); // eslint-disable-line

  useFrame((_, raw) => {
    const r = run.current;
    if (!r) return;
    invalidate();
    const { o } = r;
    r.t += Math.min(raw, 0.06);
    const naik = o.datang ? 0.7 : 0;
    const turun = o.pulang ? 0.7 : 0;
    const f = Math.max(0, Math.min(1, (r.t - naik) / o.lama));
    const a = sudutTuang(w, 1 - f);
    // the lip hangs a little inside the rim, high enough for the whole vessel to clear it
    const masuk = Math.min(0.7, o.ke.r * 0.6);
    const lipX = o.ke.x - o.arah * (o.ke.r - masuk);
    const lipY = (q: number) => o.ke.rim + 0.3 + Math.min(masuk / Math.tan(Math.max(0.02, q)), w.H * Math.cos(q));
    /** vessel origin that puts the lip there */
    const di = (q: number): [number, number] => {
      const lx = o.arah * w.R;
      const s = -o.arah * q;
      return [lipX - (lx * Math.cos(s) - w.H * Math.sin(s)), lipY(q) - (lx * Math.sin(s) + w.H * Math.cos(s))];
    };
    /** between the table (0) and the pouring place (1): up first, then across */
    const antar = (k: number, q: number) => {
      const [x, y] = di(q);
      const naikY = halus(Math.min(1, k * 1.7));
      const maju = halus(Math.max(0, (k - 0.3) / 0.7));
      return [rest[0] + (x - rest[0]) * maju, rest[1] + (y - rest[1]) * naikY, rest[2] + (o.ke.z - rest[2]) * maju] as const;
    };
    if (r.t < naik) {
      const k = r.t / naik;
      const q = a * halus(Math.max(0, (k - 0.4) / 0.6));
      const [x, y, z] = antar(k, q);
      pasang(x, y, q, 1, z);
    } else if (f < 1) {
      if (f > 0 && raw && r.t - Math.min(raw, 0.06) <= naik && o.lama > 0.3) alir(o.lama);
      const [x, y] = di(a);
      pasang(x, y, a, 1 - f, o.ke.z);
      onAlir(f);
    } else {
      if (!r.habis) {
        r.habis = true;
        onAlir(1);
        onHabis?.();
      }
      const k = turun ? Math.min(1, (r.t - naik - o.lama) / turun) : 1;
      if (turun) {
        const q = a * (1 - halus(Math.min(1, k / 0.6)));
        const [x, y, z] = antar(1 - k, q);
        pasang(x, y, q, 0, z);
      }
      if (k >= 1 && run.current === r) {
        run.current = null;
        if (curah.current) curah.current.visible = false;
        onSelesai();
        return;
      }
    }
    if (curah.current) {
      const on = f > 0.01 && f < 0.99;
      curah.current.visible = on;
      if (on) {
        const ly = lipY(a);
        const y0 = Math.min(dasar(), ly - 0.05);
        const tebal = Math.min(0.17, 0.05 + 0.028 * Math.cbrt(w.cap / o.lama)) * Math.min(1, (1 - f) * 6);
        curah.current.position.set(lipX + o.arah * 0.03, (ly + y0) / 2, o.ke.z);
        curah.current.scale.set(tebal, ly - y0, tebal);
      }
    }
  });
  return (
    <>
      <group ref={g} position={rest}>
        {children}
        <mesh ref={isi} geometry={penuhGeo} material={bahan} renderOrder={1} />
        <mesh ref={muka} material={MUKA} rotation={[-Math.PI / 2, 0, 0]} scale={w.R * 0.93} renderOrder={2}>
          <circleGeometry args={[1, 40]} />
        </mesh>
      </group>
      <mesh ref={curah} material={AIR} visible={false} renderOrder={2}>
        <cylinderGeometry args={[0.8, 1, 1, 14]} />
      </mesh>
    </>
  );
};
