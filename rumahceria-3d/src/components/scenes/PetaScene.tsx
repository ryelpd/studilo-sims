import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Papan, Tanda, ketukan } from '../three/kertas';
import { Diam, sinar } from '../three/alat';
import { Hidupkan, Kilau, mantul } from '../three/efek';
import { Sentuh, Tokoh, useJam, type Jam } from '../three/adegan';
import { Cincin, Kupu } from '../three/hidup';
import * as B from '../three/bangunan';
import { TEMPAT_T } from '../three/peta';
import { LAHAN_Y, bunga, lahan } from '../three/taman';
import { AVATAR_G, kedip, santai } from '../three/tokoh';
import { bola, part, pindah, type V3 } from '../three/model';
import { semak } from '../three/perabot';
import { kalimatPeta, ketukTempat, petaStore } from '../../store/labStore';
import { ARAH, SEMUA_TEMPAT, TEMPAT, arahTempat, type TempatId } from '../../math/rumah';

/* Module 3: my home in the middle and everything that lies around it. */

const BINGKAI: Bingkai = { w: 15.4, h: 9.7, at: [0, 0.75, 0.25], iso: [0, 8.2, 12] };
const HIJAU = '#3fb35a';
const BIRU = '#3f8fe0';
const di = (t: TempatId, y = 0): V3 => [TEMPAT[t].p[0], y, TEMPAT[t].p[1]];

/** Arrow of beads that grows in an arc from home to the place. */
const Panah: React.FC<{ ke: TempatId; no: number }> = ({ ke, no }) => {
  const N = 15;
  const g = useRef<THREE.Group>(null);
  const t = useRef({ t: 0, no });
  const c = useMemo(() => {
    const [x, , z] = di(ke);
    const l = Math.hypot(x, z);
    const a = new THREE.Vector3((x / l) * 0.5, z > 0 ? 1.15 : 2.0, z > 0 ? 1.15 : (z / l) * 0.4);
    const b = new THREE.Vector3(x, TEMPAT_T[ke].t + 0.12, z);
    return new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y) + 0.35 + l * 0.17), b);
  }, [ke]);
  useFrame((_, raw) => {
    const o = t.current;
    if (o.no !== no) { o.no = no; o.t = 0; }
    o.t += Math.min(raw, 0.04);
    const u = Math.min(1, o.t / 0.7);
    const e = 1 - (1 - u) ** 2;
    g.current!.children.forEach((m, i) => {
      if (i === N) {
        // the head travels in front
        c.getPoint(Math.max(0.02, e), m.position);
        m.quaternion.setFromUnitVectors(ATAS, c.getTangent(Math.max(0.02, e)));
        m.scale.setScalar(1 + 0.08 * Math.sin(o.t * 5));
        return;
      }
      // beads keep flowing towards the place
      const f = ((i + (o.t * 2.2) % 1) / N) * 0.93;
      c.getPoint(f, m.position);
      m.scale.setScalar(f < e - 0.04 ? 0.075 + 0.012 * Math.sin(o.t * 5 - i) : 0.0001);
    });
  });
  return (
    <group ref={g}>
      {Array.from({ length: N }, (_, i) => <mesh key={i} material={sinar('#ff9f1c', 1.15)}><sphereGeometry args={[1, 14, 10]} /></mesh>)}
      <mesh material={sinar('#ff8a00', 1.15)}><coneGeometry args={[0.2, 0.42, 24]} /></mesh>
    </group>
  );
};
const ATAS = new THREE.Vector3(0, 1, 0);

