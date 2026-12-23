import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { useFrame } from '@react-three/fiber';
import { Diam, sinar } from './alat';
import { CAT } from './mainan';
import { LOGAM, bola, cincin, kotak, lekuk, part, putar, silinder, type V3 } from './model';
import { DIAM, type Pose } from '../../math/robot';

/* The mascot: a vinyl toy robot. Nested groups for body, head, two arms and two legs; hands and feet
   are where the pose says (two-bone reach), so claps meet and stomps land exactly on the beat.
   Limbs are turned (round) shapes, so that the twist of a bone never shows. */

const HIP = 0.98;
const [LA, LB] = [0.76, 0.78];
const [PA, PB] = [0.42, 0.42];
const BAHU: V3 = [0.8, 1.0, 0];
const [TEAL, TEAL2] = ['#2fb5ae', '#22958f'];
const [KORAL, KORAL2, KUNING, KREM, GELAP, BESI] = ['#ee6352', '#d34a3c', '#f9c440', '#fff4df', '#33414e', '#c3ccd4'];

/** Glossy vinyl. */
const VINIL = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.16, envMapIntensity: 0.85 });
const LAYAR = new THREE.MeshPhysicalMaterial({ color: '#13202b', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.55 });

const [S, H, D, E, P, Q, DOWN, X, Z] = Array.from({ length: 9 }, () => new THREE.Vector3());
DOWN.set(0, -1, 0);
X.set(1, 0, 0);
Z.set(0, 0, 1);
const [Q1, Q2, Q3, Q4] = Array.from({ length: 4 }, () => new THREE.Quaternion());
/** Two-bone reach from s to h, the joint bent towards `kutub`; leaves the turn of the lower bone in Q2. */
function jangkau(atas: THREE.Group, bawah: THREE.Group, s: V3, h: THREE.Vector3, a: number, b: number, kutub: V3) {
  S.set(...s);
  D.copy(h).sub(S);
  const l = Math.min(a + b - 0.002, Math.max(0.05, D.length()));
  D.normalize();
  const x = (a * a - b * b + l * l) / (2 * l);
  const y = Math.sqrt(Math.max(0, a * a - x * x));
  P.set(...kutub);
  P.addScaledVector(D, -P.dot(D)).normalize();
  E.copy(D).multiplyScalar(x).addScaledVector(P, y); // elbow relative to the shoulder
  Q1.setFromUnitVectors(DOWN, Q.copy(E).normalize());
  Q.copy(D).multiplyScalar(l).sub(E).normalize();
  Q2.setFromUnitVectors(DOWN, Q);
  atas.position.copy(S);
  atas.quaternion.copy(Q1);
  bawah.position.set(0, -a, 0);
  bawah.quaternion.copy(Q1.invert()).multiply(Q2);
}

/** Turned shape from a profile in either direction: written downwards it would come out inside out. */
const bubut = (p: Array<[number, number]>, n = 32) => putar(p[0][1] > p[p.length - 1][1] ? [...p].reverse() : p, n);
/** Soft block; `tirus` makes it wider towards the top. */
const blok = (w: number, h: number, d: number, r: number, tirus = 0) => {
  const g = new RoundedBoxGeometry(w, h, d, 8, r);
  if (tirus) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + (tirus * p.getY(i)) / h;
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * (1 + (tirus * 0.4 * p.getY(i)) / h));
    }
  }
  return g;
};
/** Flat plate with round corners and a soft edge; its back lies at z = 0. */
const pelat = (w: number, h: number, r: number, t: number, tepi = 0.02) => {
  const s = new THREE.Shape();
  const [a, b] = [w / 2 - tepi, h / 2 - tepi];
  const q = Math.min(r, a, b);
  s.moveTo(-a + q, -b);
  s.lineTo(a - q, -b);
  s.absarc(a - q, -b + q, q, -Math.PI / 2, 0, false);
  s.lineTo(a, b - q);
  s.absarc(a - q, b - q, q, 0, Math.PI / 2, false);
  s.lineTo(-a + q, b);
  s.absarc(-a + q, b - q, q, Math.PI / 2, Math.PI, false);
  s.lineTo(-a, -b + q);
  s.absarc(-a + q, -b + q, q, Math.PI, Math.PI * 1.5, false);
  return new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, t - tepi), bevelEnabled: true, bevelThickness: tepi, bevelSize: tepi, bevelSegments: 4, curveSegments: 14 });
};
const hati = () => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.15);
  s.bezierCurveTo(-0.06, -0.09, -0.17, -0.02, -0.17, 0.065);
  s.bezierCurveTo(-0.17, 0.17, -0.04, 0.18, 0, 0.09);
  s.bezierCurveTo(0.04, 0.18, 0.17, 0.17, 0.17, 0.065);
  s.bezierCurveTo(0.17, -0.02, 0.06, -0.09, 0, -0.15);
  return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.014, bevelSegments: 4, curveSegments: 14 });
};
const RX: V3 = [Math.PI / 2, 0, 0];
const RZ: V3 = [0, 0, Math.PI / 2];

