import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { laporan } from '../../store/labStore';
import { Berdiri } from '../three/bahan';
import { Pita } from '../three/kertas';
import { Ruang } from '../three/Ruang';
import { PH, PW, gambarLaporan } from './laporan';

/* Modul 4B: the report stands on the table exactly as it will be saved. */

const Lembar: React.FC<{ w: number; d: number }> = ({ w, d }) => {
  const s = laporan.use((x) => x);
  const invalidate = useThree((x) => x.invalidate);
  const t = useMemo(() => {
    const k = document.createElement('canvas');
    [k.width, k.height] = [PW, PH];
    const g = k.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, PW, PH);
    const x = new THREE.CanvasTexture(k);
    x.colorSpace = THREE.SRGBColorSpace;
    x.anisotropy = 16;
    return x;
  }, []);
  useEffect(() => () => t.dispose(), [t]);
  useEffect(() => {
    let kini = true;
    // drawn on a spare sheet first: fast typing never shows a half-drawn page
    const k = document.createElement('canvas');
    [k.width, k.height] = [PW, PH];
    void gambarLaporan(k.getContext('2d')!).then(() => {
      if (!kini) return;
      (t.image as HTMLCanvasElement).getContext('2d')!.drawImage(k, 0, 0);
      t.needsUpdate = true;
      invalidate();
    });
    return () => void (kini = false);
  }, [t, s, invalidate]);
  return (
    <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial map={t} emissive="#fff6ea" emissiveMap={t} emissiveIntensity={0.2} roughness={0.95} envMapIntensity={0.55} />
    </mesh>
  );
};
export const LaporanScene: React.FC = () => {
  const [w, d] = [14.4, (14.4 * PH) / PW];
  return (
    <Ruang bingkai={{ w: 15.4, h: 10.9, at: [0, 5.2, 0], iso: [0, 1.6, 18], tepat: [0, 0.4, 18] }}>
      <Berdiri z={-0.6} w={w} d={d}>
        <Lembar w={w} d={d} />
        <Pita x={-w / 2 + 0.15} z={-d / 2 + 0.15} putar={0.72} y={0.07} />
        <Pita x={w / 2 - 0.15} z={-d / 2 + 0.15} putar={-0.72} y={0.07} />
      </Berdiri>
    </Ruang>
  );
};
