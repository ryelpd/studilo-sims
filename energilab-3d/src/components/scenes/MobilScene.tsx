import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { DORONG, ENERGI, jarakMobil, lamaMobil, tempuhMobil } from '../../math/energi';
import { klik } from '../../math/sfx';
import { angin, lepaskan, mobilSampai } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { Diam } from '../three/alat';
import { Ruas, Teks, type Pt } from '../three/dasar';
import { Kertas, Tanda, ketukan, useKanvas } from '../three/kertas';
import { LOGAM, batang, bola, cincin, kotak, part, silinder } from '../three/model';
import { sinar } from '../three/partikel';
import { Ruang } from '../three/Ruang';

/* ============================================================================
 * Modul 3, rubber-band car. One "driver" (`Mobil`) moves everything in one
 * frame: it winds the rubber, crouches, shoots off, rolls out and drives back.
 * Wheels turn exactly as far as the car moves; the body hangs on a spring.
 * ========================================================================== */

const CM = 0.145;
const X0 = -7.4; // start line = nose of the car
const LAJUR = -0.4; // z of the lane
const [RB, RD] = [0.64, 0.46]; // rear and front wheel
const [PB, PD] = [-2.45, -0.62]; // rear and front axle
const KAIT = -1.42; // hook that holds the rubber
const JONGKOK = 0.24; // seconds of crouching before the start
const R90 = Math.PI / 2;
const px = (cm: number) => X0 + cm * CM;
const halus = (t: number) => t * t * (3 - 2 * t);

