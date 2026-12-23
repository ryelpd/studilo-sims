import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeElements } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { DATASET, IKON_SURVEI, type IkonId } from '../../math/data';

/* Ink, words and pictures lying on the paper. Plane coordinates have y up on the page: (x, y) lies at (x, ·, −y). */
export type Pt = [number, number];
export type Ruasan = Array<[Pt, Pt]>;

/** Many ink strokes with round ends as one mesh. */
export const Ruas: React.FC<{ r: Ruasan; warna: string; w?: number; y?: number; tumpul?: boolean }> = ({ r, warna, w = 0.06, y = 0.05, tumpul }) => {
  const k = r.map((s) => s.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ')).join('|');
  const g = useMemo(() => {
    const v: number[] = [];
    for (const [a, b] of r) {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, ny] = [(-(b[1] - a[1]) / d) * (w / 2), ((b[0] - a[0]) / d) * (w / 2)];
      const q = [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]];
      for (const i of [0, 1, 2, 0, 2, 3]) v.push(q[i][0], 0, -q[i][1]);
      if (tumpul) continue;
      for (const c of [a, b])
        for (let i = 0; i < 8; i++)
          for (const t of [null, i, i + 1]) v.push(c[0] + (t === null ? 0 : Math.cos((t * Math.PI) / 4) * (w / 2)), 0, -(c[1] + (t === null ? 0 : Math.sin((t * Math.PI) / 4) * (w / 2))));
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    return b;
  }, [k, w, tumpul]); // eslint-disable-line
  useEffect(() => () => g.dispose(), [g]);
  if (!r.length) return null;
  return (
    <mesh geometry={g} position={[0, y, 0]}>
      <meshBasicMaterial color={warna} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
};
export const putus = (a: Pt, b: Pt, s = 0.3): Ruasan => {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / s));
  const di = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return Array.from({ length: n }, (_, i) => [di((i + 0.18) / n), di((i + 0.72) / n)]);
};
export const kotakRuas = (x0: number, y0: number, x1: number, y1: number, p?: number): Ruasan => {
  const s: Ruasan = [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]];
  return p ? s.flatMap(([a, b]) => putus(a, b, p)) : s;
};
/** Diagonal hatching inside a rectangle. */
export function arsir(x0: number, y0: number, x1: number, y1: number, s = 0.26): Ruasan {
  const out: Ruasan = [];
  for (let c = x0 - (y1 - y0) + s; c < x1; c += s) {
    const a: Pt = c < x0 ? [x0, y0 + (x0 - c)] : [c, y0];
    const t = Math.min(x1 - a[0], y1 - a[1]);
    if (t > 0.02) out.push([a, [a[0] + t, a[1] + t]]);
  }
  return out;
}

/* ------------------------------------------------- words */
let ukur: CanvasRenderingContext2D | null = null;
const FONT = { biasa: '"Google Sans", Arial, sans-serif', tangan: 'Kalam, cursive' };
let fontSiap = false;
const PX = 100;
/** Words printed on the paper; `s` is the letter size, `maxW` shrinks long names. */
export const Teks: React.FC<{ at: Pt; s?: number; children: string | number; warna?: string; rata?: 'kiri' | 'tengah' | 'kanan'; tegak?: boolean; maxW?: number; y?: number; tangan?: boolean; tebal?: number }> = ({ at, s = 0.4, children, warna = '#31302d', rata = 'tengah', tegak, maxW, y = 0.056, tangan, tebal = 700 }) => {
  const t = String(children);
  const invalidate = useThree((v) => v.invalidate);
  const [siap, setSiap] = useState(fontSiap);
  useEffect(() => {
    if (fontSiap) return;
    void Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load('700 40px "Google Sans"')])
      .catch(() => undefined)
      .then(() => {
        fontSiap = true;
        setSiap(true);
        invalidate();
      });
  }, [invalidate]);
  const { tex, w, h } = useMemo(() => {
    ukur ??= document.createElement('canvas').getContext('2d')!;
    const font = (px: number) => `${tebal} ${px}px ${tangan ? FONT.tangan : FONT.biasa}`;
    ukur.font = font(s * PX);
    const asli = ukur.measureText(t).width;
    const k = maxW ? Math.min(1, (maxW * PX) / asli) : 1;
    const c = document.createElement('canvas');
    c.width = Math.ceil(asli * k) + 12;
    c.height = Math.ceil(s * k * PX * 1.4);
    const g = c.getContext('2d')!;
    g.font = font(s * k * PX);
    g.fillStyle = warna;
    g.textBaseline = 'middle';
    g.fillText(t, 6, c.height / 2 + s * k * PX * 0.04);
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 16;
    return { tex: tx, w: c.width / PX, h: c.height / PX };
  }, [t, s, warna, maxW, tangan, tebal, siap]);
  useEffect(() => () => tex.dispose(), [tex]);
  const g = rata === 'tengah' ? 0 : rata === 'kiri' ? w / 2 : -w / 2;
  return (
    <mesh position={[at[0] + (tegak ? 0 : g), y, -at[1]]} rotation={[-Math.PI / 2, 0, tegak ? Math.PI / 2 : 0]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-3} />
    </mesh>
  );
};

