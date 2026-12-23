import React, { useRef } from 'react';
import type * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda } from '../three/kertas';
import { sinar } from '../three/alat';
import { KELAS_DX, KELAS_DZ, KELAS_Y, Mainan, MejaKelas, NAMPAN_Y, Nampan, RAK_DX, RAK_Y, Rak } from '../three/mainan';
import { Benda, Magnet, useBawa } from '../three/bawa';
import type { V3 } from '../three/model';
import { BENDA, SEL, SEMUA_BENDA, relasi, type BendaId, type Sel, type TempatId } from '../../math/posisi';
import { kalimat2, ketukBenda2, ketukSel2, taruh2, useRel } from '../../store/labStore';

/* Modul 2: a shelf and a class table. The toy with the yellow pin is the reference; move the pin and every sentence changes. */

const BINGKAI: Record<TempatId, Bingkai> = {
  rak: { w: 12.6, h: 10.4, at: [0, 1.5, 0.2], iso: [0, 0.6, 1], samping: { w: 13.6, at: [0, 1.8, 0] } },
  meja: { w: 12.6, h: 10, at: [0, 0.7, 0], iso: [0, 0.83, 1], samping: { w: 13.6, at: [0, 1.4, 0] } },
};
const RAK_Z = -2.75;
const KELAS_Z = -2.45;
const titik = (t: TempatId, s: Sel): V3 => (t === 'rak' ? [s.x * RAK_DX, RAK_Y[s.y] + 0.04, RAK_Z + 0.05] : [s.x * KELAS_DX, KELAS_Y + 0.02, KELAS_Z + s.z * KELAS_DZ]);
const rumah = (i: number): V3 => [(i - 2) * 2.05, NAMPAN_Y, 1.95];

/** Yellow map pin that hovers above the reference, and a ring of light around its foot. */
const Pin: React.FC<{ p: V3; /** in front of the shelf, not through its boards */ maju: number }> = ({ p, maju }) => {
  const g = useRef<THREE.Group>(null);
  const st = useRef({ x: p[0], y: p[1], z: p[2], t: 0 });
  const invalidate = useThree((s) => s.invalidate);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    const o = st.current;
    const k = 1 - Math.exp(-dt * 9);
    const d = Math.abs(p[0] - o.x) + Math.abs(p[1] - o.y) + Math.abs(p[2] - o.z);
    if (d > 0.01) o.t = 0;
    o.x += (p[0] - o.x) * k;
    o.y += (p[1] - o.y) * k;
    o.z += (p[2] - o.z) * k;
    o.t += dt;
    g.current!.position.set(o.x, o.y, o.z);
    const pin = g.current!.children[0];
    pin.position.z = maju;
    pin.position.x = maju ? -0.72 : 0;
    pin.position.y = (maju ? 1.3 : 1.62) + Math.min(1, d) * 0.5 + Math.exp(-o.t * 3) * Math.abs(Math.sin(o.t * 7)) * 0.4;
    if (d > 0.002 || o.t < 1.8) invalidate();
  });
  return (
    <group ref={g} position={p}>
      <group>
        <mesh position={[0, 0.62, 0]} castShadow><sphereGeometry args={[0.24, 28, 20]} /><meshStandardMaterial color="#f7bd1f" roughness={0.35} emissive="#f7a800" emissiveIntensity={0.25} /></mesh>
        <mesh position={[0, 0.27, 0]} rotation={[Math.PI, 0, 0]} castShadow><coneGeometry args={[0.19, 0.5, 28]} /><meshStandardMaterial color="#f7bd1f" roughness={0.35} emissive="#f7a800" emissiveIntensity={0.25} /></mesh>
        <mesh position={[0, 0.64, 0.2]}><sphereGeometry args={[0.1, 20, 14]} /><meshStandardMaterial color="#ffffff" roughness={0.4} /></mesh>
      </group>
      <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} material={sinar('#ffc21a', 1.25)}><torusGeometry args={[0.82, 0.055, 12, 60]} /></mesh>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={sinar('#ffd65c', 1, 0.5)}><circleGeometry args={[0.8, 48]} /></mesh>
    </group>
  );
};

const Isi: React.FC<{ t: TempatId }> = ({ t }) => {
  const s = useRel((v) => v);
  const di = s.taruh[t];
  const pin = s.pin[t];
  const ids = Object.keys(SEL[t]);
  const b = useBawa(ids.map((id) => ({ id, p: titik(t, SEL[t][id]) })), [0, 1.2, 0], (id) => ketukBenda2(t, id as BendaId), (id, ke) => taruh2(t, id as BendaId, ke));
  const ks = kalimat2(s, t);
  return (
    <>
      <Kertas z={-2.55} w={12.2} d={6.5} />
      <Papan z={5.8} w={11.8} judul={pin ? `Benda acuan: ${BENDA[pin].nama.toLowerCase()}` : 'Letakkan mainan dari nampan.'} baris={ks.map((k) => k.teks)} />
      <group position={[0, 0.04, t === 'rak' ? RAK_Z : KELAS_Z]}>{t === 'rak' ? <Rak /> : <MejaKelas />}</group>
      <group position={[0, 0, 1.95]}><Nampan n={5} dx={2.05} /></group>
      {ids.map((id) => {
        const isi = SEMUA_BENDA.some((x) => di[x] === id);
        return <Magnet key={id} p={titik(t, SEL[t][id])} ajak={s.pilih !== null} terang={b.dekat === id} isi={isi} r={0.72} warna="#5b8fce" onKetuk={() => ketukSel2(t, id)} />;
      })}
      {SEMUA_BENDA.map((id, i) => {
        const p = di[id] ? titik(t, SEL[t][di[id]!]) : null;
        const kata = p && pin && id !== pin && di[pin] ? relasi(SEL[t][di[id]!], SEL[t][di[pin]!]).join(' ') : null;
        return (
          <React.Fragment key={id}>
            <Benda id={id} ke={p ?? rumah(i)} b={b} pilih={s.pilih === id} lewat={(q, r) => (t === 'rak' && (q.z < -2 || r.z < -2) ? [(q.x + r.x) / 2, Math.max(q.y, r.y) + 0.8, q.z < -2 && r.z < -2 ? 0.6 : 0.4] : null)}>
              <Mainan id={id} />
            </Benda>
            {p && <Tanda at={t === 'rak' ? [p[0], p[1] - 0.12, p[2] + 0.95] : [p[0] + 1.12, p[1] + 0.3, p[2] + 0.35]} kuat={id === pin} warna={id === pin ? '#a86400' : undefined}>{id === pin ? 'acuan' : (kata ?? BENDA[id].pendek)}</Tanda>}
          </React.Fragment>
        );
      })}
      {pin && di[pin] && <Pin p={titik(t, SEL[t][di[pin]!])} maju={t === 'rak' ? 1.02 : 0} />}
    </>
  );
};
export const RakScene: React.FC = () => <Ruang bingkai={BINGKAI.rak}><Isi t="rak" /></Ruang>;
export const KelasScene: React.FC = () => <Ruang bingkai={BINGKAI.meja}><Isi t="meja" /></Ruang>;