/* ------------------------------------------------- the car */
const GEO_BAN = (() => {
  const v = [[0.7, -0.15], [0.86, -0.17], [0.96, -0.14], [1, -0.08], [1, 0.08], [0.96, 0.14], [0.86, 0.17], [0.7, 0.15]].map(([r, y]) => new THREE.Vector2(r, y));
  return () => new THREE.LatheGeometry(v, 52).rotateX(R90);
})();
/** Tyre with a ribbed bottle cap as rim; the white spokes show how it turns. */
const roda = () => [
  part(GEO_BAN(), '#2f343a'),
  ...Array.from({ length: 26 }, (_, i) => part(kotak(0.05, 0.075, 0.3, 0.015), '#24282d', { p: [Math.cos((i / 26) * Math.PI * 2) * 0.99, Math.sin((i / 26) * Math.PI * 2) * 0.99, 0], r: [0, 0, (i / 26) * Math.PI * 2] })),
  part(silinder(0.72, 0.72, 0.24, 44), '#f2b02c', { r: [R90, 0, 0] }),
  ...Array.from({ length: 22 }, (_, i) => part(kotak(0.06, 0.06, 0.29, 0.02), '#e39b1c', { p: [Math.cos((i / 22) * Math.PI * 2) * 0.69, Math.sin((i / 22) * Math.PI * 2) * 0.69, 0] })),
  ...[0, 1, 2].map((i) => part(kotak(1.12, 0.15, 0.275, 0.05), '#ffffff', { r: [0, 0, (i * Math.PI) / 3] })),
  part(silinder(0.19, 0.19, 0.34, 28), '#d9403a', { r: [R90, 0, 0] }),
];
const KAYU = '#dcae73';
const rangka = () => [
  part(kotak(2, 0.16, 0.98, 0.06), KAYU, { p: [-1.02, 0.78, 0] }),
  // fork that leaves the rear axle and its rubber in view
  ...[-1, 1].map((k) => part(kotak(1.16, 0.18, 0.2, 0.06), KAYU, { p: [-2.32, 0.77, k * 0.39] })),
  part(kotak(0.34, 0.34, 0.5, 0.06), '#c08f52', { p: [PD, 0.58, 0] }),
  // streamlined body: long nose, seat, tail
  part(bola(44, 26), '#2f6fc4', { p: [-0.72, 0.94, 0], s: [0.8, 0.36, 0.42] }),
  part(kotak(0.86, 0.34, 0.8, 0.14), '#2f6fc4', { p: [-1, 0.98, 0] }),
  part(bola(30, 20), '#2f6fc4', { p: [-1.28, 1.08, 0], s: [0.26, 0.32, 0.34] }),
  part(bola(44, 26), '#f7f4ec', { p: [-0.72, 0.945, 0], s: [0.806, 0.366, 0.13] }),
  part(silinder(0.27, 0.27, 0.05, 32), '#23364f', { p: [-0.98, 1.15, 0] }),
  part(cincin(0.27, 0.035, 36), '#f7f4ec', { p: [-0.98, 1.17, 0], r: [R90, 0, 0] }),
  ...[-1, 1].flatMap((k) => [part(silinder(0.17, 0.17, 0.03, 32), '#ffffff', { p: [-1.04, 0.98, k * 0.4], r: [R90, 0, 0] }), part(silinder(0.09, 0.09, 0.035, 24), '#d9403a', { p: [-1.04, 0.98, k * 0.402], r: [R90, 0, 0] })]),
  part(kotak(0.14, 0.34, 0.22, 0.04), '#c08f52', { p: [KAIT - 0.12, 0.98, 0] }),
];
const pengemudi = () => [
  part(bola(24, 16), '#e2653a', { p: [0, 0.02, 0], s: [0.2, 0.2, 0.24] }),
  part(bola(30, 20), '#c98a5c', { p: [0.02, 0.36, 0], s: 0.24 }),
  part(new THREE.SphereGeometry(1, 36, 18, 0, 7, 0, 1.75), '#d9403a', { p: [-0.02, 0.4, 0], r: [0, 0, 0.2], s: 0.285 }),
  part(new THREE.SphereGeometry(1, 36, 18, -0.28, 0.56, 0, 1.7), '#f7f4ec', { p: [-0.02, 0.4, 0], r: [0, R90, 0.2], s: 0.29 }),
  ...[-1, 1].flatMap((k) => [part(bola(12, 10), '#33261d', { p: [0.245, 0.35, k * 0.09], s: 0.032 })]),
  part(cincin(0.075, 0.013, 16, Math.PI), '#7a3b26', { p: [0.232, 0.28, 0], r: [0, R90, Math.PI] }),
];
/** Rubber between hook and axle, one unit long; the morph lets it hang slack. */
const GEO_KARET = (() => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 12, 24, true).rotateZ(R90).translate(0.5, 0, 0);
  const p = g.attributes.position;
  const d = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i);
    d[i * 3 + 1] = -4 * s * (1 - s);
  }
  g.morphAttributes.position = [new THREE.BufferAttribute(d, 3)];
  g.morphTargetsRelative = true;
  return g;
})();
const BAHAN_KARET = new THREE.MeshPhysicalMaterial({ color: '#e2453c', roughness: 0.45, clearcoat: 0.5 });

/* ------------------------------------------------- what the car leaves behind */
interface Butir { x: number; y: number; z: number; vx: number; vy: number; vz: number; u: number; lama: number; r: number }
const O = new THREE.Object3D();
const BULAT = new THREE.SphereGeometry(1, 14, 10);
const DEBU = new THREE.MeshStandardMaterial({ color: '#d9d2c6', roughness: 1, transparent: true, opacity: 0.6, depthWrite: false });
const kolam = (n: number): Butir[] => Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, u: 1, lama: 1, r: 0 }));
function lahir(k: Butir[], b: Omit<Butir, 'u'>) {
  const i = k.reduce((m, q, j) => (q.u > k[m].u ? j : m), 0);
  k[i] = { ...b, u: 0 };
}
/** Draws a pool; `besar` gives the size over its life. Returns whether something is still alive. */
function gambar(m: THREE.InstancedMesh, k: Butir[], dt: number, besar: (u: number) => number) {
  let ada = false;
  k.forEach((b, i) => {
    if (b.u < 1) {
      b.u = Math.min(1, b.u + dt / b.lama);
      const rem = Math.exp(-dt * 2.4);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.vx *= rem;
      b.vy *= rem;
      b.vz *= rem;
      ada = true;
    }
    O.position.set(b.x, b.y, b.z);
    O.scale.setScalar(b.u < 1 ? b.r * besar(b.u) : 0);
    O.updateMatrix();
    m.setMatrixAt(i, O.matrix);
  });
  m.instanceMatrix.needsUpdate = true;
  return ada;
}
const acak = (a: number, b: number) => a + Math.random() * (b - a);

