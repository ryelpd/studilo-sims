import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Diam } from './alat';
import { dekat } from './gerak';
import * as A from './anakModel';
import type { V3 } from './model';

/* ============================================================================
 * The child. A scene says where the child stands, how it leans and what the
 * hands hold; the rest follows by itself: feet step and stay where they stand,
 * the hips ride on the legs, arms and knees bend to reach (two-bone IK).
 * The model looks along its own +z; `yaw` = 90° looks along +x.
 * ========================================================================== */

export const LANTAI_Y = 0.09;
const PAHA = 0.5;
const BETIS = 0.48;
const LENGAN = 0.42;
const TANGAN = 0.38;
const TUMIT = 0.14; // ankle above the sole
const BOLA_KAKI = 0.16; // ankle to the ball of the foot
const jepit = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export type Raut = 'biasa' | 'kuat' | 'senang' | 'kecewa';
export type Isyarat = 'sorak' | 'lelah' | null;

interface Kaki { x: number; z: number; ax: number; az: number; /** where it will land */ bx: number; bz: number; u: number; T: number; angkat: number; miring: number }
/** What a scene asks for in one frame. */
export interface Mau {
  x: number;
  z?: number;
  yaw?: number;
  /** lean of the upper body: + forward */
  condong?: number;
  /** 0…1: feet apart, ready to push (or to pull when `condong` < 0) */
  kuda?: number;
  jongkok?: number;
  /** -1: the stance is for pulling */
  arah?: 1 | -1;
  /** things to hold, in the scene: [far hand, near hand] when looking along +x */
  pegang?: [V3 | null, V3 | null];
  isyarat?: Isyarat;
  raut?: Raut;
  /** where the head turns: + to its left, and down */
  toleh?: number;
  tunduk?: number;
  /** a foot that is led by the scene (kick), in the child's own frame */
  ayun?: V3 | null;
  gemetar?: number;
  nafas?: number;
}
const [V, W, S1, S2, S3, M] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
const E = new THREE.Euler();

export class Orang {
  x: number;
  z: number;
  yaw: number;
  vx = 0;
  vz = 0;
  kaki: [Kaki, Kaki];
  pinggul = new THREE.Vector3(0, 1.09, 0);
  condong = 0;
  putar = 0;
  goyang = 0;
  q = new THREE.Quaternion();
  bahu = [new THREE.Vector3(), new THREE.Vector3()];
  siku = [new THREE.Vector3(), new THREE.Vector3()];
  tangan = [new THREE.Vector3(0.45, 1.1, 0.1), new THREE.Vector3(-0.45, 1.1, 0.1)];
  /** 1 = the hand holds the thing */
  genggam = [0, 0];
  /** What is left of the way to the place where the hand should be; it swings out, so a hand never jumps. */
  private sisa = [new THREE.Vector3(), new THREE.Vector3()];
  private laju = [new THREE.Vector3(), new THREE.Vector3()];
  private tuju = [new THREE.Vector3(0.45, 1.1, 0.1), new THREE.Vector3(-0.45, 1.1, 0.1)];
  private mode = ['', ''];
  private vCondong = 0;
  pangkal = [new THREE.Vector3(), new THREE.Vector3()];
  lutut = [new THREE.Vector3(), new THREE.Vector3()];
  mata = [new THREE.Vector3(), new THREE.Vector3()]; // ankles
  angguk = 0;
  toleh = 0;
  raut: Raut = 'biasa';
  waktu = 0;
  lompat = 0;
  /** a foot has just come down here */
  mendarat: ((x: number, z: number) => void) | null = null;
  private jeda = 0;

