import React, { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PULAU, type Gugus } from '../../data/pulau';
import { GARIS, WILAYAH, WILAYAH_DARI, titik, type Wilayah } from '../../math/nusantara';
import { Diam } from './alat';
import { Teks } from './dasar';
import { Tanda } from './kertas';
import { pipa, type V3 } from './model';

/* Indonesia as wooden puzzle islands on a blue sea. Land top is at DARAT. */

export const DARAT = 0.3;
const simpan = new Map<Gugus, THREE.BufferGeometry>();
const geo = (g: Gugus) => {
  let x = simpan.get(g);
  if (!x) {
    x = mergeGeometries(PULAU.filter((q) => q.g === g).map(({ p }) => {
      const t: THREE.Vector2[] = [];
      for (let i = 0; i < p.length; i += 2) {
        const [a, b] = titik(p[i] / 100, p[i + 1] / 100);
        t.push(new THREE.Vector2(a, -b));
      }
      const e = new THREE.ExtrudeGeometry(new THREE.Shape(t), { depth: g === 'tetangga' ? 0.03 : 0.17, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 1 });
      e.rotateX(-Math.PI / 2);
      return e;
    }))!;
    simpan.set(g, x);
  }
  return x;
};
const GUGUS = [...new Set(PULAU.map((p) => p.g))];
const NAMA: Array<[string, number, number]> = [['Sumatra', 98.3, -2.6], ['Jawa', 109.6, -9.1], ['Kalimantan', 114, 2.2], ['Sulawesi', 124.3, 2.9], ['Kep. Maluku', 131.6, 2.2], ['Nusa Tenggara', 121.6, -11.4], ['Papua', 136.4, -8.7], ['Bali', 114.2, -9.4]];
const LAUT: Array<[string, number, number]> = [['Samudra Hindia', 101.5, -9.4], ['Laut Jawa', 109.2, -4.9], ['Samudra Pasifik', 135.6, 3.4], ['Laut Banda', 129.0, -5.6]];

const Garis: React.FC<{ id: 'wallace' | 'weber' }> = ({ id }) => {
  const { jalur, warna, nama } = GARIS[id];
  const ujung = titik(...jalur[0]);
  return (
    <>
      <Diam n={`garis-${id}`} b={() => {
        const c = new THREE.CatmullRomCurve3(jalur.map((q) => { const [x, z] = titik(...q); return new THREE.Vector3(x, 0.3, z); }));
        const n = Math.round(c.getLength() / 0.42);
        return Array.from({ length: n }, (_, i) => pipa([0, 0.33, 0.66].map((u) => c.getPointAt(Math.min(1, (i + u) / n)).toArray() as V3), () => 0.05, () => warna, 6, 10)).flat();
      }} />
      <Tanda at={[ujung[0] + (id === 'wallace' ? -1.25 : 1.15), 0.3, ujung[1] - 0.1]} kecil warna={warna}>{nama}</Tanda>
    </>
  );
};
/** `zona`: islands in the colour of their region; `sorot`: the other regions turn pale. */
export const Peta3D: React.FC<{ zona?: boolean; sorot?: Wilayah | 'semua'; garis?: boolean }> = ({ zona, sorot = 'semua', garis }) => {
  const teks = useMemo(() => [...NAMA.map((q) => [...q, true] as const), ...LAUT.map((q) => [...q, false] as const)], []);
  return (
    <group>
      <mesh position={[0, 0.06, -0.05]} receiveShadow><boxGeometry args={[24.3, 0.06, 9.8]} /><meshStandardMaterial color="#b4d8ea" roughness={0.5} /></mesh>
      {GUGUS.map((g) => {
        const w = WILAYAH_DARI[g];
        const pudar = w && sorot !== 'semua' && sorot !== w;
        const c = !w ? '#d5d9d6' : pudar ? '#dfe0d6' : zona ? WILAYAH[w].warna : '#94c774';
        return <mesh key={g} geometry={geo(g)} position={[0, 0.1, 0]} castShadow={!!w} receiveShadow><meshStandardMaterial color={c} roughness={0.75} envMapIntensity={0.7} /></mesh>;
      })}
      {teks.map(([t, a, b, darat]) => { const [x, z] = titik(a, b); return <Teks key={t} at={[x, -z]} y={t === 'Kalimantan' || t === 'Papua' ? DARAT + 0.03 : 0.1} s={darat ? 0.42 : 0.36} warna={darat ? '#2b4a3c' : '#4d83a4'} tangan={!darat}>{t}</Teks>; })}
      {garis && <><Garis id="wallace" /><Garis id="weber" /></>}
    </group>
  );
};

