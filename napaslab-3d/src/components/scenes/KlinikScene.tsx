import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Tanda } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { Diam, sinar } from '../three/alat';
import { Sentuh } from '../three/adegan';
import { LUNAK } from '../three/model';
import { Butir, Dudukan, O2, Patung, TAPAK, kakiStasiun, lensa } from '../three/patung';
import { Pasien, type Lensa } from '../three/pasien';
import { TukarGas } from '../three/tukar';
import { JARINGAN, PUTAR, lubang, type Keadaan } from '../three/jaringan';
import { kalimatKlinik, klinikStore, pindai } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { GANGGUAN, TEMPAT, type GangguanId, type TempatId } from '../../math/napas';
import { Kalimat, useNapasLaju } from './bersama';

/* Module 3: the lens opens the patient where the finger holds it; the round station enlarges what is there. */

const S = 0.74;
const BUST: [number, number, number] = [-2.45, TAPAK * S, -0.6];
const STASIUN: [number, number, number] = [3.55, 3.05, -0.2];
const R = 2.02;
const [RL, ZL] = [0.86, 0.75];
/** Places the lens clicks onto, in the space of the bust. */
export const TITIK: Record<TempatId, [number, number]> = { hidung: [-0.95, 7.2], bronkus: [0.3, 4.16], bronkiolus: [-1.28, 3.5], alveolus: [1.66, 2.42] };
const besar = (k: GangguanId) => (GANGGUAN[k].umur < 13 ? 0.88 : 1) * S;
const dunia = (t: TempatId, k = klinikStore.get().kasus): [number, number] => [BUST[0] + TITIK[t][0] * besar(k), BUST[1] + TITIK[t][1] * besar(k)];
const ISTIRAHAT: [number, number] = [BUST[0] + 2.55, BUST[1] + 5.35];
const WARNA: Record<GangguanId, Parameters<typeof Patung>[0]['warna']> = { flu: { hidung: '#ff8f86', faring: '#ff9c86' }, asma: { bronkiolus: '#ff9a94' }, bronkitis: { bronkus: '#ff8a7c', bronkiolus: '#ffa79a' }, pneumonia: { paru: '#f3c9a4' }, tbc: { paru: '#f3d3b8' }, emfisema: { paru: '#8d807b', bronkiolus: '#a08f89' } };
const LANCAR: Partial<Record<Keadaan, number>> = { pneumonia: 0.25, tbc: 0.55, emfisema: 0.4 };
const geserLensa = { x: ISTIRAHAT[0], y: ISTIRAHAT[1], pegang: false };