  constructor(x: number, z = 0, yaw = Math.PI / 2) {
    [this.x, this.z, this.yaw] = [x, z, yaw];
    this.kaki = [0, 1].map((i) => {
      const [nx, nz] = this.diam(i, 0, 1);
      return { x: nx, z: nz, ax: nx, az: nz, bx: nx, bz: nz, u: 1, T: 0.3, angkat: 0, miring: 0 };
    }) as [Kaki, Kaki];
  }
  /** Rest place of foot i in the scene. */
  private diam(i: number, kuda: number, arah: number): [number, number] {
    const s = (i ? -1 : 1) * (0.15 + 0.035 * kuda);
    const maju = (i ? -0.05 : 0.05) * (1 - kuda) + kuda * (arah >= 0 ? (i ? -0.4 : 0.16) : i ? 0.42 : 0.1);
    const [c, n] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    return [this.x + c * s + n * maju, this.z - n * s + c * maju];
  }
  /** Scene point → the child's own frame. */
  private lokal(p: V3, out: THREE.Vector3) {
    const [dx, dz] = [p[0] - this.x, p[2] - this.z];
    const [c, n] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    return out.set(c * dx - n * dz, p[1] - LANTAI_Y, n * dx + c * dz);
  }
  langkah(dt: number, m: Mau) {
    const [xl, zl] = [this.x, this.z];
    this.x = m.x;
    this.z = m.z ?? this.z;
    this.yaw = m.yaw ?? this.yaw;
    this.waktu += dt;
    const k = 1 - Math.exp(-dt * 16);
    this.vx += ((this.x - xl) / Math.max(dt, 1e-3) - this.vx) * k;
    this.vz += ((this.z - zl) / Math.max(dt, 1e-3) - this.vz) * k;
    const sp = Math.hypot(this.vx, this.vz);
    const [fx, fz] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const maju = this.vx * fx + this.vz * fz;
    const kuda = m.kuda ?? 0;

    /* feet: planted until the body has moved on, then one step */
    const T = jepit(0.36 - 0.045 * sp, 0.2, 0.36);
    const N = [0, 1].map((i) => this.diam(i, kuda * jepit(1.2 - sp * 0.5, 0.25, 1), m.arah ?? 1));
    const jauh = (i: number) => {
      const f = this.kaki[i];
      const [ex, ez] = [N[i][0] - f.x, N[i][1] - f.z];
      return sp > 0.25 ? (ex * this.vx + ez * this.vz) / sp + 0.25 * Math.hypot(ex, ez) : Math.hypot(ex, ez);
    };
    this.jeda = Math.max(0, this.jeda - dt);
    const bebas = m.ayun ? [0] : [0, 1];
    const calon = bebas.reduce((a, b) => (this.kaki[a].u < 1 || (this.kaki[b].u >= 1 && jauh(b) > jauh(a)) ? b : a), bebas[0]);
    const lain = this.kaki[1 - calon];
    if (this.kaki[calon].u >= 1 && (lain.u >= 1 || m.ayun || (sp > 2.4 && lain.u > 0.62)) && !this.jeda && jauh(calon) > (sp > 0.25 ? 0.06 : 0.07)) {
      const f = this.kaki[calon];
      Object.assign(f, { u: 0, T, ax: f.x, az: f.z, bx: N[calon][0] + this.vx * T * 1.55, bz: N[calon][1] + this.vz * T * 1.55 });
    }
    this.kaki.forEach((f, i) => {
      const ini = m.ayun && i === 1;
      if (ini) {
        f.u = 1;
        return;
      }
      if (f.u < 1) {
        f.u = Math.min(1, f.u + dt / f.T);
        const e = f.u * f.u * (3 - 2 * f.u);
        // lands ahead of its rest place, so that the body passes over it
        const depan = f.T * (1 - f.u) + f.T * 0.55;
        const [bx, bz] = [N[i][0] + this.vx * depan, N[i][1] + this.vz * depan];
        f.bx = dekat(f.bx, bx, dt, 22);
        f.bz = dekat(f.bz, bz, dt, 22);
        f.x = f.ax + (f.bx - f.ax) * e;
        f.z = f.az + (f.bz - f.az) * e;
        f.angkat = Math.sin(f.u * Math.PI) * jepit(0.09 + 0.05 * sp, 0.09, 0.3);
        f.miring = dekat(f.miring, Math.cos(f.u * Math.PI) * jepit(0.12 + 0.16 * sp, 0, 0.65) * (maju < -0.2 ? -0.6 : 1), dt, 26);
        if (f.u >= 1) {
          f.angkat = 0;
          this.jeda = sp > 1 ? 0 : 0.05;
          this.mendarat?.(f.x, f.z);
        }
      } else {
        // the heel comes up when the foot stays behind
        const z = (f.x - this.x) * fx + (f.z - this.z) * fz;
        f.miring = dekat(f.miring, jepit((-z - 0.2) * 1.7, 0, 0.8), dt, 22);
      }
    });

    /* hips ride on the legs */
    const napas = Math.sin(this.waktu * 2.3) * (m.nafas ?? 0);
    let tinggi = 1.09 - (m.jongkok ?? 0) - 0.05 * Math.min(1, sp / 3);
    this.kaki.forEach((f, i) => {
      this.pergelangan(f, i, m, this.mata[i]);
      if (f.u >= 1 && !(m.ayun && i === 1)) {
        const dx = this.mata[i].x - (i ? -0.135 : 0.135);
        tinggi = Math.min(tinggi, this.mata[i].y + Math.sqrt(Math.max(0.3, 0.955 ** 2 - dx * dx - this.mata[i].z ** 2)));
      }
    });
    const tumpu = (this.kaki[0].u < 1 ? -0.05 : 0) + (this.kaki[1].u < 1 || m.ayun ? 0.05 : 0);
    this.pinggul.x = dekat(this.pinggul.x, tumpu, dt, 9);
    this.pinggul.y += (tinggi - this.pinggul.y) * (1 - Math.exp(-dt * 20));
    const P = V.copy(this.pinggul);
    P.y += this.lompat;
    if (this.lompat) this.mata.forEach((a) => (a.y += this.lompat * 0.92));

    /* upper body */
    const lebih = this.condong - (m.condong ?? 0) - maju * 0.018;
    const g = (this.vCondong + 15 * lebih) * dt;
    const redam = Math.exp(-15 * dt);
    this.condong += (lebih + g) * redam - lebih;
    this.vCondong = (this.vCondong - 15 * g) * redam;
    const beda = this.mata[0].z - this.mata[1].z;
    const lepas = 1 - Math.max(this.genggam[0], this.genggam[1]);
    this.putar = dekat(this.putar, beda * (0.12 + 0.3 * lepas), dt, 12);
    this.goyang = dekat(this.goyang, -this.pinggul.x * 1.1, dt, 10);
    const getar = m.gemetar ? Math.sin(this.waktu * 47) * 0.014 * m.gemetar : 0;
    this.q.setFromEuler(E.set(this.condong + getar + napas * 0.012, this.putar, this.goyang, 'YXZ'));
    this.raut = m.raut ?? 'biasa';
    this.angguk = dekat(this.angguk, -this.condong * 0.72 + (m.tunduk ?? 0), dt, 8);
    const geleng = m.isyarat === 'lelah' ? Math.sin(this.waktu * 4) * 0.07 : 0;
    this.toleh = dekat(this.toleh, (m.toleh ?? 0) - this.putar + geleng, dt, 9);

    /* arms */
    [0, 1].forEach((i) => {
      const s = i ? -1 : 1;
      this.bahu[i].set(s * 0.298, 0.69 + napas * 0.014, 0).applyQuaternion(this.q).add(P);
      const g = m.pegang?.[i];
      this.genggam[i] = dekat(this.genggam[i], g ? 1 : 0, dt, g ? 13 : 16);
      // hanging down, swinging against the legs; bent when running
      const ayun = jepit(this.mata[1 - i].z, -0.6, 0.6);
      const tekuk = Math.min(1, sp / 3.4);
      W.set(s * (0.13 + 0.02 * napas), -0.72 + 0.26 * tekuk + Math.abs(ayun) * 0.12, 0.06 + 0.16 * tekuk + ayun * 0.62).applyAxisAngle(S1.set(1, 0, 0), this.condong * 0.4).add(this.bahu[i]);
      if (m.isyarat === 'sorak' && i === 1) W.copy(this.bahu[i]).add(S1.set(s * 0.3, 0.6 + 0.1 * Math.sin(this.waktu * 15), 0.1));
      if (m.isyarat === 'sorak' && i === 0) W.copy(this.bahu[i]).add(S1.set(s * 0.24, -0.42, 0.24));
      if (m.isyarat === 'lelah' && i === 1) W.set(s * 0.45, 1.4 + 0.035 * Math.sin(this.waktu * 13), 0.1).applyQuaternion(this.q).add(P);
      if (g) this.lokal(g, W);
      const mode = g ? 'pegang' : (m.isyarat ?? 'bebas');
      const [sisa, laju] = [this.sisa[i], this.laju[i]];
      if (mode !== this.mode[i] || W.distanceTo(this.tuju[i]) > 0.16) sisa.copy(this.tangan[i]).sub(W);
      this.mode[i] = mode;
      this.tuju[i].copy(W);
      pegas(sisa, laju, g ? 17 : 12, dt);
      this.tangan[i].copy(W).add(sisa);
      const naik = !!m.isyarat && i === 1;
      sendi(this.bahu[i], this.tangan[i], LENGAN, TANGAN, naik ? S3.set(s, 0, 0.1) : S3.set(s * 0.95, -0.7, -0.22), this.siku[i]);
      this.pangkal[i].set(s * 0.135, 0, 0).applyAxisAngle(S1.set(0, 1, 0), -this.putar * 0.6).add(P);
      sendi(this.pangkal[i], this.mata[i], PAHA, BETIS, S3.set(s * 0.12, 0, 1), this.lutut[i]);
    });
  }
  private pergelangan(f: Kaki, i: number, m: Mau, out: THREE.Vector3) {
    if (m.ayun && i === 1) {
      out.set(...m.ayun);
      return;
    }
    this.lokal([f.x, LANTAI_Y, f.z], out);
    const [c, s] = [Math.cos(f.miring), Math.sin(f.miring)];
    if (f.miring >= 0) {
      out.y = f.angkat + TUMIT * c + BOLA_KAKI * s;
      out.z += BOLA_KAKI + TUMIT * s - BOLA_KAKI * c;
    } else out.y = f.angkat + TUMIT;
  }
  /** Both hands are where they should be. */
  get teguh() {
    return this.genggam.every((g, i) => g > 0.97 && this.sisa[i].length() < 0.03);
  }
  /** Still on its way: steps, turns, or hands that have not arrived. */
  get bergerak() {
    return this.kaki.some((f) => f.u < 1) || Math.hypot(this.vx, this.vz) > 0.02 || this.genggam.some((g, i) => (g > 0.002 && g < 0.998) || this.sisa[i].length() > 0.004);
  }
  /** After the kick the free foot comes back from where it is. */
  turunkan() {
    const [c, n] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    const a = this.mata[1];
    const f = this.kaki[1];
    f.x = f.ax = this.x + c * a.x + n * a.z;
    f.z = f.az = this.z - n * a.x + c * a.z;
    Object.assign(f, { u: 0, T: 0.3, bx: f.x, bz: f.z });
  }
}
/** Critically damped spring of `x` towards zero; keeps its speed `v`, exact for any time step. */
function pegas(x: THREE.Vector3, v: THREE.Vector3, w: number, dt: number) {
  const e = Math.exp(-w * dt);
  S2.copy(v).addScaledVector(x, w).multiplyScalar(dt);
  x.add(S2).multiplyScalar(e);
  v.addScaledVector(S2, -w).multiplyScalar(e);
}
/** Middle joint of a limb a → b that bends towards `kutub`; `b` is pulled in when it is out of reach. */
function sendi(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, kutub: THREE.Vector3, out: THREE.Vector3) {
  const d = S1.copy(b).sub(a);
  let l = d.length() || 1e-4;
  d.divideScalar(l);
  const maks = (l1 + l2) * 0.998;
  if (l > maks) {
    l = maks;
    b.copy(a).addScaledVector(d, l);
  }
  l = Math.max(l, Math.abs(l1 - l2) + 0.05);
  const x = (l * l + l1 * l1 - l2 * l2) / (2 * l);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  kutub.addScaledVector(d, -kutub.dot(d)).normalize();
  out.copy(a).addScaledVector(d, x).addScaledVector(kutub, h);
}

