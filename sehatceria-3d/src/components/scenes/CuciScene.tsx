import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan } from '../three/kertas';
import { Diam } from '../three/alat';
import { useBawa } from '../three/bawa';
import { Hidupkan, Kilau } from '../three/efek';
import { KULIT_M } from '../three/anakModel';
import { G, HALUS, LOGAM, DOF, bola, kotak, lekuk, part, putar, silinder, type Geo, type V3 } from '../three/model';
import { TEMPAT_KUMAN, kuman, tangan } from '../three/tanganModel';
import { cuciStore, kalimatCuci, ketukTangan, langkah } from '../../store/labStore';
import { LANGKAH, langkahBerikut, type LangkahId, type TempatKuman } from '../../math/sehat';
import { useUi } from '../../store/uiStore';

/* Module 1A: a wash basin, a tap, soap, a towel, and the child's own two hands. */

const LAYAR: Bingkai = { w: 12.5, h: 8.9, at: [0, 1.25, 0.4], iso: [0, 8.2, 13] };
const RUMAH = { sabun: [-3.95, 0.05, 0.1] as V3, handuk: [4.05, 0.05, -0.5] as V3 };
const AIR = new THREE.MeshPhysicalMaterial({ color: '#8fd6f5', transparent: true, opacity: 0.55, roughness: 0.08, clearcoat: 1, envMapIntensity: 1.4, depthWrite: false });
const BUSA = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15, emissive: new THREE.Color('#dff1fb'), emissiveIntensity: 0.16 });
const GELEMBUNG = new THREE.MeshPhysicalMaterial({ color: '#e9f7ff', transparent: true, opacity: 0.42, roughness: 0.03, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.3, envMapIntensity: 2, depthWrite: false });

