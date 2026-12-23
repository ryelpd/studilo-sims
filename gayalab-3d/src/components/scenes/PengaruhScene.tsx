import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SISA_TEKAN, langkahGeser } from '../../math/gaya';
import { aksi, aksiSelesai, mulai, type Fase, type Foto } from '../../store/labStore';
import { desir, dung } from '../../math/sfx';
import { Diam, MobilMainan, RODA_R, geoBola } from '../three/alat';
import { AnakKecil, Orang, jalanBaru, jalanKe, type Mau } from '../three/anak';
import { antara, dekat, halus, useLaju } from '../three/gerak';
import { Kolam, Lantai, acak, useKolam } from '../three/bersama';
import { Ruas, Teks, putus } from '../three/dasar';
import { Kertas, ketukan } from '../three/kertas';
import { DOF, LOGAM, batang, bola, cincin, kotak, part, pipa, silinder, type V3 } from '../three/model';
import { PanahGaya } from '../three/panah';
import { Ruang, jepret } from '../three/Ruang';

/* ============================================================================
 * Modul 2: what forces do to things. Every try takes a picture just before and
 * just after, so that it can be written into the report.
 * ========================================================================== */

const R90 = Math.PI / 2;
/** Pictures before and after: `awal()` when the try starts, `akhir()` when things rest. */
function useFoto(at: () => V3, lebar: number) {
  const f = useRef<{ awal: Promise<string> | null; sesudah: Promise<string> | null }>({ awal: null, sesudah: null });
  return {
    awal: () => void (f.current = { awal: jepret(at(), lebar), sesudah: null }),
    /** for things that must be seen while they still move */
    sesudah: () => void (f.current.sesudah ??= jepret(at(), lebar)),
    akhir: () => {
      const { awal: a, sesudah: b } = f.current;
      if (!a) return;
      f.current.awal = null;
      void Promise.all([a, b ?? jepret(at(), lebar)]).then(([awal, akhir]) => aksiSelesai({ awal, akhir } satisfies Foto));
    },
  };
}
/** True in the first frame after the phase changed to `ke`. */
function useMasuk(fase: Fase) {
  const lama = useRef<Fase>('siap');
  return (ke: Fase) => {
    const ya = fase === ke && lama.current !== ke;
    if (fase !== lama.current && fase === ke) lama.current = fase;
    else if (fase !== ke && lama.current === ke) lama.current = fase;
    return ya;
  };
}