const badan = () => [
  part(blok(1.3, 1.12, 0.92, 0.24, 0.16), TEAL, { p: [0, 0.64, 0] }),
  part(blok(1.2, 0.13, 0.86, 0.06), KUNING, { p: [0, 0.14, 0] }),
  part(blok(0.98, 0.24, 0.72, 0.1), GELAP, { p: [0, 0.02, 0] }),
  // chest plate with speaker and three keys
  part(pelat(0.96, 0.62, 0.15, 0.05), KREM, { p: [0, 0.7, 0.44] }),
  ...[KORAL, KUNING, '#4fb56a'].map((c, i) => part(bubut([[0, 0], [0.058, 0], [0.06, 0.03], [0.045, 0.055], [0, 0.062]], 24), c, { p: [0.06 + i * 0.145, 0.83, 0.485], r: RX })),
  ...[0, 1, 2].map((i) => part(blok(0.4, 0.042, 0.03, 0.014), '#8d9aa5', { p: [0.205, 0.695 - i * 0.085, 0.49] })),
  // battery pack at the back
  part(blok(0.86, 0.78, 0.3, 0.12), KORAL, { p: [0, 0.68, -0.52] }),
  part(blok(0.9, 0.11, 0.32, 0.05), KUNING, { p: [0, 0.68, -0.525] }),
  // shoulder caps
  ...[-1, 1].flatMap((k) => [
    part(bubut([[0, 0], [0.25, 0], [0.265, 0.04], [0.235, 0.13], [0.13, 0.2], [0, 0.215]], 36), KUNING, { p: [k * 0.62, BAHU[1], 0], r: [0, 0, k * -Math.PI / 2] }),
  ]),
];
const badanBesi = () => [
  part(silinder(0.19, 0.22, 0.2, 32), BESI, { p: [0, 1.25, 0] }),
  ...[0, 1, 2].map((i) => part(cincin(0.2, 0.028, 32), '#8f9ba6', { p: [0, 1.2 + i * 0.055, 0], r: RX })),
  ...[-1, 1].flatMap((k) => [-1, 1].map((l) => part(bola(12, 8), '#aab4bd', { p: [k * 0.415, 0.7 + l * 0.245, 0.49], s: [0.026, 0.026, 0.014] }))),
  ...[-1, 1].map((k) => part(bola(24, 16), BESI, { p: [k * 0.34, -0.08, 0], s: 0.17 })),
];
const kunci = () => [
  part(silinder(0.055, 0.055, 0.3, 18), BESI, { p: [0, 0, -0.12], r: RX }),
  ...[-1, 1].map((k) => part(new THREE.TorusGeometry(0.13, 0.05, 14, 32), KUNING, { p: [k * 0.17, 0, -0.32], s: [1, 1.15, 1] })),
  part(bola(16, 12), KUNING, { p: [0, 0, -0.32], s: [0.09, 0.08, 0.06] }),
];
const kepala = () => [
  part(blok(1.56, 1.16, 1.1, 0.3, 0.05), TEAL, { p: [0, 0.6, 0] }),
  part(pelat(1.34, 0.9, 0.29, 0.07, 0.03), KREM, { p: [0, 0.59, 0.5] }),
  // ears like headphones
  ...[-1, 1].flatMap((k) => [
    part(bubut([[0, 0], [0.27, 0], [0.285, 0.05], [0.26, 0.12], [0.17, 0.145], [0, 0.145]], 40), KORAL, { p: [k * 0.755, 0.59, 0], r: [0, 0, k * -Math.PI / 2] }),
    part(cincin(0.185, 0.032, 40), KUNING, { p: [k * 0.89, 0.59, 0], r: [0, Math.PI / 2, 0] }),
    part(bola(20, 14), KREM, { p: [k * 0.885, 0.59, 0], s: [0.05, 0.1, 0.1] }),
  ]),
  part(bubut([[0, 0], [0.24, 0], [0.24, 0.03], [0.17, 0.08], [0.09, 0.12], [0, 0.12]], 36), KUNING, { p: [0, 1.16, 0] }),
];
const layar = () => [part(pelat(1.16, 0.72, 0.23, 0.045, 0.02), '#ffffff', { p: [0, 0.59, 0.565] })];
const pegas = () => lekuk(Array.from({ length: 41 }, (_, i): V3 => [Math.cos((i / 40) * Math.PI * 10) * 0.055, (i / 40) * 0.26, Math.sin((i / 40) * Math.PI * 10) * 0.055]), 0.017, BESI, 160);

