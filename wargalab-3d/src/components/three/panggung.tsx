import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Diam } from './alat';
import { Tokoh, type Jam, type Tempatan } from './adegan';
import { DOF, G, HALUS, type Geo, type V3 } from './model';
import { jalan, rangkaBaru, type Gaya, type Pose, type Rangka } from './orang';
import { AKU_G, G_ORANG, antara, campur, ukuran, type OrangId } from './tokoh';
import { lari, type Laku } from './laku';
import { wargaStore } from '../../store/labStore';
import type { LingkunganId } from '../../math/warga';

/* A little play, written as data: people with one or two ways to behave, things in their hands, things that
   lie here or there. `k` (0 → 1) carries everything from the first way to the second. */

export type Tempat3 = { p: V3; r?: V3; s?: number };
export interface Pegangan {
  n: string;
  b: () => Geo;
  /** `satu`: in one hand; `dua`: between both hands; `tongkat`: a stick through both hands, its end on the floor */
  cara: 'satu' | 'dua' | 'tongkat';
  tangan?: 0 | 1;
  p?: V3;
  r?: V3;
  s?: number;
  /** only in the first (a) or the second (b) way */
  di?: 'a' | 'b';
  /** visible at this moment of the clock */
  ada?: (t: number) => boolean;
}
export interface Laga { x: number; z: number; yaw?: number; laku: Laku; /** walks this path instead: place and turn at time t */ lintas?: (t: number) => { x: number; z: number; yaw: number; laju: number; lari?: boolean }; y?: number; over?: Partial<Pose> }
export interface Pemain { siapa: OrangId | 'aku'; f?: number; a: Laga; b?: Laga; pegang?: Pegangan[]; pakai?: { n: string; b: () => Geo } }
export interface Barang { n: string; b: () => Geo; m?: THREE.Material; a: Tempat3 | null; b2?: Tempat3 | null; /** moves by itself */ gerak?: (t: number, k: number, o: THREE.Object3D) => void; bayang?: boolean }
export interface Lakon { orang: Pemain[]; barang?: Barang[] }

/** Up and down between two places, turning around at the ends. */
export const mondar = (x0: number, x1: number, z: number, laju = 0.9, z1 = z) => (t: number) => {
  const l = Math.hypot(x1 - x0, z1 - z);
  const T = l / laju;
  const P = 2 * T + 1.6;
  const u = ((t % P) + P) % P;
  const arah = Math.atan2(x1 - x0, z1 - z);
  const [pergi, d] = u < T ? [true, u / T] : u < T + 0.8 ? [true, 1] : u < 2 * T + 0.8 ? [false, 1 - (u - T - 0.8) / T] : [false, 0];
  const putar = u < T ? 0 : u < T + 0.8 ? THREE.MathUtils.smoothstep((u - T) / 0.8, 0, 1) : u < 2 * T + 0.8 ? 1 : 1 - THREE.MathUtils.smoothstep((u - 2 * T - 0.8) / 0.8, 0, 1);
  // turns by way of the front, so that the face is seen
  const y = campur(arah, -arah, putar);
  return { x: campur(x0, x1, d), z: campur(z, z1, d), yaw: y, laju: (pergi ? u < T : u > T + 0.8 && u < 2 * T + 0.8) ? laju : 0 };
};
const [V, W, X, Y, Z, M] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
const [QY, QR, E, ATAS] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(0, 1, 0)];