const bak = (): Geo => [
  part(putar([[0, 0], [1.05, 0], [1.1, 0.06], [1.2, 0.4], [1.62, 0.86], [1.78, 0.98], [1.8, 1.04], [1.74, 1.08], [1.6, 1.03], [1.42, 0.8], [0.9, 0.36], [0.2, 0.27], [0, 0.27]], 72), (v) => (v.y > 0.95 ? '#ffffff' : Math.hypot(v.x, v.z) < 1.55 && v.y > 0.26 ? '#dcecf3' : '#f6f9fa'), { s: [1.52, 1, 1] }),
  part(silinder(0.2, 0.2, 0.05, 30), '#aeb8bf', { p: [0, 0.29, 0] }), part(silinder(0.13, 0.13, 0.06, 24), '#5d686f', { p: [0, 0.29, 0] }),
];
const keran = (): Geo => [
  part(putar([[0, 0], [0.5, 0], [0.52, 0.06], [0.42, 0.14], [0.26, 0.2], [0.24, 0.9], [0.27, 0.95], [0.24, 1.0], [0, 1.02]], 40), '#dfe5e9'),
  ...lekuk([[0, 0.8, 0], [0, 2.4, 0], [0, 3.15, 0.25], [0, 3.42, 0.85], [0, 3.28, 1.45], [0, 2.98, 1.62]], 0.17, '#dfe5e9', 60),
  part(putar([[0.12, 0], [0.22, 0], [0.24, 0.05], [0.23, 0.28], [0.17, 0.32]], 28), '#c4ccd2', { p: [0, 2.72, 1.68] }),
];
const tuas = (): Geo => [part(bola(24, 16), '#dfe5e9', { s: [0.24, 0.24, 0.24] }), ...lekuk([[0, 0, 0], [0.4, 0.1, 0], [0.85, 0.12, 0]], 0.085, '#dfe5e9'), part(bola(18, 12), '#3f8fd8', { p: [0.92, 0.12, 0], s: 0.17 })];
const botol = (): Geo => [
  part(putar([[0, 0], [0.52, 0], [0.58, 0.06], [0.58, 1.0], [0.52, 1.25], [0.28, 1.42], [0.24, 1.5], [0, 1.5]], 44), (v) => (v.y > 0.34 && v.y < 0.98 ? '#ffffff' : '#7fcfa6')),
  part(putar([[0, 0], [0.27, 0], [0.28, 0.16], [0.2, 0.2], [0, 0.2]], 32), '#ffffff', { p: [0, 1.48, 0] }),
  // a drop on the label
  part(bola(20, 14), '#58b9e0', { p: [0, 0.62, 0.56], s: [0.15, 0.15, 0.05] }), part(new THREE.ConeGeometry(0.125, 0.22, 20), '#58b9e0', { p: [0, 0.79, 0.56], s: [1, 1, 0.38] }),
];
const pompa = (): Geo => [part(silinder(0.07, 0.07, 0.4, 16), '#e9edf0', { p: [0, 0, 0] }), ...lekuk([[-0.16, 0.22, 0], [0.2, 0.24, 0], [0.62, 0.2, 0], [0.7, 0.08, 0]], 0.095, '#ffffff', 26)];
const jemuran = (): Geo => [
  part(kotak(2.1, 0.14, 0.95, 0.06), '#c08a53', { p: [0, 0.07, 0] }), ...[-0.92, 0.92].map((x) => part(silinder(0.075, 0.085, 2.6, 18), '#c08a53', { p: [x, 1.4, 0] })), part(silinder(0.07, 0.07, 2.1, 18), '#d9a765', { p: [0, 2.62, 0], r: [0, 0, Math.PI / 2] }),
  ...[-0.92, 0.92].map((x) => part(bola(18, 12), '#d9a765', { p: [x, 2.72, 0], s: 0.13 })),
];
const KUNING = (y: number) => (Math.abs(y - 0.62) < 0.06 || Math.abs(y - 0.82) < 0.03 ? '#ffffff' : '#ffcf5c');
/** A towel over the rail: two sheets with soft folds. */
const handukGantung = (): Geo => {
  const g = new THREE.PlaneGeometry(1.45, 3.5, 40, 60);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, s] = [p.getX(i), p.getY(i)];
    const l = Math.abs(s) - 0.12;
    const lipat = 0.07 * Math.sin(x * 9 + (s > 0 ? 1 : 0)) * Math.min(1, Math.max(0, l) * 1.4);
    if (l <= 0) p.setXYZ(i, x, 2.62 + 0.11 * Math.cos((s / 0.12) * 1.5), 0.11 * Math.sin((s / 0.12) * 1.5));
    else p.setXYZ(i, x * (1 - 0.05 * l), 2.62 - l, Math.sign(s) * (0.12 + 0.03 * l) + lipat);
  }
  g.computeVertexNormals();
  const dalam = g.clone();
  dalam.index!.array.reverse();
  dalam.computeVertexNormals();
  const w = (v: THREE.Vector3) => (Math.abs(v.y - 1.32) < 0.07 || Math.abs(v.y - 1.55) < 0.035 ? '#ffffff' : v.y < 1.03 ? '#ffe39c' : '#ffcf5c');
  return [part(g, w), part(dalam, w)];
};
/** The same towel around two hands. */
const handukBungkus = (): Geo => {
  const g = new THREE.SphereGeometry(1, 72, 48);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(y, x);
    const r = 1 + 0.06 * Math.sin(a * 5 + z * 7) + 0.035 * Math.sin(a * 9 - z * 5) + (y < 0 ? 0.22 * -y * (1 + 0.3 * Math.sin(z * 8)) : 0);
    p.setXYZ(i, x * r * 0.72, y * r * 0.66, z * 1.02);
  }
  g.computeVertexNormals();
  return [part(g, (v) => KUNING(v.z))];
};

