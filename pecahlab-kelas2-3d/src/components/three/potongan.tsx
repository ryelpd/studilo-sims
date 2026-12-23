import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { V3 } from './model';
import { ketukan } from './kertas';
import { ALAS_Y, ModelPisau, RUPA, geoIris, type Rupa } from './makanan';
import { BENDA, type BendaId, type Garis, type Potong } from '../../math/pecahan';

/* A slice that moves, and the knife that makes it. */

const halus = (u: number) => u * u * (3 - 2 * u);
const V = new THREE.Vector3();

/** One slice. `at` is where the middle of the whole would be, so slices with the same `at` fit together again. It turns by `putar` around its own middle. */
export const Irisan: React.FC<{ b: BendaId; p: Potong; at: V3; dari?: V3; putar?: number; rupa?: Rupa; onKetuk?: () => void; onTiba?: () => void }> = ({ b, p, at, dari, putar = 0, rupa = 'padat', onKetuk, onTiba }) => {
  const g = useRef<THREE.Group>(null);
  const isi = useRef<THREE.Group>(null);
  const awal = dari ?? at;
  const st = useRef({ p: new THREE.Vector3(...awal), a: new THREE.Vector3(...awal), ke: new THREE.Vector3(...awal), ra: putar, rk: putar, r: putar, t: 9, lama: 0.3, naik: 0 });
  const kini = useRef({ at, putar, onTiba });
  kini.current = { at, putar, onTiba };
  const invalidate = useThree((v) => v.invalidate);
  const [x, z] = p.pusat;
  useFrame((_, raw) => {
    const o = st.current;
    V.set(...kini.current.at);
    if (V.distanceTo(o.ke) > 1e-4 || kini.current.putar !== o.rk) {
      o.a.copy(o.p);
      o.ke.copy(V);
      o.ra = o.r;
      o.rk = kini.current.putar;
      // how far the slice itself travels, seen from its middle
      const d = o.a.distanceTo(V);
      o.naik = d < 1 ? 0 : 0.8 + d * 0.16;
      o.lama = d < 1 ? 0.34 : Math.min(1.15, 0.62 + d * 0.06);
      o.t = 0;
    }
    if (o.t >= 9) return;
    o.t += Math.min(raw, 0.04);
    const u = Math.min(1, o.t / o.lama);
    if (o.naik) {
      // up first, then across, then softly down
      const e = halus(Math.max(0, Math.min(1, (u - 0.12) / 0.7)));
      const atas = Math.max(o.a.y, o.ke.y) + o.naik;
      o.p.lerpVectors(o.a, o.ke, e);
      o.p.y = u < 0.42 ? o.a.y + (atas - o.a.y) * halus(u / 0.42) : atas + (o.ke.y - atas) * halus((u - 0.42) / 0.58);
      o.r = o.ra + (o.rk - o.ra) * e;
    } else {
      const e = 1 - (1 - u) ** 3;
      o.p.lerpVectors(o.a, o.ke, e);
      o.r = o.ra + (o.rk - o.ra) * e;
    }
    const l = o.t - o.lama;
    const gepeng = o.naik && l > 0 ? Math.exp(-l * 12) * Math.sin(l * 26) * 0.09 : 0;
    g.current!.position.set(o.p.x + x, o.p.y, o.p.z + z);
    g.current!.rotation.y = o.r;
    isi.current!.scale.set(1, 1 - gepeng, 1);
    if (l >= 0 && l - Math.min(raw, 0.04) < 0) kini.current.onTiba?.();
    if (l > 0.45) o.t = 9;
    invalidate();
  });
  const geo = geoIris(b, p.sisi);
  // the finger touches a plain block instead of the finely modelled slice
  const sentuh = useMemo(() => {
    if (!onKetuk) return null;
    const s = new THREE.Shape(p.poly.map(([a, c]) => new THREE.Vector2(a, -c)));
    return new THREE.ExtrudeGeometry(s, { depth: BENDA[b].tinggi + 0.25, bevelEnabled: false }).rotateX(-Math.PI / 2);
  }, [b, p, !onKetuk]); // eslint-disable-line
  useEffect(() => () => sentuh?.dispose(), [sentuh]);
  return (
    <group ref={g} position={[awal[0] + x, awal[1], awal[2] + z]} rotation={[0, putar, 0]}>
      <group ref={isi}>
        <mesh geometry={geo} material={RUPA[rupa]} position={[-x, 0, -z]} castShadow={rupa !== 'hantu'} receiveShadow renderOrder={rupa === 'padat' ? 0 : 2} />
        {sentuh && (
          <mesh geometry={sentuh} position={[-x, 0, -z]} {...ketukan(onKetuk!)}>
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        )}
      </group>
    </group>
  );
};

/** The cuts to show. After "satukan" the slices first slide together (`rapat`), and only then become the whole again. */
export function useRapat(b: BendaId, garis: Garis[]) {
  const [lama, setLama] = useState({ b, garis });
  const turun = lama.b === b && garis.length < lama.garis.length && garis.length === 0;
  const kunci = b + JSON.stringify(garis);
  useEffect(() => {
    if (!turun) return setLama({ b, garis });
    const t = window.setTimeout(() => setLama({ b, garis }), 900);
    return () => clearTimeout(t);
  }, [kunci]); // eslint-disable-line
  return { garis: turun ? lama.garis : garis, rapat: turun };
}

