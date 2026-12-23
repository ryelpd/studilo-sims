import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas } from '../three/kertas';
import { Hidupkan } from '../three/efek';
import { Diam } from '../three/alat';
import { Cetak, HURUF, tulis, useJam } from '../three/adegan';
import { batang, kotak, part, type Geo } from '../three/model';
import { Panggung } from '../three/orangDarah';
import { Tubuh } from '../three/tubuhHidup';
import type { Detak } from '../three/jantungHidup';
import { jalurStore, kalimatJalur } from '../../store/labStore';
import { getUi, useUi } from '../../store/uiStore';
import { AKTIVITAS, ekg } from '../../math/darah';
import { Kalimat, useDetak } from './bersama';

/* Module 2: a child is active, the body shows where the blood runs, the monitor counts the beats. */

const [BW, BH] = [4.5, 4.3];
const papanMonitor = (): Geo => [part(kotak(BW + 0.24, BH + 0.24, 0.16, 0.08), '#26477d'), part(kotak(BW, BH, 0.18, 0.04), '#ffffff'), ...[-1, 1].flatMap((k) => [...batang([k * 1.75, -BH / 2, -0.05], [k * 1.75, -BH / 2 - 1.5, -0.05], 0.09, '#8a5a2c'), part(kotak(0.5, 0.12, 1.5, 0.05), '#a8743f', { p: [k * 1.75, -BH / 2 - 1.46, 0.1] })])];
const [N, LEBAR, TINGGI, DETIK] = [420, 3.9, 1.0, 5];
/** The last seconds of the heart's electric signal as a line that moves to the left. */
const Ekg: React.FC<{ detak: Detak }> = ({ detak }) => {
  const g = useMemo(() => {
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    b.setIndex(Array.from({ length: N - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
    return b;
  }, []);
  useEffect(() => () => g.dispose(), [g]);
  const ujung = useRef<THREE.Mesh>(null);
  const rekam = useRef<Array<[number, number]>>([]);
  const t = useRef(0);
  useFrame((_, raw) => {
    const dt = getUi().jalan ? Math.min(raw, 0.05) : 0;
    t.current += dt;
    const r = rekam.current;
    // start with a full line
    if (!r.length) r.push([-DETIK, detak.current - (DETIK * AKTIVITAS[jalurStore.get().aktivitas].bpm) / 60]);
    if (dt || r.length < 2) r.push([t.current, detak.current]);
    while (r.length > 2 && r[1][0] < t.current - DETIK) r.shift();
    let j = 0;
    const y = (i: number) => {
      const w = t.current - DETIK * (1 - i / (N - 1));
      while (j < r.length - 2 && r[j + 1][0] < w) j++;
      const [a, b] = [r[j], r[Math.min(j + 1, r.length - 1)]];
      const n = b[0] > a[0] ? a[1] + ((b[1] - a[1]) * (w - a[0])) / (b[0] - a[0]) : b[1];
      // the peak is narrower than one step at a fast pace: keep the highest value nearby
      const h = ((b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 1) * DETIK) / (N - 1);
      let v = 0;
      for (let q = -2; q <= 2; q++) { const m = n + (q * h) / 5; const e = ekg(m - Math.floor(m)); if (Math.abs(e) > Math.abs(v)) v = e; }
      return v * TINGGI;
    };
    const ys = Array.from({ length: N }, (_, i) => y(i));
    const p = g.attributes.position as THREE.BufferAttribute;
    const dx = LEBAR / (N - 1);
    for (let i = 0; i < N; i++) {
      const m = (ys[Math.min(N - 1, i + 1)] - ys[Math.max(0, i - 1)]) / (dx * 2);
      const l = 0.021 / Math.hypot(1, m);
      p.setXYZ(i * 2, i * dx - m * l, ys[i] + l, 0);
      p.setXYZ(i * 2 + 1, i * dx + m * l, ys[i] - l, 0);
    }
    p.needsUpdate = true;
    ujung.current!.position.set(LEBAR, ys[N - 1], 0.02);
  });
  return <><mesh geometry={g} frustumCulled={false}><meshBasicMaterial color="#26477d" side={THREE.DoubleSide} /></mesh><mesh ref={ujung}><sphereGeometry args={[0.07, 20, 14]} /><meshBasicMaterial color="#ef4444" /></mesh></>;
};
const Monitor: React.FC<{ bpm: number; detak: Detak }> = ({ bpm, detak }) => (
  <group position={[4.3, 3.7, -1.5]}>
    <Diam n="mn-papan" b={papanMonitor} />
    <Cetak w={BW} h={BH} position={[0, 0, 0.1]} deps={[bpm]} gambar={(g, W, H, P) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, W, H);
      tulis(g, 'Monitor Jantung', 0.3 * P, 0.4 * P, 0.4 * P, 3.4 * P, '#222120', 'left');
      tulis(g, String(bpm), 0.3 * P, 1.32 * P, 1.2 * P, 2.2 * P, '#26477d', 'left', HURUF.biasa);
      tulis(g, 'detak per menit', 2.45 * P, 1.3 * P, 0.27 * P, 1.9 * P, '#5b5852', 'left', HURUF.biasa);
      tulis(g, '(BPM)', 2.45 * P, 1.62 * P, 0.27 * P, 1.9 * P, '#5b5852', 'left', HURUF.biasa);
      const [x0, y0] = [0.3 * P, H - 0.8 * P];
      g.strokeStyle = '#eceff3';
      g.lineWidth = 2;
      for (let i = 0; i <= DETIK; i++) { const x = x0 + (i / DETIK) * LEBAR * P; g.beginPath(); g.moveTo(x, y0 - 1.12 * P); g.lineTo(x, y0 + 0.28 * P); g.stroke(); }
      tulis(g, 'Sinyal listrik jantung (EKG), 5 detik terakhir', x0, H - 0.27 * P, 0.22 * P, 3.9 * P, '#6b6862', 'left', HURUF.biasa);
    }} />
    <group position={[-BW / 2 + 0.3, -BH / 2 + 0.8, 0.13]}><Ekg detak={detak} /></group>
  </group>
);
const Isi: React.FC = () => {
  const s = jalurStore.use((q) => q);
  const label = useUi((q) => q.label);
  const jam = useJam();
  const detak = useDetak(() => AKTIVITAS[jalurStore.get().aktivitas].bpm);
  return (
    <>
      <Hidupkan />
      <Kertas x={-0.6} z={0.2} w={4.4} d={4.6} pita="sudut" />
      <group position={[-4.85, 0.02, -0.1]} scale={0.7}><Panggung a={s.aktivitas} jam={jam} /></group>
      <group position={[-0.6, 0.04, -0.4]} scale={0.93}><Tubuh jalur={s.jalur} detak={detak} label={label} /></group>
      <Monitor bpm={AKTIVITAS[s.aktivitas].bpm} detak={detak} />
      <Kalimat judul={kalimatJalur(s)} />
    </>
  );
};
const LAYAR: Bingkai = { w: 13.6, h: 9.4, at: [-0.05, 2.95, 0.6], iso: [0, 3.75, 13] };
export const JalurScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