/** The distance so far, written above the driving car. */
const Jarak: React.FC<{ tulis: React.RefObject<(cm: number) => void> }> = ({ tulis }) => {
  const [cm, set] = useState(0);
  tulis.current = set;
  return cm > 0 ? <Tanda at={[-1, 2.35, 0]} kuat>{`${cm} cm`}</Tanda> : null;
};

const Mobil: React.FC = () => {
  const { tarik, jalan, sampai } = angin.use((s) => s);
  const partikel = useUi((s) => s.partikel);
  const invalidate = useThree((s) => s.invalidate);
  const mobil = useRef<THREE.Group>(null);
  const badan = useRef<THREE.Group>(null);
  const kepala = useRef<THREE.Group>(null);
  const antena = useRef<THREE.Group>(null);
  const depan = useRef<THREE.Group>(null);
  const [putarD, putarB, gulung] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Mesh>(null)];
  const pita = useRef<THREE.Group>(null);
  const jejak = useRef<THREE.Mesh>(null);
  const penunjuk = useRef<THREE.Mesh>(null);
  const garis = useRef<THREE.Group>(null);
  const [mGerak, mDebu] = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const kGerak = useMemo(() => kolam(54), []);
  const kDebu = useMemo(() => kolam(22), []);
  const tulis = useRef<(cm: number) => void>(() => undefined);
  // x = how far the nose is from the start line, teg = turns of rubber on the axle
  const s = useRef({ t: 0, x: 0, x0: 0, v: 0, teg: tarik, teg0: tarik, rodaB: 0, rodaD: 0, miring: 0, vMiring: 0, kepala: 0, vKepala: 0, antena: 0, vAntena: 0, lahirX: 0, cm: 0 });

  useEffect(() => {
    const q = s.current;
    q.t = 0;
    q.x0 = q.x;
    q.teg0 = q.teg;
    q.lahirX = 0;
    invalidate();
  }, [jalan, invalidate]);
  useEffect(() => invalidate(), [tarik, sampai, invalidate]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    if (dt <= 0) return;
    const q = s.current;
    const lari = jalan > 0 && !sampai;
    const [xLama, vLama, tegLama] = [q.x, q.v, q.teg];
    const jauh = jarakMobil(tarik) * CM;
    let dorong = 0;
    if (lari) {
      q.t += dt;
      const ancang = q.x0 - 0.2;
      if (q.t < JONGKOK) q.x = q.x0 + (ancang - q.x0) * halus(q.t / JONGKOK);
      else {
        const u = Math.min(1, (q.t - JONGKOK) / lamaMobil(tarik));
        q.x = ancang + (jauh - ancang) * tempuhMobil(u);
        dorong = Math.max(0, 1 - u / DORONG);
        q.teg = q.teg0 * dorong ** 1.4;
        if (u >= 1) {
          q.vMiring -= 0.3; // a last little nod
          mobilSampai();
        }
      }
    } else if (!sampai) {
      // back to the start, then wind the rubber pull by pull
      const siap = Math.abs(q.x) < 0.8;
      if (siap && q.teg !== tarik) {
        const d = tarik - q.teg;
        q.teg = Math.abs(d) < dt * 3.4 ? tarik : q.teg + Math.sign(d) * dt * 3.4;
        if (d > 0 && Math.floor(q.teg - 0.5) > Math.floor(tegLama - 0.5)) klik();
      }
      const tarikan = Math.sin(Math.PI * (q.teg % 1)) ** 2;
      const ke = -0.1 * q.teg - 0.22 * tarikan;
      q.x += (ke - q.x) * (1 - Math.exp(-dt * (siap ? 14 : 5)));
      if (Math.abs(ke - q.x) < 0.002) q.x = ke;
      // the rear wheels are turned backwards by hand
      q.rodaB += (q.teg - tegLama) * Math.PI * 2;
    }
    const dx = q.x - xLama;
    q.v = dx / dt;
    q.rodaB -= dx / RB;
    q.rodaD -= dx / RD;

    // body, driver and antenna on springs, driven by the acceleration
    const a = Math.max(-26, Math.min(26, (q.v - vLama) / dt));
    const pegas = (k: 'miring' | 'kepala' | 'antena', vk: 'vMiring' | 'vKepala' | 'vAntena', ke: number, kaku: number, redam: number) => {
      q[vk] += ((ke - q[k]) * kaku - q[vk] * redam) * dt;
      q[k] += q[vk] * dt;
    };
    const beban = lari && q.t < JONGKOK ? 0.05 : 0;
    pegas('miring', 'vMiring', a * 0.0062 + beban + (jalan ? 0 : q.teg * 0.006), 130, 11);
    pegas('kepala', 'vKepala', a * 0.016, 90, 9);
    pegas('antena', 'vAntena', a * 0.022 + q.v * 0.04, 70, 5);

    mobil.current!.position.x = X0 + q.x;
    const getar = Math.min(1, Math.abs(q.v) / 8) * 0.012;
    badan.current!.rotation.z = Math.max(-0.07, Math.min(0.2, q.miring));
    badan.current!.position.y = RB + getar * Math.sin(q.x * 9);
    depan.current!.position.y = RD + Math.max(0, q.miring - 0.075) * 1.9; // a small wheelie
    kepala.current!.rotation.z = Math.max(-0.35, Math.min(0.4, q.kepala));
    antena.current!.rotation.z = Math.max(-0.7, Math.min(0.9, q.antena));
    putarB.current!.rotation.z = q.rodaB;
    putarD.current!.rotation.z = q.rodaD;

    // rubber: thin and straight when wound, thick and slack when empty
    const tegang = Math.min(1, q.teg / 1.2);
    gulung.current!.scale.set(1 + q.teg * 0.3, 1, 1 + q.teg * 0.3);
    pita.current!.children.forEach((c) => {
      const m = c as THREE.Mesh;
      const r = 0.062 - 0.03 * (q.teg / 5);
      m.scale.set(m.scale.x, r, r);
      m.morphTargetInfluences![0] = ((1 - tegang) * 0.17) / r;
    });

    // green ribbon and pointer on the ruler
    const maju = Math.max(0, Math.min(q.x, jauh));
    jejak.current!.scale.x = Math.max(0.0001, maju);
    jejak.current!.position.x = X0 + maju / 2;
    jejak.current!.visible = maju > 0.02;
    penunjuk.current!.position.x = X0 + maju;
    const cm = sampai || !jalan ? 0 : Math.round(maju / CM);
    if (cm !== q.cm) tulis.current((q.cm = cm));

    // streaks of air behind the car
    const cepat = Math.max(0, Math.min(1, (q.v - 2.4) / 7));
    garis.current!.visible = partikel && cepat > 0.02;
    garis.current!.children.forEach((c, i) => {
      const p = (c as THREE.Mesh).scale;
      p.x = cepat * (1.5 + 0.9 * Math.sin(i * 2.1 + q.x * 1.7));
      c.position.x = -3 - p.x / 2 - (i % 3) * 0.18;
    });
    // beads of motion energy and dust are born along the road, not at a fixed clock
    if (lari && partikel) {
      while (q.x - q.lahirX > 0.2) {
        q.lahirX += 0.2;
        const k = Math.random() < 0.5 ? -1 : 1;
        lahir(kGerak, { x: X0 + q.lahirX + PB - 0.4, y: acak(0.35, 1.05), z: LAJUR + k * acak(0.15, 0.75), vx: acak(0.6, 1.8), vy: acak(0.2, 0.9), vz: k * acak(0.1, 0.5), lama: acak(0.6, 1.1), r: acak(0.075, 0.125) });
      }
    }
    if (dorong > 0.05 && q.v > 0.3 && Math.random() < dt * 34) {
      const k = Math.random() < 0.5 ? -1 : 1;
      lahir(kDebu, { x: X0 + q.x + PB - 0.3, y: 0.14, z: LAJUR + k * 0.66, vx: acak(-2.6, -0.8), vy: acak(0.25, 0.8), vz: k * acak(0, 0.5), lama: acak(0.5, 0.9), r: acak(0.12, 0.24) });
    }
    const adaG = gambar(mGerak.current!, kGerak, dt, (u) => Math.min(1, u * 8) * (1 - u) ** 0.8);
    const adaD = gambar(mDebu.current!, kDebu, dt, (u) => (0.35 + 0.9 * u) * (1 - u) ** 0.6);

    const goyang = Math.abs(q.vMiring) + Math.abs(q.vKepala) + Math.abs(q.vAntena) + Math.abs(q.v);
    if (lari || adaG || adaD || goyang > 0.004 || (!jalan && q.teg !== tarik)) invalidate();
  });

  return (
    <>
      <group ref={mobil} position={[X0, 0.05, LAJUR]} {...ketukan(() => void (!jalan && lepaskan()))}>
        <mesh position={[-1.5, 0.9, 0]} visible={false}><boxGeometry args={[3.6, 2.2, 2.4]} /></mesh>
        {/* the body tips about the rear axle */}
        <group ref={badan} position={[PB, RB, 0]}>
          <group position={[-PB, -RB, 0]}>
            <Diam n="mobil-rangka" b={rangka} />
            <Diam n="mobil-logam" m={LOGAM} b={() => [...batang([KAIT, 1, 0], [KAIT, 1.16, 0], 0.03, '#cdd3d8'), part(cincin(0.07, 0.026, 24, 4.6), '#cdd3d8', { p: [KAIT, 1.0, 0], r: [0, 0, 0.6] }), ...[-1, 1].map((k) => part(silinder(0.06, 0.06, 0.03, 18), '#cdd3d8', { p: [-1.9, 0.875, k * 0.39] }))]} />
            <mesh position={[-0.7, 1.24, 0]} rotation={[0, 0, -0.5]} renderOrder={3}><sphereGeometry args={[0.27, 28, 14, -1.15, 2.3, 0.5, 1.05]} /><meshPhysicalMaterial color="#cfe8f6" roughness={0.05} clearcoat={1} transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} /></mesh>
            <group ref={kepala} position={[-0.98, 1.2, 0]}><Diam n="mobil-sopir" b={pengemudi} /></group>
            <group ref={antena} position={[-2.8, 0.84, -0.39]}>
              <Diam n="mobil-antena" b={() => [...batang([0, 0, 0], [0, 1.15, 0], 0.018, '#8d959c'), part(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 3), '#f2b02c', { p: [-0.13, 1.02, 0], r: [R90, R90, 0], s: [1, 1, 1.15] }), part(bola(14, 10), '#d9403a', { p: [0, 1.17, 0], s: 0.045 })]} />
            </group>
            <group ref={pita}>
              {[-1, 1].map((k) => <mesh key={k} args={[GEO_KARET, BAHAN_KARET]} castShadow position={[PB, 0.68 + 0.09 * k, k * 0.045]} rotation-z={Math.atan2(1.0 - (0.68 + 0.09 * k), KAIT - PB)} scale={[Math.hypot(1.0 - (0.68 + 0.09 * k), KAIT - PB), 0.05, 0.05]} />)}
            </group>
          </group>
        </group>
        <group ref={depan} position={[PD, RD, 0]}>
          <group ref={putarD}>
            <Diam n="poros-depan" m={LOGAM} b={() => [part(silinder(0.045, 0.045, 1.5, 16), '#aab1b6', { r: [R90, 0, 0] })]} />
            {[-1, 1].map((k) => <Diam key={k} n="roda-karet" b={roda} position={[0, 0, k * 0.68]} scale={[RD, RD, 0.72]} />)}
          </group>
        </group>
        <group position={[PB, RB, 0]}>
          <group ref={putarB}>
            <Diam n="poros-belakang" m={LOGAM} b={() => [part(silinder(0.055, 0.055, 1.6, 16), '#aab1b6', { r: [R90, 0, 0] })]} />
            <mesh ref={gulung} rotation-x={R90} material={BAHAN_KARET} castShadow><cylinderGeometry args={[0.085, 0.085, 0.34, 26]} /></mesh>
            {[-1, 1].map((k) => <Diam key={k} n="roda-karet" b={roda} position={[0, 0, k * 0.74]} scale={[RB, RB, 0.95]} />)}
          </group>
        </group>
        <group ref={garis} visible={false}>
          {[[0.45, 0.85], [0.8, -0.8], [1.15, 0.5], [1.4, -0.35], [0.62, 0.1]].map(([y, z], i) => <mesh key={i} position={[-3, y, z]} material={sinar(ENERGI.gerak.warna, 1.25, 0.5)}><boxGeometry args={[1, 0.028, 0.028]} /></mesh>)}
        </group>
        <Jarak tulis={tulis} />
      </group>
      <mesh ref={jejak} position={[X0, 0.056, 1.5]} rotation-x={-R90} visible={false}><planeGeometry args={[1, 0.17]} /><meshBasicMaterial color={ENERGI.gerak.warna} polygonOffset polygonOffsetFactor={-3} /></mesh>
      <mesh ref={penunjuk} position={[X0, 0.09, 1.2]} castShadow><cylinderGeometry args={[0.24, 0.24, 0.07, 3]} /><meshStandardMaterial color={ENERGI.gerak.warna} roughness={0.45} /></mesh>
      <instancedMesh ref={mGerak} args={[BULAT, sinar(ENERGI.gerak.warna), 54]} frustumCulled={false} visible={partikel} />
      <instancedMesh ref={mDebu} args={[BULAT, DEBU, 22]} frustumCulled={false} renderOrder={2} />
    </>
  );
};

