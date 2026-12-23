import React from 'react';
import { Diam } from './alat';
import { kotak, part, pindah, putar, silinder, type Geo } from './model';

/* An architect's things, lying flat so that they never get into the straight views. */

const pensil = (c: string): Geo => [part(silinder(0.11, 0.11, 2.5, 6), c, { r: [0, 0, Math.PI / 2] }), part(putar([[0.11, 0], [0.07, 0.17], [0.03, 0.29], [0.004, 0.36]], 12), (v) => (v.y > 0.24 ? '#31302d' : '#f0d2a4'), { r: [0, 0, -Math.PI / 2], p: [1.25, 0, 0] }), part(silinder(0.116, 0.116, 0.2, 18), '#c8ccd1', { r: [0, 0, Math.PI / 2], p: [-1.3, 0, 0] }), part(silinder(0.11, 0.105, 0.2, 18), '#e58fb0', { r: [0, 0, Math.PI / 2], p: [-1.48, 0, 0] })];
const penggaris = (): Geo => [part(kotak(5.2, 0.05, 0.72, 0.02), '#f6d776'), ...Array.from({ length: 51 }, (_, i) => part(kotak(0.018, 0.012, i % 10 === 0 ? 0.3 : i % 5 === 0 ? 0.22 : 0.14, 0.002), '#5a4a22', { p: [-2.5 + i * 0.1, 0.028, 0.34 - (i % 10 === 0 ? 0.15 : i % 5 === 0 ? 0.11 : 0.07)] }))];
const dadu = (): Geo => [['#3f7fd0', 0, 0, 0.3], ['#f2b52d', 0.86, 0.34, -0.5], ['#e8694f', 0.2, 0.95, 0.1]].map(([c, x, z, r]) => part(kotak(0.7, 0.7, 0.7, 0.05), c as string, { p: [x as number, 0.35, z as number], r: [0, r as number, 0] }));
export const PerabotMeja: React.FC = () => (
  <group>
    <Diam n="kb-pensil" b={() => [...pindah(pensil('#3f9a78'), { p: [0, 0.11, 0] }), ...pindah(pensil('#e8694f'), { p: [0.35, 0.11, 0.42], r: [0, 0.12, 0] })]} position={[9.9, 0, 3.3]} rotation={[0, 1.15, 0]} />
    <Diam n="kb-garis" b={penggaris} position={[-9.9, 0.03, 0.5]} rotation={[0, 1.42, 0]} />
    <Diam n="kb-dadu" b={dadu} position={[9.6, 0, -3.4]} />
  </group>
);
