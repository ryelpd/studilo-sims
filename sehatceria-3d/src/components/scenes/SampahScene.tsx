import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Papan, Tanda, ketukan } from '../three/kertas';
import { Diam } from '../three/alat';
import { Benda, useBawa, type Bawa } from '../three/bawa';
import { Hidupkan, Kilau, mantul } from '../three/efek';
import { Orang, rangkaBaru, type Pose } from '../three/orang';
import { kedip } from '../three/kegiatan';
import { DOF, HALUS, type V3 } from '../three/model';
import { LAHAN_Y, SAMPAH_GEO, badanKupu, bunga, lahan, lalat, pagar, pohon, sayapKupu, tong, tutupTong } from '../three/taman';
import { buangSampah, kalimatSampah, ketukSampah, ketukTong, sampahStore } from '../../store/labStore';
import { SAMPAH, SEMUA_SAMPAH, SEMUA_TONG, TONG, type SampahId, type TongId } from '../../math/sehat';

/* Module 3C: litter and flies in the yard, three bins, and flowers that come up when it is clean. */

const LAYAR: Bingkai = { w: 14.4, h: 9.8, at: [0, 0.8, 0], iso: [0, 8.2, 13] };
const TX: Record<TongId, number> = { organik: -2.9, kertas: 0, plastik: 2.9 };
const TZ = -1.45;
const LETAK: Record<SampahId, V3> = { pisang: [-3.5, LAHAN_Y, 1.0], botol: [-1.55, LAHAN_Y, 1.45], kertas: [0.35, LAHAN_Y, 0.85], apel: [2.2, LAHAN_Y, 1.4], gelas: [3.95, LAHAN_Y, 0.85], koran: [-2.7, LAHAN_Y, 2.65], tulang: [0.45, LAHAN_Y, 2.65], kantong: [3.3, LAHAN_Y, 2.6] };
const acak = (i: number, k = 1) => { const x = Math.sin(i * 39.7 * k + k * 11.3) * 43758.5453; return x - Math.floor(x); };

