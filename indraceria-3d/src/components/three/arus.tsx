import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { IndraId, SubjekId } from '../../math/indra';
import { Diam, sinar } from './alat';
import { muka } from './anakModel';
import type { Rangka } from './orang';
import { DOF, G, HALUS, cincin, kotak, part, type Geo, type V3 } from './model';
import { bulu, hangatIkal, kelopakAroma, kristal, nada, pasir, tetesRasa } from './organ';

/* What travels from a thing to a sense: light, sound waves, scent, taste, and what the skin feels. */

export type Jenis = 'cahaya' | 'bunyi' | 'aroma' | 'manis' | 'asam' | 'asin' | 'pahit' | 'tawar' | 'gurih' | 'dingin' | 'hangat' | 'lembut' | 'kasar' | 'halus' | 'basah';
const PELANGI = ['#ff5a4d', '#ffb02e', '#ffe14d', '#57d06a', '#4aa8ff', '#a374ff'];
const kilat = (): Geo => [part(kotak(0.5, 0.5, 0.12, 0.06), '#ffffff', { r: [0, 0, Math.PI / 4], s: [0.62, 1, 1] }), part(kotak(0.5, 0.5, 0.12, 0.06), '#ffffff', { r: [0, 0, Math.PI / 4], s: [1, 0.62, 1] })];
const BENTUK: Record<Exclude<Jenis, 'cahaya' | 'bunyi'>, { b: () => Geo; s: number; m: THREE.Material; putar?: number }> = {
  aroma: { b: kelopakAroma, s: 0.24, m: HALUS, putar: 1.6 },
  manis: { b: tetesRasa('#ff7fae'), s: 0.26, m: HALUS }, asam: { b: tetesRasa('#ffd52e'), s: 0.26, m: HALUS }, asin: { b: tetesRasa('#e9f1f8'), s: 0.26, m: HALUS }, pahit: { b: tetesRasa('#8a5530'), s: 0.26, m: HALUS }, tawar: { b: tetesRasa('#8fd3f4'), s: 0.26, m: HALUS }, gurih: { b: tetesRasa('#ff9a3c'), s: 0.26, m: HALUS },
  dingin: { b: kristal, s: 0.25, m: sinar('#dff3ff', 1.05), putar: 1.2 }, hangat: { b: hangatIkal, s: 0.42, m: sinar('#ff9d4a', 1.15) }, lembut: { b: bulu, s: 0.32, m: DOF, putar: 0.6 }, kasar: { b: pasir, s: 0.34, m: DOF, putar: 2 }, halus: { b: kilat, s: 0.24, m: sinar('#fff0b0', 1.25), putar: 1.4 }, basah: { b: tetesRasa('#6fc1ee'), s: 0.24, m: HALUS },
};
/** What a sense gets from a thing or event. */
export const ARUS: Record<SubjekId, Partial<Record<IndraId, Jenis[]>>> = {
  es: { lidah: ['tawar'], kulit: ['dingin'] }, kapas: { kulit: ['lembut'] }, batu: { kulit: ['kasar'] }, lonceng: { kulit: ['halus'] }, gitar: { kulit: ['halus'] }, melati: { kulit: ['halus'] },
  jeruk: { lidah: ['asam'], kulit: ['kasar'] }, kue: { lidah: ['manis'], kulit: ['lembut'] }, pelangi: {}, teh: { lidah: ['pahit'], kulit: ['hangat'] },
  hujan: { kulit: ['dingin', 'basah'] }, dapur: { lidah: ['gurih'] }, taman: { kulit: ['hangat'] },
};
export const arus = (s: SubjekId, i: IndraId): Jenis[] => ARUS[s][i] ?? (i === 'mata' ? ['cahaya'] : i === 'telinga' ? ['bunyi'] : ['aroma']);