/* ------------------------------------------------- how the hands are held */
type Gaya = { p: V3; jari: V3; telapak: V3 };
const MUKA = (s: number): Gaya => ({ p: [1.2 * s, 2.35, 1.3], jari: [0.13 * s, 0.86, -0.5], telapak: [0, 0.5, 0.86] });
const PUNGGUNG = (s: number): Gaya => ({ p: [1.2 * s, 2.35, 1.3], jari: [0.1 * s, 0.86, -0.5], telapak: [0, -0.5, -0.86] });
const TADAH = (s: number): Gaya => ({ p: [0.6 * s, 1.72, 1.02], jari: [-0.12 * s, 0.1, -1], telapak: [-0.12 * s, 1, 0.1] });
const RAPAT = (s: number): Gaya => ({ p: [0.17 * s - 0.35, 1.85, 1.05 + 0.1 * s], jari: [0.5, 0.55, -0.86], telapak: [-0.86 * s, 0, -0.5 * s] });
const TUMPUK = (s: number, atas: boolean): Gaya => ({ p: [s * 0.32, atas ? 2.12 : 1.74, 1.05], jari: [-s * 0.42, 0.18, -1], telapak: [0, -1, -0.18] });
const JALIN = (s: number): Gaya => ({ p: [0.66 * s, 1.85, 1.0], jari: [-0.56 * s, 0.5, -0.72], telapak: [-0.72 * s, 0.1, 0.56] });
const [X, Y, Z, M4, QT, V] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
function keQ(g: Gaya, out: THREE.Quaternion) {
  Y.set(...g.jari).normalize();
  Z.set(...g.telapak);
  Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  X.crossVectors(Y, Z);
  return out.setFromRotationMatrix(M4.makeBasis(X, Y, Z));
}
const acak = (i: number, k = 1) => { const x = Math.sin(i * 91.7 * k + k * 47.3) * 43758.5453; return x - Math.floor(x); };
const TITIK_BUSA = Array.from({ length: 74 }, (_, i) => {
  const depan = i % 2 ? 1 : -1;
  if (i < 50) return { p: [(acak(i) - 0.5) * 0.98, 0.08 + acak(i, 2) * 1.05, depan * 0.17] as V3, r: 0.1 + acak(i, 3) * 0.13, n: acak(i, 4) };
  const [x, y, a] = [[0.4, 1.06, 0.17], [0.135, 1.13, 0.05], [-0.135, 1.1, -0.07], [-0.385, 0.99, -0.2]][i % 4];
  const t = 0.15 + acak(i, 2) * 0.65;
  return { p: [x + Math.sin(a) * t, y + t, depan * 0.1] as V3, r: 0.09 + acak(i, 3) * 0.08, n: acak(i, 4) };
});
const NAIK: Partial<Record<LangkahId, [number, number]>> = { sabun: [0, 0.3], telapak: [0.3, 0.7], punggung: [0.7, 0.9], sela: [0.9, 1], bilas: [1, 0] };
const tingkatBusa = (selesai: LangkahId[]) => { const l = selesai[selesai.length - 1]; return l ? NAIK[l]?.[1] ?? 0 : 0; };
const O = new THREE.Object3D();

