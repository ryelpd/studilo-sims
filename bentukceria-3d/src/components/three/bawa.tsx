import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { V3 } from './model';

/* Tap-to-place and drag-to-snap (PRD §2): the child never has to steer in three coordinates. While
   something is carried it moves in a plane that faces the camera and clicks onto the nearest place. */

export interface Tempat { id: string; p: V3 }
export interface Bawaan { id: string; p: THREE.Vector3; ke: string | null }
const [RAY, PL, V, N] = [new THREE.Raycaster(), new THREE.Plane(), new THREE.Vector3(), new THREE.Vector3()];

/** `pulang` is what lies nearest when the thing is taken back to the tray. */
export function useBawa(tempat: Tempat[], pusat: V3, ketuk: (id: string) => void, taruh: (id: string, ke: string | null, p: THREE.Vector3) => void, /** reach of a place on the screen in px */ jangkau = 52, /** height of a level plane to carry things in, instead of one that faces the camera */ datar?: number, /** z of an upright board on which things are slid about; a thing lies exactly where the finger puts it */ tegak?: number) {
  const { camera, gl, controls, invalidate } = useThree();
  const bawa = useRef<Bawaan | null>(null);
  const [dekat, setDekat] = useState<string | null>(null);
  const kini = useRef({ tempat, ketuk, taruh });
  kini.current = { tempat, ketuk, taruh };
  const mulai = (e: { stopPropagation: () => void; nativeEvent: PointerEvent }, id: string, p0?: THREE.Vector3) => {
    e.stopPropagation();
    if (bawa.current) return;
    const no = e.nativeEvent.pointerId;
    const s = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, geser: false };
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    const sinar = (ev: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      RAY.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
      return RAY.ray.intersectPlane(PL.set(N.set(0, 0, 1), -(tegak ?? 0)), new THREE.Vector3()) ?? new THREE.Vector3(...pusat);
    };
    // on the board the thing keeps its place under the finger; from the tray it comes with its middle
    const pegang = tegak !== undefined && p0 && Math.abs(p0.z - tegak) < 0.9 ? p0.clone().sub(sinar(e.nativeEvent)) : new THREE.Vector3();
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      if (!s.geser && Math.hypot(ev.clientX - s.x, ev.clientY - s.y) < 8) return;
      s.geser = true;
      const r = gl.domElement.getBoundingClientRect();
      const [px, py] = [ev.clientX - r.left, ev.clientY - r.top];
      let ke: Tempat | null = null;
      let d = Math.max(jangkau * (r.width / 1308), r.width * 0.055);
      for (const t of kini.current.tempat) {
        V.set(t.p[0], t.p[1] + (tegak === undefined ? 0.55 : 0), t.p[2]).project(camera);
        const l = Math.hypot(((V.x + 1) / 2) * r.width - px, ((1 - V.y) / 2) * r.height - py);
        if (l < d) [d, ke] = [l, t];
      }
      RAY.setFromCamera(new THREE.Vector2((px / r.width) * 2 - 1, 1 - (py / r.height) * 2), camera);
      if (datar === undefined) PL.setFromNormalAndCoplanarPoint(camera.getWorldDirection(N), V.set(...pusat));
      else PL.set(N.set(0, 1, 0), -datar);
      const q = tegak !== undefined ? (ke ? new THREE.Vector3(...ke.p) : sinar(ev).add(pegang).setZ(tegak)) : datar !== undefined && !ke ? (RAY.ray.intersectPlane(PL, new THREE.Vector3()) ?? new THREE.Vector3(...pusat)) : ke ? new THREE.Vector3(...ke.p) : (RAY.ray.intersectPlane(PL, new THREE.Vector3()) ?? new THREE.Vector3()).add(new THREE.Vector3(0, -0.55, 0));
      q.y = Math.max(0.1, q.y);
      bawa.current = { id, p: q, ke: ke?.id ?? null };
      setDekat(ke?.id ?? null);
      invalidate();
    };
    const selesai = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', selesai);
      window.removeEventListener('pointercancel', selesai);
      if (ctl) ctl.enabled = true;
      const b = bawa.current;
      bawa.current = null;
      setDekat(null);
      invalidate();
      if (ev.type === 'pointercancel') return;
      if (!s.geser) kini.current.ketuk(id);
      else if (b) kini.current.taruh(id, b.ke, b.p);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', selesai);
    window.addEventListener('pointercancel', selesai);
  };
  return { mulai, bawa, dekat, tegak: tegak !== undefined };
}
export type Bawa = ReturnType<typeof useBawa>;

