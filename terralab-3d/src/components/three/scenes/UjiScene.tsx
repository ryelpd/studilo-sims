import React from 'react';
import { useFrame } from '@react-three/fiber';
import { SceneCamera, type CameraGoal } from '../Viewport';
import { Label3D } from '../Label3D';
import { LabBench, STATION_X, TOP } from './uji/parts';
import { SedimentStation } from './uji/SedimentStation';
import { PercolationStation } from './uji/PercolationStation';
import { PlantStation } from './uji/PlantStation';
import { PhStation } from './uji/PhStation';
import { HaraStation } from './uji/HaraStation';
import { LestariStation } from './uji/LestariStation';
import { setUji, tickUji, useUji, type Station3A, type Station3B } from '../../../store/ujiStore';

/* ============================================================================
 * Modul 3 — Lab Praktikum Sifat Fisik & Kimia Tanah (TP 5 & TP 6)
 *  3A: lab bench with three physical-property stations (sedimentation /
 *      texture, percolation, plant support).
 *  3B: lab bench with three chemical-property stations (pH, N-P-K vs pH,
 *      long-term sustainability plots).
 * Each station has its own camera preset; "Semua" shows the whole bench.
 * ========================================================================== */

const ORDER_A: Station3A[] = ['tekstur', 'perkolasi', 'tanaman'];
const ORDER_B: Station3B[] = ['ph', 'hara', 'lestari'];

const OVERVIEW: CameraGoal = { target: [0, TOP + 0.8, 0.1], dir: [0, 0.45, 1], fit: [14.4, 4.2], maxDistance: 40 };

/** Camera preset per station: [target height above the bench, fit w, fit h, elevation]. */
const PRESET: Record<string, [number, number, number, number]> = {
  tekstur: [0.98, 4.8, 2.8, 0.36],
  perkolasi: [0.98, 4.8, 2.8, 0.62],
  tanaman: [0.85, 4.7, 2.7, 0.36],
  ph: [0.6, 4.3, 2.3, 0.5],
  hara: [0.98, 4.6, 2.9, 0.4],
  lestari: [1.05, 5.9, 3.3, 0.36],
};

function stationGoal(i: number, station: string): CameraGoal {
  const [ty, fw, fh, el] = PRESET[station];
  return { target: [STATION_X[i], TOP + ty, 0.15], dir: [0.1, el, 1], fit: [fw, fh], minDistance: 2, maxDistance: 30 };
}

export const UjiScene: React.FC = () => {
  const sub = useUji((s) => s.sub);
  const st3a = useUji((s) => s.st3a);
  const st3b = useUji((s) => s.st3b);
  useFrame((_, dt) => tickUji(dt));
  const station = sub === '3a' ? st3a : st3b;
  const order: string[] = sub === '3a' ? ORDER_A : ORDER_B;
  const idx = order.indexOf(station);
  const goal = idx < 0 ? OVERVIEW : stationGoal(idx, station);
  const focus = (i: number) => (sub === '3a' ? setUji({ st3a: ORDER_A[i] }) : setUji({ st3b: ORDER_B[i] }));
  const all = idx < 0;
  return (
    <group>
      <SceneCamera {...goal} />
      <LabBench />
      {sub === '3a' ? (
        <>
          <group position={[STATION_X[0], TOP, 0]}>
            <SedimentStation focused={idx === 0} />
          </group>
          <group position={[STATION_X[1], TOP, 0]}>
            <PercolationStation focused={idx === 1} />
          </group>
          <group position={[STATION_X[2], TOP, 0]}>
            <PlantStation focused={idx === 2} />
          </group>
        </>
      ) : (
        <>
          <group position={[STATION_X[0], TOP, 0]}>
            <PhStation focused={idx === 0} />
          </group>
          <group position={[STATION_X[1], TOP, 0]}>
            <HaraStation focused={idx === 1} />
          </group>
          <group position={[STATION_X[2], TOP, 0]}>
            <LestariStation focused={idx === 2} />
          </group>
        </>
      )}
      {/* station jump markers on the bench front edge */}
      {!all &&
        [0, 1, 2]
          .filter((i) => Math.abs(i - idx) === 1)
          .map((i) => <Label3D key={i} position={[STATION_X[idx] + (i < idx ? -1.75 : 1.75), TOP + 0.05, 1.22]} side="center" title={i < idx ? '← Stasiun sebelumnya' : 'Stasiun berikutnya →'} color="#475569" small onClick={() => focus(i)} />)}
    </group>
  );
};
