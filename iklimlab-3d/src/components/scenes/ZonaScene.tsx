import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { ZONA, ZONA_ID, zonaDi, type ZonaId } from '../../math/iklim';
import { pilihZona, zona } from '../../store/labStore';
import { Awan, Diam, MatahariGantung } from '../three/alat';
import * as A from '../three/alam';
import { Piring, Timbul } from '../three/alas';
import { AIR_HUJAN, Butir, SALJU, turun } from '../three/gas';
import { dekat, useLaju, useMenuju } from '../three/gerak';
import { Kertas, Tanda } from '../three/kertas';
import { DOF, HALUS, LOGAM, bola, cincin, gradasi, part, putar, silinder } from '../three/model';
import { Ruang } from '../three/Ruang';

/* Modul 1A: the globe with its four climate zones; the chosen zone stands beside it as a small landscape. */

const RAD = Math.PI / 180;
const R = 2.55;
const GX = -5.1;
const GY = 3.62;
const TIANG = 23.5 * RAD; // tilt of the axis, as on every globe

/* ------------------------------------------------- globe */
const cangkang = (a: number, b: number) => new THREE.SphereGeometry(R * 1.012, 72, 14, 0, Math.PI * 2, (90 - b) * RAD, (b - a) * RAD);
const Pita: React.FC<{ id: ZonaId; pilih: boolean }> = ({ id, pilih }) => {
  const [a, b] = ZONA[id].lintang;
  const g = useMemo(() => (id === 'tropis' ? [cangkang(-b, b)] : [cangkang(a, b), cangkang(-b, -a)]), [id, a, b]);
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: ZONA[id].warna, transparent: true, opacity: 0.2, roughness: 0.6, depthWrite: false }), [id]);
  const k = useMenuju(pilih ? 1 : 0, 6);
  useEffect(() => () => { g.forEach((x) => x.dispose()); m.dispose(); }, [g, m]);
  useFrame(() => void (m.opacity = 0.22 + 0.5 * k.current));
  return <>{g.map((x, i) => <mesh key={i} geometry={x} material={m} />)}</>;
};
const GARIS = [0, 23.5, -23.5, 40, -40, 66.5, -66.5];
const Bola: React.FC = () => {
  const { id, no } = zona.use((s) => s);
  const peta = useTexture(`${import.meta.env.BASE_URL}textures/bumi.webp`);
  useMemo(() => { peta.colorSpace = THREE.SRGBColorSpace; peta.anisotropy = 8; peta.needsUpdate = true; }, [peta]);
  const g = useRef<THREE.Group>(null);
  const s = useRef({ y: (-90 - ZONA[id].bujur) * RAD, ke: null as number | null, v: 0, tarik: false });
  const depan = useRef(true);
  const pin = useRef<THREE.Group>(null);
  const { controls, gl, invalidate } = useThree();
  useEffect(() => {
    // the shortest way round to the longitude of this zone
    const q = s.current;
    const ke = (-90 - ZONA[id].bujur) * RAD;
    q.ke = ke + Math.round((q.y - ke) / (Math.PI * 2)) * Math.PI * 2;
    q.v = 0;
    invalidate();
  }, [id, no, invalidate]);
  useLaju((dt) => {
    const q = s.current;
    if (q.ke !== null && !q.tarik) q.y = dekat(q.y, q.ke, dt, 3.2);
    else if (!q.tarik) {
      q.y += q.v * dt;
      q.v *= Math.exp(-dt * 2.4);
      if (Math.abs(q.v) < 0.01) q.v = 0;
    }
    g.current!.rotation.y = q.y;
    const w = pin.current!.getWorldPosition(new THREE.Vector3());
    depan.current = w.z > 0.6;
    return q.tarik || (q.ke !== null ? q.y !== q.ke : q.v !== 0);
  }, []);
  const tekan = (e: { stopPropagation: () => void; nativeEvent: PointerEvent; point: THREE.Vector3 }) => {
    e.stopPropagation();
    const no = e.nativeEvent.pointerId;
    const q = s.current;
    const titik = e.point.clone();
    let [x, t, jauh] = [e.nativeEvent.clientX, performance.now(), 0];
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    const gerak = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      const dx = ev.clientX - x;
      jauh += Math.abs(dx);
      if (jauh < 6) return;
      q.tarik = true;
      q.ke = null;
      const kini = performance.now();
      const dy = (dx / gl.domElement.clientHeight) * 5.2;
      q.v = Math.max(-5, Math.min(5, dy / Math.max(0.008, (kini - t) / 1000)));
      q.y += dy;
      [x, t] = [ev.clientX, kini];
      invalidate();
    };
    const lepas = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      window.removeEventListener('pointermove', gerak);
      window.removeEventListener('pointerup', lepas);
      window.removeEventListener('pointercancel', lepas);
      if (ctl) ctl.enabled = true;
      if (q.tarik) {
        q.tarik = false;
        if (performance.now() - t > 90) q.v = 0;
        invalidate();
      } else {
        // a tap: which latitude was touched?
        const p = g.current!.worldToLocal(titik).normalize();
        pilihZona(zonaDi(Math.asin(p.y) / RAD));
      }
    };
    window.addEventListener('pointermove', gerak);
    window.addEventListener('pointerup', lepas);
    window.addEventListener('pointercancel', lepas);
  };
  const jakarta = useMemo(() => new THREE.Vector3(Math.cos(-2 * RAD) * Math.cos(114 * RAD), Math.sin(-2 * RAD), -Math.cos(-2 * RAD) * Math.sin(114 * RAD)), []);
  return (
    <group position={[GX, GY, -0.5]}>
      <Diam n="globe-kaki" b={() => [part(putar([[0, 0], [1.35, 0.02], [1.42, 0.12], [1.2, 0.26], [0.5, 0.36], [0.24, 0.62], [0.2, 0.86]], 52), '#b77f47', { p: [0, 0.04 - GY, 0] })]} />
      <group rotation-z={-TIANG}>
        <Diam n="globe-busur" m={LOGAM} b={() => [part(cincin(R + 0.24, 0.065, 90, Math.PI), '#d8b25c', { r: [0, 0, -Math.PI / 2 - Math.PI] }), ...[-1, 1].flatMap((k) => [part(bola(16, 12), '#d8b25c', { p: [0, k * (R + 0.24), 0], s: 0.13 }), part(silinder(0.05, 0.05, 0.34, 12), '#d8b25c', { p: [0, k * (R + 0.12), 0] })])]} />
        <group ref={g} onPointerDown={(e) => tekan(e as never)} onPointerOver={() => void (document.body.style.cursor = 'grab')} onPointerOut={() => void (document.body.style.cursor = '')}>
          <mesh castShadow receiveShadow><sphereGeometry args={[R, 96, 64]} /><meshPhysicalMaterial map={peta} color="#ffffff" emissive="#ffffff" emissiveMap={peta} emissiveIntensity={0.34} roughness={0.5} clearcoat={0.5} clearcoatRoughness={0.3} /></mesh>
          {ZONA_ID.map((z) => <Pita key={z} id={z} pilih={z === id} />)}
          <Diam n="globe-garis" bayang={false} b={() => GARIS.map((l) => part(cincin(Math.cos(l * RAD) * R * 1.014, l ? 0.011 : 0.02, 120), l ? '#ffffff' : '#ffe27a', { p: [0, Math.sin(l * RAD) * R * 1.014, 0], r: [Math.PI / 2, 0, 0] }))} />
          <group ref={pin} position={jakarta.clone().multiplyScalar(R)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), jakarta)}>
            <Diam n="pin" b={() => [part(new THREE.ConeGeometry(0.075, 0.3, 16).rotateX(Math.PI), '#e2453c', { p: [0, 0.15, 0] }), part(bola(18, 14), '#e2453c', { p: [0, 0.33, 0], s: 0.115 }), part(bola(12, 10), '#ffffff', { p: [0, 0.37, 0], s: 0.085 })]} />
          </group>
          {id === 'tropis' && <Tanda at={[jakarta.x * R * 1.1, jakarta.y * R - 1.05, jakarta.z * R * 1.1]} kecil tampak={depan}>Indonesia</Tanda>}
        </group>
        {/* names stand on the left edge of the globe, each beside its own zone */}
        {ZONA_ID.map((z) => {
          const l = z === 'tropis' ? 0 : (ZONA[z].lintang[0] + ZONA[z].lintang[1]) / 2;
          return <Tanda key={z} at={[-Math.cos(l * RAD) * (R + 0.95) - 0.12, Math.sin(l * RAD) * (R + 0.75), 0.2]} kecil kuat={z === id} warna={z === id ? undefined : ZONA[z].tinta}>{ZONA[z].pendek}</Tanda>;
        })}
      </group>
    </group>
  );
};

