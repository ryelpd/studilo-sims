import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { IndraId } from '../../math/indra';
import { Diam, sinar } from './alat';
import { BOLA, bolaMata, hidung, kelopakMata, kilauMata, kornea, lidahBesar, mulut, tangan, telinga, tutupMata } from './organ';

/* The five models with the movement that belongs to them. The origin is their middle. */

export const KULIT_O = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, clearcoat: 0.18, clearcoatRoughness: 0.5, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9d73'), envMapIntensity: 0.8 });
const BASAH = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1 });

const KORNEA = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.02, transparent: true, opacity: 0.13, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, depthWrite: false });
/** `buka` 1 open … 0 closed; `lihat` where it looks, both -1…1. */
export const Mata: React.FC<{ buka: () => number; lihat?: () => [number, number] }> = ({ buka, lihat = () => [0, 0] }) => {
  const [b, a, c] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(() => {
    const u = buka();
    const [x, y] = lihat();
    b.current!.rotation.set(-y * 0.26, x * 0.34, 0);
    // the upper lid follows the gaze, and comes down to the lower one in a blink
    a.current!.rotation.x = THREE.MathUtils.lerp(0.3, -0.5 - y * 0.12, u);
    c.current!.rotation.x = THREE.MathUtils.lerp(0.33, 0.4 - y * 0.05, u);
  });
  return (
    <group>
      <Diam n="or-kelopak" b={kelopakMata} m={KULIT_O} />
      <group position={BOLA.p}>
        <group ref={b}><Diam n="or-bola" b={bolaMata} m={BASAH} bayang={false} /><Diam n="or-kornea" b={kornea} m={KORNEA} bayang={false} /></group>
        <Diam n="or-kilau" b={kilauMata} m={sinar('#ffffff', 1.1)} bayang={false} />
        <group ref={a}><Diam n="or-tutup-a" b={tutupMata(true)} m={KULIT_O} /></group>
        <group ref={c}><Diam n="or-tutup-b" b={tutupMata(false)} m={KULIT_O} /></group>
      </group>
    </group>
  );
};
/** Quick down, slower up, and now and then twice. */
const kedipan = (t: number, tiap: number) => {
  const n = Math.floor(t / tiap);
  const w = t % tiap;
  const satu = (q: number) => (q < 0 || q > 0.3 ? 1 : q < 0.1 ? 1 - THREE.MathUtils.smoothstep(q, 0, 0.1) : THREE.MathUtils.smoothstep(q, 0.12, 0.3));
  return Math.min(satu(w - 0.9), n % 3 === 1 ? satu(w - 1.28) : 1);
};
/** Looks at one point, then jumps to the next, as eyes do. */
const TITIK: Array<[number, number]> = [[0, 0], [-0.75, 0.25], [0.55, 0.35], [0, 0], [0.8, -0.2], [-0.5, -0.3]];
const lirik = (t: number, k: number): [number, number] => {
  const n = Math.floor(t / 1.15);
  const e = THREE.MathUtils.smoothstep(t % 1.15, 0, 0.16);
  const [p, q] = [TITIK[n % 6], TITIK[(n + 1) % 6]];
  return [(p[0] + (q[0] - p[0]) * e) * k, (p[1] + (q[1] - p[1]) * e) * k];
};
/** `k()` 0…1: how strongly it is at work; `t` its own clock. */
export const Organ: React.FC<{ id: IndraId; k?: () => number }> = ({ id, k = () => 0 }) => {
  const g = useRef<THREE.Group>(null);
  const l = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    const [u, q] = [k(), t.current];
    const o = g.current;
    if (!o) return;
    if (id === 'telinga') o.rotation.z = 0.05 * u * Math.sin(q * 13);
    if (id === 'hidung') { const e = Math.max(0, Math.sin(q * 5.2)) * u; o.scale.set(1 + 0.05 * e, 1 - 0.02 * e, 1 + 0.03 * e); }
    if (id === 'lidah') { l.current!.position.z = 0.06 * u * Math.sin(q * 4.2); l.current!.rotation.x = 0.12 * u * Math.sin(q * 4.2); }
    if (id === 'kulit') { o.rotation.z = 0.16 * u * Math.sin(q * 3.2); o.rotation.x = 0.1 * u * Math.sin(q * 3.2 + 1); }
  });
  if (id === 'mata')
    return <Mata buka={() => kedipan(t.current, k() > 0.3 ? 2.6 : 4.1)} lihat={() => lirik(t.current, 0.25 + 0.75 * k())} />;
  return (
    <group ref={g}>
      {id === 'telinga' && <Diam n="or-telinga" b={telinga} m={KULIT_O} />}
      {id === 'hidung' && <Diam n="or-hidung" b={hidung} m={KULIT_O} />}
      {id === 'lidah' && <><Diam n="or-mulut" b={mulut} m={KULIT_O} /><group ref={l}><Diam n="or-lidah" b={lidahBesar} m={BASAH} /></group></>}
      {id === 'kulit' && <group position={[0, -0.75, 0]}><Diam n="or-tangan" b={tangan} m={KULIT_O} /></group>}
    </group>
  );
};
