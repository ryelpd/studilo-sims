import React, { useRef } from 'react';
import * as THREE from 'three';
import { Ruas, type Pt } from './dasar';
import { PapanCtx, useKanvas } from './kertas';
import { useKayu } from './Ruang';

/* Parts that several activities share: chips and arrows on the paper, the standing board. */

/** A paper chip lying on the sheet, centred on `at`; the coloured dot belongs to a kind of energy. */
export const Cip: React.FC<{ at: Pt; w: number; h?: number; teks: string; warna?: string; tinta?: string; redup?: boolean; penuh?: boolean; y?: number }> = ({ at, w, h = 0.8, teks, warna, tinta = '#31302d', redup, penuh, y = 0.055 }) => {
  const P = 110;
  const t = useKanvas(
    Math.round(w * P),
    Math.round(h * P),
    (g) => {
      const { width: W, height: H } = g.canvas;
      g.globalAlpha = redup ? 0.45 : 1;
      g.beginPath();
      g.roundRect(4, 4, W - 8, H - 8, H * 0.28);
      g.fillStyle = penuh ? '#26477d' : '#ffffff';
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = penuh ? '#26477d' : (warna ?? '#c9cdd3');
      g.stroke();
      let px = H * 0.5;
      g.font = `700 ${px}px "Google Sans", Arial, sans-serif`;
      const dot = warna ? H * 0.56 : 0;
      const muat = W - H * 0.7 - dot;
      const lebar = g.measureText(teks).width;
      if (lebar > muat) px *= muat / lebar;
      g.font = `700 ${px}px "Google Sans", Arial, sans-serif`;
      const isi = Math.min(lebar, muat) + dot;
      const x = (W - isi) / 2;
      if (warna) {
        g.fillStyle = warna;
        g.beginPath();
        g.arc(x + H * 0.19, H / 2, H * 0.19, 0, 7);
        g.fill();
      }
      g.fillStyle = penuh ? '#ffffff' : tinta;
      g.textBaseline = 'middle';
      g.fillText(teks, x + dot, H / 2 + px * 0.05);
    },
    [teks, warna, tinta, redup, penuh],
  );
  return (
    <mesh position={[at[0], y, -at[1]]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={t} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-3} />
    </mesh>
  );
};
export const Panah: React.FC<{ a: Pt; b: Pt; warna?: string; w?: number }> = ({ a, b, warna = '#6b7280', w = 0.09 }) => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [ux, uy] = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  const s = 0.3;
  const sayap = (k: number): Pt => [b[0] - ux * s - uy * s * 0.62 * k, b[1] - uy * s + ux * s * 0.62 * k];
  return <Ruas r={[[a, b], [b, sayap(1)], [b, sayap(-1)]]} warna={warna} w={w} />;
};

/** A sheet and everything on it, standing upright on the table on a wooden board. */
export const Berdiri: React.FC<{ x?: number; z?: number; w: number; d: number; children: React.ReactNode }> = ({ x = 0, z = 0, w, d, children }) => {
  const g = useRef<THREE.Group>(null);
  const kayu = useKayu(1.2, 0.4);
  return (
    <group ref={g} position={[x, d / 2 + 0.16, z]} rotation={[Math.PI / 2, 0, 0]}>
      <PapanCtx.Provider value={g}>
        <mesh position={[0, -0.1, 0]} castShadow receiveShadow><boxGeometry args={[w + 0.28, 0.2, d + 0.28]} /><meshStandardMaterial map={kayu} color="#f4dfc2" roughness={0.75} /></mesh>
        {[-1, 1].map((k) => <mesh key={k} position={[k * (w / 2 - 0.9), 0.05, d / 2 + 0.02]} castShadow receiveShadow><boxGeometry args={[0.34, 1.9, 0.26]} /><meshStandardMaterial color="#d9b483" roughness={0.75} /></mesh>)}
        {children}
      </PapanCtx.Provider>
    </group>
  );
};