/* ------------------------------------------------- walking to a place */
export interface Jalan { vx: number; vz: number; w: number }
export const jalanBaru = (): Jalan => ({ vx: 0, vz: 0, w: 0 });
/** Walks towards (x, z): gains speed, rounds corners, brakes in time, looks where it goes and turns to `yaw` near the end. */
export function jalanKe(o: Orang, j: Jalan, dt: number, x: number, z: number, yaw: number, cepat = 3, mundur = false): { x: number; z: number; yaw: number; tiba: boolean } {
  const [dx, dz] = [x - o.x, z - o.z];
  const d = Math.hypot(dx, dz);
  const v = Math.min(cepat, d * 5);
  const k = 1 - Math.exp(-dt * (d < 0.6 ? 22 : 10));
  j.vx += ((d ? (dx / d) * v : 0) - j.vx) * k;
  j.vz += ((d ? (dz / d) * v : 0) - j.vz) * k;
  let b = (d > 0.8 && !mundur ? Math.atan2(dx, dz) : yaw) - o.yaw;
  b -= Math.round(b / (Math.PI * 2)) * Math.PI * 2;
  // turning: a critically damped spring
  const h = (j.w - 9 * b) * dt;
  const e = Math.exp(-9 * dt);
  const putar = b + (h - b) * e;
  j.w = (j.w - 9 * h) * e;
  const tiba = d < 0.012 && Math.hypot(j.vx, j.vz) < 0.12 && Math.abs(b) < 0.03;
  if (tiba) Object.assign(j, jalanBaru());
  return { x: tiba ? x : o.x + j.vx * dt, z: tiba ? z : o.z + j.vz * dt, yaw: o.yaw + putar, tiba };
}

