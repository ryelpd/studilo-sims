import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Diam } from './alat';
import { Ruas, Teks, type Pt } from './dasar';
import { Tanda, useKanvas } from './kertas';
import { batang, bola, kotak, part, silinder } from './model';

/* Used by every track: printed floors, ruler, live number, flags, dust. */

const R90 = Math.PI / 2;

/* ------------------------------------------------- pools of small things */
interface Butir { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; u: number; lama: number; r: number }
const O = new THREE.Object3D();
const BULAT = new THREE.SphereGeometry(1, 14, 10);
export const DEBU = new THREE.MeshStandardMaterial({ color: '#d9d2c6', roughness: 1, transparent: true, opacity: 0.6, depthWrite: false });
export const PERCIK = new THREE.MeshPhysicalMaterial({ color: '#8fc6ee', roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.8, depthWrite: false });
export const acak = (a: number, b: number) => a + Math.random() * (b - a);
/** Dust or drops: `lahir` adds one, `langkah` moves and draws them and tells whether any is left. */
export function useKolam(n: number, besar: (u: number) => number = (u) => (0.35 + 0.9 * u) * (1 - u) ** 0.6) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const k = useMemo<Butir[]>(() => Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, u: 1, lama: 1, r: 0 })), [n]);
  return {
    mesh,
    n,
    lahir(b: Omit<Butir, 'u' | 'g'> & { g?: number }) {
      const i = k.reduce((m, q, j) => (q.u > k[m].u ? j : m), 0);
      k[i] = { g: 0, ...b, u: 0 };
    },
    langkah(dt: number) {
      let ada = false;
      k.forEach((b, i) => {
        if (b.u < 1) {
          b.u = Math.min(1, b.u + dt / b.lama);
          b.vy -= b.g * dt;
          b.x += b.vx * dt;
          b.y = Math.max(0.06, b.y + b.vy * dt);
          b.z += b.vz * dt;
          const s = Math.exp(-dt * 2);
          b.vx *= s;
          b.vz *= s;
          if (!b.g) b.vy *= s;
          ada = true;
        }
        O.position.set(b.x, b.y, b.z);
        O.scale.setScalar(b.u < 1 ? b.r * besar(b.u) : 0);
        O.updateMatrix();
        mesh.current!.setMatrixAt(i, O.matrix);
      });
      mesh.current!.instanceMatrix.needsUpdate = true;
      return ada;
    },
  };
}
export const Kolam: React.FC<{ k: ReturnType<typeof useKolam>; m?: THREE.Material }> = ({ k, m = DEBU }) => <instancedMesh ref={k.mesh} args={[BULAT, m, k.n]} frustumCulled={false} renderOrder={2} />;