const Tong: React.FC<{ t: TongId; buka: boolean; no: number }> = ({ t, buka, no }) => {
  const [g, l] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const o = useRef({ a: 0, k: 9, lama: no, tahan: 0 });
  useEffect(() => { if (no && no !== o.current.lama) { o.current.k = 0; o.current.tahan = 0.85; } o.current.lama = no; }, [no]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const s = o.current;
    s.tahan -= dt;
    s.a += ((buka || s.tahan > 0 ? 1 : 0) - s.a) * (1 - Math.exp(-dt * 11));
    l.current!.rotation.x = -1.75 * s.a;
    s.k += dt;
    const u = s.k - 0.62;
    const q = u > 0 && u < 1 ? Math.exp(-u * 7) * Math.sin(u * 24) * 0.09 : 0;
    g.current!.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6);
  });
  return (
    <group position={[TX[t], LAHAN_Y, TZ]} {...ketukan(() => ketukTong(t))}>
      <group ref={g} scale={1}><Diam n={`sp-tong-${t}`} b={tong(t)} /><group ref={l} position={[0, 1.47, -0.8]}><Diam n={`sp-tutup-${t}`} b={tutupTong(t)} /></group></group>
      <mesh position={[0, 0.95, 0]}><cylinderGeometry args={[1.05, 0.95, 1.95, 14]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
      <Tanda at={[0, 0.1, 0.98]} kecil>{TONG[t].nama}</Tanda>
    </group>
  );
};
const Sampah: React.FC<{ id: SampahId; b: Bawa; pilih: boolean; dalam: boolean }> = ({ id, b, pilih, dalam }) => {
  const [hilang, setHilang] = useState(dalam);
  useEffect(() => { if (!dalam) setHilang(false); }, [dalam]);
  const t = SAMPAH[id].tong;
  if (dalam && hilang) return null;
  return <Benda id={id} ke={dalam ? [TX[t], LAHAN_Y + 0.75, TZ] : LETAK[id]} b={b} pilih={pilih} s={dalam ? 0.72 : 1.18} kaku={dalam} jari={0.68} tinggi={0.3} lewat={(p, q) => (dalam ? [(p.x + q.x) / 2, 4.4, (p.z + q.z) / 2] : null)} onTiba={() => sampahStore.get().di.includes(id) && setHilang(true)}><Diam n={`sp-${id}`} b={SAMPAH_GEO[id]} m={HALUS} /></Benda>;
};
/** Two flies for every piece of litter; they fly off when it is gone. */
const Lalat: React.FC = () => {
  const g = useRef<THREE.Group>(null);
  const o = useRef({ t: 0, k: new Float32Array(16) });
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const { di } = sampahStore.get();
    o.current.t += dt;
    const { t, k } = o.current;
    g.current!.children.forEach((c, i) => {
      const id = SEMUA_SAMPAH[i >> 1];
      k[i] += ((di.includes(id) ? 1 : 0) - k[i]) * (1 - Math.exp(-dt * 1.3));
      const p = LETAK[id];
      const w = 1.7 + acak(i) * 1.4;
      const a = t * w * (i % 2 ? 1 : -1) + i * 2.1;
      const [x, z] = [Math.cos(a) * (0.5 + 0.18 * Math.sin(t * 2.3 + i)), Math.sin(a) * (0.42 + 0.14 * Math.cos(t * 1.9 + i))];
      const pergi = k[i] ** 1.6;
      c.position.set(p[0] + x + pergi * (acak(i, 2) - 0.5) * 9, p[1] + 0.85 + 0.2 * Math.sin(t * 5.1 + i * 1.3) + pergi * 6.5, p[2] + z - pergi * 4);
      c.rotation.y = -a + (i % 2 ? 0 : Math.PI);
      c.rotation.z = 0.2 * Math.sin(t * 9 + i);
      c.visible = k[i] < 0.96;
    });
  });
  return <group ref={g}>{Array.from({ length: 16 }, (_, i) => <group key={i} scale={1.15}><Diam n="sp-lalat" b={lalat} /></group>)}</group>;
};
const BUNGA: Array<[number, number, string]> = [[-6.3, 1.7, '#ef6a8c'], [-5.4, 2.7, '#ffd23f'], [-4.6, -0.3, '#ffffff'], [-1.4, 0.35, '#ffd23f'], [1.4, 0.2, '#ef6a8c'], [4.7, -0.2, '#ffd23f'], [5.6, 2.4, '#ef6a8c'], [6.4, 1.1, '#ffffff'], [-1.2, 2.95, '#ffffff'], [2.0, 2.95, '#ffd23f']];
const Bunga: React.FC<{ n: number }> = ({ n }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(BUNGA.map(() => -1));
  const jam = useRef(0);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    jam.current += dt;
    const ada = Math.round((n / SEMUA_SAMPAH.length) * BUNGA.length);
    g.current!.children.forEach((c, i) => {
      if (i < ada) t.current[i] = Math.max(0, t.current[i]) + dt;
      else t.current[i] = -1;
      c.scale.setScalar(Math.max(0.001, 1.2 * mantul(t.current[i])));
      c.rotation.z = 0.07 * Math.sin(jam.current * 1.7 + i);
    });
  });
  return <group ref={g}>{BUNGA.map(([x, z, w], i) => <group key={i} position={[x, LAHAN_Y, z]} scale={0.001}><Diam n={`sp-bunga-${w}`} b={() => bunga(w)} m={DOF} /></group>)}</group>;
};
const Kupu: React.FC<{ ada: boolean }> = ({ ada }) => {
  const g = useRef<THREE.Group>(null);
  const o = useRef({ t: 0, k: 0 });
  useFrame((_, raw) => {
    const s = o.current;
    const dt = Math.min(raw, 0.05);
    s.t += dt;
    s.k += ((ada ? 1 : 0) - s.k) * (1 - Math.exp(-dt * 1.2));
    g.current!.visible = s.k > 0.02;
    g.current!.children.forEach((c, i) => {
      const a = s.t * (0.42 + i * 0.09) + i * 2.1;
      c.position.set(Math.sin(a) * (4.2 - i * 0.7), 1.4 + i * 0.35 + 0.3 * Math.sin(s.t * 2 + i) + (1 - s.k) * 5, 0.9 + Math.cos(a * 1.3) * 1.5);
      c.rotation.y = a + Math.PI / 2 + (Math.cos(a) < 0 ? 0.6 : 0);
      const f = 0.25 + 0.95 * Math.abs(Math.sin(s.t * 11 + i));
      c.children[1].rotation.z = f;
      c.children[2].rotation.z = -f;
    });
  });
  return <group ref={g} visible={false}>{['#58b9e0', '#ffb02e', '#ef6a8c'].map((w, i) => <group key={i} scale={1.35}><Diam n="sp-kupu" b={badanKupu} />{[1, -1].map((s) => <group key={s}><group scale={[s, 1, 1]}><Diam n={`sp-sayap-${w}`} b={sayapKupu(w)} /></group></group>)}</group>)}</group>;
};
const GAYA = { baju: '#58a6e0', garis: '#fbf3e2', celana: '#7a4fa8', tepi: '#8f66ba', sepatu: '#e8654f', rambut: 'kuncir' as const, ikat: '#ffd23f' };
const Anak: React.FC<{ no: number; bersih: boolean }> = ({ no, bersih }) => {
  const r = useMemo(rangkaBaru, []);
  const o = useRef({ t: 0, h: 9, lama: no, k: 0 });
  useEffect(() => { if (no !== o.current.lama && no) o.current.h = 0; o.current.lama = no; }, [no]);
  useFrame((_, raw) => { const dt = Math.min(raw, 0.05); const s = o.current; s.t += dt; s.h += dt; s.k += ((bersih ? 1 : 0) - s.k) * (1 - Math.exp(-dt * 4)); }, -2);
  const pose = (): Pose => {
    const { t, h, k } = o.current;
    const l = Math.max(h < 0.8 ? Math.sin((h / 0.8) * Math.PI) : 0, k);
    const y = l * (0.05 + 0.13 * Math.abs(Math.sin(t * 5)));
    // before it is clean: one hand fans the smell away
    const kipas = (1 - l) * (sampahStore.get().di.length < 4 ? 1 : 0);
    const m = (a: V3, b: V3, q: number): V3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q + y, a[2] + (b[2] - a[2]) * q];
    return { p: [0, 1.08 + y, 0], kaki: [[0.16, 0.14 + y, 0], [-0.16, 0.14 + y, 0]], jinjit: [y * 2, y * 2], tangan: [m([0.42, 1.12, 0.12], [0.6, 2.3, 0.14], l), m(kipas ? [-0.22 + 0.13 * Math.sin(t * 8), 1.98, 0.62] : [-0.42, 1.12, 0.12], [-0.6, 2.3, 0.14], l)], siku: [[1, -0.4 + l, -0.1], [-1, -0.4 + l, -0.1]], toleh: 0.1, teleng: kipas * 0.1, raut: l > 0.3 || !kipas ? 'senang' : 'biasa', mata: kedip(t) };
  };
  return <group position={[-5.75, LAHAN_Y, 0.55]} rotation={[0, 0.5, 0]} scale={1.05}><Orang gaya={GAYA} pose={pose} r={r} /></group>;
};
const Halaman = () => [...pagar(13.2)().map((g) => g.translate(0, LAHAN_Y - 0.02, -2.95)), ...pohon(0.95).map((g) => g.translate(-5.7, LAHAN_Y, -2.0)), ...pohon(0.88, 1).map((g) => g.translate(5.9, LAHAN_Y, -1.95))];
const Isi: React.FC = () => {
  const s = sampahStore.use((x) => x);
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [s, invalidate]);
  const tempat = useMemo(() => SEMUA_TONG.map((t) => ({ id: t, p: [TX[t], LAHAN_Y + 1.6, TZ] as V3 })), []);
  const b = useBawa(tempat, [0, 1, 0.8], (x) => ketukSampah(x as SampahId), (x, t) => buangSampah(x as SampahId, t), 120);
  const habis = s.di.length === SEMUA_SAMPAH.length;
  return (
    <>
      <Diam n="sp-lahan" b={lahan(14.2, 6.9)} m={DOF} />
      <Diam n="sp-halaman" b={Halaman} m={DOF} />
      {SEMUA_TONG.map((t) => <Tong key={t} t={t} buka={b.dekat === t || !!s.pilih} no={s.akhir === t ? s.no : 0} />)}
      {SEMUA_SAMPAH.map((id) => <Sampah key={id} id={id} b={b} pilih={s.pilih === id} dalam={s.di.includes(id)} />)}
      <Lalat />
      <Bunga n={s.di.length} />
      <Kupu ada={habis} />
      <Anak no={s.no} bersih={habis} />
      {s.akhir && <Kilau at={[TX[s.akhir], 2.4, TZ + 0.6]} no={s.no} r={habis ? 3 : 1.6} s={habis ? 0.26 : 0.17} />}
      <Papan z={5.0} w={12.8} {...kalimatSampah(s)} />
      <Hidupkan />
    </>
  );
};
export const SampahScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