/** A thing that hops in an arc to wherever it belongs (`ke`), follows the finger while carried, and bobs while chosen. `lewat` pulls the path towards a point, so that it goes around the furniture. */
export const Benda: React.FC<{ id: string; ke: V3; dari?: V3; b: Bawa; pilih?: boolean; lewat?: (a: THREE.Vector3, b: THREE.Vector3) => V3 | null; s?: number; /** fixed: cannot be picked up */ kaku?: boolean; /** where the place it goes to has moved to, seen from its resting position (a swinging pan) */ ikut?: () => THREE.Vector3 | null; onTiba?: () => void; onPergi?: () => void; /** touch area as a box, for flat things that lie close together */ kotak?: V3; /** touch area with exactly the shape of the thing: geometry, size, turn, lean */ sasaran?: { g: THREE.BufferGeometry; s: number; r: number; x?: number }; /** touch area: radius and height of its centre */ jari?: number; tinggi?: number;  children: React.ReactNode }> = ({ id, ke, dari, b, pilih, lewat, s = 1, kaku, ikut, onTiba, onPergi, jari = 0.86, tinggi = 0.62, children, kotak, sasaran }) => {
  const g = useRef<THREE.Group>(null);
  const isi = useRef<THREE.Group>(null);
  const st = useRef({ s, p: new THREE.Vector3(...(dari ?? ke)), a: new THREE.Vector3(...(dari ?? ke)), c: new THREE.Vector3(), ke: new THREE.Vector3(...(dari ?? ke)), q: new THREE.Vector3(...(dari ?? ke)), t: 9, tiba: true, lama: 0.5, k: 0, jam: 0, tarik: false });
  const invalidate = useThree((v) => v.invalidate);
  const tujuan = useRef({ ke, ikut, onTiba, onPergi });
  tujuan.current = { ke, ikut, onTiba, onPergi };
  useEffect(() => {
    if (st.current.t >= 9) tujuan.current.onTiba?.();
  }, []);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    const o = st.current;
    const w = b.bawa.current;
    let gerak = false;
    let gepeng = 0;
    const geser = tujuan.current.ikut?.();
    let penuh = 1;
    if (w?.id === id) {
      if (!o.tarik) tujuan.current.onPergi?.();
      V.copy(w.p);
      if (b.tegak) V.z += 0.3;
      else if (!w.ke) V.y += 0.1;
      else V.y += 0.22;
      o.p.lerp(V, 1 - Math.exp(-dt * 20));
      o.tarik = true;
      gerak = o.p.distanceTo(V) > 0.002;
    } else {
      V.set(...tujuan.current.ke);
      if (o.tarik || V.distanceTo(o.ke) > 0.001) {
        if (!o.tarik) tujuan.current.onPergi?.();
        o.tarik = false;
        o.a.copy(o.q);
        o.ke.copy(V);
        const d = o.a.distanceTo(V);
        const q = lewat?.(o.a, V);
        if (q) o.c.set(...q);
        else if (b.tegak && Math.abs(o.a.z - V.z) < 0.7) o.c.copy(o.a).lerp(V, 0.5).setZ(Math.max(o.a.z, V.z) + Math.min(0.6, d * 0.4));
        else o.c.copy(o.a).lerp(V, 0.5).setY(Math.max(o.a.y, V.y) + 0.5 + d * (b.tegak ? 0.16 : 0.38));
        o.lama = d < 0.5 ? 0.16 : Math.min(0.72, 0.34 + d * 0.032);
        o.t = 0;
        o.tiba = false;
      }
      if (o.t < 9) {
        o.t += dt;
        const u = Math.min(1, o.t / o.lama);
        const e = u * u * (3 - 2 * u) * 0.6 + u * 0.4;
        o.p.copy(o.a).multiplyScalar((1 - e) ** 2).addScaledVector(o.c, 2 * e * (1 - e)).addScaledVector(o.ke, e * e);
        const l = o.t - o.lama;
        penuh = e;
        if (u >= 1 && !o.tiba) {
          o.tiba = true;
          tujuan.current.onTiba?.();
        }
        if (l > 0) gepeng = Math.exp(-l * 11) * Math.sin(l * 26) * 0.16;
        if (l > 0.55) {
          o.t = 9;
          gepeng = 0;
        }
        gerak = true;
      }
    }
    // chosen: lifted and swaying gently
    const mau = pilih ? 1 : 0;
    o.k += (mau - o.k) * (1 - Math.exp(-dt * 10));
    if (!pilih && o.k < 0.004) o.k = 0;
    if (o.k > 0) {
      o.jam += dt;
      gerak = true;
    } else o.jam = 0;
    o.q.copy(o.p);
    if (geser && w?.id !== id) o.q.addScaledVector(geser, penuh);
    g.current!.position.copy(o.q);
    g.current!.position.y += o.k * (0.3 + Math.sin(o.jam * 5) * 0.07);
    isi.current!.rotation.y = o.k * Math.sin(o.jam * 2.5) * 0.35;
    o.s += (s - o.s) * (1 - Math.exp(-dt * 11));
    if (Math.abs(s - o.s) < 0.002) o.s = s;
    else gerak = true;
    isi.current!.scale.set(o.s * (1 + gepeng * 0.5), o.s * (1 - gepeng), o.s * (1 + gepeng * 0.5));
    if (gerak) invalidate();
  });
  return (
    <group ref={g} position={dari ?? ke}>
      <group ref={isi}>{children}</group>
      {!kaku && <mesh position={[0, tinggi * s, 0]} {...(sasaran ? { geometry: sasaran.g, scale: sasaran.s, rotation: [sasaran.x ?? 0, 0, sasaran.r] as V3 } : {})} onPointerDown={(e) => b.mulai(e, id, st.current.p)} onClick={(e) => e.stopPropagation()} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}>
        {sasaran ? null : kotak ? <boxGeometry args={kotak} /> : <sphereGeometry args={[jari * s, 12, 10]} />}
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>}
    </group>
  );
};
