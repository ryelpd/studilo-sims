import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Tanda, ketukan } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { Diam, sinar } from '../three/alat';
import { Cetak, HURUF, Sentuh, tulis, useJam } from '../three/adegan';
import { kotak, part, silinder, type Geo } from '../three/model';
import { kakiStasiun, lensa } from '../three/alatlab';
import { Pasien, titikBaru, type Titik } from '../three/pasienDarah';
import { Pipa, Sediaan } from '../three/pembuluhHidup';
import type { Detak } from '../three/jantungHidup';
import { LAMA_TENSI, kalimatKlinik, klinikStore, pakaiAlat } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { GANGGUAN, SEHAT, sebutTensi, venaKaki, type AlatId } from '../../math/darah';
import { Kalimat, useDetak } from './bersama';

/* Module 3: a patient with a cuff, the digital meter that belongs to it, and the round lens for blood and vessels. */

const STASIUN: [number, number, number] = [3.75, 3.05, -0.2];
const R = 2.02;
const UKUR: [number, number, number] = [-0.62, 0.06, 1.35];
const PASIEN: [number, number, number] = [-4.25, 0.05, -0.35];
const K = 2.85;
const [LW, LH] = [1.86, 1.34];
const alatUkur = (): Geo => [part(kotak(2.3, 1.95, 0.5, 0.2), '#f3f6fa', { p: [0, 0, 0] }), part(kotak(LW + 0.14, LH + 0.14, 0.06, 0.05), '#26477d', { p: [0, 0.18, 0.24] }), part(silinder(0.17, 0.17, 0.12, 32), '#3f7fd0', { p: [0, -0.73, 0.25], r: [Math.PI / 2, 0, 0] }), ...[-1, 1].map((k) => part(silinder(0.1, 0.1, 0.1, 24), '#c7d0dc', { p: [k * 0.55, -0.73, 0.24], r: [Math.PI / 2, 0, 0] })), part(silinder(0.09, 0.09, 0.3, 20), '#5f6875', { p: [-1.18, 0.1, -0.05], r: [0, 0, Math.PI / 2] })];
/** The digital meter: the pressure climbs while the cuff fills, then the numbers appear. */
const Tensimeter: React.FC<{ pompa: React.RefObject<number> }> = ({ pompa }) => {
  const s = klinikStore.use((q) => q);
  const g = GANGGUAN[s.kasus];
  const [naik, setNaik] = useState(0);
  useEffect(() => {
    if (!s.ukur) return;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const u = Math.min(1, (performance.now() - t0) / (LAMA_TENSI * 1000));
      const p = u < 0.55 ? u / 0.55 : 1 - ((u - 0.55) / 0.45) * 0.75;
      pompa.current = p;
      setNaik(Math.round(p * (g.tensi[0] + 28)));
    }, 80);
    return () => { clearInterval(id); pompa.current = 0; };
  }, [s.ukur, g, pompa]);
  const nyala = s.alat === 'tensi' || s.dipakai.includes('tensi');
  const [a, b] = s.banding && s.alat === 'tensi' ? SEHAT.tensi : g.tensi;
  const nadi = s.banding && s.alat === 'tensi' ? SEHAT.nadi : g.nadi;
  return (
    <group position={UKUR}>
      <group position={[0, 1.02, 0]} rotation={[-0.2, 0.12, 0]}>
        <Diam n="kl-ukur" b={alatUkur} />
        <Cetak w={LW} h={LH} position={[0, 0.18, 0.275]} deps={[nyala, s.ukur, naik, a, b, nadi]} gambar={(c, W, H, P) => {
          c.fillStyle = nyala ? '#e6f2ea' : '#cfd8d3';
          c.fillRect(0, 0, W, H);
          const teks = (t: string, x: number, y: number, px: number, rata: CanvasTextAlign = 'left', w = '#1c2b26') => tulis(c, t, x * P, y * P, px * P, W * 0.9, w, rata, HURUF.biasa);
          if (!nyala) { teks('Tensimeter', LW / 2, 0.5, 0.25, 'center', '#54635c'); return teks('Ketuk untuk mengukur', LW / 2, 0.86, 0.165, 'center', '#54635c'); }
          if (s.ukur) { teks(String(naik), LW / 2, 0.56, 0.66, 'center'); return teks('Mengukur…', LW / 2, 1.1, 0.2, 'center', '#3d4d46'); }
          teks('SYS', 0.1, 0.3, 0.17, 'left', '#3d4d46'); teks(String(a), LW - 0.5, 0.3, 0.5, 'right');
          teks('DIA', 0.1, 0.74, 0.17, 'left', '#3d4d46'); teks(String(b), LW - 0.5, 0.74, 0.5, 'right');
          teks('mmHg', LW - 0.07, 0.86, 0.135, 'right', '#3d4d46');
          teks(`Nadi ${nadi}`, 0.1, 1.16, 0.19, 'left', '#3d4d46'); teks(sebutTensi([a, b]), LW - 0.1, 1.16, 0.23, 'right', '#26477d');
        }} />
      </group>
      <Sentuh w={2.4} h={2.1} d={0.7} position={[0, 1.05, 0.1]} {...ketukan(() => pakaiAlat('tensi'))} />
    </group>
  );
};
/** Rubber tube between the meter and the cuff. */
const Selang: React.FC<{ titik: Titik; kunci: string }> = ({ titik, kunci }) => {
  const [g, setG] = useState<THREE.TubeGeometry | null>(null);
  const n = useRef(0);
  useEffect(() => { n.current = 0; }, [kunci]);
  useEffect(() => () => g?.dispose(), [g]);
  useFrame(() => {
    if (++n.current !== 4) return;
    const a = titik.tensi;
    const b = new THREE.Vector3(UKUR[0] - 1.28, UKUR[1] + 1.12, UKUR[2] - 0.05);
    setG(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a.clone(), new THREE.Vector3(a.x + 0.3, a.y - 0.35, a.z + 0.3), new THREE.Vector3((a.x + b.x) / 2 + 0.1, Math.min(a.y, b.y) - 0.1, b.z + 0.1), new THREE.Vector3(b.x - 0.3, b.y - 0.02, b.z), b]), 50, 0.05, 12));
  });
  return g && <mesh geometry={g} castShadow raycast={() => null}><meshPhysicalMaterial color="#5f6875" roughness={0.5} clearcoat={0.3} /></mesh>;
};
const [A, B, D, Y] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
const garis = new THREE.CylinderGeometry(0.016, 0.016, 1, 8);
/** A small ring on the body and two lines to the station: this place, enlarged. */
const Sorotan: React.FC<{ titik: Titik; alat: AlatId; label: boolean; nama: string }> = ({ titik, alat, label, nama }) => {
  const [c, l] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(() => {
    A.copy(titik[alat]);
    A.z += 0.16;
    c.current!.position.copy(A);
    l.current!.children.forEach((o, i) => {
      const k = i ? -1 : 1;
      B.set(STASIUN[0] - R * 0.62, STASIUN[1] + k * R * 0.78, STASIUN[2]);
      D.copy(A); D.y += k * 0.3;
      B.sub(D);
      o.position.copy(D).addScaledVector(B, 0.5);
      o.scale.set(1, B.length(), 1);
      o.quaternion.setFromUnitVectors(Y, B.normalize());
    });
  });
  return (
    <>
      <group ref={c}><mesh><torusGeometry args={[0.33, 0.035, 12, 48]} /><meshStandardMaterial color="#26477d" roughness={0.4} /></mesh>{label && <Tanda at={[0, -0.52, 0.05]} kecil>{nama}</Tanda>}</group>
      <group ref={l}>{[0, 1].map((i) => <mesh key={i} geometry={garis} material={sinar('#26477d', 1, 0.5)} raycast={() => null} />)}</group>
    </>
  );
};
const Stasiun: React.FC<{ detak: Detak }> = ({ detak }) => {
  const s = klinikStore.use((q) => q);
  const label = useUi((q) => q.label);
  const isi = useRef<THREE.Group>(null);
  const muncul = useRef(1);
  const g = GANGGUAN[s.kasus];
  const sakit = !s.banding;
  const kunci = `${s.kasus}-${s.alat}`;
  useEffect(() => { muncul.current = 0; }, [kunci]);
  useFrame((_, dt) => { muncul.current = Math.min(1, muncul.current + Math.min(dt, 0.05) * 3); isi.current?.scale.setScalar(0.7 + 0.3 * (1 - (1 - muncul.current) ** 3)); });
  const vena = venaKaki(s.kasus);
  const khas = sakit && (s.kasus === 'hipertensi' || s.kasus === 'hipotensi') ? s.kasus : 'sehat';
  const sys = sakit ? g.tensi[0] : SEHAT.tensi[0];
  // the plaque grows and shrinks while patient and healthy are compared
  const plak = useRef(g.plak);
  useFrame((_, dt) => void (plak.current += ((sakit ? g.plak : 0) - plak.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 3))));
  return (
    <>
      <group position={[STASIUN[0], 0.04, STASIUN[2] - 0.35]}><Diam n="st-kaki2" b={() => kakiStasiun(4.2, STASIUN[1] - R)} /></group>
      <group position={STASIUN}>
        <Diam n="st-lensa" b={() => lensa(R)} />
        <mesh position={[0, 0, -0.78]} receiveShadow><circleGeometry args={[R - 0.02, 72]} /><meshStandardMaterial color={!s.alat ? '#ffffff' : s.banding ? '#eef8f0' : '#fff6f1'} roughness={0.95} /></mesh>
        {s.alat && (
          <group ref={isi}>
            {s.alat === 'darah' ? <Sediaan key={s.kasus} R={R - 0.12} sel={() => (sakit ? g.sel : 1)} />
              : s.alat === 'tensi' ? <group scale={0.82} position={[0, 0, 0.1]}><Pipa key={khas} p="arteri" k={khas} detak={detak} tekanan={Math.min(1, Math.max(0.25, (sys - 60) / 90))} /></group>
              : <group scale={0.82} position={[0, 0, 0.1]}>{vena ? <Pipa key={`v${sakit}`} p="vena" k={sakit ? 'varises' : 'sehat'} detak={detak} /> : <Pipa key={`${s.kasus}${khas}`} p="arteri" k={khas} detak={detak} sel={sakit ? g.sel : 1} laju={khas === 'hipotensi' ? 0.6 : 1} sumbat={g.plak ? () => plak.current : undefined} />}</group>}
          </group>
        )}
        {s.alat ? label && <Tanda at={[0, R + 0.3, 0]} kuat>{s.banding ? 'Yang sehat' : s.alat === 'darah' ? `Darah ${g.pasien}` : s.alat === 'tensi' ? 'Dorongan pada dinding arteri' : vena ? `Vena kaki ${g.pasien}` : `Arteri ${g.pasien}`}</Tanda> : <Tanda at={[0, 0, 0]}>Pilih alat untuk memeriksa</Tanda>}
        {label && s.alat === 'darah' && <><Tanda at={[-1.05, -R + 0.12, 0.3]} kecil warna="#c2302b">● Sel darah merah</Tanda><Tanda at={[1.0, -R + 0.12, 0.3]} kecil warna="#6a4a9c">● Sel darah putih</Tanda></>}
        {label && s.alat === 'pembuluh' && g.plak > 0 && sakit && <Tanda at={[0.3, -0.95, 0.4]} kecil warna="#8a6200">{`Plak menutup ${Math.round(g.plak * 100)}%`}</Tanda>}
        {label && s.alat === 'pembuluh' && vena && <Tanda at={[0.3, -1.12, 0.4]} kecil>{sakit ? 'Katup lemah, vena melebar' : 'Katup menutup rapat'}</Tanda>}
        <Kilau at={[0, 0, 1]} no={s.no} r={2.4} s={0.2} />
      </group>
    </>
  );
};
const TEMPAT = (a: AlatId, vena: boolean) => (a === 'tensi' ? 'Lengan atas' : a === 'darah' ? 'Setetes darah' : vena ? 'Betis' : 'Dada');
const Isi: React.FC = () => {
  const s = klinikStore.use((q) => q);
  const label = useUi((q) => q.label);
  const jam = useJam();
  const g = GANGGUAN[s.kasus];
  const detak = useDetak(() => (klinikStore.get().banding ? SEHAT.nadi : GANGGUAN[klinikStore.get().kasus].nadi));
  const titik = useMemo(titikBaru, []);
  const pompa = useRef(0);
  return (
    <>
      <Hidupkan />
      <Kertas x={-2.6} z={0.1} w={7.4} d={5.2} pita="sudut" />
      <Kertas x={3.85} z={-0.1} w={4.6} d={4.9} pita="sudut" />
      <group position={PASIEN} rotation={[0, 0.24, 0]} scale={K}><Pasien key={s.kasus} id={s.kasus} jam={jam} pompa={() => pompa.current} titik={titik} /></group>
      <Tanda at={[PASIEN[0] + 0.2, 5.5, 0]}>{`${g.pasien}, ${g.umur} tahun`}</Tanda>
      <Tensimeter pompa={pompa} />
      <Selang titik={titik} kunci={s.kasus} />
      {s.alat && <Sorotan titik={titik} alat={s.alat} label={label} nama={TEMPAT(s.alat, venaKaki(s.kasus))} />}
      <Stasiun detak={detak} />
      <Kalimat judul={kalimatKlinik(s)} />
    </>
  );
};
const LAYAR: Bingkai = { w: 13.0, h: 9.4, at: [0.0, 2.85, 0.6], iso: [0, 3.75, 13] };
export const KlinikScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
