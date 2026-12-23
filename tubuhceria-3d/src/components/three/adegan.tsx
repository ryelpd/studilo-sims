import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Papan, useKanvas } from './kertas';
import type { BagianId } from '../../math/tubuh';
import { Orang, rangkaBaru, type Gaya, type Pose, type Rangka } from './orang';
import { G, HALUS, type Geo } from './model';

/* Staging: a clock for the scene, people that stand somewhere, things they hold, printed faces. */

export type Jam = React.RefObject<number>;
export function useJam(): Jam {
  const j = useRef(0);
  useFrame((_, dt) => void (j.current += Math.min(dt, 0.05)), -3);
  return j;
}
/** Moves towards `ke` smoothly, drawing until it is there. */
export function useLuncur(ke: number, cepat = 4): React.RefObject<number> {
  const v = useRef(ke);
  const invalidate = useThree((s) => s.invalidate);
  useFrame((_, dt) => {
    if (v.current === ke) return;
    const l = Math.min(dt, 0.05) * cepat;
    v.current = Math.abs(ke - v.current) < 0.002 ? ke : v.current + (ke - v.current) * (1 - Math.exp(-l * 1.4));
    invalidate();
  }, -3);
  return v;
}
/** Somebody of size `s`; the pose may move (`x`, `z` in the units of the scene) and turn. */
export type Tempatan = Pose & { x: number; z: number };
export const Tokoh: React.FC<{ gaya: Gaya; s: number; y?: number; gerak: () => Tempatan; r?: Rangka; /** worn on the back or the body */ pakai?: { n: string; b: () => Geo }; nyala?: () => Partial<Record<BagianId, number>>; potongan?: THREE.Plane[]; /** things in the hands, in the child's own units */ children?: React.ReactNode }> = ({ gaya, s, y = 0, gerak, r, pakai, nyala, potongan, children }) => {
  const sendiri = useMemo(() => rangkaBaru(), []);
  const p = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!p.current) return;
    p.current.matrix.copy((r ?? sendiri).m.badan);
    p.current.matrixWorldNeedsUpdate = true;
  });
  return (
    <group position={[0, y, 0]} scale={s}>
      <Orang gaya={gaya} nyala={nyala} potongan={potongan} r={r ?? sendiri} pose={() => { const { x, z, ...o } = gerak(); const p = o.p ?? [0, 1.09, 0]; return { ...o, p: [x / s + p[0], p[1], z / s + p[2]] }; }} />
      {pakai && <mesh ref={p} geometry={G(pakai.n, pakai.b)} material={HALUS} matrixAutoUpdate={false} castShadow receiveShadow />}
      {children}
    </group>
  );
};
/** World place of a hand of somebody drawn by `Tokoh`. */
export const tanganDi = (r: Rangka, i: 0 | 1, s: number, y: number, out: THREE.Vector3) => out.copy(r.tangan[i]).multiplyScalar(s).setY(r.tangan[i].y * s + y);
/** A thing whose place is worked out anew in every frame, after the people have moved. */
export const Pegang: React.FC<{ n: string; b: () => Geo; m?: THREE.Material; di: (o: THREE.Object3D) => void; bayang?: boolean }> = ({ n, b, m = HALUS, di, bayang = true }) => {
  const g = useRef<THREE.Mesh>(null);
  useFrame(() => di(g.current!));
  return <mesh ref={g} geometry={G(n, b)} material={m} castShadow={bayang} receiveShadow={bayang} />;
};
/** A printed face: words and drawings on something in the scene. */
export const Cetak: React.FC<{ w: number; h: number; p?: number; gambar: (g: CanvasRenderingContext2D, W: number, H: number, P: number) => void; deps: unknown[]; bening?: boolean } & Omit<React.JSX.IntrinsicElements['mesh'], 'ref' | 'args'>> = ({ w, h, p = 150, gambar, deps, bening, ...rest }) => {
  const P = Math.min(p, 2048 / w);
  const tex = useKanvas(Math.round(w * P), Math.round(h * P), (g) => gambar(g, g.canvas.width, g.canvas.height, P), deps);
  return (
    <mesh receiveShadow {...rest}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.16} roughness={0.9} envMapIntensity={0.55} transparent={bening} depthWrite={!bening} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
};
export const HURUF = { tangan: 'Kalam, cursive', biasa: '"Google Sans", Arial, sans-serif' };
/** One line that shrinks when it is too long. */
export function tulis(g: CanvasRenderingContext2D, t: string, x: number, y: number, px: number, max: number, warna: string, rata: CanvasTextAlign = 'center', font = HURUF.tangan) {
  g.font = `700 ${px}px ${font}`;
  const k = Math.min(1, max / (g.measureText(t).width || 1));
  g.font = `700 ${px * k}px ${font}`;
  g.fillStyle = warna;
  g.textAlign = rata;
  g.textBaseline = 'middle';
  g.fillText(t, x, y);
}
/** Invisible body that catches the finger. */
export const Sentuh: React.FC<{ w: number; h: number; d: number } & Omit<React.JSX.IntrinsicElements['mesh'], 'ref' | 'args'>> = ({ w, h, d, ...rest }) => (
  <mesh {...rest}><boxGeometry args={[w, h, d]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
);

/** The sentence card somewhere else than at the edge of the table: smaller, and upright when `tegak`. */
export const PapanDi: React.FC<{ at: [number, number, number]; s: number; w?: number; tegak?: number; judul: string; sorot?: number }> = ({ at, s, w = 11, tegak = 0, judul, sorot }) => (
  <group position={at} rotation={[tegak, 0, 0]} scale={s}><Papan z={0} w={w} judul={judul} sorot={sorot} /></group>
);
/** Lines of at most `max` px in the font that is set. */
export function bungkus(g: CanvasRenderingContext2D, t: string, max: number): string[] {
  const out: string[] = [];
  for (const k of t.split(' ')) {
    const b = out.length ? `${out[out.length - 1]} ${k}` : k;
    if (out.length && g.measureText(b).width <= max) out[out.length - 1] = b;
    else out.push(k);
  }
  return out;
}
/** Text on as many lines as needed, as large as it fits in the box. */
export function tulisMuat(g: CanvasRenderingContext2D, t: string, x: number, y: number, w: number, h: number, px: number, warna: string, font = HURUF.tangan) {
  let b: string[] = [];
  for (; px > 8; px *= 0.94) {
    g.font = `700 ${px}px ${font}`;
    b = bungkus(g, t, w);
    if (b.length * px * 1.14 <= h && b.every((l) => g.measureText(l).width <= w)) break;
  }
  g.fillStyle = warna;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  b.forEach((l, i) => g.fillText(l, x, y + (i - (b.length - 1) / 2) * px * 1.14));
}
