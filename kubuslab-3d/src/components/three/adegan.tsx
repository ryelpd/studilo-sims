import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useKanvas } from './kertas';

/* Staging: a clock for the scene and printed faces. */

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
