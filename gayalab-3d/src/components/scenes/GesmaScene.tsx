import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { G as GRAV, GAYA, LINTASAN, UJI, UJI_ID, garisMedan, gayaKutub, interaksi, jarakLuncur, jarakRem, type Kutub, type Sumber, type Titik2, type UjiId } from '../../math/gaya';
import { HARIAN, gantiHarian, harian, kutub, kutubHasil, lintasan, luncurSelesai, mulai, rem, remSelesai, uji, ujiSelesai, ujikan, type HarianId } from '../../store/labStore';
import { desir, dung, klik } from '../../math/sfx';
import { Diam, MagnetBatang, MobilMainan, RODA_R } from '../three/alat';
import { dekat, halus, useLaju } from '../three/gerak';
import { Bendera, Hidup, Kolam, Lantai, PERCIK, Penggaris, Peti, PitaUkur, acak, useKolam, usePita, useTulis } from '../three/bersama';
import { Ruas, Teks, kotakRuas } from '../three/dasar';
import { Kertas, Tanda, ketukan, useSeret } from '../three/kertas';
import { LOGAM, batang, bola, cincin, kotak, lekuk, part, pipa, silinder, type V3 } from '../three/model';
import { PanahGaya } from '../three/panah';
import { Ruang } from '../three/Ruang';
import { geoPaku } from './BentukScene';

/* ============================================================================
 * Modul 3: the friction track, tyres on a wet road, the magnet table, two
 * magnets with field lines, and magnets at home.
 * ========================================================================== */

const R90 = Math.PI / 2;

/* ------------------------------------------------- 3A track */
const CM = 0.1;
const NOL = -3.6;
const L = 3.4;
const tinggiJalur = (h: number) => 0.55 + 0.5 * h;
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Height of the slide at x (0 = foot, −L = top). */
const profil = (x: number, H: number) => H * smooth(-x / L);
const MULA = -L * 0.8;
const Jalur: React.FC<{ h: number }> = ({ h }) => {
  const H = tinggiJalur(h);
  return (
    <group position={[NOL, 0.05, 0]}>
      <Diam n={`jalur${h}`} b={() => {
        const sh = new THREE.Shape();
        sh.moveTo(0, 0);
        for (let i = 0; i <= 40; i++) sh.lineTo((-L * i) / 40, Math.max(0.035, profil((-L * i) / 40, H)));
        sh.lineTo(-L - 1.1, H);
        sh.lineTo(-L - 1.1, 0);
        const g = new THREE.ExtrudeGeometry(sh, { depth: 2.1, bevelEnabled: false }).translate(0, 0, -1.05);
        const tepi = (z: number) => pipa(Array.from({ length: 14 }, (_, i): V3 => { const x = -((L + 1.1) * i) / 13; return [x, profil(x, H) + 0.07, z]; }), () => 0.075, () => '#3f78bd', 50, 10);
        return [part(g, (p) => (Math.abs(p.z) > 1.04 ? '#d3a469' : '#e4c08c')), ...tepi(1.03), ...tepi(-1.03)];
      }} />
      <Teks at={[-L - 0.4, -1.35]} s={0.34} warna="#6b6862" y={0.02}>{['', 'rendah', 'sedang', 'tinggi'][h]}</Teks>
    </group>
  );
};
const Peluncur: React.FC = () => {
  const { permukaan, benda, tinggi, fase } = lintasan.use((s) => s);
  const g = useRef<THREE.Group>(null);
  const palang = useRef<THREE.Group>(null);
  const roda = useRef<THREE.Group[]>([]);
  const pita = usePita(NOL);
  const { f, tulis } = useTulis();
  const debu = useKolam(24);
  const H = tinggiJalur(tinggi);
  const jauh = jarakLuncur(permukaan, tinggi, benda) * CM;
  const s = useRef({ x: MULA, v: 0, rem: 0, t: 0, buka: 0, putar: 0 });
  useLaju((dt) => {
    const q = s.current;
    const xl = q.x;
    const lari = fase === 'gerak';
    q.buka = dekat(q.buka, lari ? 1 : fase === 'siap' && q.x < 0 ? 0 : q.buka, dt, 14);
    let gerak = lari;
    if (lari) {
      q.t += dt;
      if (q.t > 0.12)
        for (let i = 0; i < 6; i++) {
          const h = dt / 6;
          if (q.x < 0) {
            const m = (profil(q.x - 0.01, H) - profil(q.x + 0.01, H)) / 0.02;
            q.v += (GRAV * m) / Math.sqrt(1 + m * m) * h;
            q.x += (q.v / Math.sqrt(1 + m * m)) * h;
            // friction is chosen so that the thing stops exactly where the rule says
            if (q.x >= 0) q.rem = (q.v * q.v) / (2 * (jauh - q.x));
          } else if (q.v > 0) {
            const v = Math.max(0, q.v - q.rem * h);
            q.x += ((q.v + v) / 2) * h;
            q.v = v;
          }
        }
      if (q.x > 0 && q.v === 0) {
        q.x = jauh;
        luncurSelesai();
      }
    } else {
      q.v = q.t = 0;
      if (fase === 'siap') {
        q.x = dekat(q.x, MULA, dt, 5);
        gerak = q.x !== MULA;
      }
    }
    const y = profil(q.x, H);
    const m = Math.atan((profil(q.x + 0.5, H) - profil(q.x - 0.5, H)) / 1);
    g.current!.position.set(NOL + q.x, 0.1 + y + (benda === 'kotak' ? 0.03 : 0), 0);
    g.current!.rotation.z = m;
    q.putar -= (q.x - xl) / RODA_R;
    roda.current.forEach((r) => (r.rotation.z = q.putar));
    palang.current!.rotation.x = -q.buka * 1.5;
    pita.set(Math.max(0, q.x));
    tulis(lari && q.x > 0 ? `${Math.round(q.x / CM)} cm` : '');
    const kasar = permukaan === 'karpet' ? 46 : permukaan === 'aspal' ? 22 : permukaan === 'es' ? 14 : 0;
    if (lari && q.x > 0 && q.v > 0.6 && Math.random() < dt * kasar) debu.lahir({ x: NOL + q.x - 0.7, y: 0.14, z: acak(-0.7, 0.7), vx: acak(-1.4, -0.2), vy: acak(0.2, 0.7), vz: acak(-0.3, 0.3), lama: 0.7, r: acak(0.07, 0.15) });
    return debu.langkah(dt) || gerak || (q.buka !== 0 && q.buka !== 1);
  }, [permukaan, benda, tinggi, fase]);
  return (
    <>
      <group ref={g} position={[NOL + MULA, 0.1 + profil(MULA, H), 0]} {...ketukan(() => mulai(lintasan))}>
        <mesh position={[0, 0.7, 0]} visible={false}><boxGeometry args={[2.8, 1.9, 2]} /></mesh>
        {benda === 'mobil' ? <MobilMainan roda={roda} /> : <Peti w={1.6} h={1.15} d={1.5} />}
        <Hidup tulis={f} at={[0, 1.9, 0]} />
      </group>
      <group ref={palang} position={[NOL + MULA + (benda === 'mobil' ? 1.35 : 0.95), 0.1 + profil(MULA + 1.3, H), -1.25]}>
        <Diam n="palang" b={() => [part(kotak(0.13, 0.5, 2.5, 0.05), (p) => (Math.floor((p.z + 2) * 3) % 2 ? '#ffffff' : '#e2453c'), { p: [0, 0.4, 1.25], flat: true })]} />
      </group>
      <PanahGaya jenis="gesek" tebal={0.7 + LINTASAN[permukaan].mu * 0.9} geser={[-0.7, 0.45, 0]} f={() => (s.current.x > 0 && s.current.v > 0.05 ? { p: [NOL + s.current.x - 0.9, 0.35, 1.1], v: [-(0.45 + LINTASAN[permukaan].mu * 2.8), 0, 0] } : null)} />
      <PitaUkur p={pita} y={-1.85} warna={GAYA.gesek.warna} />
      <Kolam k={debu} />
    </>
  );
};
export const LintasanScene: React.FC = () => {
  const { permukaan, tinggi, catat, fase } = lintasan.use((s) => s);
  return (
    <Ruang bingkai={{ w: 17.4, h: 7.6, at: [-0.4, 1.1, 0.2], iso: [0, 6.8, 14], tepat: [0, 16, 0.2] }}>
      <Kertas w={17} d={8.2} x={-0.4} z={0.4} bawah judul="Lintasan Gesek" catatan="Makin kasar permukaannya, makin cepat berhenti" />
      <Lantai x0={NOL} x1={7.6} z={0} d={2.8} motif={permukaan} />
      <Penggaris nol={NOL} cm={CM} y={-1.85} sampai={100} />
      <Jalur h={tinggi} />
      <Peluncur />
      {catat.map((c) => <Bendera key={c.p} x={NOL + c.cm * CM} z={c.p === 'karpet' || c.p === 'keramik' ? -2.75 : -1.85} teks={LINTASAN[c.p].nama.replace('Jalan ', '').replace(' Kasar', '').replace(' Licin', '')} kini={c.p === permukaan && fase === 'selesai'} label={`${c.cm} cm`} warna="#b3262a" />)}
    </Ruang>
  );
};

