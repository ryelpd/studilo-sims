import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Diam } from './alat';
import { DOF, HALUS, batang, bola, gradasi, kotak, part, putar, silinder } from './model';
import { papan, type Geo } from './barang';
import type { Waktuku } from './waktu';

/* A little house under a paper sky: sun and moon ride on one big wheel, once around in 24 hours. */

const LANGIT_R = 3.05;
const pulau = (): Geo => [
  part(putar([[0, 0], [2.9, 0], [3.0, 0.08], [2.96, 0.26], [2.8, 0.36], [0, 0.38]], 80), (v) => (v.y > 0.24 ? '#8cc466' : '#a9713f'), { s: [1, 1, 0.62] }),
  part(kotak(0.44, 0.05, 1.05, 0.02), '#ecd9ae', { p: [-0.2, 0.395, 1.08] }),
  ...[-2.3, -1.95, 1.9, 2.25].flatMap((x) => [part(kotak(0.13, 0.42, 0.05, 0.02), '#fff8ea', { p: [x, 0.58, 0.98 - Math.abs(x) * 0.12] })]),
  ...[-2.12, 2.08].flatMap((x) => [0.5, 0.66].map((y) => part(kotak(0.62, 0.06, 0.04, 0.015), '#fff8ea', { p: [x, y, 0.72] }))),
  ...[[-1.3, 1.25, '#e2453c'], [-1.05, 1.36, '#ffd23f'], [0.62, 1.38, '#f08cc6'], [0.86, 1.28, '#e2453c'], [1.5, 1.12, '#ffd23f']].flatMap(([x, z, w]) => [...batang([x as number, 0.36, z as number], [x as number, 0.54, z as number], 0.014, '#4c9b3c'), part(bola(12, 8), w as string, { p: [x as number, 0.57, z as number], s: [0.065, 0.045, 0.065] })]),
];
const rumah = (): Geo => [
  part(kotak(1.7, 1.12, 1.1, 0.04), '#fff1d2', { p: [-0.2, 0.92, 0] }),
  papan([[-1.12, 0], [1.12, 0], [0.7, 0.72], [-0.7, 0.72]], 1.44, 0.04, '#d5563f', { p: [-0.2, 1.46, 0] }, true),
  part(kotak(0.26, 0.6, 0.26, 0.03), '#b9654a', { p: [0.36, 2.22, -0.16] }),
  part(kotak(0.32, 0.08, 0.32, 0.03), '#8a4632', { p: [0.36, 2.53, -0.16] }),
  part(kotak(0.38, 0.72, 0.06, 0.02), '#8a5629', { p: [-0.2, 0.73, 0.56] }),
  part(bola(10, 8), '#ffd45e', { p: [-0.07, 0.72, 0.6], s: 0.03 }),
  ...[-0.74, 0.34].flatMap((x) => [part(kotak(0.46, 0.46, 0.05, 0.02), '#ffffff', { p: [x, 1.0, 0.55] })]),
];
const kisi = (): Geo => [-0.74, 0.34].flatMap((x) => [part(kotak(0.035, 0.38, 0.03, 0.008), '#ffffff', { p: [x, 1.0, 0.6] }), part(kotak(0.38, 0.035, 0.03, 0.008), '#ffffff', { p: [x, 1.0, 0.6] })]);
const pohon = (): Geo => [
  part(putar([[0.2, 0], [0.13, 0.2], [0.1, 0.6], [0.12, 1.0]], 20), '#8a5c34', { p: [-1.85, 0.34, -0.1] }),
  ...([[-1.85, 1.75, -0.1, 0.62], [-2.2, 1.5, 0.05, 0.42], [-1.5, 1.52, 0.08, 0.42], [-1.88, 1.42, 0.3, 0.38]] as const).map(([x, y, z, r]) => part(bola(26, 18), (v) => gradasi('#4c9240', '#86c860', (v.y + 0.7) / 1.6), { p: [x, y, z], s: r })),
];
const tiangLampu = (): Geo => [
  ...batang([1.62, 0.36, 0.42], [1.62, 1.72, 0.42], 0.045, '#3b4a55'),
  part(silinder(0.12, 0.15, 0.1, 20), '#3b4a55', { p: [1.62, 0.41, 0.42] }),
  part(new THREE.ConeGeometry(0.24, 0.16, 24), '#3b4a55', { p: [1.62, 2.04, 0.42] }),
];
const matahari = (): Geo => [
  part(bola(36, 24), '#ffc933', { s: [0.5, 0.5, 0.2] }),
  ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return part(new THREE.ConeGeometry(0.1, i % 2 ? 0.2 : 0.3, 12), '#ffab2e', { p: [Math.sin(a) * (i % 2 ? 0.66 : 0.71), Math.cos(a) * (i % 2 ? 0.66 : 0.71), 0], r: [0, 0, -a], s: [1, 1, 0.6] }); }),
];
const bulan = (): Geo => [
  part(bola(36, 24), '#f4ecd0', { s: [0.48, 0.48, 0.2] }),
  ...([[-0.16, 0.14, 0.1], [0.14, -0.06, 0.13], [-0.08, -0.22, 0.07], [0.2, 0.24, 0.06]] as const).map(([x, y, r]) => part(silinder(r, r, 0.03, 22), '#ddd2ac', { p: [x, y, 0.175 - (x * x + y * y) * 0.28], r: [Math.PI / 2, 0, 0] })),
];
const awan = (): Geo => ([[0, 0, 0.3], [0.32, -0.05, 0.23], [-0.33, -0.05, 0.22], [0.14, 0.13, 0.22], [-0.14, 0.1, 0.2]] as const).map(([x, y, r]) => part(bola(20, 14), '#ffffff', { p: [x, y, 0], s: [r, r * 0.86, r * 0.42] }));