const Genggam: React.FC<{ q: Pegangan; r: Rangka; yaw: React.RefObject<number>; jam: Jam; k?: React.RefObject<number>; f: number }> = ({ q, r, yaw, jam, k, f }) => {
  const g = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const o = g.current!;
    const u = k?.current ?? 0;
    const w = (q.di === 'a' ? 1 - THREE.MathUtils.smoothstep(u, 0.15, 0.45) : q.di === 'b' ? THREE.MathUtils.smoothstep(u, 0.55, 0.85) : 1) * (q.ada && !q.ada(jam.current + f) ? 0 : 1);
    o.visible = w > 0.01;
    if (!o.visible) return;
    QY.setFromAxisAngle(ATAS, yaw.current);
    if (q.cara === 'tongkat') {
      Y.copy(r.tangan[0]).sub(r.tangan[1]).normalize();
      V.copy(r.tangan[1]).addScaledVector(Y, -r.tangan[1].y / Math.max(0.2, Y.y));
      Z.set(0, 0, 1).applyQuaternion(QY);
      X.crossVectors(Y, Z).normalize();
      Z.crossVectors(X, Y);
      o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
      o.position.copy(V);
    } else {
      if (q.cara === 'dua') V.copy(r.tangan[0]).add(r.tangan[1]).multiplyScalar(0.5);
      else V.copy(r.tangan[q.tangan ?? 1]);
      o.position.copy(V).add(W.set(...(q.p ?? [0, 0, 0])).applyQuaternion(QY));
      o.quaternion.copy(QY).multiply(QR.setFromEuler(E.set(...(q.r ?? [0, 0, 0]))));
    }
    o.scale.setScalar(w * (q.s ?? 1));
  });
  return <mesh ref={g} geometry={G(q.n, q.b)} material={HALUS} castShadow receiveShadow />;
};
const laga = (l: Laga, t: number, f: number): Tempatan => {
  if (l.lintas) {
    const w = l.lintas(t + f);
    const j = w.lari ? lari(t + f, 9) : jalan(t + f, 5.4 * Math.min(1.6, w.laju + 0.2));
    const diam = l.laku(t, f);
    return { ...(w.laju > 0 ? { ...j, raut: diam.raut, mata: diam.mata, ...(l.over ?? {}) } : { ...diam, ...(l.over ?? {}) }), x: w.x, z: w.z, yaw: w.yaw };
  }
  return { ...l.laku(t, f), ...(l.over ?? {}), x: l.x, z: l.z, yaw: l.yaw ?? 0 };
};
export const Main: React.FC<{ o: Pemain; jam: Jam; k?: React.RefObject<number>; di: LingkunganId }> = ({ o, jam, k, di }) => {
  const aku = wargaStore.use((s) => s.aku);
  const gaya: Gaya = o.siapa === 'aku' ? AKU_G[aku][di] : G_ORANG[o.siapa];
  const s = ukuran(o.siapa);
  const r = useMemo(() => rangkaBaru(gaya), [gaya]);
  const yaw = useRef(o.a.yaw ?? 0);
  const f = o.f ?? 0;
  return (
    <Tokoh gaya={gaya} s={s} r={r} pakai={o.pakai} gerak={() => {
      const t = jam.current;
      const u = o.b ? (k?.current ?? 0) : 0;
      if (!o.b || u <= 0.001) { const q = laga(o.a, t, f); yaw.current = q.yaw ?? 0; return q; }
      if (u >= 0.999) { const q = laga(o.b, t, f); yaw.current = q.yaw ?? 0; return q; }
      const [a, b] = [laga(o.a, t, f), laga(o.b, t, f)];
      let q: Pose = antara(a, b, u);
      // whoever has to go somewhere walks there
      const jauh = Math.hypot(a.x - b.x, a.z - b.z);
      const di2 = Math.min(1, 5 * u * (1 - u)) * Math.min(1, jauh * 1.6);
      if (di2 > 0.03 && !a.duduk && !b.duduk) q = { ...antara(q, jalan(t, 8), di2), raut: q.raut };
      let dy = (b.yaw ?? 0) - (a.yaw ?? 0);
      dy = ((((dy + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
      yaw.current = (a.yaw ?? 0) + dy * u;
      return { ...q, x: campur(a.x, b.x, u), z: campur(a.z, b.z, u), yaw: yaw.current };
    }}>
      {o.pegang?.map((q, i) => <Genggam key={i} q={q} r={r} yaw={yaw} jam={jam} k={k} f={f} />)}
    </Tokoh>
  );
};
const NOL: V3 = [0, 0, 0];
const Taruhan: React.FC<{ o: Barang; jam: Jam; k?: React.RefObject<number>; i: number }> = ({ o, jam, k, i }) => {
  const g = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = g.current!;
    // things start one after the other
    const u = o.b2 === undefined ? (k?.current ?? 0) : THREE.MathUtils.smoothstep((k?.current ?? 0) * 1.35 - (i % 6) * 0.06, 0, 1);
    const a = o.a ?? { ...o.b2!, s: 0 };
    const b = o.b2 === undefined ? a : o.b2 ?? { ...a, s: 0 };
    const [ra, rb] = [a.r ?? NOL, b.r ?? NOL];
    const jauh = Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]);
    m.position.set(campur(a.p[0], b.p[0], u), campur(a.p[1], b.p[1], u) + Math.sin(u * Math.PI) * Math.min(0.9, jauh * 0.5), campur(a.p[2], b.p[2], u));
    m.rotation.set(campur(ra[0], rb[0], u), campur(ra[1], rb[1], u), campur(ra[2], rb[2], u));
    const s = campur(a.s ?? 1, b.s ?? 1, u);
    m.visible = s > 0.01;
    m.scale.setScalar(Math.max(0.001, s));
    o.gerak?.(jam.current, u, m);
  });
  const bayang = o.bayang ?? true;
  return <mesh ref={g} geometry={G(o.n, o.b)} material={o.m ?? HALUS} castShadow={bayang} receiveShadow />;
};
export const Pentas: React.FC<{ lakon: Lakon; jam: Jam; k?: React.RefObject<number>; di: LingkunganId }> = ({ lakon, jam, k, di }) => (
  <>
    {lakon.barang?.map((o, i) => (o.b2 === undefined && !o.gerak && o.a ? <Diam key={i} n={o.n} b={o.b} m={o.m} position={o.a.p} rotation={o.a.r} scale={o.a.s ?? 1} bayang={o.bayang} /> : <Taruhan key={i} o={o} jam={jam} k={k} i={i} />))}
    {lakon.orang.map((o, i) => <Main key={`${o.siapa}-${i}`} o={o} jam={jam} k={k} di={di} />)}
  </>
);
export { DOF };