/* ------------------------------------------------- still → moving: kicking a ball */
const BR = 0.62;
const BX = -1.7;
/** Way of the kicking ankle in the child's own frame: back, through the ball, up and home. */
const AYUN: Array<[t: number, y: number, z: number]> = [[0.62, 0.2, -0.3], [0.74, 0.42, -0.62], [0.86, 0.5, -0.66], [0.98, 0.2, 0.5], [1.1, 0.5, 0.78], [1.26, 0.6, 0.72], [1.5, 0.3, 0.3]];
const DARI = -3.1;
const SAMPAI = -1.36;
const Tendangan: React.FC = () => {
  const { fase, kuat } = aksi.use((s) => s);
  const orang = useRef<Orang>(null as never);
  orang.current ??= new Orang(BX + DARI, -0.17);
  const b = useRef<THREE.Group>(null);
  const masuk = useMasuk(fase);
  const debu = useKolam(16);
  const s = useRef({ t: 0, x: 0, v: 0, kena: false, F: 0, usai: 0, hidup: 0, siap: false, jalan: jalanBaru(), ayun: false });
  const foto = useFoto(() => [BX + s.current.x * 0.5 - 0.3, 1.3, 0], 6.4);
  useLaju((dt) => {
    const q = s.current;
    const o = orang.current;
    const lari = fase === 'gerak';
    if (masuk('gerak')) Object.assign(q, { t: -1, kena: false, usai: 0 });
    let gerak = lari;
    const m: Mau = { x: o.x, nafas: 1 };
    if (lari && (q.siap || q.t >= 0)) {
      if (q.t < 0) {
        foto.awal();
        q.t = 0;
      }
      q.t += dt;
      const t = q.t;
      // run-up, swing back, kick, follow through
      m.x = BX + DARI + (SAMPAI - DARI) * halus((t - 0.12) / 0.78) + 0.16 * halus((t - 0.95) / 0.35);
      m.condong = t < 0.12 ? -0.06 : t < 0.7 ? 0.14 : t < 0.92 ? 0.04 : t < 1.35 ? -0.2 : 0;
      m.jongkok = t > 0.7 && t < 1 ? 0.07 : 0;
      m.raut = t < 1.02 ? 'kuat' : 'senang';
      const [t0, t1] = [AYUN[0][0], AYUN[AYUN.length - 1][0]];
      if (t > t0 && t < t1) {
        const i = AYUN.findIndex((p) => p[0] > t);
        const [p, r] = [AYUN[i - 1], AYUN[i]];
        const u = halus((t - p[0]) / (r[0] - p[0]));
        m.ayun = [-0.135, p[1] + (r[1] - p[1]) * u, p[2] + (r[2] - p[2]) * u];
        if (!q.ayun) {
          // starts from where the foot is
          q.ayun = true;
        }
        const a = o.mata[1];
        const w = Math.min(1, (t - t0) / 0.1);
        m.ayun = [a.x + (m.ayun[0] - a.x) * w, a.y + (m.ayun[1] - a.y) * w, a.z + (m.ayun[2] - a.z) * w];
        o.kaki[1].miring = t < 0.95 ? 0.5 : t < 1.25 ? -0.25 : 0;
      } else if (q.ayun) {
        q.ayun = false;
        o.turunkan();
      }
      if (!q.kena && t >= 0.975) {
        q.kena = true;
        q.v = 1.4 + kuat * 0.9;
        q.F = 1;
        dung();
        for (let i = 0; i < 9; i++) debu.lahir({ x: BX - 0.5, y: 0.2, z: acak(-0.3, 0.3), vx: acak(-0.6, 1.4), vy: acak(0.3, 1.2), vz: acak(-1, 1), lama: 0.6, r: acak(0.05, 0.12) });
      }
      if (t > 1.2) foto.sesudah();
      q.F = dekat(q.F, 0, dt, 5.5); // the foot pushes only while it touches the ball
      const n = langkahGeser({ x: q.x, v: q.v }, 0, 1, 0.11, dt);
      q.x = n.x;
      q.v = n.v;
      if (t > 1.8) {
        m.toleh = -0.25;
        if (t < 3) m.isyarat = 'sorak';
      }
      if (q.kena && !q.v && (q.usai += dt) > 0.25) foto.akhir();
    } else if (fase !== 'selesai') {
      if (q.ayun) o.turunkan();
      Object.assign(q, { F: 0, v: 0, ayun: false });
      const j = jalanKe(o, q.jalan, dt, BX + DARI, -0.17, Math.PI / 2, 3.6, Math.abs(o.x - BX - DARI) < 2.4);
      q.x = dekat(q.x, 0, dt, 5);
      Object.assign(m, { x: j.x, z: j.z, yaw: j.yaw });
      q.siap = j.tiba && q.x === 0;
      m.toleh = q.siap ? -0.5 : 0;
      gerak ||= !q.siap;
    } else {
      q.F = 0;
      Object.assign(m, { raut: 'senang', toleh: -0.4 });
    }
    o.langkah(dt, m);
    b.current!.position.x = BX + q.x;
    b.current!.rotation.z = -q.x / BR;
    const ada = debu.langkah(dt);
    gerak ||= o.bergerak || ada;
    q.hidup = gerak ? 8 : q.hidup - dt;
    return gerak || q.hidup > 0;
  }, [fase, kuat]);
  return (
    <>
      <AnakKecil o={orang} />
      <group ref={b} position={[BX, 0.09 + BR, 0]} {...ketukan(() => mulai(aksi))}><mesh visible={false}><sphereGeometry args={[1.2, 10, 8]} /></mesh><Diam n="bola" b={geoBola} scale={BR} /></group>
      <PanahGaya jenis="otot" geser={[0.3, 0.45, 0]} f={() => (s.current.F > 0.08 ? { p: [BX - 0.5, 0.75, 0.95], v: [(0.8 + kuat * 0.5) * (0.4 + 0.6 * s.current.F), 0, 0] } : null)} />
      <Kolam k={debu} />
    </>
  );
};
export const GerakScene: React.FC = () => (
  <Ruang bingkai={{ w: 17, h: 7, at: [0.8, 1, 0.2], iso: [0, 6.4, 14], tepat: [0, 16, 0.2] }}>
    <Kertas w={16.4} d={8} x={0.8} z={0.4} bawah judul="Diam → Bergerak" catatan="Tendangan memberi gaya pada bola" />
    <Lantai x0={-7} x1={8.6} z={0} d={3.4} motif="karet" />
    <Ruas r={[[[BX, -1.85], [BX, -2.3]]]} warna="#6b6862" w={0.05} />
    <Teks at={[BX, -2.62]} s={0.36} warna="#6b6862">bola diam di sini</Teks>
    <Tendangan />
  </Ruang>
);

