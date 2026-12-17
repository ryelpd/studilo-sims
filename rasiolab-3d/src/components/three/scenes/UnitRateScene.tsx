import React, { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { evaluateUnitRateScenario } from '../../../engine/unitRateEngine';
import { useRatio } from '../../../store/RatioContext';
import type { LaneSpec } from '../pbr/printed';
import type { InstanceSpec } from '../InstancedParts';
import { TripoSingleModel } from '../TripoModel';
import { CoinPile, stackCoins } from '../props/Coins';
import { GardenBed, GrassBoard, LANE_TOP_Y, Lane } from '../props/Dioramas';
import { NotebookStack, TentCard } from '../props/Paper';
import { TRAY_FLOOR_Y, WoodTray } from '../props/Trays';

const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`;

/* ------------------------------------------------------------ shopping */

/** Coin columns of at most 10 on the shop tray (local coords); a lone Rp500 goes beside them. */
const COIN_SPOTS: [number, number][] = [
  [0.55, -0.42],
  [1.2, -0.42],
  [0.88, 0.28],
];

function shopCoins(total: number, trayX: number, seed: number) {
  const thousands = Math.floor(total / 1000);
  const hasHalf = total % 1000 >= 500;
  const big: InstanceSpec[] = [];
  let left = thousands;
  for (let s = 0; left > 0 && s < COIN_SPOTS.length; s++) {
    const n = s === COIN_SPOTS.length - 1 ? left : Math.min(10, left);
    big.push(...stackCoins('1000', trayX + COIN_SPOTS[s][0], COIN_SPOTS[s][1], n, TRAY_FLOOR_Y, seed + s));
    left -= n;
  }
  const half = hasHalf ? stackCoins('500', trayX + 1.42, 0.5, 1, TRAY_FLOOR_Y, seed + 9) : [];
  return { big, half };
}

const ShoppingScene: React.FC<{ reduced: boolean }> = ({ reduced }) => {
  const res = evaluateUnitRateScenario('shopping', 1);
  const shops = [
    { x: -2.9, title: 'TOKO A', qty: res.leftQty, total: res.leftTotal, unit: res.leftUnitRate, color: '#2e5797', seed: 1 },
    { x: 2.9, title: 'TOKO B', qty: res.rightQty, total: res.rightTotal, unit: res.rightUnitRate, color: '#2f7a4f', seed: 5 },
  ];
  return (
    <group>
      {shops.map((s) => {
        const price = reduced ? s.unit : s.total;
        const coins = shopCoins(price, s.x, s.seed * 10);
        return (
          <group key={s.title}>
            <WoodTray width={3.6} depth={3.0} position={[s.x, 0, 0]} />
            <NotebookStack count={reduced ? 1 : s.qty} color={s.color} position={[s.x - 0.75, TRAY_FLOOR_Y, 0]} seed={s.seed} />
            <CoinPile denom="1000" items={coins.big} />
            {coins.half.length > 0 && <CoinPile denom="500" items={coins.half} />}
            <TentCard
              position={[s.x, 0, 2.0]}
              spec={{ title: s.title, big: rupiah(price), sub: reduced ? 'untuk 1 buku' : `untuk ${s.qty} buku`, accent: s.color }}
            />
          </group>
        );
      })}
    </group>
  );
};

/* ------------------------------------------------------------ speed */

const LANE: Omit<LaneSpec, 'name'> = { lengthU: 12.2, widthU: 1.5, startU: 1.0, kmU: 10.3 / 21, maxKm: 21 };
const START_X = -LANE.lengthU / 2 + LANE.startU;
const kmX = (km: number) => START_X + km * LANE.kmU;

/** A vehicle that drives (eases) to `km` with its front wheel on the distance mark. */
const Vehicle: React.FC<{ file: string; km: number; z: number; yaw: number; halfLength: number }> = ({
  file,
  km,
  z,
  yaw,
  halfLength,
}) => {
  const ref = useRef<THREE.Group>(null);
  const targetX = kmX(km) - halfLength;
  useLayoutEffect(() => {
    ref.current?.position.set(targetX, LANE_TOP_Y, z);
    // only on mount: later changes are eased in useFrame
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    g.position.x += (targetX - g.position.x) * (1 - Math.exp(-Math.min(dt, 0.1) * 2.6));
  });
  return (
    <group ref={ref}>
      <TripoSingleModel fileName={file} targetSize={1.35} rotation={[0, yaw, 0]} />
    </group>
  );
};

const SpeedScene: React.FC<{ reduced: boolean }> = ({ reduced }) => {
  const res = evaluateUnitRateScenario('speed', 1);
  const bikeKm = reduced ? res.leftUnitRate : res.leftTotal;
  const scooterKm = reduced ? res.rightUnitRate : res.rightTotal;
  return (
    <group>
      <Lane spec={{ ...LANE, name: 'SEPEDA' }} position={[0, 0, -1.2]} />
      <Lane spec={{ ...LANE, name: 'SKUTER LISTRIK' }} position={[0, 0, 1.2]} />
      {/* native forward: bike +x, scooter +z; half-lengths after scaling to 1.35 */}
      <Vehicle file="mini_bicycle.glb" km={bikeKm} z={-1.2} yaw={0} halfLength={0.67} />
      <Vehicle file="mini_scooter.glb" km={scooterKm} z={1.2} yaw={Math.PI / 2} halfLength={0.6} />
    </group>
  );
};

/* ------------------------------------------------------------ garden */

const CELL = 1.3;
const GAP = 0.5;

const GardenScene: React.FC<{ reduced: boolean }> = ({ reduced }) => {
  const res = evaluateUnitRateScenario('garden', 1);
  const lenA = res.leftQty * CELL + 0.12;
  const lenB = res.rightQty * CELL + 0.12;
  const total = lenA + GAP + lenB;
  const ax = -total / 2 + lenA / 2;
  const bx = total / 2 - lenB / 2;
  const potsA = res.leftTotal / res.leftQty;
  const potsB = res.rightTotal / res.rightQty;
  return (
    <group>
      <GrassBoard width={total + 0.5} depth={CELL + 1.0} />
      <GardenBed cells={res.leftQty} cell={CELL} potsPerCell={potsA} position={[ax, 0.06, 0]} focusFirst={reduced} seed={3} />
      <GardenBed cells={res.rightQty} cell={CELL} potsPerCell={potsB} position={[bx, 0.06, 0]} focusFirst={reduced} seed={7} />
      <TentCard
        position={[ax, 0, 1.6]}
        spec={{ title: 'PETAK A', big: reduced ? `${potsA} pot` : `${res.leftQty} m²`, sub: reduced ? 'per 1 m²' : `${res.leftTotal} pot`, accent: '#2f7a4f' }}
      />
      <TentCard
        position={[bx, 0, 1.6]}
        spec={{ title: 'PETAK B', big: reduced ? `${potsB} pot` : `${res.rightQty} m²`, sub: reduced ? 'per 1 m²' : `${res.rightTotal} pot`, accent: '#b45309' }}
      />
    </group>
  );
};

export const UnitRateScene: React.FC = () => {
  const { unitScenario, unitReduced } = useRatio();
  if (unitScenario === 'shopping') return <ShoppingScene reduced={unitReduced} />;
  if (unitScenario === 'speed') return <SpeedScene reduced={unitReduced} />;
  return <GardenScene reduced={unitReduced} />;
};
