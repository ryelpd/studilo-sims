import React, { useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { V3 } from './model';
import { sinar } from './alat';
import { ketukan } from './kertas';

/* Tap-to-place and drag-to-snap (PRD §2): the child never has to steer in three coordinates. While
   something is carried it moves in a plane that faces the camera and clicks onto the nearest place. */

export interface Tempat { id: string; p: V3 }
export interface Bawaan { id: string; p: THREE.Vector3; ke: string | null }
const [RAY, PL, V, N] = [new THREE.Raycaster(), new THREE.Plane(), new THREE.Vector3(), new THREE.Vector3()];

/** `pulang` is what lies nearest when the thing is taken back to the tray. */
export function useBawa(tempat: Tempat[], pusat: V3, ketuk: (id: string) => void, taruh: (id: string, ke: string | null) => void) {
  const { camera, gl, controls, invalidate } = useThree();
  const bawa = useRef<Bawaan | null>(null);
  const [dekat, setDekat] = useState<string | null>(null);
  const kini = useRef({ tempat, ketuk, taruh });
  kini.current = { tempat, ketuk, taruh };
  const mulai = (e: { stopPropagation: () => void; nativeEvent: PointerEvent }, id: string) => {
    e.stopPropagation();
    if (bawa.current) return;
    const no = e.nativeEvent.pointerId;
    const s = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, geser: false };
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      if (!s.geser && Math.hypot(ev.clientX - s.x, ev.clientY - s.y) < 8) return;
      s.geser = true;
      const r = gl.domElement.getBoundingClientRect();
      const [px, py] = [ev.clientX - r.left, ev.clientY - r.top];
      let ke: Tempat | null = null;
      let d = Math.max(52, r.width * 0.055);
      for (const t of kini.current.tempat) {
        V.set(t.p[0], t.p[1] + 0.55, t.p[2]).project(camera);
        const l = Math.hypot(((V.x + 1) / 2) * r.width - px, ((1 - V.y) / 2) * r.height - py);
        if (l < d) [d, ke] = [l, t];
      }
      RAY.setFromCamera(new THREE.Vector2((px / r.width) * 2 - 1, 1 - (py / r.height) * 2), camera);
      PL.setFromNormalAndCoplanarPoint(camera.getWorldDirection(N), V.set(...pusat));
      const q = ke ? new THREE.Vector3(...ke.p) : (RAY.ray.intersectPlane(PL, new THREE.Vector3()) ?? new THREE.Vector3()).add(new THREE.Vector3(0, -0.55, 0));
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
      else if (b) kini.current.taruh(id, b.ke);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', selesai);
    window.addEventListener('pointercancel', selesai);
  };
  return { mulai, bawa, dekat };
}
export type Bawa = ReturnType<typeof useBawa>;

