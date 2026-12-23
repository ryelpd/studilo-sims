import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Diam } from './alat';
import { DOF, cincin, kotak, part } from './model';
import { LENGAN, Lengan, POROS_Y, PIRING_Y, PiringGantung, Tiang, type Geo } from './barang';
import { miring } from '../../math/berat';
import { tuk } from '../../math/sfx';
import type { V3 } from './model';

/* The balance itself. Things count from the moment they touch the pan; the beam swings like a heavy
   one, overshoots, and comes to rest at an angle that depends only on the weights. */

export type Sisi = 'kiri' | 'kanan';
export class Timbang {
  beban = { kiri: new Map<string, number>(), kanan: new Map<string, number>() };
  geser = { kiri: new THREE.Vector3(), kanan: new THREE.Vector3() };
  th = 0;
  v = 0;
  /** false until the first picture has been drawn: what lies there from the start makes no noise */
  hidup = false;
  diam = true;
  /** close enough to its rest to be read, although the last small swing may still run */
  terbaca = true;
  bangun: () => void = () => {};
  berat(s: Sisi) {
    let n = 0;
    this.beban[s].forEach((w) => (n += w));
    return n;
  }
  tujuan() {
    return THREE.MathUtils.degToRad(miring(this.berat('kiri'), this.berat('kanan')));
  }
  taruh(s: Sisi, id: string, w: number, i = 0) {
    const baru = this.hidup;
    this.beban[s].set(id, w);
    this.diam = this.terbaca = false;
    // the blow of landing, so that even a light thing makes the pan nod
    if (baru) {
      this.v += (s === 'kiri' ? -1 : 1) * (0.1 + Math.min(0.24, w * 0.03));
      tuk(i);
    }
    this.bangun();
  }
  ambil(s: Sisi, id: string) {
    if (!this.beban[s].delete(id)) return;
    this.diam = this.terbaca = false;
    this.bangun();
  }
  langkah(dt: number) {
    const ke = this.tujuan();
    for (let i = 0; i < 4; i++) {
      this.v += (-(5.3 ** 2) * (this.th - ke) - 2 * 0.34 * 5.3 * this.v) * (dt / 4);
      this.th += this.v * (dt / 4);
    }
    this.terbaca = Math.abs(this.v) < 0.05 && Math.abs(this.th - ke) < 0.012;
    if (Math.abs(this.v) < 0.006 && Math.abs(this.th - ke) < 0.0025) {
      this.th = ke;
      this.v = 0;
      this.diam = true;
    }
    this.hitung();
  }
  hitung() {
    const [dx, dy] = [LENGAN * (1 - Math.cos(this.th)), LENGAN * Math.sin(this.th)];
    this.geser.kiri.set(dx, dy, 0);
    this.geser.kanan.set(-dx, -dy, 0);
  }
}
/** Where the floor of a pan rests when the beam is level, inside the group of the balance at z. */
export const dasarPiring = (s: Sisi, z: number): V3 => [s === 'kiri' ? -LENGAN : LENGAN, PIRING_Y, z];

const BUSUR_Y = POROS_Y - 2.62;
const busur = (): Geo => [
  part(new THREE.RingGeometry(2.05, 2.86, 48, 1, -Math.PI / 2 - 0.36, 0.72), '#fffdf7', { p: [0, POROS_Y - 0.12, 0.215] }),
  part(new THREE.TorusGeometry(2.86, 0.035, 10, 40, 0.72), '#a86f3d', { p: [0, POROS_Y - 0.12, 0.215], r: [0, 0, -Math.PI / 2 - 0.36] }),
  part(new THREE.TorusGeometry(2.05, 0.03, 10, 40, 0.72), '#a86f3d', { p: [0, POROS_Y - 0.12, 0.215], r: [0, 0, -Math.PI / 2 - 0.36] }),
  ...[-4, -3, -2, -1, 1, 2, 3, 4].map((i) => part(kotak(0.022, i % 2 ? 0.14 : 0.24, 0.01, 0.003), '#5b5854', { p: [Math.sin(i * 0.075) * 2.72, POROS_Y - 0.12 - Math.cos(i * 0.075) * 2.72, 0.225], r: [0, 0, i * 0.075] })),
];
const tengah = (): Geo => [part(cincin(0.13, 0.03, 30), '#ffffff', { p: [0, BUSUR_Y - 0.02, 0.23] })];
export const Neraca: React.FC<{ n: React.RefObject<Timbang>; z: number; seimbang: boolean; /** the scene waits for an answer */ tunggu: boolean; /** called once the beam rests (may be called again while the scene still waits) */ onDiam: () => void }> = ({ n, z, seimbang, tunggu, onDiam }) => {
  const lengan = useRef<THREE.Group>(null);
  const [pl, pr] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const invalidate = useThree((s) => s.invalidate);
  const selesai = useRef(onDiam);
  selesai.current = onDiam;
  n.current.bangun = invalidate;
  useFrame((_, raw) => {
    const o = n.current;
    // when the activity opens the balance already shows its answer
    if (!o.hidup) {
      o.hidup = o.diam = true;
      o.th = o.tujuan();
      o.hitung();
    } else if (!o.diam) {
      o.langkah(Math.min(raw, 0.04));
      invalidate();
    }
    if ((o.diam || o.terbaca) && tunggu) selesai.current();
    lengan.current!.rotation.z = -o.th;
    pl.current!.position.set(-LENGAN + o.geser.kiri.x, POROS_Y + o.geser.kiri.y, 0);
    pr.current!.position.set(LENGAN + o.geser.kanan.x, POROS_Y + o.geser.kanan.y, 0);
  });
  return (
    <group position={[0, 0, z]}>
      <Tiang />
      <Diam n="busur" b={busur} m={DOF} />
      <Diam n="busur-tengah" b={tengah} bayang={false}><meshBasicMaterial color={seimbang ? '#22a55a' : '#8a8780'} toneMapped={false} /></Diam>
      <group ref={lengan} position={[0, POROS_Y, 0]}><Lengan /></group>
      <group ref={pl}><PiringGantung /></group>
      <group ref={pr}><PiringGantung /></group>
    </group>
  );
};
