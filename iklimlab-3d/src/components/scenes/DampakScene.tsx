import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { MAKS_NAIK, derajat, es, laut, parah, pucat, type Cuaca } from '../../math/iklim';
import { dampak } from '../../store/labStore';
import { Awan, Diam, MatahariGantung } from '../three/alat';
import * as A from '../three/alam';
import { Baki, Termometer } from '../three/alas';
import { AIR_HUJAN, Butir, turun } from '../three/gas';
import { Detak, dekat, type Daya } from '../three/gerak';
import { Kertas, Tanda, useKanvas } from '../three/kertas';
import { DOF, HALUS, bola, gradasi, kotak, part, silinder } from '../three/model';
import { Ruang } from '../three/Ruang';

/* Modul 1B: one warmer Earth, three places that change at the same time. `t` runs smoothly after the slider. */

const [W, D] = [6, 4.6];
const AIR = new THREE.MeshPhysicalMaterial({ color: '#4aa6dc', roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.6, envMapIntensity: 1.1, depthWrite: false });
const KOTAK = new THREE.BoxGeometry(1, 1, 1);

/* ------------------------------------------------- the pole */
const Kutub: React.FC<{ t: Daya }> = ({ t }) => {
  const [air, tebing, rakit, waktu] = [useRef<THREE.Mesh>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef(0)];
  const serpih = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    waktu.current += Math.min(dt, 0.05);
    const [w, e, h] = [waktu.current, es(t.current), 0.72 + 0.62 * laut(t.current)];
    air.current!.scale.set(W - 0.02, h, D - 0.02);
    air.current!.position.y = h / 2;
    tebing.current!.scale.set(0.34 + 0.66 * e, 0.22 + 0.78 * e, 0.34 + 0.66 * e);
    const s = 0.42 + 0.58 * e;
    rakit.current!.position.set(0.35 + 0.5 * (1 - e), h - 0.03 + 0.022 * Math.sin(w * 1.5), 0.85);
    rakit.current!.rotation.set(0.018 * Math.sin(w * 1.1), 0, 0.022 * Math.sin(w * 1.4 + 1));
    rakit.current!.children[0].scale.set(s, 1, s);
    serpih.current!.children.forEach((c, i) => {
      c.position.y = h - 0.02 + 0.02 * Math.sin(w * 1.3 + i * 2);
      c.scale.setScalar(Math.max(0.001, Math.min(1, (1 - e) * 3) * (1 - 0.55 * laut(t.current))));
    });
  });
  return (
    <>
      <Diam n="d-kutub" m={DOF} b={() => [part(kotak(W, 0.16, D, 0.03), '#5f7f95', { p: [0, 0.08, 0] }), part(kotak(1.7, 0.98, 1.9, 0.18), (v) => gradasi('#6f6a60', '#b9b2a2', v.y + 0.5), { p: [2.12, 0.5, -1.32] }), part(kotak(1.62, 0.1, 1.82, 0.05), '#f4f8fb', { p: [2.12, 1.01, -1.32] }), ...A.geser(A.rumah('#c94f3d', '#f3f7fa'), [2.12, 1.04, -1.45], 0.52),
        ...Array.from({ length: 8 }, (_, i) => part(silinder(0.055, 0.055, 0.2, 16), i % 2 ? '#ffffff' : '#e2453c', { p: [2.55, 0.26 + i * 0.2, 1.75] }))]} />
      <group ref={tebing} position={[-2.92, 0.1, -2.2]}>
        <Diam n="d-tebing" m={HALUS} b={() => [[0.95, 0.7, 1.35, 2.7], [2.3, 0.6, 1.15, 2], [0.75, 2, 1, 1.75], [3.35, 0.6, 0.8, 1.35], [1.8, 1.55, 0.95, 1.4]].map(([x, z, r, h], i) => part(new THREE.ConeGeometry(r, h, 7, 4), (v) => gradasi('#8fc4e4', '#ffffff', v.y / h + 0.6), { p: [x, h / 2, z], r: [0, i * 1.1, 0], flat: true }))} />
      </group>
      <group ref={serpih}>{[[-1.9, 1.5, 0.24], [-0.9, 1.9, 0.18], [1.6, 1.95, 0.2], [-2.3, 0.6, 0.2], [2.2, 0.35, 0.17]].map(([x, z, r], i) => <group key={i} position={[x, 0.7, z]}><Diam n={`d-serpih${i}`} b={() => [part(new THREE.IcosahedronGeometry(r, 0), '#ecf7fd', { s: [1, 0.45, 1], r: [0, i, 0], flat: true })]} /></group>)}</group>
      <group ref={rakit}>
        <group><Diam n="d-rakit" m={HALUS} b={() => [part(new THREE.CylinderGeometry(1.75, 1.6, 0.24, 11), (v) => gradasi('#a4d1ea', '#f9fcfe', v.y * 5 + 0.6), { s: [1.1, 1, 0.78], flat: true })]} /></group>
        <group position={[-0.02, 0.12, 0]} rotation-y={-0.3} scale={0.86}><Diam n="beruang" m={DOF} b={A.beruang} /></group>
      </group>
      <mesh ref={air} geometry={KOTAK} material={AIR} renderOrder={2} />
    </>
  );
};