/* ------------------------------------------------- moving → still: bicycle brake */
const RW = 2.15;
const HW = 2.75;
const rodaSepeda = () => {
  const tapak = Array.from({ length: 56 }, (_, i) => (i / 56) * Math.PI * 2).map((a) => part(kotak(0.05, 0.12, 0.3, 0.015), '#23272c', { p: [Math.cos(a) * (RW + 0.02), Math.sin(a) * (RW + 0.02), 0], r: [0, 0, a - R90] }));
  return [part(new THREE.TorusGeometry(RW - 0.1, 0.16, 18, 96), '#2f343a'), ...tapak, part(cincin(RW - 0.2, 0.055, 96), '#f3efe5')];
};
const JARI2 = 20;
const velg = () => [
  part(new THREE.CylinderGeometry(RW - 0.24, RW - 0.24, 0.22, 90, 1, true).rotateX(R90), '#cfd5da'),
  ...[-1, 1].map((k) => part(new THREE.RingGeometry(RW - 0.47, RW - 0.24, 90).rotateY(k > 0 ? 0 : Math.PI), '#dde2e6', { p: [0, 0, k * 0.11] })),
  ...Array.from({ length: JARI2 }, (_, i) => {
    const a = (i / JARI2) * Math.PI * 2;
    const k = i % 2 ? 1 : -1;
    const m = a + (i % 4 < 2 ? 0.35 : -0.35);
    return batang([Math.cos(m) * 0.2, Math.sin(m) * 0.2, k * 0.2], [Math.cos(a) * (RW - 0.44), Math.sin(a) * (RW - 0.44), 0], 0.016, '#c3cad0');
  }).flat(),
  part(silinder(0.2, 0.2, 0.44, 28), '#aab2b9', { r: [R90, 0, 0] }),
  part(silinder(0.09, 0.09, 0.9, 20), '#7c858d', { r: [R90, 0, 0] }),
];
const Rem: React.FC = () => {
  const { fase, rem } = aksi.use((s) => s);
  const roda = useRef<THREE.Group>(null);
  const tuas = useRef<THREE.Group>(null);
  const sepatu = useRef<Array<THREE.Group | null>>([]);
  const kabel = useRef<THREE.Mesh>(null);
  const kilau = useRef<THREE.Mesh>(null);
  const masuk = useMasuk(fase);
  const debu = useKolam(18);
  const s = useRef({ v: 0, a: 0, k: 0, t: 0, diam: 0 });
  const foto = useFoto(() => [0.3, HW + 0.2, 0], 7.4);
  useLaju((dt) => {
    const q = s.current;
    if (masuk('gerak')) Object.assign(q, { t: 0, diam: 0 });
    q.k = dekat(q.k, rem ? 1 : 0, dt, 11);
    const lari = fase === 'gerak';
    if (lari) {
      q.t += dt;
      if (!rem && q.t < 0.9) q.v = Math.min(9, q.v + dt * 11);
      if (rem && q.k > 0.75) {
        if (q.v > 0 && q.diam === 0) {
          foto.awal();
          q.diam = 1e-6;
          desir(1.4, 900, 380, 0.05);
        }
        q.v = Math.max(0, q.v - dt * 5.4);
        if (q.v === 0 && (q.diam += dt) > 0.3) foto.akhir();
      } else q.v = Math.max(0, q.v - dt * 0.06);
    } else q.v = Math.max(0, q.v - dt * 8);
    q.a -= q.v * dt;
    roda.current!.rotation.z = q.a;
    // fast spokes melt into a haze
    (kilau.current!.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (q.v - 4) / 5) * 0.2;
    kilau.current!.visible = q.v > 4;
    sepatu.current.forEach((g, i) => void (g!.position.z = (i ? 1 : -1) * (0.34 - 0.115 * q.k)));
    tuas.current!.rotation.z = 0.5 * q.k - 0.06;
    antara(kabel.current!, [-3.42 - 0.1 * q.k, 4.42 + 0.26 * q.k, 0], [0, HW + RW + 0.62, 0], 0.03);
    if (rem && q.v > 1 && q.k > 0.7 && Math.random() < dt * 22) debu.lahir({ x: 0.45, y: HW + RW - 0.25, z: acak(-0.25, 0.25), vx: acak(0.6, 1.8), vy: acak(-0.2, 0.5), vz: acak(-0.3, 0.3), lama: 0.6, r: acak(0.05, 0.1) });
    return debu.langkah(dt) || lari || q.v > 0 || (q.k !== 0 && q.k !== 1);
  }, [fase, rem]);
  const tekanRem = () => (aksi.get().fase === 'gerak' ? aksi.set({ rem: true }) : mulai(aksi));
  return (
    <>
      <Diam n="dudukan-roda" b={() => [part(kotak(4.6, 0.26, 2.2, 0.1), '#c08f52', { p: [0, 0.17, 0] }), ...[-1, 1].flatMap((k) => [...pipa([[-0.9, 0.25, k * 0.75], [-0.45, 1.6, k * 0.5], [0, HW, k * 0.4]], () => 0.11, () => '#3f9a63', 14, 14), ...pipa([[0.9, 0.25, k * 0.75], [0.45, 1.6, k * 0.5], [0, HW, k * 0.4]], () => 0.11, () => '#3f9a63', 14, 14)])]} />
      <group ref={roda} position={[0, HW, 0]}><Diam n="ban-sepeda" m={DOF} b={rodaSepeda} /><Diam n="velg" m={LOGAM} b={velg} /><Diam n="mata-kucing" b={() => [part(kotak(0.42, 0.2, 0.07, 0.03), '#ee8a1c', { p: [1.15, 0, 0.12], r: [0, 0, R90] })]} /></group>
      <mesh ref={kilau} position={[0, HW, 0.14]} visible={false}><ringGeometry args={[0.3, RW - 0.48, 64]} /><meshBasicMaterial color="#e9edf0" transparent opacity={0} depthWrite={false} /></mesh>
      <group position={[0, HW, 0]} {...ketukan(tekanRem)}><mesh visible={false}><cylinderGeometry args={[RW, RW, 0.8, 24]} /></mesh></group>
      {/* brake shoes on the rim */}
      <Diam n="lengan-rem" b={() => [...[-1, 1].flatMap((k) => pipa([[0, HW + RW + 0.62, 0], [0, HW + RW + 0.45, k * 0.42], [0, HW + RW - 0.1, k * 0.52]], () => 0.07, () => '#5a6068', 12, 12)), part(bola(16, 12), '#33383f', { p: [0, HW + RW + 0.62, 0], s: 0.13 })]} />
      {[0, 1].map((i) => <group key={i} ref={(r) => void (sepatu.current[i] = r)} position={[0, HW + RW - 0.34, i ? 0.34 : -0.34]}><Diam n="sepatu-rem" b={() => [part(kotak(0.95, 0.24, 0.16, 0.06), '#b3262a'), part(kotak(0.4, 0.14, 0.3, 0.05), '#5a6068')]} /></group>)}
      {/* handlebar with the lever */}
      <Diam n="setang" b={() => [part(kotak(0.7, 0.26, 1.2, 0.1), '#c08f52', { p: [-5, 0.17, 0] }), ...batang([-5, 0.3, 0], [-5, 5, 0], 0.11, '#8d969e'), ...batang([-5.3, 5, 0], [-3.2, 5, 0], 0.13, '#8d969e'), ...batang([-6.5, 5, 0], [-5.05, 5, 0], 0.2, '#33383f'), ...batang([-3.7, 5, 0], [-2.5, 5, 0], 0.2, '#33383f')]} />
      <group ref={tuas} position={[-3.95, 4.82, 0]} {...ketukan(tekanRem)}>
        <mesh position={[0.9, -0.5, 0]} visible={false}><boxGeometry args={[2.6, 1.6, 1.2]} /></mesh>
        <Diam n="tuas-rem" b={() => [part(bola(18, 12), '#5a6068', { s: 0.17 }), ...pipa([[0, 0, 0], [0.45, -0.46, 0], [1.05, -0.78, 0], [1.75, -1.0, 0]], (t) => 0.095 - 0.025 * t, () => '#d9403a', 18, 14)]} />
      </group>
      <mesh ref={kabel} castShadow><cylinderGeometry args={[1, 1, 1, 10]} /><meshStandardMaterial color="#33383f" roughness={0.6} /></mesh>
      <PanahGaya jenis="otot" tebal={0.9} geser={[-0.4, -0.42, 0]} f={() => (s.current.k > 0.3 && fase === 'gerak' ? { p: [-2.9, 2.75, 0.3], v: [0, 1.25 * s.current.k, 0] } : null)} />
      <PanahGaya jenis="gesek" geser={[-0.6, 0.45, 0]} f={() => (rem && s.current.v > 0.1 && s.current.k > 0.7 ? { p: [0.55, HW + RW + 0.12, 0.62], v: [-1.9, 0, 0] } : null)} />
      <Kolam k={debu} />
    </>
  );
};

