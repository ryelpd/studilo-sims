import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OBJEK_ID, OBJEK, lebih, lepas, serap, type ObjekId } from '../../math/iklim';
import { bidik, taman, temukan, tujuanLensa, udara } from '../../store/labStore';
import { Api, Diam } from '../three/alat';
import { AnakKecil, Orang } from '../three/anak';
import * as A from '../three/alam';
import { Baki, Timbul } from '../three/alas';
import { ASAP, ASAP_MUDA, Butir, CO2, LENSA, O2, hembus, keluar, masuk, naik, type Jalur } from '../three/gas';
import { useDaya, useLaju, useMenuju } from '../three/gerak';
import { Kertas, Tanda, ketukan } from '../three/kertas';
import { DOF, HALUS, LOGAM, batang, bola, cincin, kotak, part, putar, silinder } from '../three/model';
import { Ruang } from '../three/Ruang';

/* Modul 3: a small park. Its gases are invisible, until the detector lens is held above them. */

const [W, D] = [17, 8.2];
const POHON: Array<[number, number, number]> = [[-4.7, -2.6, 1.25], [1.2, -2.85, 1.2], [-7.3, -1.5, 1.15], [7.2, -2.4, 1.2], [-1.8, -2.9, 1.1], [4.1, -3, 1.05], [-7.3, 0.8, 0.95], [7.4, 0.55, 0.95]];
const MOBIL: Array<[number, string]> = [[4.4, '#3b78c9'], [0.4, '#d9483f'], [-3.8, '#e8a92e']];
const API: [number, number] = [5, -0.7];
const JALAN_Z = 2.85;
/** Middle of each thing above the grass. */
const PUSAT: Record<ObjekId, [number, number, number]> = { anak: [-4.75, 1.65, 0.75], kucing: [-2.75, 0.6, 1.05], pohon: [-4.7, 2.3, -2.6], kolam: [1, 0.4, 0], mobil: [3.9, 0.6, JALAN_Z], bakar: [API[0], 1.1, API[1]] };
const TANDA: Record<ObjekId, [number, number, number]> = { anak: [-4.9, 0.3, 1.5], kucing: [-2.75, 0.3, 1.75], pohon: [-4.7, 4.9, -2.6], kolam: [1, 0.3, 1.45], mobil: [4.4, 0.3, 4], bakar: [6.5, 0.6, -0.4] };
const KOLAM = new THREE.ShapeGeometry(new THREE.Shape(new THREE.SplineCurve([[-1.7, 0.1], [-1.1, 0.95], [0.1, 0.8], [1.2, 1.05], [1.8, 0.1], [1.1, -0.9], [-0.2, -0.75], [-1.2, -0.95], [-1.7, 0.1]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(70)), 10).rotateX(-Math.PI / 2);
const AIR = new THREE.MeshPhysicalMaterial({ color: '#4aa8dc', roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.88, envMapIntensity: 1.2 });
/** From the air to a mouth. */
const hirup = ([x, y, z]: [number, number, number], [dx, dz]: [number, number], jauh: number): Jalur => (a, b, _c, u, o) => {
  const s = jauh * (1 - u) ** 1.4;
  o.set(x + dx * s + (a - 0.5) * 0.7 * (1 - u), y - 0.25 * (1 - u) + (b - 0.5) * 0.5 * (1 - u), z + dz * s);
};

const Anak: React.FC<{ malam: boolean }> = ({ malam }) => {
  const o = useRef<Orang>(null as unknown as Orang);
  o.current ??= new Orang(-4.9, 0.75, 0.95);
  const w = useRef(0);
  useLaju((dt) => {
    w.current += dt;
    const t = w.current;
    o.current.langkah(dt, { x: -4.9, z: 0.75, yaw: 0.95, toleh: 0.3 * Math.sin(t * 0.6), tunduk: malam ? 0.12 : 0.04, raut: malam ? 'biasa' : 'senang', nafas: 1 });
    return true;
  }, [malam]);
  return <AnakKecil o={o} />;
};
const Kucing: React.FC = () => {
  const g = useRef<THREE.Group>(null);
  const w = useRef(0);
  useFrame((_, dt) => {
    w.current += Math.min(dt, 0.05);
    const s = 1 + 0.018 * Math.sin(w.current * 3.4);
    g.current!.scale.set(1.05 * (2 - s), 1.05 * s, 1.05 * (2 - s));
  });
  return <group ref={g} position={[-2.75, 0, 1.05]} rotation-y={-0.75}><Diam n="kucing" m={DOF} b={A.kucing} /></group>;
};
const Ikan: React.FC<{ f0: number; r: number; v: number }> = ({ f0, r, v }) => {
  const g = useRef<THREE.Group>(null);
  const w = useRef(f0);
  useFrame((_, dt) => {
    w.current += Math.min(dt, 0.05) * v;
    const f = w.current;
    g.current!.position.set(1 + Math.cos(f) * r, 0.1, Math.sin(f) * r * 0.5);
    g.current!.rotation.y = Math.atan2(-Math.cos(f) * 0.5, -Math.sin(f)) + 0.15 * Math.sin(f * 16);
  });
  return <group ref={g} scale={0.62}><Diam n="ikan-mas" b={() => A.ikan('#f07a26', '#ffffff')} /></group>;
};
const Pohon: React.FC<{ i: number; malam: boolean }> = ({ i, malam }) => {
  const [x, z, s] = POHON[i];
  const y = 1.75 * s;
  return (
    <>
      <group position={[x, 0, z]} rotation-y={i * 1.3} scale={s}><Diam n="pohon-taman" m={DOF} b={() => A.pohon()} /></group>
      <Butir n={20} m={CO2} r={0.085} lama={3.4} on={!malam} jalur={masuk([x, y, z], 2.1, s)} />
      <Butir n={16} m={O2} r={0.08} lama={3.2} on={!malam} jalur={keluar([x, y, z], s, 1.2)} />
      <Butir n={7} m={CO2} r={0.08} lama={3.6} on={malam} jalur={keluar([x, y, z], s, 0.9)} />
    </>
  );
};
const Mobil: React.FC<{ i: number }> = ({ i }) => {
  const [x, c] = MOBIL[i];
  const g = useRef<THREE.Group>(null);
  const w = useRef(i);
  useFrame((_, dt) => {
    w.current += Math.min(dt, 0.05);
    g.current!.position.y = 0.05 + 0.008 * Math.sin(w.current * 38); // the engine runs
  });
  const p: [number, number, number] = [x - 1.0, 0.32, JALAN_Z + 0.27];
  return (
    <>
      <group ref={g} position={[x, 0.05, JALAN_Z]} scale={1.45}><Diam n={`mobil${c}`} b={() => A.mobilKecil(c)} /></group>
      <Butir n={30} m={ASAP_MUDA} r={0.38} lama={2.2} on kembang bebas jalur={hembus(p, [-1, 0.12, 0.05], 1.1, 0.7)} />
      <Butir n={26} m={CO2} r={0.09} lama={2.6} on jalur={hembus(p, [-1, 0.2, 0.05], 1.5, 1.2, 0.45)} />
    </>
  );
};
const Bakaran: React.FC = () => {
  const k = useDaya(true, 0.2);
  const p: [number, number, number] = [API[0], 0.8, API[1]];
  return (
    <>
      <group position={[API[0], 0, API[1]]} scale={1.15}><Diam n="sampah" m={DOF} b={A.tumpukSampah} /></group>
      <Api k={k} at={[API[0], 0.42, API[1]]} s={1.15} /><Api k={k} at={[API[0] - 0.36, 0.28, API[1] + 0.12]} s={0.75} /><Api k={k} at={[API[0] + 0.4, 0.28, API[1] + 0.08]} s={0.85} />
      <pointLight position={[API[0], 1.3, API[1] + 0.9]} color="#ff9a3c" intensity={9} distance={6} decay={1.7} />
      <Butir n={54} m={ASAP} r={0.62} lama={3.4} on kembang bebas jalur={naik([p[0], 1.3, p[2]], 3, 0.25, 0.9, 0.7)} />
      <Butir n={46} m={CO2} r={0.095} lama={3.2} on jalur={naik(p, 3, 0.35, 0.8, 0.9)} />
    </>
  );
};

/** Turns the lamp of the room down: real night, so that the beads glow. */
const Malam: React.FC<{ on: boolean }> = ({ on }) => {
  const k = useMenuju(on ? 1 : 0, 3);
  const { scene } = useThree();
  const asli = useRef<{ env: number; bg: THREE.Color; l: Array<[THREE.Light, number, THREE.Color]> } | null>(null);
  const terap = (q: number) => {
    const a = asli.current!;
    scene.environmentIntensity = a.env * (1 - 0.58 * q);
    if (scene.background instanceof THREE.Color) scene.background.copy(a.bg).lerp(new THREE.Color('#39435c'), q);
    if (scene.fog) scene.fog.color.copy(a.bg).lerp(new THREE.Color('#39435c'), q);
    a.l.forEach(([l, n, c]) => {
      l.intensity = n * (1 - 0.6 * q);
      l.color.copy(c).lerp(new THREE.Color('#9db8ff'), q);
    });
  };
  useEffect(() => () => { if (asli.current) terap(0); }, []); // eslint-disable-line
  useFrame(() => {
    if (!asli.current) {
      const l: Array<[THREE.Light, number, THREE.Color]> = [];
      scene.children.forEach((o) => { if (o instanceof THREE.DirectionalLight || o instanceof THREE.AmbientLight) l.push([o, o.intensity, o.color.clone()]); });
      asli.current = { env: scene.environmentIntensity, bg: scene.background instanceof THREE.Color ? scene.background.clone() : new THREE.Color('#dad7d2'), l };
    }
    terap(k.current);
  });
  return null;
};

const Taman: React.FC<{ pohon: number; mobil: number; api: boolean; malam: boolean; ketuk?: boolean }> = ({ pohon, mobil, api, malam, ketuk }) => (
  <group position={[0, 0.3, 0]}>
    <Diam n="taman-tanah" m={DOF} b={() => [
      part(kotak(W, 0.12, D, 0.05), '#7dbb55', { p: [0, -0.03, 0] }), part(kotak(W, 0.13, 1.7, 0.02), '#6a7078', { p: [0, -0.02, JALAN_Z] }), ...[-1, 1].map((k) => part(kotak(W, 0.15, 0.12, 0.02), '#d9d5cc', { p: [0, 0, JALAN_Z + k * 0.88] })), ...Array.from({ length: 11 }, (_, i) => part(kotak(0.75, 0.01, 0.08, 0.003), '#ffffff', { p: [-7.6 + i * 1.52, 0.052, JALAN_Z] })),
      part(putar([[1.0, 0], [1.07, 0.03], [1.16, 0]], 60), '#b9a98a', { p: [1, 0.035, 0], s: [1.7, 1, 0.98] }), ...[[-1.55, 0.95, 0.2], [2.75, 0.75, 0.17], [2.6, -0.85, 0.22]].map(([x, z, s]) => A.geser([A.batu(s)], [x, 0.08, z])[0]),
      ...Array.from({ length: 34 }, (_, i) => [((i * 0.618) % 1) * 16 - 8, ((i * 0.755) % 1) * 5.4 - 3.8, i] as const).filter(([x, z]) => Math.hypot((x - 1) / 2.1, z / 1.3) > 1 && Math.hypot(x - API[0], z - API[1]) > 1.2).flatMap(([x, z, i]) => [part(silinder(0.012, 0.012, 0.16, 5), '#4b9a48', { p: [x, 0.1, z] }), part(bola(8, 6), ['#ffffff', '#f4c430', '#e98ab0'][i % 3], { p: [x, 0.19, z], s: [0.055, 0.035, 0.055] })]),
      ...A.geser(A.semak(), [-6.1, 0.03, 1.35], 0.8), ...A.geser(A.semak(), [3.1, 0.03, -1.6], 0.7),
    ]} />
    <mesh geometry={KOLAM} material={AIR} position={[1, 0.06, 0]} receiveShadow />
    <Diam n="teratai" m={A.DUASISI} b={() => [[0.2, 0.35, 0.26], [1.95, -0.3, 0.3], [1.5, 0.45, 0.2]].flatMap(([x, z, r], i) => [part(new THREE.CircleGeometry(r, 24, i, 5.7).rotateX(-Math.PI / 2), '#4fa84c', { p: [x, 0.08, z] }), ...(i === 1 ? [0, 1, 2, 3, 4, 5].map((f) => part(bola(8, 6), '#f3a6c6', { p: [x + Math.cos(f) * 0.07, 0.13, z + Math.sin(f) * 0.07], s: [0.05, 0.07, 0.03], r: [0, -f, 0] })) : [])])} />
    <Ikan f0={0} r={0.95} v={0.55} /><Ikan f0={2.6} r={0.6} v={0.7} />
    <Anak malam={malam} />
    <Kucing />
    {POHON.slice(0, pohon).map((_, i) => <Timbul key={i}><Pohon i={i} malam={malam} /></Timbul>)}
    {MOBIL.slice(0, mobil).map((_, i) => <Timbul key={i}><Mobil i={i} /></Timbul>)}
    {api && <Timbul><Bakaran /></Timbul>}
    {/* breathing, day and night */}
    <Butir n={14} m={CO2} r={0.075} lama={2.2} on jalur={hembus([-4.5, 2.32, 0.98], [0.95, 0.12, 0.3], 1.3, 0.6, 0.3)} />
    <Butir n={9} m={O2} r={0.07} lama={2} on jalur={hirup([-4.52, 2.3, 1.0], [-0.35, 0.95], 1.3)} />
    <Butir n={9} m={CO2} r={0.06} lama={2} on jalur={hembus([-2.5, 0.66, 1.28], [0.72, 0.05, 0.7], 0.8, 0.6, 0.25)} />
    <Butir n={6} m={O2} r={0.055} lama={1.8} on jalur={hirup([-2.5, 0.66, 1.28], [0.95, 0.2], 0.9)} />
    {/* the pond takes CO₂ in by day and gives a little back at night */}
    <Butir n={14} m={CO2} r={0.075} lama={2.8} on={!malam} jalur={(a, b, c, u, o) => void o.set(1 + (a - 0.5) * 2.4, 0.1 + 1.5 * (1 - u), (b - 0.5) * 1.1 + 0.1 * Math.sin(u * 8 + c * 6))} />
    <Butir n={8} m={O2} r={0.065} lama={2.8} on={!malam} jalur={(a, b, c, u, o) => void o.set(1 + (a - 0.5) * 2.2, 0.1 + 1.5 * u, (b - 0.5) * 1.1 + 0.1 * Math.sin(u * 8 + c * 6))} />
    <Butir n={12} m={CO2} r={0.07} lama={2.8} on={malam} jalur={(a, b, c, u, o) => void o.set(1 + (a - 0.5) * 2.2, 0.1 + 1.5 * u, (b - 0.5) * 1.1 + 0.1 * Math.sin(u * 8 + c * 6))} />
    {ketuk && OBJEK_ID.map((id) => <mesh key={id} position={PUSAT[id]} visible={false} {...ketukan(() => bidik(id))}><sphereGeometry args={[id === 'pohon' ? 1.4 : id === 'kucing' ? 0.7 : 1.05, 10, 8]} /></mesh>)}
  </group>
);

/* ------------------------------------------------- the lens */
const LR = 1.75;
const KACA_LENSA = new THREE.MeshPhysicalMaterial({ color: '#cdbdf0', transparent: true, opacity: 0.13, roughness: 0.03, clearcoat: 1, depthWrite: false, envMapIntensity: 0.6 });
const Lensa: React.FC = () => {
  const { no, semua } = taman.use((s) => s);
  const g = useRef<THREE.Group>(null);
  const { gl, controls, invalidate, camera } = useThree();
  const s = useRef({ x: 0.05, y: 0.05, ke: null as ObjekId | null, tarik: false, diam: 0, calon: null as ObjekId | null, mulai: true });
  const v = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    s.current.ke = tujuanLensa.id ?? (s.current.mulai || no ? 'anak' : null);
    s.current.mulai = false;
    invalidate();
  }, [no, invalidate]);
  useEffect(() => {
    LENSA.on = !semua;
    invalidate();
    return () => void (LENSA.on = false);
  }, [semua, invalidate]);
  const layar = (id: ObjekId) => v.set(PUSAT[id][0], PUSAT[id][1] + 0.3, PUSAT[id][2]).project(camera);
  // before the beads (priority −1), so the ring and what it shows never drift apart
  useFrame(({ size }, raw) => {
    const dt = Math.min(raw, 0.04);
    const q = s.current;
    const jauh = camera.position.length() - 6.2;
    if (q.ke && !q.tarik) {
      const t = layar(q.ke);
      q.x += (t.x - q.x) * (1 - Math.exp(-dt * 5));
      q.y += (t.y - q.y) * (1 - Math.exp(-dt * 5));
      invalidate();
    }
    v.set(q.x, q.y, 0.5).unproject(camera).sub(camera.position).normalize();
    const depan = camera.getWorldDirection(new THREE.Vector3());
    g.current!.position.copy(camera.position).addScaledVector(v, jauh / v.dot(depan));
    g.current!.quaternion.copy(camera.quaternion);
    g.current!.visible = !semua;
    Object.assign(LENSA, { x: q.x, y: q.y, r: (LR * camera.projectionMatrix.elements[5]) / jauh, aspek: size.width / size.height });
    // what is under it?
    let [id, d] = [null as ObjekId | null, 0.72];
    if (!semua) for (const i of OBJEK_ID) {
      const t = layar(i);
      const e = Math.hypot((t.x - q.x) * LENSA.aspek, t.y - q.y) / LENSA.r;
      if (e < d) [id, d] = [i, e];
    }
    q.diam = id === q.calon ? q.diam + dt : 0;
    q.calon = id;
    if (q.diam > 0.28 && taman.get().fokus !== id) temukan(id);
    else if (q.diam <= 0.28) invalidate();
  }, -1);
  const pegang = (e: { stopPropagation: () => void; nativeEvent: PointerEvent }) => {
    e.stopPropagation();
    const id = e.nativeEvent.pointerId;
    const q = s.current;
    const r = gl.domElement.getBoundingClientRect();
    const n = (ev: PointerEvent) => [((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2];
    const [a, b] = n(e.nativeEvent);
    const [ox, oy] = [q.x - a, q.y - b];
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    q.tarik = true;
    q.ke = tujuanLensa.id = null;
    const gerak = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      const [x, y] = n(ev);
      q.x = Math.max(-0.96, Math.min(0.96, x + ox));
      q.y = Math.max(-0.9, Math.min(0.9, y + oy));
      invalidate();
    };
    const lepas = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener('pointermove', gerak);
      window.removeEventListener('pointerup', lepas);
      window.removeEventListener('pointercancel', lepas);
      q.tarik = false;
      if (ctl) ctl.enabled = true;
    };
    window.addEventListener('pointermove', gerak);
    window.addEventListener('pointerup', lepas);
    window.addEventListener('pointercancel', lepas);
  };
  return (
    <group ref={g} onPointerDown={(e) => pegang(e as never)} onPointerOver={() => void (document.body.style.cursor = 'grab')} onPointerOut={() => void (document.body.style.cursor = '')}>
      <mesh material={KACA_LENSA} renderOrder={8}><circleGeometry args={[LR, 72]} /></mesh>
      <Diam n="lensa-cincin" bayang={false} m={HALUS} b={() => [part(cincin(LR + 0.1, 0.13, 96), '#5b3f92'), part(cincin(LR + 0.02, 0.05, 96), '#e9ddff', { p: [0, 0, 0.1] }), ...batang([1.36, -1.36, 0], [2.35, -2.35, 0], 0.17, '#5b3f92'), part(bola(18, 14), '#e8b33a', { p: [2.38, -2.38, 0], s: 0.21 }), ...[0, 1, 2].map((i) => part(cincin(0.19, 0.03, 24), '#e8b33a', { p: [1.62 + i * 0.12, -1.62 - i * 0.12, 0], r: [Math.PI / 2, 0, 0] }))]} />
    </group>
  );
};
export const LensaScene: React.FC = () => {
  const { malam, semua } = taman.use((s) => s);
  return (
    <Ruang bingkai={{ w: 19.4, h: 9.4, at: [0, 1.6, 0.2], iso: [0, 9, 18], tepat: [0, 3, 18] }}>
      <Malam on={malam} />
      <Kertas w={18.4} d={9.9} z={0.6} bawah judul="Taman di Sekitar Kita" catatan={semua ? 'Ungu = CO₂ · Biru = O₂' : 'Geser lensa ungu untuk melihat gas'} />
      <Baki w={W + 0.4} d={D + 0.4} />
      <Taman pohon={2} mobil={1} api malam={malam} ketuk />
      <Lensa />
      {semua && OBJEK_ID.map((id) => <Tanda key={id} at={TANDA[id]} kecil>{OBJEK[id].nama}</Tanda>)}
    </Ruang>
  );
};

