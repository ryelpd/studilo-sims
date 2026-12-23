import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Diam, sinar } from './alat';
import { batang, bola, gradasi, kotak, lekuk, part, pipa, type Geo, type V3 } from './model';
import { badanKupu, lalat, sayapKupu } from './taman';
import { daunJendela, gundukan, kaca, kusen, pemandangan, potTanah, rel, tirai } from './ruangan';
import { mantul } from './efek';
import type { Jam } from './adegan';

/* Things that live: plants that wilt and recover, the window, wind, flies, butterflies, a glowing ring. */

const acak = (i: number, k = 1) => { const x = Math.sin(i * 39.7 * k + k * 11.3) * 43758.5453; return x - Math.floor(x); };
/* ------------------------------------------------- plants */
const helai = (p: V3, a: number, l: number): THREE.BufferGeometry => part(bola(12, 8), (v) => (v.x < 0 ? '#6cb84c' : '#82cc5c'), { p: [p[0] + Math.sin(a) * l * 0.5, p[1], p[2] + Math.cos(a) * l * 0.5], r: [-0.5, a, 0], s: [l * 0.26, 0.014, l * 0.56] });
const bawahB = (): Geo => [...batang([0, 0, 0], [0, 0.42, 0], 0.026, '#5fa845'), helai([0, 0.16, 0], 0.7, 0.3), helai([0, 0.26, 0], 3.6, 0.3), helai([0, 0.36, 0], 5.4, 0.26)];
const atasB = (): Geo => [...batang([0, 0, 0], [0, 0.4, 0], 0.021, '#5fa845'), helai([0, 0.1, 0], 2.2, 0.27), helai([0, 0.22, 0], 4.9, 0.23)];
const kelopak = (w: string) => (): Geo => [...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return part(bola(14, 8), w, { p: [Math.cos(a) * 0.105, 0.03, Math.sin(a) * 0.105], r: [0, -a, 0.35], s: [0.085, 0.024, 0.058] }); }), part(bola(14, 10), '#ffc93c', { p: [0, 0.045, 0], s: [0.06, 0.045, 0.06] })];
const [LAYU, SEGAR, BUNGA_LAYU, PUTIH] = [new THREE.Color(1.7, 0.86, 0.75), new THREE.Color(1, 1, 1), new THREE.Color('#a5835c'), new THREE.Color('#ffffff')];
/** `k` 0 is withered, 1 is fresh and in bloom; the change always takes its time. */
export const Tanaman: React.FC<{ at: V3; k: () => number; s?: number; pot?: string | null; warna: string; jam: Jam; f?: number }> = ({ at, k, s = 1, pot, warna, jam, f = 0 }) => {
  const g = useRef<THREE.Group>(null);
  const v = useRef(k());
  const [daun, bunga] = useMemo(() => [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.7 }), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.25 })], []);
  useEffect(() => () => { daun.dispose(); bunga.dispose(); }, [daun, bunga]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    v.current += (k() - v.current) * (1 - Math.exp(-dt * 2.6));
    const u = v.current;
    daun.color.copy(LAYU).lerp(SEGAR, u);
    bunga.color.copy(BUNGA_LAYU).lerp(PUTIH, THREE.MathUtils.smoothstep(u, 0.4, 0.9));
    g.current!.children.forEach((c, i) => {
      const goyang = 0.035 * u * Math.sin(jam.current * 1.8 + i * 1.3 + f);
      const l = i ? 1 : 0.3;
      c.rotation.z = THREE.MathUtils.lerp(0.55 + 0.12 * (i % 3), 0.27 * l, u) + goyang;
      const atas = c.children[1];
      atas.rotation.z = THREE.MathUtils.lerp(1.55 + 0.18 * (i % 2), 0.12 * l, u) + goyang;
      const w = atas.children[1];
      w.scale.setScalar(THREE.MathUtils.lerp(0.55, 1.18, THREE.MathUtils.smoothstep(u, 0.45, 1)));
      w.rotation.z = THREE.MathUtils.lerp(0.5, -0.1, u);
    });
  });
  return (
    <group position={at} scale={s}>
      {pot === null ? <Diam n="gundukan" b={gundukan} /> : <Diam n={`pot-${pot}`} b={() => potTanah(pot)} />}
      <group ref={g} position={[0, pot === null ? 0.1 : 0.46, 0]}>
        {Array.from({ length: 6 }, (_, i) => (
          // the stem leans outwards in its own direction
          <group key={i} rotation={[0, i * 1.257 + 0.3, 0, 'YXZ']} position={[0, 0, 0]}>
            <Diam n="tn-bawah" b={bawahB} m={daun} />
            <group position={[0, 0.41, 0]}><Diam n="tn-atas" b={atasB} m={daun} /><group position={[0, 0.4, 0]}><Diam n={`tn-bunga-${warna}`} b={kelopak(warna)} m={bunga} /></group></group>
          </group>
        ))}
      </group>
    </group>
  );
};