/** Lifts and settles once when it is touched. */
const Loncat: React.FC<{ kini: boolean; no: number; children: React.ReactNode }> = ({ kini, no, children }) => {
  const g = useRef<THREE.Group>(null);
  const o = useRef({ no, t: 9 });
  useFrame((_, raw) => {
    if (o.current.no !== no) { o.current.no = no; if (kini) o.current.t = 0; }
    o.current.t += Math.min(raw, 0.04);
    const u = o.current.t;
    const k = u < 1.4 ? mantul(u) : 1;
    g.current!.scale.set(1 + (1 - k) * -0.05, 0.86 + 0.14 * k, 1 + (1 - k) * -0.05);
  });
  return <group ref={g}>{children}</group>;
};
const Mobil: React.FC<{ jam: Jam }> = ({ jam }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => g.current!.children.forEach((c, i) => {
    const u = ((jam.current / (i ? 11 : 9) + i * 0.45) % 1);
    const x = (u * 2 - 1) * 7.0 * (i ? -1 : 1);
    c.position.set(x, 0.035 + 0.008 * Math.sin(jam.current * 14), TEMPAT.jalan.p[1] + (i ? -0.3 : 0.32));
    c.scale.setScalar(0.62 * Math.max(0.001, THREE.MathUtils.smoothstep(1 - Math.abs(u * 2 - 1), 0, 0.08)));
  }));
  return <group ref={g}><group><Diam n="mobil-merah" b={B.mobil('#e8453c')} /></group><group rotation={[0, Math.PI, 0]}><Diam n="mobil-kuning" b={B.mobil('#ffc93c')} /></group></group>;
};
const Riak: React.FC<{ jam: Jam }> = ({ jam }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => g.current!.children.forEach((c, i) => {
    const u = (jam.current * 0.055 + i / 16) % 1;
    const x = -7.1 + u * 14.2;
    c.position.set(x, 0.032, TEMPAT.sungai.p[1] + B.sungaiZ(x) + 0.28 * Math.sin(i * 2.7));
    c.scale.set(0.24 * Math.sin(u * Math.PI) ** 0.4 + 0.001, 0.006, 0.026);
  }));
  return <group ref={g}>{Array.from({ length: 16 }, (_, i) => <mesh key={i} material={sinar('#f2fbff', 1, 0.85)}><sphereGeometry args={[1, 12, 6]} /></mesh>)}</group>;
};
const MODEL: Partial<Record<TempatId, () => ReturnType<typeof B.rumahku>>> = { rumahku: B.rumahku, tetangga: B.tetangga, sekolah: B.sekolah, warung: B.toko, taman: B.taman, pohon: B.pohonBesar, jembatan: () => B.jembatan(1.7) };