const Tangan: React.FC<{ jam: React.RefObject<number> }> = ({ jam }) => {
  const s = cuciStore.use((x) => x);
  const lensa = useUi((x) => x.lensa);
  const ref = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const busa = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const km = useRef<Array<THREE.Group | null>>([]);
  const st = useRef({ f: tingkatBusa(s.selesai), gosok: 0, t: 0, siap: false, k: new Float32Array(12).fill(0), p: [new THREE.Vector3(), new THREE.Vector3()], q: [new THREE.Quaternion(), new THREE.Quaternion()] });
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [s, lensa, invalidate]);
  const daftar = useMemo(() => [0, 1].flatMap((h) => (Object.keys(TEMPAT_KUMAN) as TempatKuman[]).flatMap((t, a) => TEMPAT_KUMAN[t].map((k, i) => ({ h, t, k, i, w: a + i + h })))), []);
  const mau = langkahBerikut(s.selesai);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const o = st.current;
    const u = s.kini ? Math.min(1, jam.current / LANGKAH[s.kini].lama) : 0;
    o.t += dt;
    // foam follows the step that is running
    const [a, b] = s.kini ? (NAIK[s.kini] ?? [tingkatBusa(s.selesai), tingkatBusa(s.selesai)]) : [0, tingkatBusa(s.selesai)];
    const f = s.kini ? a + (b - a) * THREE.MathUtils.smoothstep(u, s.kini === 'sabun' ? 0.55 : 0.05, 0.95) : b;
    o.f += (f - o.f) * (1 - Math.exp(-dt * 8));
    const gosok = s.kini === 'telapak' || s.kini === 'punggung' || s.kini === 'sela' ? 1 : s.kini === 'handuk' ? 0.7 : s.kini === 'bilas' ? 0.35 : 0;
    o.gosok += (gosok - o.gosok) * (1 - Math.exp(-dt * 6));
    const tukar = s.kini === 'punggung' && u > 0.5;
    const lihatPunggung = (mau === 'punggung') !== s.balik;
    for (const h of [0, 1] as const) {
      const d = h ? 1 : -1;
      const g: Gaya = s.kini === 'air' || s.kini === 'sabun' || s.kini === 'bilas' ? TADAH(d) : s.kini === 'telapak' || s.kini === 'handuk' ? RAPAT(d) : s.kini === 'punggung' ? TUMPUK(d, tukar ? h === 0 : h === 1) : s.kini === 'sela' ? JALIN(d) : lihatPunggung ? PUNGGUNG(d) : MUKA(d);
      keQ(g, QT);
      // rinsing turns the hands over and back
      if (s.kini === 'bilas') QT.multiply(O.quaternion.setFromAxisAngle(V.set(0, 1, 0), d * Math.PI * (THREE.MathUtils.smoothstep(u, 0.35, 0.5) - THREE.MathUtils.smoothstep(u, 0.75, 0.9))));
      const k = o.siap ? 1 - Math.exp(-dt * 7) : 1;
      o.p[h].lerp(V.set(...g.p), k);
      o.q[h].slerp(QT, k);
      const r = ref[h].current!;
      r.quaternion.copy(o.q[h]);
      const fasa = o.t * (s.kini === 'handuk' ? 5.5 : 8.5);
      Y.set(0, 1, 0).applyQuaternion(o.q[h]);
      const ay = (s.kini === 'punggung' ? (tukar ? h === 0 : h === 1) ? 1.5 : 0 : s.kini === 'sela' ? 0.55 : 1) * d;
      r.position.copy(o.p[h]).addScaledVector(Y, Math.sin(fasa) * 0.17 * o.gosok * ay);
      if (!s.kini) r.position.y += Math.sin(o.t * 1.6 + h) * 0.025;
      // foam
      const m = busa[h].current!;
      m.visible = o.f > 0.01;
      if (m.visible) {
        TITIK_BUSA.forEach((q, i) => {
          const s1 = THREE.MathUtils.clamp((o.f * 1.35 - q.n * 0.9) * 2.4, 0, 1) * (1 + 0.1 * Math.sin(o.t * 6 + i));
          O.position.set((h ? 1 : -1) * q.p[0], q.p[1], q.p[2]);
          O.quaternion.identity();
          O.scale.setScalar(Math.max(0.0001, q.r * s1));
          O.updateMatrix();
          m.setMatrixAt(i, O.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
      }
    }
    o.siap = true;
    // germs leave while their place is being rubbed
    daftar.forEach(({ t, i, h }, n) => {
      const q = km.current[n]!;
      const hilang = s.selesai.includes(t) || (s.kini === t && u > 0.3 + 0.18 * i + 0.09 * h);
      const m = lensa && !hilang ? 1 : 0;
      o.k[n] += (m - o.k[n]) * (1 - Math.exp(-dt * (m ? 6 : 9)));
      q.visible = o.k[n] > 0.02;
      if (!q.visible) return;
      const l = 1 + 0.07 * Math.sin(o.t * 3.2 + n);
      q.scale.set(o.k[n] * l * 1.12, (o.k[n] * 1.12) / l, o.k[n] * 1.12);
      q.rotation.z = 0.16 * Math.sin(o.t * 2.1 + n * 1.7) + (1 - o.k[n]) * 3;
    });
    invalidate();
  });
  return (
    <group {...ketukan(ketukTangan)}>
      {[0, 1].map((h) => (
        <group key={h} ref={ref[h]}>
          <Diam n={`tangan-${h}`} b={tangan(h === 1)} m={KULIT_M} />
          <instancedMesh ref={busa[h]} args={[G('busa', () => [part(bola(16, 12), '#ffffff')]), BUSA, TITIK_BUSA.length]} frustumCulled={false} castShadow />
          <mesh position={[0, 0.7, 0]}><sphereGeometry args={[1.25, 10, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
          {daftar.map((d, n) => d.h === h && (
            <group key={n} position={[(h ? 1 : -1) * d.k.p[0], d.k.p[1], d.k.p[2]]} rotation={[0, d.k.n[2] < 0 ? Math.PI : 0, 0]}>
              <group ref={(g) => void (km.current[n] = g)}><Diam n={`kuman-${d.w % 3}`} b={kuman(d.w)} /></group>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
};

const TETES = 46;
/** Water from the tap: a wobbling jet, drops that bounce off the hands, and foam that drifts away. */
const Air: React.FC<{ nyala: boolean; gosok: boolean }> = ({ nyala, gosok }) => {
  const [jet, tetes, gel, kolam] = [useRef<THREE.Group>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.Mesh>(null)];
  const o = useRef({ k: 0, g: 0, t: 0 });
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const s = o.current;
    s.t += dt;
    s.k += ((nyala ? 1 : 0) - s.k) * (1 - Math.exp(-dt * 7));
    s.g += ((gosok ? 1 : 0) - s.g) * (1 - Math.exp(-dt * 3));
    const j = jet.current!;
    j.visible = s.k > 0.02;
    j.children.forEach((c, i) => c.scale.set(s.k * (0.92 + 0.08 * Math.sin(s.t * 19 + i * 2)), 1, s.k * (0.92 + 0.08 * Math.cos(s.t * 23 + i))));
    kolam.current!.visible = s.k > 0.02;
    kolam.current!.scale.set(1.52 * (0.3 + 0.7 * s.k), 1, 0.3 + 0.7 * s.k);
    const m = tetes.current!;
    m.visible = s.k > 0.02;
    if (m.visible)
      for (let i = 0; i < TETES; i++) {
        const u = (s.t * (1.5 + acak(i) * 0.7) + acak(i, 2)) % 1;
        const a = acak(i, 3) * Math.PI * 2;
        const v = 0.5 + acak(i, 4) * 1.1;
        O.position.set(Math.cos(a) * v * u, Math.max(0.42, 1.95 + 0.75 * u * acak(i, 5) - 2.6 * u * u), -0.4 + Math.sin(a) * v * u * 0.8);
        O.scale.setScalar(Math.max(0.0001, s.k * (0.045 + acak(i, 6) * 0.05) * Math.sin(Math.min(1, u * 1.1) * Math.PI) ** 0.5));
        O.updateMatrix();
        m.setMatrixAt(i, O.matrix);
      }
    m.instanceMatrix.needsUpdate = true;
    const n = gel.current!;
    n.visible = s.g > 0.02;
    if (n.visible)
      for (let i = 0; i < 16; i++) {
        const u = (s.t * (0.28 + acak(i) * 0.16) + acak(i, 2)) % 1;
        O.position.set((acak(i, 3) - 0.5) * 2.4 + Math.sin(s.t * 1.4 + i) * 0.18, 2.1 + u * 2.4, 0.1 + (acak(i, 4) - 0.5) * 1.6);
        O.scale.setScalar(Math.max(0.0001, s.g * (0.08 + acak(i, 5) * 0.13) * Math.min(1, u * 6) * (u > 0.94 ? 0 : 1)));
        O.updateMatrix();
        n.setMatrixAt(i, O.matrix);
      }
    n.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <group ref={jet} position={[0, 0, -0.42]} visible={false}>
        <mesh position={[0, 2.25, 0]} material={AIR}><cylinderGeometry args={[0.13, 0.11, 0.95, 20, 1, true]} /></mesh>
        <mesh position={[0, 2.25, 0]} material={AIR}><cylinderGeometry args={[0.075, 0.06, 0.95, 16]} /></mesh>
        <mesh position={[0, 1.05, 0]} material={AIR}><cylinderGeometry args={[0.2, 0.34, 1.3, 20, 1, true]} /></mesh>
      </group>
      <mesh ref={kolam} position={[0, 0.4, 0]} material={AIR} visible={false}><cylinderGeometry args={[0.98, 0.9, 0.03, 48]} /></mesh>
      <instancedMesh ref={tetes} args={[G('tetes', () => [part(bola(10, 8), '#ffffff')]), AIR, TETES]} frustumCulled={false} />
      <instancedMesh ref={gel} args={[G('gelembung', () => [part(bola(18, 14), '#ffffff')]), GELEMBUNG, 16]} frustumCulled={false} />
    </>
  );
};
const GAIB = <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />;
const Isi: React.FC = () => {
  const s = cuciStore.use((x) => x);
  const jam = useRef(0);
  const mau = langkahBerikut(s.selesai);
  const aktif = s.kini ?? (mau || 'air');
  useEffect(() => { jam.current = 0; }, [s.kini]);
  const [tb, bt, pm, ob, hg, hb] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Mesh>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const g = useRef({ b: new THREE.Vector3(...RUMAH.sabun), h: 0, p: new THREE.Vector3(RUMAH.handuk[0], 1.9, RUMAH.handuk[2]), t: 0 });
  const tempat = useMemo(() => [{ id: 'tangan', p: [0, 1.6, 0.4] as V3 }], []);
  const bw = useBawa(tempat, [0, 1.6, 0.6], (id) => langkah(id as LangkahId), (id, ke) => ke && langkah(id as LangkahId), 190);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    jam.current += dt;
    const o = g.current;
    o.t += dt;
    const e = 1 - Math.exp(-dt * 7);
    const buka = s.kini === 'air' || s.kini === 'bilas';
    tb.current!.rotation.y += ((buka ? 0.75 : 0) - tb.current!.rotation.y) * e;
    // the bottle comes over, pumps twice and goes back
    const w = bw.bawa.current;
    const kerja = s.kini === 'sabun' && jam.current < 2.5;
    if (w?.id === 'sabun') V.copy(w.p);
    else if (kerja) V.set(-1.32, 1.45, -0.1);
    else V.set(...RUMAH.sabun);
    o.b.lerp(V, w?.id === 'sabun' ? 1 - Math.exp(-dt * 18) : e);
    bt.current!.position.copy(o.b);
    bt.current!.position.y += Math.sin(Math.min(1, Math.abs(o.b.x - RUMAH.sabun[0]) / 3.2) * Math.PI) * 0.4;
    const pj = kerja ? Math.max(0, Math.sin((jam.current - 0.7) * 5.2)) * (jam.current > 0.7 ? 1 : 0) : 0;
    pm.current!.position.y = 1.86 - pj * 0.15;
    const jt = kerja && jam.current > 0.95 ? (jam.current - 0.95) / 0.42 : -1;
    ob.current!.visible = jt >= 0 && jt < 3.6;
    if (ob.current!.visible) {
      const q = Math.min(1, jt);
      ob.current!.position.set(-0.55, 3.15 - 1.3 * q * q, 0.0);
      ob.current!.scale.set(0.15 * (1 + (q >= 1 ? 0.5 : 0)), 0.15 * (q >= 1 ? 0.55 : 1.15), 0.15 * (1 + (q >= 1 ? 0.5 : 0)));
    }
    // the towel leaves the rail and wraps the hands
    const pakai = s.kini === 'handuk';
    const tarik = w?.id === 'handuk';
    o.h += ((pakai || tarik ? 1 : 0) - o.h) * (1 - Math.exp(-dt * 6));
    if (tarik) V.copy(w.p);
    else if (pakai) V.set(0.22, 2.5, 0.25);
    else V.set(RUMAH.handuk[0], 1.9, RUMAH.handuk[2]);
    o.p.lerp(V, tarik ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 6));
    hg.current!.scale.set(1 - 0.5 * o.h, Math.max(0.001, 1 - o.h), 1);
    hg.current!.position.y = 2.62 * o.h;
    hg.current!.visible = o.h < 0.97;
    hb.current!.visible = o.h > 0.04;
    hb.current!.position.copy(o.p);
    const k = 1.18 * Math.min(1, o.h * 1.15);
    hb.current!.scale.set(k * (1 + 0.04 * Math.sin(o.t * 11)), k * (1 + 0.05 * Math.sin(o.t * 5.5)), k);
    hb.current!.rotation.set(0.42, -0.5 + 0.06 * Math.sin(o.t * 5.5) * o.h, 0.1 * Math.sin(o.t * 5.5) * o.h);
  }, -2);
  const bersih = !mau && !s.kini;
  return (
    <>
      <Kertas w={12.6} d={7.6} z={0.25} />
      <Diam n="c-bak" b={bak} position={[0, 0.04, 0.05]} />
      <group position={[0, 0.04, -2.1]} {...ketukan(() => langkah(mau === 'bilas' || s.kini === 'bilas' ? 'bilas' : 'air'))}>
        <Diam n="c-keran" b={keran} m={LOGAM} />
        <group ref={tb} position={[0, 1.15, 0]}><Diam n="c-tuas" b={tuas} m={LOGAM} /></group>
        <mesh position={[0.2, 1.9, 0.5]}><boxGeometry args={[2.0, 3.8, 2.4]} />{GAIB}</mesh>
      </group>
      <Air nyala={s.kini === 'air' || s.kini === 'bilas'} gosok={s.kini === 'telapak' || s.kini === 'punggung' || s.kini === 'sela'} />
      <group ref={bt} position={RUMAH.sabun}>
        <Diam n="c-botol" b={botol} />
        <group ref={pm} position={[0, 1.86, 0]}><Diam n="c-pompa" b={pompa} /></group>
        <mesh position={[0, 1.1, 0]} onPointerDown={(e) => bw.mulai(e, 'sabun')} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}><cylinderGeometry args={[0.85, 0.85, 2.5, 12]} />{GAIB}</mesh>
      </group>
      <mesh ref={ob} geometry={G('c-sabun', () => [part(bola(18, 14), '#a5e3c4')])} material={HALUS} visible={false} />
      <group position={RUMAH.handuk}>
        <Diam n="c-jemuran" b={jemuran} />
        <group ref={hg}><Diam n="c-handuk" b={handukGantung} m={DOF} /></group>
        <mesh position={[0, 1.5, 0]} onPointerDown={(e) => bw.mulai(e, 'handuk')} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}><boxGeometry args={[2.1, 3, 1]} />{GAIB}</mesh>
      </group>
      <group ref={hb} visible={false}><Diam n="c-bungkus" b={handukBungkus} m={DOF} /></group>
      <Tangan jam={jam} />
      {(aktif === 'air' || aktif === 'bilas') && <Tanda at={[0, 4.0, -1.2]} kuat onKetuk={() => langkah(aktif)}>{aktif === 'air' ? 'Keran' : 'Bilas'}</Tanda>}
      <Tanda at={[RUMAH.sabun[0], 0.05, RUMAH.sabun[2] + 1.0]} kecil={aktif !== 'sabun'} kuat={aktif === 'sabun'}>Sabun</Tanda>
      <Tanda at={[RUMAH.handuk[0], 0.05, RUMAH.handuk[2] + 1.0]} kecil={aktif !== 'handuk'} kuat={aktif === 'handuk'}>Handuk</Tanda>
      {(aktif === 'telapak' || aktif === 'punggung' || aktif === 'sela') && <Tanda at={[0, 4.5, 0.6]} kuat onKetuk={ketukTangan}>{`Gosok ${LANGKAH[aktif].nama}`}</Tanda>}
      <Kilau at={[0, 3.0, 1.4]} no={bersih ? s.no : 0} r={2.4} s={0.24} />
      <Papan z={4.95} w={11.4} {...kalimatCuci(s)} />
      <Hidupkan />
    </>
  );
};
export const CuciScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