const Pemindai: React.FC<{ l: Lensa }> = ({ l }) => {
  const g = useRef<THREE.Group>(null);
  const { camera, gl, controls } = useThree();
  const tempat = klinikStore.use((q) => q.tempat);
  const kasus = klinikStore.use((q) => q.kasus);
  useEffect(() => { if (!tempat && !geserLensa.pegang) [geserLensa.x, geserLensa.y] = ISTIRAHAT; }, [kasus, tempat]);
  useFrame((_, dt) => {
    const [x, y] = tempat ? dunia(tempat) : [geserLensa.x, geserLensa.y];
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * (geserLensa.pegang && !tempat ? 24 : 9));
    l.value.x += (x - l.value.x) * k;
    l.value.y += (y - l.value.y) * k;
    g.current!.position.set(l.value.x, l.value.y, ZL);
  });
  const mulai = (e: { stopPropagation: () => void; nativeEvent: PointerEvent }) => {
    e.stopPropagation();
    const no = e.nativeEvent.pointerId;
    const c = controls as unknown as { enabled: boolean } | null;
    if (c) c.enabled = false;
    geserLensa.pegang = true;
    const ray = new THREE.Raycaster();
    const datar = new THREE.Plane(new THREE.Vector3(0, 0, 1), -ZL);
    const q = new THREE.Vector3();
    const gerak = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      const b = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((ev.clientX - b.left) / b.width) * 2 - 1, 1 - ((ev.clientY - b.top) / b.height) * 2), camera);
      if (!ray.ray.intersectPlane(datar, q)) return;
      [geserLensa.x, geserLensa.y] = [q.x, q.y];
      const kini = klinikStore.get().tempat;
      let [t, d]: [TempatId | null, number] = [null, 0.62];
      for (const k of Object.keys(TITIK) as TempatId[]) { const [x, y] = dunia(k); const j = Math.hypot(x - q.x, y - q.y) - (k === kini ? 0.22 : 0); if (j < d) [t, d] = [k, j]; }
      pindai(t);
    };
    const selesai = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      window.removeEventListener('pointermove', gerak);
      window.removeEventListener('pointerup', selesai);
      window.removeEventListener('pointercancel', selesai);
      geserLensa.pegang = false;
      if (c) c.enabled = true;
    };
    window.addEventListener('pointermove', gerak);
    window.addEventListener('pointerup', selesai);
    window.addEventListener('pointercancel', selesai);
    gerak(e.nativeEvent);
  };
  return (
    <>
      <group ref={g}><Diam n="kl-lensa" b={() => lensa(RL)} bayang={false} /><mesh><circleGeometry args={[RL - 0.06, 60]} /><meshPhysicalMaterial color="#bfe0ff" transparent opacity={0.1} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh></group>
      <Sentuh w={7.9} h={7.6} d={0.05} position={[BUST[0] + 0.2, 3.8, ZL + 0.05]} onPointerDown={mulai} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')} />
    </>
  );
};
/** Air that still gets through a tube or a nose. */
const Lewat: React.FC<{ t: TempatId; k: Keadaan; masuk: () => number }> = ({ t, k, masuk }) => {
  const j = useRef(0);
  const sakit = k !== 'sehat';
  useFrame((_, dt) => void (j.current += Math.min(dt, 0.05) * (masuk() > 0.5 ? 1 : -1) * (sakit ? 0.16 : 0.42)));
  const r = t === 'hidung' ? 0.4 : lubang(t as 'bronkus', k) * (sakit ? 0.55 : 0.75);
  return <Butir n={sakit ? 12 : 30} m={sinar(O2, 1.15)} di={(i, o) => {
    const u = (((i * 0.618 + j.current) % 1) + 1) % 1;
    const a = i * 2.4;
    const q = r * Math.sqrt(((i * 0.37) % 1) * 0.9 + 0.05);
    if (t === 'hidung') o.position.set(-3.3 + u * 5.2, -1.2 + u * 1.75 + Math.sin(a) * q * Math.min(1, u * 3 + 0.3), 0.14);
    else o.position.set(Math.cos(a) * q, Math.sin(a) * q, 1.3 - u * 3.2);
    o.scale.setScalar(0.07 * Math.min(1, u * 8, (1 - u) * 8));
  }} />;
};
const Stasiun: React.FC<{ masuk: () => number; v: () => number }> = ({ masuk, v }) => {
  const s = klinikStore.use((q) => q);
  const label = useUi((q) => q.label);
  const isi = useRef<THREE.Group>(null);
  const muncul = useRef(1);
  const g = GANGGUAN[s.kasus];
  const kena = s.tempat === g.tempat;
  const k: Keadaan = kena && !s.banding ? s.kasus : 'sehat';
  const kunci = `${s.tempat}-${k}`;
  useEffect(() => { muncul.current = 0; }, [kunci]);
  useFrame((_, dt) => { muncul.current = Math.min(1, muncul.current + Math.min(dt, 0.05) * 3); const e = 1 - (1 - muncul.current) ** 3; isi.current?.scale.setScalar(0.72 * (0.7 + 0.3 * e)); });
  const t = s.tempat;
  return (
    <>
      <group position={[STASIUN[0], 0.04, STASIUN[2] - 0.35]}><Diam n="st-kaki" b={() => kakiStasiun(4.2, STASIUN[1] - R)} /></group>
      <group position={STASIUN}>
        <Diam n="st-lensa" b={() => lensa(R, false)} />
        <mesh position={[0.2, -0.46, -1.75]} receiveShadow><circleGeometry args={[R - 0.02, 72]} /><meshStandardMaterial color={!t ? '#ffffff' : kena && !s.banding ? '#fff3ec' : '#eef8f0'} roughness={0.95} /></mesh>
        {t && (
          <group ref={isi} position={[t === 'hidung' ? 0.12 : 0, t === 'alveolus' ? -0.28 : 0, 0.05]}>
            {t === 'alveolus' ? <TukarGas key={k} k={k} masuk={masuk} v={v} lancar={LANCAR[k] ?? 1} /> : <group rotation={PUTAR[t]} scale={t === 'hidung' ? 0.86 : 1.15}><Diam key={kunci} n={`jr-${t}-${k}`} b={JARINGAN[t](k)} m={LUNAK} raycast={() => null} /><Lewat key={`l${kunci}`} t={t} k={k} masuk={masuk} /></group>}
          </group>
        )}
        {t ? label && <Tanda at={[0, R + 0.3, 0]} kuat>{`${TEMPAT[t]}${kena ? (s.banding ? ' sehat' : ` ${g.pasien}`) : ''}`}</Tanda> : <Tanda at={[0, 0.1, 0]}>Geser lensa ke tubuh pasien</Tanda>}
        <Kilau at={[0, 0, 1]} no={s.no} r={2.4} s={0.2} />
      </group>
    </>
  );
};
const Isi: React.FC = () => {
  const s = klinikStore.use((q) => q);
  const label = useUi((q) => q.label);
  const l = useMemo<Lensa>(() => ({ value: new THREE.Vector4(ISTIRAHAT[0], ISTIRAHAT[1], ZL, RL - 0.02) }), []);
  const laju = useRef(20);
  laju.current = s.kasus === 'flu' ? 20 : 26;
  const n = useNapasLaju(() => laju.current);
  const g = GANGGUAN[s.kasus];
  return (
    <>
      <Hidupkan />
      <Kertas x={-2.45} z={-0.1} w={7.2} d={4.9} pita="sudut" />
      <Kertas x={3.75} z={-0.1} w={4.6} d={4.9} pita="sudut" />
      <group position={[BUST[0], 0.04, BUST[2]]} scale={S}><Dudukan /></group>
      <group position={BUST} scale={besar(s.kasus)}><Patung gerak={() => n.current.g} kepala={false} warna={WARNA[s.kasus]}><Pasien key={s.kasus} id={s.kasus} gerak={() => n.current.g} lensa={l} /></Patung></group>
      <Pemindai l={l} />
      {label && s.tempat && <Tanda at={[dunia(s.tempat)[0], dunia(s.tempat)[1] - RL - 0.22, ZL]} kecil>{TEMPAT[s.tempat]}</Tanda>}
      <Tanda at={[BUST[0] - 2.1, 5.6, 0.2]}>{`${g.pasien}, ${g.umur} tahun`}</Tanda>
      <Stasiun masuk={() => n.current.masuk} v={() => n.current.v} />
      <Kalimat judul={kalimatKlinik(s)} />
    </>
  );
};
const LAYAR: Bingkai = { w: 12.9, h: 9.4, at: [0.05, 2.85, 0.6], iso: [0, 3.75, 13] };
export const KlinikScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