/* ------------------------------------------------- tyres and brakes */
const CR = 0.082;
const GARIS = -2.7;
const AWAL = -6.3;
const DEPAN = 1.2;
const LAJU = 6.2;
const banBesar = (alur: boolean) => () => {
  const out = [part(new THREE.LatheGeometry([[0.62, -0.42], [0.86, -0.46], [1, -0.36], [1.02, 0], [1, 0.36], [0.86, 0.46], [0.62, 0.42]].map(([r, y]) => new THREE.Vector2(r, y)), 72).rotateX(R90), '#33383e'), part(silinder(0.64, 0.64, 0.74, 40), '#dfe3e6', { r: [R90, 0, 0] }), ...[0, 1, 2, 3, 4].map((i) => part(kotak(0.52, 0.16, 0.8, 0.05), '#8d969e', { p: [Math.cos((i * Math.PI * 2) / 5) * 0.32, Math.sin((i * Math.PI * 2) / 5) * 0.32, 0], r: [0, 0, (i * Math.PI * 2) / 5] })), part(silinder(0.16, 0.16, 0.9, 24), '#d9403a', { r: [R90, 0, 0] })];
  if (alur)
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      for (const k of [-1, 1]) out.push(part(kotak(0.1, 0.13, 0.34, 0.025), '#17191c', { p: [Math.cos(a) * 1.035, Math.sin(a) * 1.035, k * 0.2], r: [0, 0, a - R90] }));
    }
  return out;
};
const Pengereman: React.FC = () => {
  const { ban, jalan, fase } = rem.use((s) => s);
  const g = useRef<THREE.Group>(null);
  const badan = useRef<THREE.Group>(null);
  const roda = useRef<THREE.Group[]>([]);
  const besar = useRef<THREE.Group>(null);
  const jejak = useRef<THREE.Group>(null);
  const pita = usePita(GARIS);
  const { f, tulis } = useTulis();
  const air = useKolam(60, (u) => Math.min(1, u * 9) * (1 - u) ** 0.5);
  const debu = useKolam(20);
  const jauh = jarakRem(ban, jalan) * CR;
  const s = useRef({ x: AWAL, v: 0, t: 0, putar: 0, ang: 0, va: 0, rem: false });
  const batas = GARIS - DEPAN;
  useLaju((dt) => {
    const q = s.current;
    const lari = fase === 'gerak';
    const [xl, vl] = [q.x, q.v];
    let gerak = lari;
    if (lari) {
      q.t += dt;
      if (q.x < batas) {
        q.v = Math.min(LAJU, q.v + 26 * dt);
        q.x += q.v * dt;
      } else {
        if (!q.rem) {
          q.rem = true;
          desir(jalan === 'basah' ? 0.9 : 0.6, 1500, 700, 0.06);
        }
        const a = (LAJU * LAJU) / (2 * jauh);
        const v = Math.max(0, q.v - a * dt);
        q.x += ((q.v + v) / 2) * dt;
        q.v = v;
        if (!v) {
          q.x = batas + jauh;
          remSelesai();
        }
      }
    } else {
      Object.assign(q, { v: 0, t: 0, rem: false });
      if (fase === 'siap') {
        q.x = dekat(q.x, AWAL, dt, 4.5);
        gerak = q.x !== AWAL;
      }
    }
    const rem_ = q.rem;
    // locked wheels slide, free wheels roll
    const dp = rem_ ? (q.x - xl) * (ban === 'gundul' && jalan === 'basah' ? 0.05 : 0.35) : q.x - xl;
    q.putar -= dp / RODA_R;
    roda.current.forEach((r) => (r.rotation.z = q.putar));
    besar.current!.rotation.z -= dp / 1.05;
    q.va += (((q.v - vl) / Math.max(dt, 1e-3)) * 0.075 - q.ang * 130 - q.va * 13) * dt;
    q.ang += q.va * dt;
    badan.current!.rotation.z = Math.max(-0.1, Math.min(0.08, q.ang));
    badan.current!.rotation.y = lari && rem_ && ban === 'gundul' && jalan === 'basah' ? Math.sin((q.x - batas) * 1.3) * 0.13 * Math.min(1, q.v / 3) : dekat(badan.current!.rotation.y, 0, dt, 6);
    g.current!.position.x = q.x;
    const l = Math.max(0, q.x - batas);
    pita.set(l);
    const j = jejak.current!;
    j.visible = l > 0.05 && jalan === 'kering' && fase !== 'siap';
    j.scale.x = Math.max(0.001, l);
    tulis(lari && rem_ ? `${Math.round(l / CR)} cm` : '');
    if (jalan === 'basah' && q.v > 0.8) {
      const n = ban === 'alur' ? 90 : 34;
      for (let k = Math.random() < dt * n ? 1 + Math.floor(dt * n) : 0; k > 0; k--)
        for (const z of [-1, 1]) air.lahir({ x: q.x + (Math.random() < 0.5 ? 0.75 : -0.7), y: 0.16, z: z * 0.72, vx: q.v * acak(0, 0.35), vy: acak(1.4, 3) * (q.v / LAJU), vz: z * acak(0.7, 2.6) * (ban === 'alur' ? 1.2 : 0.5), g: 9, lama: acak(0.4, 0.75), r: acak(0.045, 0.1) });
    }
    if (rem_ && jalan === 'kering' && q.v > 1 && Math.random() < dt * 40) debu.lahir({ x: q.x - 0.8, y: 0.16, z: acak(-0.7, 0.7), vx: acak(-0.8, 0.4), vy: acak(0.3, 0.8), vz: 0, lama: 0.8, r: acak(0.12, 0.22) });
    const a = air.langkah(dt);
    const d = debu.langkah(dt);
    return a || d || gerak || Math.abs(q.ang) + Math.abs(q.va) > 0.004;
  }, [ban, jalan, fase]);
  const kuat = jarakRem('gundul', 'basah') / jarakRem(ban, jalan);
  return (
    <>
      <group ref={jejak} position={[batas - 0.4, 0.098, 0]} visible={false}>
        {[-0.57, 0.57].map((z) => <mesh key={z} position={[0.5, 0, z]} rotation-x={-R90}><planeGeometry args={[1, 0.2]} /><meshBasicMaterial color="#33373c" transparent opacity={0.6} depthWrite={false} polygonOffset polygonOffsetFactor={-3} /></mesh>)}
      </group>
      <group ref={g} position={[AWAL, 0.09, 0]} {...ketukan(() => mulai(rem))}>
        <mesh position={[0, 0.7, 0]} visible={false}><boxGeometry args={[3, 1.8, 2]} /></mesh>
        <group ref={badan}><MobilMainan roda={roda} warna="#2f74c8" /></group>
        <Hidup tulis={f} at={[0, 2, 0]} />
      </group>
      {/* the same tyre, seen close */}
      <group position={[-5.3, 0.05, -3.05]} rotation-y={-0.5}>
        <Diam n="dudukan-ban" b={() => [part(kotak(1.7, 0.22, 1.5, 0.08), '#c08f52', { p: [0, 0.11, 0] }), ...[-1, 1].map((k) => part(kotak(0.26, 1.35, 0.13, 0.05), '#dcae73', { p: [0, 0.8, k * 0.62] }))]} />
        <group ref={besar} position={[0, 1.36, 0]}><Diam key={ban} n={`ban-${ban}`} b={banBesar(ban === 'alur')} /></group>
      </group>
      <Tanda at={[-5.3, 2.95, -3]} kecil>{ban === 'alur' ? 'Ban beralur' : 'Ban gundul'}</Tanda>
      <PanahGaya jenis="gesek" tebal={0.7 + kuat * 0.17} geser={[-0.6, 0.45, 0]} f={() => (s.current.rem && s.current.v > 0.05 ? { p: [s.current.x - 0.4, 0.35, 1.2], v: [-(0.4 + kuat * 0.5), 0, 0] } : null)} />
      <PitaUkur p={pita} y={-1.95} warna={GAYA.gesek.warna} />
      <Kolam k={debu} />
      <Kolam k={air} m={PERCIK} />
    </>
  );
};
export const RemScene: React.FC = () => {
  const { ban, jalan, catat, fase } = rem.use((s) => s);
  return (
    <Ruang bingkai={{ w: 16.4, h: 8, at: [-0.2, 0.9, -0.2], iso: [0, 7.4, 14], tepat: [0, 16, 0.2] }}>
      <Kertas w={16} d={9.4} x={-0.2} z={-0.2} bawah judul="Ban & Rem" catatan="Kecepatan mobil selalu sama" />
      <Lantai x0={-7.9} x1={7.5} z={0} d={3} motif={jalan === 'basah' ? 'basah' : 'aspal'} />
      <Ruas r={[[[GARIS, 1.45], [GARIS, -1.45]]]} warna="#f1c84b" w={0.13} y={0.1} />
      <Teks at={[GARIS, 1.85]} s={0.36} warna="#6b6862">mulai mengerem</Teks>
      <Penggaris nol={GARIS} cm={CR} y={-1.95} sampai={110} />
      <Pengereman />
      {catat.map((c) => <Bendera key={c.ban + c.jalan} x={GARIS + c.cm * CR} z={-1.95} naik={c.jalan === 'basah' ? 0 : c.ban === 'alur' ? 0.7 : 1.4} teks={`${c.ban === 'alur' ? 'Alur' : 'Gundul'}, ${c.jalan}`} kini={c.ban === ban && c.jalan === jalan && fase === 'selesai'} label={`${c.cm} cm`} warna="#b3262a" />)}
    </Ruang>
  );
};

