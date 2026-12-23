import React, { useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { KOLOM, NB, NK, sama, type Petak } from '../../math/peta';
import { Cetak, HURUF, tulis } from './adegan';
import { Pita } from './kertas';
import type { Bingkai } from './Ruang';

/* The map on the table: 8 × 6 squares, letters along the near edge, numbers up the left side. */

export const C = 1.6;
const [X0, Z0] = [-NK * C * 0.5 + 0.4, 4.45];
const [LW, LD, LZ] = [14.4, 11.1, -0.02];
/** middle of a square on the table */
export const tengahPetak = ([k, b]: Petak): [number, number] => [X0 + (k + 0.5) * C, Z0 - (b - 0.5) * C];
export const petakDi = (x: number, z: number): Petak | null => { const [k, b] = [Math.floor((x - X0) / C), Math.floor((Z0 - z) / C) + 1]; return k >= 0 && k < NK && b >= 1 && b <= NB ? [k, b] : null; };
export const BINGKAI_PETA: Bingkai = { w: 16.4, h: 9.9, at: [0, 0.2, 0.25], iso: [0, 1, 0.72], lurus: { w: 14.6, h: 5.4, at: [0, 1.7, 0] }, denah: { w: 14.8, h: 11.2, at: [0, 0, 0] } };
/** where the path runs inside a square: beside the building */
export const [JX, JZ] = [0.5, 0.52];

export const LembarPeta: React.FC<{ warna: string; petak?: Petak | null; kuat?: Petak[]; jalur?: Petak[] | null; /** squares that may be chosen now */ ajak?: boolean; onKetuk: (p: Petak) => void }> = ({ warna, petak, kuat = [], jalur, ajak, onKetuk }) => (
  <group>
    <mesh position={[0, 0.02, LZ]} castShadow receiveShadow><boxGeometry args={[LW, 0.04, LD]} /><meshStandardMaterial color="#f4f2ed" roughness={0.95} /></mesh>
    <Cetak w={LW} h={LD} p={142} position={[0, 0.044, LZ]} rotation={[-Math.PI / 2, 0, 0]} deps={[petak?.join(), kuat.join('|'), jalur?.join('|'), ajak, warna]}
      onClick={(e) => { if (e.delta > 7) return; const p = petakDi(e.point.x, e.point.z); if (p) { e.stopPropagation(); onKetuk(p); } }}
      gambar={(g, W, H, P) => {
        const [ox, oz] = [(X0 + LW / 2) * P, (Z0 - LZ + LD / 2) * P];
        const l = C * P;
        const kiri = (k: number) => ox + k * l;
        const atas = (b: number) => oz - b * l;
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, W, H);
        for (let k = 0; k < NK; k++) for (let b = 1; b <= NB; b++) { g.fillStyle = (k + b) % 2 ? '#e8f1df' : '#f3f8ed'; g.fillRect(kiri(k), atas(b), l, l); }
        // the two guides: up from the letter, across from the number
        if (petak) {
          g.fillStyle = 'rgba(63,127,208,0.24)';
          g.fillRect(kiri(petak[0]), atas(petak[1]), l, petak[1] * l);
          g.fillStyle = 'rgba(242,181,45,0.36)';
          g.fillRect(kiri(0), atas(petak[1]), (petak[0] + 1) * l, l);
        }
        for (const p of kuat) { g.fillStyle = warna; g.globalAlpha = 0.5; g.fillRect(kiri(p[0]), atas(p[1]), l, l); g.globalAlpha = 1; }
        g.strokeStyle = '#8fa583';
        g.lineWidth = 0.022 * P;
        for (let k = 0; k <= NK; k++) { g.beginPath(); g.moveTo(kiri(k), atas(NB)); g.lineTo(kiri(k), atas(0)); g.stroke(); }
        for (let b = 0; b <= NB; b++) { g.beginPath(); g.moveTo(kiri(0), atas(b)); g.lineTo(kiri(NK), atas(b)); g.stroke(); }
        if (ajak) { g.setLineDash([0.12 * P, 0.1 * P]); g.strokeStyle = '#3f7fd0'; g.lineWidth = 0.04 * P; for (let k = 0; k < NK; k++) for (let b = 1; b <= NB; b++) g.strokeRect(kiri(k) + 0.1 * P, atas(b) + 0.1 * P, l - 0.2 * P, l - 0.2 * P); g.setLineDash([]); }
        const cap = (t: string, x: number, y: number, on: boolean, c: string) => { if (on) { g.fillStyle = c; g.beginPath(); g.roundRect(x - 0.36 * P, y - 0.32 * P, 0.72 * P, 0.64 * P, 0.14 * P); g.fill(); } tulis(g, t, x, y + 0.02 * P, 0.52 * P, l, on ? (c === '#f2b52d' ? '#222120' : '#ffffff') : '#31302d', 'center', HURUF.biasa); };
        KOLOM.forEach((h, k) => cap(h, kiri(k + 0.5), atas(0) + 0.42 * P, petak?.[0] === k, '#3f7fd0'));
        for (let b = 1; b <= NB; b++) cap(String(b), kiri(0) - 0.44 * P, atas(b - 0.5), petak?.[1] === b, '#f2b52d');
        if (petak) { g.strokeStyle = '#26477d'; g.lineWidth = 0.08 * P; g.strokeRect(kiri(petak[0]), atas(petak[1]), l, l); }
        if (jalur && jalur.length > 1) {
          const t = ([k, b]: Petak): [number, number] => [kiri(k + 0.5) + JX * P, atas(b - 0.5) + JZ * P];
          g.lineJoin = g.lineCap = 'round';
          for (const [c, w] of [['#ffffff', 0.3], ['#e8694f', 0.19]] as const) { g.strokeStyle = c; g.lineWidth = w * P; g.beginPath(); jalur.forEach((p, i) => (i ? g.lineTo(...t(p)) : g.moveTo(...t(p)))); g.stroke(); }
          // the steps of each stretch are counted from 1
          let n = 0;
          for (let i = 1; i < jalur.length; i++) {
            const datar = jalur[i][1] === jalur[i - 1][1];
            const lama = i > 1 && (jalur[i - 1][1] === jalur[i - 2][1]) === datar;
            n = lama ? n + 1 : 1;
            const [x, y] = t(jalur[i]);
            const [px, py] = t(jalur[i - 1]);
            g.fillStyle = datar ? '#3f7fd0' : '#b9791a';
            g.beginPath();
            g.arc((x + px) / 2, (y + py) / 2, 0.21 * P, 0, 7);
            g.fill();
            tulis(g, String(n), (x + px) / 2, (y + py) / 2 + 0.01 * P, 0.29 * P, l, '#ffffff', 'center', HURUF.biasa);
          }
        }
      }} />
    <Pita x={-LW / 2 + 0.1} z={LZ - LD / 2 + 0.12} putar={0.72} />
    <Pita x={LW / 2 - 0.1} z={LZ - LD / 2 + 0.12} putar={-0.72} />
  </group>
);