/* ------------------------------------------------- moving → still: car against a cushion */
const BANTAL = 3.1;
const DuniaBantal: React.FC = () => {
  const { fase, kuat } = aksi.use((s) => s);
  const mobil = useRef<THREE.Group>(null);
  const badan = useRef<THREE.Group>(null);
  const roda = useRef<THREE.Group[]>([]);
  const bantal = useRef<THREE.Group>(null);
  const masuk = useMasuk(fase);
  const debu = useKolam(14);
  const s = useRef({ x: 0, v: 0, t: 0, d: 0, F: 0, ang: 0, va: 0, usai: 0, kena: false });
  const foto = useFoto(() => [-3.8 + s.current.x + 0.9, 1.2, 0], 6.4);
  const [A0, DEPAN] = [-4.4, 1.22];
  useLaju((dt) => {
    const q = s.current;
    if (masuk('gerak')) Object.assign(q, { t: 0, usai: 0, kena: false });
    let gerak = fase === 'gerak';
    const xl = q.x;
    const vl = q.v;
    if (gerak) {
      q.t += dt;
      const cepat = 2.2 + kuat * 1.5;
      if (q.t < 0.45) q.v = cepat * halus(q.t / 0.45);
      if (q.t >= 0.45 && q.t - dt < 0.45) foto.awal();
      const jarak = BANTAL - DEPAN - A0;
      for (let i = 0; i < 4; i++) {
        const h = dt / 4;
        const tekan = Math.max(0, q.x - jarak);
        // soft foam: pushes back and swallows the motion
        q.F = tekan > 0 && q.v > 0 ? tekan * 34 + q.v * 5 : dekat(q.F, 0, h, 2.5);
        if (tekan > 0) q.v = Math.max(0, q.v - q.F * h);
        q.x += q.v * h;
        if (tekan > 0 && !q.kena) {
          q.kena = true;
          dung();
          for (let k = 0; k < 7; k++) debu.lahir({ x: BANTAL + acak(-0.2, 0.2), y: acak(0.3, 1.4), z: acak(-1, 1), vx: acak(-1.6, -0.3), vy: acak(0, 0.7), vz: acak(-0.8, 0.8), lama: 0.8, r: acak(0.1, 0.18) });
        }
        q.d = tekan;
      }
      if (q.kena && Math.abs(q.v) < 0.03) {
        q.v = 0;
        if ((q.usai += dt) > 0.25) foto.akhir();
      }
    } else {
      q.v = q.F = 0;
      if (fase === 'siap') {
        q.x = dekat(q.x, 0, dt, 4.5);
        q.d = Math.max(0, q.x - (BANTAL - DEPAN - A0));
        gerak = q.x !== 0;
      }
    }
    q.va += ((-(q.v - vl) / Math.max(dt, 1e-3)) * 0.055 - q.ang * 120 - q.va * 12) * dt;
    q.ang += q.va * dt;
    mobil.current!.position.x = A0 + q.x;
    badan.current!.rotation.z = Math.max(-0.12, Math.min(0.12, -q.ang));
    roda.current.forEach((r) => (r.rotation.z -= (q.x - xl) / RODA_R));
    bantal.current!.scale.set(1 - q.d * 0.42, 1 + q.d * 0.09, 1 + q.d * 0.06);
    return debu.langkah(dt) || gerak || Math.abs(q.ang) + Math.abs(q.va) > 0.004;
  }, [fase, kuat]);
  return (
    <>
      <group ref={mobil} position={[A0, 0.09, 0]} {...ketukan(() => mulai(aksi))}><mesh position={[0, 0.7, 0]} visible={false}><boxGeometry args={[3, 1.8, 2]} /></mesh><group ref={badan}><MobilMainan roda={roda} /></group></group>
      <group position={[BANTAL + 1.5, 0.09, 0]}>
        <group ref={bantal}><Diam n="bantal" m={DOF} position={[0, 0, 0]} b={() => [part(kotak(1.5, 1.75, 3, 0.42), '#5f9fd6', { p: [-0.75, 0.9, 0] }), part(kotak(1.52, 0.1, 3.03, 0.05), '#f3efe5', { p: [-0.75, 0.9, 0] }), ...[-0.7, 0.7].map((z) => part(bola(14, 10), '#f3efe5', { p: [-1.49, 1.25, z], s: [0.05, 0.11, 0.11] }))]} /></group>
        <Diam n="dinding" b={() => [part(kotak(0.4, 2.2, 3.4, 0.1), '#c08f52', { p: [0.2, 1.1, 0] }), part(kotak(1.3, 0.2, 3.4, 0.08), '#c08f52', { p: [0.7, 0.1, 0] })]} />
      </group>
      <PanahGaya jenis="pegas" teks="Gaya dari bantalan" geser={[-0.3, 0.45, 0]} f={() => (s.current.F > 0.8 && fase === 'gerak' ? { p: [BANTAL + s.current.d + 0.2, 1.95, 0.6], v: [-Math.min(2.6, 0.8 + s.current.F * 0.05), 0, 0] } : null)} />
      <Kolam k={debu} />
    </>
  );
};
export const HentiScene: React.FC = () => {
  const henti = aksi.use((s) => s.henti);
  return henti === 'rem' ? (
    <Ruang key="r" bingkai={{ w: 13.4, h: 7.6, at: [-1.7, 2.45, 0], iso: [2.4, 3, 14], tepat: [0, 0.4, 18] }}>
      <Kertas w={12.6} d={7} x={-1.7} z={0.4} bawah judul="Bergerak → Berhenti" catatan="Sepatu rem menjepit roda" />
      <Rem />
    </Ruang>
  ) : (
    <Ruang key="b" bingkai={{ w: 14, h: 6.4, at: [0, 0.9, 0.2], iso: [0, 6.4, 14], tepat: [0, 16, 0.2] }}>
      <Kertas w={13.6} d={7.8} z={0.4} bawah judul="Bergerak → Berhenti" catatan="Bantalan mendorong balik mobil" />
      <Lantai x0={-6.2} x1={6.2} z={0} d={3.5} motif="aspal" />
      <DuniaBantal />
    </Ruang>
  );
};