/* ------------------------------------------------- window, sunlight, wind */
export const Jendela: React.FC<{ at: V3; w: number; h: number; buka: React.RefObject<number>; warna: string; jam: Jam; /** curtains closed */ gelap?: boolean; /** seen from outside: a room lies behind it */ luar?: boolean; m?: THREE.Material }> = ({ at, w, h, buka, warna, jam, gelap, luar, m }) => {
  const [a, b, c, d] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(() => {
    const u = buka.current;
    const g = 0.03 * u * Math.sin(jam.current * 1.4);
    a.current!.rotation.y = -(1.95 * u + g);
    b.current!.rotation.y = 1.95 * u + g;
    [c, d].forEach((o, i) => { o.current!.scale.x = (gelap ? 1.75 : 1) + 0.07 * u * Math.sin(jam.current * 2 + i); o.current!.rotation.x = -0.07 * u * (1 + Math.sin(jam.current * 1.7 + i)); });
  });
  const l = w / 2;
  return (
    <group position={at}>
      <Diam n={`jd-luar-${w}-${luar}`} b={() => (luar ? [part(kotak(w + 0.1, h + 0.1, 0.02, 0.004), (v) => gradasi('#7a5a44', '#c99f74', v.y / h + 0.5))] : pemandangan(w + 0.1, h + 0.1))} m={m} position={[0, 0, -0.12]} />
      <Diam n={`jd-kusen-${w}`} b={() => kusen(w, h)} m={m} />
      {([[a, -1], [b, 1]] as const).map(([r, s]) => <group key={s} ref={r} position={[(s * w) / 2, 0, 0.05]}><Diam n={`jd-daun-${w}-${s}`} b={() => daunJendela(l, h, -s as 1 | -1)} /><Diam n={`jd-kaca-${w}-${s}`} b={() => kaca(l, h, -s as 1 | -1)} m={KACA_J} bayang={false} /></group>)}
      <Diam n={`jd-rel-${w}`} b={() => rel(w + 1.3)} m={m} position={[0, h / 2 + 0.26, 0.24]} />
      <group ref={c} position={[-w / 2 - 0.55, h / 2 + 0.26, 0.24]}><Diam n={`jd-tirai-${w}-${warna}-1`} b={() => tirai(0.52, h + 0.55, 1, warna)} m={m} /></group>
      <group ref={d} position={[w / 2 + 0.55, h / 2 + 0.26, 0.24]}><Diam n={`jd-tirai-${w}-${warna}--1`} b={() => tirai(0.52, h + 0.55, -1, warna)} m={m} /></group>
    </group>
  );
};
const KACA_J = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.08, transparent: true, opacity: 0.34, depthWrite: false, envMapIntensity: 1.4, clearcoat: 1 });
let PETAK: THREE.Texture | null = null;
/** Light through four panes, with soft edges. */
function petak() {
  if (PETAK) return PETAK;
  const c = document.createElement('canvas');
  [c.width, c.height] = [256, 192];
  const g = c.getContext('2d')!;
  g.filter = 'blur(7px)';
  g.fillStyle = '#ffffff';
  for (const [x, y] of [[38, 28], [134, 28], [38, 100], [134, 100]]) g.fillRect(x, y, 84, 62);
  PETAK = new THREE.CanvasTexture(c);
  return PETAK;
}
/** Sunlight that falls through the window onto the floor, with dust that floats in it. */
export const Cahaya: React.FC<{ dari: V3; w: number; h: number; ke: V3; k: React.RefObject<number> }> = ({ dari, w, h, ke, k }) => {
  const m = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexColors: true, toneMapped: false }), []);
  const l = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffeeb0', transparent: true, opacity: 0, depthWrite: false, map: petak() }), []);
  const g = useMemo(() => {
    const o = new THREE.BufferGeometry();
    const [x, y, z] = dari;
    const A: V3[] = [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]];
    const B: V3[] = [[ke[0] - w * 0.55, ke[1], ke[2] - 0.55], [ke[0] + w * 0.55, ke[1], ke[2] - 0.55], [ke[0] + w * 0.55, ke[1], ke[2] + 0.7], [ke[0] - w * 0.55, ke[1], ke[2] + 0.7]];
    const p: number[] = []; const c: number[] = [];
    const v = (q: V3, i: number) => { p.push(...q); c.push(i, i, i); };
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; v(A[i], 1); v(A[j], 1); v(B[j], 0.12); v(A[i], 1); v(B[j], 0.12); v(B[i], 0.12); }
    o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return o;
  }, []); // eslint-disable-line
  const t = useRef<THREE.Group>(null);
  const jam = useRef(0);
  useFrame((_, dt) => {
    jam.current += Math.min(dt, 0.05);
    m.opacity = 0.075 * k.current;
    l.opacity = 0.6 * k.current;
    t.current!.visible = k.current > 0.3;
    t.current!.children.forEach((q, i) => {
      const u = (acak(i) + jam.current * (0.02 + 0.02 * acak(i, 2))) % 1;
      q.position.set(THREE.MathUtils.lerp(dari[0], ke[0], u) + (acak(i, 3) - 0.5) * w, THREE.MathUtils.lerp(dari[1], ke[1], u) + (acak(i, 4) - 0.4) * h * 0.7 + 0.06 * Math.sin(jam.current + i), THREE.MathUtils.lerp(dari[2], ke[2], u));
      q.scale.setScalar(0.016 * Math.sin(u * Math.PI));
    });
  });
  return (
    <>
      <mesh geometry={g} material={m} renderOrder={3} />
      <mesh material={l} position={[ke[0], ke[1], ke[2] + 0.08]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[w * 1.35, 1.7]} /></mesh>
      <group ref={t}>{Array.from({ length: 12 }, (_, i) => <mesh key={i} material={sinar('#fff6d8', 1.3)}><sphereGeometry args={[1, 8, 6]} /></mesh>)}</group>
    </>
  );
};
const angin = (i: number) => (): Geo => { const p: V3[] = []; for (let u = 0; u <= 1.001; u += 0.05) p.push([u * 1.5, 0.12 * Math.sin(u * 7 + i), 0.1 * Math.cos(u * 6)]); const e = p[p.length - 1]; for (let a = 0.5; a < 5; a += 0.5) p.push([e[0] + Math.sin(a) * 0.17, e[1] + (1 - Math.cos(a)) * 0.15, e[2]]); return pipa(p, (t) => 0.02 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)), () => '#ffffff', 60, 6); };
/** Fresh air: white curls that blow into the room. */
export const Angin: React.FC<{ dari: V3; k: React.RefObject<number>; jam: Jam; n?: number }> = ({ dari, k, jam, n = 3 }) => {
  const g = useRef<THREE.Group>(null);
  const m = useMemo(() => Array.from({ length: n }, () => new THREE.MeshBasicMaterial({ color: '#f4fcff', transparent: true, opacity: 0, depthWrite: false })), [n]);
  useFrame(() => g.current!.children.forEach((c, i) => {
    const u = (((jam.current / 3.6 + i / n) % 1) + 1) % 1;
    c.position.set(dari[0] - 0.9 + u * 1.9, dari[1] + 0.42 - i * 0.4 - u * 0.35, dari[2] + 0.45 + u * 1.5);
    m[i].opacity = 0.85 * k.current * Math.sin(u * Math.PI) ** 1.2;
  }));
  return <group ref={g}>{m.map((q, i) => <Diam key={i} n={`angin-${i}`} b={angin(i)} m={q} bayang={false} scale={0.8} />)}</group>;
};

