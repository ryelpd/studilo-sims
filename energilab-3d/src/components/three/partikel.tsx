import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ENERGI, type Jenis } from '../../math/energi';
import { useUi } from '../../store/uiStore';
import type { V3 } from './model';

/* ============================================================================
 * Energy made visible: small glowing beads, one colour per kind of energy.
 * `Aliran` sends them along a path, `Pancar` lets them stream out of a thing,
 * `Gelombang` draws sound as rings. All are pools without React re-renders.
 * ========================================================================== */

const BUTIR = new THREE.SphereGeometry(1, 12, 9);
const bahan = new Map<string, THREE.MeshBasicMaterial>();
/** Unlit and a little brighter than white paper, so that it glows. */
export function sinar(warna: string, terang = 1.35, o = 1) {
  const k = `${warna}${terang}${o}`;
  let m = bahan.get(k);
  if (!m) bahan.set(k, (m = new THREE.MeshBasicMaterial({ color: new THREE.Color(warna).multiplyScalar(terang), transparent: o < 1, opacity: o, depthWrite: o === 1 })));
  return m;
}
const O = new THREE.Object3D();
const P = new THREE.Vector3();
const NOL = new THREE.Matrix4().makeScale(0, 0, 0);

/** Eased 0…1 switch that starts `tunda` seconds after `on`; keeps drawing while it is not at rest. */
export function useDaya(on: boolean, tunda = 0, laju = 3) {
  const k = useRef(0);
  const t = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    t.current = 0;
    invalidate();
  }, [on, invalidate]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    t.current += dt;
    const ke = on && t.current >= tunda ? 1 : 0;
    k.current += (ke - k.current) * (1 - Math.exp(-dt * laju));
    if (!on && k.current < 0.004) k.current = 0;
    if (on || k.current > 0) invalidate();
  }, -1);
  return k;
}

/** Eases a ref towards a number and keeps drawing while it differs or while `hidup`. */
export function useMenuju(ke: number, laju = 3) {
  const k = useRef(ke);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [ke, invalidate]);
  useFrame((_, dt) => {
    k.current += (ke - k.current) * (1 - Math.exp(-Math.min(dt, 0.05) * laju));
    if (Math.abs(ke - k.current) < 0.002) k.current = ke;
    if (k.current !== ke || ke !== 0) invalidate();
  }, -1);
  return k;
}

export type Daya = React.RefObject<number>;

interface Kolam {
  /** age 0…1 of every bead, −1 = not used */
  u: Float32Array;
  a: Float32Array;
  berikut: number;
  giliran: number;
}
const kolam = (n: number): Kolam => ({ u: new Float32Array(n).fill(-1), a: Float32Array.from({ length: n }, (_, i) => (i * 0.6180339) % 1), berikut: 0, giliran: 0 });
/** Moves the pool on by dt; returns whether anything is still under way. */
function jalankan(k: Kolam, dt: number, lama: number, on: boolean) {
  const n = k.u.length;
  let ada = false;
  for (let i = 0; i < n; i++) {
    if (k.u[i] < 0) continue;
    k.u[i] += dt / lama;
    if (k.u[i] >= 1) k.u[i] = -1;
    else ada = true;
  }
  k.berikut -= dt;
  if (on && k.berikut <= 0) {
    k.berikut += lama / n;
    if (k.berikut < 0) k.berikut = 0;
    if (k.u[k.giliran] < 0) k.u[k.giliran] = 0;
    k.giliran = (k.giliran + 1) % n;
    ada = true;
  }
  return ada || on;
}
const useTunda = (on: boolean, tunda: number) => {
  const t = useRef(0);
  useEffect(() => void (t.current = 0), [on]);
  return (dt: number) => {
    t.current += dt;
    return on && t.current >= tunda;
  };
};

/** Beads that travel along a smooth path. */
export const Aliran: React.FC<{ jalur: V3[]; jenis?: Jenis; warna?: string; on: boolean; tunda?: number; lama?: number; n?: number; r?: number; lebar?: number }> = ({ jalur, jenis, warna, on, tunda = 0, lama = 1.6, n = 18, r = 0.13, lebar = 0.16 }) => {
  const tampil = useUi((s) => s.partikel);
  const m = useRef<THREE.InstancedMesh>(null);
  const k = useMemo(() => kolam(n), [n]);
  const kunci = jalur.flat().map((x) => x.toFixed(2)).join();
  const c = useMemo(() => new THREE.CatmullRomCurve3(jalur.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), [kunci]); // eslint-disable-line
  const boleh = useTunda(on, tunda);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [on, tampil, invalidate]);
  useFrame((_, raw) => {
    if (!m.current) return;
    const dt = Math.min(raw, 0.05);
    const jalan = jalankan(k, dt, lama, boleh(dt));
    for (let i = 0; i < n; i++) {
      const u = k.u[i];
      if (u < 0) {
        m.current.setMatrixAt(i, NOL);
        continue;
      }
      c.getPoint(u, P);
      const f = k.a[i] * Math.PI * 2;
      O.position.set(P.x, P.y + Math.sin(f) * lebar, P.z + Math.cos(f) * lebar);
      O.scale.setScalar(r * Math.min(1, u * 9, (1 - u) * 9) * (0.75 + 0.5 * k.a[i]));
      O.updateMatrix();
      m.current.setMatrixAt(i, O.matrix);
    }
    m.current.instanceMatrix.needsUpdate = true;
    if (jalan || on) invalidate();
  });
  return <instancedMesh ref={m} args={[BUTIR, sinar(warna ?? ENERGI[jenis!].warna), n]} frustumCulled={false} visible={tampil} />;
};