export const Bidang: React.FC<{ x: number; y: number; w: number; h: number; warna?: string; o?: number; t?: number } & Omit<ThreeElements['mesh'], 'args'>> = ({ x, y, w, h, warna = '#26477d', o = 1, t = 0.045, ...rest }) => (
  <mesh position={[x, t, -y]} rotation={[-Math.PI / 2, 0, 0]} {...rest}>
    <planeGeometry args={[w, h]} />
    <meshBasicMaterial color={warna} transparent={o < 1} opacity={o} depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
  </mesh>
);
const urlIkon = (id: IkonId) => `${import.meta.env.BASE_URL}assets/layers/ikon/${id}.webp`;
for (const id of new Set([...IKON_SURVEI, ...Object.values(DATASET).flatMap((d) => d.kat.map((k) => k.ikon))])) useTexture.preload(urlIkon(id));
/** Generated picture of a category, at most s wide and high. */
export const Ikon: React.FC<{ id: IkonId; at?: Pt; s: number; y?: number; redup?: boolean }> = ({ id, at = [0, 0], s, y = 0.06, redup }) => {
  const t = useTexture(urlIkon(id));
  const im = t.image as { width: number; height: number };
  const k = s / Math.max(im.width, im.height);
  useMemo(() => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
  }, [t]);
  return (
    <mesh position={[at[0], y, -at[1]]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[im.width * k, im.height * k]} />
      <meshBasicMaterial map={t} transparent opacity={redup ? 0.22 : 1} depthWrite={false} polygonOffset polygonOffsetFactor={-3} />
    </mesh>
  );
};
/** Children glide to their place whenever it changes. */
export const Luncur: React.FC<{ x: number; y: number; t?: number; v?: number; children: React.ReactNode }> = ({ x, y, t = 0, v = 9, children }) => {
  const g = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [x, y, t, invalidate]);
  // always the present position: R3F applies this prop again when a sorted list moves its children
  const kini = useRef<[number, number, number]>([x, t, -y]);
  useFrame((_, dt) => {
    const p = g.current?.position;
    if (!p) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * v);
    if (Math.abs(x - p.x) + Math.abs(t - p.y) + Math.abs(-y - p.z) < 0.003) p.set(x, t, -y);
    else {
      p.set(p.x + (x - p.x) * k, p.y + (t - p.y) * k, p.z + (-y - p.z) * k);
      invalidate();
    }
    p.toArray(kini.current);
  });
  return <group ref={g} position={kini.current}>{children}</group>;
};
/** A flat key on the paper with + or −. */
export const Kunci: React.FC<{ at: Pt; tanda: '+' | '−'; onTekan: () => void; mati?: boolean; s?: number; ketukan: (fn: () => void) => object }> = ({ at, tanda, onTekan, mati, s = 0.86, ketukan }) => (
  <group position={[at[0], 0, -at[1]]} {...(mati ? {} : ketukan(onTekan))}>
    <mesh position={[0, 0.1, 0]} castShadow={!mati}>
      <boxGeometry args={[s, 0.12, s]} />
      <meshStandardMaterial color={mati ? '#efeeec' : '#e9eff8'} roughness={0.7} />
    </mesh>
    <Ruas r={tanda === '+' ? [[[-0.17, 0], [0.17, 0]], [[0, -0.17], [0, 0.17]]] : [[[-0.17, 0], [0.17, 0]]]} warna={mati ? '#cbc8c3' : '#26477d'} w={0.08} y={0.17} />
  </group>
);
