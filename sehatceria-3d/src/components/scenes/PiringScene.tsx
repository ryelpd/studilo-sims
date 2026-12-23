import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Papan, Tanda, ketukan } from '../three/kertas';
import { Diam } from '../three/alat';
import { Benda, useBawa } from '../three/bawa';
import { Hidupkan, Kilau } from '../three/efek';
import { Makanan } from '../three/makanan';
import { Orang, rangkaBaru, type Pose } from '../three/orang';
import { DOF, G, HALUS, KACA, gradasi, kotak, lekuk, part, putar, type Geo, type V3 } from '../three/model';
import { kalimatPiring, ketukZona, piringStore, taruhMakanan, tuangAir } from '../../store/labStore';
import { GELAS, GOLONGAN, MAKANAN, SEMUA_GOLONGAN, SEMUA_MAKANAN, isiZona, seimbang, zonaDi, type GolonganId, type MakananId } from '../../math/sehat';

/* Module 2: a plate with four parts, food on trays, a jug of water, and a child who feels it all. */

const LAYAR: Bingkai = { w: 15.6, h: 10.4, at: [0, 0.75, -0.1], iso: [0, 10.5, 12] };
const PIRING: V3 = [0, 0.05, 0.85];
type Baki = GolonganId | 'jajan';
const BAKI: Record<Baki, { at: V3; n: number; warna: string }> = {
  pokok: { at: [-5.2, 0, -3.05], n: 3, warna: GOLONGAN.pokok.warna },
  lauk: { at: [-5.2, 0, -0.6], n: 4, warna: GOLONGAN.lauk.warna },
  sayur: { at: [5.2, 0, -3.05], n: 3, warna: GOLONGAN.sayur.warna },
  buah: { at: [5.2, 0, -0.6], n: 4, warna: GOLONGAN.buah.warna },
  jajan: { at: [5.2, 0, 2.25], n: 3, warna: '#e7e2ee' },
};
const JARAK = (n: number) => (n === 4 ? 1.13 : 1.4);
const rumah = (m: MakananId): V3 => {
  const b = BAKI[MAKANAN[m].gol];
  const i = SEMUA_MAKANAN.filter((x) => MAKANAN[x].gol === MAKANAN[m].gol).indexOf(m);
  return [b.at[0] + (i - (b.n - 1) / 2) * JARAK(b.n), 0.16, b.at[2]];
};
const diPiring = (g: GolonganId, i: number, n: number): V3 => {
  const { dari, sampai } = GOLONGAN[g];
  const a = ((dari + (sampai - dari) * (n === 1 ? 0.5 : 0.25 + 0.5 * i)) * Math.PI) / 180;
  const r = n === 1 ? 1.12 : 1.27;
  return [PIRING[0] + Math.sin(a) * r, 0.24, PIRING[2] - Math.cos(a) * r];
};
const baki = (b: Baki) => (): Geo => { const w = JARAK(BAKI[b].n) * BAKI[b].n + 0.3; return [part(kotak(w, 0.14, 1.75, 0.07), BAKI[b].warna, { p: [0, 0.07, 0] }), part(kotak(w - 0.2, 0.03, 1.55, 0.015), gradasi(BAKI[b].warna, '#ffffff', 0.5), { p: [0, 0.14, 0] })]; };
const piring = (): Geo => {
  const zona = (v: THREE.Vector3) => { const r = Math.hypot(v.x, v.z); return r > 2.06 || v.y < 0.02 ? '#ffffff' : GOLONGAN[zonaDi(v.x, v.z)].warna; };
  return [
    part(new THREE.LatheGeometry([[0, 0], [1.5, 0], [1.55, 0.03], [2.1, 0.12], [2.38, 0.28], [2.42, 0.32], [2.4, 0.36], [2.34, 0.36], [2.12, 0.24], [2.05, 0.2], [1.9, 0.18], [1.2, 0.17], [0.6, 0.17], [0, 0.17]].map(([x, y]) => new THREE.Vector2(x, y)), 180), zona, { flat: true }),
    ...SEMUA_GOLONGAN.map((g) => { const a = (GOLONGAN[g].dari * Math.PI) / 180; return part(kotak(0.09, 0.09, 2.06, 0.035), '#ffffff', { p: [Math.sin(a) * 1.03, 0.19, -Math.cos(a) * 1.03], r: [0, -a, 0] }); }),
  ];
};
const alasPiring = (): Geo => [part(putar([[0, 0], [1.02, 0], [1.05, 0.03], [1.02, 0.07], [0.7, 0.05], [0, 0.05]], 60), '#ffffff')];
const gelasKaca = (): Geo => [part(putar([[0, 0], [0.4, 0], [0.42, 0.05], [0.52, 1.3], [0.55, 1.34], [0.5, 1.34], [0.4, 0.12], [0, 0.1]], 44), '#ffffff')];
const kendi = (): Geo => [
  part(putar([[0, 0], [0.62, 0], [0.7, 0.08], [0.72, 0.7], [0.56, 1.35], [0.52, 1.62], [0.62, 1.86], [0.58, 1.86], [0.47, 1.62], [0.5, 1.35], [0.62, 0.7], [0.58, 0.14], [0, 0.12]], 52), '#ffffff'),
];
const gagang = (): Geo => [...lekuk([[0.52, 1.6, 0], [0.98, 1.5, 0], [1.04, 0.85, 0], [0.68, 0.45, 0]], 0.085, '#5aa7dd', 30)];
const AIRM = new THREE.MeshPhysicalMaterial({ color: '#8fd6f5', transparent: true, opacity: 0.72, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.3 });
const [KENDI, GLS]: [V3, V3[]] = [[-5.9, 0.05, 2.75], [[-4.0, 0.05, 2.75], [-2.85, 0.05, 2.95]]];