/* ------------------------------------------------- turning: racket and ball */
const PUKUL = 1.05; // z of the rolling ball
const Raket: React.FC = () => {
  const { fase, kuat } = aksi.use((s) => s);
  const b = useRef<THREE.Group>(null);
  const r = useRef<THREE.Group>(null);
  const titik = useRef<Array<THREE.Mesh | null>>([]);
  const masuk = useMasuk(fase);
  const s = useRef({ t: 0, x: -5.6, z: PUKUL, kena: false, F: 0, n: 0, lahir: 0, ayun: 0, usai: 0 });
  const foto = useFoto(() => (s.current.kena ? [0.6, 0.8, -0.6] : [-1, 0.8, 0.2]), 7.6);
  const N = 38;
  const laju = 3.6;
  const vz = 1.1 + kuat * 1.25;
  const Q = useMemo(() => new THREE.Quaternion(), []);
  const poros = useMemo(() => new THREE.Vector3(), []);
  useLaju((dt) => {
    const q = s.current;
    if (masuk('gerak')) {
      Object.assign(q, { t: 0, x: -5.6, z: PUKUL, kena: false, F: 0, n: 0, lahir: 0, usai: 0 });
      titik.current.forEach((m) => void (m!.visible = false));
    }
    let gerak = fase === 'gerak';
    const [xl, zl] = [q.x, q.z];
    if (gerak) {
      const tK = 5.6 / laju; // the ball is in front of the racket
      const tl = q.t;
      q.t += dt;
      if (tl < 0.7 && q.t >= 0.7) foto.awal();
      q.x = -5.6 + laju * Math.min(q.t, tK + 1.2);
      if (q.t > tK) {
        if (!q.kena) {
          q.kena = true;
          q.F = 1;
          dung();
        }
        q.z = PUKUL - vz * Math.min(q.t - tK, 1.2);
      }
      // swing: back, through, and home again
      const u = q.t - tK;
      q.ayun = u < -0.5 ? 0 : u < -0.14 ? -halus((u + 0.5) / 0.36) * 0.75 : u < 0.1 ? -0.75 + 1.75 * halus((u + 0.14) / 0.24) : dekat(q.ayun, 0, dt, 5);
      q.F = dekat(q.F, 0, dt, 2.2);
      q.lahir += Math.hypot(q.x - xl, q.z - zl);
      if (q.lahir > 0.36 && q.n < N) {
        q.lahir = 0;
        const m = titik.current[q.n++]!;
        m.position.set(q.x, 0.105, q.z);
        m.visible = true;
        (m.material as THREE.MeshBasicMaterial).color.set(q.kena ? '#2f74e0' : '#31302d');
      }
      if (u > 0.95) foto.sesudah();
      if (u > 1.2 && (q.usai += dt) > 0.3) foto.akhir();
    } else {
      q.F = 0;
      q.ayun = dekat(q.ayun, 0, dt, 6);
      if (fase === 'siap') {
        q.x = dekat(q.x, -5.6, dt, 5);
        q.z = dekat(q.z, PUKUL, dt, 5);
        titik.current.forEach((m) => void (m!.visible = false));
        gerak = q.x !== -5.6 || q.z !== PUKUL;
      }
    }
    b.current!.position.set(q.x, 0.09 + 0.5, q.z);
    const l = Math.hypot(q.x - xl, q.z - zl);
    // the ball rolls about the axis square to its path
    if (l > 1e-5) b.current!.quaternion.premultiply(Q.setFromAxisAngle(poros.set((q.z - zl) / l, 0, -(q.x - xl) / l), l / 0.5));
    r.current!.position.z = PUKUL + 1.55 - q.ayun * 0.95;
    r.current!.rotation.x = -q.ayun * 0.28;
    return gerak || q.ayun !== 0;
  }, [fase, kuat]);
  return (
    <>
      {Array.from({ length: N }, (_, i) => <mesh key={i} ref={(m) => void (titik.current[i] = m)} rotation-x={-R90} visible={false}><circleGeometry args={[0.085, 16]} /><meshBasicMaterial color="#31302d" polygonOffset polygonOffsetFactor={-3} /></mesh>)}
      <group ref={b} position={[-5.6, 0.59, PUKUL]} {...ketukan(() => mulai(aksi))}><mesh visible={false}><sphereGeometry args={[1.1, 10, 8]} /></mesh><Diam n="bola" b={geoBola} scale={0.5} /></group>
      <group ref={r} position={[0, 0.09, PUKUL + 1.55]}>
        <Diam n="raket" b={() => [part(new THREE.TorusGeometry(0.88, 0.085, 14, 56).scale(1, 1.12, 1), '#d9403a', { p: [0, 1.08, 0] }), ...pipa([[0, 2.08, 0], [0, 2.4, 0.06], [0, 3.5, 0.5]], (t) => (t > 0.45 ? 0.12 : 0.085), (t) => (t > 0.45 ? '#33383f' : '#d9403a'), 18, 14)]} />
        <Diam n="senar" b={() => [...Array.from({ length: 11 }, (_, i) => (i - 5) * 0.155).flatMap((d) => { const h = Math.sqrt(Math.max(0, 0.78 - d * d)); return [...batang([d, 1.08 - h * 1.1, 0], [d, 1.08 + h * 1.1, 0], 0.011, '#f3efe5'), ...batang([-h, 1.08 + d * 1.12, 0], [h, 1.08 + d * 1.12, 0], 0.011, '#f3efe5')]; })]} />
      </group>
      <PanahGaya jenis="otot" teks="Gaya pukulan" geser={[1.35, 0.1, 0.2]} f={() => (s.current.F > 0.1 ? { p: [0, 0.95, PUKUL + 0.6], v: [0, 0, -(1 + kuat * 0.55) * (0.35 + 0.65 * s.current.F)] } : null)} />
    </>
  );
};
export const ArahScene: React.FC = () => {
  const fase = aksi.use((s) => s.fase);
  return (
    <Ruang bingkai={{ w: 14.4, h: 8, at: [0, 0.4, -0.3], iso: [0, 9.4, 11], tepat: [0, 16, 0.2] }}>
      <Kertas w={13.8} d={9.4} z={-0.1} bawah judul="Berbelok" catatan="Pukulan mengubah arah gerak bola" />
      <Lantai x0={-6.5} x1={6.5} z={-1} d={6.2} motif="karet" />
      <Ruas r={[...putus([0.9, -PUKUL], [6.2, -PUKUL], 0.42)]} warna="#c9dccf" w={0.07} y={0.1} />
      {fase !== 'gerak' && <Teks at={[4.4, -PUKUL - 0.42]} s={0.36} warna="#eef6f0" y={0.1}>arah semula</Teks>}
      <Raket />
    </Ruang>
  );
};