const [A, B, C, P, N, M] = Array.from({ length: 6 }, () => new THREE.Vector3());
const Z = new THREE.Vector3(0, 0, 1);
/** `k()` 0…1 opens and closes the stream. */
export const Aliran: React.FC<{ jenis: Jenis[]; dari: () => V3 | THREE.Vector3; ke: () => V3 | THREE.Vector3; k: () => number; n?: number; s?: number; /** height of the arc */ lengkung?: number; lama?: number; /** width of the source */ sebar?: number }> = ({ jenis, dari, ke, k, n = 7, s = 1, lengkung = 0.5, lama = 2.3, sebar = 0.35 }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  const cinc = useMemo(() => Array.from({ length: n }, () => new THREE.MeshBasicMaterial({ color: '#8f6ae0', transparent: true, opacity: 0, depthWrite: false })), [n]);
  const taruh = (o: THREE.Vector3, p: V3 | THREE.Vector3) => (Array.isArray(p) ? o.set(...p) : o.copy(p));
  useFrame(({ camera }, dt) => {
    const q = k();
    t.current += Math.min(dt, 0.05);
    g.current!.visible = q > 0.01;
    if (q <= 0.01) return;
    taruh(A, dari());
    taruh(B, ke());
    C.copy(A).lerp(B, 0.5).setY((A.y + B.y) / 2 + lengkung);
    g.current!.children.forEach((c, i) => {
      const u = (t.current / lama + i / n) % 1;
      const j = jenis[i % jenis.length];
      const d = 1 - u;
      P.copy(A).multiplyScalar(d * d).addScaledVector(C, 2 * u * d).addScaledVector(B, u * u);
      const hadir = Math.min(1, u * 5) * Math.min(1, d * 5) * q;
      if (j === 'bunyi') {
        c.position.copy(P);
        N.copy(C).sub(A).multiplyScalar(d).addScaledVector(B, u).addScaledVector(C, -u).normalize();
        N.lerp(M.copy(camera.position).sub(P).normalize(), 0.5).normalize();
        c.quaternion.setFromUnitVectors(Z, N);
        c.scale.setScalar(s * (0.62 - 0.38 * u) * (0.6 + 0.4 * q));
        cinc[i].opacity = 0.9 * hadir;
        return;
      }
      const f = i * 2.4 + t.current * (j === 'aroma' ? 1.5 : 0.7);
      const l = sebar * s * d * (j === 'cahaya' ? 0.8 : 1);
      c.position.set(P.x + Math.cos(f) * l, P.y + Math.sin(f) * l * 0.8 + (j === 'aroma' ? 0.12 * s * Math.sin(u * 9 + i) : 0), P.z + Math.sin(f * 0.7) * l * 0.5);
      c.quaternion.copy(camera.quaternion);
      const b = j === 'cahaya' ? null : BENTUK[j];
      if (b?.putar) c.rotateZ(t.current * b.putar + i);
      c.scale.setScalar(Math.max(0.0001, (b ? b.s : 0.11) * s * hadir));
    });
  });
  return (
    <group ref={g} visible={false}>
      {Array.from({ length: n }, (_, i) => {
        const j = jenis[i % jenis.length];
        if (j === 'cahaya') return <group key={i}><mesh material={sinar(PELANGI[i % 6], 1.25)}><sphereGeometry args={[0.62, 16, 12]} /></mesh><mesh material={sinar(PELANGI[i % 6], 1.3, 0.28)}><sphereGeometry args={[1.15, 18, 12]} /></mesh></group>;
        if (j === 'bunyi') return <mesh key={i} material={cinc[i]} geometry={G('ar-cincin', () => [part(cincin(1, 0.055, 48), '#ffffff')])} />;
        return <Diam key={i} n={`ar-${j}`} b={BENTUK[j].b} m={BENTUK[j].m} bayang={false} />;
      })}
    </group>
  );
};
/** Notes that dance up from something that sings. */
export const Nada: React.FC<{ at: V3; k: () => number; s?: number; n?: number }> = ({ at, k, s = 1, n = 4 }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    const q = k();
    g.current!.visible = q > 0.01;
    g.current!.children.forEach((c, i) => {
      const u = (t.current / 2.2 + i / n) % 1;
      c.position.set((i % 2 ? 0.5 : -0.35) * u * 1.5 + 0.12 * Math.sin(u * 8 + i), u * 1.25, 0.1);
      c.rotation.z = 0.35 * Math.sin(u * 7 + i);
      c.scale.setScalar(Math.max(0.0001, 0.62 * q * Math.sin(u * Math.PI) ** 0.6));
    });
  });
  return <group ref={g} position={at} scale={s}>{Array.from({ length: n }, (_, i) => <Diam key={i} n="ar-nada" b={nada} bayang={false} />)}</group>;
};

/* ------------------------------------------------- where the senses of somebody are */
const LOKAL: Record<Exclude<IndraId, 'kulit'>, V3> = { mata: muka(0.14, 0.018, 0.05), telinga: [0.46, -0.03, 0.0], hidung: muka(0, -0.05, 0.07), lidah: muka(0, -0.17, 0.05) };
/** World place of a sense of somebody drawn by `Tokoh` (size `s`, standing at height `y`). `sisi`: which ear and hand. */
export function titikIndra(r: Rangka, i: IndraId, s: number, y: number, sisi: 0 | 1, out: THREE.Vector3) {
  if (i === 'kulit') out.copy(r.tangan[sisi]);
  else { const [a, b, c] = LOKAL[i]; out.set(i === 'telinga' && sisi ? -a : a, b, c).applyMatrix4(r.kepala); }
  out.multiplyScalar(s);
  out.y += y;
  return out;
}
/** A soft light on the part of the body that is at work. */
export const Pijar: React.FC<{ di: (o: THREE.Vector3) => void; k: () => number; warna?: string; r?: number }> = ({ di, k, warna = '#ffc93c', r = 0.16 }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame(({ camera }, dt) => {
    t.current += Math.min(dt, 0.05);
    const o = g.current!;
    const q = k();
    o.visible = q > 0.01;
    di(o.position);
    o.quaternion.copy(camera.quaternion);
    o.position.addScaledVector(N.copy(camera.position).sub(o.position).normalize(), 0.25);
    const u = 0.5 + 0.5 * Math.sin(t.current * 4);
    o.children[0].scale.setScalar(r * q * (1.15 + 0.12 * u));
    o.children[1].scale.setScalar(r * q * (1.5 + 0.6 * u));
  });
  return <group ref={g}><mesh material={sinar(warna, 1.2)}><torusGeometry args={[1, 0.17, 12, 44]} /></mesh><mesh material={sinar(warna, 1.15, 0.38)}><torusGeometry args={[1, 0.08, 10, 44]} /></mesh></group>;
};