/* ------------------------------------------------- floors */
export type Motif = 'es' | 'keramik' | 'aspal' | 'karpet' | 'licin' | 'kasar' | 'basah' | 'karet';
const LICIN: Record<Motif, number> = { es: 0.1, keramik: 0.22, licin: 0.22, basah: 0.28, aspal: 0.95, karpet: 1, kasar: 0.95, karet: 0.9 };
const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
function gambarLantai(g: CanvasRenderingContext2D, m: Motif, P: number) {
  const { width: W, height: H } = g.canvas;
  const r = rng(77);
  const isi = (c: string) => {
    g.fillStyle = c;
    g.fillRect(0, 0, W, H);
  };
  const bintik = (n: number, w: string[], s: number) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = w[i % w.length];
      g.fillRect(r() * W, r() * H, s * (0.6 + r()), s * (0.6 + r()));
    }
  };
  if (m === 'es') {
    const l = g.createLinearGradient(0, 0, W * 0.3, H * 2);
    l.addColorStop(0, '#d9f0fb');
    l.addColorStop(0.5, '#b9e0f4');
    l.addColorStop(1, '#dff3fc');
    isi('#c9e8f7');
    g.fillStyle = l;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) {
      g.strokeStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`;
      g.lineWidth = 1 + r() * 2.5;
      const [x, y, a] = [r() * W, r() * H, r() * 0.9 - 0.45];
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * P * (0.4 + r() * 1.4), y + Math.sin(a) * P * 0.9);
      g.stroke();
    }
  } else if (m === 'keramik' || m === 'licin') {
    isi('#f1ede4');
    const s = H / 2;
    for (let i = 0; i * s < W; i++)
      for (let j = 0; j < 2; j++) {
        g.fillStyle = (i + j) % 2 ? '#e3dccd' : '#f6f2ea';
        g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
      }
  } else if (m === 'aspal' || m === 'basah') {
    isi(m === 'aspal' ? '#80858c' : '#58636f');
    bintik(9000, m === 'aspal' ? ['#969ba1', '#6b7077', '#a7abb0', '#777c83'] : ['#66727f', '#4c5763', '#71808e', '#525e6a'], 3.2);
    g.fillStyle = '#f3f1ea';
    for (let x = 0.4 * P; x < W; x += 1.5 * P) g.fillRect(x, H / 2 - 0.045 * P, 0.8 * P, 0.09 * P);
    if (m === 'basah')
      for (let i = 0; i < 26; i++) {
        g.fillStyle = 'rgba(170,205,232,0.3)';
        g.beginPath();
        g.ellipse(r() * W, r() * H, P * (0.3 + r() * 0.7), P * (0.1 + r() * 0.2), 0, 0, 7);
        g.fill();
      }
  } else if (m === 'karet') {
    isi('#5f8f6e');
    bintik(4000, ['#6a9c79', '#548263'], 3);
  } else {
    const [a, b] = m === 'karpet' ? ['#b8503f', ['#cc6553', '#a24334', '#d5735f', '#943a2c']] as const : ['#b98f62', ['#c9a174', '#a67d51', '#d3ae83', '#96704a']] as const;
    isi(a);
    for (let i = 0; i < 9000; i++) {
      g.strokeStyle = b[i % 4];
      g.lineWidth = 2;
      const [x, y, k] = [r() * W, r() * H, r() * 7];
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(k) * 7, y + Math.sin(k) * 7);
      g.stroke();
    }
    if (m === 'karpet') {
      g.strokeStyle = '#f0d9b5';
      g.lineWidth = 0.08 * P;
      g.strokeRect(0.12 * P, 0.12 * P, W - 0.24 * P, H - 0.24 * P);
    }
  }
}
/** A floor strip printed flat on the sheet, from x0 to x1. */
export const Lantai: React.FC<{ x0: number; x1: number; z: number; d: number; motif: Motif; tebal?: number }> = ({ x0, x1, z, d, motif, tebal = 0.05 }) => {
  const w = x1 - x0;
  const P = Math.min(96, 2000 / w);
  const tex = useKanvas(Math.round(w * P), Math.round(d * P), (g) => gambarLantai(g, motif, P), [motif]);
  const tepi = { es: '#a9d3e8', keramik: '#cfc6b4', licin: '#cfc6b4', aspal: '#686d74', basah: '#4a5560', karpet: '#94402f', kasar: '#96704a', karet: '#4d7a5c' }[motif];
  return (
    <mesh position={[(x0 + x1) / 2, 0.04 + tebal / 2, z]} receiveShadow castShadow>
      <boxGeometry args={[w, tebal, d]} />
      {[0, 1, 3, 4, 5].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} color={tepi} roughness={0.8} />)}
      <meshPhysicalMaterial key={motif} attach="material-2" map={tex} roughness={LICIN[motif]} clearcoat={motif === 'basah' ? 0.3 : LICIN[motif] < 0.3 ? 0.7 : 0} clearcoatRoughness={0.2} envMapIntensity={motif === 'basah' ? 0.22 : LICIN[motif] < 0.3 ? 0.5 : 0.5} />
    </mesh>
  );
};

/* ------------------------------------------------- ruler */
/** Ruler printed on the sheet: `nol` is the x of 0 cm, `cm` the width of one centimetre; y is the page coordinate of its line. */
export const Penggaris: React.FC<{ nol: number; cm: number; y: number; sampai: number; tiap?: number; s?: number }> = ({ nol, cm, y, sampai, tiap = 10, s = 0.42 }) => {
  const n = Math.floor(sampai / tiap);
  return (
    <>
      <Ruas r={[[[nol, y], [nol + sampai * cm, y]], ...Array.from({ length: n * 2 + 1 }, (_, i): [Pt, Pt] => [[nol + (i * tiap * cm) / 2, y], [nol + (i * tiap * cm) / 2, y - (i % 2 ? 0.15 : 0.3)]])]} warna="#45433f" w={0.05} />
      {Array.from({ length: n + 1 }, (_, i) => <Teks key={i} at={[nol + i * tiap * cm, y - 0.66]} s={s}>{i * tiap}</Teks>)}
      <Teks at={[nol + sampai * cm + 0.35, y - 0.66]} s={s * 0.88} rata="kiri" warna="#6b6862">cm</Teks>
    </>
  );
};
/** Ribbon and pointer that follow the thing on the ruler. Give the hook the distance in scene units. */
export function usePita(nol: number) {
  const pita = useRef<THREE.Mesh>(null);
  const ujung = useRef<THREE.Mesh>(null);
  return {
    pita,
    ujung,
    nol,
    set(l: number) {
      const p = pita.current!;
      p.visible = l > 0.02;
      p.scale.x = Math.max(0.0001, l);
      p.position.x = nol + l / 2;
      ujung.current!.position.x = nol + Math.max(0, l);
    },
  };
}
export const PitaUkur: React.FC<{ p: ReturnType<typeof usePita>; y: number; warna: string }> = ({ p, y, warna }) => (
  <>
    <mesh ref={p.pita} position={[p.nol, 0.056, -y - 0.12]} rotation-x={-R90} visible={false}><planeGeometry args={[1, 0.17]} /><meshBasicMaterial color={warna} polygonOffset polygonOffsetFactor={-3} /></mesh>
    <mesh ref={p.ujung} position={[p.nol, 0.09, -y - 0.42]} castShadow><cylinderGeometry args={[0.22, 0.22, 0.07, 3]} /><meshStandardMaterial color={warna} roughness={0.45} /></mesh>
  </>
);

/** A number written above a moving thing; only this tag is drawn again when it changes. */
export const Hidup: React.FC<{ tulis: React.RefObject<(t: string) => void>; at: [number, number, number] }> = ({ tulis, at }) => {
  const [t, set] = useState('');
  tulis.current = set;
  return t ? <Tanda at={at} kuat>{t}</Tanda> : null;
};
export function useTulis() {
  const f = useRef<(t: string) => void>(() => undefined);
  const lama = useRef('');
  return { f, tulis: (t: string) => void (t !== lama.current && f.current((lama.current = t))) };
}

/* ------------------------------------------------- flags */
export const Bendera: React.FC<{ x: number; z: number; teks: string; kini?: boolean; label?: string; warna?: string; /** taller pole, so that flags close together stay readable */ naik?: number }> = ({ x, z, teks, kini, label, warna = '#26477d', naik = 0 }) => {
  const g = useRef<THREE.Group>(null);
  const kain = useRef<THREE.Group>(null);
  const t = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [invalidate]);
  useFrame((_, dt) => {
    const gerak = t.current < 1.8;
    t.current += Math.min(dt, 0.04);
    const u = t.current;
    g.current!.scale.setScalar(Math.max(0.001, 1 - Math.exp(-u * 7) * Math.cos(u * 13)));
    kain.current!.rotation.y = gerak ? Math.exp(-u * 2.2) * 0.9 * Math.sin(u * 9) : 0;
    if (gerak) invalidate();
  });
  const w = Math.max(1.06, teks.length * 0.24 + 0.34);
  return (
    <group position={[x, 0.04, z]}>
      <group ref={g} scale={0.001}>
        <Diam key={naik} n={`bendera-tiang${naik}`} b={() => [part(silinder(0.24, 0.29, 0.12, 28), '#cfa269', { p: [0, 0.06, 0] }), ...batang([0, 0.1, 0], [0, 1.95 + naik, 0], 0.036, '#e2bd8a'), part(bola(16, 12), '#d9403a', { p: [0, 1.98 + naik, 0], s: 0.075 })]} />
        <group ref={kain} position={[0, 1.58 + naik, 0]}>
          <Diam n={`bendera${kini ? warna : 'lama'}${w.toFixed(2)}`} b={() => [part(kotak(w, 0.6, 0.035, 0.015), kini ? warna : '#ffffff', { p: [w / 2 + 0.03, 0, 0] })]} />
          <group position={[w / 2 + 0.03, 0, 0.022]} rotation-x={R90}><Teks at={[0, 0]} s={0.4} y={0.004} maxW={w - 0.2} warna={kini ? '#ffffff' : '#26477d'}>{teks}</Teks></group>
        </group>
      </group>
      {label && kini && <Tanda at={[0.3, 2.55 + naik, 0]} kuat>{label}</Tanda>}
    </group>
  );
};
/** Open wooden toy crate with a blue band; origin on the floor under the middle. */
export const Peti: React.FC<{ w?: number; h?: number; d?: number }> = ({ w = 1.9, h = 1.9, d = 1.7 }) => (
  <Diam n={`peti${w}-${h}-${d}`} b={() => {
    const papan = h / 3;
    const out = [part(kotak(w - 0.1, 0.12, d - 0.1, 0.03), '#b98a55', { p: [0, 0.08, 0] })];
    for (let i = 0; i < 3; i++) {
      const c = i === 1 ? '#3f78bd' : ['#d9ab70', '', '#deb279'][i];
      const y = papan * (i + 0.5);
      for (const k of [-1, 1]) {
        out.push(part(kotak(w, papan - 0.05, 0.11, 0.035), c, { p: [0, y, k * (d / 2 - 0.055)] }));
        out.push(part(kotak(0.11, papan - 0.05, d - 0.12, 0.035), c, { p: [k * (w / 2 - 0.055), y, 0] }));
      }
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(part(kotak(0.16, h, 0.16, 0.03), '#c6955b', { p: [a * (w / 2 - 0.14), h / 2, b * (d / 2 - 0.14)] }));
    return out;
  }} />
);