/* ------------------------------------------------- the rice field */
const PETAK: Array<[number, number, number, number]> = [[-1.45, 0.95, 2.7, 2.2], [1.45, 0.95, 2.7, 2.2], [-1.45, -1.35, 2.7, 1.7]];
const PADI = PETAK.flatMap(([x, z, w, d]) => Array.from({ length: 6 * Math.round(d / 0.42) }, (_, i) => [x - w / 2 + 0.32 + (i % 6) * ((w - 0.64) / 5), z - d / 2 + 0.28 + Math.floor(i / 6) * ((d - 0.56) / (Math.round(d / 0.42) - 1))] as const));
const [HIJAU, KUNING, KERING] = ['#6fbf3f', '#dcbf4a', '#a88552'].map((c) => new THREE.Color(c));
const O = new THREE.Object3D();
const Desa: React.FC<{ t: Daya; banjir: Daya }> = ({ t, banjir }) => {
  const padi = useRef<THREE.InstancedMesh>(null);
  const [air, genang] = [useRef<THREE.Mesh>(null), useRef<THREE.Group>(null)];
  const waktu = useRef(0);
  const geo = useMemo(() => {
    const m = new Map<string, THREE.BufferGeometry[]>([['x', [0, 1.2, 2.5, 3.8, 5.1].map((f) => A.pelepah([0, 0, 0], f, 0.2, 0.42, 0.13, 0.035, '#d6dccc', '#ffffff')).concat([0.6, 3.1].map((f) => part(bola(8, 6), '#fff3c9', { p: [Math.cos(f) * 0.15, 0.4, Math.sin(f) * 0.15], s: [0.03, 0.08, 0.03] })))]]);
    return m.get('x')!;
  }, []);
  const g = useMemo(() => mergeAman(geo), [geo]);
  const daun = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), []);
  const retak = useMemo(() => new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }), []);
  useEffect(() => () => { daun.dispose(); retak.dispose(); g.dispose(); }, [daun, retak, g]);
  const tex = useKanvas(512, 420, (c) => {
    const { width: X, height: Y } = c.canvas;
    c.fillStyle = '#c79b66';
    c.fillRect(0, 0, X, Y);
    // plates of dry mud: cells of a shaken grid
    const n = [7, 6];
    const p = (i: number, j: number): [number, number] => [((i + 0.36 * Math.sin(i * 5.1 + j * 3.7)) / n[0]) * X, ((j + 0.36 * Math.cos(i * 2.9 + j * 4.3)) / n[1]) * Y];
    for (let i = -1; i <= n[0]; i++) for (let j = -1; j <= n[1]; j++) {
      const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
      const [mx, my] = [q.reduce((s, v) => s + v[0], 0) / 4, q.reduce((s, v) => s + v[1], 0) / 4];
      c.fillStyle = ['#d4ac78', '#cba06a', '#dcb583'][(i * 3 + j + 30) % 3];
      c.beginPath();
      q.forEach(([x, y], k) => c[k ? 'lineTo' : 'moveTo'](mx + (x - mx) * 0.9, my + (y - my) * 0.88));
      c.closePath();
      c.fill();
      c.strokeStyle = '#6b4526';
      c.lineWidth = 7;
      c.lineJoin = 'round';
      c.beginPath();
      q.forEach(([x, y], k) => c[k ? 'lineTo' : 'moveTo'](x, y));
      c.closePath();
      c.stroke();
    }
  }, []);
  retak.map = tex;
  useFrame((_, dt) => {
    waktu.current += Math.min(dt, 0.05);
    const [p, b] = [parah(t.current), banjir.current];
    const k = p * (1 - b); // drought
    const f = p * b; // flood
    if (k < 0.5) daun.color.lerpColors(HIJAU, KUNING, k * 2);
    else daun.color.lerpColors(KUNING, KERING, k * 2 - 1);
    PADI.forEach(([x, z], i) => {
      O.position.set(x, 0.38, z);
      O.rotation.set(k * 0.7 * Math.sin(i * 2.3) + f * 0.35 * Math.sin(waktu.current * 2 + i), i * 1.7, k * 0.7 * Math.cos(i * 1.3) + 0.05 * Math.sin(waktu.current * 1.6 + x * 2));
      O.scale.set(1, (1.35 - 0.7 * k) * (0.9 + 0.2 * ((i * 0.618) % 1)), 1);
      O.updateMatrix();
      padi.current!.setMatrixAt(i, O.matrix);
    });
    padi.current!.instanceMatrix.needsUpdate = true;
    retak.opacity = Math.min(1, k * 1.5);
    genang.current!.visible = k < 0.6;
    genang.current!.position.y = -k * 0.12;
    const h = 0.36 + 0.98 * f;
    air.current!.visible = f > 0.01;
    air.current!.scale.set(W - 0.02, h, D - 0.02);
    air.current!.position.y = h / 2 + 0.008 * Math.sin(waktu.current * 2);
  });
  return (
    <>
      <Diam n="d-desa" m={DOF} b={() => [part(kotak(W, 0.34, D, 0.04), (v) => gradasi('#7a5434', '#8d6a42', v.y * 3 + 0.5), { p: [0, 0.17, 0] }), part(kotak(W - 0.06, 0.08, D - 0.06, 0.03), '#7db356', { p: [0, 0.37, 0] }), ...PETAK.map(([x, z, w, d]) => part(kotak(w, 0.09, d, 0.02), '#7b5a38', { p: [x, 0.37, z] })), ...A.geser(A.rumah(), [1.5, 0.4, -1.5], 0.88), ...A.geser(A.batangPalem(1.9, 0.3), [2.75, 0.38, -0.75], 0.9), ...A.geser(A.semak(), [0.25, 0.4, -1.95], 0.8)]} />
      <Diam n="d-desa-daun" m={A.DUASISI} b={() => A.geser(A.daunPalem(1.9, 0.3), [2.75, 0.38, -0.75], 0.9)} />
      <group ref={genang}>{PETAK.map(([x, z, w, d], i) => <mesh key={i} position={[x, 0.425, z]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[w - 0.06, d - 0.06]} /><meshPhysicalMaterial color="#6fb4cf" roughness={0.08} clearcoat={1} transparent opacity={0.75} /></mesh>)}</group>
      {PETAK.map(([x, z, w, d], i) => <mesh key={i} material={retak} position={[x, 0.419, z]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[w, d]} /></mesh>)}
      <instancedMesh ref={padi} args={[g, daun, PADI.length]} castShadow receiveShadow frustumCulled={false} />
      <mesh ref={air} visible={false} geometry={KOTAK} renderOrder={2}><meshPhysicalMaterial color="#a58b62" roughness={0.12} clearcoat={0.9} transparent opacity={0.72} depthWrite={false} /></mesh>
    </>
  );
};
function mergeAman(g: THREE.BufferGeometry[]) {
  const n = g.reduce((s, x) => s + x.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color'] as const) {
    const a = new Float32Array(n * 3);
    let i = 0;
    for (const x of g) { a.set(x.attributes[k].array as Float32Array, i); i += x.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(a, 3));
  }
  return out;
}