const [RAY, BIDANG] = [new THREE.Raycaster(), new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
export interface Seretan { id: string; p: THREE.Vector3; petak: Petak | null }
/** Drag a building over the map; it clicks onto the square under the finger. A short touch is a tap. */
export function useSeret(boleh: boolean, onKetuk: (id: string) => void, onTaruh: (id: string, p: Petak) => void) {
  const { camera, gl, controls, invalidate } = useThree();
  const s = useRef<Seretan | null>(null);
  const [di, setDi] = useState<Petak | null>(null);
  const mulai = (e: { stopPropagation: () => void; nativeEvent: PointerEvent }, id: string) => {
    e.stopPropagation();
    if (s.current) return;
    const { pointerId: no, clientX, clientY } = e.nativeEvent;
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    const gerak = (ev: PointerEvent) => {
      if (ev.pointerId !== no || !boleh || (!s.current && Math.hypot(ev.clientX - clientX, ev.clientY - clientY) < 9)) return;
      const r = gl.domElement.getBoundingClientRect();
      RAY.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
      const p = RAY.ray.intersectPlane(BIDANG, new THREE.Vector3());
      if (!p) return;
      const petak = petakDi(p.x, p.z);
      if (petak) p.set(tengahPetak(petak)[0], 0, tengahPetak(petak)[1]);
      s.current = { id, p, petak };
      setDi((q) => (q && petak && sama(q, petak) ? q : petak));
      invalidate();
    };
    const usai = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      for (const [k, f] of [['pointermove', gerak], ['pointerup', usai], ['pointercancel', usai]] as const) window.removeEventListener(k, f);
      if (ctl) ctl.enabled = true;
      const q = s.current;
      s.current = null;
      setDi(null);
      invalidate();
      if (ev.type === 'pointercancel') return;
      if (!q) onKetuk(id);
      else if (q.petak) onTaruh(id, q.petak);
    };
    window.addEventListener('pointermove', gerak);
    window.addEventListener('pointerup', usai);
    window.addEventListener('pointercancel', usai);
  };
  return { mulai, s, di };
}
export type Seret = ReturnType<typeof useSeret>;