/* ------------------------------------------------- flag at every result */
const Bendera: React.FC<{ jarak: number; tarik: number; kini: boolean }> = ({ jarak, tarik, kini }) => {
  const g = useRef<THREE.Group>(null);
  const kain = useRef<THREE.Group>(null);
  const t = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [invalidate]);
  useFrame((_, dt) => {
    const gerak = t.current < 1.8;
    t.current += Math.min(dt, 0.04);
    const u = t.current;
    // springs up a little too far, then the cloth swings out
    g.current!.scale.setScalar(Math.max(0.001, 1 - Math.exp(-u * 7) * Math.cos(u * 13)));
    kain.current!.rotation.y = gerak ? Math.exp(-u * 2.2) * 0.9 * Math.sin(u * 9) : 0;
    if (gerak) invalidate();
  });
  return (
    <group position={[px(jarak), 0.04, -2.05]}>
      <group ref={g} scale={0.001}>
        <Diam n="bendera-tiang" b={() => [part(silinder(0.24, 0.29, 0.12, 28), '#cfa269', { p: [0, 0.06, 0] }), ...batang([0, 0.1, 0], [0, 1.95, 0], 0.036, '#e2bd8a'), part(bola(16, 12), '#d9403a', { p: [0, 1.98, 0], s: 0.075 })]} />
        <group ref={kain} position={[0, 1.58, 0]}>
          <Diam n={kini ? 'bendera-kini' : 'bendera-lama'} b={() => [part(kotak(1.06, 0.6, 0.035, 0.015), kini ? '#26477d' : '#ffffff', { p: [0.56, 0, 0] })]} />
          <group position={[0.56, 0, 0.022]} rotation-x={R90}><Teks at={[0, 0]} s={0.42} y={0.004} warna={kini ? '#ffffff' : '#26477d'}>{`${tarik}×`}</Teks></group>
        </group>
      </group>
      {kini && <Tanda at={[0.3, 2.55, 0]} kuat>{`${jarak} cm`}</Tanda>}
    </group>
  );
};

