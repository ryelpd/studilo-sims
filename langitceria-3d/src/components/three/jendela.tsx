import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Diam, sinar } from './alat';
import { bintang } from './efek';
import { DOF, HALUS, G, bola, gradasi, kotak, papan, part, silinder, type Geo } from './model';
import { WAKTU, type Waktu } from '../../math/langit';

/* A window for each part of the day: its own sky behind the glass, its own colour on the sill. */

export const JENDELA = { w: 3.1, h: 2.5 };
const LANGIT: Record<Waktu, [string, string]> = { pagi: ['#ffdf9e', '#8accf2'], siang: ['#d8f1ff', '#3f9fe6'], sore: ['#ffb070', '#7f78b4'], malam: ['#3a4c94', '#111d4a'] };
const BUKIT: Record<Waktu, [string, string]> = { pagi: ['#9ccf76', '#7dbb5d'], siang: ['#86c860', '#69b04b'], sore: ['#a9a357', '#8b8a48'], malam: ['#35508a', '#283f74'] };
const rangka = (): Geo => {
  const { w, h } = JENDELA;
  return [
    ...[-1, 1].map((s) => part(kotak(0.18, h + 0.18, 0.22, 0.05), '#ffffff', { p: [s * (w / 2), h / 2, 0] })), part(kotak(w + 0.36, 0.18, 0.24, 0.05), '#ffffff', { p: [0, h, 0] }), part(kotak(w + 0.3, 0.16, 0.24, 0.05), '#ffffff', { p: [0, 0.05, 0] }),
    part(kotak(0.07, h, 0.1, 0.03), '#ffffff', { p: [0, h / 2, 0] }), part(kotak(w, 0.07, 0.1, 0.03), '#ffffff', { p: [0, h * 0.5, 0] }),
  ];
};
const tirai = (warna: string) => (): Geo => [-1, 1].flatMap((s) => [0, 1, 2].map((i) => part(new THREE.CylinderGeometry(0.085, 0.12, JENDELA.h * 0.94, 14), i % 2 ? warna : gradasi(warna, '#ffffff', 0.25), { p: [s * (JENDELA.w / 2 - 0.16 - i * 0.15), JENDELA.h * 0.5, 0.12 - (i % 2) * 0.05] }))).concat([part(silinder(0.045, 0.045, JENDELA.w + 0.5, 12), '#c98a52', { p: [0, JENDELA.h - 0.04, 0.2], r: [0, 0, Math.PI / 2] })]);
const bukit = (w: Waktu) => (): Geo => [part(bola(30, 16), BUKIT[w][0], { p: [-0.7, -0.1, 0], s: [1.25, 0.62, 0.06] }), part(bola(30, 16), BUKIT[w][1], { p: [0.75, -0.16, 0.04], s: [1.3, 0.58, 0.06] })].map((g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, Math.max(-1.5, Math.min(1.5, p.getX(i))), Math.max(0.08, p.getY(i)), p.getZ(i)); return g; });
const surya = (): Geo => [part(bola(26, 18), '#ffffff', { s: [0.3, 0.3, 0.05] }), ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return part(new THREE.ConeGeometry(0.055, 0.15, 10), '#ffffff', { p: [Math.sin(a) * 0.4, Math.cos(a) * 0.4, 0], r: [0, 0, -a], s: [1, 1, 0.4] }); })];
const sabit = (): Geo => { const p: Array<[number, number]> = []; for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + (i / 16) * Math.PI; p.push([Math.cos(a) * 0.32, Math.sin(a) * 0.32]); } for (let i = 1; i < 16; i++) { const a = Math.PI / 2 - (i / 16) * Math.PI; p.push([Math.cos(a) * 0.13, Math.sin(a) * 0.32]); } return [papan(p, 0.05, 0.012, '#ffffff', {}, true)]; };
const awanKecil = (): Geo => ([[0, 0, 0.17], [0.2, -0.03, 0.13], [-0.2, -0.03, 0.13], [0.08, 0.09, 0.13]] as const).map(([x, y, r]) => part(bola(18, 12), '#ffffff', { p: [x, y, 0], s: [r, r * 0.85, 0.05] }));

export const Jendela: React.FC<{ w: Waktu }> = ({ w }) => {
  const langit = useMemo(() => {
    const g = new THREE.PlaneGeometry(JENDELA.w, JENDELA.h, 1, 12);
    const p = g.attributes.position;
    const [a, b, c] = [new THREE.Color(LANGIT[w][0]), new THREE.Color(LANGIT[w][1]), new THREE.Color()];
    const v = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.copy(a).lerp(b, THREE.MathUtils.smoothstep(p.getY(i) / JENDELA.h + 0.5, 0.15, 0.95)).toArray(v, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(v, 3));
    return g;
  }, [w]);
  const tengah: Partial<Record<Waktu, [number, number]>> = { pagi: [-0.62, 0.86], siang: [0.42, 1.98], sore: [0.66, 0.86] };
  const m = tengah[w];
  return (
    <group>
      <mesh geometry={langit} position={[0, JENDELA.h / 2, -0.1]}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      {m && <mesh geometry={G('j-surya', surya)} material={sinar(w === 'sore' ? '#ff8a3a' : '#ffce3a', 1.15)} position={[m[0], m[1], -0.05]} />}
      {w === 'malam' && <><mesh geometry={G('j-sabit', sabit)} material={sinar('#ffeeb0', 1.12)} position={[0.4, 1.9, -0.05]} rotation={[0, 0, -0.35]} />{[[-0.85, 2.05, 0.09], [-0.4, 1.6, 0.07], [-0.25, 2.2, 0.06], [0.95, 1.45, 0.08], [-1.0, 1.4, 0.06], [0.1, 1.42, 0.05]].map(([x, y, s], i) => <mesh key={i} geometry={G('l-bintang', () => [papan(bintang(5, 1, 0.5), 0.34, 0.12, '#ffffff', {}, true)])} material={sinar('#ffeeb0', 1.12)} position={[x, y, -0.06]} scale={s} />)}</>}
      {(w === 'siang' || w === 'pagi') && <mesh geometry={G('j-awan', awanKecil)} material={sinar('#ffffff', 1)} position={w === 'siang' ? [-0.6, 1.75, -0.05] : [0.6, 1.9, -0.05]} scale={1.2} />}
      <group position={[0, 0, -0.07]}><Diam n={`j-bukit-${w}`} b={bukit(w)} bayang={false}><meshBasicMaterial vertexColors toneMapped={false} /></Diam></group>
      <Diam n="j-rangka" b={rangka} m={HALUS} />
      <Diam n={`j-tirai-${w}`} b={tirai(WAKTU[w].warna)} m={DOF} />
    </group>
  );
};