/* ------------------------------------------------- 3B magnet and eight things */
const KERTAS_M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
const klip = (x: number, z: number, a: number) => {
  const p: V3[] = [[0.42, 0, -0.1], [-0.3, 0, -0.1], [-0.42, 0, 0.02], [-0.3, 0, 0.14], [0.46, 0, 0.14], [0.6, 0, -0.02], [0.46, 0, -0.2], [-0.42, 0, -0.2], [-0.58, 0, 0.02], [-0.42, 0, 0.24], [0.3, 0, 0.24]];
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return pipa(p.map(([u, , w]): V3 => [x + u * c + w * s, 0.04, z - u * s + w * c]), () => 0.032, () => '#c3cad1', 90, 8);
};
const BARANG: Record<UjiId, { b: () => THREE.BufferGeometry[]; m?: THREE.Material; depan: number; y: number }> = {
  paku: { depan: 0.62, y: 0.17, m: LOGAM, b: () => [...geoPaku(), ...geoPaku().map((g) => g.clone().rotateY(0.35).translate(0.05, 0, 0.32))] },
  klip: { depan: 0.62, y: 0.03, m: LOGAM, b: () => [...klip(0, -0.18, 0), ...klip(0.12, 0.34, 0.5)] },
  gunting: { depan: 0.85, y: 0.09, b: () => [
    ...[-1, 1].flatMap((k) => [part(kotak(1.05, 0.05, 0.17, 0.02), '#c3cad1', { p: [-0.38, 0.03 * k, k * 0.09], r: [0, -k * 0.17, 0] }), ...lekuk([[0.12, 0.02 * k, k * -0.02], [0.4, 0, k * 0.12], [0.55, 0, k * 0.16]], 0.065, '#ee8a1c', 12), part(cincin(0.2, 0.062, 30), '#ee8a1c', { p: [0.74, 0, k * 0.26], r: [R90, 0, 0], s: [1.2, 0.9, 1] })]),
    part(silinder(0.06, 0.06, 0.16, 18), '#6d747b', { p: [0.1, 0.02, 0] }),
  ] },
  koin: { depan: 0.62, y: 0.02, b: () => [[-0.28, 0, 0.16], [0.3, 0, -0.18], [0.02, 0.085, 0.02]].flatMap(([x, y, z]) => [part(silinder(0.36, 0.36, 0.075, 44), '#d5dade', { p: [x, 0.04 + y, z] }), part(cincin(0.32, 0.02, 40), '#aeb5bb', { p: [x, 0.08 + y, z], r: [R90, 0, 0] })]) },
  pensil: { depan: 0.95, y: 0.11, b: () => [part(new THREE.CylinderGeometry(0.11, 0.11, 1.3, 6), '#f2b02c', { p: [0.08, 0, 0], r: [0, 0, R90] }), part(new THREE.ConeGeometry(0.11, 0.28, 6), (p) => (p.y > 0.05 ? '#33383f' : '#ecd0a4'), { p: [-0.71, 0, 0], r: [0, 0, R90], flat: true }), part(silinder(0.115, 0.115, 0.14, 20), '#b9c0c6', { p: [0.8, 0, 0], r: [0, 0, R90] }), part(silinder(0.105, 0.105, 0.16, 20), '#e58a94', { p: [0.94, 0, 0], r: [0, 0, R90] })] },
  penghapus: { depan: 0.6, y: 0.21, b: () => [part(kotak(0.5, 0.36, 0.56, 0.07), '#f7f5ef', { p: [-0.34, 0, 0] }), part(kotak(0.78, 0.4, 0.6, 0.04), '#2f6fd0', { p: [0.22, 0, 0] })] },
  botol: { depan: 0.95, y: 0.34, b: () => [part(silinder(0.12, 0.12, 0.16, 24), '#2f74e0', { p: [-0.86, 0, 0], r: [0, 0, R90] })] },
  kertas: { depan: 0.7, y: 0.02, m: KERTAS_M, b: () => {
    const g = new THREE.PlaneGeometry(1.35, 1, 24, 16).rotateX(-R90);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) a.setY(i, 0.05 + 0.05 * Math.sin(a.getX(i) * 3.2 + a.getZ(i) * 1.5));
    g.computeVertexNormals();
    return [part(g, (p) => (Math.abs((((p.z + 5) * 6.5) % 1) - 0.5) < 0.12 && Math.abs(p.z) < 0.42 ? '#8fb4dc' : '#fdfcf8'), { flat: true })];
  } },
};
const BOTOL_M = new THREE.MeshPhysicalMaterial({ color: '#cfe8f8', roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
const BOTOL_G = new THREE.LatheGeometry([[0, -0.9], [0.28, -0.9], [0.33, -0.84], [0.33, -0.3], [0.3, -0.25], [0.33, -0.2], [0.33, 0.35], [0.26, 0.6], [0.12, 0.76], [0.12, 0.82]].map(([r, y]) => new THREE.Vector2(r, y)), 40).rotateZ(R90);
const RUMAH = (i: number): [number, number] => [-5.95 + i * 1.7, -2.75];
const [UX, UZ] = [1.1, -0.25];
const TEMPAT = (tarik: boolean, n: number): [number, number] => [(tarik ? -5.55 : 1.5) + (n % 3) * 2.05, n > 2 ? 4.12 : 3.05];
/** all things a little smaller, so that they fit side by side */
const UK = 0.9;
const JAUH = -2.6; // rest place of the magnet's tip
const MejaUji: React.FC = () => {
  const { kini, hasil } = uji.use((s) => s);
  const g = useRef<Partial<Record<UjiId, THREE.Group | null>>>({});
  const mag = useRef<THREE.Group>(null);
  const s = useRef({ t: 0, tip: JAUH, id: null as UjiId | null, x: UX, v: 0, nempel: false, dari: [0, 0] as [number, number], F: 0, pos: Object.fromEntries(UJI_ID.map((id, i) => [id, [...RUMAH(i)]])) as Record<UjiId, [number, number]> });
  const asal = (id: UjiId): [number, number] => {
    const n = hasil.filter((x) => UJI[x].tarik === UJI[id].tarik).indexOf(id);
    return n < 0 ? RUMAH(UJI_ID.indexOf(id)) : TEMPAT(UJI[id].tarik, n);
  };
  useLaju((dt) => {
    const q = s.current;
    let gerak = !!kini;
    if (kini !== q.id) {
      q.id = kini;
      if (kini) Object.assign(q, { t: 0, x: UX, v: 0, nempel: false, F: 0, dari: [...q.pos[kini]] });
    }
    UJI_ID.forEach((id) => {
      if (id === kini) return;
      const [x, z] = asal(id);
      const p = q.pos[id];
      p[0] = dekat(p[0], x, dt, 8);
      p[1] = dekat(p[1], z, dt, 8);
      gerak ||= p[0] !== x || p[1] !== z;
      g.current[id]!.position.set(p[0], 0.05 + BARANG[id].y, p[1]);
    });
    if (kini) {
      const { tarik } = UJI[kini];
      const muka = BARANG[kini].depan * UK;
      q.t += dt;
      const t = q.t;
      const o = g.current[kini]!;
      const DATANG = 0.6;
      if (t < DATANG) {
        const u = halus(t / DATANG);
        o.position.set(q.dari[0] + (UX - q.dari[0]) * u, 0.05 + BARANG[kini].y + Math.sin(u * Math.PI) * 1.1, q.dari[1] + (UZ - q.dari[1]) * u);
      } else {
        const dekatnya = UX - muka - (tarik ? 1.25 : 0.12);
        const mundur = 2.75;
        const ke = t < mundur ? dekatnya : JAUH;
        q.tip += Math.sign(ke - q.tip) * Math.min(Math.abs(ke - q.tip), dt * 2.6);
        const celah = q.x - muka - q.tip;
        q.F = tarik && !q.nempel && celah < 2.2 ? 1.5 / Math.max(0.35, celah) : 0;
        if (tarik && !q.nempel && celah < 1.35) {
          q.v += (5 / Math.max(0.3, celah)) * dt;
          q.x -= Math.min(celah, q.v * dt);
          if (q.x - muka - q.tip < 0.01) {
            q.nempel = true;
            klik();
          }
        }
        if (q.nempel) q.x = q.tip + muka;
        o.position.set(q.x, 0.05 + BARANG[kini].y + (q.nempel ? 0.18 : 0), UZ);
        if (t > 3.5) {
          q.pos[kini] = [q.x, UZ];
          ujiSelesai(kini);
        }
      }
    } else {
      q.F = 0;
      q.tip = dekat(q.tip, JAUH, dt, 6);
      gerak ||= q.tip !== JAUH;
    }
    mag.current!.position.x = q.tip - 1.7;
    return gerak;
  }, [kini, hasil]);
  return (
    <>
      <group ref={mag} position={[JAUH - 1.7, 0.06, UZ]}><MagnetBatang p={3.4} t={0.72} balik /></group>
      {UJI_ID.map((id) => (
        <group key={id} ref={(r) => void (g.current[id] = r)} scale={UK} {...ketukan(() => ujikan(id))}>
          <mesh visible={false}><boxGeometry args={[1.6, 1, 1.4]} /></mesh>
          <Diam n={`uji-${id}`} b={BARANG[id].b} m={BARANG[id].m} />
          {id === 'botol' && <mesh geometry={BOTOL_G} material={BOTOL_M} castShadow />}
        </group>
      ))}
      <PanahGaya jenis="magnet" geser={[0.2, 0.45, 0]} f={() => (s.current.F > 0.4 && kini ? { p: [s.current.x - 0.2, 0.75, UZ], v: [-Math.min(1.5, 0.35 + s.current.F * 0.4), 0, 0] } : null)} />
    </>
  );
};
export const UjiScene: React.FC = () => {
  const { kini, hasil } = uji.use((s) => s);
  const kotakZona = (x0: number, x1: number, c: string) => <Ruas r={kotakRuas(x0, -4.65, x1, -1.85, 0.34)} warna={c} w={0.06} />;
  return (
    <Ruang bingkai={{ w: 15.4, h: 9.4, at: [0, 0, 0.2], iso: [0, 10.5, 9.6], tepat: [0, 16, 0.2] }}>
      <Kertas w={14.6} d={10.6} z={0} judul="Uji Magnet" catatan="Ketuk benda untuk mengujinya" />
      {UJI_ID.map((id, i) => !hasil.includes(id) && id !== kini && <Teks key={id} at={[RUMAH(i)[0], 1.85]} s={0.3} maxW={1.6} warna="#5b5854">{UJI[id].nama}</Teks>)}
      {kotakZona(-6.9, -0.25, GAYA.magnet.warna)}
      {kotakZona(0.25, 6.9, '#9aa0a7')}
      <Teks at={[-6.65, -2.2]} s={0.4} rata="kiri" warna={GAYA.magnet.tinta}>Ditarik magnet</Teks>
      <Teks at={[0.5, -2.2]} s={0.4} rata="kiri" warna="#45433f">Tidak ditarik</Teks>
      <MejaUji />
      {kini && <Tanda at={[UX + 0.4, 1.7, UZ - 0.6]} kuat>{UJI[kini].nama}</Tanda>}
    </Ruang>
  );
};

/* ------------------------------------------------- two magnets */
const PM = 4;
const KIRI = -4.7; // centre of the left magnet
const MUKA = KIRI + PM / 2;
const CELAH = 4.6;
const [KW, KD] = [15.4, 8.2];
const MAKS = 40000;
const GarisMedan: React.FC<{ celah: React.RefObject<number>; a: Kutub; b: Kutub }> = ({ celah, a, b }) => {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAKS * 3), 3).setUsage(THREE.DynamicDrawUsage));
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const lama = useRef('');
  useLaju(() => {
    const kunci = `${celah.current.toFixed(2)}${a}${b}`;
    if (kunci === lama.current) return;
    lama.current = kunci;
    const q = (k: Kutub): 1 | -1 => (k === 'U' ? 1 : -1);
    const r = MUKA + celah.current;
    const m = 0.28;
    const S: Sumber[] = [{ x: KIRI - PM / 2 + m, y: 0, q: (-q(a)) as 1 | -1 }, { x: MUKA - m, y: 0, q: q(a) }, { x: r + m, y: 0, q: q(b) }, { x: r + PM - m, y: 0, q: (-q(b)) as 1 | -1 }];
    const batas = (p: Titik2) => Math.abs(p.x) < KW / 2 - 0.35 && p.y < KD / 2 - 1 && p.y > -KD / 2 + 1.25;
    const out = geo.attributes.position.array as Float32Array;
    let n = 0;
    const tri = (...v: number[]) => {
      if (n + 9 > MAKS * 3) return;
      for (let i = 0; i < 6; i += 2) {
        out[n++] = v[i];
        out[n++] = 0;
        out[n++] = -v[i + 1];
      }
    };
    const w = 0.024;
    // lines from every U pole; S poles only add the lines that end outside the sheet
    for (const p of S)
      for (let i = 0; i < 16; i++) {
        const l = garisMedan(p, ((i + 0.5) / 16) * Math.PI * 2, S, batas, 0.13, 0.24);
        const z = l[l.length - 1];
        const ketemu = S.some((o) => o.q !== p.q && Math.hypot(o.x - z.x, o.y - z.y) < 0.3);
        if (p.q < 0 && ketemu) continue;
        for (let k = 1; k < l.length; k++) {
          const [p0, p1] = [l[k - 1], l[k]];
          const d = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
          const [nx, ny] = [(-(p1.y - p0.y) / d) * w, ((p1.x - p0.x) / d) * w];
          tri(p0.x + nx, p0.y + ny, p0.x - nx, p0.y - ny, p1.x - nx, p1.y - ny);
          tri(p0.x + nx, p0.y + ny, p1.x - nx, p1.y - ny, p1.x + nx, p1.y + ny);
        }
        const k = Math.floor(l.length * 0.5);
        if (l.length > 9) {
          // arrow head in the middle: out of U, into S
          const [p0, p1] = p.q > 0 ? [l[k - 1], l[k]] : [l[k], l[k - 1]];
          const d = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
          const [ux, uy] = [(p1.x - p0.x) / d, (p1.y - p0.y) / d];
          tri(p1.x + ux * 0.16, p1.y + uy * 0.16, p1.x - ux * 0.1 - uy * 0.1, p1.y - uy * 0.1 + ux * 0.1, p1.x - ux * 0.1 + uy * 0.1, p1.y - uy * 0.1 - ux * 0.1);
        }
      }
    geo.setDrawRange(0, n / 3);
    geo.attributes.position.needsUpdate = true;
  }, [a, b]);
  return <mesh geometry={geo} position={[0, 0.055, 0]} frustumCulled={false}><meshBasicMaterial color="#8b6fd0" side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} /></mesh>;
};
const DuaMagnet: React.FC = () => {
  const { a, b, garis, dekat: ke, keadaan } = kutub.use((s) => s);
  const [kiri, kanan] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const celah = useRef(CELAH);
  const s = useRef({ v: 0, ke, tangan: 0, diam: 0, a, b, pa: 0, pb: 0, dulu: CELAH });
  const seret = useSeret(0.4, () => undefined);
  const pegang = useRef<number | null>(null);
  useLaju((dt) => {
    const q = s.current;
    if (q.a !== a) [q.a, q.pa, q.v] = [a, Math.PI, 0];
    if (q.b !== b) [q.b, q.pb, q.v] = [b, Math.PI, 0];
    if (q.ke !== ke) {
      if (ke > q.ke) q.tangan = 0.9;
      q.ke = ke;
    }
    const balik = q.pa !== 0 || q.pb !== 0;
    q.pa = dekat(q.pa, 0, dt, 9);
    q.pb = dekat(q.pb, 0, dt, 9);
    kiri.current!.rotation.y = q.pa;
    kanan.current!.rotation.y = q.pb;
    kiri.current!.position.y = 0.06 + Math.sin(q.pa) * 0.9;
    kanan.current!.position.y = 0.06 + Math.sin(q.pb) * 0.9;
    let gerak = balik;
    const F = gayaKutub(a, b, celah.current);
    if (balik) {
      // give the turning magnets room
      if (celah.current < 2.6) celah.current = dekat(celah.current, 2.6, dt, 12);
      q.v = 0;
    } else if (seret.pos) {
      if (pegang.current === null) pegang.current = MUKA + celah.current + PM / 2 - seret.pos.x;
      const mau = Math.max(0.35, Math.min(CELAH, seret.pos.x + pegang.current - PM / 2 - MUKA));
      celah.current = dekat(celah.current, mau, dt, 26);
      q.v = 0;
      q.tangan = 0;
      q.diam = 0;
      gerak = true;
    } else if (q.tangan > 0) {
      q.tangan -= dt;
      celah.current = dekat(celah.current, 1.15, dt, 6);
      q.v = q.diam = 0;
      gerak = true;
    } else {
      pegang.current = null;
      // sliding on paper: the magnet's force against a little friction
      const lama = celah.current;
      if (Math.abs(F) > 0.42 || Math.abs(q.v) > 0.01) {
        const gesek = 0.42 * (Math.abs(q.v) > 0.01 ? Math.sign(q.v) : -Math.sign(F));
        const v = q.v + (-F - gesek) * 3.2 * dt;
        q.v = Math.abs(F) < 0.42 && Math.sign(v) !== Math.sign(q.v) ? 0 : v;
        celah.current = Math.min(CELAH, Math.max(0, celah.current + q.v * dt));
        if (celah.current === 0 || celah.current === CELAH) q.v = 0;
      }
      gerak ||= celah.current !== lama;
      if (celah.current === 0) kutubHasil('menempel');
      else if (F < 0 && celah.current > 2.2 && q.dulu < 2 && !gerak) kutubHasil('terdorong');
      if (!gerak) q.dulu = celah.current;
    }
    if (gerak && celah.current < 2) q.dulu = celah.current;
    kanan.current!.position.x = MUKA + celah.current + PM / 2;
    return gerak;
  }, [a, b, ke, garis, seret.pos?.x]);
  const tarik = interaksi(a, b) === 'tarik';
  const l = () => Math.min(1.9, 0.3 + Math.abs(gayaKutub(a, b, celah.current)) * 0.42);
  return (
    <>
      {garis && <GarisMedan celah={celah} a={a} b={b} />}
      <group ref={kiri} position={[KIRI, 0.06, 0]}><MagnetBatang p={PM} t={0.9} balik={a === 'U'} /></group>
      <group ref={kanan} position={[MUKA + CELAH + PM / 2, 0.06, 0]} onPointerDown={(e) => seret.mulai(e as never)} onPointerOver={() => void (document.body.style.cursor = 'grab')} onPointerOut={() => void (document.body.style.cursor = '')}>
        <mesh position={[0, 0.5, 0]} visible={false}><boxGeometry args={[PM + 0.4, 1.4, 2]} /></mesh>
        <MagnetBatang p={PM} t={0.9} balik={b === 'S'} />
      </group>
      <PanahGaya jenis="magnet" polos f={() => (celah.current > 0.05 && s.current.pa === 0 ? (tarik ? { p: [MUKA - 1.6, 1.35, 0], v: [l(), 0, 0] } : { p: [MUKA - 0.6, 1.35, 0], v: [-l(), 0, 0] }) : null)} />
      <PanahGaya jenis="magnet" geser={[tarik ? 0.9 : -0.4, 0.5, 0]} teks={tarik ? 'Tarik-menarik' : 'Tolak-menolak'} f={() => { const x = MUKA + celah.current; return celah.current > 0.05 && s.current.pb === 0 ? (tarik ? { p: [x + 1.6, 1.35, 0], v: [-l(), 0, 0] } : { p: [x + 0.6, 1.35, 0], v: [l(), 0, 0] }) : null; }} />
      {keadaan === 'menempel' && <Tanda at={[MUKA, 1.7, 0]} kuat warna={GAYA.magnet.tinta}>Menempel!</Tanda>}
    </>
  );
};
export const KutubScene: React.FC = () => {
  const garis = kutub.use((s) => s.garis);
  return (
    <Ruang bingkai={{ w: 16, h: 8.4, at: [0, 0.2, 0.1], iso: [0, 10.5, 9.4], tepat: [0, 16, 0.2] }}>
      <Kertas w={KW} d={KD} bawah judul="Dua Kutub" catatan={garis ? 'Garis gaya keluar dari U, masuk ke S' : 'Seret magnet kanan, lalu lepaskan'} />
      <DuaMagnet />
    </Ruang>
  );
};