const selang = (y0: number, y1: number, r: number) => {
  const n = Math.round((y0 - y1) / 0.058);
  return [part(silinder(r * 0.86, r * 0.86, y0 - y1, 24), '#3c4955', { p: [0, (y0 + y1) / 2, 0] }), ...Array.from({ length: n }, (_, i) => part(cincin(r * 0.86, 0.029, 28), '#55636f', { p: [0, y0 - ((i + 0.5) * (y0 - y1)) / n, 0], r: RX }))];
};
const lengan1 = () => [
  ...selang(-0.06, -0.4, 0.125),
  part(bubut([[0, 0.17], [0.12, 0.17], [0.165, 0.13], [0.175, 0], [0.165, -0.13], [0.12, -0.17], [0, -0.17]], 32), TEAL, { p: [0, -0.5, 0] }),
];
const lengan2 = () => [
  part(bubut([[0, 0], [0.11, 0], [0.15, -0.04], [0.185, -0.2], [0.21, -0.4], [0.205, -0.47], [0.15, -0.5], [0, -0.5]], 36), TEAL, { p: [0, -0.13, 0] }),
  part(bubut([[0, 0.05], [0.2, 0.05], [0.23, 0.03], [0.236, 0], [0.23, -0.03], [0.2, -0.055], [0.13, -0.07], [0, -0.07]], 40), KUNING, { p: [0, -0.6, 0] }),
];
const siku = () => [part(bola(24, 16), BESI, { s: 0.14 }), part(silinder(0.075, 0.075, 0.3, 24), '#97a3ad', { r: RZ })];
const pergelangan = () => [part(silinder(0.1, 0.1, 0.14, 24), BESI, { p: [0, -0.71, 0] })];
/** Mitten with thumb and three fingers; hangs down, thin from side to side, the thumb in front. `k` = -1 left, 1 right. */
const tangan = (k: number) => () => [
  part(blok(0.2, 0.27, 0.31, 0.092), KORAL, { p: [0, -0.1, 0] }),
  ...[-1, 0, 1].flatMap((i) => lekuk([[0, -0.17, i * 0.098], [k * -0.004, -0.27, i * 0.108], [k * -0.03, -0.345 + Math.abs(i) * 0.02, i * 0.112]], 0.056, i ? KORAL : '#f27464', 10)),
  ...lekuk([[k * -0.02, -0.05, 0.12], [k * -0.045, -0.12, 0.21], [k * -0.06, -0.2, 0.235]], 0.056, KORAL2, 10),
  part(bubut([[0, 0.055], [0.1, 0.055], [0.125, 0.03], [0.125, -0.02], [0.1, -0.045], [0, -0.045]], 32), KREM, { p: [0, 0.035, 0] }),
];
const paha = () => [...selang(-0.05, -PA + 0.05, 0.14)];
const lutut = () => [part(bola(24, 16), KUNING, { s: 0.165 }), part(silinder(0.085, 0.085, 0.34, 24), BESI, { r: RZ })];
const betis = () => [part(bubut([[0, 0], [0.12, 0], [0.155, -0.05], [0.185, -0.2], [0.19, -0.34], [0, -0.36]], 32), TEAL2, { p: [0, -0.07, 0] })];
const sepatu = () => [
  part(blok(0.58, 0.13, 0.94, 0.06), GELAP, { p: [0, 0.065, 0.12] }),
  part(blok(0.56, 0.07, 0.92, 0.03), KREM, { p: [0, 0.13, 0.12] }),
  part(blok(0.5, 0.34, 0.8, 0.16), KORAL, { p: [0, 0.24, 0.07] }),
  part(bola(32, 20), KREM, { p: [0, 0.16, 0.34], s: [0.262, 0.19, 0.225] }),
  part(blok(0.53, 0.085, 0.13, 0.04), KUNING, { p: [0, 0.35, 0.14], r: [0.25, 0, 0] }),
  part(bubut([[0, 0], [0.2, 0], [0.235, 0.04], [0.225, 0.11], [0.17, 0.13], [0, 0.13]], 32), KORAL2, { p: [0, 0.36, -0.06] }),
];
const [senyum, tawa] = [new THREE.TorusGeometry(0.13, 0.026, 12, 32, Math.PI), new THREE.CircleGeometry(0.15, 36, Math.PI, Math.PI)];
const alisG = new THREE.TorusGeometry(0.1, 0.03, 12, 28, Math.PI);
const bulat = new THREE.SphereGeometry(1, 28, 20);
const [CAHAYA, PIPI] = [sinar('#8ff3e8', 1.22), sinar('#ff8a94', 0.95, 0.75)];