/** A thing that hops in an arc to wherever it belongs (`ke`), follows the finger while carried, and bobs while chosen. `lewat` pulls the path towards a point, so that it goes around the furniture. */
export const Benda: React.FC<{ id: string; ke: V3; dari?: V3; b: Bawa; pilih?: boolean; lewat?: (a: THREE.Vector3, b: THREE.Vector3) => V3 | null; s?: number; hop?: { current: number }; /** fixed: cannot be picked up */ kaku?: boolean; children: React.ReactNode }> = ({ id, ke, dari, b, pilih, lewat, s = 1, hop, kaku, children }) => {
  const g = useRef<THREE.Group>(null);
  const isi = useRef<THREE.Group>(null);
  const st = useRef({ p: new THREE.Vector3(...(dari ?? ke)), a: new THREE.Vector3(...(dari ?? ke)), c: new THREE.Vector3(), ke: new THREE.Vector3(...(dari ?? ke)), t: 9, lama: 0.5, k: 0, jam: 0, tarik: false });
  const invalidate = useThree((v) => v.invalidate);
  const tujuan = useRef(ke);
  tujuan.current = ke;
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    const o = st.current;
    const w = b.bawa.current;
    let gerak = false;
    let gepeng = 0;
    if (w?.id === id) {
      V.copy(w.p);
      if (!w.ke) V.y += 0.1;
      else V.y += 0.22;
      o.p.lerp(V, 1 - Math.exp(-dt * 20));
      o.tarik = true;
      gerak = o.p.distanceTo(V) > 0.002;
    } else {
      V.set(...tujuan.current);
      if (o.tarik || V.distanceTo(o.ke) > 0.001) {
        o.tarik = false;
        o.a.copy(o.p);
        o.ke.copy(V);
        const d = o.a.distanceTo(V);
        const q = lewat?.(o.a, V);
        if (q) o.c.set(...q);
        else o.c.copy(o.a).lerp(V, 0.5).setY(Math.max(o.a.y, V.y) + 0.5 + d * 0.38);
        o.lama = d < 0.5 ? 0.16 : Math.min(0.72, 0.34 + d * 0.032);
        o.t = 0;
      }
      if (o.t < 9) {
        o.t += dt;
        const u = Math.min(1, o.t / o.lama);
        const e = u * u * (3 - 2 * u) * 0.6 + u * 0.4;
        o.p.copy(o.a).multiplyScalar((1 - e) ** 2).addScaledVector(o.c, 2 * e * (1 - e)).addScaledVector(o.ke, e * e);
        const l = o.t - o.lama;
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
    const h = hop?.current ?? 0;
    g.current!.position.copy(o.p);
    g.current!.position.y += o.k * (0.3 + Math.sin(o.jam * 5) * 0.07) + h * 0.55;
    isi.current!.rotation.y = o.k * Math.sin(o.jam * 2.5) * 0.35;
    isi.current!.scale.set(s * (1 + gepeng * 0.5), s * (1 - gepeng + h * 0.06), s * (1 + gepeng * 0.5));
    if (gerak) invalidate();
  });
  return (
    <group ref={g} position={dari ?? ke}>
      <group ref={isi}>{children}</group>
      {!kaku && <mesh position={[0, 0.62 * s, 0]} onPointerDown={(e) => b.mulai(e, id)} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}>
        <sphereGeometry args={[0.86 * s, 12, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>}
    </group>
  );
};

/** Magnetic place: a ring on the ground that breathes while something can be put there. */
export const Magnet: React.FC<{ p: V3; ajak: boolean; terang: boolean; isi?: boolean; r?: number; warna?: string; onKetuk: () => void }> = ({ p, ajak, terang, isi, r = 0.78, warna = '#3f86d8', onKetuk }) => {
  const m = useRef<THREE.Mesh>(null);
  const d = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  const invalidate = useThree((v) => v.invalidate);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.04);
    const k = terang ? 1.16 : ajak ? 1 + Math.sin(t.current * 5) * 0.05 : 1;
    m.current!.scale.setScalar(k);
    (m.current!.material as THREE.MeshStandardMaterial).opacity = terang || ajak ? 1 : isi ? 0 : 0.6;
    (d.current!.material as THREE.MeshBasicMaterial).opacity = terang ? 0.42 : ajak ? 0.2 : 0;
    if (ajak || terang) invalidate();
  });
  return (
    <group position={p}>
      <mesh ref={m} position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r, 0.035, 10, 56]} />
        <meshStandardMaterial color={warna} roughness={0.5} transparent />
      </mesh>
      <mesh ref={d} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[r, 48]} />
        <meshBasicMaterial color={warna} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      {!isi && (
        <mesh position={[0, 0.5, 0]} {...ketukan(onKetuk)}>
          <cylinderGeometry args={[r * 1.15, r * 1.15, 1.1, 16]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      )}
    </group>
  );
};

/** Slender 3D arrow that grows from a to b and then keeps pointing. */
export const PanahArah: React.FC<{ a: V3; b: V3; warna?: string }> = ({ a, b, warna = '#e8862e' }) => {
  const g = useRef<THREE.Group>(null);
  const q = useRef<THREE.Group>(null);
  const t = useRef(0);
  const invalidate = useThree((v) => v.invalidate);
  const arah = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const L = arah.length();
  const putar = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah.normalize());
  useFrame((_, dt) => {
    const jalan = t.current < 1;
    t.current = Math.min(1, t.current + Math.min(dt, 0.04) / 0.45);
    const k = 1 - (1 - t.current) ** 3;
    const l = Math.max(0.01, (L - 0.36) * k);
    g.current!.scale.set(1, l, 1);
    g.current!.position.y = l / 2;
    q.current!.position.y = l + 0.18;
    if (jalan) invalidate();
  });
  return (
    <group position={a} quaternion={putar}>
      <group ref={g}>
        <mesh material={sinar(warna, 1)}><cylinderGeometry args={[0.06, 0.06, 1, 16]} /></mesh>
      </group>
      <group ref={q}>
        <mesh material={sinar(warna, 1)}><coneGeometry args={[0.19, 0.4, 24]} /></mesh>
      </group>
    </group>
  );
};