const Minum: React.FC = () => {
  const air = piringStore.use((s) => s.air);
  const [jug, isi, isi2, alir] = [useRef<THREE.Group>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const o = useRef({ t: 9, lama: air, h: [air > 0 ? 1 : 0, air > 1 ? 1 : 0] });
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { if (air > o.current.lama) o.current.t = 0; o.current.lama = air; invalidate(); }, [air, invalidate]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const s = o.current;
    s.t += dt;
    const k = THREE.MathUtils.smoothstep(s.t, 0, 0.45) * (1 - THREE.MathUtils.smoothstep(s.t, 1.55, 2.05));
    const g = GLS[Math.max(0, air - 1)];
    // the jug leans over the glass; its lip stays above the middle
    jug.current!.position.set(KENDI[0] + (g[0] - 1.55 - KENDI[0]) * k, KENDI[1] + 1.55 * k, KENDI[2] + (g[2] - KENDI[2]) * k);
    jug.current!.rotation.z = -1.12 * THREE.MathUtils.smoothstep(k, 0.35, 1);
    const tuang = s.t > 0.42 && s.t < 1.5;
    [isi, isi2].forEach((r, i) => {
      const penuh = air > i ? (i === air - 1 && s.t < 1.5 ? THREE.MathUtils.clamp((s.t - 0.5) / 0.95, 0, 1) : 1) : 0;
      s.h[i] += (penuh - s.h[i]) * (1 - Math.exp(-dt * 14));
      r.current!.visible = s.h[i] > 0.02;
      r.current!.scale.set(1, Math.max(0.001, s.h[i]), 1);
    });
    alir.current!.visible = tuang;
    if (tuang) { alir.current!.position.set(g[0], 1.35, g[2]); alir.current!.scale.x = alir.current!.scale.z = 0.9 + 0.12 * Math.sin(s.t * 40); }
  });
  return (
    <group {...ketukan(tuangAir)}>
      <group ref={jug} position={KENDI}><mesh geometry={G('p-kendi', kendi)} material={KACA} /><mesh position={[0, 0.72, 0]} material={AIRM}><cylinderGeometry args={[0.52, 0.56, 1.1, 40]} /></mesh><Diam n="p-gagang" b={gagang} /></group>
      {GLS.map((g, i) => (
        <group key={i} position={g}>
          <mesh geometry={G('p-gelas', gelasKaca)} material={KACA} />
          <mesh ref={i ? isi2 : isi} material={AIRM} visible={false}><cylinderGeometry args={[0.46, 0.39, 1.05, 36]} onUpdate={(q) => { if (!q.userData.ok) { q.translate(0, 0.65, 0); q.userData.ok = true; } }} /></mesh>
        </group>
      ))}
      <mesh ref={alir} material={AIRM} visible={false}><cylinderGeometry args={[0.07, 0.06, 1.5, 14]} /></mesh>
      <mesh position={[-4.6, 0.9, 2.8]}><boxGeometry args={[4.4, 1.9, 2.0]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
    </group>
  );
};
const GAYA = { baju: '#2f9468', garis: '#fbf3e2', celana: '#33508a', tepi: '#4a6cab', sepatu: '#e8654f' };
/** The child behind the plate: waits, cheers when something healthy lands, dances when the plate is complete. */
const Teman: React.FC = () => {
  const s = piringStore.use((x) => x);
  const r = useMemo(rangkaBaru, []);
  const o = useRef({ t: 0, k: 0, h: 9, lama: s.senang });
  const penuh = seimbang(s.di, s.air);
  useEffect(() => { if (s.senang > o.current.lama) o.current.h = 0; o.current.lama = s.senang; }, [s.senang]);
  useFrame((_, dt) => { const q = o.current; q.t += Math.min(dt, 0.05); q.h += Math.min(dt, 0.05); q.k += ((penuh ? 1 : 0) - q.k) * (1 - Math.exp(-dt * 4)); }, -2);
  const pose = (): Pose => {
    const { t, k, h } = o.current;
    const l = h < 0.9 ? Math.sin((h / 0.9) * Math.PI) : 0;
    const loncat = Math.max(l * 0.2, k * Math.abs(Math.sin(t * 4.2)) * 0.14);
    const a = Math.max(l, k);
    const g = Math.sin(t * 4.2);
    const c = (x: V3, y: V3): V3 => [x[0] + (y[0] - x[0]) * a, x[1] + (y[1] - x[1]) * a + loncat, x[2] + (y[2] - x[2]) * a];
    return { p: [0, 1.08 + loncat + 0.008 * Math.sin(t * 2), 0], miring: k * 0.09 * g, kaki: [[0.16, 0.14 + loncat, 0.02], [-0.16, 0.14 + loncat, 0.02]], jinjit: [loncat * 2, loncat * 2], tangan: [c([0.42, 1.12, 0.16], [0.6, 2.25 + 0.12 * g * k, 0.16]), c([-0.42, 1.12, 0.16], [-0.6, 2.25 - 0.12 * g * k, 0.16])], siku: [[1, -0.4 + a, -0.2], [-1, -0.4 + a, -0.2]], tunduk: 0.1 - 0.16 * a, raut: a > 0.3 || s.di.length > 1 ? 'senang' : 'biasa', mata: t % 3.4 < 0.13 ? 0 : 1 };
  };
  return <group position={[0, 0.03, -2.75]} scale={1.3}><Orang gaya={GAYA} pose={pose} r={r} /></group>;
};
const Isi: React.FC = () => {
  const s = piringStore.use((x) => x);
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [s, invalidate]);
  const tempat = useMemo(() => SEMUA_GOLONGAN.map((g) => ({ id: g, p: diPiring(g, 0, 1) })), []);
  const b = useBawa(tempat, [0, 0.6, 0.6], (m) => taruhMakanan(m as MakananId), (m, ke) => { const id = m as MakananId; if (ke || s.di.includes(id)) taruhMakanan(id, s.di.includes(id) ? undefined : ke); }, 100);
  const jajan = s.di.filter((m) => MAKANAN[m].gol === 'jajan');
  return (
    <>
      {(Object.keys(BAKI) as Baki[]).map((k) => (
        <group key={k} position={BAKI[k].at}>
          <Diam n={`p-baki-${k}`} b={baki(k)} m={DOF} />
          <Tanda at={[0, 0.1, 1.12]} kecil>{k === 'jajan' ? 'Jajanan' : GOLONGAN[k].nama}</Tanda>
        </group>
      ))}
      <group position={PIRING} {...ketukan((e) => ketukZona(zonaDi(e.point.x - PIRING[0], e.point.z - PIRING[2])))}><Diam n="p-piring" b={piring} m={HALUS} /></group>
      <group position={[1.88, 0.05, -1.98]} visible={jajan.length > 0}><Diam n="p-alas" b={alasPiring} m={HALUS} /></group>
      {SEMUA_GOLONGAN.filter((g) => !isiZona(s.di, g).length).map((g) => { const p = diPiring(g, 0, 1); return <Tanda key={g} at={[p[0], 0.3, p[2]]} kecil warna={GOLONGAN[g].tua}>{g === 'pokok' ? 'Pokok' : g === 'lauk' ? 'Lauk' : GOLONGAN[g].nama}</Tanda>; })}
      {SEMUA_MAKANAN.map((m) => {
        const { gol } = MAKANAN[m];
        const ada = s.di.includes(m);
        const isi = gol === 'jajan' ? jajan : isiZona(s.di, gol);
        const i = isi.indexOf(m);
        const ke: V3 = !ada ? rumah(m) : gol === 'jajan' ? [1.88 + [0, -0.45, 0.45][i], 0.12, -1.98 + [-0.38, 0.32, 0.32][i]] : diPiring(gol, i, isi.length);
        return <Benda key={m} id={m} ke={ke} b={b} s={!ada ? 1.07 : gol === 'jajan' ? 0.62 : isi.length > 1 ? 0.92 : 1.12} jari={0.58} tinggi={0.3}><Makanan id={m} /></Benda>;
      })}
      <Minum />
      <Tanda at={[-4.9, 0.1, 3.85]} kecil={s.air > 0 || s.di.length < 3} kuat={!s.air && s.di.length >= 3}>{s.air ? `Air Putih ${s.air} dari ${GELAS}` : 'Air Putih'}</Tanda>
      <Teman />
      <Kilau at={[0, 1.2, 1.1]} no={s.akhir && (s.akhir === 'air' || MAKANAN[s.akhir].gol !== 'jajan') ? s.no : 0} r={seimbang(s.di, s.air) ? 3.2 : 1.7} s={seimbang(s.di, s.air) ? 0.28 : 0.16} />
      <Papan z={5.35} w={13} {...kalimatPiring(s)} />
      <Hidupkan />
    </>
  );
};
export const PiringScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
