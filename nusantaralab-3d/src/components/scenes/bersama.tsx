import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { part, pipa, type V3 } from '../three/model';
import { Diam } from '../three/alat';
import { dekat, useDaya, useLaju } from '../three/gerak';

/* Movement that several scenes share. */

/** Keeps the scene drawing, so that small things can move. */
export const Hidup: React.FC = () => {
  useDaya(true);
  return null;
};
/** Rocks and bobs a little, each with its own rhythm. */
export const Ayun: React.FC<{ at?: V3; ry?: number; s?: number; a?: number; v?: number; naik?: number; fase?: number; children: React.ReactNode }> = ({ at = [0, 0, 0], ry = 0, s = 1, a = 0.04, v = 2, naik = 0, fase = 0, children }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(fase);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05) * v;
    g.current!.rotation.z = a * Math.sin(t.current);
    g.current!.position.y = naik * Math.sin(t.current * 1.3 + 1);
  });
  return <group position={at} rotation-y={ry} scale={s}><group ref={g}>{children}</group></group>;
};
/** Swims or flies round an ellipse, nose first (+x). */
export const Keliling: React.FC<{ at: V3; rx: number; rz: number; v: number; fase?: number; s?: number; naik?: number; children: React.ReactNode }> = ({ at, rx, rz, v, fase = 0, s = 1, naik = 0.1, children }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(fase);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05) * v;
    const [c, q] = [Math.cos(t.current), Math.sin(t.current)];
    g.current!.position.set(at[0] + rx * c, at[1] + naik * Math.sin(t.current * 2.3), at[2] + rz * q);
    g.current!.rotation.y = Math.atan2(-rz * c * v, -rx * q * v);
  });
  return <group ref={g} scale={s}>{children}</group>;
};
/** Steps forward, grows and turns gently while it is the chosen one. */
export const Pilihan3D: React.FC<{ on: boolean; besar?: number; naik?: number; putar?: boolean; children: React.ReactNode }> = ({ on, besar = 1.6, naik = 0.1, putar = true, children }) => {
  const g = useRef<THREE.Group>(null);
  const q = useRef({ k: 0, t: 0 });
  useLaju((dt) => {
    const p = q.current;
    const lama = p.k;
    p.k = dekat(p.k, on ? 1 : 0, dt, 7);
    p.t = on ? p.t + dt : 0;
    // a small hop on the way up
    const lompat = on ? Math.sin(Math.min(1, p.t / 0.55) * Math.PI) * 0.45 : 0;
    g.current!.scale.setScalar(1 + (besar - 1) * p.k);
    g.current!.position.y = naik * p.k + lompat;
    g.current!.rotation.y = putar ? 0.55 * Math.sin(p.t * 0.9) * p.k : 0;
    return on || lama !== p.k;
  }, [on]);
  return <group ref={g}>{children}</group>;
};
/** Arrow in the air from one thing to another, with a bead that runs along it. */
export const Busur: React.FC<{ a: V3; b: V3; warna?: string }> = ({ a, b, warna = '#d98324' }) => {
  const bead = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  const c = useMemo(() => {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const m = p.clone().add(q).multiplyScalar(0.5);
    m.y = Math.max(p.y, q.y) + 0.35 + p.distanceTo(q) * 0.14;
    m.z += 0.35;
    return new THREE.QuadraticBezierCurve3(p, m, q);
  }, [a, b]);
  const n = `busur${a.join()}${b.join()}${warna}`;
  useFrame((_, dt) => {
    t.current = (t.current + Math.min(dt, 0.05) / 1.7) % 1;
    c.getPoint(t.current * 0.95, bead.current!.position);
    bead.current!.scale.setScalar(0.11 * Math.min(1, Math.sin(t.current * Math.PI) * 3));
  });
  return (
    <group>
      <Diam n={n} bayang={false} b={() => {
        const u = c.getPoint(0.93);
        const arah = c.getTangent(0.96);
        const kepala = part(new THREE.ConeGeometry(0.13, 0.32, 18), warna).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah)).translate(u.x, u.y, u.z);
        return [...pipa(Array.from({ length: 13 }, (_, i) => c.getPoint((i / 12) * 0.92).toArray() as V3), () => 0.04, () => warna, 40, 10), kepala];
      }} />
      <mesh ref={bead}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#fff3d0" emissive={warna} emissiveIntensity={0.5} /></mesh>
    </group>
  );
};