/* ------------------------------------------------- printed lane */
const [LW, LH] = [20.4, 2.5];
const Lajur: React.FC = () => {
  const P = 96;
  const kiri = X0 - 3.5;
  const tex = useKanvas(LW * P, LH * P, (g) => {
    const { width: W, height: H } = g.canvas;
    const x = (cm: number) => (px(cm) - kiri) * P;
    g.fillStyle = '#d3dce5';
    g.fillRect(0, 0, W, H);
    // every other 10 cm a shade darker, so that the eye can count along
    g.fillStyle = '#c6d1dc';
    for (let i = 0; i < 11; i += 2) g.fillRect(x(i * 10), 0, 10 * CM * P, H);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0.09 * P, W, 0.07 * P);
    g.fillRect(0, H - 0.16 * P, W, 0.07 * P);
    for (let q = x(0) + 0.75 * P; q < W; q += 0.9 * P) g.fillRect(q, H / 2 - 0.035 * P, 0.5 * P, 0.07 * P);
    // chequered start line
    const n = 10;
    const k = (H - 0.32 * P) / n;
    for (let a = 0; a < 2; a++)
      for (let b = 0; b < n; b++) {
        g.fillStyle = (a + b) % 2 ? '#ffffff' : '#33383f';
        g.fillRect(x(0) + a * k, 0.16 * P + b * k, k + 0.5, k + 0.5);
      }
  }, []);
  return (
    <mesh position={[kiri + LW / 2, 0.047, LAJUR]} rotation-x={-R90} receiveShadow>
      <planeGeometry args={[LW, LH]} />
      <meshStandardMaterial map={tex} roughness={0.9} polygonOffset polygonOffsetFactor={-1} />
    </mesh>
  );
};