/* ------------------------------------------------- magnets at home */
/** Door or lid: swings slowly, is caught by the magnet near the end and shuts with a click. */
function useEngsel(buka: number, tangkap = 0.34) {
  const tutup = harian.use((s) => s.tutup);
  const g = useRef<THREE.Group>(null);
  const s = useRef({ a: buka, v: 0, F: 0 });
  const set = useRef<(a: number) => void>(() => undefined);
  useLaju((dt) => {
    const q = s.current;
    const lama = q.a;
    q.F = 0;
    if (tutup) {
      if (q.a > tangkap) q.v = Math.min(1.35, q.v + dt * 3.5);
      else if (q.a > 0) {
        q.F = 1 - q.a / tangkap;
        q.v = Math.max(0.35, q.v * Math.exp(-dt * 2.5)) + (0.6 + q.F * 9) * dt;
      }
      if (q.a > 0) {
        q.a = Math.max(0, q.a - q.v * dt);
        if (q.a === 0) {
          klik();
          dung();
        }
      }
    } else {
      q.v = 0;
      q.a = dekat(q.a, buka, dt, 3.4);
    }
    set.current(q.a);
    return q.a !== lama;
  }, [tutup]);
  return { g, s, set };
}
const Kulkas: React.FC = () => {
  const e = useEngsel(1.7, 0.5);
  const pintu = useRef<THREE.Group>(null);
  e.set.current = (a) => void (pintu.current!.rotation.y = a);
  const H = 4.6;
  return (
    <group position={[-0.2, 0.05, -0.5]} {...ketukan(gantiHarian)}>
      <Diam n="kulkas" b={() => [
        part(kotak(3, 0.2, 2.2, 0.08), '#8fcbb6', { p: [0, 0.3, 0] }), part(kotak(3, 0.24, 2.2, 0.1), '#8fcbb6', { p: [0, H + 0.2, 0] }),
        ...[-1, 1].map((k) => part(kotak(0.22, H, 2.2, 0.08), '#8fcbb6', { p: [k * 1.39, H / 2 + 0.26, 0] })), part(kotak(2.8, H, 0.2, 0.06), '#8fcbb6', { p: [0, H / 2 + 0.26, -1] }),
        part(kotak(2.6, H - 0.2, 0.06, 0.02), '#f4f7f6', { p: [0, H / 2 + 0.26, -0.88] }), ...[-1, 1].map((k) => part(kotak(0.05, H - 0.2, 1.9, 0.02), '#f4f7f6', { p: [k * 1.27, H / 2 + 0.26, 0.02] })), part(kotak(2.5, 0.05, 1.9, 0.02), '#f4f7f6', { p: [0, 0.42, 0.02] }),
        ...[1.7, 3.1].map((y) => part(kotak(2.5, 0.07, 1.7, 0.02), '#d7e6ea', { p: [0, y, 0] })),
        ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(silinder(0.13, 0.11, 0.2, 18), '#33383f', { p: [x * 1.2, 0.1, z * 0.8] }))),
        // steel frame that the magnet pulls
        ...[-1, 1].map((k) => part(kotak(0.12, H - 0.1, 0.05, 0.015), '#c3cad1', { p: [k * 1.36, H / 2 + 0.26, 1.11] })), ...[0.32, H + 0.19].map((y) => part(kotak(2.7, 0.12, 0.05, 0.015), '#c3cad1', { p: [0, y, 1.11] })),
        // food
        part(kotak(0.5, 0.95, 0.5, 0.05), '#f7f9fb', { p: [-0.8, 3.62, 0.2] }), part(kotak(0.52, 0.3, 0.52, 0.03), '#2f74c8', { p: [-0.8, 3.6, 0.2] }), part(new THREE.CylinderGeometry(0.02, 0.36, 0.3, 4), '#f7f9fb', { p: [-0.8, 4.22, 0.2], r: [0, Math.PI / 4, 0] }),
        part(silinder(0.2, 0.24, 0.85, 26), '#ee8a1c', { p: [0.05, 3.56, 0.1] }), part(silinder(0.12, 0.12, 0.18, 20), '#ffffff', { p: [0.05, 4.05, 0.1] }), ...[0, 1, 2].map((i) => part(bola(20, 14), i % 2 ? '#d93b36' : '#e2653a', { p: [0.55 + i * 0.27, 3.32, 0.1 + (i % 2) * 0.35], s: 0.2 })),
        part(bola(26, 18), '#5fa84a', { p: [-0.6, 2.18, 0], s: [0.5, 0.44, 0.5] }), ...[0, 1, 2].map((i) => part(new THREE.ConeGeometry(0.13, 0.8, 18), '#ee7a24', { p: [0.35 + i * 0.28, 1.86, 0.1], r: [R90, 0, 0.12 * (i - 1)] })),
        part(kotak(1.7, 0.72, 1.4, 0.1), '#dcebf0', { p: [0, 0.85, 0.1] }), part(kotak(0.5, 0.08, 0.06, 0.03), '#9aa3ab', { p: [0, 0.95, 0.82] }),
      ]} />
      <group ref={pintu} position={[1.5, 0, 1.14]}>
        <Diam n="kulkas-pintu" b={() => [part(kotak(3, H + 0.16, 0.26, 0.1), '#9bd6c1', { p: [-1.5, H / 2 + 0.26, 0.17] }), part(kotak(2.6, H - 0.3, 0.08, 0.03), '#f4f7f6', { p: [-1.5, H / 2 + 0.26, 0.05] }), ...[1.3, 2.6].map((y) => part(kotak(2.2, 0.34, 0.4, 0.06), '#d7e6ea', { p: [-1.5, y, -0.14] })), ...batang([-2.72, 2.1, 0.46], [-2.72, 3.4, 0.46], 0.07, '#c3cad1'), ...[2.2, 3.3].flatMap((y) => batang([-2.72, y, 0.3], [-2.72, y, 0.46], 0.05, '#c3cad1'))]} />
        <Diam n="kulkas-magnet" b={() => [...[-2.88, -0.14].map((x) => part(kotak(0.12, H - 0.05, 0.07, 0.03), GAYA.magnet.warna, { p: [x, H / 2 + 0.26, 0.02] })), ...[0.32, H + 0.19].map((y) => part(kotak(2.8, 0.12, 0.07, 0.03), GAYA.magnet.warna, { p: [-1.5, y, 0.02] }))]} />
        {[[-0.95, 3.9, '#f2b02c'], [-1.7, 3.5, '#e2453c']].map(([x, y, c]) => <Diam key={String(c)} n={`tempelan${c}`} b={() => [part(silinder(0.2, 0.2, 0.09, 28), String(c), { p: [Number(x), Number(y), 0.34], r: [R90, 0, 0] })]} />)}
      </group>
      <PanahGaya jenis="magnet" geser={[-0.5, 0.45, 0]} f={() => (e.s.current.a > 0.01 && e.s.current.a < 0.52 && harian.get().tutup ? { p: [-1.95, 3.1, 1.7 + Math.sin(e.s.current.a) * 3], v: [0, 0, -1.6] } : null)} />
    </group>
  );
};
const TempatPensil: React.FC = () => {
  const e = useEngsel(1.95, 0.42);
  const tutup = useRef<THREE.Group>(null);
  e.set.current = (a) => void (tutup.current!.rotation.x = -a);
  const [W, D] = [6.4, 2.5];
  return (
    <group position={[0, 0.05, 0.2]} rotation-y={0.12} {...ketukan(gantiHarian)}>
      <Diam n="kotak-pensil" b={() => [
        part(kotak(W, 0.14, D, 0.05), '#d9534a', { p: [0, 0.08, 0] }), ...[-1, 1].map((k) => part(kotak(W, 0.9, 0.16, 0.06), '#e2653f', { p: [0, 0.5, k * (D / 2 - 0.08)] })), ...[-1, 1].map((k) => part(kotak(0.16, 0.9, D, 0.06), '#e2653f', { p: [k * (W / 2 - 0.08), 0.5, 0] })), part(kotak(W - 0.3, 0.04, D - 0.3, 0.01), '#f7efe0', { p: [0, 0.17, 0] }),
        ...['#f2b02c', '#3f9a63', '#2f74c8'].flatMap((c, i) => [part(new THREE.CylinderGeometry(0.13, 0.13, 4, 6), c, { p: [0.1, 0.34, -0.72 + i * 0.36], r: [0, 0, R90] }), part(new THREE.ConeGeometry(0.13, 0.36, 6), (p) => (p.y > 0.07 ? '#33383f' : '#ecd0a4'), { p: [-2.08, 0.34, -0.72 + i * 0.36], r: [0, 0, R90], flat: true }), part(silinder(0.125, 0.125, 0.2, 18), '#e58a94', { p: [2.2, 0.34, -0.72 + i * 0.36], r: [0, 0, R90] })]),
        part(kotak(0.9, 0.36, 0.55, 0.08), '#f7f5ef', { p: [-1.9, 0.38, 0.72] }), part(kotak(0.6, 0.38, 0.57, 0.04), '#2f6fd0', { p: [-1.72, 0.38, 0.72] }), part(kotak(2.6, 0.06, 0.5, 0.02), '#e6c98e', { p: [0.9, 0.24, 0.72] }),
      ]} />
      {[-1, 1].map((k) => <Diam key={k} n="magnet-kecil" b={() => [part(kotak(0.62, 0.12, 0.17, 0.03), GAYA.magnet.warna)]} position={[k * 1.7, 0.92, D / 2 - 0.08]} />)}
      <group ref={tutup} position={[0, 0.98, -D / 2 + 0.04]}>
        <Diam n="tutup-pensil" b={() => [part(kotak(W, 0.18, D, 0.08), '#e2653f', { p: [0, 0.1, D / 2 - 0.04] }), part(kotak(W - 0.4, 0.04, D - 0.4, 0.01), '#f7efe0', { p: [0, 0.01, D / 2 - 0.04] }), ...[0, 1, 2, 3, 4].map((i) => part(silinder(0.24, 0.24, 0.02, 30), ['#f2b02c', '#ffffff', '#8fcbb6', '#ffffff', '#f2b02c'][i], { p: [-2.2 + i * 1.1, 0.2, D / 2 - 0.04] }))]} />
        {[-1, 1].map((k) => <Diam key={k} n="magnet-kecil-tutup" b={() => [part(kotak(0.62, 0.1, 0.17, 0.03), GAYA.magnet.warna)]} position={[k * 1.7, 0.02, D - 0.12]} />)}
      </group>
      <PanahGaya jenis="magnet" geser={[0.4, 0.5, 0]} f={() => (e.s.current.a > 0.01 && e.s.current.a < 0.42 && harian.get().tutup ? { p: [1.7, 2.5 + Math.sin(e.s.current.a) * 2, D / 2 + 0.25], v: [0, -1.3, 0] } : null)} />
    </group>
  );
};
const mukaKompas = () => {
  const out = [part(new THREE.LatheGeometry([[0, 0], [2.2, 0], [2.35, 0.1], [2.35, 0.42], [2.22, 0.5], [2.08, 0.42], [2.06, 0.16], [0, 0.16]].map(([r, y]) => new THREE.Vector2(r, y)), 80), (p) => (Math.hypot(p.x, p.z) < 2.07 && p.y > 0.1 ? '#fbf6e8' : '#c99a4a'))];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const b = i % 12 === 0;
    out.push(part(kotak(b ? 0.3 : 0.14, 0.012, b ? 0.055 : 0.028, 0.005), '#5a5148', { p: [Math.cos(a) * (1.95 - (b ? 0.15 : 0.07)), 0.172, Math.sin(a) * (1.95 - (b ? 0.15 : 0.07))], r: [0, -a, 0] }));
  }
  return out;
};
const Kompas: React.FC = () => {
  const tutup = harian.use((s) => s.tutup);
  const jarum = useRef<THREE.Group>(null);
  const mag = useRef<THREE.Group>(null);
  const s = useRef({ a: 0.5, v: 0, x: 6.2 });
  useLaju((dt) => {
    const q = s.current;
    const ke = tutup ? 3.35 : 6.2;
    q.x = dekat(q.x, ke, dt, 3.4);
    // the red tip is pulled by the Earth's north and, when near, by the S pole of the bar magnet
    const m = 2600 / Math.max(1, q.x - 0.3) ** 5;
    const [fx, fz] = [m, -3];
    const mau = Math.atan2(fx, -fz);
    const kuat = Math.hypot(fx, fz);
    q.v += (Math.sin(mau - q.a) * kuat * 7 - q.v * 1.9) * dt;
    q.a += q.v * dt;
    jarum.current!.rotation.y = -q.a;
    mag.current!.position.x = q.x + 1.7;
    return q.x !== ke || Math.abs(q.v) > 0.004 || Math.abs(Math.sin(mau - q.a)) > 0.004;
  }, [tutup]);
  return (
    <group position={[-2.4, 0.05, -0.1]}>
      <group {...ketukan(gantiHarian)}><Diam n="kompas" b={mukaKompas} /></group>
      {([['U', 0, 1.5], ['T', 1.42, 0], ['S', 0, -1.42], ['B', -1.42, 0]] as const).map(([t, x, y]) => <Teks key={t} at={[x, y * 0.94]} s={0.5} y={0.18} warna={t === 'U' ? '#b3262a' : '#45433f'}>{t}</Teks>)}
      <group ref={jarum} position={[0, 0.34, 0]}>
        <Diam n="jarum" b={() => [-1, 1].map((k) => part(new THREE.ConeGeometry(0.2, 1.4, 4), k < 0 ? '#e0393a' : '#2f6fd0', { p: [0, 0, k * 0.7], r: [k * R90, 0, 0], s: [1, 1, 0.35] }))} />
        <Diam n="poros-jarum" m={LOGAM} b={() => [part(silinder(0.13, 0.16, 0.16, 24), '#e0c27a', { p: [0, 0.03, 0] })]} />
      </group>
      <group ref={mag} position={[7.9, 0, 0]} {...ketukan(gantiHarian)}><MagnetBatang p={3.4} t={0.8} balik /></group>
      <PanahGaya jenis="magnet" geser={[1.1, 0.7, 0]} f={() => (s.current.x < 5.5 ? { p: [2.4, 1, 0], v: [-Math.max(0.2, 1.5 - (s.current.x - 3.3) * 0.6), 0, 0] } : null)} />
    </group>
  );
};
const ISI: Record<HarianId, React.FC> = { kompas: Kompas, kulkas: Kulkas, pensil: TempatPensil };
export const HarianScene: React.FC = () => {
  const { id } = harian.use((s) => s);
  const Isi = ISI[id];
  const tinggi = id === 'kulkas';
  return (
    <Ruang key={id} bingkai={tinggi ? { w: 11.6, h: 8.2, at: [0, 1.95, 0], iso: [-7.4, 4, 11.5], tepat: [0, 0.5, 18] } : { w: id === 'kompas' ? 14.4 : 10.4, h: 7.2, at: [id === 'kompas' ? 0.5 : 0, 0.6, 0], iso: [0, 9.4, 11], tepat: [0, 16, 0.2] }}>
      <Kertas w={tinggi ? 10.4 : id === 'kompas' ? 13.6 : 9.8} d={7.4} x={id === 'kompas' ? 0.5 : 0} z={0.3} bawah judul={HARIAN[id].nama} catatan="Magnet di sekitar kita" />
      <Isi />
    </Ruang>
  );
};