const Isi: React.FC = () => {
  const jam = useJam();
  const s = petaStore.use((v) => v);
  const alam = s.lensa === 'alam';
  const tunjuk = useRef(new THREE.Vector3(0, 0, 0));
  return (
    <>
      <Hidupkan />
      <group position={[0, LAHAN_Y, 0]}>
        <Diam n="pt-lahan" b={() => pindah(lahan(14.8, 7.7)(), { p: [0, -LAHAN_Y, -0.35] })} />
        <Diam n="pt-jalan" b={() => B.jalanRaya(14.7)} position={di('jalan')} />
        <Diam n="pt-sungai" b={() => B.sungai(-7.3, 7.3)} position={di('sungai')} bayang={false} />
        <Diam n="pt-rumput" b={() => B.rumput(1.35, 0.6, 44)} position={di('rumput')} />
        <Diam n="pt-hias" b={() => [...[[-6.9, -1.7], [-4.2, -1.75], [3.9, -1.8], [6.6, -1.7]].flatMap(([x, z]) => semak(x, z, 1.7)), ...([[-4.2, 1.35, '#ef5a4f'], [-3.8, 1.42, '#ffd23f'], [1.35, 1.4, '#f08cc6'], [1.7, 1.32, '#ffffff'], [4.4, 1.38, '#ef5a4f'], [-6.0, -1.9, '#ffd23f'], [5.0, -1.9, '#f08cc6']] as const).flatMap(([x, z, w]) => pindah(bunga(w, 0.95), { p: [x, 0, z] })), ...Array.from({ length: 5 }, (_, i) => part(bola(16, 8), i % 2 ? '#d8cfbf' : '#cbc1b0', { p: [2.45 + (i % 2) * 0.06, 0.01, -1.9 + i * 0.27], s: [0.24, 0.025, 0.11] }))]} />
        <Mobil jam={jam} />
        <Riak jam={jam} />
        {SEMUA_TEMPAT.map((t) => {
          const { r, kotak, t: tinggi } = TEMPAT_T[t];
          const kini = s.tempat === t;
          const w = TEMPAT[t].alami ? HIJAU : BIRU;
          const M = MODEL[t];
          return (
            <group key={t} position={di(t)}>
              {M && <Loncat kini={kini} no={s.no}><Diam n={`tp-${t}`} b={M} scale={t === 'pohon' || t === 'jembatan' ? 1 : 0.91} /></Loncat>}
              <Sentuh w={kotak[0]} h={kotak[1]} d={kotak[2]} position={[0, kotak[1] / 2, 0]} {...ketukan(() => ketukTempat(t))} />
              {alam ? <Cincin at={[0, 0.07, 0]} r={r} warna={w} jam={jam} tebal={kini ? 0.075 : 0.04} /> : kini && <Cincin at={[0, 0.07, 0]} r={r} jam={jam} />}
              <Tanda at={[t === 'jalan' ? -4.6 : t === 'sungai' ? 4.55 : t === 'rumput' ? -0.15 : 0, t === 'pohon' || t === 'jembatan' ? tinggi + (kini ? 1.0 : 0.12) : t === 'rumahku' ? 2.55 : 0.02, M && t !== 'pohon' && t !== 'jembatan' && t !== 'rumahku' ? r[1] + 0.12 : t === 'rumput' ? 0.36 : 0]} kecil={!kini} kuat={kini || t === 'rumahku'} warna={alam ? (TEMPAT[t].alami ? '#23753a' : '#1f5fa8') : undefined} onKetuk={() => ketukTempat(t)}>
                {alam && s.alam.includes(t) ? `${TEMPAT[t].nama} · ${TEMPAT[t].alami ? 'Alami' : 'Buatan'}` : !alam && kini && t !== 'rumahku' ? `${TEMPAT[t].nama} · ${ARAH[arahTempat(t)].nama}` : TEMPAT[t].nama}
              </Tanda>
              {kini && <Kilau at={[0, Math.min(1.4, tinggi), 0.3]} no={s.no} />}
            </group>
          );
        })}
        {!alam && s.tempat && s.tempat !== 'rumahku' && <Panah ke={s.tempat} no={s.no} />}
        {/* faces home, back to the child at the screen, so that both have the same left and right */}
        <Tokoh gaya={AVATAR_G.budi} s={0.42} gerak={() => {
          const t = jam.current;
          const p = s.tempat && s.tempat !== 'rumahku' ? TEMPAT[s.tempat].p : null;
          const l = p ? Math.hypot(p[0] - 0.35, p[1] - 1.5) : 1;
          tunjuk.current.lerp(V.set(p ? -(p[0] - 0.35) / l : 0, p ? 1 : 0, p ? -(p[1] - 1.5) / l : 0), 0.12);
          const q = tunjuk.current;
          const kiri = q.x > 0;
          const o = santai(t);
          const tg: [V3, V3] = [[...o.tangan![0]] as V3, [...o.tangan![1]] as V3];
          const i = kiri ? 0 : 1;
          const k = q.y;
          tg[i] = [THREE.MathUtils.lerp(tg[i][0], (kiri ? 0.3 : -0.3) + q.x * 0.55, k), THREE.MathUtils.lerp(tg[i][1], 1.62, k), THREE.MathUtils.lerp(tg[i][2], q.z * 0.6, k)];
          return { ...o, tangan: tg, x: 0.35, z: 1.5, yaw: Math.PI, toleh: 0.75 * q.x * k, mata: kedip(t), raut: 'senang' };
        }} />
        <Kupu ada at={[4.4, 0.55, 1.35]} lebar={1.3} dalam={0.15} />
      </group>
      <Papan z={4.85} w={11.6} judul={kalimatPeta(s).judul} baris={kalimatPeta(s).baris} />
    </>
  );
};
const V = new THREE.Vector3();
export const PetaScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