export interface Iris { x: number; z: number; a: number }
/** Where the knife lies when it is not needed: flat on the table behind the board. */
const TIDUR = { x: 0.6, y: 0.1, z: -5.05, ry: Math.PI / 2, rz: Math.PI / 2 };
/**
 * The knife. `siap`: held above this line. `iris`: goes there and cuts, calling `onTembus` when the edge
 * reaches the board. Neither: lies down. It always lifts out of the food before it moves sideways.
 */
export const Pisau: React.FC<{ tinggi: number; siap?: Iris | null; iris?: Iris | null; onTembus: () => void }> = ({ tinggi, siap, iris, onTembus }) => {
  const g = useRef<THREE.Group>(null);
  const invalidate = useThree((v) => v.invalidate);
  const aman = ALAS_Y + tinggi + 0.75;
  const mula = siap ?? null;
  const st = useRef({ x: mula?.x ?? TIDUR.x, y: mula ? aman : TIDUR.y, z: mula?.z ?? TIDUR.z, ry: mula ? -mula.a : TIDUR.ry, rz: mula ? 0 : TIDUR.rz, t: -1, k: '' });
  const kini = useRef({ siap, iris, onTembus, aman });
  kini.current = { siap, iris, onTembus, aman };
  useEffect(() => invalidate(), [siap?.x, siap?.z, iris?.x, iris?.z, iris?.a, !iris, !siap, invalidate]); // eslint-disable-line
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    const o = st.current;
    const { siap: s, iris: c, aman: atas } = kini.current;
    const k = c ? `${c.x},${c.z},${c.a}` : '';
    if (k !== o.k) [o.k, o.t] = [k, -1];
    const ke = c ?? s;
    const [x, z, ry, rz, y] = ke ? [ke.x, ke.z, -ke.a, 0, atas] : [TIDUR.x, TIDUR.z, TIDUR.ry, TIDUR.rz, TIDUR.y];
    let geser = 0;
    let gerak = true;
    if (o.t < 0) {
      const f = 1 - Math.exp(-dt * 11);
      const d = Math.hypot(x - o.x, z - o.z) + Math.abs(ry - o.ry) * 1.5;
      const pindah = d > 0.12;
      const yKe = pindah ? Math.max(atas, y) : y;
      o.y += (yKe - o.y) * (1 - Math.exp(-dt * (pindah ? 15 : 9)));
      const bebas = pindah ? Math.max(0, Math.min(1, (o.y - atas + 0.55) / 0.4)) : 1;
      o.x += (x - o.x) * f * bebas;
      o.z += (z - o.z) * f * bebas;
      o.ry += (ry - o.ry) * f * bebas;
      o.rz += (rz - o.rz) * f * (rz ? (d < 1.5 ? 1 : 0) : 1);
      const sisa = d + Math.abs(o.y - y) + Math.abs(rz - o.rz);
      if (c && sisa < 0.05) {
        Object.assign(o, { x, z, ry, rz, t: 0 });
      } else if (sisa < 0.002) {
        Object.assign(o, { x, z, ry, rz, y });
        gerak = false;
      }
    } else if (o.t < 1) {
      // a small lift, then two strokes down to the board
      const [t0, t1] = [0.16, 0.62];
      const lalu = o.t;
      o.t += dt;
      if (o.t < t0) o.y = atas + 0.22 * Math.sin((o.t / t0) * (Math.PI / 2));
      else {
        const u = Math.min(1, (o.t - t0) / (t1 - t0));
        o.y = atas + 0.22 + (ALAS_Y + 0.01 - atas - 0.22) * (0.35 * u + 0.65 * u * u);
        geser = Math.sin(u * Math.PI * 2) * 0.38 * (1 - u * 0.4);
      }
      if (lalu < t1 && o.t >= t1) {
        kini.current.onTembus();
        o.t = 2;
      }
    }
    g.current!.position.set(o.x + Math.sin(o.ry) * (0.25 + geser), o.y, o.z + Math.cos(o.ry) * (0.25 + geser));
    g.current!.rotation.set(0, o.ry, o.rz, 'YXZ');
    if (gerak) invalidate();
  });
  return <group ref={g}><ModelPisau /></group>;
};

/** Blue sheet of light where the knife will go through. */
export const BidangPotong: React.FC<{ b: BendaId; x: number; z: number; d: number; tengah: boolean }> = ({ b, x, z, d, tengah }) => {
  const h = BENDA[b].tinggi + 0.14;
  const warna = tengah ? '#2fa35c' : '#3f86d8';
  return (
    <group position={[x, ALAS_Y, z]}>
      <mesh position={[0, h / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[d + 0.7, h]} />
        <meshBasicMaterial color={warna} transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      {[-1, 1].map((k) => <mesh key={k} position={[0, 0.012, k * (d / 2 + 0.33)]}><boxGeometry args={[0.07, 0.02, 0.5]} /><meshBasicMaterial color={warna} toneMapped={false} /></mesh>)}
      <mesh position={[0, h, 0]}><boxGeometry args={[0.045, 0.025, d + 0.7]} /><meshBasicMaterial color={warna} toneMapped={false} /></mesh>
    </group>
  );
};