export const MobilScene: React.FC = () => {
  const { catat, tarik, sampai } = angin.use((s) => s);
  return (
    <Ruang key="mobil" bingkai={{ w: 23.4, h: 8, at: [-0.3, 0.7, 0.2], iso: [0, 7.4, 14], tepat: [0, 16, 0.2] }}>
      <Kertas w={21.4} d={8.8} x={-0.5} z={0.6} bawah judul="Mobil Karet" catatan="Energi karet → energi gerak" />
      <Lajur />
      <Ruas r={[[[X0, -1.62], [px(112), -1.62]], ...Array.from({ length: 23 }, (_, i): [Pt, Pt] => [[px(i * 5), -1.62], [px(i * 5), i % 2 ? -1.78 : -1.98]])]} warna="#45433f" w={0.05} />
      {Array.from({ length: 12 }, (_, i) => <Teks key={i} at={[px(i * 10), -2.32]} s={0.44}>{i * 10}</Teks>)}
      <Teks at={[px(114), -2.32]} s={0.38} rata="kiri" warna="#6b6862">cm</Teks>
      {catat.map((c) => <Bendera key={c.tarik} jarak={c.jarak} tarik={c.tarik} kini={c.tarik === tarik && sampai} />)}
      <Mobil />
    </Ruang>
  );
};