/* ------------------------------------------------- changing shape: the press */
type Bahan = 'plastisin' | 'botol' | 'kaleng';
const TB: Record<Bahan, number> = { plastisin: 1.9, botol: 2.5, kaleng: 2.3 };
const susut = (b: Bahan, k: number) => 1 - k * { plastisin: 0.72, botol: 0.58, kaleng: 0.66 }[b];
const PROFIL: Record<'botol' | 'kaleng', Array<[number, number]>> = {
  botol: [[0, 0], [0.62, 0], [0.76, 0.08], [0.78, 0.22], [0.78, 1.7], [0.74, 1.95], [0.5, 2.32], [0.27, 2.55], [0.25, 2.8]],
  kaleng: [[0, 0.05], [0.62, 0.05], [0.68, 0], [0.82, 0.16], [0.82, 2.12], [0.72, 2.26], [0.7, 2.3], [0.66, 2.24], [0, 2.22]],
};
function buatBentuk(b: Bahan) {
  if (b === 'plastisin') return new THREE.SphereGeometry(0.95, 56, 40).translate(0, 0.95, 0);
  const p = PROFIL[b];
  const pts: THREE.Vector2[] = [];
  p.forEach(([r, y], i) => {
    if (!i) return void pts.push(new THREE.Vector2(r, y));
    const n = Math.max(1, Math.round(Math.hypot(r - p[i - 1][0], y - p[i - 1][1]) / 0.055));
    for (let k = 1; k <= n; k++) pts.push(new THREE.Vector2(p[i - 1][0] + ((r - p[i - 1][0]) * k) / n, p[i - 1][1] + ((y - p[i - 1][1]) * k) / n));
  });
  const g = new THREE.LatheGeometry(pts, 64);
  return b === 'botol' ? g.scale(0.92, 0.8, 0.92) : g;
}
const Tekanan: React.FC = () => {
  const { ubah, tekan, dalam } = aksi.use((s) => s);
  const { geo, asal } = useMemo(() => {
    const g = buatBentuk(ubah);
    if (ubah === 'kaleng') {
      const c = new Float32Array(g.attributes.position.count * 3);
      const [a, b, d] = [new THREE.Color('#d8dde1'), new THREE.Color('#2f9a8f'), new THREE.Color('#f3efe5')];
      for (let i = 0; i < c.length / 3; i++) {
        const y = g.attributes.position.getY(i);
        (y < 0.22 || y > 2.06 ? a : y > 0.95 && y < 1.35 ? d : b).toArray(c, i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    return { geo: g, asal: (g.attributes.position.array as Float32Array).slice() };
  }, [ubah]);
  useEffect(() => () => geo.dispose(), [geo]);
  const [piring, gagang] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const tutup = useRef<THREE.Group>(null);
  const s = useRef({ k: 0, tahan: 0, puncak: 0, bentuk: -1, ubah: '' as string, foto: false, kF: 0, t: 0 });
  const foto = useFoto(() => [0, 1.9, 0], 7);
  const H = TB[ubah];
  useLaju((dt) => {
    const q = s.current;
    if (q.ubah !== ubah) Object.assign(q, { ubah, bentuk: -1, puncak: 0, foto: false });
    if (dalam === 0) q.foto = false;
    if (dalam > 0 && !q.foto) {
      q.foto = true;
      foto.awal();
      q.tahan = 0.09;
    }
    // the picture shows the thing before the plate touches it
    if (q.tahan > 0) {
      q.tahan -= dt;
      return true;
    }
    const ke = tekan / 100;
    const lama = q.k;
    q.k = dekat(q.k, ke, dt, 8);
    // the thing keeps most of the deepest squeeze once the press is lifted
    q.puncak = dalam === 0 ? 0 : Math.max(q.puncak, q.k);
    const sisa = Math.max(q.k, q.puncak * SISA_TEKAN[ubah]);
    const kini = q.bentuk < 0 || sisa >= q.bentuk ? sisa : dekat(q.bentuk, sisa, dt, 6);
    if (Math.abs(kini - q.bentuk) > 1e-4) {
      q.bentuk = kini;
      ubahBentuk(geo, asal, ubah, kini);
    }
    const h = H * susut(ubah, q.k);
    const celah = q.k < 0.02 ? 0.4 * (1 - q.k / 0.02) : 0;
    piring.current!.position.y = 0.42 + h + celah;
    gagang.current!.rotation.y = (piring.current!.position.y - 0.42) * 4.2;
    if (tutup.current) {
      tutup.current.position.y = 0.44 + 2.2 * susut(ubah, q.bentuk);
      tutup.current.rotation.z = Math.sin(q.bentuk * 4) * 0.12;
    }
    q.kF = q.k > 0.02 && Math.abs(q.k - lama) > 1e-4 ? 1 : dekat(q.kF, q.k > 0.02 ? 0.8 : 0, dt, 5);
    if (dalam >= 60 && ke === 0 && q.k === 0 && aksi.get().fase === 'gerak') {
      if ((q.t += dt) > 0.35) foto.akhir();
      return true;
    }
    q.t = 0;
    return q.k !== ke || Math.abs(q.k - lama) > 1e-5 || q.bentuk !== sisa;
  }, [ubah, tekan, dalam, geo]);
  return (
    <>
      <Diam n="pres" b={() => [part(kotak(6, 0.34, 3.2, 0.12), '#c08f52', { p: [0, 0.22, 0] }), part(silinder(1.75, 1.75, 0.08, 56), '#dfe3e6', { p: [0, 0.4, 0] }), ...[-1, 1].map((k) => part(kotak(0.42, 4.7, 0.7, 0.12), '#dcae73', { p: [k * 2.6, 2.55, 0] })), part(kotak(6, 0.55, 0.9, 0.16), '#c08f52', { p: [0, 4.85, 0] }), part(silinder(0.36, 0.36, 0.62, 30), '#5a6068', { p: [0, 4.85, 0] })]} />
      <group ref={piring} position={[0, 0.42 + H + 0.55, 0]}>
        <Diam n="piring-pres" b={() => [part(silinder(1.6, 1.6, 0.2, 56), '#3f78bd', { p: [0, 0.1, 0] }), part(silinder(0.4, 0.55, 0.3, 32), '#33588a', { p: [0, 0.33, 0] })]} />
        <group ref={gagang}><Ulir /></group>
      </group>
      <mesh geometry={geo} position={[0, 0.44, 0]} castShadow receiveShadow material={BAHAN[ubah]} {...ketukan(() => aksi.get().tekan === 0 && setTekan(100))} />
      {ubah === 'botol' && <group ref={tutup} position={[0, 2.64, 0]}><Diam n="tutup-botol" b={() => [part(silinder(0.3, 0.3, 0.26, 32), '#2f74e0', { p: [0, 0.13, 0] }), ...Array.from({ length: 20 }, (_, i) => part(kotak(0.03, 0.22, 0.03, 0.01), '#245cb5', { p: [Math.cos((i / 20) * 6.283) * 0.3, 0.13, Math.sin((i / 20) * 6.283) * 0.3] }))]} /></group>}
      <PanahGaya jenis="otot" tebal={1.15} geser={[1.55, 0.7, 0]} teks="Gaya tekan" f={() => (s.current.k > 0.02 && s.current.kF > 0.1 ? { p: [1.05, piring.current!.position.y + 1.75, 0.95], v: [0, -(0.8 + 0.7 * s.current.k), 0] } : null)} />
    </>
  );
};
/** Screw spindle with the turning wheel on top; it travels with the plate. */
const Ulir: React.FC = () => <Diam n="ulir" m={LOGAM} b={() => [part(silinder(0.2, 0.2, 4.6, 28), '#b9c0c6', { p: [0, 2.7, 0] }), ...Array.from({ length: 33 }, (_, i) => part(cincin(0.2, 0.028, 24), '#8f979e', { p: [0, 0.6 + i * 0.125, 0], r: [R90 + 0.08, 0, 0] })), part(cincin(1, 0.1, 48), '#d9dee2', { p: [0, 4.95, 0], r: [R90, 0, 0] }), ...[0, 1].flatMap((i) => batang([Math.cos(i * R90), 4.95, Math.sin(i * R90)], [-Math.cos(i * R90), 4.95, -Math.sin(i * R90)], 0.065, '#c9d0d5'))]} />;
const BAHAN: Record<Bahan, THREE.Material> = {
  plastisin: new THREE.MeshPhysicalMaterial({ color: '#e8743b', roughness: 0.7, clearcoat: 0.15 }),
  botol: new THREE.MeshPhysicalMaterial({ color: '#bfe0f5', roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
  kaleng: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide }),
};
/** Volume of the clay stays, thin walls fold into dents. */
function ubahBentuk(g: THREE.BufferGeometry, a: Float32Array, b: Bahan, k: number) {
  const p = g.attributes.position;
  const s = susut(b, k);
  const H = b === 'plastisin' ? 1.9 : b === 'botol' ? 2.24 : 2.3;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
    if (b === 'plastisin') {
      // flat where the plates touch, bulging in the middle
      const t = y / H;
      const l = 1 / Math.sqrt(s);
      const datar = 1 + k * 0.32 * (1 - (2 * t - 1) ** 2) + k * 0.42 * Math.abs(2 * t - 1) ** 3;
      const ry = H * s * (0.5 + Math.sign(t - 0.5) * 0.5 * Math.min(1, Math.abs(2 * t - 1) * (1 + 0.5 * k)));
      p.setXYZ(i, x * l * datar * (1 - 0.1 * k), ry, z * l * datar * (1 - 0.1 * k));
      continue;
    }
    const sudut = Math.atan2(z, x);
    const t = y / H;
    const badan = Math.min(1, t * 6) * Math.min(1, Math.max(0, (b === 'botol' ? 0.86 : 0.97) - t) * 8);
    const lipat = Math.sin(t * Math.PI * (b === 'kaleng' ? 7 : 5) + Math.sin(sudut * 3) * 1.1);
    const sisi = Math.cos(sudut * (b === 'kaleng' ? 5 : 3) + t * 9);
    const l = 1 + badan * k * (0.1 * lipat - 0.09 * sisi * (0.6 + 0.4 * lipat) - (b === 'botol' ? 0.08 : 0));
    const miring = k * 0.16 * Math.sin(t * Math.PI);
    p.setXYZ(i, x * l + miring, y * s + badan * k * 0.05 * sisi, z * l);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
}
/** Turn the press: 0 … 100. */
export function setTekan(n: number) {
  const a = aksi.get();
  aksi.set({ tekan: n, dalam: Math.max(a.dalam, n), fase: a.fase === 'selesai' && n > 0 ? 'gerak' : n > 0 ? 'gerak' : a.fase });
}
export const UbahScene: React.FC = () => {
  const ubah = aksi.use((s) => s.ubah);
  return (
    <Ruang bingkai={{ w: 11.4, h: 9.9, at: [0, 3.75, 0], iso: [2.6, 3.4, 14], tepat: [0, 0.4, 18] }}>
      <Kertas w={10.4} d={7} z={0.4} bawah judul="Berubah Bentuk" />
      <Tekanan key={ubah} />
    </Ruang>
  );
};