/* ------------------------------------------------- the reef */
const KARANG: Array<['cabang' | 'otak' | 'kipas' | 'tabung', number, number, number, string]> = [
  ['kipas', -2.1, -1.35, 1.35, '#c4476f'], ['cabang', -1.35, 0.35, 0.95, '#f08a3c'], ['otak', -0.35, -0.95, 1.25, '#6aa84f'], ['tabung', 0.45, 0.75, 1.1, '#f0c843'], ['kipas', 1.05, -1.5, 1.2, '#8b5cc7'], ['cabang', 2.05, -0.35, 1.15, '#e8557a'], ['otak', 1.6, 1.2, 0.8, '#e2923a'], ['tabung', -2.25, 1.15, 0.8, '#3fa7a0'], ['cabang', -0.55, 1.35, 0.62, '#4c8fd6'],
];
const PUTIH = new THREE.Color('#fbf8f2');
const IKAN: Array<[string, string, number, number, number, number]> = [['#f28a1e', '#ffffff', 1.7, 1.35, 0.55, 0], ['#f5c93b', '#2f3b8f', 2.1, 1.95, -0.48, 1.6], ['#3d8fe0', '#f5e04a', 1.3, 2.35, 0.62, 3], ['#f28a1e', '#ffffff', 1.2, 1.05, -0.7, 4.4], ['#e2557a', '#fbe3ea', 2.2, 1.6, 0.42, 5.2], ['#3d8fe0', '#f5e04a', 1.8, 2.6, -0.52, 0.8], ['#f5c93b', '#2f3b8f', 0.9, 2.1, 0.7, 2.4]];
const Terumbu: React.FC<{ t: Daya }> = ({ t }) => {
  const m = useMemo(() => KARANG.map(([, , , , c]) => new THREE.MeshStandardMaterial({ vertexColors: true, color: c, roughness: 0.7 })), []);
  const asli = useMemo(() => KARANG.map((k) => new THREE.Color(k[4])), []);
  const air = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#58b5e6', roughness: 0.05, transparent: true, opacity: 0.24, depthWrite: false, envMapIntensity: 0.8 }), []);
  useEffect(() => () => { m.forEach((x) => x.dispose()); air.dispose(); }, [m, air]);
  const ikan = useRef<Array<THREE.Group | null>>([]);
  const w = useRef(0);
  const hangat = useMemo(() => [new THREE.Color('#58b5e6'), new THREE.Color('#7fc9b8')], []);
  useFrame((_, dt) => {
    w.current += Math.min(dt, 0.05);
    const p = pucat(t.current);
    // the reef does not bleach all at once
    m.forEach((x, i) => x.color.lerpColors(asli[i], PUTIH, Math.max(0, Math.min(1, p * 1.5 - (i % 4) * 0.16))));
    air.color.lerpColors(hangat[0], hangat[1], laut(t.current));
    ikan.current.forEach((g, i) => {
      if (!g) return;
      const [, , r, y, v, f0] = IKAN[i];
      const f = w.current * v + f0;
      const s = Math.max(0, Math.min(1, (1 - p) * IKAN.length + 1.2 - i));
      g.visible = s > 0.02;
      g.scale.setScalar(s * 1.05);
      g.position.set(Math.cos(f) * r, y + 0.1 * Math.sin(w.current * 1.7 + i), Math.sin(f) * r * 0.62);
      g.rotation.y = Math.atan2(-Math.cos(f) * 0.62 * Math.sign(v), -Math.sin(f) * Math.sign(v)) + 0.16 * Math.sin(w.current * 9 + i);
    });
  });
  return (
    <>
      <Diam n="d-laut" m={DOF} b={() => [part(kotak(W, 0.3, D, 0.04), '#d8bd8a', { p: [0, 0.15, 0] }), ...[[-1.6, -1.1, 1.2, 0.4], [1.3, -0.9, 1.35, 0.5], [0.2, 0.9, 1, 0.28]].map(([x, z, r, h]) => part(bola(26, 14), (v) => gradasi('#8d7a60', '#c9b48d', v.y + 0.2 * Math.sin(v.x * 9) * Math.sin(v.z * 8)), { p: [x, 0.2, z], s: [r, h, r * 0.75] })), part(bola(8, 6), '#e2453c', { p: [1.1, 0.34, 1.9], s: [0.12, 0.03, 0.12] })]} />
      {KARANG.map(([j, x, z, s], i) => <group key={i} position={[x, 0.28 + (z < 0 ? 0.24 : 0.05), z]} rotation-y={i * 1.4 * (j === 'kipas' ? 0.1 : 1)} scale={s}><Diam n={`karang-${j}`} m={m[i]} b={() => A.karang(j)} /></group>)}
      {IKAN.map(([a, b], i) => <group key={i} ref={(g) => void (ikan.current[i] = g)}><Diam n={`ikan${a}`} b={() => A.ikan(a, b)} /></group>)}
      <Butir n={16} m={AIR_HUJAN} r={0.035} lama={3.4} on jalur={(a, b, c, u, o) => void o.set(-1.7 + 3.4 * Math.round(a) + 0.12 * Math.sin(u * 11 + b * 7), 0.6 + 2.5 * u, -0.7 + 0.3 * c)} />
      <mesh geometry={KOTAK} material={air} scale={[W - 0.02, 3, D - 0.02]} position={[0, 1.5, 0]} renderOrder={3} />
      <mesh position={[0, 3.0, 0]} rotation-x={-Math.PI / 2} renderOrder={4}><planeGeometry args={[W - 0.04, D - 0.04]} /><meshPhysicalMaterial color="#bfe6f7" transparent opacity={0.4} roughness={0.04} clearcoat={1} depthWrite={false} /></mesh>
    </>
  );
};