/** `ambil` is asked for the pose in every frame that is drawn. `denyut` (0…1, 1 on the beat) lights heart and antenna, `kunciPutar` turns the wind-up key. */
export const RobotBalok: React.FC<{ ambil: () => Pose; kedip?: React.RefObject<number>; antena?: React.RefObject<number>; denyut?: React.RefObject<number>; kunciPutar?: React.RefObject<number> }> = ({ ambil, kedip, antena, denyut, kunciPutar }) => {
  const r = useRef<Record<string, THREE.Object3D>>({});
  const ref = (n: string) => (g: THREE.Object3D | null) => {
    if (g) r.current[n] = g;
  };
  const nyala = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#f2604f', emissive: '#ff4a38', roughness: 0.3, clearcoat: 0.8 }), []);
  const hatiG = useMemo(hati, []);
  useFrame(() => {
    const p = ambil() ?? DIAM;
    const o = r.current as Record<string, THREE.Group>;
    const turun = p.gepeng * 0.75;
    o.badan.position.set(p.miring * -0.9, HIP + p.y - turun, 0);
    o.badan.rotation.z = p.miring;
    o.badan.scale.set(1 + p.gepeng * 0.18, 1 - p.gepeng * 0.45, 1 + p.gepeng * 0.18);
    o.kepala.rotation.set(p.angguk, 0, p.teleng);
    for (const k of [-1, 1] as const) {
      const n = k < 0 ? 'ki' : 'ka';
      const t = p[n];
      H.set(t[0], t[1] - HIP, t[2]);
      jangkau(o[`${n}1`], o[`${n}2`], [k * BAHU[0], BAHU[1], BAHU[2]], H, LA, LB, [k * 0.75, -0.35, -0.8]);
      const [pitch, roll] = k < 0 ? p.putarKi : p.putarKa;
      Q3.setFromAxisAngle(Z, roll).multiply(Q4.setFromAxisAngle(X, pitch));
      o[`${n}3`].quaternion.copy(Q2).invert().multiply(Q3);
      const angkat = (k < 0 ? p.kakiKi : p.kakiKa) + p.y;
      const x = k * 0.36;
      o[`s${n}`].position.set(x, angkat, angkat > p.y ? 0.18 * (angkat - p.y) : 0);
      o[`s${n}`].rotation.x = -(angkat - p.y) * 0.25;
      H.set(x, angkat + 0.36, o[`s${n}`].position.z - 0.04);
      const hx = k * 0.34 + o.badan.position.x;
      jangkau(o[`k${n}1`], o[`k${n}2`], [hx, o.badan.position.y - 0.06, 0], H, PA, PB, [0, 0.1, 1]);
    }
    // face: open smile and laughing eyes when it is having fun
    const m = kedip?.current ?? 0;
    const senang = p.mulut > 0.45;
    o.mata.visible = !senang;
    o.riang.visible = senang;
    o.mata.scale.y = 1 - 0.9 * m;
    o.senyum.visible = p.mulut < 0.2;
    o.tawa.visible = p.mulut >= 0.2;
    o.tawa.scale.set(0.8 + p.mulut * 0.35, 0.35 + p.mulut * 0.8, 1);
    if (antena) o.antena.rotation.z = antena.current;
    if (kunciPutar) o.kunci.rotation.z = kunciPutar.current;
    const d = denyut?.current ?? 0;
    nyala.emissiveIntensity = 0.18 + d * 1.5;
    o.hati.scale.setScalar(1 + d * 0.16);
  });
  const lengan = (n: 'ki' | 'ka') => (
    <group ref={ref(`${n}1`)}>
      <Diam n="lengan1" b={lengan1} m={VINIL} />
      <group ref={ref(`${n}2`)}>
        <Diam n="siku" b={siku} m={LOGAM} />
        <Diam n="lengan2" b={lengan2} m={VINIL} />
        <Diam n="pergelangan" b={pergelangan} m={LOGAM} />
        <group position={[0, -LB, 0]} ref={ref(`${n}3`)}><Diam n={`tangan-${n}`} b={tangan(n === 'ki' ? -1 : 1)} m={VINIL} /></group>
      </group>
    </group>
  );
  return (
    <group>
      <group ref={ref('badan')} position={[0, HIP, 0]}>
        <Diam n="badan-robot" b={badan} m={VINIL} />
        <Diam n="badan-besi" b={badanBesi} m={LOGAM} />
        <mesh ref={ref('hati')} geometry={hatiG} material={nyala} position={[-0.235, 0.71, 0.5]} />
        <group ref={ref('kunci')} position={[0, 0.72, -0.66]}><Diam n="kunci" b={kunci} m={VINIL} /></group>
        <group ref={ref('kepala')} position={[0, 1.36, 0]}>
          <Diam n="kepala-robot" b={kepala} m={VINIL} />
          <Diam n="layar-robot" b={layar} m={LAYAR} bayang={false} />
          <group position={[0, 0.66, 0.635]}>
            <group ref={ref('mata')}>
              {[-0.27, 0.27].map((x) => (
                <React.Fragment key={x}>
                  <mesh position={[x, 0, 0]} scale={[0.092, 0.135, 0.012]} geometry={bulat} material={CAHAYA} />
                  <mesh position={[x + 0.032, 0.05, 0.012]} scale={[0.026, 0.034, 0.006]} geometry={bulat} material={sinar('#ffffff', 1.4)} />
                </React.Fragment>
              ))}
            </group>
            <group ref={ref('riang')} visible={false}>
              {[-0.27, 0.27].map((x) => <mesh key={x} position={[x, -0.03, 0]} scale={[1, 1.1, 0.4]} geometry={alisG} material={CAHAYA} />)}
            </group>
            {[-0.42, 0.42].map((x) => <mesh key={x} position={[x, -0.15, -0.002]} scale={[0.07, 0.042, 0.006]} geometry={bulat} material={PIPI} />)}
            <group position={[0, -0.12, 0]}>
              <mesh ref={ref('senyum')} rotation={[0, 0, Math.PI]} scale={[1, 0.8, 0.4]} geometry={senyum} material={CAHAYA} />
              <group ref={ref('tawa')} visible={false}>
                <mesh geometry={tawa} material={CAHAYA} position={[0, 0.03, 0]} />
                <mesh geometry={bulat} material={sinar('#ff8a94', 1)} position={[0, -0.075, 0.004]} scale={[0.07, 0.035, 0.004]} />
              </group>
            </group>
          </group>
          <group ref={ref('antena')} position={[0, 1.27, 0]}>
            <Diam n="pegas" b={pegas} m={LOGAM} />
            <mesh position={[0, 0.36, 0]} castShadow geometry={bulat} material={nyala} scale={0.125} />
          </group>
        </group>
        {lengan('ki')}
        {lengan('ka')}
      </group>
      {(['ki', 'ka'] as const).map((n) => (
        <React.Fragment key={n}>
          <group ref={ref(`k${n}1`)}>
            <Diam n="paha" b={paha} m={CAT} />
            <group ref={ref(`k${n}2`)}><Diam n="lutut" b={lutut} m={VINIL} /><Diam n="betis" b={betis} m={VINIL} /></group>
          </group>
          <group ref={ref(`s${n}`)}><Diam n="sepatu" b={sepatu} m={VINIL} /></group>
        </React.Fragment>
      ))}
    </group>
  );
};

