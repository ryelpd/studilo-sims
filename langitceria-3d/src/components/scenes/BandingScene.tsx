import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { Diam } from '../three/alat';
import { BUSUR, LANGIT_R, PUSAT_BINTANG, Panggung, TEMPAT, diBusur } from '../three/panggung';
import { HALUS, KACA, kotak, part, putar, type Geo, type V3 } from '../three/model';
import { amati, bandingStore, kalimatBanding } from '../../store/labStore';
import { AMAT, LENSA, sudutBulan, sudutMatahari, type AmatId, type Sisi } from '../../math/langit';

/* Module 2: the same house twice, by day and by night. Every lens invites the finger to other things. */

const LAYAR: Bingkai = { w: 15.2, h: 8.6, at: [0, 1.6, 0.4], iso: [0, 5.6, 13] };
const S = 0.68;
const JAM: Record<Sisi, number> = { siang: 10.3, malam: 22.5 };
const X: Record<Sisi, number> = { siang: -3.85, malam: 3.85 };
const dilangit = (a: number): V3 => { const [x, y] = diBusur(a); return [x, y + BUSUR.y, BUSUR.z + 0.6]; };
/** Where each thing is on its stage; `r` = reach for the finger, `lagi` = the others of its kind, `luas` = the whole sky or garden counts. */
const DI: Record<AmatId, { p: V3; r: number; t?: V3; lagi?: V3[]; luas?: 'langit' | 'taman' }> = {
  matahari: { p: dilangit(sudutMatahari(JAM.siang)), r: 1.1 },
  awan: { p: [0.35, 2.85 + BUSUR.y, BUSUR.z + 0.7], r: 1.1, lagi: [[1.95, 1.75 + BUSUR.y, BUSUR.z + 0.7], [-2.0, 2.05 + BUSUR.y, BUSUR.z + 0.7]] },
  bulan: { p: dilangit(sudutBulan(JAM.malam)), r: 1.1 },
  bintang: { p: [PUSAT_BINTANG[0], PUSAT_BINTANG[1] + BUSUR.y, BUSUR.z + 0.4], r: 1.0, luas: 'langit' },
  terang: { p: [0.2, 3.6, BUSUR.z + 0.4], r: 1.5, luas: 'langit' },
  gelap: { p: TEMPAT.lampu, r: 1.2, luas: 'langit' },
  hangat: { p: [0.2, 1.4, 2.45], r: 1.3, t: [0.2, 3.05, 2.45] },
  sejuk: { p: [0.2, 1.4, 2.45], r: 1.3, t: [0.2, 3.05, 2.45] },
  kupu: { p: TEMPAT.kupu, r: 1.15, lagi: [[-0.95, 0.95, 0.9], [2.75, 0.85, 1.1]] },
  ayam: { p: TEMPAT.ayam, r: 1.05 },
  hantu: { p: TEMPAT.hantu, r: 1.05 },
  kunang: { p: TEMPAT.kunang, r: 1.25, luas: 'taman' },
};

/** Nothing to see, only to touch. */
const GAIB = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
const termometer = (): Geo => [
  part(kotak(0.92, 2.5, 0.12, 0.06), '#ffffff', { p: [0, 1.42, -0.12] }), part(kotak(1.04, 0.16, 0.5, 0.06), '#c98a52', { p: [0, 0.08, 0] }),
  ...Array.from({ length: 9 }, (_, i) => part(kotak(i % 2 ? 0.1 : 0.17, 0.024, 0.02, 0.006), '#6b6862', { p: [0.28, 0.84 + i * 0.2, -0.05] })),
];
const Udara: React.FC<{ sisi: Sisi; naik: boolean }> = ({ sisi, naik }) => {
  const [air, arus] = [useRef<THREE.Mesh>(null), useRef<THREE.Group>(null)];
  const o = useRef({ y: 0.55, t: 0 });
  const panas = sisi === 'siang';
  const warna = panas ? '#e8432e' : '#3f8fe0';
  useFrame((_, dt) => {
    const s = o.current;
    s.t += Math.min(dt, 0.05);
    const mau = (naik ? (panas ? 1 : 0.3) : 0.6) + 0.012 * Math.sin(s.t * 2.2);
    s.y += (mau - s.y) * (1 - Math.exp(-dt * 2.4));
    air.current!.scale.y = s.y;
    arus.current!.children.forEach((c, i) => {
      const u = (s.t * (panas ? 0.33 : 0.24) + i / 3) % 1;
      const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial;
      m.opacity = Math.sin(u * Math.PI) * (naik ? 0.95 : 0.55);
      if (panas) c.position.set((i - 1) * 0.62, 0.5 + u * 1.5, i === 1 ? -0.5 : 0);
      else c.position.set(-1.9 + u * 3.6, 0.7 + i * 0.62, i === 1 ? -0.5 : 0.1);
    });
  });
  return (
    <group position={[0.2, 0.33, 2.45]}>
      <Diam n="u-termo" b={termometer} m={HALUS} />
      <Diam n="u-tabung" b={() => [part(putar([[0, 0.18], [0.2, 0.26], [0.24, 0.42], [0.17, 0.58], [0.1, 0.68], [0.1, 2.4], [0.06, 2.5], [0, 2.52]], 30), '#ffffff')]} m={KACA} bayang={false} renderOrder={2} />
      <mesh position={[0, 0.42, 0]}><sphereGeometry args={[0.19, 24, 18]} /><meshStandardMaterial color={warna} roughness={0.35} /></mesh>
      <mesh ref={air} position={[0, 0.5, 0]}><primitive object={TIANG} attach="geometry" /><meshStandardMaterial color={warna} roughness={0.35} /></mesh>
      <group ref={arus}>{[0, 1, 2].map((i) => <mesh key={i} geometry={panas ? OMBAK_NAIK : OMBAK_DATAR}><meshBasicMaterial color={panas ? '#ff8a3c' : '#a9d4ff'} transparent depthWrite={false} toneMapped={false} /></mesh>)}</group>
    </group>
  );
};
const TIANG = new THREE.CylinderGeometry(0.066, 0.066, 1.8, 18).translate(0, 0.9, 0);
const ombak = (naik: boolean) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const u = i / 12; const g = Math.sin(u * Math.PI * 3) * 0.1; return naik ? new THREE.Vector3(g, u * 0.95, 0) : new THREE.Vector3(u * 1.2, g, 0); })), 48, 0.032, 8);
const [OMBAK_NAIK, OMBAK_DATAR] = [ombak(true), ombak(false)];