/* ------------------------------------------------- landscapes on the plate (radius 3.4, ground at y = 0) */
const PR = 3.35;
const tanah = (a: string, b: string, h = 0.34, kasar = 0.05) => {
  const g = new THREE.CylinderGeometry(PR - 0.12, PR - 0.02, h, 72, 1);
  const t = new THREE.RingGeometry(0.001, PR - 0.12, 72, 18).rotateX(-Math.PI / 2);
  const p = t.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    p.setY(i, kasar * (Math.sin(x * 2.1 + 1) * Math.cos(z * 1.9) + 0.5 * Math.sin(x * 4.3 + z * 3.1)) * Math.min(1, (PR - 0.12 - Math.hypot(x, z)) * 2));
  }
  t.computeVertexNormals();
  return [part(g, gradasi(a, '#6b4a2c', 0.35), { p: [0, -h / 2, 0] }), part(t, (v) => gradasi(a, b, 0.5 + 0.5 * Math.sin(v.x * 1.9) * Math.cos(v.z * 2.3)), { p: [0, 0.005, 0] })];
};
const AIR = new THREE.MeshPhysicalMaterial({ color: '#3f9bd8', roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.86, envMapIntensity: 1.2 });
const bentukKolam = (pts: Array<[number, number]>) => {
  const g = new THREE.ShapeGeometry(new THREE.Shape(new THREE.SplineCurve([...pts, pts[0]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(60)), 12);
  return g.rotateX(-Math.PI / 2);
};
const SUNGAI = bentukKolam([[-2.9, -1.3], [-1.6, -0.7], [-0.3, -1.25], [1.2, -0.95], [2.65, -1.75], [2.35, -2.2], [1, -1.65], [-0.4, -1.95], [-1.7, -1.4], [-2.6, -1.95]]);
const OASIS = bentukKolam([[0.2, -0.55], [1.1, -0.3], [1.75, -0.75], [1.4, -1.4], [0.4, -1.45], [-0.15, -1.05]]);
const LAUT_ES = new THREE.CircleGeometry(PR - 0.1, 72).rotateX(-Math.PI / 2);

const Tropis: React.FC<{ musim: number }> = ({ musim }) => {
  const hujan = musim === 0;
  return (
    <>
      <Diam n="z-tropis" m={DOF} b={() => [...tanah('#4f9a45', '#7fbd57'), ...[[-1.7, -1.5, 1.05], [0.15, -2.1, 1.12], [1.9, -1.3, 0.98], [-0.6, -0.7, 0.86]].flatMap(([x, z, s], i) => A.geser(A.pohonHutan(), [x, 0, z], s, i * 1.3)), ...[[-2.5, 0, 1.1], [2.5, 0.1, 1.2], [-1.9, 0.5, 0.9]].flatMap(([x, z, s]) => A.geser(A.semak(), [x, 0, z], s)), A.geser([A.batu(0.22)], [1.75, 0.08, 1.05])[0], A.geser([A.batu(0.15)], [-1.2, 0.05, 2])[0]]} />
      <mesh geometry={SUNGAI} material={AIR} position={[0, 0.06, 0]} receiveShadow />
      <Diam n="z-kelapa" m={DOF} b={() => [...A.geser(A.batangPalem(2.5, 0.55), [1.35, 0, 0.1]), ...A.geser(A.batangPalem(2, -0.45), [2.1, 0, 0.45])]} />
      <Diam n="z-kelapa-daun" m={A.DUASISI} b={() => [...A.geser(A.daunPalem(2.5, 0.55), [1.35, 0, 0.1]), ...A.geser(A.daunPalem(2, -0.45), [2.1, 0, 0.45]), ...[[-0.9, 0.35, 1.1], [0.55, 0.5, 0.9], [-2.2, 1.1, 1], [0.6, 2.35, 0.8]].flatMap(([x, z, s], i) => A.geser(A.pakis(s), [x, 0, z], 1, i))]} />
      <group position={[-0.55, 0.02, 0.95]} rotation-y={0.15} scale={1.12}><Diam n="orangutan" m={DOF} b={A.orangutan} /></group>
      <Hujan on={hujan} n={150} />
      <Langit awan={hujan} mendung={hujan} surya={!hujan} />
    </>
  );
};
const Subtropis: React.FC<{ musim: number }> = ({ musim }) => (
  <>
    <Diam n="z-gurun" m={DOF} b={() => [...tanah('#e0b568', '#f2d393', 0.34, 0.07), ...[[-1.7, -1.6, 1.5, 0.62, 0.9], [0.9, -2.2, 1.6, 0.5, 0.7], [2, -0.9, 0.9, 0.3, 0.6]].map(([x, z, a, h, d]) => part(bola(36, 18), (v) => gradasi('#d9a858', '#f6dca0', v.y + 0.1 + 0.12 * Math.sin(v.y * 26 + v.x * 3)), { p: [x, -0.04, z], s: [a, h, d], r: [0, 0.3, 0] })), ...[[-2.4, 0.9, 0.2], [2.3, 1.2, 0.24], [-0.4, 2.4, 0.15]].map(([x, z, s]) => A.geser([A.batu(s, '#a5835a', '#d4b487')], [x, s * 0.3, z])[0]), ...[[0.05, 0.42], [1.5, 0.55], [1.95, 0.95]].flatMap(([x, z], i) => A.geser(A.semak(), [x, 0, z], 0.55, i)), ...[[0.2, 0.28, 2.35, 0.3], [1.85, 0.5, 1.9, -0.25]].flatMap(([x, z, h, m]) => A.geser(A.batangPalem(h, m, '#7d5c3b', '#a98457'), [x, 0, z]))]} />
    <mesh geometry={OASIS} material={AIR} position={[0, 0.075, 0]} receiveShadow />
    <Diam n="z-kurma-daun" m={A.DUASISI} b={() => [[0.2, 0.28, 2.35, 0.3], [1.85, 0.5, 1.9, -0.25]].flatMap(([x, z, h, m]) => A.geser(A.daunPalem(h, m, true), [x, 0, z]))} />
    <group position={[-1.3, 0, 0.75]} rotation-y={-0.35} scale={1.02}><Diam n="unta" m={DOF} b={A.unta} /></group>
    <Hujan on={musim === 1} n={42} />
    <Langit awan={musim === 1} surya={musim === 0} terik />
  </>
);
const GUGUR = new THREE.MeshStandardMaterial({ color: '#e58a2e', emissive: '#c9641a', emissiveIntensity: 0.25, roughness: 0.8 });
const DAUN_MUSIM = ['#f2a5c0', '#5fae4a', '#ea8a2a', '#c9762b'].map((c) => new THREE.Color(c));
const RUMPUT_MUSIM = ['#a5d27c', '#7fbf59', '#c9b45e', '#d8dcd6'].map((c) => new THREE.Color(c));
const Sedang: React.FC<{ musim: number }> = ({ musim }) => {
  const daun = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, color: DAUN_MUSIM[musim].clone(), envMapIntensity: 0.7 }), []); // eslint-disable-line
  const rumput = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, color: RUMPUT_MUSIM[musim].clone() }), []); // eslint-disable-line
  const tajuk = useRef<Array<THREE.Group | null>>([]);
  const salju = useRef<THREE.Group>(null);
  const bunga = useRef<THREE.Group>(null);
  const k = useRef({ daun: musim === 3 ? 0 : 1, salju: musim === 3 ? 1 : 0, bunga: musim === 0 ? 1 : 0 });
  useEffect(() => () => { daun.dispose(); rumput.dispose(); }, [daun, rumput]);
  useLaju((dt) => {
    const q = k.current;
    const ke = { daun: musim === 3 ? 0 : 1, salju: musim === 3 ? 1 : 0, bunga: musim === 0 ? 1 : 0 };
    const e = 1 - Math.exp(-dt * 3);
    if (musim !== 3) daun.color.lerp(DAUN_MUSIM[musim], e);
    rumput.color.lerp(RUMPUT_MUSIM[musim], e);
    let ubah = Math.abs(rumput.color.r - RUMPUT_MUSIM[musim].r) + Math.abs(daun.color.g - DAUN_MUSIM[musim].g) > 0.01 && musim !== 3;
    for (const n of ['daun', 'salju', 'bunga'] as const) {
      const v = dekat(q[n], ke[n], dt, 3.4);
      ubah ||= v !== ke[n];
      q[n] = v;
    }
    tajuk.current.forEach((g) => { if (g) { g.scale.setScalar(Math.max(0.001, q.daun)); g.visible = q.daun > 0.03; } });
    salju.current!.scale.y = Math.max(0.001, q.salju);
    salju.current!.visible = q.salju > 0.03;
    bunga.current!.scale.setScalar(Math.max(0.001, q.bunga));
    bunga.current!.visible = q.bunga > 0.03;
    return ubah;
  }, [musim]);
  const P: Array<[number, number, number]> = [[-1.75, -0.8, 1.15], [0.25, -1.75, 1.28], [1.95, -0.55, 1.05]];
  return (
    <>
      <Diam n="z-sedang-tanah" m={rumput} b={() => tanah('#d8dccf', '#ffffff')} />
      <Diam n="z-sedang-batang" m={DOF} b={() => [...P.flatMap(([x, z, s], i) => A.geser(A.batangPohon(1.5, 0.13), [x, 0, z], s, i * 2)), ...[[-2.75, -0.1, 0.9], [2.75, 0.55, 0.75], [-0.95, -2.5, 1.05]].flatMap(([x, z, s]) => A.geser(A.cemara(), [x, 0, z], s)), A.geser([A.batu(0.2)], [2, 0.06, 1.55])[0]]} />
      {P.map(([x, z, s], i) => <group key={i} position={[x, 1.55 * s, z]} ref={(g) => void (tajuk.current[i] = g)}><Diam n={`z-tajuk${i}`} m={daun} b={() => A.geser(A.tajuk(0, 1, '#a89f98', '#ffffff'), [0, 0, 0], s, i)} /></group>)}
      <group ref={salju}><Diam n="z-salju" m={DOF} b={() => [part(new THREE.CylinderGeometry(PR - 0.16, PR - 0.12, 0.12, 72), '#fbfdff', { p: [0, 0.07, 0] }), ...[[-2, 1.3, 0.6], [2.2, 0.2, 0.55], [0.7, -2, 0.8]].map(([x, z, r]) => part(bola(24, 12), '#f1f7fc', { p: [x, 0.1, z], s: [r, 0.18, r * 0.8] }))]} /></group>
      <group ref={bunga}><Diam n="z-bunga" b={() => Array.from({ length: 26 }, (_, i) => [Math.cos(i * 2.4) * (0.7 + (i * 0.37) % 2.2), Math.abs(Math.sin(i * 1.7)) * 2 + 0.55, i] as const).flatMap(([x, z, i]) => [part(silinder(0.012, 0.012, 0.2, 5), '#4b9a48', { p: [x, 0.1, z] }), part(bola(10, 8), ['#f4c430', '#e85d8a', '#ffffff', '#a66bd6'][i % 4], { p: [x, 0.22, z], s: [0.062, 0.045, 0.062] })])} /></group>
      <group position={[-0.35, musim === 3 ? 0.08 : 0, 0.85]} rotation-y={-0.4} scale={1.05}><Diam n="rusa" m={DOF} b={A.rusa} /></group>
      <Butir n={40} m={GUGUR} r={0.075} lama={3.4} on={musim === 2} jalur={(a, b, c, u, o) => { const p = P[Math.floor(c * 2.99)]; o.set(p[0] + (a - 0.5) * 1.6 + Math.sin(u * 9 + a * 6) * 0.22 + u * 0.4, 2.5 * p[2] * (1 - u) + 0.06, p[1] + (b - 0.5) * 1.5 + 0.2); }} />
      <Salju on={musim === 3} />
      <Langit awan={musim === 3 || musim === 0} surya={musim === 1 || musim === 0} />
    </>
  );
};
const Kutub: React.FC<{ musim: number }> = ({ musim }) => {
  const es = useRef<THREE.Group>(null);
  const k = useRef(musim ? 1 : 0);
  useLaju((dt) => {
    k.current = dekat(k.current, musim, dt, 2.4);
    es.current!.scale.set(0.72 + 0.28 * k.current, 1, 0.72 + 0.28 * k.current);
    return k.current !== musim;
  }, [musim]);
  return (
    <>
      <Diam n="z-kutub-dasar" m={DOF} b={() => [part(new THREE.CylinderGeometry(PR - 0.1, PR - 0.02, 0.3, 72), '#2f78ad', { p: [0, -0.16, 0] })]} />
      <mesh geometry={LAUT_ES} material={AIR} position={[0, 0.02, 0]} receiveShadow />
      <group ref={es}>
        <Diam n="z-es" m={HALUS} b={() => [part(new THREE.CylinderGeometry(2.7, 2.62, 0.26, 11), (v) => gradasi('#a9d3ea', '#f7fbfe', v.y * 4 + 0.6), { p: [0.05, 0.1, 0.1], s: [1.08, 1, 0.92], flat: true }), ...[[-1.55, -1.05, 0.95, 1.7], [-0.4, -1.6, 0.8, 1.25], [1.5, -1.35, 0.85, 1.45], [0.6, -1.75, 0.55, 0.85]].map(([x, z, r, h], i) => part(new THREE.ConeGeometry(r, h, 7, 3), (v) => gradasi('#9ccae6', '#ffffff', v.y / h + 0.62), { p: [x, 0.2 + h / 2, z], r: [0, i * 0.8, 0], flat: true })), ...[[-1.9, 0.9, 0.55], [1.9, 0.5, 0.5]].map(([x, z, r]) => part(bola(22, 12), '#f6fbff', { p: [x, 0.2, z], s: [r, 0.17, r * 0.7] })), ...Array.from({ length: 12 }, (_, i) => part(bola(8, 6), i % 2 ? '#8a9a55' : '#b6793d', { p: [1.05 + Math.cos(i * 2.4) * 0.05 * i, 0.25, 1.25 + Math.sin(i * 2.4) * 0.04 * i], s: [0.07, 0.03, 0.06] }))]} />
      </group>
      {[[-2.75, 1.2, 0.3], [2.75, -0.35, 0.34], [2.3, 1.75, 0.26]].map(([x, z, s], i) => <group key={i} position={[x, 0.02, z]}><Diam n={`z-bongkah${i}`} b={() => [part(new THREE.IcosahedronGeometry(s, 0), '#e6f4fb', { s: [1, 0.55, 1], flat: true })]} /></group>)}
      <group position={[-0.35, 0.22, 0.6]} rotation-y={-0.35} scale={1.1}><Diam n="beruang" m={DOF} b={A.beruang} /></group>
      <Salju on={musim === 1} />
      <Langit awan={musim === 1} surya={musim === 0} rendah />
    </>
  );
};
const Hujan: React.FC<{ on: boolean; n: number }> = ({ on, n }) => <Butir n={n} m={AIR_HUJAN} r={0.022} panjang={7} lama={0.62} on={on} tunda={0.5} jalur={turun([0, 4.5, -0.3], 4.6, 3.6, 0.05)} />;
const Salju: React.FC<{ on: boolean }> = ({ on }) => <Butir n={80} m={SALJU} r={0.045} lama={4} on={on} tunda={0.3} jalur={turun([0, 4.5, -0.3], 4.8, 3.8, 0.08, 0.14)} />;
const Langit: React.FC<{ awan: boolean; mendung?: boolean; surya: boolean; terik?: boolean; rendah?: boolean }> = ({ awan, mendung, surya, terik, rendah }) => {
  const [a, b] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const k = useRef({ a: 0, s: 0 });
  useLaju((dt) => {
    const q = k.current;
    q.a = dekat(q.a, awan ? 1 : 0, dt, 4);
    q.s = dekat(q.s, surya ? 1 : 0, dt, 4);
    a.current!.scale.setScalar(Math.max(0.001, q.a));
    a.current!.visible = q.a > 0.02;
    b.current!.scale.setScalar(Math.max(0.001, q.s * (terik ? 0.95 : 0.8)));
    b.current!.visible = q.s > 0.02;
    return q.a !== (awan ? 1 : 0) || q.s !== (surya ? 1 : 0);
  }, [awan, surya]);
  return (
    <>
      <group ref={a} position={[-0.3, 4.75, -0.4]} visible={false}>{[[-1.5, 0, 0, 1.35], [0.2, 0.25, -0.4, 1.6], [1.7, 0, 0.1, 1.3]].map(([x, y, z, s], i) => <group key={i} position={[x, y, z]}><Awan s={s} mendung={mendung} /></group>)}</group>
      <group ref={b} position={rendah ? [2.75, 2.7, -2.2] : [2.45, 4.75, -1.2]} visible={false}><MatahariGantung /></group>
    </>
  );
};
const LANSKAP: Record<ZonaId, React.FC<{ musim: number }>> = { tropis: Tropis, subtropis: Subtropis, sedang: Sedang, kutub: Kutub };

export const ZonaScene: React.FC = () => {
  const { id, musim } = zona.use((s) => s);
  const L = LANSKAP[id];
  return (
    <Ruang bingkai={{ w: 19, h: 8.6, at: [-0.2, 2.7, 0], iso: [0, 5.2, 18], tepat: [0, 1.2, 18] }}>
      <Kertas w={17.2} d={8.6} z={0.5} bawah judul="Peta Zona Iklim" catatan={`${ZONA[id].nama} · ${ZONA[id].musim[musim[id]].nama}`} />
      <Bola />
      <group position={[3.95, 0.04, -0.2]}>
        <Piring r={PR + 0.22} />
        <group position={[0, 0.62, 0]}><Timbul key={id}><L musim={musim[id]} /></Timbul></group>
      </group>
    </Ruang>
  );
};