/* ------------------------------------------------- visitors */
/** Two flies around every place; they fly off when `ada(i)` turns false. */
export const Lalat: React.FC<{ di: V3[]; ada: (i: number) => boolean; s?: number }> = ({ di, ada, s = 1 }) => {
  const g = useRef<THREE.Group>(null);
  const o = useRef({ t: 0, k: di.flatMap((_, i) => [ada(i) ? 0 : 1, ada(i) ? 0 : 1]) });
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    o.current.t += dt;
    const { t, k } = o.current;
    g.current!.children.forEach((c, i) => {
      const p = di[i >> 1];
      k[i] += ((ada(i >> 1) ? 0 : 1) - k[i]) * (1 - Math.exp(-dt * 1.3));
      const w = 1.7 + acak(i) * 1.4;
      const a = t * w * (i % 2 ? 1 : -1) + i * 2.1;
      const pergi = k[i] ** 1.6;
      c.position.set(p[0] + Math.cos(a) * (0.5 + 0.18 * Math.sin(t * 2.3 + i)) * s + pergi * (acak(i, 2) - 0.5) * 9, p[1] + (0.75 + 0.2 * Math.sin(t * 5.1 + i * 1.3)) * s + pergi * 6.5, p[2] + Math.sin(a) * (0.42 + 0.14 * Math.cos(t * 1.9 + i)) * s - pergi * 3);
      c.rotation.set(0, -a + (i % 2 ? 0 : Math.PI), 0.2 * Math.sin(t * 9 + i));
      c.visible = k[i] < 0.96;
    });
  });
  return <group ref={g}>{di.flatMap((_, i) => [0, 1].map((j) => <group key={`${i}${j}`} scale={1.1 * s}><Diam n="lalat" b={lalat} /></group>))}</group>;
};
export const Kupu: React.FC<{ ada: boolean; at: V3; lebar: number; dalam?: number }> = ({ ada, at, lebar, dalam = 1.4 }) => {
  const g = useRef<THREE.Group>(null);
  const o = useRef({ t: 0, k: ada ? 1 : 0 });
  useFrame((_, raw) => {
    const s = o.current;
    const dt = Math.min(raw, 0.05);
    s.t += dt;
    s.k += ((ada ? 1 : 0) - s.k) * (1 - Math.exp(-dt * 1.2));
    g.current!.visible = s.k > 0.02;
    g.current!.children.forEach((c, i) => {
      const a = s.t * (0.42 + i * 0.09) + i * 2.1;
      c.position.set(at[0] + Math.sin(a) * (lebar - i * 0.5), at[1] + i * 0.32 + 0.25 * Math.sin(s.t * 2 + i) + (1 - s.k) * 5, at[2] + Math.cos(a * 1.3) * dalam);
      c.rotation.y = a + Math.PI / 2 + (Math.cos(a) < 0 ? 0.6 : 0);
      const f = 0.25 + 0.95 * Math.abs(Math.sin(s.t * 11 + i));
      c.children[1].rotation.z = f;
      c.children[2].rotation.z = -f;
    });
  });
  return <group ref={g} visible={false}>{['#58b9e0', '#ffb02e', '#ef6a8c'].map((w, i) => <group key={i} scale={1.25}><Diam n="kupu" b={badanKupu} />{[1, -1].map((s) => <group key={s}><group scale={[s, 1, 1]}><Diam n={`sayap-${w}`} b={sayapKupu(w)} /></group></group>)}</group>)}</group>;
};

