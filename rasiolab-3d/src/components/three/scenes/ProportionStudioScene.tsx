import React, { useMemo } from 'react';
import { useRatio } from '../../../store/RatioContext';
import { hash01 } from '../pbr/canvas';
import type { InstanceSpec } from '../InstancedParts';
import { TripoInstancedModel } from '../TripoModel';
import { CoinPile, COIN, stackCoins } from '../props/Coins';
import { DayStrip, TentCard } from '../props/Paper';
import { MAKET_HALF_W, SchoolParkMaket } from '../props/SchoolParkMaket';
import { TAMPAH_FLOOR_Y, Tampah } from '../props/Trays';

const KLEPON_PER_PORTION = 3;
const KLEPON_SIZE = 0.38;
const KLEPON_PITCH = 0.43;

/** Hex-packed spots inside radius r, nearest the centre first. */
function hexSpots(r: number, n: number, seed: number): InstanceSpec[] {
  const spots: { x: number; z: number; d: number }[] = [];
  const rows = Math.ceil(r / (KLEPON_PITCH * 0.866)) + 1;
  for (let j = -rows; j <= rows; j++) {
    const z = j * KLEPON_PITCH * 0.866;
    const off = (j & 1) * (KLEPON_PITCH / 2);
    for (let i = -rows - 1; i <= rows + 1; i++) {
      const x = i * KLEPON_PITCH + off;
      const d = Math.hypot(x, z);
      if (d <= r) spots.push({ x, z, d });
    }
  }
  spots.sort((a, b) => a.d - b.d || a.x - b.x);
  return spots.slice(0, n).map((s, k) => ({
    x: s.x + (hash01(k, seed) - 0.5) * 0.04,
    y: TAMPAH_FLOOR_Y,
    z: s.z + (hash01(k, seed + 1) - 0.5) * 0.04,
    yaw: hash01(k, seed + 2) * Math.PI * 2,
    scale: 0.93 + hash01(k, seed + 3) * 0.12,
  }));
}

const KleponTray: React.FC<{ radius: number; count: number; x: number; seed: number }> = ({ radius, count, x, seed }) => {
  const items = useMemo(
    () => hexSpots(radius - 0.32, count, seed).map((s) => ({ ...s, x: s.x + x })),
    [radius, count, x, seed],
  );
  return (
    <>
      <Tampah radius={radius} position={[x, 0, 0]} />
      <TripoInstancedModel fileName="kue_klepon.glb" items={items} targetSize={KLEPON_SIZE} />
    </>
  );
};

const SAVING_PER_DAY = 5000;
const STACK_SPACING = 0.9;

export const ProportionStudioScene: React.FC = () => {
  const { visualContext, kleponPortions, savingsDays, parkScaleDenom } = useRatio();

  const savings = useMemo(() => {
    const coinsPerDay = SAVING_PER_DAY / 1000;
    const x0 = -((savingsDays - 1) * STACK_SPACING) / 2;
    return Array.from({ length: savingsDays }, (_, d) => stackCoins('1000', x0 + d * STACK_SPACING, -0.15, coinsPerDay * (d + 1), 0, d + 1)).flat();
  }, [savingsDays]);

  if (visualContext === 'klepon') {
    const total = kleponPortions * KLEPON_PER_PORTION;
    return (
      <group>
        {/* Original recipe: 4 portions = 12 klepon */}
        <KleponTray radius={1.3} count={4 * KLEPON_PER_PORTION} x={-3.35} seed={11} />
        <TentCard position={[-3.35, 0, 1.85]} spec={{ title: 'RESEP ASLI', big: '4 porsi', sub: `${4 * KLEPON_PER_PORTION} klepon`, accent: '#2f7a4f' }} />
        {/* Scaled class-party tray */}
        <KleponTray radius={2.05} count={total} x={2.05} seed={29} />
        <TentCard position={[2.05, 0, 2.55]} spec={{ title: 'ACARA KELAS', big: `${kleponPortions} porsi`, sub: `${total} klepon`, accent: '#b45309' }} />
      </group>
    );
  }

  if (visualContext === 'park') {
    return (
      <group>
        {/* Procedural school-park architectural model at the chosen scale */}
        <SchoolParkMaket position={[0, 0, -0.35]} scaleDenom={parkScaleDenom} />
        <TentCard
          position={[MAKET_HALF_W + 0.85, 0, 1.7]}
          yaw={-0.3}
          spec={{ title: 'MAKET TAMAN', big: `1 : ${parkScaleDenom}`, sub: `8 cm = ${(8 * parkScaleDenom) / 100} m`, accent: '#26477d' }}
        />
      </group>
    );
  }

  // Savings: Rp5.000 a day, one Rp1.000 coin per thousand, one stack per day
  return (
    <group>
      <CoinPile denom="1000" items={savings} />
      <DayStrip days={savingsDays} spacing={STACK_SPACING} position={[0, 0, -0.15 + COIN['1000'].r + 0.55]} />
      <TentCard
        position={[-((savingsDays - 1) * STACK_SPACING) / 2 - 1.35, 0, 0.75]}
        yaw={0.25}
        spec={{ title: 'TABUNGAN', big: 'Rp5.000', sub: 'setiap hari', accent: '#b45309' }}
      />
    </group>
  );
};