/* ------------------------------------------------- the sky over the village */
const Langit: React.FC<{ t: Daya; banjir: Daya }> = ({ t, banjir }) => {
  const [a, b] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(() => {
    const [p, h] = [parah(t.current), banjir.current];
    a.current!.scale.setScalar(Math.max(0.001, h * (0.55 + 0.6 * p)));
    b.current!.scale.setScalar(Math.max(0.001, (1 - h) * (0.5 + 0.4 * p)));
    a.current!.visible = h > 0.02;
    b.current!.visible = h < 0.98;
  });
  return (
    <>
      <group ref={a} position={[0.35, 4.1, -0.4]}>{[[-1.4, 0, 0], [0.3, 0.2, -0.3], [1.8, 0, 0.1]].map((p, i) => <group key={i} position={p as [number, number, number]}><Awan s={1.45} mendung /></group>)}</group>
      <group ref={b} position={[0.6, 4.1, -0.8]}><MatahariGantung /></group>
    </>
  );
};

export const DampakScene: React.FC = () => {
  const { t: ke, cuaca } = dampak.use((s) => s);
  const t = useRef(ke);
  const b = useRef(cuaca === 'hujan' ? 1 : 0);
  const detak = (dt: number) => {
    t.current = dekat(t.current, ke, dt, 4);
    b.current = dekat(b.current, cuaca === 'hujan' ? 1 : 0, dt, 3.4);
    return true; // the water, the rice and the fish never rest
  };
  const hujan = (c: Cuaca) => c === 'hujan' && ke >= 0.1;
  return (
    <Ruang bingkai={{ w: 23.6, h: 10.4, at: [0, 2.7, 0], iso: [0, 9.6, 18], tepat: [0, 1.4, 18] }}>
      <Detak f={detak} d={[ke, cuaca]} />
      <Kertas w={22} d={8.4} z={1.1} bawah judul="Dampak Kenaikan Suhu Bumi" catatan="Digambar lebih cepat dan lebih besar dari aslinya" />
      <mesh position={[-3.65, 0.8, -3.6]} castShadow receiveShadow><boxGeometry args={[2.2, 1.6, 1.2]} /><meshStandardMaterial color="#c99b62" roughness={0.75} /></mesh>
      <group position={[-3.65, 1.6, -3.5]}><Termometer h={5} s={0.36} isi={() => t.current / MAKS_NAIK} tanda={[[0, '+0'], [1 / 6, ''], [1 / 3, '+1'], [0.5, ''], [2 / 3, '+2'], [5 / 6, ''], [1, '+3']]} /></group>
      <Tanda at={[-3.65, 7.25, -3.5]} kuat>{`Bumi +${derajat(ke)}`}</Tanda>
      {[-7.3, 0, 7.3].map((x, i) => (
        <group key={x} position={[x, 0, 0.35]}>
          <Baki w={W + 0.4} d={D + 0.4} />
          <group position={[0, 0.3, 0]}>{i === 0 ? <Kutub t={t} /> : i === 1 ? <><Desa t={t} banjir={b} /><Langit t={t} banjir={b} /><Butir n={150} isi={0.2 + 0.8 * (ke / MAKS_NAIK)} m={AIR_HUJAN} r={0.02} panjang={7} lama={0.6} on={hujan(cuaca)} jalur={turun([-0.2, 3.9, -0.3], 5, 3.6, 0.5)} /></> : <Terumbu t={t} />}</group>
          <Tanda at={[0, 0.35, 2.95]} kecil>{['Kutub', 'Sawah di desa', 'Terumbu karang'][i]}</Tanda>
        </group>
      ))}
    </Ruang>
  );
};
