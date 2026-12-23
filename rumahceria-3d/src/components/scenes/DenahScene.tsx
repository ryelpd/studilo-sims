import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan } from '../three/kertas';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Sentuh, useJam } from '../three/adegan';
import { Cincin } from '../three/hidup';
import { STEMPEL_M } from '../three/peta';
import { kotak, part, type Geo, type V3 } from '../three/model';
import { Benda, useBawa } from '../three/bawa';
import { denahStore, kalimatDenah, ketukTempel, pilihStempel, pindahkan, tambahGaris, tempelkan } from '../../store/labStore';
import { DENAH_D, DENAH_W, STEMPEL, diKertas, tambahTitik, type StempelId, type Titik } from '../../math/rumah';
import { lukisDenah } from './lukis';

/* Module 4: a big sheet of paper. Brushes paint on it, small models are put on it. */

const PZ = -1.15;
const BAKI_Z = 3.0;
const BINGKAI: Bingkai = { w: 13.6, h: 9.9, at: [0, 0.2, 0.35], iso: [0, 10, 10.5] };
const BESAR: Bingkai = { w: 13.2, h: 8.3, at: [0, 0.3, -0.1], iso: [0, 9.6, 10.5] };
const P = 150;

const Isi: React.FC = () => {
  const jam = useJam();
  const s = denahStore.use((v) => v);
  const { camera, gl, controls, invalidate } = useThree();
  /* ---------- the painted layer */
  const hidup = useRef<{ kuas: typeof s.kuas; t: Titik[] } | null>(null);
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [DENAH_W * P, DENAH_D * P];
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  const lukis = () => {
    const c = tex.image as HTMLCanvasElement;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    const h = hidup.current;
    lukisDenah(g, [...denahStore.get().garis, ...(h?.kuas && h.t.length > 1 ? [{ kuas: h.kuas, t: h.t }] : [])], P);
    tex.needsUpdate = true;
    invalidate();
  };
  useEffect(lukis, [s.garis]); // eslint-disable-line
  const gores = (e: { stopPropagation: () => void; nativeEvent: PointerEvent }) => {
    const { kuas } = denahStore.get();
    if (!kuas || hidup.current) return;
    e.stopPropagation();
    const no = e.nativeEvent.pointerId;
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    const [ray, bidang] = [new THREE.Raycaster(), new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.05)];
    const titik = (ev: PointerEvent): Titik | null => {
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
      const q = ray.ray.intersectPlane(bidang, new THREE.Vector3());
      return q && [Math.round(THREE.MathUtils.clamp(q.x, -DENAH_W / 2, DENAH_W / 2) * 100) / 100, Math.round(THREE.MathUtils.clamp(q.z - PZ, -DENAH_D / 2, DENAH_D / 2) * 100) / 100];
    };
    hidup.current = { kuas, t: [titik(e.nativeEvent) ?? [0, 0]] };
    const geser = (ev: PointerEvent) => {
      const q = ev.pointerId === no && titik(ev);
      if (!q || !hidup.current) return;
      hidup.current.t = tambahTitik(hidup.current.t, q);
      lukis();
    };
    const lepas = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      window.removeEventListener('pointermove', geser);
      window.removeEventListener('pointerup', lepas);
      window.removeEventListener('pointercancel', lepas);
      if (ctl) ctl.enabled = true;
      const h = hidup.current!;
      hidup.current = null;
      // a single tap leaves a short dab
      const t: Titik[] = h.t.length > 1 ? h.t : [h.t[0], [h.t[0][0] + 0.12, h.t[0][1]]];
      if (ev.type === 'pointerup') tambahGaris(kuas, t);
      else lukis();
    };
    window.addEventListener('pointermove', geser);
    window.addEventListener('pointerup', lepas);
    window.addEventListener('pointercancel', lepas);
  };
  /* ---------- stickers */
  const [baru, setBaru] = useState(0);
  const baki: StempelId[] = ['sekolah', 'tetangga', 'taman', 'toko', s.ibadah, 'pohon', 'bunga'];
  const bawa = useBawa([], [0, 0.1, 0], (id) => (id[0] === 'b' ? pilihStempel(id.slice(2) as StempelId) : ketukTempel(+id.slice(2))), (id, _ke, p) => {
    const q: Titik = [p.x, p.z - PZ];
    if (id[0] === 't') return pindahkan(+id.slice(2), q);
    if (diKertas(q)) tempelkan(id.slice(2) as StempelId, q);
    setBaru((n) => n + 1);
  }, 52, 0.05);
  const ketukKertas = (e: { point: THREE.Vector3 }) => {
    const v = denahStore.get();
    const q: Titik = [e.point.x, e.point.z - PZ];
    if (v.stempel) tempelkan(v.stempel, q);
    else if (v.pilih !== null) pindahkan(v.pilih, q);
  };
  const bebas = !s.kuas && !s.presentasi;
  const akhir = s.tempel[s.tempel.length - 1];
  const k = kalimatDenah(s);
  return (
    <>
      <Hidupkan />
      <Kertas x={0} z={PZ} w={DENAH_W + 0.5} d={DENAH_D + 0.5} />
      <mesh position={[0, 0.052, PZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[DENAH_W, DENAH_D]} />
        <meshStandardMaterial map={tex} transparent roughness={0.95} envMapIntensity={0.55} depthWrite={false} polygonOffset polygonOffsetFactor={-3} />
      </mesh>
      <Sentuh w={DENAH_W + 0.4} h={0.02} d={DENAH_D + 0.4} position={[0, 0.05, PZ]} onPointerDown={gores} {...(s.kuas ? {} : ketukan(ketukKertas))} />
      <group position={[0, 0.05, PZ]}>
        {s.tempel.map((t) => {
          const kini = s.pilih === t.no;
          return (
            <React.Fragment key={t.no}>
              {kini && <Cincin at={[t.p[0], 0.02, t.p[1]]} r={[0.82, 0.62]} jam={jam} tebal={0.035} />}
              {(s.presentasi || t.id === 'rumahku' || kini) && <Tanda at={[t.p[0], 0.02, t.p[1] + 0.62]} kecil>{STEMPEL[t.id].nama}</Tanda>}
            </React.Fragment>
          );
        })}
        <Kilau at={[akhir.p[0], 0.6, akhir.p[1]]} no={s.no} r={0.7} s={0.09} />
      </group>
      {s.tempel.map((t) => (
        <Benda key={t.no} id={`t-${t.no}`} ke={[t.p[0], 0.055, t.p[1] + PZ]} dari={[t.p[0], 0.8, t.p[1] + PZ]} b={bawa} kaku={!bebas} pilih={s.pilih === t.no} jari={0.62} tinggi={0.42}>
          <Diam n={`st-${t.id}`} b={STEMPEL_M[t.id].b} scale={STEMPEL_M[t.id].s} />
        </Benda>
      ))}
      {!s.presentasi && (
        <>
          <Diam n="baki" b={BAKI} position={[0, 0, BAKI_Z]} />
          {baki.map((id, i) => {
            const x = (i - (baki.length - 1) / 2) * 1.72;
            return (
              <React.Fragment key={`${id}${baru}`}>
                <Benda id={`b-${id}`} ke={[x, 0.12, BAKI_Z - 0.06]} b={bawa} pilih={s.stempel === id} jari={0.72} tinggi={0.42}><Diam n={`st-${id}`} b={STEMPEL_M[id].b} scale={STEMPEL_M[id].s * 0.92} /></Benda>
                {s.stempel === id && <Cincin at={[x, 0.15, BAKI_Z]} r={[0.8, 0.6]} jam={jam} tebal={0.035} />}
              </React.Fragment>
            );
          })}
        </>
      )}
      <Papan z={s.presentasi ? 4.0 : 4.95} w={s.presentasi ? 9.4 : 11} judul={k.judul} sorot={k.sorot} />
    </>
  );
};
const BAKI = (): Geo => [part(kotak(12.4, 0.1, 1.55, 0.05), '#d9a765', { p: [0, 0.05, 0] }), ...([[0, 0.78, 12.5, 0.1], [0, -0.78, 12.5, 0.1]] as const).map(([x, z, w, d]) => part(kotak(w, 0.2, d, 0.04), '#b97f49', { p: [x, 0.1, z] as V3 })), ...[-1, 1].map((k) => part(kotak(0.1, 0.2, 1.6, 0.04), '#b97f49', { p: [k * 6.2, 0.1, 0] }))];
export const DenahScene: React.FC = () => {
  const besar = denahStore.use((s) => s.presentasi);
  return <Ruang bingkai={besar ? BESAR : BINGKAI}><Isi /></Ruang>;
};