/* ------------------------------------------------- attention */
/** Glowing ring that breathes: on the floor, or upright in front of a wall. */
export const Cincin: React.FC<{ at: V3; r: [number, number]; tegak?: boolean; warna?: string; jam: Jam; tebal?: number }> = ({ at, r, tegak, warna = '#ffc42e', jam, tebal = 0.05 }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => { t.current += Math.min(dt, 0.05); g.current!.scale.setScalar(Math.max(0.001, mantul(t.current)) * (1 + 0.035 * Math.sin(jam.current * 4))); });
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; const [c, s] = [Math.cos(a), Math.sin(a)]; const e = tegak ? 0.45 : 1; return new THREE.Vector3(Math.sign(c) * Math.abs(c) ** e * r[0], Math.sign(s) * Math.abs(s) ** e * r[1], 0); }), true), 90, tebal, 10, true), [r[0], r[1], tegak, tebal]); // eslint-disable-line
  useEffect(() => () => geo.dispose(), [geo]);
  return <group position={at} rotation={tegak ? [0, 0, 0] : [-Math.PI / 2, 0, 0]}><group ref={g} scale={0.001}><mesh geometry={geo} material={sinar(warna, 1.15)} /></group></group>;
};
/** Drops that fall from a rose to the ground while `k` is on. */
export const Tetes: React.FC<{ dari: () => THREE.Vector3; ke: () => number; k: () => number; /** which way the spout points */ arah?: () => number }> = ({ dari, ke, k, arah }) => {
  const g = useRef<THREE.Group>(null);
  const o = useRef(Array.from({ length: 26 }, (_, i) => ({ t: i / 26, p: new THREE.Vector3(), v: new THREE.Vector3() })));
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    const kuat = k();
    o.current.forEach((q, i) => {
      const c = g.current!.children[i];
      q.t += dt / 0.5;
      if (q.t >= 1) {
        q.t %= 1;
        q.p.copy(dari());
        q.v.set((arah?.() ?? 1) * 0.7 + (acak(i + q.t) - 0.5) * 0.9, 0.4, (acak(i, 2) - 0.5) * 1.0);
        c.visible = kuat > 0.5;
      }
      const s = q.t * 0.5;
      const y = q.p.y + q.v.y * s - 7.5 * s * s;
      c.position.set(q.p.x + q.v.x * s, y, q.p.z + q.v.z * s);
      if (y < ke()) c.visible = false;
    });
  });
  return <group ref={g}>{o.current.map((_, i) => <Diam key={i} n="tetes" b={() => [part(bola(10, 8), '#8fd8f7', { s: [0.03, 0.055, 0.03] })]} bayang={false} visible={false} />)}</group>;
};
export const nyamuk = (): Geo => [part(bola(12, 8), '#4a4650', { s: [0.03, 0.03, 0.11] }), part(bola(10, 8), '#3a3640', { p: [0, 0.01, 0.12], s: 0.034 }), ...batang([0, 0, 0.14], [0, -0.07, 0.24], 0.006, '#3a3640'), ...[-1, 1].flatMap((s) => [part(bola(12, 6), '#dbe9f2', { p: [s * 0.08, 0.05, 0], r: [0, s * 0.7, s * 0.4], s: [0.11, 0.005, 0.032] }), ...[-0.03, 0.02, 0.06].flatMap((z) => lekuk([[s * 0.02, -0.01, z], [s * 0.11, 0.05, z], [s * 0.15, -0.1, z]], 0.005, '#3a3640', 6))])];
