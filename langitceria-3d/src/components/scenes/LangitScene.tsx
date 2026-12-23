import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { BUSUR, LANGIT_R, PUSAT_BINTANG, Panggung, diBusur } from '../three/panggung';
import { geserJam, jamTampil, kalimatLangit, ketukLangit, kini, langitStore } from '../../store/labStore';
import { LANGIT, gelap, jamBulan, jamMatahari, sudutBulan, sudutMatahari, tampak, type LangitId } from '../../math/langit';

/* Module 1: the sky over one garden, from morning to night. The finger pulls sun or moon along the arc. */

const Z = -1.15;
const LAYAR: Bingkai = { w: 13.2, h: 9.3, at: [0, 2.2, 0.2], iso: [0, 5.2, 13] };
const [RAY, PL, HIT] = [new THREE.Raycaster(), new THREE.Plane(), new THREE.Vector3()];

const Isi: React.FC = () => {
  const s = langitStore.use((x) => x);
  // the hour that is shown runs after the hour that is wanted
  const jam = useRef(s.jam);
  const v = useRef(0);
  const { camera, gl, controls, invalidate } = useThree();
  const ketuk = useRef<Partial<Record<string, number>>>({});
  const nama = useRef<THREE.Group>(null);
  const seret = useRef(false);
  useEffect(() => invalidate(), [s, invalidate]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const o = langitStore.get();
    if (o.main) {
      // a whole day in half a minute
      jam.current += dt * 0.8;
      v.current = 0;
    } else {
      // critically damped; a long way takes at most about three seconds
      const w = seret.current ? 16 : 3.1;
      const x = jam.current - o.jam;
      const a = (v.current + w * x) * dt;
      const e = Math.exp(-w * dt);
      jam.current = o.jam + (x + a) * e;
      v.current = (v.current - w * a) * e;
      if (Math.abs(x) < 0.002) jam.current = o.jam;
    }
    if (o.main || jam.current !== o.jam) invalidate();
    jamTampil(jam.current);
    if (nama.current && s.ketuk) {
      const a = s.ketuk === 'matahari' ? sudutMatahari(jam.current) : sudutBulan(jam.current);
      const [x, y] = diBusur(a);
      if (s.ketuk === 'awan') nama.current.position.set(1.95, 2.95, 0.6);
      else if (s.ketuk === 'bintang') nama.current.position.set(PUSAT_BINTANG[0], PUSAT_BINTANG[1] - 0.6, 0.6);
      else nama.current.position.set(x, y - 1.2, 0.8);
    }
  }, -3);
  const tekan = (id: LangitId, e: ThreeEvent<PointerEvent>) => {
    if (!tampak(jam.current).includes(id) || (id === 'awan' && gelap(jam.current) > 0.5)) return;
    e.stopPropagation();
    const no = e.nativeEvent.pointerId;
    const [x0, y0] = [e.nativeEvent.clientX, e.nativeEvent.clientY];
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== no || (id !== 'matahari' && id !== 'bulan')) return;
      if (!seret.current && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 9) return;
      seret.current = true;
      const r = gl.domElement.getBoundingClientRect();
      RAY.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
      PL.set(new THREE.Vector3(0, 0, 1), -(Z + BUSUR.z + 0.3));
      if (!RAY.ray.intersectPlane(PL, HIT)) return;
      let a = Math.atan2(HIT.y - BUSUR.y, -HIT.x);
      if (a < -Math.PI / 2) a += Math.PI * 2;
      // pulled below the horizon, the other light takes over
      a = Math.min(Math.PI + 0.1, Math.max(-0.06, a));
      geserJam(id === 'matahari' ? jamMatahari(a) : jamBulan(a));
    };
    const selesai = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', selesai);
      window.removeEventListener('pointercancel', selesai);
      if (ctl) ctl.enabled = true;
      if (!seret.current && ev.type === 'pointerup') {
        ketuk.current[id] = performance.now();
        ketukLangit(id);
      }
      seret.current = false;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', selesai);
    window.addEventListener('pointercancel', selesai);
  };
  const terlihat = s.ketuk && tampak(kini.jam).includes(s.ketuk) ? s.ketuk : null;
  return (
    <>
      <Kertas w={12.2} d={7.4} z={-0.35} />
      <group position={[0, 0.04, Z]}>
        <Panggung jam={jam} bentuk={s.bentuk} ketuk={ketuk} onTekan={tekan}>
          <group position={[0, BUSUR.y, BUSUR.z]}>
            <group ref={nama}>
              {terlihat && <Tanda at={[0, 0, 0]} kuat>{LANGIT[terlihat].nama}</Tanda>}
              <Kilau at={[0, terlihat === 'awan' ? -1.2 : terlihat === 'bintang' ? 0.6 : 1.2, 0]} no={s.no} r={1.35} s={0.16} />
            </group>
          </group>
          <Tanda at={[-LANGIT_R + 0.1, 0.0, -0.9]} kecil>Timur</Tanda>
          <Tanda at={[LANGIT_R - 0.1, 0.0, -0.9]} kecil>Barat</Tanda>
        </Panggung>
      </group>
      <Papan z={4.7} w={11.6} {...kalimatLangit(s)} />
      <Hidupkan />
    </>
  );
};
export const LangitScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