/** Beads that leave a point: `arah` = main direction, `sebar` 0 = one line, 1 = all around. */
export const Pancar: React.FC<{ at?: V3; jenis: Jenis; on: boolean; tunda?: number; arah?: V3; sebar?: number; jauh?: number; n?: number; lama?: number; r?: number; /** where the beads appear, as a part of `jauh` */ mulai?: number }> = ({ at = [0, 0, 0], jenis, on, tunda = 0, mulai = 0.18, arah = [0, 1, 0], sebar = 1, jauh = 2, n = 16, lama = 1.7, r = 0.1 }) => {
  const tampil = useUi((s) => s.partikel);
  const m = useRef<THREE.InstancedMesh>(null);
  const k = useMemo(() => kolam(n), [n]);
  const kunci = `${arah.join()}|${sebar}`;
  const dir = useMemo(() => {
    const d = new THREE.Vector3(...arah).normalize();
    // evenly spread directions (golden angle), mixed with the main one
    return Array.from({ length: n }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / n;
      const q = Math.sqrt(1 - y * y);
      return new THREE.Vector3(Math.cos(i * 2.39996) * q, y, Math.sin(i * 2.39996) * q).multiplyScalar(sebar).add(d.clone().multiplyScalar(1.15 - sebar * 0.7)).normalize();
    });
  }, [kunci, n]); // eslint-disable-line
  // a stride without a common factor with n visits every direction once
  const lompat = useMemo(() => [7, 5, 11, 13, 1].find((q) => n % q !== 0) ?? 1, [n]);
  const boleh = useTunda(on, tunda);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [on, tampil, invalidate]);
  useFrame((_, raw) => {
    if (!m.current) return;
    const dt = Math.min(raw, 0.05);
    const jalan = jalankan(k, dt, lama, boleh(dt));
    for (let i = 0; i < n; i++) {
      const u = k.u[i];
      if (u < 0) {
        m.current.setMatrixAt(i, NOL);
        continue;
      }
      const d = dir[(i * lompat) % n];
      const j = jauh * (mulai + (1 - mulai) * u);
      O.position.set(at[0] + d.x * j, at[1] + d.y * j, at[2] + d.z * j);
      O.scale.setScalar(r * Math.min(1, u * 7) * (1 - u) * 1.35);
      O.updateMatrix();
      m.current.setMatrixAt(i, O.matrix);
    }
    m.current.instanceMatrix.needsUpdate = true;
    if (jalan || on) invalidate();
  });
  return <instancedMesh ref={m} args={[BUTIR, sinar(ENERGI[jenis].warna), n]} frustumCulled={false} visible={tampil} />;
};

const CINCIN = new THREE.TorusGeometry(1, 0.022, 8, 48);
/** Sound: rings that grow and fade away from a point, facing `putar`. */
export const Gelombang: React.FC<{ at?: V3; on: boolean; tunda?: number; putar?: V3; geser?: V3; R?: number; r0?: number; n?: number; lama?: number }> = ({ at = [0, 0, 0], on, tunda = 0, putar = [0, 0, 0], geser = [0, 0, 1.2], R = 1.3, r0 = 0.3, n = 4, lama = 1.5 }) => {
  const tampil = useUi((s) => s.partikel);
  const g = useRef<THREE.Group>(null);
  const k = useMemo(() => kolam(n), [n]);
  const mats = useMemo(() => Array.from({ length: n }, () => new THREE.MeshBasicMaterial({ color: new THREE.Color(ENERGI.bunyi.warna).multiplyScalar(1.25), transparent: true, depthWrite: false })), [n]);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  const boleh = useTunda(on, tunda);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [on, tampil, invalidate]);
  useFrame((_, raw) => {
    if (!g.current) return;
    const dt = Math.min(raw, 0.05);
    const jalan = jalankan(k, dt, lama, boleh(dt));
    g.current.children.forEach((c, i) => {
      const u = k.u[i];
      c.visible = u >= 0;
      if (u < 0) return;
      c.position.set(geser[0] * u, geser[1] * u, geser[2] * u);
      c.scale.setScalar(r0 + (R - r0) * u);
      mats[i].opacity = (1 - u) * 0.95;
    });
    if (jalan || on) invalidate();
  });
  return (
    <group ref={g} position={at} rotation={putar} visible={tampil}>
      {mats.map((m, i) => <mesh key={i} geometry={CINCIN} material={m} visible={false} />)}
    </group>
  );
};

/** Leaves the right effect for a kind of energy that a thing gives out. */
export const Keluar: React.FC<{ jenis: Jenis; on: boolean; at: V3; tunda?: number; jauh?: number; n?: number; r?: number; mulai?: number }> = ({ jenis, on, at, tunda, jauh = 2, n = 16, r, mulai }) =>
  jenis === 'bunyi' ? (
    <Gelombang at={at} on={on} tunda={tunda} R={jauh * 0.75} geser={[0, 0, jauh * 0.6]} />
  ) : (
    <Pancar at={at} jenis={jenis} on={on} tunda={tunda} jauh={jauh} n={n} r={r} mulai={mulai} sebar={jenis === 'panas' ? 0.8 : 1} arah={[0, 0.6, 1]} />
  );