/* ------------------------------------------------- drawing */
const [BX, BY, BZ] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
/** Puts a limb whose mesh hangs down from a so that it points to b; `depan` = where its front looks. */
function arahkan(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, depan: THREE.Vector3) {
  BY.copy(a).sub(b).normalize();
  BZ.copy(depan).addScaledVector(BY, -depan.dot(BY)).normalize();
  BX.crossVectors(BY, BZ);
  g.position.copy(a);
  g.quaternion.setFromRotationMatrix(M.makeBasis(BX, BY, BZ));
}
const DEPAN = new THREE.Vector3(0, 0, 1);
const ATAS = new THREE.Vector3(0, 0.55, 0.85);
/** Draws an `Orang`; the scene moves it before the drawing. */
export const AnakKecil: React.FC<{ o: React.RefObject<Orang> }> = ({ o }) => {
  const akar = useRef<THREE.Group>(null);
  const [tubuh, pinggul, kep] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const r = useRef<Record<string, THREE.Group | null>>({});
  const mulut = useRef<Partial<Record<Raut, THREE.Group | null>>>({});
  const set = (n: string) => (g: THREE.Group | null) => void (r.current[n] = g);
  useFrame(() => {
    const t = o.current;
    akar.current!.position.set(t.x, LANTAI_Y, t.z);
    akar.current!.rotation.y = t.yaw;
    const y = t.pinggul.y + t.lompat;
    pinggul.current!.position.set(t.pinggul.x, y, 0);
    pinggul.current!.rotation.set(t.condong * 0.35, -t.putar * 0.6, -t.goyang * 0.5);
    tubuh.current!.position.set(t.pinggul.x, y, 0);
    tubuh.current!.quaternion.copy(t.q);
    kep.current!.rotation.set(t.angguk, t.toleh, -t.goyang * 0.8);
    [0, 1].forEach((i) => {
      const c = r.current;
      arahkan(c[`paha${i}`]!, t.pangkal[i], t.lutut[i], DEPAN);
      arahkan(c[`betis${i}`]!, t.lutut[i], t.mata[i], DEPAN);
      c[`kaki${i}`]!.position.copy(t.mata[i]);
      const f = t.kaki[i];
      c[`kaki${i}`]!.rotation.set(f.miring, i ? -0.09 : 0.09, 0);
      arahkan(c[`lengan${i}`]!, t.bahu[i], t.siku[i], DEPAN);
      arahkan(c[`bawah${i}`]!, t.siku[i], t.tangan[i], ATAS);
      c[`tangan${i}`]!.position.copy(t.tangan[i]);
      c[`tangan${i}`]!.quaternion.copy(c[`bawah${i}`]!.quaternion);
    });
    // face: blink now and then, brows show the effort
    const w = t.waktu % 3.1;
    const kedip = w < 0.14 ? Math.abs(w - 0.07) / 0.07 : 1;
    const sipit = t.raut === 'kuat' ? 0.62 : t.raut === 'senang' ? 0.8 : 1;
    [0, 1].forEach((i) => {
      const s = i ? -1 : 1;
      r.current[`mata${i}`]!.scale.y = Math.max(0.12, kedip * sipit);
      const a = r.current[`alis${i}`]!;
      a.position.y = t.raut === 'kuat' ? 0.112 : t.raut === 'senang' ? 0.15 : 0.13;
      a.rotation.z = s * (t.raut === 'kuat' ? 0.13 : t.raut === 'kecewa' ? -0.3 : -0.06);
    });
    for (const k in mulut.current) mulut.current[k as Raut]!.visible = k === t.raut;
  });
  return (
    <group ref={akar}>
      <group ref={pinggul}><Diam n="b-celana" b={A.celana} m={A.KAIN_M} /></group>
      <group ref={tubuh}>
        <Diam n="b-baju" b={A.baju} m={A.KAIN_M} />
        <Diam n="b-leher" b={A.leher} m={A.KULIT_M} />
        <group ref={kep} position={[0, 0.98, 0]}>
          <group position={[0, 0.355, 0.03]}>
            <Diam n="b-kepala" b={A.kepala} m={A.KULIT_M} />
            <Diam n="b-rambut" b={A.rambut} m={A.RAMBUT_M} />
            {[0, 1].map((i) => {
              const s = i ? -1 : 1;
              return (
                <React.Fragment key={i}>
                  <group ref={set(`mata${i}`)} position={A.muka(s * 0.14, 0.018, -0.006)} rotation={[-0.03, s * 0.4, 0]} scale={[s, 1, 1]}><Diam n="b-mata" b={A.mata} bayang={false} /></group>
                  <group ref={set(`alis${i}`)} position={A.muka(s * 0.145, 0.13, -0.006)} rotation={[-0.3, s * 0.42, 0]} scale={[s, 1, 1]}><Diam n="b-alis" b={A.alis} m={A.RAMBUT_M} bayang={false} /></group>
                </React.Fragment>
              );
            })}
            {(Object.keys(A.MULUT) as Raut[]).map((k) => <group key={k} ref={(g) => void (mulut.current[k] = g)} visible={k === 'biasa'}><Diam n={`b-mulut-${k}`} b={A.MULUT[k]} m={A.KULIT_M} bayang={false} /></group>)}
          </group>
        </group>
      </group>
      {[0, 1].map((i) => (
        <React.Fragment key={i}>
          <group ref={set(`paha${i}`)}><Diam n="b-kaki-celana" b={A.kakiCelana} m={A.KAIN_M} /><Diam n="b-paha" b={A.paha} m={A.KULIT_M} /></group>
          <group ref={set(`betis${i}`)}><Diam n="b-betis" b={A.betis} m={A.KULIT_M} /><Diam n="b-kaus" b={A.kausKaki} m={A.KAIN_M} /></group>
          <group ref={set(`kaki${i}`)}><Diam n="b-sepatu" b={A.sepatu} /></group>
          <group ref={set(`lengan${i}`)}><Diam n="b-lengan" b={A.lengan} m={A.KAIN_M} /><Diam n="b-lengan-kulit" b={A.lenganKulit} m={A.KULIT_M} /></group>
          <group ref={set(`bawah${i}`)}><Diam n="b-bawah" b={A.bawahLengan} m={A.KULIT_M} /></group>
          <group ref={set(`tangan${i}`)}><Diam n={`b-kepal${i}`} b={A.kepal(i ? 1 : -1)} m={A.KULIT_M} /></group>
        </React.Fragment>
      ))}
    </group>
  );
};