/** hour → sky at the horizon and at the top, daylight 0…1 */
const LANGIT: Array<[number, string, string]> = [[0, '#26366b', '#111d46'], [4.2, '#2f427c', '#17255a'], [5.4, '#f3a27c', '#4f6db4'], [6.6, '#ffe0ac', '#7fbdea'], [9, '#d3efff', '#62b5ee'], [14.5, '#d6f0ff', '#58aeea'], [16.8, '#ffe2a4', '#73b2e2'], [17.9, '#f8935f', '#56619f'], [19, '#4a4f93', '#222f69'], [21, '#26366b', '#111d46'], [24, '#26366b', '#111d46']];
const [A, B] = [new THREE.Color(), new THREE.Color()];
const ambil = (j: number, k: 1 | 2, out: THREE.Color) => {
  const i = Math.max(1, LANGIT.findIndex(([h]) => h >= j));
  return out.set(LANGIT[i - 1][k]).lerp(B.set(LANGIT[i][k]), (j - LANGIT[i - 1][0]) / (LANGIT[i][0] - LANGIT[i - 1][0]));
};
const halus = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b);

export const Desa: React.FC<{ t: Waktuku }> = ({ t }) => {
  const [srg, bln, bin, aw] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Points>(null), useRef<THREE.Group>(null)];
  const cahaya = useRef<THREE.PointLight>(null);
  const { papanLangit, u, kaca, lampu, bintang } = useMemo(() => {
    const u = { bawah: { value: new THREE.Color() }, atas: { value: new THREE.Color() } };
    const papanLangit = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, toneMapped: false, vertexShader: 'varying float h; void main(){ h = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `uniform vec3 bawah; uniform vec3 atas; varying float h; void main(){ gl_FragColor = vec4(mix(bawah, atas, smoothstep(0.0, ${LANGIT_R.toFixed(2)}, h)), 1.0); }` });
    const b = new THREE.BufferGeometry();
    const v: number[] = [];
    for (let i = 0; i < 46; i++) {
      const [a, r] = [0.1 + ((i * 0.618) % 1) * (Math.PI - 0.2), LANGIT_R * (0.42 + 0.52 * ((i * 0.7549) % 1))];
      v.push(Math.cos(a) * r, Math.sin(a) * r, 0.03);
    }
    b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    return { u, papanLangit, bintang: b, kaca: new THREE.MeshBasicMaterial({ toneMapped: false }), lampu: new THREE.MeshBasicMaterial({ toneMapped: false }) };
  }, []);
  useFrame(() => {
    const j = (((t.current % 1440) + 1440) % 1440) / 60;
    ambil(j, 1, u.bawah.value);
    ambil(j, 2, u.atas.value);
    // the sun is highest at noon and sits on the horizon at six
    const a = ((j - 12) / 24) * Math.PI * 2;
    const taruh = (g: THREE.Group, s: number) => {
      const y = Math.cos(s) * 2.12;
      g.position.set(Math.sin(s) * 2.3, y + 0.34, 0.24);
      const k = halus(y, -0.35, 0.35);
      g.scale.setScalar(Math.max(0.001, k));
      g.visible = k > 0.01;
    };
    taruh(srg.current!, a);
    taruh(bln.current!, a + Math.PI);
    srg.current!.rotation.z = -j * 0.5;
    const malam = 1 - halus(j, 5, 6.4) * (1 - halus(j, 17.4, 18.8));
    (bin.current!.material as THREE.PointsMaterial).opacity = malam;
    bin.current!.visible = malam > 0.01;
    aw.current!.position.x = -0.5 + (j - 12) * 0.13;
    aw.current!.scale.setScalar(Math.max(0.001, 1 - malam));
    // people are asleep after ten
    const lampuRumah = malam * (1 - halus(j, 21.6, 22.2) * (j > 12 ? 1 : 0)) * (j < 4.6 ? 0 : 1);
    kaca.color.set('#a9d8ee').lerp(A.set('#ffcf5e'), lampuRumah).multiplyScalar(0.62 + 0.75 * lampuRumah + 0.38 * (1 - malam));
    lampu.color.set('#f6f3e6').lerp(A.set('#ffdf8a'), malam).multiplyScalar(0.9 + malam * 0.9);
    cahaya.current!.intensity = malam * 5;
  });
  return (
    <group>
      <group position={[0, 0.3, -1.15]}>
        <mesh material={papanLangit}><circleGeometry args={[LANGIT_R, 80, 0, Math.PI]} /></mesh>
        <Diam n="langit-rangka" b={() => [part(new THREE.TorusGeometry(LANGIT_R, 0.07, 12, 90, Math.PI), '#fbf6ea'), part(kotak(LANGIT_R * 2 + 0.14, 0.14, 0.14, 0.05), '#fbf6ea')]} m={DOF} />
        <points ref={bin} geometry={bintang}><pointsMaterial color="#fff7d6" size={0.085} transparent toneMapped={false} depthWrite={false} /></points>
        <group ref={srg}><Diam n="matahari" b={matahari} bayang={false}><meshBasicMaterial vertexColors toneMapped={false} /></Diam></group>
        <group ref={bln}><Diam n="bulan" b={bulan} bayang={false}><meshBasicMaterial vertexColors toneMapped={false} /></Diam></group>
        <group ref={aw}><Diam n="awan" b={awan} m={DOF} position={[-1.0, 1.75, 0.34]} /><Diam n="awan" b={awan} m={DOF} position={[1.35, 1.35, 0.36]} scale={0.72} /></group>
      </group>
      <Diam n="pulau" b={pulau} m={DOF} />
      <Diam n="rumah" b={rumah} m={HALUS} />
      {[-0.74, 0.34].map((x) => <mesh key={x} material={kaca} position={[x, 1.0, 0.585]}><planeGeometry args={[0.38, 0.38]} /></mesh>)}
      <Diam n="kisi" b={kisi} />
      <Diam n="pohon" b={pohon} m={DOF} position={[-1.02, 0.14, 0.4]} scale={0.6} />
      <Diam n="tiang-lampu" b={tiangLampu} m={DOF} />
      <mesh material={lampu} position={[1.62, 1.86, 0.42]}><sphereGeometry args={[0.14, 20, 14]} /></mesh>
      <pointLight ref={cahaya} position={[1.62, 1.9, 0.7]} color="#ffcf6a" distance={3.4} decay={1.6} intensity={0} />
    </group>
  );
};