const Sebelah: React.FC<{ sisi: Sisi }> = ({ sisi }) => {
  const { lensa, dilihat, akhir, no } = bandingStore.use((s) => s);
  const jam = useRef(JAM[sisi]);
  const ketuk = useRef<Partial<Record<string, number>>>({});
  const daftar = LENSA[lensa][sisi];
  const ajak = Object.fromEntries(daftar.map((a) => [a === 'gelap' ? 'lampu' : a === 'terang' ? 'matahari' : a, !dilihat.includes(a)]));
  return (
    <group position={[X[sisi], 0.04, -0.95]} scale={S}>
      <Panggung jam={jam} ajak={ajak} ketuk={ketuk} tanpaLampu={sisi === 'siang'} />
      <Tanda at={[0, 6.25, BUSUR.z]} kuat>{sisi === 'siang' ? 'Siang' : 'Malam'}</Tanda>
      {lensa === 'udara' && <Udara sisi={sisi} naik={dilihat.includes(daftar[0])} />}
      {daftar.map((a) => (
        <React.Fragment key={a}>
          <group {...ketukan(() => { ketuk.current[a === 'terang' ? 'matahari' : a] = performance.now(); amati(a); })}>
            {[DI[a].p, ...(DI[a].lagi ?? [])].map((p, i) => <mesh key={i} position={p} material={GAIB}><sphereGeometry args={[DI[a].r, 14, 10]} /></mesh>)}
            {DI[a].luas === 'langit' && <mesh position={[0, BUSUR.y, BUSUR.z + 0.2]} material={GAIB}><circleGeometry args={[LANGIT_R, 40, 0, Math.PI]} /></mesh>}
            {DI[a].luas === 'taman' && <mesh position={[0, 0.9, 0.7]} scale={[1, 1, 0.55]} material={GAIB}><cylinderGeometry args={[4.6, 4.6, 1.3, 32]} /></mesh>}
          </group>
          {dilihat.includes(a) && <Tanda at={DI[a].t ?? [DI[a].p[0], DI[a].p[1] - (a === 'ayam' || a === 'kupu' || a === 'kunang' || a === 'hantu' ? -1.05 : 1.15), DI[a].p[2]]} kuat={akhir === a}>{AMAT[a].nama}</Tanda>}
          <Kilau at={DI[a].p} no={akhir === a ? no : 0} r={1.3} s={0.17} />
        </React.Fragment>
      ))}
    </group>
  );
};
export const BandingScene: React.FC = () => {
  const s = bandingStore.use((x) => x);
  return (
    <Ruang bingkai={LAYAR}>
      <Kertas w={7.4} d={6.3} x={X.siang} z={0.05} pita="tengah" />
      <Kertas w={7.4} d={6.3} x={X.malam} z={0.05} pita="tengah" />
      <Sebelah sisi="siang" />
      <Sebelah sisi="malam" />
      <Papan z={4.35} w={13.4} {...kalimatBanding(s)} />
      <Hidupkan />
    </Ruang>
  );
};