/* ------------------------------------------------- balance */
const Neraca: React.FC<{ a: number; b: number }> = ({ a, b }) => {
  const miring = useMenuju(Math.min(0.3, (a - b) * 0.032), 3.2);
  const [balok, kiri, kanan] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const L = 1.5;
  useFrame(() => {
    const t = miring.current;
    balok.current!.rotation.z = t;
    kiri.current!.position.set(-Math.cos(t) * L, 4.2 - Math.sin(t) * L, 0);
    kanan.current!.position.set(Math.cos(t) * L, 4.2 + Math.sin(t) * L, 0);
  });
  const isi = (n: number, m: THREE.Material) => Array.from({ length: n }, (_, i) => {
    const l = i < 7 ? 0 : i < 13 ? 1 : 2;
    const j = i - [0, 7, 13][l];
    const r = [0.44, 0.33, 0.22][l] * (l === 0 && j === 6 ? 0 : 1);
    const f = (j * Math.PI * 2) / [6, 6, 5][l] + l * 0.5;
    return <mesh key={i} material={m} castShadow position={[Math.cos(f) * r, -2.02 + l * 0.28, Math.sin(f) * r]}><sphereGeometry args={[0.17, 18, 14]} /></mesh>;
  });
  return (
    <group>
      <Diam n="neraca-tiang" b={() => [part(silinder(1.0, 1.1, 0.2, 48), '#b77f47', { p: [0, 0.1, 0] }), ...batang([0, 0.2, 0], [0, 4.2, 0], 0.09, '#d8b25c'), part(bola(20, 14), '#d8b25c', { p: [0, 4.3, 0], s: 0.19 })]} />
      <group ref={balok} position={[0, 4.2, 0]}><Diam n="neraca-balok" m={LOGAM} b={() => [part(kotak(L * 2 + 0.2, 0.14, 0.16, 0.05), '#d8b25c')]} /></group>
      {([[kiri, a, CO2], [kanan, b, DAUN]] as const).map(([r, n, m], i) => (
        <group key={i} ref={r}>
          <Diam n="neraca-piring" b={() => [...[0, 2.1, 4.2].flatMap((f) => batang([0, 0, 0], [Math.cos(f) * 0.66, -2.12, Math.sin(f) * 0.66], 0.014, '#8d949b')), part(putar([[0, -2.26], [0.45, -2.24], [0.7, -2.1], [0.74, -2.08]], 44), '#e7c878')]} m={A.DUASISI} />
          {isi(n, m)}
        </group>
      ))}
    </group>
  );
};
const DAUN = new THREE.MeshPhysicalMaterial({ color: '#4caf50', roughness: 0.35, clearcoat: 0.6, emissive: '#2f8a3a', emissiveIntensity: 0.25 });
export const ImbangScene: React.FC = () => {
  const u = udara.use((s) => s);
  const [a, sisa] = [lepas(u), lebih(u)];
  const b = Math.min(a, serap(u));
  return (
    <Ruang bingkai={{ w: 24, h: 10, at: [0.1, 1.9, 0.2], iso: [0, 9, 18], tepat: [0, 2.6, 18] }}>
      <Kertas w={22.6} d={9.9} z={0.6} bawah judul="Keseimbangan Udara" catatan="Ungu = CO₂ · Biru = O₂" />
      <group position={[-2.35, 0, 0]}>
        <Baki w={W + 0.4} d={D + 0.4} />
        <Taman pohon={u.pohon} mobil={u.mobil} api={u.api} malam={false} />
        {/* what the trees cannot take in stays in the air */}
        <Butir n={90} isi={Math.min(1, sisa / 14)} m={CO2} r={0.11} lama={7} on={sisa > 0} jalur={(p, q, c, t, o) => void o.set((p - 0.5) * 15.5 + 0.8 * Math.sin(t * 5 + c * 6), 3.4 + 1.7 * q + 0.2 * Math.sin(t * 9 + p * 6), (c - 0.5) * 5 - 0.8)} />
      </group>
      <group position={[9.1, 0.04, 0.5]}>
        <Neraca a={a} b={b} />
        <Tanda at={[-1.35, 0.55, 1.2]} kecil>{`Dilepas ${a}`}</Tanda>
        <Tanda at={[1.35, 0.55, 1.2]} kecil>{`Diserap ${b}`}</Tanda>
      </group>
      <Tanda at={[-2.35, 6.05, -1]} kuat>{sisa ? `CO₂ berlebih: ${sisa}` : 'Udara seimbang'}</Tanda>
    </Ruang>
  );
};
