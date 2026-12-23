import React, { useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan } from '../three/kertas';
import { Jam, JamAngka, MUKA_R, type Waktuku } from '../three/waktu';
import { Desa } from '../three/desa';
import { Kegiatan } from '../three/kegiatan';
import { digital, jarum, sedang, selisihMenit } from '../../math/jam';
import { detak } from '../../math/sfx';
import { berhentiJam, jamStore, kalimatJam, kalimatTulis, lepasJam, seretJam, soal, tulisan, useJam, useTulis } from '../../store/labStore';

/* Modul 3: one big clock, the sky that belongs to it, and the time in digits. */

const bingkai: Bingkai = { w: 15.4, h: 10.1, at: [0, 2.45, 0], iso: [0, 0.48, 1], samping: { w: 12.4, at: [0, 2.6, 0] } };
const JAM: [number, number, number] = [-3.35, 0, -1.7];
const DESA: [number, number, number] = [3.75, 0, -1.3];

/** Follows the time of the lab: the short way for the finger, forwards through the day for a jump. */
function useIkut(ke: number, jalan?: (t: Waktuku, dt: number) => void): Waktuku {
  const t = useRef(ke);
  const invalidate = useThree((s) => s.invalidate);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    if (jalan) return jalan(t, dt);
    let d = (((ke - t.current) % 1440) + 1440) % 1440;
    if (d > 1440 - 65) d -= 1440;
    if (d < 0.02 && d > -0.02) return void (t.current = ke);
    const v = THREE.MathUtils.clamp(d * (1 - Math.exp(-dt * 9)), -620 * dt, 620 * dt);
    t.current += v;
    invalidate();
  });
  return t;
}
type Jarum = 'pendek' | 'panjang';
/** Finger on the face: takes the nearest hand along. */
const Sentuh: React.FC<{ onPegang: (j: Jarum | null) => void }> = ({ onPegang }) => {
  const m = useRef<THREE.Mesh>(null);
  const { camera, gl, controls } = useThree();
  const sudut = (ev: PointerEvent) => {
    const r = gl.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
    const o = m.current!;
    const bidang = new THREE.Plane().setFromNormalAndCoplanarPoint(o.getWorldDirection(new THREE.Vector3()), o.getWorldPosition(new THREE.Vector3()));
    const p = ray.ray.intersectPlane(bidang, new THREE.Vector3());
    if (!p) return null;
    o.worldToLocal(p);
    return { a: ((Math.atan2(p.x, p.y) * 180) / Math.PI + 360) % 360, r: Math.hypot(p.x, p.y) };
  };
  return (
    <mesh
      ref={m}
      position={[0, 0, 0.34]}
      onPointerOver={() => (document.body.style.cursor = 'grab')}
      onPointerOut={() => (document.body.style.cursor = '')}
      onPointerDown={(e) => {
        e.stopPropagation();
        const s = sudut(e.nativeEvent);
        if (!s) return;
        berhentiJam();
        const no = e.nativeEvent.pointerId;
        const j = jarum(jamStore.get().t);
        const beda = (a: number) => Math.abs(((s.a - a + 540) % 360) - 180);
        // near the edge only the long hand reaches
        const pilih: Jarum = beda(j.pendek) + (s.r > 1.62 ? 60 : 0) < beda(j.panjang) + (s.r < 1.62 ? 8 : 0) ? 'pendek' : 'panjang';
        let t = jamStore.get().t;
        let gerak = false;
        onPegang(pilih);
        const ctl = controls as unknown as { enabled: boolean } | null;
        if (ctl) ctl.enabled = false;
        const move = (ev: PointerEvent) => {
          if (ev.pointerId !== no) return;
          if (!gerak && Math.hypot(ev.clientX - e.nativeEvent.clientX, ev.clientY - e.nativeEvent.clientY) < 5) return;
          gerak = true;
          const q = sudut(ev);
          if (!q || q.r < 0.18) return;
          if (pilih === 'panjang') t += selisihMenit(((t % 60) + 60) % 60, q.a / 6);
          else {
            const kini = (((t / 60) % 12) + 12) % 12;
            t += ((((q.a / 30 - kini) % 12) + 18) % 12) * 60 - 360;
          }
          const lama = jamStore.get().t;
          seretJam(t);
          if (jamStore.get().t !== lama) detak();
        };
        const selesai = (ev: PointerEvent) => {
          if (ev.pointerId !== no) return;
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', selesai);
          window.removeEventListener('pointercancel', selesai);
          if (ctl) ctl.enabled = true;
          onPegang(null);
          if (gerak) lepasJam();
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', selesai);
        window.addEventListener('pointercancel', selesai);
      }}
    >
      <circleGeometry args={[MUKA_R + 0.35, 40]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>
  );
};
const Panggung: React.FC<{ t: Waktuku; menit: boolean; antara: number | null; isi: string; hijau?: boolean; kegiatan: number; pegang?: Jarum | null; children?: React.ReactNode }> = ({ t, menit, antara, isi, hijau, kegiatan, pegang, children }) => (
  <>
    <Kertas z={-0.5} w={15.6} d={10.4} />
    <group position={JAM} rotation={[-0.09, 0, 0]}><Jam t={t} menit={menit} antara={antara} pegang={pegang}>{children}</Jam></group>
    <group position={[JAM[0], 0.04, 2.75]}><JamAngka isi={isi} nyala={hijau ? 'hijau' : 'biasa'} /></group>
    <group position={DESA} scale={1.08}><Desa t={t} /></group>
    <group position={[DESA[0], 0.04, 2.55]} scale={1.05}><Sedang t={kegiatan} /></group>
  </>
);
/** What the child is doing now; it pops up when it changes. */
const Sedang: React.FC<{ t: number }> = ({ t }) => {
  const id = sedang(t);
  const g = useRef<THREE.Group>(null);
  const st = useRef({ id, k: 1 });
  const invalidate = useThree((s) => s.invalidate);
  useFrame((_, raw) => {
    const o = st.current;
    if (o.id !== id) Object.assign(o, { id, k: 0 });
    if (o.k >= 1) return;
    o.k = Math.min(1, o.k + Math.min(raw, 0.04) / 0.45);
    const u = o.k - 1;
    g.current!.scale.setScalar(1 + 2.4 * u ** 3 + 1.4 * u ** 2);
    invalidate();
  });
  return <group ref={g}><Kegiatan id={id} /></group>;
};
const IsiPutar: React.FC = () => {
  const s = useJam((v) => v);
  const [pegang, setPegang] = useState<Jarum | null>(null);
  const invalidate = useThree((v) => v.invalidate);
  const jalan = useRef(0);
  const t = useIkut(
    s.t,
    s.main
      ? (r, dt) => {
          // one whole day in sixteen seconds
          r.current += dt * 90;
          jalan.current += dt * 90;
          const v = Math.floor(r.current / 10) * 10;
          if (((v % 1440) + 1440) % 1440 !== jamStore.get().t) {
            jamStore.set({ t: ((v % 1440) + 1440) % 1440 });
            if (v % 60 === 0) detak();
          }
          if (jalan.current >= 1440) {
            jalan.current = 0;
            berhentiJam();
          }
          invalidate();
        }
      : undefined,
  );
  if (!s.main) jalan.current = 0;
  return (
    <>
      <Panggung t={t} menit={s.langkah === 5} antara={s.t % 60 && !s.main ? s.t - (s.t % 60) : null} isi={digital(s.t)} kegiatan={s.t} pegang={pegang}>
        <Sentuh onPegang={setPegang} />
      </Panggung>
      <Papan z={5.85} w={12.4} judul={kalimatJam(s).judul} />
    </>
  );
};
export const PutarScene: React.FC = () => <Ruang bingkai={bingkai}><IsiPutar /></Ruang>;

const IsiTulis: React.FC = () => {
  const s = useTulis((v) => v);
  const ke = soal(s);
  const t = useIkut(ke);
  return (
    <>
      <Panggung t={t} menit={false} antara={ke % 60 && s.cek !== 'belum' ? ke - (ke % 60) : null} isi={tulisan(s)} hijau={s.cek === 'cocok'} kegiatan={ke} />
      <Papan z={5.85} w={12.4} judul={kalimatTulis(s).judul} />
    </>
  );
};
export const TulisScene: React.FC = () => <Ruang bingkai={bingkai}><IsiTulis /></Ruang>;
