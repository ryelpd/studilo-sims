import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { KartuPecah, Kertas, Papan, Tanda } from '../three/kertas';
import { Kudapan, NampanSaji, PIRING_Y, Piring, SAJI_DX, SAJI_Y } from '../three/makanan';
import { Benda, useBawa } from '../three/bawa';
import type { V3 } from '../three/model';
import { adil, susun, type Bagi } from '../../math/pecahan';
import { kalimat3, ketuk3, pindah3, useKumpul } from '../../store/labStore';

/* Modul 3: things from the tray are shared out among two or four plates. */

const bingkai = (p: Bagi): Bingkai => ({ w: p === 2 ? 14.4 : 17.2, h: 10.4, at: [0, 0.4, 0.2], iso: [0, 1.12, 1], samping: { w: 12.6, at: [0, 0.8, 0] } });
const TATA: Record<Bagi, { R: number; x: number[]; z: number; s: number }> = { 2: { R: 2.75, x: [-3.35, 3.35], z: -3, s: 1.08 }, 4: { R: 1.98, x: [-6.45, -2.15, 2.15, 6.45], z: -2.75, s: 0.98 } };
const NAMPAN_Z = 2.75;

const Isi: React.FC = () => {
  const s = useKumpul((v) => v);
  const t = TATA[s.piring];
  const kol = Math.max(2, Math.ceil(s.n / 2));
  const bar = s.n > 2 ? 2 : 1;
  const rumah = (i: number): V3 => [((i % kol) - (kol - 1) / 2) * SAJI_DX, SAJI_Y, NAMPAN_Z + (Math.floor(i / kol) - (bar - 1) / 2) * SAJI_DX];
  const letak = useMemo(() => {
    const m = new Map<number, V3>();
    s.isi.forEach((p, k) => susun(p.length).forEach(([x, z], j) => m.set(p[j], [t.x[k] + x * t.s, PIRING_Y, t.z + z * t.s])));
    return m;
  }, [s.isi, t]);
  const b = useBawa(
    t.x.map((x, k) => ({ id: String(k), p: [x, PIRING_Y, t.z] as V3 })),
    [0, 0.8, 0],
    (id) => ketuk3(+id),
    (id, ke) => pindah3(+id, ke === null ? null : +ke),
    s.piring === 2 ? 170 : 110,
  );
  const rata = adil(s.isi, s.n);
  return (
    <>
      <Kertas z={-0.55} w={18.4} d={10} />
      <Papan z={5.75} w={12.6} judul={kalimat3(s).judul} />
      <group position={[0, 0, NAMPAN_Z]}><NampanSaji kol={kol} bar={bar} /></group>
      {t.x.map((x, k) => (
        <group key={`${s.piring}${k}`} position={[x, 0, t.z]}>
          <Piring R={t.R} warna={rata ? '#efb93a' : '#5f8fc9'} />
          <Cahaya R={t.R} nyala={rata} dekat={b.dekat === String(k)} />
          {!rata && s.isi[k].length > 0 && <Tanda at={[0, 0.2, t.R + 0.32]} kuat>{s.isi[k].length}</Tanda>}
          <KartuPecah at={[0, 0.04, t.R + (s.piring === 2 ? 1.32 : 1.36)]} n={s.piring} ada={rata} nyala="#fff6d8" s={0.82} />
        </group>
      ))}
      {Array.from({ length: s.n }, (_, i) => (
        <Benda key={`${s.jenis}${s.n}${s.piring}-${i}`} id={String(i)} ke={letak.get(i) ?? rumah(i)} b={b} s={s.piring === 2 ? 1.06 : 0.98}><Kudapan j={s.jenis} /></Benda>
      ))}
    </>
  );
};
/** Ring of light around a plate: blue while something is held above it, golden when everybody has the same. */
const Cahaya: React.FC<{ R: number; nyala: boolean; dekat: boolean }> = ({ R, nyala, dekat }) => {
  const m = useRef<THREE.Mesh>(null);
  const k = useRef(0);
  const invalidate = useThree((v) => v.invalidate);
  useFrame((_, raw) => {
    const ke = dekat ? 0.85 : nyala ? 0.75 : 0;
    if (Math.abs(ke - k.current) < 0.004) k.current = ke;
    else {
      k.current += (ke - k.current) * (1 - Math.exp(-Math.min(raw, 0.04) * 9));
      invalidate();
    }
    (m.current!.material as THREE.MeshBasicMaterial).opacity = k.current;
    m.current!.visible = k.current > 0;
    m.current!.scale.setScalar(0.94 + 0.06 * Math.min(1, k.current / 0.75));
  });
  return (
    <mesh ref={m} position={[0, 0.055, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[R * 0.9, R + 0.2, 72]} />
      <meshBasicMaterial color={dekat ? '#3f86d8' : '#ffc93d'} transparent opacity={0} depthWrite={false} toneMapped={false} />
    </mesh>
  );
};
export const KumpulanScene: React.FC = () => <Ruang bingkai={bingkai(useKumpul((s) => s.piring))}><Isi /></Ruang>;