/* --- instruments; both are struck at y = 1.02 in robot units ----------------- */
const drum = () => [
  part(silinder(0.62, 0.56, 0.8, 44), '#2f74c8', { p: [0, 0.44, 0] }),
  ...[0.08, 0.86].map((y) => part(cincin(y > 0.5 ? 0.625 : 0.57, 0.06, 48), '#f7c948', { p: [0, y, 0], r: [Math.PI / 2, 0, 0] })),
  ...Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return part(silinder(0.022, 0.022, 0.78, 8), '#f8f4ea', { p: [Math.cos(a) * 0.605, 0.47, Math.sin(a) * 0.605], r: [Math.sin(a) * -0.07 + 0.0, 0, Math.cos(a) * -0.07 * -1] });
  }),
];
/** `getar` 0…1 pushes the skin down. */
export const Drum: React.FC<{ getar: React.RefObject<number> }> = ({ getar }) => {
  const k = useRef<THREE.Mesh>(null);
  useFrame(() => {
    k.current!.position.y = 0.89 - getar.current * 0.022;
    k.current!.scale.set(1 + getar.current * 0.03, 1, 1 + getar.current * 0.03);
  });
  return (
    <group>
      <Diam n="drum" b={drum} m={CAT} />
      <mesh ref={k} receiveShadow castShadow><cylinderGeometry args={[0.58, 0.58, 0.05, 44]} /><meshStandardMaterial color="#fdf8ec" roughness={0.6} /></mesh>
    </group>
  );
};
const xilofon = () => [
  ...[-1, 1].flatMap((k) => [
    part(kotak(1.5, 0.14, 0.12, 0.04), '#c98f4e', { p: [0, 0.78, k * 0.3] }),
    ...[-1, 1].map((l) => part(silinder(0.055, 0.07, 0.74, 16), '#c98f4e', { p: [l * 0.62, 0.37, k * 0.3] })),
  ]),
  ...['#e2574c', '#f0a72c', '#3f9f5c', '#2f74c8', '#8a63b8'].filter((_, i) => i !== 2).map((c, i) => part(kotak(0.22, 0.07, 1.02 - (i > 1 ? i + 1 : i) * 0.09, 0.03), c, { p: [-0.56 + (i > 1 ? i + 1 : i) * 0.28, 0.9, 0] })),
];
export const Xilofon: React.FC<{ getar: React.RefObject<number> }> = ({ getar }) => {
  const k = useRef<THREE.Mesh>(null);
  useFrame(() => {
    k.current!.position.y = 0.9 - getar.current * 0.05;
    (k.current!.material as THREE.MeshStandardMaterial).emissiveIntensity = getar.current * 0.9;
  });
  return (
    <group>
      <Diam n="xilofon" b={xilofon} m={CAT} />
      <mesh ref={k} castShadow receiveShadow><boxGeometry args={[0.22, 0.07, 0.84]} /><meshStandardMaterial color="#3f9f5c" emissive="#7fe39b" roughness={0.45} /></mesh>
    </group>
  );
};
